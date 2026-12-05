import type { User } from '@supabase/supabase-js';
import { TEAM_SIZE } from '../config';
import { composeLook, loadLookBody, presetLook } from '../game/look';
import { signIn, signUp } from '../net/auth';
import { element } from './dom';

const MIN_NICKNAME = 2;
const MAX_NICKNAME = 12;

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

    toggle.addEventListener('click', () => {
      joining = !joining;
      render();
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      submit.disabled = true;
      message.textContent = '';
      try {
        const user = joining
          ? await signUp(email.input.value.trim(), password.input.value, nickname.input.value.trim(), skin.picked())
          : await signIn(email.input.value.trim(), password.input.value);
        if (user) {
          screen.remove();
          resolve(user);
          return;
        }
        message.textContent = '메일함에서 확인 링크를 누른 뒤 로그인해 주세요.';
      } catch (error) {
        message.textContent = error instanceof Error ? error.message : '로그인하지 못했습니다.';
      }
      submit.disabled = false;
    });
  });
}
