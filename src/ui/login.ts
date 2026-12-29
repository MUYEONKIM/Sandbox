import type { User } from '@supabase/supabase-js';
import { TEAM_SIZE } from '../config';
import { composeLook, loadLookBody, presetLook } from '../game/look';
import { FAILED, signIn, signUp } from '../net/auth';
import { element } from './dom';

const MIN_NICKNAME = 2;
const MAX_NICKNAME = 12;

/** 서버가 이만큼 답하지 않으면 늦다고 알린다 */
const SLOW_MS = 8_000;
const SLOW_TEXT = '서버가 늦게 답하고 있습니다.';
/** 이만큼 답이 없으면 그만 기다리고 다시 누를 수 있게 한다(제가 정한 것). 브라우저는 몇 분을 기다린다. */
const GIVE_UP_MS = 40_000;

/** 서버와의 연결을 다시 여는 가장 짧은 간격 */
const CONNECT_MS = 8_000;

/**
 * 브라우저는 쓰지 않은 연결을 몇 초 뒤에 닫는다. 칸을 누르거나 글자를 칠 때 index.html의 preconnect를 다시 붙여,
 * 로그인을 누를 때 연결(TLS)을 여느라 기다리지 않게 한다. 요청은 보내지 않는다.
 */
function keepConnected(form: HTMLFormElement) {
  let last = -Infinity;
  const connect = () => {
    if (performance.now() - last < CONNECT_MS) return;
    last = performance.now();
    const link = document.querySelector('link[rel="preconnect"]');
    link?.replaceWith(link.cloneNode());
  };
  form.addEventListener('focusin', connect);
  form.addEventListener('input', connect);
}

/** 캐릭터 그림 한 칸(서기 첫 장 f-idle0, 22×40). 화면에는 CSS로 2배(44×80)로 그린다. */
const SKIN_W = 22;
const SKIN_H = 40;

/** 캐릭터 고르기. 고른 번호를 돌려주는 함수와 줄 전체를 돌려준다. */
function skinPicker(parent: HTMLElement) {
  const row = element('login-field', parent);
  element('login-label', row, 'span').textContent = '캐릭터';
  const list = element('login-skins', row);
  let picked = 0;

  const faces = Array.from({ length: TEAM_SIZE }, (_, skin) => {
    const button = element('login-skin', list, 'button') as HTMLButtonElement;
    button.type = 'button';
    button.setAttribute('aria-label', `캐릭터 ${skin + 1}`);
    const face = element('login-skin-face', button, 'canvas') as HTMLCanvasElement;
    face.width = SKIN_W;
    face.height = SKIN_H;
    button.addEventListener('click', () => pick(skin));
    return { button, face };
  });
  // 기본 캐릭터 7명(2026-12-06 새 틀): 틀을 읽으면 합성한 그림의 서기 첫 장을 그린다. 못 읽으면 빈 칸이다.
  void loadLookBody()
    .then((body) => {
      faces.forEach(({ face }, skin) => face.getContext('2d')!.drawImage(composeLook(presetLook(skin, body), body), 0, 0, SKIN_W, SKIN_H, 0, 0, SKIN_W, SKIN_H));
    })
    .catch(() => {});

  const pick = (skin: number) => {
    picked = skin;
    faces.forEach(({ button }, index) => button.setAttribute('aria-pressed', String(index === skin)));
  };
  pick(0);

  return { row, picked: () => picked };
}

function field(parent: HTMLElement, label: string, type: string, autocomplete: AutoFill) {
  const row = element('login-field', parent, 'label');
  element('login-label', row, 'span').textContent = label;
  const input = element('login-input', row, 'input') as HTMLInputElement;
  input.type = type;
  input.autocomplete = autocomplete;
  input.required = true;
  return { row, input };
}

/** 로그인 또는 회원가입이 끝나면 사용자를 돌려준다. */
export function showLogin(parent: HTMLElement): Promise<User> {
  return new Promise((resolve) => {
    const screen = element('login', parent);
    const form = element('login-panel', screen, 'form') as HTMLFormElement;
    element('login-title', form, 'h1').textContent = 'ITS SandBox';

    const email = field(form, '이메일', 'email', 'email');
    const password = field(form, '비밀번호', 'password', 'current-password');
    password.input.minLength = 6;
    const nickname = field(form, `닉네임 (${MIN_NICKNAME}~${MAX_NICKNAME}자)`, 'text', 'off');
    nickname.input.minLength = MIN_NICKNAME;
    nickname.input.maxLength = MAX_NICKNAME;
    const skin = skinPicker(form);

    const message = element('login-message', form);
    const submit = element('login-submit', form, 'button') as HTMLButtonElement;
    submit.type = 'submit';
    const slow = element('login-slow', form);
    slow.textContent = SLOW_TEXT;
    slow.hidden = true;
    const toggle = element('login-toggle', form, 'button') as HTMLButtonElement;
    toggle.type = 'button';

    let joining = false;
    const render = () => {
      nickname.row.hidden = !joining;
      nickname.input.required = joining;
      skin.row.hidden = !joining;
      password.input.autocomplete = joining ? 'new-password' : 'current-password';
      submit.textContent = joining ? '회원가입' : '로그인';
      toggle.textContent = joining ? '이미 계정이 있습니다' : '처음이신가요? 회원가입';
      message.textContent = '';
    };
    render();
    email.input.focus();
    keepConnected(form);

    toggle.addEventListener('click', () => {
      joining = !joining;
      render();
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      submit.disabled = true;
      message.textContent = '';
      const slowTimer = window.setTimeout(() => (slow.hidden = false), SLOW_MS);
      let giveUp = 0;
      try {
        const user = await Promise.race([
          joining
            ? signUp(email.input.value.trim(), password.input.value, nickname.input.value.trim(), skin.picked())
            : signIn(email.input.value.trim(), password.input.value),
          new Promise<never>((_, reject) => (giveUp = window.setTimeout(() => reject(new Error(FAILED)), GIVE_UP_MS))),
        ]);
        if (user) {
          screen.remove();
          resolve(user);
          return;
        }
        message.textContent = '메일함에서 확인 링크를 누른 뒤 로그인해 주세요.';
      } catch (error) {
        message.textContent = error instanceof Error ? error.message : '로그인하지 못했습니다.';
      } finally {
        window.clearTimeout(slowTimer);
        window.clearTimeout(giveUp);
        slow.hidden = true;
      }
      submit.disabled = false;
    });
  });
}
