-- 주방 건물 자리(시작마을 농협 동쪽 (43..46, 5..8))에 맞춰 시작마을 판 세 개를 고친다(2026-12-24, 요리 묶음 2-가).
--   운영의 지금 정의(2026-12-24 백열넷째 배포 뒤)에서 y 5~8 줄의 x 43~49만 바꿨다. 나머지 칸은 그대로다.
--   1. plains_reserved(블록 금지 칸): 건물 16칸과 문 앞 통로 (47..49, 6..8)가 금지 칸이다(1415 → 1430칸).
--   2. plains_decor_code(장식 칸 판): 텃밭 조각 넷(8칸)을 빼고 건물 16칸을 '#'으로 했다.
--   3. plains_floor_code(깔린 바닥 판): 텃밭 흙길 16칸을 잔디('g')로, 문 앞 (47, 7)을 보도블록('T')으로 했다.
--   화면 쪽 판(src/game/townPlan.ts RESERVED_ROWS, DECOR_ROWS, FLOOR_ROWS)과 같다.
-- 표 줄(blocks, town_decor_removed, town_floor_removed)은 건드리지 않는다. 2026-12-24 운영 읽기: 이 자리와 문 앞에 블록, 치운 장식, 치운 바닥이 없다.
-- 함수 세 개의 이름, 인자, 성질과 권한은 그대로다(create or replace).
--
-- 배포 순서: 이 파일을 실행한 다음 화면을 배포한다. 그 사이에 예전 화면을 쓰는 사람은 텃밭 자리에서 블록 놓기와 치우기가 거절된다. 새로고침하면 맞는다.
-- 되돌리기: 화면을 되돌린 뒤 kitchen-boards-rollback.sql을 실행한다. 다시 실행해도 된다.
-- 확인: 맨 아래 select가 결과 한 줄을 보여 준다(결과가 통과면 끝). 따로 볼 때는 kitchen-boards-check.sql(읽기만 함).

begin;
set local lock_timeout = '5s';

CREATE OR REPLACE FUNCTION public.plains_reserved(px integer, py integer)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  -- 시작마을 금지 칸 판(2026-12-25, 마을 꾸밈 다시 배치): y 0~63 줄마다 x 0~63(64글자), '1'이 금지 칸
  select px between 0 and 63 and py between 0 and 63 and substr((array[
      '0000111111110000000000011100000000000000000000001111100000000100',
      '0000111111110000000000011100000000010000000000011111100000000001',
      '0000111111110000011111111111110001000000000000011111100000000010',
      '0100111101000000011111111111110000001000000000011111000011110000',
      '0000000000000000011111111011110010100000000000011111000001110000',
      '0000000000000000011111111011110000000111100111111111000111111110',
      '0100000000000000011111111011111000001111100111111110000011111000',
      '0000000000000000011111111111110000001111100111111100000001110000',
      '0000000000000000001111100011100000111111100111111100000001110000',
      '0100000000000000001111100011100000000111100000000000111000000000',
      '0000000000000000000011100000000000001111100000000000111100000000',
      '1111111111100000000011100011111111000011100000010000111000000000',
      '1111111111100000000011100011111111000011100000110001111100000000',
      '1111111111100000000011100011111111000011100000010001111000000000',
      '1111111111101000000000000011111111000011100000010001111000000000',
      '1111111111111100111100000011100111000000000000110001001000001010',
      '1111111111111111111100000011111111000000000000110001000000000000',
      '1111111111111111111101000000000000100000001111111001100000000000',
      '1111111111111111111100000000000001000000001111111001000000000000',
      '1111111111100000111110000000011111000000001111111000000000000000',
      '1111111111110000011100000000000000000000000000100000100000000000',
      '1111111111100011111111100011111110000000000111000000111011000000',
      '1100110000000011100000000011110110000000001111110000110001000000',
      '0010010000000011100000000011111000000000001111110000111111000000',
      '0001111100000011100000000111111110100011111111110000111111000000',
      '0111111100000011100000111001100110001011111111110000111111111111',
      '0111111111100011100000111000110000000011111111110000011101111111',
      '0111111111100000100000111000110000000011111111110000111111111111',
      '0111111111100000000000000000000000001011111111110000011100001111',
      '0000000000000000000000000000000001000011111111110000011100001111',
      '0100111100000000100000000000000001100011111111110000000000000000',
      '0110111100000000000000000011111111000011111111110000000000000001',
      '1100111100000000000000000011111101000001101111110000001001001000',
      '1101111100000000100000000011111100100000000011100000000000000000',
      '0000111000100000000000000011111100000000000011100000000000000000',
      '0111111100100000000000010011111100010000000000000000000001000001',
      '0000111000100000000111111111111100000111101000000000000001000000',
      '0111111100100000001111111101110000000111111111100000001111000000',
      '0000000000000000000111111111111000000111111111100000000011110000',
      '1111000000000000000000010001110000000111111111100001000010000001',
      '1111000000000000000000000001110000000000001000000000000010000000',
      '1111111111000000000000000000001000000001000000000000000000000000',
      '0001111011000000011011100000001000000001000000000000000000000000',
      '0000000001110110011010100000000000000000000000000000000000000001',
      '0001011101110110010000100000100100100100100100100000001001001000',
      '0001011111100010011110100000000000000000000000000000000000000000',
      '0001111111111110011111100000000000000000000000000000000000000000',
      '0000111110111110011111100000000000000000000000000000000001111111',
      '0000011100111110001110000000000000000000000000000000000001111111',
      '0000011100011100011111000000000000000000000000000000000001111111',
      '0000000000111110001110000000000000000000000000000000000000001111',
      '0000000000011100001110000000000000000000000000000000000000000111',
      '0000000000011100000000000000000000000000000000000000000000000000',
      '0000000000000000000000000000001100001000000000000000010000101000',
      '1011101110000000000000000000100100001001000000000000110000100101',
      '0011000110000110000000000000010000001000000000010010111111100000',
      '0011010110000011001100000000000100000010000001000001111111110000',
      '1010000010111000100000000000001010010100000000001111111111111000',
      '0011010110111011001100000000000001100000000000000011111111111011',
      '0010000010111000010000000000000001100000000000001101111111110000',
      '1011111111111000000000011100000010010000011100000000111111100000',
      '0000000011111000000000011100010100001010011110100010000000000000',
      '0000000011111010010010011100100000000001011100000001001001001101',
      '0000000011111000000000011100000000000000011100000100001001000000'
  ])[py + 1], px + 1, 1) = '1';
$function$;

CREATE OR REPLACE FUNCTION public.plains_decor_code(px integer, py integer)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  -- 시작마을 장식 칸 판(2026-12-25): '0' 장식 아님, 'a'~'f' 지우면 풀림, 'A'~'F' 지워도 막음, '#' 아무것도 못 함
  select case when px between 0 and 63 and py between 0 and 63 then substr((array[
      '0000####000000000000000000000000000000000000000000#0000000000a00',
      '0000####000000000000000000000000000a000000000000000000000000000a',
      '0000####000000000########0####000a0000000000000000000000000000a0',
      '0a00####000000000########0####000000a0000000000000000000a###0000',
      '00000000000000000########0####00a0a0000000000000000000000###0000',
      '00000000000000000########0####0000000####00####00000000ab000abc0',
      '0a000000000000000########0000aa00000a####00####00000000000000000',
      '00000000000000000########00000000000a####00####00000000000000000',
      '000000000000000000a000A00000000000aba####00####00000000000000000',
      '0a00000000000000000000000000000000000000000000000000###000000000',
      '0000000000000000000000000000000000000000000000000000###a00000000',
      '###########000000000000000aaaaaAaa0000000000000a0000000000000000',
      '###########000000000000000a###000A000000000000ad0000000000000000',
      '###########000000000000000a###00000000000000000a000a000000000000',
      '###########000000000000000a###000A0000000000000d000dA00000000000',
      '###########00000a###000000aaa00Aaa000000000000aa000a00a00000a0a0',
      '###########000000###000000aaaaaaaa0000000000000d000d000000000000',
      '###########00000A###0a000000000000a0000000###000000aa00000000000',
      '###########a000000000000000000000a00000000###000000d000000000000',
      '###########0000000000000000000aaa000000000###0000000000000000000',
      '###########a0000000000000000000000000000000000000000a00000000000',
      '###########00000000Aaa0000####00a0000000000000000000aaa0aa000000',
      'aa00aa000000000#0000000000####00a0000000000000000000aa000a000000',
      '00a00a00000000000000000000####00000000000000#0000000a###aa000000',
      '00000000000000000000000000####00a0a000######0#000000a###aa000000',
      '0####000000000000000000000000000a000a0######00000000a###aA000000',
      '0#####00000000000000000000000000000000######00000000000000000000',
      '0####00000000000a00000000000aa00000000######0000000000000000000#',
      '0####0000000000000000000000000000000a0######00000000000000000000',
      '000000000000000000000000000000000a0000#######0000000000000000000',
      '0a00####00000000a0000000000000000aa000######0#000000000000000000',
      '0aa0####000000000000000000######aa0000######0000000000000000000a',
      '##00####000000000000000000######0a00000ab0a00000000000a00a00a000',
      '##00####00000000a000000000######00a00000000000000000000000000000',
      '0000000000a000000000000000######00000000000000000000000000000000',
      '0ab0000000a000000000000000######000a000000000000000000000a00000a',
      '0000000000a00000000###0000######00000####00000000000000000000000',
      '0abaBAAa00a0000000a###000000000000000####0000000000000a0ab000000',
      '0000000000000000000###000000000000000####000000000000000de0a0000',
      '0000000000000000000000000000000000000####0000000000a00000000000a',
      '00000000000000000000000000000000000000000000000000000000a0000000',
      '000Aaaaaaa00000000000000000000a00000000a000000000000000000000000',
      '000aabc0aa0000000aa0aaa00000000000000000000000000000000000000000',
      '000000000aaa0aa00aa0a0a0000000000000000000000000000000000000000a',
      '000a0###0aaa0aa00a0000a00000a00a00a00a00a00a00a0000000a00a00a000',
      '000a0###aaa000a00a###0a00000000000000000000000000000000000000000',
      '000aa000aaa###a00a###aa00000000000000000000000000000000000000000',
      '0000000000a###a00a###aa00000000000000000000000000000000000000000',
      '0000000000a###a0000000000000000000000000000000000000000000000000',
      '000000000000000000000000000000000000000000000000000000000000000#',
      '0000000000000000000000000000000000000000000000000000000000000000',
      '0000000000000000000000000000000000000000000000000000000000000000',
      '0000000000000000000000000000000000000000000000000000000000000000',
      '000000000000000000000000000000aa0000a0000000000000000a0000a0a000',
      'a0aaa0aaa0000000000000000000a0000000000a000000000000a00000000a0a',
      '00aa000aa0000aa00000000000000a000000a0000000000a00a0#######00000',
      '00aa0a0aa00000ab00ab00000000000a000000a000000a00000#########0000',
      'a0a00000a0000000a0000000000000a0a00a0a0000000000a0###########000',
      '00aa0a0aa00000ab00ab0000000000000ab000000000000000###########00a',
      '00a00000a00000000a000000000000000de0000000000000a00#########0000',
      'a0aaaaaaa00000000000000000000000a00a0000000000000000#######00000',
      '00000000000000000000000000000a0a0000a0a00000a0a000a0000000000000',
      '00000000000000a00a00a0000000a0000000000a00000000000a00000000aa0a',
      '0000000000#00000000000000000000000000000000000000a0000a00a000000'
  ])[py + 1], px + 1, 1) else '0' end;
$function$;

CREATE OR REPLACE FUNCTION public.plains_floor_code(px integer, py integer)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  -- 시작마을 깔린 바닥 판(2026-12-25): g 잔디, T 보도블록, S 판석, P 광장 돌, d 흙길, f 꽃밭, m 매트, w 연못 물
  select case when px between 0 and 63 and py between 0 and 63 then substr((array[
      'ggggggggTTTTTTTTTTTTTTTTTTTgggggggggggggggggggggSSSggggggggggggg',
      'ggggggggTTTTTTTTTTTTTTTTTTTgggggggggggggggggggggSSSggggggggggggg',
      'ggggggggggggTTTggggggggggTggggggggggggggggggggggSSSggggggggggggg',
      'ggggggggggggTTTggggggggggTggggggggggggggggggggggSSSggggggggggggg',
      'ggggggggggggTTTggggggggggTggggggggggggggggggggggSSSggggggggggggg',
      'ggggggggggggTTTggggggggggTggggggggggggggggggggggSSSgggggggdggggg',
      'ggggggggggggTTTggggggggggTTTTgggggggggggggggggggSSSgggggggdggggg',
      'ggggggggggggTTTggggggggggTTTTggggggggggggggggggTSSSgggggggdggggg',
      'ggggggggggggTTTggffTTTffTTTTTTTTggggggggggggggggSSSgggggggdggggg',
      'ggggggggggggTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTSSSggggffgdggggg',
      'ggggggggggggTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTSSSggggffgdggggg',
      'ggggggggggggTTTgggggggggTTgggggggggggTTgggggggSSSSSSSTTTTTTggggg',
      'ggggggggggggTTTgggggggggTTgggggggggggTTgggggggSSSSSSSTTTTTTggggg',
      'ggggggggggggTTTgggggggggTTggggdddddggTTgggggggSSSSSSSggggggggggg',
      'ggggggggggggTTTgggggggggTTggggggggdggTTgggggggSSSSSSSggggggggggg',
      'gggggggggggTTTTffgggggggTTgffffffgdggTTgggggggSSSSSSSggggggggggg',
      'gggggggggggTTTTffgggggggTTggggggggdggTTgggggggSSSSSSSggggggggggg',
      'gggggggggggTTTTffggggPPPPPPPPPPPPPPggTTggggggggSSSSSSggggggggggg',
      'ggggggggggggTTTTTTTTTPPPPPPPPPPPPPPggTTggggggdgSSSSSSggggggggggg',
      'ggggggggggggTTTTTTTTTPPPPPPPPPPPPPPggTTggggggdgSSSSSSggggggggggg',
      'ggggggggggggTTTggggggPPPPPPPPPPPPPPSSSSSSSSSSSSSSSSggggggggggggg',
      'ggggggggggggTTTggggggPPPPPPPPPPPPPPSSSSSSSSSSSSSSSSggggggggggggg',
      'ggggggggggggTTTggggggPPPPPPPPPPPPPPgggggggggSSSSSSSggggggggggggg',
      'ggggggggggggTTTTgggggPPPPPPPPPPPPPPgggggggggSSSSSSSggggggggggggg',
      'ggggggggggggTTTggggggPPPPPPPPPPPPPPgggggggggSSSSSSSggggggggggggg',
      'ggggggggggggTTTggggggPPPPPPPPPPPPPPgggggggggSSSSSSSggggggggggggg',
      'gggggTTTTTTTTTTggggggPPPPPPPPPPPPPPgggggggggmSSSSSSSSSSSSSSSSSSS',
      'gggggTTTTTTTTTTggggggPPPPPPPPPPPPPPgggggggggSSSSSSSSSSSSSSSSSSSS',
      'gggggTTTTTTTTTTggggggPPPPPPPPPPPPPPgggggggggSSSSSSSSSSSSSSSSSSSS',
      'ggggggggTTgggggggggggPPPPPPPPPPPPPPgggggggggSSSSSSSggggggddggggg',
      'ggggggggTTgggggggggggPPPPPPPPPPPPPPgggggggggSSSSSSSgdddddddddddg',
      'ggggggggTTggggggggggggggTTggggggggggggggggggSSSSSSSgdddddddddddg',
      'gdddggggTTggggggggggggggTTgggggggfffggggggggggggSSSgddgggggggddg',
      'gdddggggTTggggggggggggggTTgggggggfffggggggggggggSSSgddgfffffgddg',
      'gddddddddddgggggggggggggTTgggggggfffggggggggggggSSSgddgggggggddg',
      'gddddddddddgggggggggggggTTgggggggfffggggggggggggSSSgddgggggggddg',
      'gddddddddddgggggggfgggggTTggggggggggggggggggggggSSSgddgggggggddg',
      'gddddddddddgggggggfgggddTTPPPPPgggggggggggggggggSSSdddgggggggddg',
      'ggggggggTTggggggggfgggggTTPPPPPggggggggggSSSSSSSSSSdddgggggggddg',
      'TTTTTTTTTTTTTTTTTTTTTTTTTTgggggggggggggggSSSSSSSSSSgddgggggggddg',
      'TTTTTTTTTTTTTTTTTTTTTTTTTTggggggggggggggggggggggSSSgddgggggggddg',
      'ggggggggggggggggggggggggTTggggggggggggggggggggggSSSgddgggggggddg',
      'ggggggggggggggggggggggggTTddddddddddddddddddddddSSSgddgggggggddg',
      'ggggfffffgggggggggggggggTTddddddddddddddddddddddSSSgddgfffffgddg',
      'ggggggggggggggggggffffggTTggggggggggggggggggggggSSSgddgggggggddg',
      'gggggggggggfffggggggggggTTgfffffffffffffffffffffSSSgdddddddddddg',
      'ggggggdgggggggggggggggggTTgfffffffffffffffffffffSSSgdddddddddddg',
      'ggggggdgggggggggggggggggTTggggggggggggggggggggggSSSggggggddggggg',
      'ggggggdgggggggggggTTTgggTTggggggggggggggggggggggSSSggggggddSSSSS',
      'SSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS',
      'SSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS',
      'SSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS',
      'gggggdggggTTggggddgggggTTTgggggggddggggggTTgggggggggggdddggggggg',
      'gggggdggggTTggggddgggggTTTgggggggddggggggTTggggggggdddddddddgggg',
      'gggggdggggTTggggddgggggTTTggfffffddfffffgTTgggggggdddddddddddggg',
      'ggggggggggTTgddddddddggTTTggfffffddfffffgTTggggggdddwwwwwwwdddgg',
      'ggggggggggTTgddddddddggTTTggfffffddfffffgTTgggggdddwwwwwwwwwdddg',
      'ggggggggggTTgddddddddggTTTggffffddddffffgTTgggggddwwwwwwwwwwwddg',
      'ggggggggggTTgddddddddggTTTdddddddddddddddTTdddddddwwwwwwwwwwwddg',
      'ggggggggggTTgddddddddggTTTdddddddddddddddTTddddddddwwwwwwwwwdddg',
      'ggggggggggTTgddddddddggTTTggffffddddffffgTTggggggdddwwwwwwwdddgg',
      'gTTTTTTTTTTTgggggggggggTTTggfffffddfffffgTTgggggggdddddddddddggg',
      'gTTTTTTTTTTTgggggggggggTTTggfffffddfffffgTTggggggggdddddddddgggg',
      'ggggggggggTTgggggggggggTTTgggggggggggggggTTgggggggggggdddggggggg'
  ])[py + 1], px + 1, 1) else 'g' end;
$function$;

commit;

select case when bool_and(v.ok) then '통과' else '확인 필요' end as "결과", count(*) as "확인한_칸",
  coalesce(string_agg(v.k, ', ') filter (where v.ok is not true), '없음') as "통과_못_한_칸"
from (select e.key as k, (e.value)::text = 'true' as ok from (
select
  (select count(*) = 3 and bool_and(p.provolatile = 'i' and not p.prosecdef and p.proconfig = array['search_path=""']
      and has_function_privilege('authenticated', p.oid, 'execute') and not has_function_privilege('anon', p.oid, 'execute'))
    from pg_proc as p where p.pronamespace = 'public'::regnamespace and p.proname in ('plains_reserved', 'plains_decor_code', 'plains_floor_code')) as "함수_성질과_권한",
  (select md5(string_agg(case when public.plains_reserved(c.x, c.y) then '1' else '0' end, '' order by c.y, c.x)) = '7bcc4621b8f360edcbd8fcb47c55d7ae' from (select x, y from generate_series(0, 63) as y, generate_series(0, 63) as x) as c) as "금지_칸_판",
  (select md5(string_agg(public.plains_decor_code(c.x, c.y), '' order by c.y, c.x)) = '14cb7d5f51bb0f2371fc474e09b7bc3c' from (select x, y from generate_series(0, 63) as y, generate_series(0, 63) as x) as c) as "장식_판",
  (select md5(string_agg(public.plains_floor_code(c.x, c.y), '' order by c.y, c.x)) = 'f946381c955ade39fd3ac036d1875230' from (select x, y from generate_series(0, 63) as y, generate_series(0, 63) as x) as c) as "바닥_판",
  (not public.plains_reserved(-1, 0) and public.plains_decor_code(64, 0) = '0' and public.plains_floor_code(0, 64) = 'g') as "맵_밖_기본값",
  (select not exists (select 1 from public.blocks as b where b.map = 'plains' and public.plains_decor_code(b.x, b.y) = '#')) as "닫힌_칸에_블록_없음",
  (select not exists (select 1 from public.blocks as b where b.map = 'plains' and b.x between 43 and 49 and b.y between 5 and 8)) as "주방_자리에_블록_없음",
  (select not exists (select 1 from public.town_decor_removed as r where r.map = 'plains' and r.x between 43 and 46 and r.y between 5 and 8)) as "주방_자리에_치운_장식_없음",
  (select not exists (select 1 from public.town_floor_removed as r where r.map = 'plains' and r.x between 43 and 47 and r.y between 5 and 8)) as "주방_자리에_치운_바닥_없음"
  ) a, jsonb_each(to_jsonb(a)) e) v;
