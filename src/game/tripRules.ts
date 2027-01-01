/**
 * 동료 원정의 규칙(2026-12-26, SQL 20270109100000_trip.sql의 trip_new·trip_play와 같은 셈).
 * 이름과 값은 서버의 표에서 받고(TripRules) 여기에는 셈만 있다. 모두 정수로 센다.
 * 고치면 SQL도 함께 고치고 `node scripts/trip-parity.mjs`로 둘이 같은지 본다.
 *
 * 평원의 전투(SQL 20270111100000_plain_trip.sql의 plain_rules)도 같은 셈을 쓴다. 내 힘은 서버가 기술과 체력에 미리 곱해 보내고 cfg.plain이 1이다:
 * 이기면 챙기기 없이 바로 끝나고, 무리의 힘(steps[step].early)이 적의 방패와 힘 모으기에도 든다.
 *
 * 지역마다 더해지는 것(SQL 20270115100000_marsh_trip.sql). 이 칸들은 있을 때만 판에 적히므로 평원의 판은 전과 같다:
 *   독(TripHero.poison): 막지 못한 공격의 poison만큼 쌓이고, 차례가 끝날 때 쌓인 만큼 닳은 뒤 하나 준다. 방패로 막을 수 없다. 회복하면 반이 된다. 싸움이 끝나도 남는다.
 *   잠기기(TripFoe.under): dive를 한 적은 다음에 움직일 때까지 한 사람을 노리는 기술과 아무나 때리는 기술이 닿지 않는다. 모두 때리는 기술과 불은 닿는다.
 *   힘 빠지기(TripMove.sap): 막지 못하면 boost에서 빠지고 0 아래로도 간다. 쌓이지는 않는다. 다음 공격 한 번에 쓰인다.
 *   처지기(TripFoe.droop): heads가 있는 적의 큰 공격을 끊으면 다음 두 차례 동안 여러 번 때리는 것은 한 번 줄고, 한 번 때리는 것은 droop 백분율이 된다.
 *   묶기(TripHero.bound): 막지 못한 공격에 bind가 있으면 묶인다. 묶인 사람의 기술은 기력을 1 더 쓰고, 기술을 쓰거나 회복하면 풀린다. 쌓이지 않고 싸움이 끝나면 없어진다(SQL 20270118100000_forest_trip.sql, 아래 둘도).
 *   가시(TripFoe.thorn): 다음에 움직일 때까지 한 사람을 노리는 기술과 아무나 때리는 기술로 한 번 때릴 때마다 때린 사람이 되받는다. 방패가 먼저 막고 체력 1은 남는다.
 *   바람(fight.wind): steps[step].wind가 있는 판에만 분다. 순풍(tail)부터 차례마다 번갈아 불고, 순풍이면 우리의 때림이, 맞바람(head)이면 그 차례 끝의 적의 공격이 wind 백분율만큼 는다. gale은 다음 차례를 맞바람으로 만든다(이미 그렇다면 자기 힘을 up만큼. SQL 20270120100000_cliff_trip.sql, 아래 둘도).
 *   날기(TripFoe.air): 떠 있으면 우리의 때림이 cfg.fly 백분율만 들어가고, 한 번 맞을 때마다 하나 줄어 0이면 떨어진다(fell). 떨어진 차례에는 할 일을 못 하고, 그 다음 차례의 끝에 다시 떠오를 때까지 cfg.fell 백분율을 받는다. 불은 상관없다.
 *   껍질(TripFoe.crust): 한 번 맞을 때마다 그만큼 깎인다(적어도 1은 들어간다). 깎기 전의 값이 cfg.crack배를 넘으면 깨지고 깎이지 않는다. harden은 다시 두른다(아직 있으면 자기 힘을 up만큼). fly와 crust가 모두 있으면 껍질이 없을 때만 난다.
 *   겹빛(TripFoe.glow): steps[step].glow가 있는 판에만 있다. 때린 사람의 빛이 그 차례 동안 적에게 남고, 서 있는 사람(둘 이상) 모두의 빛이 모이면 흰빛이 터져 glow만큼 더 닳고 장막이 걷히고 모으던 큰 공격이 끊긴다(SQL 20270122100000_prism_trip.sql, 아래 둘도).
 *   장막(TripFoe.veil): 우리의 때림이 cfg.veil 백분율만 들어간다. 불은 상관없다. 혼자 서 있으면 한 번 때려 걷힌다. veil은 다시 두르고(all이면 모두에게), 두를 데가 없으면 자기 힘을 up만큼 올린다.
 *   갈라지기(TripFoe.whole): 기술 하나가 끝난 뒤나 차례의 끝에 남은 체력이 절반보다 적으면 맨 뒤에 새 적이 생겨 체력을 반씩 나눈다. 한 번뿐이고 한 판의 적은 쓰러진 것까지 MOST를 넘지 않는다.
 *   낙뢰(fight.bolt): steps[step].bolt가 있는 판에만 있다. 둘째 차례부터 cfg.every 차례에 한 번 한 사람에게 모이고, 적이 모두 움직인 뒤 떨어진다. 그 사람이 기술로 방패를 얻거나 누가 앞에 서면(held) 체력이 가장 많은 적에게 튕긴다. 방패가 막는다. 쓰러지면 사라진다(SQL 20270127100000_cloud_trip.sql, 아래 둘도).
 *   젖음(wet): 적의 wet 공격이나 rain에 우리도 적도 젖는다. 방패로 막아도 젖고 cfg.soak 차례 간다. 번개(낙뢰, volt 공격, 방전)의 피해가 cfg.wet 백분율이 되고, 붙은 불은 꺼지고 새로 붙지 않는다.
 *   충전(TripFoe.charge): 맞을 때마다 하나씩 찬다(끊겼거나 틈이면 차지 않는다). charge까지 다 차면 하려던 일 대신 모두에게 shock만큼 방전하고, 다음 차례에는 틈(open)이 되어 움직이지 않고 cfg.mark 백분율로 맞는다.
 *   별자리(fight.stars): steps[step].star가 있는 판에만 있다. 차례마다 명령(rules.acts: 공격, 스킬, 방어) 한둘이나 셋이 뜨고, 그 순서대로 쓰면 켜진다(lit). 다 켜지면 모든 적이 star만큼 닳는다(셋이면 cfg.three, 하나면 cfg.one 백분율. SQL 20270128100000_star_trip.sql, 아래 둘도).
 *   떨어지는 별(fight.comet): comet이 부르고 cfg.far 차례 뒤 적이 모두 움직인 다음 우리 모두에게 떨어진다. 하늘에 하나뿐이라 이미 있으면 자기 힘을 up만큼 올린다. 별자리를 다 이으면 부른 적에게(쓰러졌으면 체력이 가장 많은 적에게) cfg.swerve 백분율로 튼다.
 *   되감기(rewind): 움직일 때 이번 차례가 시작될 때의 체력(TripFoe.was)으로 돌아간다. brk를 다 채우면 못 한다. ally면 가장 많이 닳은 제 편을 되감고 혼자면 자기 힘을 up만큼 올린다. 불은 그 뒤에 타므로 돌아오지 않는다.
 *   메아리(fight.last): steps[step].echo가 있는 판에만 있다. 차례마다 마지막으로 쓴 명령의 피해, 방패, 회복, 힘이 echo 백분율로 줄어 이번 차례 끝에 적의 행동과 불·독 피해 뒤 한 번 더 든다. 방패는 새 차례에 방패를 비운 뒤 더한다. 같은 적에게, 쓰러졌으면 체력이 가장 많은 적에게(SQL 20270129100000_cave_trip.sql, 아래도).
 *   되풀이(echo): 앞 차례에 한 공격(TripFoe.did)을 cfg.again 백분율로 한 번 더 한다. 끊겨서 못 했으면 아무 일도 없다.
 *   수압(fight.press): steps[step].press가 있는 판에만 있다. 0에서 시작해 차례마다 press만큼(백분율) 오르고 cfg.most에서 멈춘다. 우리의 때림과 적의 공격이 그만큼 커진다(방패를 빼기 전). 불, 독, 가시, 별빛, 낙뢰, 우리의 메아리와 방패, 회복은 그대로다(SQL 20270130100000_abyss_trip.sql, 아래도).
 *   깊게(deepen): 다음 차례의 수압을 press만큼 더 올린다. 다음 수압이 이미 cfg.most이면 자기 힘을 up만큼 올린다.
 *   낙인(fight.brand): steps[step].brand가 있는 판에만 있다. 새 차례가 올 때, 앞 차례에 기술로 준 피해의 합(TripHero.dealt, 방패가 막은 몫까지)이 가장 큰 서 있는 사람에게 찍힌다(같으면 party의 앞사람). 불은 세지 않는다. 그 차례에는 한 사람을 노리는 적이 모두 그 사람을 노린다. 아무도 때리지 않았으면 없고 적은 전처럼 고른다(SQL 20270131100000_hell_trip.sql, 아래도).
 *   판결(verdict): 낙인 찍힌 사람만 친다. 누가 앞에 서도 대신 맞지 못한다. brk를 다 채우면 끊긴다. 낙인이 없었거나 그 사람이 먼저 쓰러졌으면 헛친다.
 *   모래늪(TripHero.sunk): steps[step].sand가 있는 판에만 있다. 한 차례 동안 기술을 하나도 쓰지 않은 사람은 새 차례에 발이 빠져 다음 기술의 기력이 sand만큼 더 든다(0짜리도). 쓰면 빠져나온다. 또 쉬어도 더 깊어지지 않는다. 아이템은 쓴 것으로 치지 않고, 첫 차례에는 아무도 빠져 있지 않다(SQL 20270201100000_bone_trip.sql, 아래도).
 *   파묻기(bury): 노린 사람을 이번에 움직였어도 새 차례에 빠지게 한다. 피해는 없고 앞에 서기로 대신하지 못한다. 그 사람이 먼저 쓰러졌으면 헛친다.
 *   흡혈(sip): steps[step].sip이 있는 판에만 있다. 적의 공격(hit, big, all) 하나가 끝나면, 그것으로 우리의 체력이 실제로 닳은 만큼(방패가 막은 몫과 쓰러뜨리고 넘친 몫은 빼고, 여러 번과 여러 사람은 더해서)의 sip 백분율을 때린 적이 되찾는다. 최대 체력까지. 독과 되받기 같은 다른 피해는 세지 않는다(SQL 20270202100000_castle_trip.sql, 아래도).
 *   들이켜기(drink): big과 같은 센 한 번(끊기, 앞에 서기도 같다)이고 sip 대신 cfg.drink 백분율로 되찾는다.
 *   역린(fight.scale): steps[step].scale이 있는 판에만 있다. 차례마다 적 하나의 비늘이 벌어진다. 서 있는 적의 번호 차례로 돌고, 하나뿐이면 두 차례에 한 번이다. 기술로 그 적을 때릴 때마다 표식과 끊김을 곱하기 전의 피해의 scale 백분율이 맨 뒤에 더해진다(곱해지지 않는다). 불은 세지 않는다(SQL 20270203100000_dragon_trip.sql, 아래 둘도).
 *   성남(TripFoe.rage): 벌어진 비늘을 기술로 맞고 살아 있으면 성이 난다. 다음에 하는 공격 하나(여러 번, 모두 포함)가 cfg.rage 백분율이 된다. 겹치지 않고, 공격할 때까지 남는다(끊겼거나 다른 일을 하면 그대로 남는다).
 *   몸 말기(coil): 다음 차례에는 아무 비늘도 벌어지지 않는다. 돌던 차례는 그 다음에 이어진다.
 *   열기(fight.heat): steps[step].heat가 있는 판에만 있다. 0에서 시작해 cfg.brim에서 멈춘다. 우리가 때리는 기술(dmg가 있는 것)을 쓰면 한 칸 오르고 때리지 않는 기술을 쓰면 한 칸 내린다. 그 기술의 피해는 오르기 전의 칸으로 센다. 아이템, 불은 바꾸지 않는다. 한 칸마다 우리의 때림과 적의 공격이 heat 백분율만큼 커진다(방패를 빼기 전). 저절로 식지 않는다(SQL 20270204100000_volcano_trip.sql, 아래 둘도).
 *   터지기: 적이 모두 움직인 뒤 칸이 cfg.brim이면 터진다. 서 있는 적은 최대 체력의 cfg.scorch, 우리는 cfg.erupt 백분율만큼 다치고(방패가 막는다) 열기는 0이 된다. 적이 모두 쓰러지면 우리가 함께 쓰러졌어도 이긴 것이다.
 *   불 돋우기(stoke): 열기를 n칸 올린다. brk를 다 채우면 못 한다. 그 차례 적의 공격은 돋우기 전의 칸으로 세고, 넘치는 칸은 버린다.
 *   깨우기(call): 쓰러진 kin을 모두 최대 체력의 n%로 일으킨다. 없으면 자기 힘을 up만큼 올린다. root가 쓰러지면 남은 kin도 쓰러진다.
 *
 * 고른 것(move)은 짧은 글자로 적는다:
 *   w:<갈 곳>  a:<기술>[:<적 번호나 사람>]  t(차례 마치기)  g:<챙길 것>  e:a|b(낯선 곳)  c:<사람>:<0|1>(쉼터)
 *   둘의 필살기도 a:<기술>이다. 두 사람의 움직임을 함께 쓴다.
 *   i:<아이템>[:<사람>](평원의 전투에서만, 한 차례에 하나, 기력과 움직임을 쓰지 않음)
 */
/** 화면의 명령 셋: 공격, 스킬, 방어 */
export type TripAct = 'attack' | 'skill' | 'guard';
const ACTS: TripAct[] = ['attack', 'skill', 'guard'];
/** 새 원정에서만 있다. 사람 ID는 기술 상태, 적 번호는 미루기를 담는다. */
export interface TripEffects {
  bank?: number;
  bud?: number;
  mate?: string;
  pins?: Record<string, number>;
  /** 되비침: 이번 차례에 다른 사람이 마지막으로 쓴 기술. facet이면 다른 모습으로 쓴 것 */
  mirror?: string;
  facet?: number;
  /** 종: 울린 층(0~4. 칸이 있으면 달려 있다)과 큰 종의 힘 */
  bell?: number;
  toll?: number;
  /** 한 번 더 움직일 수 있다(움직이면 없어진다) */
  encore?: number;
  /** 포격: 노린 적, 떨어질 포탄의 수, 한 발의 힘 */
  aim?: number;
  rounds?: number;
  shell?: number;
  /** 우물: 남은 차례와 한 번의 회복 */
  well?: number;
  spring?: number;
  /** 두 모습 가운데 다른 쪽 */
  guise?: number;
  plant?: number;
  photo?: string;
  layer?: number;
  hidden?: number;
  ambush?: number;
  bird?: number;
  branch?: TripAct;
  lastHit?: number;
  protected?: number;
  returned?: number;
  muted?: number;
  charged?: number;
  harvested?: number;
  recharged?: number;
  gauge?: number;
  counter?: number;
  taunt?: number;
  summon?: number;
  remaining?: number;
  delay?: number;
  waited?: number;
  sketch?: number;
  recalled?: number;
}
export interface TripSkill {
  bank?: number;
  bud?: number;
  pass?: number;
  send?: number;
  join?: number;
  pull?: number;
  pin?: number;
  /** 앞 사람의 기술을 이만큼의 백분율로 한 번 더 쓴다. mirror는 지금 비친 기술(tripSkill이 채운다) */
  echo?: number;
  mirror?: string;
  bell?: number;
  again?: number;
  shell?: number;
  well?: number;
  /** 다른 모습일 때 바뀌는 칸. tripSkill이 지금 모습에 맞춰 합치고 뺀다 */
  form?: Partial<TripSkill>;
  stamp?: number;
  plant?: number;
  bite?: number;
  layer?: number;
  hide?: number;
  bird?: number;
  /** 고른 갈래와 표시. 큰 강화에도 같은 값이 남는다. */
  fork?: string;
  sign?: TripGift['sign'];
  trace?: number;
  recall?: number;
  special?: number;
  pair?: number;
  convert?: number;
  counter?: number;
  drain?: number;
  delay?: number;
  summon?: number;
  taunt?: number;
  cool?: number;
  id: string;
  who: string;
  name: string;
  cost: number;
  to: 'foe' | 'foes' | 'random' | 'self' | 'ally' | 'allies';
  dmg: number;
  hits: number;
  brk: number;
  burn: number;
  mark: number;
  weak: number;
  vs_burn: number;
  heal: number;
  shield: number;
  boost: number;
  energy: number;
  cover: number;
  /** 1이면 쓸 때 큰 그림이 나온다(화면만 쓴다) */
  big: number;
}
export interface TripMove {
  /** dive 잠기기, cheer 다른 적들의 힘을 올림(혼자면 자기), mend 자기 체력을 채움, thorn 가시 세우기, call 쓰러진 부하 깨우기, gale 맞바람 부르기, harden 껍질 다시 두르기, veil 장막 다시 두르기, rain 비(all이면 적들도 젖는다), drum 다른 적들의 힘과 충전을 올림(혼자면 자기 힘), comet 별 부르기, rewind 되감기, deepen 수압 올리기, verdict 낙인 찍힌 사람만 치기, bury 한 사람을 모래에 빠뜨리기, drink 큰 공격이고 들어온 피해를 크게 되찾기, coil 다음 차례에 비늘이 벌어지지 않게 하기, stoke 열기를 n칸 올리기, echo 앞 차례에 한 공격을 되풀이. still(갓 갈라진 적이 움직이지 않는 것)과 discharge(다 찬 적의 방전)는 표에 없고 화면에 보이는 데만 쓴다 */
  t: 'hit' | 'big' | 'all' | 'guard' | 'up' | 'dive' | 'cheer' | 'mend' | 'thorn' | 'call' | 'gale' | 'harden' | 'veil' | 'rain' | 'drum' | 'comet' | 'rewind' | 'echo' | 'deepen' | 'verdict' | 'bury' | 'drink' | 'coil' | 'stoke' | 'still' | 'discharge';
  dmg?: number;
  hits?: number;
  brk?: number;
  shield?: number;
  n?: number;
  /** 막지 못하면 한 번 맞을 때마다 쌓이는 독, 다음 공격에서 빠지는 힘(TripHero.boost가 0 아래로도 간다) */
  poison?: number;
  sap?: number;
  /** 막지 못하면 묶인다 */
  bind?: boolean;
  /** call, gale, harden, veil, comet, rewind, deepen: 할 것이 없을 때 대신 오르는 힘 */
  up?: number;
  /** veil: 다른 적 모두에게도 두른다. rain: 적들도 젖는다. mend: 적 모두의 체력을 채운다 */
  all?: boolean;
  /** 맞은 사람이 젖는다, 번개 공격, 젖은 사람을 노린다 */
  wet?: boolean;
  volt?: boolean;
  seek?: boolean;
  /** drum: 채우는 칸 */
  fill?: number;
  /** rewind: 자기 말고 제 편 하나를 되감는다 */
  ally?: boolean;
  /** echo: 되풀이할 공격의 종류. 표에는 없고 화면에 보이는 데만 쓴다 */
  as?: 'hit' | 'big' | 'all';
}
export interface TripFoeKind {
  name: string;
  hp: number;
  start: number;
  moves: TripMove[];
  /** 물속에 사는 적(화면만 쓴다) */
  water?: boolean;
  /** 쓰러질 때 우리 모두에게 쌓이는 독 */
  burst?: number;
  /** 머리의 수와, 하나가 처졌을 때 한 번 때리는 공격의 백분율 */
  heads?: number;
  droop?: number;
  /** 깨울 수 있는 부하, 쓰러지면 남은 부하도 함께 쓰러지는 우두머리, 쫓는 무리(화면만 쓴다) */
  kin?: boolean;
  root?: boolean;
  hunt?: boolean;
  /** 떠 있을 때 이만큼 맞으면 떨어진다, 껍질의 두께(무리의 힘을 곱하기 전) */
  fly?: number;
  crust?: number;
  /** 장막을 두르고 시작한다, 절반 아래가 되면 갈라진다 */
  veil?: boolean;
  split?: boolean;
  /** 충전하는 칸 수와 방전의 피해 */
  charge?: number;
  shock?: number;
}
export interface TripGift {
  id: string;
  fine?: boolean;
  fork?: string;
  sign?: '칼' | '방패' | '불' | '물방울' | '별' | '바람' | '하트' | '시계';
  who: string | null;
  name: string;
  text: string;
  /** 있으면 그 기술의 값을 patch로 바꾼다. 없으면 patch가 모두에게 드는 힘이다 */
  skill: string | null;
  patch: Record<string, number | string>;
}
/** 전투에서 쓰면 줄어드는 것(평원에만 있다). heal은 최대 체력의 백분율 */
export interface TripItem {
  id: string;
  name: string;
  n: number;
  heal: number;
  energy: number;
}
export interface TripGear {
  id: string;
  n: number;
  wide: boolean;
}
export interface TripRules {
  pair?: { id: string; name: string; who: [string, string]; need: number };
  /** 첫 쉼터에서 먹은 뒤의 보정(만분율). 최대 체력은 서버가 이미 더했다. */
  lunch?: Record<string, { dmg: number; shield: number }>;
  gear?: Record<string, Record<string, TripGear>>;
  heroes: Record<string, { name: string; hp: number; /** 방어력(백분율). 적의 공격이 100/def로 준다. 없으면 그대로 */ def?: number; skills: string[]; special?: string; gauge?: number; perks?: Record<string, number>; traits?: string[]; /** 등급의 번호(0이 R) */ level?: number; grade?: string; gear?: { version?: number; power: number | { atk: number; hp: number }; slots?: Record<string, { id: string; level: number }> } }>;
  /** 데려갈 수 있는 사람(차례대로) */
  crew: string[];
  skills: Record<string, TripSkill>;
  foes: Record<string, TripFoeKind>;
  packs: Record<string, string[][]>;
  /** 차례가 곧 뽑는 차례다 */
  gifts: TripGift[];
  steps: { always: string[]; one_of: string[]; early: number; /** 바람이 부는 곳: 늘어나는 백분율 */ wind?: number; /** 겹빛이 있는 곳: 흰빛의 피해 */ glow?: number; /** 낙뢰가 치는 곳: 번개의 피해(무리의 힘을 곱하기 전) */ bolt?: number; /** 별자리가 뜨는 곳: 둘을 이은 별빛의 피해 */ star?: number; /** 메아리가 울리는 곳: 마지막 명령이 울리는 백분율 */ echo?: number; /** 수압이 있는 곳: 차례마다 오르는 백분율 */ press?: number; /** 낙인이 찍히는 곳: 1 */ brand?: number; /** 모래늪이 있는 곳: 빠진 사람의 기술에 더 드는 기력 */ sand?: number; /** 흡혈이 있는 곳: 닳은 체력에서 때린 적이 되찾는 백분율 */ sip?: number; /** 역린이 있는 곳: 벌어진 비늘에 더 드는 백분율 */ scale?: number; /** 열기가 있는 곳: 한 칸마다 늘어나는 백분율 */ heat?: number }[];
  events: { id: string; hurt: number; heal: number }[];
  items?: TripItem[];
  /** 기술마다의 명령(별자리가 뜨는 곳에만) */
  acts?: Record<string, TripAct>;
  cfg: { energy: number; mark: number; weak: number; rest: number; revive: number; bond: number; plain?: number; /** 수가 몇 배로 큰 판인지(봇만 쓴다) */ unit?: number; /** 흡혈이 있는 곳에만: drink가 되찾는 백분율 */ drink?: number; /** 역린이 있는 곳에만: 성난 적의 공격(백분율) */ rage?: number; /** 나는 적과 껍질이 있을 때만 온다 */ fly?: number; fell?: number; crack?: number; /** 장막이 있는 적에게 들어가는 백분율 */ veil?: number; /** 낙뢰가 치는 곳에만: 모이는 사이, 젖은 쪽이 받는 번개의 백분율, 젖어 있는 차례, 튕긴 번개의 백분율 */ every?: number; wet?: number; soak?: number; back?: number; /** 별자리가 뜨는 곳에만: 하나와 셋을 이은 별빛의 백분율, 셋이 뜨는 백분율, 별이 떨어지기까지의 차례, 튼 별의 백분율 */ one?: number; three?: number; often?: number; far?: number; swerve?: number; /** 메아리가 울리는 곳에만: 적이 되풀이하는 공격의 백분율 */ again?: number; /** 수압이 있는 곳에만: 수압의 끝 */ most?: number; /** 열기가 있는 곳에만: 칸의 끝, 터질 때 우리와 적이 다치는 양(최대 체력의 백분율) */ brim?: number; erupt?: number; scorch?: number };
}
export interface TripHero {
  id: string;
  hp: number;
  max: number;
  shield: number;
  boost: number;
  acted: boolean;
  bond: number;
  poison?: number;
  /** 묶여 있다 */
  bound?: true;
  /** 젖어 있는 남은 차례 */
  wet?: number;
  /** 이번 차례에 기술로 준 피해의 합(낙인이 찍히는 곳에만) */
  dealt?: number;
  /** 발이 모래에 빠져 있다(모래늪이 있는 곳에만) */
  sunk?: true;
}
export interface TripFoe {
  stamp?: number;
  kind: string;
  hp: number;
  max: number;
  shield: number;
  burn: number;
  mark: boolean;
  weak: number;
  up: number;
  turn: number;
  /** 이번에 할 일: moves의 번호와 그 피해, 노리는 사람 */
  move: number;
  dmg: number;
  at: string | null;
  brk: number;
  broken: boolean;
  /** 물속에 있다 */
  under?: true;
  /** 머리 하나가 처져 있는 남은 차례 */
  droop?: number;
  /** 세운 가시: 한 번 때릴 때마다 되받는 피해 */
  thorn?: number;
  /** 떠 있다: 이만큼 더 맞으면 떨어진다 */
  air?: number;
  /** 떨어져 있다. 떨어진 차례에는 broken도 참이다 */
  fell?: true;
  /** 껍질의 두께 */
  crust?: number;
  /** 이번 차례에 빛을 남긴 사람(party 차례) */
  glow?: string[];
  /** 장막을 두르고 있다 */
  veil?: true;
  /** 아직 갈라질 수 있다 */
  whole?: true;
  /** 이번 차례에 갈라져 나왔다: 움직이지 않는다 */
  born?: true;
  /** 젖어 있는 남은 차례 */
  wet?: number;
  /** 찬 칸 */
  charge?: number;
  /** 방전한 뒤의 틈. 그 차례에는 broken도 참이다 */
  open?: true;
  /** 이번 차례가 시작될 때의 체력(별자리가 뜨는 곳에만) */
  was?: number;
  /** 성이 나 있다: 다음 공격이 세진다(역린이 있는 곳에만) */
  rage?: true;
  /** 앞 차례에 한 공격(moves의 번호, 메아리가 울리는 곳에만) */
  did?: number;
}
/** 다음 차례에 울릴 명령: 줄어든 피해(적마다), 방패, 회복, 힘(사람마다). at은 적의 번호나 사람, 모두에게나 자기에게면 null */
export interface TripLast {
  who: string;
  id: string;
  to: TripSkill['to'];
  at: string | null;
  dmg: number;
  shield: number;
  heal: number;
  boost: number;
}
export type TripWind = 'tail' | 'head';
export interface TripState {
  seed: number;
  step: number;
  phase: 'road' | 'fight' | 'gift' | 'event' | 'rest' | 'end';
  road: string[][];
  kinds: string[];
  party: TripHero[];
  gifts: string[];
  fight: { pair?: number; fx?: Record<string, TripEffects>; kind: string; turn: number; energy: number; cover: string | null; foes: TripFoe[]; /** 이번 차례에 아이템을 썼다 */ used?: true; /** 이번 차례의 바람(바람이 부는 곳에만) */ wind?: TripWind; /** 먹구름이 모인 사람, 막아 두었는지(낙뢰가 치는 곳에만) */ bolt?: string; held?: true; /** 이번 별자리와 켜진 수, 떨어지는 별: 부른 적, 피해, 남은 차례(별자리가 뜨는 곳에만) */ stars?: TripAct[]; lit?: number; comet?: { by: number; n: number; in: number }; /** 이번 차례에 마지막으로 쓴 명령(메아리가 울리는 곳에만) */ last?: TripLast; /** 이번 차례의 수압: 늘어나는 백분율(수압이 있는 곳에만) */ press?: number; /** 이번 차례에 낙인 찍힌 사람(낙인이 찍히는 곳에만) */ brand?: string; /** 비늘이 벌어진 적(이번 차례에 없으면 없다)과 마지막으로 벌어졌던 적(역린이 있는 곳에만) */ scale?: number; scaled?: number; /** 열기의 칸(열기가 있는 곳에만) */ heat?: number } | null;
  offer: string[];
  left: number;
  event: { id: string; who: string } | null;
  /** 남은 아이템의 수(평원) */
  items?: Record<string, number>;
  /** 동료마다 지금까지 들은 이야기 수(판을 시작할 때의 값) */
  tales: Record<string, number>;
  told: string[];
  turns: number;
  breaks: number;
  best: number;
  by: string;
  won: boolean | null;
}
/** 화면이 차례로 보여 줄 일 */
export type TripEvent =
  | { e: 'stamp'; i: number; n: number }
  /** 앞 사람의 기술을 되비춘다(id는 비친 기술) */
  | { e: 'mirror'; who: string; id: string }
  /** bell n은 울린 층(0이면 새로 닮), toll은 큰 종. well n은 남은 차례(3이면 새로 팜). form n은 1이면 다른 모습 */
  | { e: 'bank' | 'carry' | 'bud' | 'send' | 'join' | 'lend' | 'bell' | 'toll' | 'encore' | 'well' | 'form'; who: string; n: number }
  /** aim은 과녁, round는 늘어난 포탄의 수, shell은 떨어지기 시작(뒤에 foeHit이 이어진다) */
  | { e: 'pass' | 'pull' | 'pin' | 'loose' | 'aim' | 'round' | 'shell'; who: string; i: number; n: number }
  | { e: 'bloom'; who: string; n: number; bud?: true }
  | { e: 'plant' | 'bite' | 'layer' | 'hide' | 'bird'; who: string; n: number }
  | { e: 'gear'; who: string; id: string; key: string; n: number }
  | { e: 'use'; who: string; with?: string; id: string }
  | { e: 'foeHit'; i: number; n: number; block: number; hp: number; by: string; /** 껍질이 깎은 양 */ cut?: number; /** 벌어진 비늘을 맞힘 */ reverse?: true }
  | { e: 'foeDown' | 'break' | 'mark' | 'weak' | 'stun'; i: number }
  | { e: 'burn' | 'foeShield' | 'foeUp'; i: number; n: number }
  | { e: 'burned'; i: number; n: number; hp: number }
  | { e: 'swing'; i: number; big: boolean; all: boolean }
  | { e: 'hurt'; who: string; n: number; block: number; hp: number }
  | { e: 'down' | 'cover'; who: string }
  | { e: 'recall'; who: string }
  | { e: 'shield' | 'heal' | 'boost'; who: string; n: number }
  | { e: 'item'; id: string; n: number }
  /** poison n은 쌓인 독, poisoned는 닳은 체력 n과 남은 독 left, cure는 회복으로 준 뒤 남은 독 n, sap n은 빠지고 난 힘(TripHero.boost) */
  | { e: 'poison' | 'cure' | 'sap'; who: string; n: number }
  | { e: 'poisoned'; who: string; n: number; hp: number; left: number }
  | { e: 'dive' | 'rise'; i: number }
  | { e: 'droop'; i: number; n: number }
  | { e: 'foeHeal'; i: number; n: number; hp: number }
  /** 묶임과 풀림, 가시를 세움과 내림, 가시에 되받음, 부하를 부름과 일어남 */
  | { e: 'bind' | 'free'; who: string }
  | { e: 'thorn'; i: number; n: number }
  | { e: 'thornEnd' | 'call'; i: number }
  | { e: 'prick'; who: string; i: number; n: number; block: number; hp: number }
  | { e: 'wake'; i: number; hp: number }
  /** 껍질이 깨짐, 맞고도 떠 있음(남은 횟수), 떨어짐, 떠오름, 껍질을 두름, 맞바람을 부름, 새 차례의 바람 */
  | { e: 'crack' | 'fall' | 'gale'; i: number }
  | { e: 'air' | 'soar' | 'harden'; i: number; n: number }
  | { e: 'wind'; to: TripWind }
  /** 적이 수압을 더 올림, 새 차례의 수압(백분율. 바뀌지 않았으면 오지 않는다) */
  | { e: 'deepen'; i: number }
  | { e: 'press'; n: number }
  /** 새 차례에 who에게 낙인이 찍힘(없으면 오지 않는다), 적이 who에게 판결을 내림(뒤에 hurt), 헛침 */
  | { e: 'brand'; who: string }
  | { e: 'verdict'; i: number; who: string }
  | { e: 'miss'; i: number }
  /** 적이 who를 파묻음(그 사람이 없으면 miss), 새 차례에 who가 새로 빠짐, 기술을 써서 빠져나옴 */
  | { e: 'bury'; i: number; who: string }
  | { e: 'sink' | 'climb'; who: string }
  /** 적의 들이켜기(swing 대신), 적이 n을 되찾아 hp가 됨(big이면 들이켜기로), 다 막혀 하나도 되찾지 못함 */
  | { e: 'drink'; i: number }
  | { e: 'sip'; i: number; n: number; hp: number; big: boolean }
  | { e: 'balk'; i: number; big: boolean }
  /** 새 차례에 i번 적의 비늘이 벌어짐, 벌어진 비늘을 맞고 성이 남, 적이 몸을 맒 */
  | { e: 'scale' | 'rage' | 'coil'; i: number }
  /** 우리의 기술로 열기가 n칸이 됨(오름, 식음. 바뀌지 않았으면 오지 않는다), 끝까지 참, 적이 불을 돋워 n칸이 됨, 땅이 터짐(뒤에 적마다 blast, 사람마다 hurt) */
  | { e: 'heat' | 'cool'; n: number }
  | { e: 'brim' | 'erupt' }
  | { e: 'stoke'; i: number; n: number }
  | { e: 'blast'; i: number; n: number; block: number; hp: number }
  /** who의 빛이 남음, 흰빛이 터짐, 장막이 걷힘, by가 장막을 두름, 새 적 to가 갈라져 나옴(hp는 원래 적, n은 새 적의 체력) */
  | { e: 'glow'; i: number; who: string }
  | { e: 'flash'; i: number; n: number; block: number; hp: number }
  | { e: 'unveil'; i: number }
  | { e: 'veil'; i: number; by: number }
  | { e: 'split'; i: number; to: number; hp: number; n: number }
  /** 먹구름이 모임, 막아 둠, 번개가 떨어짐, 튕김 */
  | { e: 'gather' | 'hold' | 'dry'; who: string }
  | { e: 'bolt'; who: string; n: number; block: number; hp: number }
  | { e: 'bounce'; who: string; i: number; n: number; block: number; hp: number }
  /** 비, 젖음(남은 차례 n), 불이 꺼짐, 불이 붙지 않음, 마름(dry, foeDry) */
  | { e: 'rain'; i: number; all: boolean }
  | { e: 'wet'; who: string; n: number }
  | { e: 'foeWet'; i: number; n: number }
  | { e: 'douse' | 'fizz' | 'foeDry'; i: number }
  /** 칸이 참, 북, 방전, 방전한 뒤의 틈 */
  | { e: 'charge'; i: number; n: number; max: number }
  | { e: 'drum' | 'discharge' | 'open'; i: number }
  /** 새 별자리, 별이 켜짐, 다 이어짐, 적마다 드는 별빛, 방향을 튼 별 */
  | { e: 'stars'; list: TripAct[] }
  | { e: 'star'; at: number; who: string }
  | { e: 'align'; n: number }
  | { e: 'shine' | 'swerve'; i: number; n: number; block: number; hp: number }
  /** 별을 부름, 가까워짐, 떨어짐(뒤에 hurt), by가 i를 되감음 */
  | { e: 'comet'; i: number; n: number; in: number }
  | { e: 'near'; in: number }
  | { e: 'crash'; n: number }
  | { e: 'rewind'; by: number; i: number; n: number; hp: number }
  /** 우리의 메아리가 울림(맞을 적과 받을 사람), 적마다 듦, 적이 앞의 공격을 되풀이함(뒤에 hurt) */
  | { e: 'echo'; who: string; id: string; foes: number[]; to: string[] }
  | { e: 'ring'; i: number; n: number; block: number; hp: number }
  | { e: 'again'; i: number; all: boolean }
  | { e: 'say'; who: string }
  | { e: 'event'; who: string | null; n: number; gift: string | null }
  | { e: 'win' | 'lose' | 'turn' };

const MOD = 2147483647;
/** 한 판의 적(쓰러진 것까지) */
const MOST = 4;
/** 다음 난수로 0..n-1을 고른다(곱해도 2^53을 넘지 않는다) */
const roll = (s: { seed: number }, n: number) => {
  s.seed = (s.seed * 48271) % MOD;
  return s.seed % n;
};
/** 백분율 셈: 반올림 */
const pct = (n: number, p: number) => Math.floor((n * p + 50) / 100);

export const tripUp = (s: TripState) => s.party.filter((h) => h.hp > 0);
export const tripFoes = (s: TripState) => (s.fight?.foes ?? []).map((f, i) => ({ f, i })).filter((x) => x.f.hp > 0);
/** 고른 하나를 때리는 기술이 닿는 적(물속에 있지 않은 적) */
export const tripReach = (s: TripState) => tripFoes(s).filter((x) => !x.f.under);
// 교대할 동료까지 들어 있는 강화 목록은 같은 판의 기술 미리 보기에서 여러 번 쓴다.
const giftIndex = new WeakMap<TripGift[], Map<string, TripGift>>();
function giftOf(r: TripRules, id: string) {
  let index = giftIndex.get(r.gifts);
  if (!index) {
    index = new Map(r.gifts.map((g) => [g.id, g]));
    giftIndex.set(r.gifts, index);
  }
  return index.get(id);
}
/** 챙긴 것들이 모두에게 주는 힘의 합 */
export const tripPerk = (r: TripRules, s: TripState, key: string) =>
  s.gifts.reduce((sum, id) => {
    const g = giftOf(r, id);
    return sum + (g && !g.skill ? Number(g.patch[key] ?? 0) : 0);
  }, 0);

// 표의 값은 출발 때 고정한 장비에 이번 칸의 힘까지 곱한 수다.
function gearEvent(ev: TripEvent[] | undefined, who: string, key: string, item: TripGear) {
  ev?.push({ e: 'gear', who, id: item.id, key, n: item.n });
}

function gearSkill(r: TripRules, s: TripState, h: TripHero, k: TripSkill, ev?: TripEvent[]) {
  const gear = r.gear?.[h.id];
  if (!gear) return;
  const branch = r.acts?.[k.id];
  const hadShield = k.shield > 0;
  const order = s.party.filter((p) => p.acted).length;
  if (gear.lead && k.dmg && order <= Number(gear.lead.wide)) {
    k.brk += 1;
    gearEvent(ev, h.id, 'lead', gear.lead);
  }
  for (const [key, item] of Object.entries(gear)) {
    const { n, wide } = item;
    switch (key) {
      case 'tide': {
        const turns = Math.min(2, Math.floor(((s.fight?.turn ?? 1) - 1) / (wide ? 1 : 2)));
        if (!turns || !k.dmg) continue;
        k.dmg += n * turns;
        break;
      }
      case 'attackDamage': if (branch !== 'attack' || !k.dmg) continue; k.dmg += n; break;
      case 'skillDmg': if (branch !== 'skill' || !k.dmg) continue; k.dmg += n; break;
      case 'single': if (k.to !== 'foe' || !k.dmg) continue; k.dmg += n; break;
      case 'breakDmg': if (!k.brk || !k.dmg) continue; k.dmg += n; break;
      case 'lowDamage': if (!k.dmg || h.hp * 2 > h.max) continue; k.dmg += n; break;
      case 'vsFire': if (!k.dmg) continue; k.vs_burn += n; break;
      case 'delay': if (!k.delay) continue; k.dmg += n; break;
      case 'counter': if (!k.counter) continue; k.counter += n; break;
      case 'summon': if (!k.summon) continue; k.summon += n; break;
      case 'drain': if (!k.drain) continue; k.drain += n; break;
      case 'extraBoost': if (!k.boost) continue; k.boost += n; break;
      case 'extraBurn': if (!k.burn) continue; k.burn += n; break;
      case 'heal': if (!k.heal) continue; k.heal += n; break;
      case 'shield': if (!hadShield) continue; k.shield += n; break;
      case 'guardShield': if (branch !== 'guard') continue; k.shield += n; break;
      case 'lowShield': if (branch !== 'guard' || h.hp * 2 > h.max) continue; k.shield += n; break;
      default: continue;
    }
    if (key !== 'vsFire') gearEvent(ev, h.id, key, item);
  }
}

/** 강화와 지금 모습까지 합친 기술 */
function grown(r: TripRules, s: TripState, id: string, guise: boolean): TripSkill {
  const k = { ...r.skills[id] };
  for (const gift of s.gifts) {
    const g = giftOf(r, gift);
    if (g?.skill !== id) continue;
    // 갈래의 큰 강화는 기존 효과까지 합친 patch 하나로 온다.
    Object.assign(k, g.patch);
    if (g.fork) {
      k.fork = g.fork;
      k.sign = g.sign;
    }
  }
  if (k.form && guise) Object.assign(k, k.form);
  delete k.form;
  return k;
}
/** 비칠 때 백분율을 곱하는 칸과, 비치지 않는 칸 */
const SHADE = ['dmg', 'shield', 'heal', 'boost', 'counter', 'summon', 'burn'] as const;
const CLEAR = ['bank', 'bud', 'pass', 'send', 'join', 'pull', 'pin', 'again', 'bell', 'shell', 'well', 'recall', 'layer', 'fork', 'sign'] as const;
function mirrored(r: TripRules, s: TripState, k: TripSkill, fx: TripEffects): TripSkill {
  const m = grown(r, s, fx.mirror!, !!fx.facet);
  for (const key of CLEAR) delete m[key];
  for (const key of SHADE) if (m[key]) m[key] = Math.max(1, pct(m[key]!, k.echo!));
  // 비춘 기술의 성장과 배율을 먼저 적용하고, 지금 쓴 기술의 갈래만 남긴다.
  if (k.fork) {
    m.shield += k.shield;
    m.boost += k.boost;
    m.fork = k.fork;
    m.sign = k.sign;
  }
  return { ...m, id: k.id, who: k.who, name: k.name, cost: k.cost, big: k.big, echo: k.echo, mirror: fx.mirror };
}
/** 챙긴 것까지 더한 기술 값. cost에는 묶이거나 모래에 빠져서 더 쓰는 기력도 들어 있다. 되비침과 두 모습은 지금 할 일로 바뀌므로 to도 여기서 읽는다 */
export function tripSkill(r: TripRules, s: TripState | null, id: string, ev?: TripEvent[]): TripSkill {
  if (!s) return { ...r.skills[id] };
  const fx = s.fight?.fx?.[r.skills[id].who];
  let k = grown(r, s, id, !!fx?.guise);
  if (k.echo && fx?.mirror) k = mirrored(r, s, k, fx);
  if (k.dmg) k.dmg += tripPerk(r, s, 'dmg');
  if (k.burn) k.burn += tripPerk(r, s, 'burn');
  const own = s.party.find((p) => p.id === k.who);
  const perks = r.heroes[k.who]?.perks;
  if (own && k.convert) k.dmg += Math.min(own.shield, Math.floor((own.max * k.convert) / 100));
  if (perks) {
    if (k.dmg && own && own.hp * 2 <= own.max) k.dmg += perks.lowDamage ?? 0;
    if (k.dmg && r.acts?.[id] === 'attack') k.dmg += perks.attackDamage ?? 0;
    if (k.dmg) k.vs_burn += perks.vsFire ?? 0;
    if (k.burn) k.burn += perks.extraBurn ?? 0;
    if (k.boost) k.boost += perks.extraBoost ?? 0;
    if (k.summon) k.summon += perks.extraSummon ?? 0;
    if (k.counter) k.counter += perks.extraCounter ?? 0;
    if (k.drain) k.drain += perks.extraDrain ?? 0;
    if (k.shield) k.shield += perks.extraShield ?? 0;
    if (k.heal) {
      k.heal += perks.extraHeal ?? 0;
      k.shield += perks.healShield ?? 0;
    }
    if (k.dmg) {
      if (perks.lead && !s.party.some((p) => p.acted)) k.brk += perks.lead;
      if (k.brk) k.dmg += perks.breakDmg ?? 0;
      if (k.delay) k.dmg += perks.delayDamage ?? 0;
      if (k.to === 'foe') k.dmg += perks.single ?? 0;
      if (r.acts?.[id] === 'skill') k.dmg += perks.skillDmg ?? 0;
      const elapsed = (s.fight?.turn ?? 1) - 1;
      if (perks.tide) k.dmg += Math.min(2, elapsed) * perks.tide;
      if (perks.slowTide) k.dmg += Math.min(2, Math.floor(elapsed / 2)) * perks.slowTide;
    }
    if (r.acts?.[id] === 'guard' && own && own.hp * 2 <= own.max) k.shield += perks.lowShield ?? 0;
    if (r.acts?.[id] === 'guard') k.shield += perks.guardShield ?? 0;
  }
  if (fx && k.dmg) {
    if (k.layer && fx.photo === id) k.dmg += k.layer * Math.min(2, (fx.layer ?? 0) + 1);
    if (fx.ambush) k.dmg += fx.ambush;
  }
  if (own && r.gear) gearSkill(r, s, own, k, ev);
  const lunch = r.lunch?.[k.who];
  if (lunch) {
    k.dmg += Math.floor((k.dmg * lunch.dmg + 5000) / 10000);
    k.shield += Math.floor((k.shield * lunch.shield + 5000) / 10000);
  }
  if (k.special) return k;
  if (own?.bound) k.cost += 1;
  if (own?.sunk) k.cost += r.steps[s.step]?.sand ?? 0;
  if (fx?.bird) k.cost = Math.max(0, k.cost - 1);
  return k;
}
export function tripCanUse(r: TripRules, s: TripState, id: string) {
  const k = r.skills[id];
  const h = k && s.party.find((p) => p.id === k.who);
  if (!h || s.phase !== 'fight' || !s.fight || h.hp <= 0 || h.acted) return false;
  if (k.pair) {
    const pair = r.pair;
    if (!pair || pair.id !== id || (s.fight.pair ?? 0) < pair.need) return false;
    if (!s.party.some((p) => p.id === pair.who[1] && p.hp > 0 && !p.acted)) return false;
  } else if (k.special && (s.fight.fx?.[h.id]?.gauge ?? 0) < (r.heroes[h.id].gauge ?? Infinity)) return false;
  const now = tripSkill(r, s, id);
  return now.cost <= s.fight.energy && ((now.to !== 'foe' && now.to !== 'random') || tripReach(s).length > 0);
}
/** 이 아이템을 지금 쓸 수 있는지. 회복은 쓰러지지 않고 다치거나 독이 쌓이거나 묶인 사람에게만 */
export function tripCanItem(r: TripRules, s: TripState, id: string, at?: string) {
  const it = r.items?.find((x) => x.id === id);
  if (!it || s.phase !== 'fight' || !s.fight || s.fight.used || !((s.items?.[id] ?? 0) > 0)) return false;
  return it.heal ? s.party.some((p) => p.id === at && p.hp > 0 && (p.hp < p.max || !!p.poison || !!p.bound)) : at === undefined;
}
/** 막기와 힘 모으기의 크기. 원정은 표의 값 그대로이고, 평원은 무리의 힘을 곱한다 */
export const tripGrow = (r: TripRules, s: TripState, n: number) => (r.cfg.plain ? pct(n, r.steps[s.step].early) : n);
/** 쌓이는 독의 크기. 여러 차례 닳으므로 무리의 힘이 는 만큼의 절반만 는다(불과 같다) */
export const tripVenom = (r: TripRules, s: TripState, n: number) => pct(n, Math.floor((100 + r.steps[s.step].early) / 2));
/** 깨울 수 있는 쓰러진 부하 */
export const tripFallen = (r: TripRules, s: TripState) => (s.fight?.foes ?? []).map((f, i) => ({ f, i })).filter((x) => x.f.hp <= 0 && r.foes[x.f.kind].kin);
/** 되풀이할 공격: 앞 차례에 한 것. 할 일이 echo가 아니거나 앞 차례에 때리지 못했으면 없다 */
export const tripAgain = (r: TripRules, f: TripFoe): TripMove | undefined => {
  const { moves } = r.foes[f.kind];
  return moves[f.move].t === 'echo' && f.did !== undefined ? moves[f.did] : undefined;
};
/** 적이 이번에 때리는 횟수 */
export const tripHits = (r: TripRules, f: TripFoe) => {
  const n = (tripAgain(r, f) ?? r.foes[f.kind].moves[f.move]).hits ?? 1;
  return f.droop && n > 1 ? n - 1 : n;
};
/** 이번 차례의 바람이 이쪽 편이면 늘어난 값, 아니면 그대로 */
export const tripGust = (r: TripRules, s: TripState, n: number, side: TripWind) => (s.fight?.wind === side ? pct(n, 100 + (r.steps[s.step].wind ?? 0)) : n);
/** 이 적의 gale이 다음 바람을 바꾸는지: 맞바람 차례이고 먼저 부를 다른 적이 없을 때 */
export const tripGales = (r: TripRules, s: TripState, foe: TripFoe) =>
  s.fight?.wind === 'head' && tripFoes(s).find((x) => !x.f.broken && r.foes[x.f.kind].moves[x.f.move].t === 'gale')?.f === foe;
/** 다음 차례의 바람(예고한 gale까지) */
export const tripNextWind = (r: TripRules, s: TripState): TripWind =>
  s.fight?.wind === 'tail' || tripFoes(s).some((x) => tripGales(r, s, x.f)) ? 'head' : 'tail';
/** 때림 한 번에 이번 차례의 수압을 셈한 값. 수압이 없는 판이면 그대로 */
export const tripPressed = (s: TripState, n: number) => (s.fight?.press ? pct(n, 100 + s.fight.press) : n);
/** 때림 한 번에 지금 열기를 셈한 값. 열기가 없는 판이면 그대로 */
export const tripWarm = (r: TripRules, s: TripState, n: number) => (s.fight?.heat ? pct(n, 100 + s.fight.heat * (r.steps[s.step].heat ?? 0)) : n);
/** n에서 한 단 오른 수압 */
const deeper = (r: TripRules, s: TripState, n: number) => Math.min(r.cfg.most ?? 0, n + (r.steps[s.step].press ?? 0));
/** 수압: 이번 차례(now), 다음 차례(next), 적이 예고한 deepen까지 셈한 다음 차례(deep), 끝(most). 모두 늘어나는 백분율. by는 수압을 올리게 될 적들. 없는 판이면 null */
export function tripPress(r: TripRules, s: TripState) {
  const now = s.fight?.press;
  if (now === undefined) return null;
  const next = deeper(r, s, now);
  const most = r.cfg.most ?? 0;
  const by: number[] = [];
  let deep = next;
  for (const { f, i } of tripFoes(s)) {
    if (f.broken || f.born || deep >= most || r.foes[f.kind].moves[f.move].t !== 'deepen') continue;
    if ((f.stamp === 3 || s.fight?.fx?.[i]?.delay) && !tripFull(r, f)) continue;
    deep = deeper(r, s, deep);
    by.push(i);
  }
  return { now, next, deep, most, by };
}
/** 지금까지 준 피해로 낙인이 찍힐 사람: 합이 가장 큰 서 있는 사람, 같으면 앞사람. 아무도 때리지 않았으면 undefined */
const branded = (party: TripHero[]) =>
  party.reduce<TripHero | undefined>((a, p) => (p.hp > 0 && (p.dealt ?? 0) > (a?.dealt ?? 0) ? p : a), undefined)?.id;
/** 낙인: 이번 차례에 찍혀 있는 사람(now), 지금 차례를 마치면 찍힐 사람(next, 적이 할 일까지 해 보고 고른다), 사람마다 이번 차례에 준 피해(dealt). 없으면 null. 찍히지 않는 판이면 통째로 null */
export function tripBrand(r: TripRules, s: TripState) {
  if (!s.fight || !r.steps[s.step]?.brand) return null;
  let next = branded(s.party) ?? null;
  if (next && s.phase === 'fight') {
    const c = structuredClone(s);
    tripPlay(r, c, 't');
    // 이기거나 지면 다음 차례가 없으므로 지금 모습으로 둔다
    if (c.phase === 'fight') next = c.fight!.brand ?? null;
  }
  return { now: s.fight.brand ?? null, next, dealt: Object.fromEntries(s.party.map((p) => [p.id, p.dealt ?? 0])) };
}
/** 이 기술을 지금 쓰고 차례를 마치면 낙인이 찍힐 사람. 아무도 아니면 who가 null. 아무나 때리는 기술은 어디에 맞을지 몰라 달라질 수 있으면 sure가 false다. 쓸 수 없거나 그것으로 이기거나 찍히지 않는 판이면 null */
export function tripBrands(r: TripRules, s: TripState, id: string, at?: string): { who: string | null; sure: boolean } | null {
  if (!s.fight || !r.steps[s.step]?.brand || !tripCanUse(r, s, id)) return null;
  const k = tripSkill(r, s, id);
  if (k.to === 'random') {
    const foes = tripReach(s);
    if (foes.length > 1) {
      const high = Math.max(...foes.map(({ i }) => tripStrike(r, s, id, i).hits.reduce((sum, n) => sum + n, 0)));
      const half = k.pair ? Math.floor(high / 2) : 0;
      const who = branded(s.party.map((p) => {
        const add = p.id === k.who ? high - half : p.id === r.pair?.who[1] ? half : 0;
        return add ? { ...p, dealt: (p.dealt ?? 0) + add } : p;
      }));
      // 어느 적이 남느냐에 따라 적 차례와 살아남는 동료가 달라진다.
      return { who: who ?? null, sure: false };
    }
    const c = structuredClone(s);
    act(r, c, id, at, []);
    if (c.phase !== 'fight') return null;
    tripPlay(r, c, 't');
    return { who: c.phase === 'fight' ? c.fight!.brand ?? null : null, sure: true };
  }
  const c = structuredClone(s);
  act(r, c, id, at, []);
  return c.phase === 'fight' ? { who: tripBrand(r, c)!.next, sure: true } : null;
}
/** 모래늪: 지금 빠져 있는 사람들(now), 지금 차례를 마치면 빠져 있을 사람들(next, 적이 할 일까지 해 보고 고른다), 적이 이번에 파묻을 사람과 그 적(bury), 빠졌을 때 더 드는 기력(more). 모래늪이 없는 판이면 null */
export function tripSand(r: TripRules, s: TripState) {
  const more = r.steps[s.step]?.sand;
  if (!s.fight || !more) return null;
  const c = structuredClone(s);
  // 기절하거나 대상이 쓰러지면 파묻기가 나가지 않는다. 같은 모의 차례의 실제 사건을 쓴다.
  const ev = c.phase === 'fight' ? tripPlay(r, c, 't') : [];
  const bury = ev.flatMap((e) => e.e === 'bury' ? [{ i: e.i, who: e.who }] : []);
  // 이기거나 지면 다음 차례가 없으므로 아무도 없다
  const next = c.phase === 'fight' ? c.party.filter((p) => p.sunk).map((p) => p.id) : [];
  return { now: s.party.filter((p) => p.sunk && p.hp > 0).map((p) => p.id), next, bury, more };
}
/** 흡혈: 서 있는 적마다 지금 차례를 마치면 되찾을 양(n), 가득 찬 것에 막히지 않았다면 되찾을 양(full), 우리에게서 닳게 할 체력(lost), 들이켜기인지(big). 공격하지 않거나 못 하는 적은 모두 0. 흡혈이 없는 판이면 null */
export function tripSips(r: TripRules, s: TripState) {
  const rate = r.steps[s.step]?.sip;
  if (!s.fight || !rate) return null;
  const foes = tripFoes(s).map(({ f, i }) => ({ i, n: 0, full: 0, lost: 0, big: !f.broken && r.foes[f.kind].moves[f.move].t === 'drink' }));
  if (s.phase !== 'fight') return foes;
  const c = structuredClone(s), hp = new Map(s.party.map((p) => [p.id, p.hp]));
  let now: (typeof foes)[number] | undefined;
  for (const e of tripPlay(r, c, 't')) {
    if (e.e === 'swing' || e.e === 'drink') now = foes.find((x) => x.i === e.i);
    else if (e.e === 'hurt') {
      if (now) now.lost += Math.min(hp.get(e.who)!, e.n);
      hp.set(e.who, e.hp);
    } else if (e.e === 'bloom' && e.bud) {
      // 맞은 뒤 바로 회복하면 다음 타격은 그만큼 회복한 체력에서 시작한다.
      hp.set(e.who, hp.get(e.who)! + e.n);
    } else if (e.e === 'sip') {
      const foe = foes.find((x) => x.i === e.i);
      if (foe) foe.n = e.n;
      now = undefined;
    } else if (now && (('i' in e && e.i !== now.i) || e.e === 'balk' || e.e === 'bolt' || e.e === 'crash' || e.e === 'erupt' || e.e === 'burned' || e.e === 'turn')) {
      // 체력이 가득 차면 sip이 없다. 장비와 특성은 한 공격의 타격 사이에도 끼므로 공격이 끝날 때만 놓는다.
      now = undefined;
    }
  }
  for (const x of foes) x.full = pct(x.lost, x.big ? (r.cfg.drink ?? rate) : rate);
  return foes;
}
/** 그 기술을 지금 쓰고 차례를 마쳤을 때의 tripSips. 쓸 수 없거나, 그것으로 이기거나, 아무나 때리는 기술이라 미리 알 수 없으면 null */
export function tripSipsBy(r: TripRules, s: TripState, id: string, at?: string) {
  if (!s.fight || !r.steps[s.step]?.sip || !tripCanUse(r, s, id) || tripSkill(r, s, id).to === 'random') return null;
  const c = structuredClone(s);
  act(r, c, id, at, []);
  return c.phase === 'fight' ? tripSips(r, c) : null;
}
/** 역린: 지금 비늘이 벌어진 적(now), 지금 차례를 마치면 벌어질 적(next, 적이 할 일까지 해 보고 고른다), 벌어진 비늘에 더 드는 백분율(more), 성난 적의 공격(rage 백분율), 이번에 몸을 말 적들(coil). 없으면 null. 역린이 없는 판이면 통째로 null */
export function tripScale(r: TripRules, s: TripState): { now: number | null; next: number | null; more: number; rage: number; coil: number[] } | null {
  const more = r.steps[s.step]?.scale;
  if (!s.fight || !more) return null;
  const c = structuredClone(s);
  if (c.phase === 'fight') tripPlay(r, c, 't');
  const { scale } = s.fight;
  return {
    now: scale !== undefined && s.fight.foes[scale].hp > 0 ? scale : null,
    // 이기거나 지면 다음 차례가 없다
    next: c.phase === 'fight' ? (c.fight!.scale ?? null) : null,
    more, rage: r.cfg.rage ?? 100,
    coil: tripFoes(s).filter(({ f }) => !f.broken && r.foes[f.kind].moves[f.move].t === 'coil').map((x) => x.i),
  };
}
/** 이 적이 지금 성나 있는지(on), 이번에 할 공격 한 번의 세기(now), 성이 나면 그 세기(then). 이번에 공격하지 않으면 둘 다 0이고 성은 다음 공격까지 남는다. 역린이 없는 판이면 null */
export function tripRage(r: TripRules, s: TripState, foe: TripFoe): { on: boolean; now: number; then: number } | null {
  if (!s.fight || !r.steps[s.step]?.scale) return null;
  const hits = !foe.broken && !!foe.dmg;
  return { on: !!foe.rage, now: hits ? tripPower(r, s, foe) : 0, then: hits ? tripPower(r, s, { ...foe, rage: true }) : 0 };
}
/** 터질 때 받을 피해가 방패를 지난 뒤 */
const burnt = (x: { hp: number; max: number; shield: number }, p: number) => {
  const was = pct(x.max, p);
  const block = Math.min(x.shield, was);
  return { n: was - block, block, hp: Math.max(0, x.hp - (was - block)) };
};
/**
 * 열기: 지금 칸(now)과 끝(max), 한 칸마다 커지는 백분율(more), 지금 커진 백분율(up), 불을 돋울 적들(stoke),
 * 지금 차례를 마치면 터지는지(erupts), 새 차례의 칸(next, 이기거나 지면 null), 터질 때 사람과 적이 다칠 양(party, foes).
 * 다칠 양은 erupts면 적이 할 일까지 해 본 뒤의 값이고, 아니면 지금 이 모습에서 터진다고 친 값이다. 열기가 없는 판이면 null
 */
export function tripHeat(r: TripRules, s: TripState) {
  const now = s.fight?.heat;
  if (!s.fight || now === undefined) return null;
  const more = r.steps[s.step].heat ?? 0;
  const c = structuredClone(s);
  const ev = c.phase === 'fight' ? tripPlay(r, c, 't') : [];
  const at = ev.findIndex((e) => e.e === 'erupt');
  const party: { who: string; n: number; block: number; hp: number }[] = [];
  const foes: { i: number; n: number; block: number; hp: number }[] = [];
  if (at < 0) {
    for (const p of tripUp(s)) party.push({ who: p.id, ...burnt(p, r.cfg.erupt ?? 0) });
    for (const x of tripFoes(s)) foes.push({ i: x.i, ...burnt(x.f, r.cfg.scorch ?? 0) });
  } else for (const e of ev.slice(at)) {
    if (e.e === 'hurt') party.push({ who: e.who, n: e.n, block: e.block, hp: e.hp });
    else if (e.e === 'blast') foes.push({ i: e.i, n: e.n, block: e.block, hp: e.hp });
  }
  return {
    now, max: r.cfg.brim ?? 0, more, up: now * more,
    stoke: tripFoes(s).filter(({ f }) => !f.broken && r.foes[f.kind].moves[f.move].t === 'stoke').map((x) => x.i),
    erupts: at >= 0, next: c.phase === 'fight' ? (c.fight!.heat ?? 0) : null, party, foes,
  };
}
/** 이 기술을 지금 쓴 뒤의 tripHeat(now가 쓴 뒤의 칸이다). 아무나 때리는 기술은 어디에 맞을지 몰라 때리기 전의 모습으로 세고 sure가 false다. 쓸 수 없거나 그것으로 이기면 null */
export function tripHeats(r: TripRules, s: TripState, id: string, at?: string) {
  if (s.fight?.heat === undefined || !tripCanUse(r, s, id)) return null;
  const c = structuredClone(s);
  const sure = tripSkill(r, s, id).to !== 'random';
  if (sure) act(r, c, id, at, []);
  else warm(r, c, 1, []);
  return c.phase === 'fight' ? { ...tripHeat(r, c)!, sure } : null;
}
/** 다 차서 다음에 움직일 때 방전하는지 */
export const tripFull = (r: TripRules, f: TripFoe) => f.hp > 0 && !!f.charge && f.charge >= r.foes[f.kind].charge!;
/** 적의 다음 공격 한 번의 세기. 다 찬 적은 방전의 세기 */
export const tripPower = (r: TripRules, s: TripState, f: TripFoe, shock = tripFull(r, f)) => {
  let n = (shock ? tripGrow(r, s, r.foes[f.kind].shock ?? 0) : f.dmg) + f.up;
  if (r.foes[f.kind].moves[f.move].t === 'echo') n = pct(n, r.cfg.again ?? 100);
  if (f.weak > 0) n = pct(n, r.cfg.weak);
  if (!shock && f.rage) n = pct(n, r.cfg.rage ?? 100);
  if (!shock && f.droop && (r.foes[f.kind].moves[f.move].hits ?? 1) === 1) n = pct(n, r.foes[f.kind].droop ?? 100);
  return Math.max(1, tripWarm(r, s, tripPressed(s, tripGust(r, s, n, 'head'))));
};
/** 번개의 피해. 젖었으면 커진다 */
const zap = (r: TripRules, n: number, wet: unknown) => (wet ? pct(n, r.cfg.wet ?? 100) : n);
/** 방어력으로 줄어든 적의 공격. 독과 최대 체력의 몫으로 다치는 것에는 들지 않는다 */
const ward = (r: TripRules, p: TripHero, n: number) => {
  const def = r.heroes[p.id]?.def;
  return def ? Math.floor((n * 100 + Math.floor(def / 2)) / def) : n;
};
/** 모두를 때릴 때 서 있는 사람 가운데 가장 크게 맞을 수. 한 사람을 노릴 때처럼 방패는 따로 센다. */
export const tripMost = (r: TripRules, s: TripState, n: number, volt = false) =>
  tripUp(s).reduce((max, p) => Math.max(max, ward(r, p, zap(r, n, volt && p.wet))), 0);
/** 그 사람이 받을 피해(번개 공격이면 젖은 것까지) */
export const tripBlow = (r: TripRules, s: TripState, f: TripFoe, p: TripHero) =>
  ward(r, p, zap(r, tripPower(r, s, f), p.wet && (tripFull(r, f) || r.foes[f.kind].moves[f.move].volt)));
/** 튕긴 번개가 갈 적: 체력이 가장 많은 적, 같으면 앞 번호 */
const tallest = (s: TripState) => tripFoes(s).reduce<{ f: TripFoe; i: number } | null>((a, x) => (a && a.f.hp >= x.f.hp ? a : x), null);
/** 이 기술을 쓰면 낙뢰를 막게 되는지: 표시된 사람이 방패를 얻거나 누가 앞에 설 때 */
export function tripHolds(r: TripRules, s: TripState, id: string, at?: string) {
  const who = s.fight?.bolt;
  if (!who || s.fight!.held) return false;
  const k = tripSkill(r, s, id);
  if (r.heroes[k.who].perks?.overflow && (k.heal || k.drain) && tripCanUse(r, s, id)) {
    if (k.to === 'foe' && (at === undefined || !tripReach(s).some((x) => String(x.i) === at))) return false;
    const preview = structuredClone(s);
    act(r, preview, id, at, []);
    return !!preview.fight?.held;
  }
  if (k.pull && k.who === who && at !== undefined && s.fight!.foes[+at]?.shield) return true;
  const rod = r.gear?.[k.who]?.rod;
  return !!(rod && (rod.wide || k.who === who)) || !!k.cover || (k.shield > 0 && (k.to === 'allies' || (k.to === 'ally' ? at : k.who) === who));
}
/** 낙뢰: 모이기까지 남은 차례와, 모였으면 누구에게 얼마가 떨어지고 막으면 누구에게 얼마가 튕기는지(적이 예고한 비까지). 치지 않는 곳이면 null */
export function tripStorm(r: TripRules, s: TripState) {
  const f = s.fight;
  const n = r.steps[s.step]?.bolt;
  if (!f || !n) return null;
  const every = r.cfg.every ?? 1;
  const wait = (every - (f.turn % every)) % every;
  const p = s.party.find((q) => q.id === f.bolt && q.hp > 0);
  const to = tallest(s);
  if (!p || !to) return { in: wait, bolt: null };
  const cover = tripGuard(s);
  let wet = !!p.wet;
  let soaked = !!to.f.wet;
  for (const { f: foe, i } of tripFoes(s)) {
    if (foe.broken || tripFull(r, foe) || f.fx?.[i]?.delay || foe.stamp === 3) continue;
    const m = r.foes[foe.kind].moves[foe.move];
    if (m.t === 'rain' && m.all) soaked = true;
    wet ||= m.t === 'rain' || (!!m.wet && (m.t === 'all' || (cover?.id ?? foe.at) === p.id));
  }
  const power = tripGrow(r, s, n);
  return { in: wait, bolt: { who: p.id, n: zap(r, power, wet), held: !!f.held, to: to.i, back: zap(r, pct(power, r.cfg.back ?? 100), soaked) } };
}
/** n개를 다 이은 별빛의 피해 */
const shineOf = (r: TripRules, s: TripState, n: number) => pct(r.steps[s.step].star ?? 0, n === 1 ? (r.cfg.one ?? 100) : n === 3 ? (r.cfg.three ?? 100) : 100);
/** 튼 별이 갈 적 */
const swerveTo = (s: TripState) => {
  const by = s.fight!.comet!.by;
  return s.fight!.foes[by].hp > 0 ? by : (tallest(s)?.i ?? -1);
};
/** 이 적의 comet이 별을 부르는지: 하늘이 비었고 먼저 부를 다른 적이 없을 때 */
export const tripCalls = (r: TripRules, s: TripState, foe: TripFoe) =>
  !s.fight?.comet && tripFoes(s).find((x) => !x.f.broken && r.foes[x.f.kind].moves[x.f.move].t === 'comet')?.f === foe;
/** 하늘: 별자리와 켜진 수, 다 이으면 들 피해, 떨어지는 별과 지금 틀면 맞을 적. 별자리가 뜨지 않는 곳이면 null */
export function tripSky(r: TripRules, s: TripState) {
  const f = s.fight;
  if (!f || !r.steps[s.step]?.star) return null;
  const stars = f.stars ?? [];
  const lit = f.lit ?? 0;
  const to = f.comet ? swerveTo(s) : -1;
  return {
    stars, lit, full: stars.length > 0 && lit === stars.length, shine: shineOf(r, s, stars.length),
    comet: f.comet ? { ...f.comet, to, back: pct(f.comet.n, r.cfg.swerve ?? 100) } : null,
  };
}
/** 이 기술을 쓰면 켜질 별과 그것으로 다 이어지는지. 켜지지 않으면 null */
export function tripLights(r: TripRules, s: TripState, id: string) {
  const { stars, lit: at = 0 } = s.fight ?? {};
  return stars && at < stars.length && r.acts?.[id] === stars[at] ? { at, full: at + 1 === stars.length } : null;
}
/** 이 기술로 별자리가 다 이어질 때 적마다 들 별빛과 튼 별이 갈 곳. 이어지지 않으면 null. 아무나 때리는 기술은 어디에 맞을지 알 수 없어 쓰기 전의 모습으로 센다 */
export function tripLinks(r: TripRules, s: TripState, id: string, at?: string) {
  if (!tripLights(r, s, id)?.full || !tripCanUse(r, s, id)) return null;
  const c = structuredClone(s);
  const n = shineOf(r, s, c.fight!.stars!.length);
  const back = c.fight!.comet && pct(c.fight!.comet.n, r.cfg.swerve ?? 100);
  if (tripSkill(r, s, id).to !== 'random') {
    // 별이 켜지지 않게 두고 기술만 써 본다
    delete c.fight!.stars;
    act(r, c, id, at, []);
  }
  const shine = tripFoes(c).map((x) => ({ i: x.i, n }));
  if (!shine.length || !back) return { shine, comet: null };
  for (const x of shine) {
    const foe = c.fight!.foes[x.i];
    foe.hp = Math.max(0, foe.hp - Math.max(0, n - foe.shield));
  }
  const to = swerveTo(c);
  return { shine, comet: to < 0 ? null : { i: to, n: back } };
}
/** 되감을 적: 자기, ally면 자기 말고 가장 많이 닳은 제 편(같으면 앞 번호). 없으면 -1 */
const rewindTo = (foes: { hp: number; was?: number }[], m: TripMove, i: number) => {
  if (!m.ally) return i;
  let to = -1;
  const lost = (x: { hp: number; was?: number }) => Math.max(0, (x.was ?? x.hp) - x.hp);
  foes.forEach((x, k) => {
    if (k !== i && x.hp > 0 && (to < 0 || lost(x) > lost(foes[to]))) to = k;
  });
  return to;
};
/** 이번 차례 끝에 되감길 것들: 되감는 적, 되감기는 적, 돌아갈 체력. 앞 번호의 적이 먼저 고치거나 되감는 것까지 센다. 되찾을 것이 없으면 빠진다 */
export function tripRewinds(r: TripRules, s: TripState) {
  const out: { by: number; i: number; to: number }[] = [];
  if (!s.fight) return out;
  const foes = s.fight.foes.map((f) => ({ hp: f.hp, max: f.max, was: f.was }));
  for (const { f, i } of tripFoes(s)) {
    if (f.broken || f.born || tripFull(r, f)) continue;
    const m = r.foes[f.kind].moves[f.move];
    if (m.t === 'mend') for (const x of m.all ? foes : [foes[i]]) if (x.hp > 0) x.hp = Math.min(x.max, x.hp + tripGrow(r, s, m.n ?? 0));
    if (m.t !== 'rewind') continue;
    const to = foes[rewindTo(foes, m, i)];
    if (!to || (to.was ?? 0) <= to.hp) continue;
    to.hp = to.was!;
    out.push({ by: i, i: foes.indexOf(to), to: to.hp });
  }
  return out;
}
/** 이번 차례의 별자리를 뽑는다: 서 있는 사람들이 받은 기력으로 순서대로 다 할 수 있는 것 가운데 하나 */
function constellation(r: TripRules, s: TripState) {
  const f = s.fight!;
  const before = f.stars?.join() ?? '';
  const crew = tripUp(s).map((p) => r.heroes[p.id].skills.map((id) => ({ act: ACTS.indexOf(r.acts![id]), k: tripSkill(r, s, id) })));
  const can = (seq: number[], energy: number, used: number): boolean =>
    !seq.length || crew.some((list, h) => !(used & (1 << h)) && list.some((x) => x.act === seq[0] && x.k.cost <= energy && can(seq.slice(1), energy - x.k.cost + x.k.energy, used | (1 << h))));
  let n = Math.min(2, crew.length);
  if (crew.length > 2 && roll(s, 100) < (r.cfg.often ?? 0)) n = 3;
  delete f.stars;
  delete f.lit;
  for (; n > 0; n--) {
    const all: number[][] = [];
    for (let code = 0; code < 3 ** n; code++) {
      const seq = Array.from({ length: n }, (_, k) => Math.floor(code / 3 ** (n - 1 - k)) % 3);
      if ((n < 2 || seq.some((v) => v !== seq[0])) && can(seq, f.energy, 0)) all.push(seq);
    }
    const names = all.map((seq) => seq.map((v) => ACTS[v]));
    const fresh = names.filter((x) => x.join() !== before);
    const list = fresh.length ? fresh : names;
    if (!list.length) continue;
    f.stars = list[roll(s, list.length)];
    return;
  }
}
/** 이번 차례에 빛을 남긴 사람, 아직 남기지 않은 서 있는 사람, 다 모였는지. 겹빛이 없는 곳이면 null */
export function tripGlow(r: TripRules, s: TripState, foe: TripFoe) {
  if (!r.steps[s.step]?.glow) return null;
  const lit = foe.glow ?? [];
  const need = tripUp(s).map((p) => p.id).filter((id) => !lit.includes(id));
  return { lit, need, full: !need.length };
}
/** 이 적이 veil로 장막을 두를 적들. 없으면 자기 힘을 올린다 */
export const tripVeils = (s: TripState, m: TripMove, i: number) => tripFoes(s).filter((x) => !x.f.veil && (m.all || x.i === i));
/** 이 체력이면 갈라지는지 */
const halves = (foe: TripFoe, hp = foe.hp) => !!foe.whole && hp > 1 && hp * 2 < foe.max;
type Guise = Pick<TripFoe, 'air' | 'fell' | 'broken' | 'crust' | 'veil'>;
/** 표식을 곱하기 전에 raw인 때림이 i번 적의 벌어진 비늘에 더 드는 피해. 벌어지지 않았으면 0 */
const tripReverse = (r: TripRules, s: TripState, i: number, raw: number) => (s.fight!.scale === i ? pct(raw, r.steps[s.step].scale ?? 0) : 0);
/** 표식까지 셈한 한 번의 때림이 바람, 수압, 열기, 날기나 떨어짐, 비늘(more), 장막, 껍질을 지난 값. 방패는 빼지 않는다 */
function land(r: TripRules, s: TripState, foe: Guise, was: number, more = 0) {
  let n = tripWarm(r, s, tripPressed(s, tripGust(r, s, was, 'tail')));
  if (foe.air) n = pct(n, r.cfg.fly ?? 100);
  else if (foe.fell) n = pct(n, r.cfg.fell ?? 100);
  else if (foe.broken) n = pct(n, r.cfg.mark);
  n += more;
  if (foe.veil) n = Math.max(1, pct(n, r.cfg.veil ?? 100));
  if (!foe.crust) return { n, cut: 0, crack: false };
  if (n > foe.crust * (r.cfg.crack ?? 1)) return { n, cut: 0, crack: true };
  const left = Math.max(1, n - foe.crust);
  return { n: left, cut: n - left, crack: false };
}
/** 그 기술이 i번 적에게만 갔을 때 한 번마다 들어갈 피해(방패는 빼지 않음), 이것으로 떨어지는지, 껍질이 깨지는지. 도중에 떨어지거나 끊기거나 깨지면 그 다음 때림부터 달라진다. 흰빛의 피해(터지지 않으면 0), 장막이 걷히는지, 큰 공격이 끊기는지, 갈라지는지, 차는 칸과 다 차는지도 준다 */
export function tripStrike(r: TripRules, s: TripState, id: string, i: number): { hits: number[]; fall: boolean; crack: boolean; flash: number; unveil: boolean; cut: boolean; split: boolean; fill: number; full: boolean } {
  const k = tripSkill(r, s, id);
  const foe = s.fight!.foes[i];
  const g: Guise = { air: foe.air, fell: foe.fell, broken: foe.broken, crust: foe.crust, veil: foe.veil };
  const boost = (s.party.find((p) => p.id === k.who)?.boost ?? 0) + (foe.weak ? (r.gear?.[k.who]?.weakDamage?.n ?? 0) : 0);
  let left = foe.brk;
  const out = { hits: [] as number[], fall: false, crack: false, flash: 0, unveil: false, cut: false, split: false, fill: 0, full: tripFull(r, foe) };
  const big = r.foes[foe.kind].moves[foe.move].t === 'big';
  const glow = tripGlow(r, s, foe);
  let { hp, shield } = foe;
  if (k.pull) shield = Math.max(0, shield - k.pull);
  const lose = (n: number) => {
    const block = Math.min(shield, n);
    shield -= block;
    hp = Math.max(0, hp - (n - block));
  };
  if (!k.dmg) return out;
  const perks = r.heroes[k.who].perks;
  let base = Math.max(1, k.dmg + boost) + (foe.burn ? k.vs_burn : 0) + (foe.weak ? (perks?.weakDamage ?? 0) : 0);
  const more = tripReverse(r, s, i, base);
  if (foe.mark) base = pct(base, r.cfg.mark + tripPerk(r, s, 'mark_pct'));
  for (let h = 0; h < k.hits; h++) {
    const { n, crack } = land(r, s, g, base, more);
    out.hits.push(n);
    lose(n);
    if (crack) {
      delete g.crust;
      out.crack = true;
    }
    if (hp && !g.broken && !out.full && r.foes[foe.kind].charge) out.full = (foe.charge ?? 0) + (out.fill += 1) >= r.foes[foe.kind].charge!;
    if (g.air) {
      if ((g.air -= 1)) continue;
      g.fell = true;
      out.fall = true;
      left = 0;
      out.cut = big;
    } else if (left > 0 && (left -= 1 + k.brk + (foe.burn ? (perks?.burnBreak ?? 0) : 0)) <= 0) g.broken = out.cut = true;
    // 이 사람의 빛은 첫 때림에 남는다
    if (h || !hp || glow?.need.length !== 1 || glow.need[0] !== k.who) continue;
    if (glow.lit.length) {
      out.flash = r.steps[s.step].glow!;
      lose(out.flash);
      if (!hp) continue;
    }
    out.unveil = !!g.veil;
    delete g.veil;
    if (big && !g.broken && (out.flash || out.unveil)) {
      g.broken = out.cut = true;
      left = 0;
    }
  }
  // 모두 때리는 기술이면 앞 번호가 먼저 갈라져 자리를 쓴다
  const before = k.to === 'foes' ? tripFoes(s).filter((x) => x.i < i && x.f.whole && tripStrike(r, s, id, x.i).split).length : 0;
  const sketch = s.fight!.fx?.[k.who]?.sketch;
  if (hp && k.trace && sketch) {
    const n = pct(sketch, k.trace);
    out.hits.push(n);
    lose(n);
  }
  out.split = halves(foe, hp) && s.fight!.foes.length + before < MOST;
  return out;
}
function venom(p: TripHero, n: number, ev: TripEvent[]) {
  if (n <= 0 || p.hp <= 0) return;
  p.poison = (p.poison ?? 0) + n;
  ev.push({ e: 'poison', who: p.id, n: p.poison });
}
function free(p: TripHero, ev: TripEvent[]) {
  if (!p.bound) return;
  delete p.bound;
  ev.push({ e: 'free', who: p.id });
}
/** 회복한 사람의 독은 반이 되고(버림) 묶임은 풀린다 */
function cure(p: TripHero, ev: TripEvent[]) {
  if (p.poison) {
    p.poison = Math.floor(p.poison / 2);
    ev.push({ e: 'cure', who: p.id, n: p.poison });
    if (!p.poison) delete p.poison;
  }
  free(p, ev);
}
function unpin(s: TripState, i: number) {
  const owner = s.fight?.fx?.visitor_13;
  if (!owner?.pins) return;
  delete owner.pins[i];
  if (!Object.keys(owner.pins).length) delete owner.pins;
}

function bloom(s: TripState, p: TripHero, ev: TripEvent[]) {
  const fx = s.fight?.fx?.[p.id];
  if (!fx) return;
  if (!p.hp) {
    delete fx.pins;
    const link = s.fight!.fx!.visitor_11;
    if (link?.mate && (link.mate === p.id || p.id === 'visitor_11')) delete link.mate;
  }
  if (!fx.bud) return;
  const n = Math.min(p.max - p.hp, fx.bud);
  delete fx.bud;
  if (!p.hp) return;
  p.hp += n;
  ev.push({ e: 'bloom', who: p.id, n, bud: true });
}

function foeDown(r: TripRules, s: TripState, i: number, ev: TripEvent[]) {
  unpin(s, i);
  const foe = s.fight!.foes[i];
  delete foe.stamp;
  ev.push({ e: 'foeDown', i });
  delete foe.under;
  delete foe.droop;
  delete foe.thorn;
  delete foe.air;
  delete foe.fell;
  delete foe.crust;
  delete foe.glow;
  delete foe.veil;
  delete foe.whole;
  delete foe.born;
  delete foe.wet;
  delete foe.charge;
  delete foe.open;
  delete foe.was;
  delete foe.did;
  delete foe.rage;
  const burst = r.foes[foe.kind].burst;
  if (burst) for (const p of tripUp(s)) venom(p, tripVenom(r, s, burst), ev);
  if (!r.foes[foe.kind].root) return;
  for (const x of tripFoes(s)) {
    if (!r.foes[x.f.kind].kin) continue;
    x.f.hp = 0;
    foeDown(r, s, x.i, ev);
  }
}

export function tripNew(r: TripRules, party: string[], seed: number, tales: Record<string, number>): TripState {
  const s: TripState = {
    seed,
    step: 0,
    phase: 'road',
    road: [],
    kinds: [],
    party: ['me', ...party].map((id) => ({ id, hp: r.heroes[id].hp, max: r.heroes[id].hp, shield: 0, boost: 0, acted: false, bond: 0 })),
    gifts: [],
    fight: null,
    offer: [],
    left: 0,
    event: null,
    tales,
    told: [],
    turns: 0,
    breaks: 0,
    best: 0,
    by: 'me',
    won: null,
  };
  for (const step of r.steps) {
    const opts = [...step.always];
    if (step.one_of.length) {
      const one = step.one_of[roll(s, step.one_of.length)];
      if (!opts.includes(one)) opts.push(one);
    }
    s.road.push(opts);
  }
  return s;
}

const bad = (): never => {
  throw new Error('bad move');
};

function next(s: TripState) {
  s.step += 1;
  s.phase = 'road';
  s.fight = null;
  s.offer = [];
  s.left = 0;
  s.event = null;
}

function offer(r: TripRules, s: TripState, n: number) {
  const pool = r.gifts.filter((g) => !s.gifts.includes(g.id) && (!g.who || s.party.some((p) => p.id === g.who))).map((g) => g.id);
  const out: string[] = [];
  while (out.length < n && pool.length) out.push(pool.splice(roll(s, pool.length), 1)[0]);
  return out;
}

function take(r: TripRules, s: TripState, id: string) {
  s.gifts.push(id);
  const g = giftOf(r, id);
  const more = g && !g.skill ? Number(g.patch.max_hp ?? 0) : 0;
  for (const p of s.party) {
    p.max += more;
    p.hp += more;
  }
}

/** 새 차례에 비늘이 벌어질 적. coiled면 아무도 아니다 */
function opens(s: TripState, coiled: boolean) {
  const f = s.fight!;
  const live = tripFoes(s).map((x) => x.i);
  if (coiled || !live.length) return undefined;
  if (live.length === 1) return f.scale === live[0] ? undefined : live[0];
  return live.find((i) => i > (f.scaled ?? -1)) ?? live[0];
}
function beginTurn(r: TripRules, s: TripState, buried?: Set<string>, coiled = false) {
  const f = s.fight!;
  f.turn += 1;
  s.turns += 1;
  f.energy = r.cfg.energy + (f.turn === 1 ? tripPerk(r, s, 'first_energy') : 0);
  f.cover = null;
  const brand = r.steps[s.step].brand ? branded(s.party) : undefined;
  delete f.brand;
  if (brand) f.brand = brand;
  if (r.steps[s.step].scale) {
    const i = opens(s, coiled);
    delete f.scale;
    if (i !== undefined) f.scale = f.scaled = i;
  }
  delete f.used;
  delete f.bolt;
  delete f.held;
  for (const h of s.party) {
    if (r.steps[s.step].sand && f.turn > 1 && h.hp > 0 && (!h.acted || buried?.has(h.id))) h.sunk = true;
    else delete h.sunk;
    h.acted = false;
    delete h.dealt;
    if (f.turn > 1) h.shield = 0;
    const fx = f.fx?.[h.id];
    if (fx) {
      delete fx.counter;
      delete fx.taunt;
      delete fx.branch;
      delete fx.lastHit;
      delete fx.sketch;
      delete fx.returned;
      delete fx.harvested;
      delete fx.recharged;
      delete fx.mirror;
      delete fx.facet;
    }
    if (f.turn === 1) {
      const perks = r.heroes[h.id].perks;
      h.shield += perks?.firstShield ?? 0;
      h.boost += perks?.firstBoost ?? 0;
      f.energy += perks?.firstEnergy ?? 0;
    }
  }
  const early = r.steps[s.step].early;
  const up = tripUp(s);
  for (const foe of f.foes) {
    if (foe.hp <= 0) continue;
    delete foe.born;
    const moves = r.foes[foe.kind].moves;
    // 막아 선 다음 차례에만 방패가 남는다
    if (foe.move < 0 || moves[foe.move].t !== 'guard' || foe.broken || foe.open) foe.shield = 0;
    foe.move = foe.turn % moves.length;
    const again = tripAgain(r, foe);
    const m = again ?? moves[foe.move];
    foe.dmg = pct(m.dmg ?? 0, early);
    foe.brk = !again && (m.t === 'big' || m.t === 'drink' || m.t === 'rewind' || m.t === 'stoke' || (m.t === 'verdict' && brand)) ? (m.brk ?? 0) : 0;
    // 방전한 다음 차례는 틈이다
    if (foe.open && !foe.broken) {
      foe.broken = true;
      foe.brk = 0;
    } else {
      foe.broken = false;
      delete foe.open;
    }
    const wet = m.seek ? up.filter((p) => p.wet) : [];
    const list = wet.length ? wet : up;
    // 되풀이는 앞에서 노리던 사람을 다시 노린다
    if (!again || m.t === 'all' || !up.some((p) => p.id === foe.at)) foe.at = m.t === 'hit' || m.t === 'big' || m.t === 'bury' || m.t === 'drink' ? (brand ?? list[roll(s, list.length)].id) : m.t === 'verdict' ? (brand ?? null) : null;
    if (r.steps[s.step].star) foe.was = foe.hp;
  }
  if (r.steps[s.step].bolt && f.turn > 1 && f.turn % (r.cfg.every ?? 1) === 0) f.bolt = up[roll(s, up.length)].id;
  if (r.steps[s.step].star) constellation(r, s);
}

function startFight(r: TripRules, s: TripState, kind: string, ev: TripEvent[]) {
  const packs = r.packs[kind];
  const early = r.steps[s.step].early;
  const pack = packs[roll(s, packs.length)];
  s.phase = 'fight';
  s.fight = {
    kind,
    ...(r.pair ? { pair: 0 } : {}),
    turn: 0,
    energy: 0,
    cover: null,
    ...(r.heroes.me.perks ? { fx: Object.fromEntries(s.party.map((p) => [p.id, {}])) } : {}),
    foes: pack.map((k): TripFoe => {
      const hp = pct(r.foes[k].hp, early);
      const { fly, crust, start, veil, split } = r.foes[k];
      const guise = crust ? { crust: tripGrow(r, s, crust) } : fly ? { air: fly } : {};
      return { kind: k, hp, max: hp, shield: 0, burn: 0, mark: false, weak: 0, up: 0, turn: roll(s, start), move: -1, dmg: 0, at: null, brk: 0, broken: false, ...guise, ...(veil ? { veil } : {}), ...(split && pack.length < MOST ? { whole: split } : {}) };
    }),
    ...(r.steps[s.step].wind ? { wind: 'tail' as const } : {}),
    ...(r.steps[s.step].press ? { press: 0 } : {}),
    ...(r.steps[s.step].heat ? { heat: 0 } : {}),
  };
  const shield = tripPerk(r, s, 'start_shield');
  const bond = s.party.reduce((sum, h) => sum + h.bond, 0) * r.cfg.bond;
  for (const h of s.party) {
    h.boost = 0;
    h.shield = shield + (h.id === 'me' ? bond : h.bond * r.cfg.bond);
  }
  beginTurn(r, s);
  if (r.gear) for (const p of s.party) {
    const gear = r.gear[p.id];
    if (!gear) continue;
    if (gear.firstShield) {
      p.shield += gear.firstShield.n;
      gearEvent(ev, p.id, 'firstShield', gear.firstShield);
    }
    if (gear.firstBoost) {
      p.boost += gear.firstBoost.n;
      gearEvent(ev, p.id, 'firstBoost', gear.firstBoost);
    }
    if (gear.charge && r.heroes[p.id].gauge) {
      s.fight.fx![p.id].gauge = 1;
      gearEvent(ev, p.id, 'charge', gear.charge);
    }
  }
}

function win(r: TripRules, s: TripState, ev: TripEvent[]) {
  const lunch = tripPerk(r, s, 'after_heal');
  for (const p of s.party) {
    if (p.hp <= 0) p.hp = pct(p.max, r.cfg.revive);
    p.hp = Math.min(p.max, p.hp + lunch);
    p.shield = 0;
    p.boost = 0;
    p.acted = false;
    delete p.bound;
    delete p.wet;
    delete p.dealt;
    delete p.sunk;
  }
  delete s.fight!.fx;
  ev.push({ e: 'win' });
  const kind = s.fight!.kind;
  if (kind === 'boss' || r.cfg.plain) {
    s.phase = 'end';
    s.won = true;
    return;
  }
  s.left = kind === 'elite' ? 2 : 1;
  s.offer = offer(r, s, 3);
  if (s.offer.length) {
    s.phase = 'gift';
    s.fight = null;
  } else next(s);
}

function hitFoe(r: TripRules, s: TripState, i: number, was: number, brk: number, by: string, ev: TripEvent[], more = 0) {
  const foe = s.fight!.foes[i];
  const { n, cut, crack } = land(r, s, foe, was, more);
  const block = Math.min(foe.shield, n);
  foe.shield -= block;
  foe.hp = Math.max(0, foe.hp - (n - block));
  if (n - block > s.best) {
    s.best = n - block;
    s.by = by;
  }
  const hitter = r.steps[s.step].brand && s.party.find((p) => p.id === by);
  if (hitter) hitter.dealt = (hitter.dealt ?? 0) + n;
  ev.push({ e: 'foeHit', i, n: n - block, block, hp: foe.hp, by, ...(cut ? { cut } : {}), ...(s.fight!.scale === i ? { reverse: true as const } : {}) });
  if (crack) {
    delete foe.crust;
    ev.push({ e: 'crack', i });
  }
  if (foe.hp <= 0) {
    foeDown(r, s, i, ev);
    return n - block;
  }
  if (!foe.broken) charge(r, foe, i, 1, ev);
  if (foe.air) {
    foe.air -= 1;
    if (foe.air) return void ev.push({ e: 'air', i, n: foe.air });
    delete foe.air;
    foe.fell = true;
    foe.broken = true;
    foe.brk = 0;
    ev.push({ e: 'fall', i });
    // 힘을 모으던 중이면 끊은 것이다
    if (r.foes[foe.kind].moves[foe.move].t === 'big') broke(r, s, i, ev);
    return;
  }
  if (foe.brk <= 0) return;
  foe.brk = Math.max(0, foe.brk - brk);
  if (foe.brk) return;
  foe.broken = true;
  broke(r, s, i, ev);
}
/** 칸이 찬다 */
function charge(r: TripRules, foe: TripFoe, i: number, by: number, ev: TripEvent[]) {
  const max = r.foes[foe.kind].charge;
  if (!max || (foe.charge ?? 0) >= max || by <= 0) return;
  foe.charge = Math.min(max, (foe.charge ?? 0) + by);
  ev.push({ e: 'charge', i, n: foe.charge, max });
}
/** 젖는다. 이번 차례의 끝에 하나 주므로 하나 더 적어 둔다 */
function soak(r: TripRules, p: TripHero, ev: TripEvent[]) {
  p.wet = (r.cfg.soak ?? 0) + 1;
  ev.push({ e: 'wet', who: p.id, n: p.wet - 1 });
}
function soakFoe(r: TripRules, foe: TripFoe, i: number, ev: TripEvent[]) {
  foe.wet = (r.cfg.soak ?? 0) + 1;
  ev.push({ e: 'foeWet', i, n: foe.wet - 1 });
  if (!foe.burn) return;
  foe.burn = 0;
  ev.push({ e: 'douse', i });
}
/** 막는 기술이 표시된 사람을 지켰다 */
function hold(f: NonNullable<TripState['fight']>, ev: TripEvent[]) {
  if (!f.bolt || f.held) return;
  f.held = true;
  ev.push({ e: 'hold', who: f.bolt });
}
/** 낙뢰가 떨어진다. 막아 두었으면 체력이 가장 많은 적에게 튕긴다 */
function strikeBolt(r: TripRules, s: TripState, ev: TripEvent[]) {
  const f = s.fight!;
  const p = s.party.find((q) => q.id === f.bolt);
  if (!p || p.hp <= 0) return;
  const power = tripGrow(r, s, r.steps[s.step].bolt ?? 0);
  if (f.held) {
    const to = tallest(s);
    if (!to) return;
    const { f: foe, i } = to;
    const n = zap(r, pct(power, r.cfg.back ?? 100), foe.wet);
    const block = Math.min(foe.shield, n);
    foe.shield -= block;
    foe.hp = Math.max(0, foe.hp - (n - block));
    ev.push({ e: 'bounce', who: p.id, i, n: n - block, block, hp: foe.hp });
    if (!foe.hp) foeDown(r, s, i, ev);
    return;
  }
  const n = ward(r, p, zap(r, power, p.wet));
  const block = Math.min(p.shield, n);
  p.shield -= block;
  p.hp = Math.max(0, p.hp - (n - block));
  ev.push({ e: 'bolt', who: p.id, n: n - block, block, hp: p.hp });
  if (n > block) bloom(s, p, ev);
  if (p.hp) return;
  delete p.poison;
  delete p.bound;
  delete p.wet;
  ev.push({ e: 'down', who: p.id });
}
/** 때린 사람의 빛이 남는다. 서 있는 사람 모두의 빛이 모이면 흰빛이 터지고(혼자면 피해 없이) 장막이 걷히고 큰 공격이 끊긴다 */
function light(r: TripRules, s: TripState, i: number, who: string, ev: TripEvent[]) {
  const foe = s.fight!.foes[i];
  const flash = r.steps[s.step].glow;
  if (!flash || foe.hp <= 0 || foe.glow?.includes(who)) return;
  foe.glow = s.party.map((p) => p.id).filter((id) => id === who || foe.glow?.includes(id));
  ev.push({ e: 'glow', i, who });
  if (!tripGlow(r, s, foe)!.full) return;
  const alone = foe.glow.length === 1;
  if (!alone) {
    const block = Math.min(foe.shield, flash);
    foe.shield -= block;
    foe.hp = Math.max(0, foe.hp - (flash - block));
    ev.push({ e: 'flash', i, n: flash - block, block, hp: foe.hp });
    if (foe.hp <= 0) return foeDown(r, s, i, ev);
  }
  if (foe.veil) {
    delete foe.veil;
    ev.push({ e: 'unveil', i });
  } else if (alone) return;
  if (foe.broken || r.foes[foe.kind].moves[foe.move].t !== 'big') return;
  foe.broken = true;
  foe.brk = 0;
  broke(r, s, i, ev);
}
/** 절반 아래가 된 적이 갈라진다. 새 적은 맨 뒤에 붙고 이번 차례에는 움직이지 않는다 */
function divide(s: TripState, ev: TripEvent[]) {
  const { foes } = s.fight!;
  for (const { f: foe, i } of tripFoes(s)) {
    if (!halves(foe)) continue;
    const n = Math.floor(foe.hp / 2);
    foe.hp -= n;
    delete foe.whole;
    foes.push({ kind: foe.kind, hp: n, max: foe.max, shield: 0, burn: 0, mark: false, weak: 0, up: foe.up, turn: foe.turn + 1, move: foe.move, dmg: 0, at: null, brk: 0, broken: false, ...(foe.veil ? { veil: true } : {}), born: true });
    ev.push({ e: 'split', i, to: foes.length - 1, hp: foe.hp, n });
    if (foes.length >= MOST) for (const f of foes) delete f.whole;
  }
}
/** 큰 공격을 끊었다 */
function broke(r: TripRules, s: TripState, i: number, ev: TripEvent[]) {
  const foe = s.fight!.foes[i];
  s.breaks += 1;
  ev.push({ e: 'break', i });
  if (r.foes[foe.kind].droop) {
    foe.droop = 2;
    ev.push({ e: 'droop', i, n: 2 });
  }
  s.fight!.energy += tripPerk(r, s, 'break_energy');
  const shield = tripPerk(r, s, 'break_shield');
  if (shield) for (const p of tripUp(s)) {
    p.shield += shield;
    ev.push({ e: 'shield', who: p.id, n: shield });
  }
}

/** 별빛, 튼 별, 메아리가 i번 적에게 든다. 방패만 막는다 */
function fallOn(r: TripRules, s: TripState, e: 'shine' | 'swerve' | 'ring', i: number, was: number, ev: TripEvent[]) {
  const foe = s.fight!.foes[i];
  const block = Math.min(foe.shield, was);
  foe.shield -= block;
  foe.hp = Math.max(0, foe.hp - (was - block));
  ev.push({ e, i, n: was - block, block, hp: foe.hp });
  if (!foe.hp) foeDown(r, s, i, ev);
}
/** 메아리: 앞 차례의 마지막 명령이 줄어든 힘으로 한 번 더 든다. 방패는 새 차례에 두를 수 있게 사람마다 돌려준다(적이 모두 쓰러지면 피해까지만) */
function ring(r: TripRules, s: TripState, ev: TripEvent[]) {
  const f = s.fight!;
  const { last } = f;
  delete f.last;
  if (!last) return [];
  let foes: number[] = [];
  if (last.dmg) {
    const at = Number(last.at);
    foes = last.to === 'foes' ? tripFoes(s).map((x) => x.i) : [f.foes[at].hp > 0 ? at : tallest(s)!.i];
  }
  const own = last.shield || last.heal || last.boost;
  const to = own ? tripUp(s).filter((p) => last.to === 'allies' || p.id === (last.to === 'ally' ? last.at : last.who)) : [];
  ev.push({ e: 'echo', who: last.who, id: last.id, foes, to: to.map((p) => p.id) });
  for (const i of foes) if (f.foes[i].hp > 0) fallOn(r, s, 'ring', i, last.dmg, ev);
  if (!tripFoes(s).length) return [];
  for (const p of to) {
    const n = Math.min(last.heal, p.max - p.hp);
    p.hp += n;
    if (n) ev.push({ e: 'heal', who: p.id, n });
    p.boost += last.boost;
    if (last.boost) ev.push({ e: 'boost', who: p.id, n: p.boost });
    if (last.shield) ev.push({ e: 'shield', who: p.id, n: last.shield });
  }
  return last.shield ? to.map((p) => ({ p, n: last.shield })) : [];
}
/** 지금 차례를 마치면 울릴 것. 적이 할 일과 불까지 해 보고 맞을 적과 받을 사람을 고른다. 울리는 곳이 아니면 null, 이번 차례에 쓴 명령이 없으면 last가 null */
export function tripEcho(r: TripRules, s: TripState) {
  if (!s.fight || !r.steps[s.step]?.echo) return null;
  const { last } = s.fight;
  if (!last || s.phase !== 'fight') return { last: null };
  const { who, id, dmg, shield, heal, boost } = last;
  const ev = tripPlay(r, structuredClone(s), 't');
  const e = ev.find((x) => x.e === 'echo');
  return { last: e?.e === 'echo' ? { who, id, foes: e.foes, to: e.to, dmg, shield, heal, boost } : null };
}
/** 이 기술을 지금 쓰고 차례를 마치면 울릴 것. 쓸 수 없거나 그것으로 이기면 null */
export function tripEchoes(r: TripRules, s: TripState, id: string, at?: string) {
  if (!s.fight || !r.steps[s.step]?.echo || !tripCanUse(r, s, id)) return null;
  const c = structuredClone(s);
  act(r, c, id, at, []);
  const last = c.phase === 'fight' ? tripEcho(r, c)!.last : null;
  return last && tripSkill(r, s, id).to === 'random' ? { ...last, foes: [] } : last;
}
/** 다음 별과 같은 명령이면 켜진다. 다 켜지면 별빛이 들고 떨어지던 별이 방향을 튼다 */
function lightStar(r: TripRules, s: TripState, id: string, who: string, ev: TripEvent[]) {
  const f = s.fight!;
  const at = tripLights(r, s, id);
  if (!at) return;
  f.lit = at.at + 1;
  ev.push({ e: 'star', at: at.at, who });
  if (!at.full) return;
  ev.push({ e: 'align', n: f.lit });
  const n = shineOf(r, s, f.lit);
  for (const x of tripFoes(s)) if (x.f.hp > 0) fallOn(r, s, 'shine', x.i, n, ev);
  const to = f.comet ? swerveTo(s) : -1;
  if (to < 0) return;
  const back = pct(f.comet!.n, r.cfg.swerve ?? 100);
  delete f.comet;
  fallOn(r, s, 'swerve', to, back, ev);
}

/** 우리의 기술로 열기가 by만큼 바뀐다 */
function warm(r: TripRules, s: TripState, by: number, ev: TripEvent[]) {
  const f = s.fight!;
  const max = r.cfg.brim ?? 0;
  const was = f.heat;
  if (was === undefined) return;
  f.heat = Math.min(max, Math.max(0, was + by));
  if (f.heat === was) return;
  ev.push({ e: by > 0 ? 'heat' : 'cool', n: f.heat });
  if (f.heat === max) ev.push({ e: 'brim' });
}
/** 땅이 터진다. 적부터 세지만 양쪽이 함께 다친다 */
function erupt(r: TripRules, s: TripState, ev: TripEvent[]) {
  s.fight!.heat = 0;
  ev.push({ e: 'erupt' });
  for (const { f: foe, i } of tripFoes(s)) {
    if (foe.hp <= 0) continue;
    const x = burnt(foe, r.cfg.scorch ?? 0);
    foe.shield -= x.block;
    foe.hp = x.hp;
    ev.push({ e: 'blast', i, ...x });
    if (!foe.hp) foeDown(r, s, i, ev);
  }
  for (const p of tripUp(s)) hurt(r, s, p, pct(p.max, r.cfg.erupt ?? 0), null, ev);
}

/** 다음 차례까지 남는 것을 놓는다: 종을 달고, 과녁을 그리고, 우물을 판다 */
function place(k: TripSkill, h: TripHero, fx: TripEffects, at: number, ev: TripEvent[]) {
  if (k.bell) {
    fx.toll = Math.max(fx.toll ?? 0, k.bell);
    if (fx.bell === undefined) {
      fx.bell = 0;
      ev.push({ e: 'bell', who: h.id, n: 0 });
    }
  }
  if (k.shell) {
    Object.assign(fx, { aim: at, rounds: fx.rounds ?? 1, shell: Math.max(fx.shell ?? 0, k.shell) });
    ev.push({ e: 'aim', who: h.id, i: at, n: fx.rounds! });
  }
  if (k.well) {
    Object.assign(fx, { well: 3, spring: Math.max(fx.spring ?? 0, k.well) });
    ev.push({ e: 'well', who: h.id, n: 3 });
  }
}
/** 달린 종이 한 층(종을 다시 다는 기술이면 두 층) 울린다. 다섯째에 큰 종이 울려 적 모두가 맞고 손이 늦어진다 */
function chime(r: TripRules, s: TripState, k: TripSkill, h: TripHero, ev: TripEvent[]) {
  const f = s.fight!;
  for (const p of s.party) {
    const fx = f.fx![p.id];
    if (fx.bell === undefined) continue;
    const more = k.bell && p === h;
    if (more) fx.toll = Math.max(fx.toll!, k.bell!);
    fx.bell += more ? 2 : 1;
    ev.push({ e: 'bell', who: p.id, n: Math.min(5, fx.bell) });
    if (fx.bell < 5) continue;
    fx.bell = 0;
    ev.push({ e: 'toll', who: p.id, n: fx.toll! });
    for (const { f: foe, i } of tripFoes(s)) {
      indirect(r, s, i, p.id, fx.toll!, ev);
      if (foe.hp <= 0) continue;
      foe.weak = Math.max(foe.weak, 1);
      ev.push({ e: 'weak', i });
      if (!f.fx![i]?.waited && !foe.broken && r.foes[foe.kind].moves[foe.move].t === 'hit') f.fx![i] = { delay: 1 };
    }
  }
}
/** 우리 차례가 오기 바로 전에 포탄이 떨어진다. 노린 적이 쓰러졌으면 가장 앞의 적에게 */
function bombard(r: TripRules, s: TripState, ev: TripEvent[]) {
  const f = s.fight!;
  for (const p of s.party) {
    const fx = f.fx?.[p.id];
    if (fx?.aim === undefined) continue;
    const { aim, rounds = 0, shell = 0 } = fx;
    delete fx.aim;
    delete fx.rounds;
    delete fx.shell;
    if (!p.hp) continue;
    if (tripFoes(s).length) ev.push({ e: 'shell', who: p.id, i: aim, n: rounds });
    for (let n = 0; n < rounds; n++) {
      const to = f.foes[aim].hp > 0 ? aim : tripFoes(s)[0]?.i;
      if (to === undefined) break;
      indirect(r, s, to, p.id, shell, ev);
    }
  }
}

function act(r: TripRules, s: TripState, id: string, at: string | undefined, ev: TripEvent[]) {
  if (!r.skills[id] || !tripCanUse(r, s, id)) return bad();
  const f = s.fight!;
  const marks: TripEvent[] | undefined = r.gear ? [] : undefined;
  const k = tripSkill(r, s, id, marks);
  const h = s.party.find((p) => p.id === k.who)!;
  const gear = r.gear?.[h.id];
  const beforeBreaks = s.breaks;
  let killed = false, spread = false;
  let targets: number[] = [];
  if (k.to === 'foe') {
    if (!at || !/^\d$/.test(at) || !(f.foes[+at]?.hp > 0) || f.foes[+at].under) return bad();
    targets = [+at];
  } else if (k.to === 'ally') {
    if (!s.party.some((p) => p.id === at && p.hp > 0)) return bad();
  } else if (at !== undefined) return bad();
  if (k.to === 'foes') targets = tripFoes(s).map((x) => x.i);
  f.energy += k.energy - k.cost;
  h.acted = true;
  const partner = k.pair ? s.party.find((p) => p.id === r.pair!.who[1]) : undefined;
  if (partner) {
    partner.acted = true;
    f.pair = 0;
    ev.push({ e: 'use', who: h.id, with: partner.id, id });
    if (partner.sunk) {
      delete partner.sunk;
      ev.push({ e: 'climb', who: partner.id });
    }
    free(partner, ev);
  } else {
    // 한 번 더 움직인 것은 두 사람의 칸도 제 필살기의 칸도 채우지 않는다
    if (r.pair?.who.includes(h.id) && !f.fx?.[h.id]?.encore) f.pair = Math.min(r.pair.need, (f.pair ?? 0) + 1);
    ev.push({ e: 'use', who: h.id, id });
    if (k.mirror) ev.push({ e: 'mirror', who: h.id, id: k.mirror });
  }
  if (marks) ev.push(...marks);
  if (h.sunk) {
    delete h.sunk;
    ev.push({ e: 'climb', who: h.id });
  }
  free(h, ev);
  // 메아리에 쓸 것: 한 번의 피해와 마지막에 맞은 적
  const beforeDealt = h.dealt ?? 0;
  const power = k.dmg ? Math.max(1, k.dmg + h.boost) : 0;
  let struck = 0;
  let drained = 0;
  const perks = r.heroes[h.id].perks;
  const fx = f.fx?.[h.id];
  if (fx) {
    if (fx.bird && !k.special) {
      delete fx.bird;
      ev.push({ e: 'bird', who: h.id, n: 0 });
    }
    if (k.bite) {
      k.hits = 1 + roll(s, 4);
      ev.push({ e: 'bite', who: h.id, n: k.hits });
    }
    if (k.dmg && fx.ambush) delete fx.ambush;
    if (k.hide) {
      fx.hidden = 1;
      fx.ambush = k.hide;
      ev.push({ e: 'hide', who: h.id, n: k.hide });
    }
    if (k.layer) {
      fx.layer = fx.photo === id ? Math.min(2, (fx.layer ?? 0) + 1) : 0;
      fx.photo = id;
      ev.push({ e: 'layer', who: h.id, n: fx.layer });
    } else if (fx.photo) {
      delete fx.layer;
      delete fx.photo;
    }
  }
  const gauge = r.heroes[h.id].gauge;
  if (fx && gauge && !partner && (k.special || !fx.encore)) {
    const to = k.send && at && at !== h.id ? at : undefined;
    const max = to && r.heroes[to].gauge;
    if (to && max && (f.fx![to].gauge ?? 0) < max) {
      f.fx![to].gauge = (f.fx![to].gauge ?? 0) + 1;
      if (fx.gauge === gauge) fx.gauge--;
      ev.push({ e: 'send', who: to, n: 1 });
    } else fx.gauge = k.special ? 0 : Math.min(gauge, (fx.gauge ?? 0) + 1);
  }
  if (fx && k.bank) {
    fx.bank = Math.max(fx.bank ?? 0, k.bank);
    ev.push({ e: 'bank', who: h.id, n: fx.bank });
  }
  if (fx && k.pin) {
    const old = fx.pins ?? {};
    fx.pins = {};
    for (const i of targets) {
      const n = Math.max(k.pin, k.to === 'foes' ? old[i] ?? 0 : Math.max(0, ...Object.values(old)));
      fx.pins[i] = n;
      ev.push({ e: 'pin', who: h.id, i, n });
    }
  }
  if (k.pull) {
    const i = targets[0], foe = f.foes[i];
    const n = Math.min(foe.shield, k.pull);
    foe.shield -= n;
    h.shield += n;
    if (n) {
      ev.push({ e: 'pull', who: h.id, i, n });
      if (h.id === f.bolt) hold(f, ev);
    }
  }
  if (fx?.encore) delete fx.encore;
  const facet = fx?.guise;
  if (fx && perks?.guise) {
    if (facet) delete fx.guise;
    else fx.guise = 1;
    ev.push({ e: 'form', who: h.id, n: facet ? 0 : 1 });
  }
  if (fx && r.gear) {
    fx.branch = r.acts![id];
    if (k.dmg) {
      for (const p of s.party) delete f.fx![p.id].lastHit;
      fx.lastHit = 1;
    }
    if (gear?.charge?.wide && k.special && !partner && !fx.charged && !s.party.some((p) => f.fx![p.id].recharged)) {
      fx.gauge = fx.charged = fx.recharged = 1;
      gearEvent(ev, h.id, 'charge', gear.charge);
    }
  }
  if (k.convert) h.shield = 0;
  if (k.dmg) {
    const base = power;
    h.boost = 0;
    const markPct = r.cfg.mark + tripPerk(r, s, 'mark_pct');
    const marked = new Set<TripFoe>();
    const hits = k.to === 'random' ? k.hits : targets.length * k.hits;
    for (let n = 0; n < hits; n++) {
      let i = targets[Math.floor(n / k.hits)];
      if (k.to === 'random') {
        const live = tripReach(s);
        if (!live.length) break;
        i = live[roll(s, live.length)].i;
      }
      struck = i;
      const foe = f.foes[i];
      if (foe.hp <= 0) continue;
      let hurt = base + (foe.burn ? k.vs_burn : 0) + (foe.weak ? (perks?.weakDamage ?? 0) : 0);
      if (gear?.weakDamage && foe.weak) {
        hurt += gear.weakDamage.n;
        gearEvent(ev, h.id, 'weakDamage', gear.weakDamage);
      }
      if (gear?.vsFire && foe.burn) gearEvent(ev, h.id, 'vsFire', gear.vsFire);
      const more = tripReverse(r, s, i, hurt);
      if (foe.mark) {
        marked.add(foe);
        hurt = pct(hurt, markPct);
      }
      const thorn = k.to === 'foes' ? 0 : (foe.thorn ?? 0);
      const before = foe.hp;
      const dealt = hitFoe(r, s, i, hurt, 1 + k.brk + (foe.burn ? (perks?.burnBreak ?? 0) : 0), h.id, ev, more);
      drained += before - foe.hp;
      if (k.pass && dealt && dealt > before) {
        const live = tripReach(s);
        const next = live.find((x) => x.i > i) ?? live[0];
        if (next) {
          ev.push({ e: 'pass', who: h.id, i: next.i, n: dealt - before });
          indirect(r, s, next.i, h.id, dealt - before, ev);
        }
      }
      if (f.fx) for (const p of s.party) {
        const own = f.fx[p.id];
        if (own.aim !== i || own.rounds! >= 5) continue;
        own.rounds! += 1;
        ev.push({ e: 'round', who: p.id, i, n: own.rounds! });
      }
      if (!foe.hp) {
        killed = true;
        if (gear?.spread && !spread && (foe.burn || gear.spread.wide)) {
          const side = f.foes.find((other) => other.hp > 0 && !other.wet);
          if (side) {
            side.burn += Math.max(1, Math.min(foe.burn, gear.spread.n));
            spread = true;
            gearEvent(ev, h.id, 'spread', gear.spread);
            ev.push({ e: 'burn', i: f.foes.indexOf(side), n: side.burn });
          }
        }
      }
      if (f.scale === i && foe.hp > 0 && !foe.rage) {
        foe.rage = true;
        ev.push({ e: 'rage', i });
      }
      light(r, s, i, h.id, ev);
      if (!thorn) continue;
      // 끊어서 얻은 방패도 막는다. 이것으로는 쓰러지지 않는다
      const block = Math.min(h.shield, thorn);
      const lost = Math.min(h.hp - 1, thorn - block);
      h.shield -= block;
      h.hp -= lost;
      ev.push({ e: 'prick', who: h.id, i, n: lost, block, hp: h.hp });
      if (lost) bloom(s, h, ev);
    }
    for (const foe of marked) foe.mark = false;
    for (const i of targets) {
      const foe = f.foes[i];
      if (foe.hp <= 0) continue;
      if (k.stamp) {
        foe.stamp = (foe.stamp ?? 0) + 1;
        if (foe.stamp === 3) foe.shield = 0;
        ev.push({ e: 'stamp', i, n: foe.stamp });
      }
      if (gear?.hush && fx && !foe.broken && !f.fx![i] && (foe.weak || k.weak) && r.foes[foe.kind].moves[foe.move].t === 'hit' && (fx.muted ?? 0) < (gear.hush.wide ? 2 : 1)) {
        fx.muted = (fx.muted ?? 0) + 1;
        f.fx![i] = { delay: 1 };
        gearEvent(ev, h.id, 'hush', gear.hush);
      }
      if (k.delay && f.fx && !f.fx[i]?.waited && !foe.broken && (k.pair || r.foes[foe.kind].moves[foe.move].t === 'hit')) f.fx[i] = { delay: 1 };
      if (k.burn && foe.wet) ev.push({ e: 'fizz', i });
      else if (k.burn) {
        foe.burn += k.burn;
        ev.push({ e: 'burn', i, n: foe.burn });
      }
      if (k.mark) {
        foe.mark = true;
        ev.push({ e: 'mark', i });
      }
      if (k.weak) {
        foe.weak = Math.max(foe.weak, k.weak);
        ev.push({ e: 'weak', i });
      }
    }
  }
  // 낙인은 타격마다 버리지 않고 합계를 나눈다. 홀수의 한 점은 첫 사람 몫이다.
  if (partner && h.dealt) {
    const half = Math.floor((h.dealt - beforeDealt) / 2);
    h.dealt -= half;
    if (half) partner.dealt = (partner.dealt ?? 0) + half;
  }
  if (k.trace && fx?.sketch) indirect(r, s, targets[0], h.id, pct(fx.sketch, k.trace), ev);
  // 밑그림은 바로 앞 사람의 한 적 몫만 기억한다. 덧그림 자체와 소모품은 제외한다.
  if (f.fx) {
    for (const p of s.party) {
      if (!r.heroes[p.id].perks?.sketch) continue;
      if (power && p.id !== h.id) f.fx[p.id].sketch = power * k.hits;
      else delete f.fx[p.id].sketch;
    }
    for (const p of s.party) {
      if (p === h || k.special || k.echo || !r.heroes[p.id].perks?.mirror) continue;
      f.fx[p.id].mirror = id;
      if (facet) f.fx[p.id].facet = 1;
      else delete f.fx[p.id].facet;
    }
    chime(r, s, k, h, ev);
    place(k, h, fx!, targets[0], ev);
  }
  divide(s, ev);
  if (fx && k.counter) fx.counter = k.counter;
  if (fx && k.taunt) fx.taunt = 1;
  if (fx && k.summon) Object.assign(fx, { summon: k.summon, remaining: 2 });
  const recall = k.recall && fx && !fx.recalled ? s.party.find((p) => !p.hp) : undefined;
  if (recall && fx) {
    fx.recalled = 1;
    recall.acted = true;
    ev.push({ e: 'recall', who: recall.id });
  }
  const friends = k.to === 'ally' ? s.party.filter((p) => p.id === at) : k.to === 'allies' ? s.party.filter((p) => p.hp || p === recall) : [h];
  for (const p of friends) {
    if (k.bud && f.fx) {
      const target = f.fx[p.id];
      target.bud = Math.max(target.bud ?? 0, k.bud);
      ev.push({ e: 'bud', who: p.id, n: target.bud });
    }
    if (k.join && fx) {
      if (p === h) delete fx.mate;
      else fx.mate = p.id;
      ev.push({ e: 'join', who: p.id, n: Number(p !== h) });
    }
    if (k.plant && f.fx) {
      const target = f.fx[p.id];
      target.plant = (target.plant ?? 0) + k.plant;
      ev.push({ e: 'plant', who: p.id, n: target.plant });
    }
    if (k.bird && f.fx) {
      f.fx[p.id].bird = 1;
      ev.push({ e: 'bird', who: p.id, n: 1 });
    }
    if ((k.pair || (k.to === 'allies' && h.id === 'visitor_11')) && k.counter && f.fx) f.fx[p.id].counter = k.counter;
    if (k.again && f.fx && p !== h && p.acted) {
      p.acted = false;
      f.fx[p.id].encore = 1;
      ev.push({ e: 'encore', who: p.id, n: 1 });
    }
    if (k.shield) {
      p.shield += k.shield;
      ev.push({ e: 'shield', who: p.id, n: k.shield });
      if (p.id === f.bolt) hold(f, ev);
    }
    if (k.heal || k.drain) {
      const heal = k.drain ? Math.floor((drained * k.drain) / 100) : perks?.diagnose && p.hp * 10 < p.max * 3 ? Math.floor((k.heal * perks.diagnose) / 100) : k.heal;
      const n = Math.min(heal, p.max - p.hp);
      if (perks?.overflow && heal > n) {
        p.shield += heal - n;
        ev.push({ e: 'shield', who: p.id, n: heal - n });
        if (p.id === f.bolt) hold(f, ev);
      }
      p.hp += n;
      ev.push({ e: 'heal', who: p.id, n });
      if (k.heal) {
        cure(p, ev);
        if (perks?.clearSap && p.boost < 0) {
          p.boost = 0;
          ev.push({ e: 'boost', who: p.id, n: 0 });
        }
        if (perks?.clearSand) delete p.sunk;
        if (perks?.clearWet) delete p.wet;
      }
    }
    if (k.boost) {
      p.boost += k.boost;
      ev.push({ e: 'boost', who: p.id, n: p.boost });
    }
  }
  if (k.cover) {
    f.cover = h.id;
    ev.push({ e: 'cover', who: h.id });
    hold(f, ev);
  }
  if (fx && gear?.harvest && !s.party.some((p) => f.fx![p.id].harvested) && (killed || (gear.harvest.wide && beforeBreaks < s.breaks))) {
    fx.harvested = 1;
    f.energy++;
    gearEvent(ev, h.id, 'harvest', gear.harvest);
  }
  if (gear?.rod && f.bolt && !f.held && (f.bolt === h.id || gear.rod.wide)) {
    hold(f, ev);
    gearEvent(ev, h.id, 'rod', gear.rod);
  }
  if (gear?.purify && r.acts![id] === 'guard') {
    for (const p of tripUp(s)) {
      if (!p.poison && !p.bound) continue;
      cure(p, ev);
      gearEvent(ev, h.id, 'purify', gear.purify);
      if (!gear.purify.wide) break;
    }
  }
  const together = tripPerk(r, s, 'all_shield');
  if (together && s.party.every((p) => p.acted || p.hp <= 0)) {
    for (const p of tripUp(s)) {
      p.shield += together;
      ev.push({ e: 'shield', who: p.id, n: together });
    }
  }
  const echo = r.steps[s.step].echo;
  if (echo && tripFoes(s).length) f.last = { who: h.id, id, to: k.to, at: k.to === 'random' ? String(struck) : (at ?? null), dmg: pct(power * k.hits, echo), shield: pct(k.shield, echo), heal: pct(k.heal, echo), boost: pct(k.boost, echo) };
  if (tripFoes(s).length) {
    lightStar(r, s, id, h.id, ev);
    warm(r, s, k.dmg ? 1 : -1 - (k.cool ?? 0), ev);
  }
  if (!tripFoes(s).length) win(r, s, ev);
}

function useItem(r: TripRules, s: TripState, id: string, at: string | undefined, ev: TripEvent[]) {
  if (!tripCanItem(r, s, id, at)) return bad();
  const it = r.items!.find((x) => x.id === id)!;
  s.items = { ...s.items, [id]: s.items![id] - 1 };
  s.fight!.used = true;
  s.fight!.energy += it.energy;
  ev.push({ e: 'item', id, n: it.energy });
  const p = it.heal ? s.party.find((q) => q.id === at)! : null;
  if (!p) return;
  const n = Math.min(p.max - p.hp, pct(p.max, it.heal));
  p.hp += n;
  ev.push({ e: 'heal', who: p.id, n });
  cure(p, ev);
}

/** 적의 공격 한 번이 p에게 들어간다. m의 독, 묶기, 힘 빠지기, 젖음도(방전이면 m이 없다) */
function hurt(r: TripRules, s: TripState, p: TripHero, n: number, m: TripMove | null, ev: TripEvent[]) {
  const block = Math.min(p.shield, n);
  p.shield -= block;
  p.hp = Math.max(0, p.hp - (n - block));
  ev.push({ e: 'hurt', who: p.id, n: n - block, block, hp: p.hp });
  if (n > block) bloom(s, p, ev);
  if (!p.hp) {
    delete p.poison;
    delete p.bound;
    delete p.wet;
    ev.push({ e: 'down', who: p.id });
    return;
  }
  if (!m) return;
  if (n > block) {
    if (m.bind && !p.bound) {
      p.bound = true;
      ev.push({ e: 'bind', who: p.id });
    }
    if (m.poison) venom(p, tripVenom(r, s, m.poison), ev);
    if (m.sap) {
      const sap = tripGrow(r, s, m.sap);
      // 여러 번 맞아도 한 번에 빠지는 만큼보다 더 빠지지 않는다
      p.boost = Math.max(p.boost - sap, Math.min(p.boost, -sap));
      ev.push({ e: 'sap', who: p.id, n: p.boost });
    }
  }
  if (m.wet) soak(r, p, ev);
}

export const tripGuard = (s: TripState) =>
  s.party.find((p) => p.hp > 0 && s.fight?.cover === p.id) ??
  (s.fight?.fx ? s.party.find((p) => p.hp > 0 && s.fight?.fx?.[p.id]?.taunt) : undefined);

// 적의 직접 타격에만 적용한다. 피한 타격은 상태 이상과 반격도 일으키지 않는다.
function incoming(r: TripRules, s: TripState, p: TripHero, n: number, m: TripMove | null, ev: TripEvent[], counters: TripHero[], reserve?: (p: TripHero) => number) {
  const fx = s.fight!.fx?.[p.id];
  const gear = r.gear?.[p.id];
  const ready = fx && r.gear && (m?.t === 'hit' || m?.t === 'all') && !s.party.some((q) => s.fight!.fx![q.id].protected);
  if (ready && gear?.dodge && (m?.t === 'hit' || gear.dodge.wide)) {
    fx.protected = 1;
    gearEvent(ev, p.id, 'dodge', gear.dodge);
    return;
  }
  const mate = s.fight!.fx?.visitor_11?.mate;
  if (mate && n > p.shield) {
    const other = p.id === mate ? 'visitor_11' : p.id === 'visitor_11' ? mate : undefined;
    const q = other && s.party.find((x) => x.id === other);
    if (q && q.hp) {
      const keep = reserve && s.party.indexOf(q) > s.party.indexOf(p) && !(ready && r.gear?.[q.id]?.dodge?.wide) ? reserve(q) : 0;
      const give = Math.min(q.shield - keep, n - p.shield);
      if (give > 0) {
        q.shield -= give;
        p.shield += give;
        ev.push({ e: 'lend', who: q.id, n: give });
      }
    }
  }
  if (ready && r.gear && n >= p.shield + p.hp) {
    for (const q of s.party) {
      const item = r.gear[q.id]?.rescue;
      const friend = s.fight!.fx![q.id];
      if (!item || p === q || !q.hp || (m?.t !== 'hit' && !item.wide)) continue;
      friend.protected = 1;
      n = p.shield + p.hp - 1;
      gearEvent(ev, q.id, 'rescue', item);
      break;
    }
  }
  hurt(r, s, p, n, m, ev);
  if (fx?.counter) counters.push(p);
  if (fx && gear?.revenge && p.hp && (fx.returned ?? 0) < (gear.revenge.wide ? 2 : 1)) {
    fx.returned = (fx.returned ?? 0) + 1;
    p.boost += gear.revenge.n;
    gearEvent(ev, p.id, 'revenge', gear.revenge);
  }
}

/** 적의 공격: 노리는 사람(누가 앞에 섰으면 그 사람)에게 times번, 0이면 모두에게 한 번씩. 쓰러졌으면 남은 앞사람에게 */
function strike(r: TripRules, s: TripState, foe: TripFoe, times: number, blow: (p: TripHero) => number, m: TripMove | null, ev: TripEvent[], counters: TripHero[]) {
  const one = tripGuard(s)?.id ?? foe.at!;
  for (const who of times ? Array<string>(times).fill(one) : tripUp(s).map((p) => p.id)) {
    let p = s.party.find((q) => q.id === who)!;
    if (times && (p.hp <= 0 || s.fight?.fx?.[p.id]?.hidden)) {
      const next = s.party.find((q) => q.hp > 0 && !s.fight?.fx?.[q.id]?.hidden);
      if (!next) break;
      p = next;
    } else if (p.hp <= 0) p = tripUp(s)[0];
    if (!p) break;
    incoming(r, s, p, blow(p), m, ev, counters, times ? undefined : blow);
  }
}

/** 부르기와 반격은 방패부터 깎고 쓰러진 적만 정리한다. */
function indirect(r: TripRules, s: TripState, i: number, by: string, damage: number, ev: TripEvent[]) {
  const foe = s.fight!.foes[i];
  if (!foe.hp) return;
  const block = Math.min(foe.shield, damage);
  foe.shield -= block;
  foe.hp = Math.max(0, foe.hp - damage + block);
  ev.push({ e: 'foeHit', i, by, block, hp: foe.hp, n: damage - block });
  if (!foe.hp) foeDown(r, s, i, ev);
}

/** 우리 차례를 마친다: 적이 예고한 대로 움직이고, 낙뢰나 별이 떨어지고, 열기가 다 찼으면 터지고, 불이 타고, 독이 닳고, 메아리가 울리고, 새 차례가 온다 */
function endTurn(r: TripRules, s: TripState, ev: TripEvent[]) {
  const f = s.fight!;
  const bank = f.fx?.visitor_07;
  const carry = Math.min(f.energy, bank?.bank ?? 0);
  if (bank?.bank) delete bank.bank;
  let wind: TripWind | undefined = f.wind && (f.wind === 'tail' ? 'head' : 'tail');
  let press = f.press === undefined ? undefined : deeper(r, s, f.press);
  for (const foe of f.foes) delete foe.glow;
  let heat = f.heat;
  const buried = new Set<string>();
  let coiled = false;
  // 한 번 더 움직이지 않고 마쳤으면 이미 움직인 사람이다
  if (f.fx) for (const p of s.party) if (f.fx[p.id].encore) {
    delete f.fx[p.id].encore;
    p.acted = true;
  }
  if (f.fx && r.gear) {
    const branches = new Set(s.party.map((p) => f.fx![p.id].branch).filter(Boolean));
    for (const p of tripUp(s)) {
      const gear = r.gear[p.id];
      const fx = f.fx[p.id];
      if (gear?.trio && fx.branch && branches.size >= (gear.trio.wide ? 2 : 3)) {
        p.boost += gear.trio.n;
        gearEvent(ev, p.id, 'trio', gear.trio);
      }
      if (gear?.echo && fx.lastHit && (gear.echo.wide || s.party.every((q) => q.acted || !q.hp))) {
        const target = tripReach(s)[0];
        if (target) {
          gearEvent(ev, p.id, 'echo', gear.echo);
          indirect(r, s, target.i, p.id, gear.echo.n, ev);
        }
      }
    }
  }
  if (f.fx) {
    for (const h of s.party) {
      const fx = f.fx[h.id];
      if (!fx.remaining) continue;
      const target = tripReach(s)[0];
      if (h.hp && target) indirect(r, s, target.i, h.id, fx.summon!, ev);
      fx.remaining -= 1;
      if (!h.hp || !fx.remaining) {
        delete fx.summon;
        delete fx.remaining;
      }
    }
  }
  // 방전할 적은 적이 움직이기 전에 정해진다(북이 채운 칸은 다음 차례에)
  const full = new Set(tripFoes(s).filter((x) => tripFull(r, x.f) && !x.f.broken).map((x) => x.i));
  for (const { f: foe, i } of tripFoes(s)) {
    if (foe.born || !foe.hp) continue;
    const counters: TripHero[] = [];
    const m = r.foes[foe.kind].moves[foe.move];
    const { fly, crust } = r.foes[foe.kind];
    const shell = m.t === 'harden' && !!crust && !foe.crust;
    if (foe.under) {
      delete foe.under;
      ev.push({ e: 'rise', i });
    }
    if (foe.thorn) {
      delete foe.thorn;
      ev.push({ e: 'thornEnd', i });
    }
    if (!foe.broken && fly && !foe.air && !foe.crust) {
      delete foe.fell;
      if (!shell) {
        foe.air = fly;
        ev.push({ e: 'soar', i, n: fly });
      }
    }
    // 되풀이할 공격과, 다음 차례에 되풀이될 수 있는 이번의 공격
    const stamped = foe.stamp === 3;
    if (stamped) delete foe.stamp;
    if (stamped || f.fx?.[i]?.delay) {
      if (!foe.broken && !full.has(i)) {
        if (f.fx?.[i]?.delay) f.fx[i] = { waited: 1 };
        delete foe.did;
        foe.turn--;
        ev.push({ e: 'stun', i });
        continue;
      }
      if (f.fx?.[i]?.delay) delete f.fx[i];
    }
    const again = tripAgain(r, foe);
    const power = again ? tripPower(r, s, foe, false) : 0;
    const times = again?.t === 'all' ? 0 : tripHits(r, foe);
    delete foe.did;
    const pin = f.fx?.visitor_13?.pins?.[i];
    if (pin && !foe.broken && (again || full.has(i) || ['hit', 'all', 'big', 'drink', 'verdict', 'bury'].includes(m.t))) {
      const big = !full.has(i) && ['big', 'drink'].includes(again?.t ?? m.t);
      const n = big ? pin * 2 : pin;
      unpin(s, i);
      ev.push({ e: 'loose', who: 'visitor_13', i, n });
      indirect(r, s, i, 'visitor_13', n, ev);
      if (!foe.hp) continue;
      if (foe.brk > 0) {
        foe.brk = Math.max(0, foe.brk - (big ? 3 : 1));
        if (!foe.brk) {
          foe.broken = true;
          broke(r, s, i, ev);
        }
      }
    }
    if (r.steps[s.step].echo && !foe.broken && (m.t === 'hit' || m.t === 'big' || m.t === 'all')) foe.did = foe.move;
    if (foe.broken) ev.push({ e: 'stun', i });
    else if (m.t === 'echo') {
      if (again) ev.push({ e: 'again', i, all: !times });
      if (again) strike(r, s, foe, times, (p) => ward(r, p, power), null, ev, counters);
    } else if (full.has(i)) {
      ev.push({ e: 'discharge', i });
      const n = tripPower(r, s, foe, true);
      for (const p of tripUp(s)) hurt(r, s, p, ward(r, p, zap(r, n, p.wet)), null, ev);
      delete foe.charge;
      foe.open = true;
      ev.push({ e: 'open', i });
    } else if (m.t === 'rain') {
      ev.push({ e: 'rain', i, all: !!m.all });
      for (const p of tripUp(s)) soak(r, p, ev);
      if (m.all) for (const x of tripFoes(s)) soakFoe(r, x.f, x.i, ev);
    } else if (m.t === 'drum') {
      ev.push({ e: 'drum', i });
      const others = tripFoes(s).filter((x) => x.i !== i);
      for (const x of others.length ? others : [{ f: foe, i }]) {
        x.f.up += tripGrow(r, s, m.n ?? 0);
        ev.push({ e: 'foeUp', i: x.i, n: x.f.up });
        if (x.i !== i && !x.f.broken && !x.f.open) charge(r, x.f, x.i, m.fill ?? 0, ev);
      }
    } else if (m.t === 'guard') {
      const n = tripGrow(r, s, m.shield ?? 0);
      foe.shield += n;
      ev.push({ e: 'foeShield', i, n });
    } else if (m.t === 'up') {
      foe.up += tripGrow(r, s, m.n ?? 0);
      ev.push({ e: 'foeUp', i, n: foe.up });
    } else if (m.t === 'cheer') {
      const others = tripFoes(s).filter((x) => x.i !== i);
      for (const x of others.length ? others : [{ f: foe, i }]) {
        x.f.up += tripGrow(r, s, m.n ?? 0);
        ev.push({ e: 'foeUp', i: x.i, n: x.f.up });
      }
    } else if (m.t === 'mend') {
      for (const x of m.all ? tripFoes(s) : [{ f: foe, i }]) {
        const n = Math.min(x.f.max - x.f.hp, tripGrow(r, s, m.n ?? 0));
        x.f.hp += n;
        ev.push({ e: 'foeHeal', i: x.i, n, hp: x.f.hp });
      }
    } else if (m.t === 'comet' && !f.comet) {
      // 이번 차례의 끝에 하나 주므로 하나 더 적어 둔다
      f.comet = { by: i, n: tripPower(r, s, foe), in: (r.cfg.far ?? 1) + 1 };
      ev.push({ e: 'comet', i, n: f.comet.n, in: f.comet.in - 1 });
    } else if (m.t === 'rewind' && (!m.ally || tripFoes(s).length > 1)) {
      const to = rewindTo(f.foes, m, i);
      const x = f.foes[to];
      const n = Math.max(0, (x.was ?? x.hp) - x.hp);
      x.hp += n;
      ev.push({ e: 'rewind', by: i, i: to, n, hp: x.hp });
    } else if (m.t === 'comet' || m.t === 'rewind') {
      foe.up += tripGrow(r, s, m.up ?? 0);
      ev.push({ e: 'foeUp', i, n: foe.up });
    } else if (m.t === 'dive') {
      foe.under = true;
      ev.push({ e: 'dive', i });
    } else if (m.t === 'thorn') {
      foe.thorn = tripGrow(r, s, m.n ?? 0);
      ev.push({ e: 'thorn', i, n: foe.thorn });
    } else if (shell) {
      delete foe.air;
      foe.crust = tripGrow(r, s, crust);
      ev.push({ e: 'harden', i, n: foe.crust });
    } else if (m.t === 'gale' && wind === 'tail') {
      wind = 'head';
      ev.push({ e: 'gale', i });
    } else if (m.t === 'deepen' && press !== undefined && press < (r.cfg.most ?? 0)) {
      press = deeper(r, s, press);
      ev.push({ e: 'deepen', i });
    } else if (m.t === 'stoke') {
      // 이번 공격들은 돋우기 전의 칸으로 센다
      if (heat !== undefined) {
        const max = r.cfg.brim ?? 0, was = heat;
        heat = Math.min(max, heat + (m.n ?? 0));
        ev.push({ e: 'stoke', i, n: heat });
        if (heat === max && was < max) ev.push({ e: 'brim' });
      }
    } else if (m.t === 'coil') {
      coiled = true;
      ev.push({ e: 'coil', i });
    } else if (m.t === 'bury') {
      const p = s.party.find((q) => q.id === foe.at && q.hp > 0);
      ev.push(p ? { e: 'bury', i, who: p.id } : { e: 'miss', i });
      if (p) buried.add(p.id);
    } else if (m.t === 'verdict') {
      const p = s.party.find((q) => q.id === foe.at && q.hp > 0);
      ev.push(p ? { e: 'verdict', i, who: p.id } : { e: 'miss', i });
      if (p) {
        incoming(r, s, p, ward(r, p, tripPower(r, s, foe, false)), m, ev, counters);
      }
    } else if (m.t === 'gale' || m.t === 'harden' || m.t === 'deepen') {
      foe.up += tripGrow(r, s, m.up ?? 0);
      ev.push({ e: 'foeUp', i, n: foe.up });
    } else if (m.t === 'veil') {
      const bare = tripVeils(s, m, i);
      for (const x of bare) {
        x.f.veil = true;
        ev.push({ e: 'veil', i: x.i, by: i });
      }
      if (!bare.length) {
        foe.up += tripGrow(r, s, m.up ?? 0);
        ev.push({ e: 'foeUp', i, n: foe.up });
      }
    } else if (m.t === 'call') {
      const fallen = tripFallen(r, s);
      if (fallen.length) ev.push({ e: 'call', i });
      else {
        foe.up += tripGrow(r, s, m.up ?? 0);
        ev.push({ e: 'foeUp', i, n: foe.up });
      }
      for (const x of fallen) {
        // 이번에는 움직이지 않는다(움직일 적은 차례가 끝날 때 이미 정해졌다)
        Object.assign(x.f, { hp: Math.max(1, pct(x.f.max, m.n ?? 0)), shield: 0, burn: 0, mark: false, weak: 0, up: 0, broken: false });
        ev.push({ e: 'wake', i: x.i, hp: x.f.hp });
      }
    } else {
      const drink = m.t === 'drink', whole = () => s.party.reduce((a, p) => a + p.hp, 0), was = whole();
      ev.push(drink ? { e: 'drink', i } : { e: 'swing', i, big: m.t === 'big', all: m.t === 'all' });
      strike(r, s, foe, m.t === 'all' ? 0 : tripHits(r, foe), (p) => ward(r, p, zap(r, tripPower(r, s, foe, false), m.volt && p.wet)), m, ev, counters);
      delete foe.rage;
      const { sip } = r.steps[s.step], lost = Math.max(0, was - whole());
      if (sip && lost) {
        const restored = Math.min(foe.max - foe.hp, pct(lost, drink ? (r.cfg.drink ?? sip) : sip));
        const n = s.party.some((p) => p.hp && r.heroes[p.id].perks?.reclaim) ? Math.floor(restored / 2) : restored;
        foe.hp += n;
        if (n) ev.push({ e: 'sip', i, n, hp: foe.hp, big: drink });
      } else if (sip) ev.push({ e: 'balk', i, big: drink });
    }
    for (const h of counters) {
      const fx = f.fx![h.id];
      if (h.hp && fx.counter) indirect(r, s, i, h.id, fx.counter, ev);
      delete fx.counter;
    }
    if (!tripUp(s).length) {
      s.phase = 'end';
      s.won = false;
      ev.push({ e: 'lose' });
      return;
    }
  }
  if (f.fx?.visitor_11?.mate) delete f.fx.visitor_11.mate;
  strikeBolt(r, s, ev);
  if (f.comet) {
    f.comet.in -= 1;
    if (!f.comet.in) {
      const { n } = f.comet;
      delete f.comet;
      ev.push({ e: 'crash', n });
      for (const p of tripUp(s)) hurt(r, s, p, ward(r, p, n), null, ev);
    } else if (f.comet.in < (r.cfg.far ?? 1)) ev.push({ e: 'near', in: f.comet.in });
  }
  if (!tripUp(s).length) {
    s.phase = 'end';
    s.won = false;
    ev.push({ e: 'lose' });
    return;
  }
  if (heat !== undefined) {
    f.heat = heat;
    if (heat >= (r.cfg.brim ?? 0)) erupt(r, s, ev);
    if (!tripFoes(s).length) return win(r, s, ev);
    if (!tripUp(s).length) {
      s.phase = 'end';
      s.won = false;
      ev.push({ e: 'lose' });
      return;
    }
  }
  for (const { f: foe, i } of tripFoes(s)) {
    // 앞에서 우두머리가 불에 쓰러져 함께 쓰러진 부하
    if (foe.hp <= 0) continue;
    if (foe.weak) foe.weak -= 1;
    if (foe.droop && !foe.broken && !(foe.droop -= 1)) delete foe.droop;
    foe.turn += 1;
    if (!foe.burn) continue;
    const n = foe.burn;
    foe.hp = Math.max(0, foe.hp - n);
    foe.burn -= 1;
    ev.push({ e: 'burned', i, n, hp: foe.hp });
    if (!foe.hp) foeDown(r, s, i, ev);
  }
  if (!tripFoes(s).length) return win(r, s, ev);
  for (const p of tripUp(s)) {
    if (!p.poison) continue;
    const n = p.poison;
    p.hp = Math.max(0, p.hp - n);
    p.poison = n - 1;
    ev.push({ e: 'poisoned', who: p.id, n, hp: p.hp, left: p.hp ? n - 1 : 0 });
    if (n) bloom(s, p, ev);
    if (!p.hp) ev.push({ e: 'down', who: p.id });
    if (!p.poison || !p.hp) delete p.poison;
    if (!p.hp) delete p.bound;
    if (!p.hp) delete p.wet;
  }
  if (!tripUp(s).length) {
    s.phase = 'end';
    s.won = false;
    ev.push({ e: 'lose' });
    return;
  }
  const shields = ring(r, s, ev);
  bombard(r, s, ev);
  if (!tripFoes(s).length) return win(r, s, ev);
  divide(s, ev);
  if (wind) {
    f.wind = wind;
    ev.push({ e: 'wind', to: wind });
  }
  if (press !== undefined && press !== f.press) {
    f.press = press;
    ev.push({ e: 'press', n: press });
  }
  for (const p of tripUp(s)) {
    if (!p.wet || (p.wet -= 1)) continue;
    delete p.wet;
    ev.push({ e: 'dry', who: p.id });
  }
  for (const { f: foe, i } of tripFoes(s)) {
    if (!foe.wet || (foe.wet -= 1)) continue;
    delete foe.wet;
    ev.push({ e: 'foeDry', i });
  }
  for (const p of s.party) {
    const fx = f.fx?.[p.id];
    if (!fx) continue;
    if (fx.plant && p.hp) {
      const n = Math.min(fx.plant, p.max - p.hp);
      p.hp += n;
      ev.push({ e: 'bloom', who: p.id, n });
    }
    if (fx.plant) delete fx.plant;
    if (fx.hidden) delete fx.hidden;
    if (fx.photo && (!p.hp || !p.acted)) {
      delete fx.photo;
      delete fx.layer;
    }
    if (!p.hp) {
      delete fx.bird;
      delete fx.ambush;
      delete fx.bell;
      delete fx.toll;
      delete fx.well;
      delete fx.spring;
      delete fx.guise;
    }
  }
  const mired = tripUp(s).filter((p) => p.sunk);
  beginTurn(r, s, buried, coiled);
  if (carry) {
    f.energy += carry;
    ev.push({ e: 'carry', who: 'visitor_07', n: carry });
  }
  for (const { p, n } of shields) p.shield += n;
  if (f.fx) for (const h of s.party) {
    const fx = f.fx[h.id];
    if (!fx.well) continue;
    fx.well -= 1;
    f.energy += 1;
    ev.push({ e: 'well', who: h.id, n: fx.well });
    for (const p of tripUp(s)) {
      const n = Math.min(fx.spring!, p.max - p.hp);
      p.hp += n;
      if (n) ev.push({ e: 'heal', who: p.id, n });
    }
    if (fx.well) continue;
    delete fx.well;
    delete fx.spring;
  }
  for (const p of s.party) if (p.sunk && !mired.includes(p)) ev.push({ e: 'sink', who: p.id });
  if (f.brand) ev.push({ e: 'brand', who: f.brand });
  if (f.scale !== undefined) ev.push({ e: 'scale', i: f.scale });
  if (f.bolt) ev.push({ e: 'gather', who: f.bolt });
  if (f.stars) ev.push({ e: 'stars', list: [...f.stars] });
  ev.push({ e: 'turn' });
}

/** 고른 것 하나를 s에 바로 적용한다. 할 수 없는 것이면 'bad move'를 던지고, 그때 s는 바뀌지 않는다 */
export function tripPlay(r: TripRules, s: TripState, move: string): TripEvent[] {
  const ev: TripEvent[] = [];
  const [head, a, b, ...rest] = move.split(':');
  if (rest.length) bad();
  if (head === 'w' && s.phase === 'road' && b === undefined && s.road[s.step].includes(a)) {
    s.kinds.push(a);
    if (a === 'event') {
      s.phase = 'event';
      const id = r.events[roll(s, r.events.length)].id;
      s.event = { id, who: s.party[1 + roll(s, 2)].id };
    } else if (a === 'rest') {
      s.phase = 'rest';
      for (const p of s.party) {
        const n = Math.min(p.max - p.hp, pct(p.max, r.cfg.rest));
        p.hp += n;
        ev.push({ e: 'heal', who: p.id, n });
      }
    } else {
      if (a === 'boss') ev.push({ e: 'say', who: s.party[1 + roll(s, 2)].id });
      startFight(r, s, a, ev);
    }
  } else if (head === 'a' && s.phase === 'fight') act(r, s, a, b, ev);
  else if (head === 'i') useItem(r, s, a, b, ev);
  else if (move === 't' && s.phase === 'fight') endTurn(r, s, ev);
  else if (head === 'g' && s.phase === 'gift' && b === undefined && s.offer.includes(a)) {
    take(r, s, a);
    s.left -= 1;
    s.offer = s.left > 0 ? offer(r, s, 3) : [];
    if (!s.offer.length) next(s);
  } else if (head === 'e' && s.phase === 'event' && b === undefined && (a === 'a' || a === 'b')) {
    const e = r.events.find((x) => x.id === s.event!.id)!;
    if (a === 'a') {
      const p = s.party[roll(s, 3)];
      const n = Math.min(e.hurt, p.hp - 1);
      p.hp -= n;
      const [gift] = offer(r, s, 1);
      if (gift) take(r, s, gift);
      ev.push({ e: 'event', who: p.id, n: -n, gift: gift ?? null });
    } else {
      for (const p of s.party) p.hp = Math.min(p.max, p.hp + e.heal);
      ev.push({ e: 'event', who: null, n: e.heal, gift: null });
    }
    next(s);
  } else if (head === 'c' && s.phase === 'rest' && (b === '0' || b === '1') && a !== 'me' && s.party.some((p) => p.id === a)) {
    s.party.find((p) => p.id === a)!.bond += 1;
    if (!s.told.includes(a)) s.told.push(a);
    next(s);
  } else bad();
  return ev;
}
