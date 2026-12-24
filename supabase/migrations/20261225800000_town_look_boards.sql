-- 시작마을 꾸밈을 다시 배치한 것에 맞춰 시작마을 판 세 개를 다시 쓴다(2026-12-25, 마을 꾸밈 B안).
--   1. plains_reserved(블록 금지 칸): 1507 → 1415칸(새로 금지 319칸, 새로 자유 411칸). 장식, 문 앞 통로, 포탈과 도착 칸, 자리에 다가가는 칸, 문·포탈·게시판·우체통을 덮는 칸, 연못 54칸.
--   2. plains_decor_code(장식 칸 판): 지울 수 있는 장식 조각 310개의 칸 340개(지우면 풀리는 칸 327, 계속 막는 칸 13), '#' 514칸(건물·포탈·연못 등).
--   3. plains_floor_code(깔린 바닥 판): 길을 새로 깔았다. 새 글자 'w'는 연못 물이다(지울 수 없고, 금지 칸이며 장식 판은 '#').
--   화면 쪽 판(src/game/townPlan.ts RESERVED_ROWS, DECOR_ROWS, FLOOR_ROWS)과 같다.
-- 표 줄(blocks, town_decor_removed, town_floor_removed)은 건드리지 않는다. 플레이어가 놓은 블록과 치운 기록은 그대로 남는다.
--   2026-12-24 운영 읽기: 블록 76, 치운 장식 14, 치운 바닥 78. 그 칸에는 새 장식을 놓지 않았고 연못도 겹치지 않는다.
-- 함수 세 개의 이름, 인자, 성질(language sql, immutable, security invoker, search_path '')과 권한(authenticated 실행, anon·public 없음)은 그대로다.
--   정책, Realtime, 다른 함수(plains_cell_open, plains_decor_freed 등)는 건드리지 않는다.
--
-- 배포 순서: 이 파일을 실행한 다음 화면을 배포한다. 그 사이에 예전 화면을 쓰는 사람은 화면에 보이는 장식과 서버 판이 달라
--   블록 놓기, 장식 치우기, 바닥 치우기가 일부 칸에서 거절되거나 화면에 없는 장식 자리에 놓이지 않을 수 있다. 새로고침하면 맞는다.
-- 되돌리기: 화면을 되돌린 뒤 rollback/20261225800000_town_look_boards_rollback.sql을 실행한다.
-- 다시 실행해도 된다.
--
-- 확인: 맨 아래 select가 결과 한 줄을 보여 준다. 9칸 모두 true여야 한다(읽기만 하므로 따로 다시 실행해도 된다).
--   fn_attrs 세 함수 성질과 실행 권한, reserved_board_match·decor_board_match·floor_board_match 64×64 모든 칸이 화면 판과 같음,
--   pond_closed 연못 54칸이 금지·'#'·바닥 타일도 못 놓음, outside_default 맵 밖 기본값,
--   no_block_on_closed '#' 칸에 블록 없음, no_block_under_decor 치우지 않은 장식 칸에 블록 없음,
--   no_new_decor_on_removed 치운 장식 기록 자리에 새 장식이 놓이지 않음(false면 실행 앞뒤에 기록이 늘어난 것: 그 줄을 먼저 본다).

begin;

create or replace function public.plains_reserved(px integer, py integer) returns boolean
language sql immutable set search_path = ''
as $$
  -- 시작마을 금지 칸 판(2026-12-25, 마을 꾸밈 다시 배치): y 0~63 줄마다 x 0~63(64글자), '1'이 금지 칸
  select px between 0 and 63 and py between 0 and 63 and substr((array[
      '0000111111110000000000011100000000000000000000001111100000000100',
      '0000111111110000000000011100000000010000000000011111100000000001',
      '0000111111110000011111111111110001000000000000011111100000000010',
      '0100111101000000011111111111110000001000000000011111000011110000',
      '0000000000000000011111111011110010100000000000011111000001110000',
      '0000000000000000011111111011110000000111100000011111000111111110',
      '0100000000000000011111111011111000001111100111101110000011111000',
      '0000000000000000011111111111110000001111100000000000000001110000',
      '0000000000000000001111100011100000111111100111100000000001110000',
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
$$;
revoke execute on function public.plains_reserved(integer, integer) from public, anon;
grant execute on function public.plains_reserved(integer, integer) to authenticated;

create or replace function public.plains_decor_code(px integer, py integer) returns text
language sql immutable set search_path = ''
as $$
  -- 시작마을 장식 칸 판(2026-12-25): '0' 장식 아님, 'a'~'f' 지우면 풀림, 'A'~'F' 지워도 막음, '#' 아무것도 못 함
  select case when px between 0 and 63 and py between 0 and 63 then substr((array[
      '0000####000000000000000000000000000000000000000000#0000000000a00',
      '0000####000000000000000000000000000a000000000000000000000000000a',
      '0000####000000000########0####000a0000000000000000000000000000a0',
      '0a00####000000000########0####000000a0000000000000000000a###0000',
      '00000000000000000########0####00a0a0000000000000000000000###0000',
      '00000000000000000########0####0000000####00000000000000ab000abc0',
      '0a000000000000000########0000aa00000a####00abab00000000000000000',
      '00000000000000000########00000000000a####00000000000000000000000',
      '000000000000000000a000A00000000000aba####00abab00000000000000000',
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
$$;
revoke execute on function public.plains_decor_code(integer, integer) from public, anon;
grant execute on function public.plains_decor_code(integer, integer) to authenticated;

create or replace function public.plains_floor_code(px integer, py integer) returns text
language sql immutable set search_path = ''
as $$
  -- 시작마을 깔린 바닥 판(2026-12-25): g 잔디, T 보도블록, S 판석, P 광장 돌, d 흙길, f 꽃밭, m 매트, w 연못 물
  select case when px between 0 and 63 and py between 0 and 63 then substr((array[
      'ggggggggTTTTTTTTTTTTTTTTTTTgggggggggggggggggggggSSSggggggggggggg',
      'ggggggggTTTTTTTTTTTTTTTTTTTgggggggggggggggggggggSSSggggggggggggg',
      'ggggggggggggTTTggggggggggTggggggggggggggggggggggSSSggggggggggggg',
      'ggggggggggggTTTggggggggggTggggggggggggggggggggggSSSggggggggggggg',
      'ggggggggggggTTTggggggggggTggggggggggggggggggggggSSSggggggggggggg',
      'ggggggggggggTTTggggggggggTgggggggggggggggggddddgSSSgggggggdggggg',
      'ggggggggggggTTTggggggggggTTTTggggggggggggggddddgSSSgggggggdggggg',
      'ggggggggggggTTTggggggggggTTTTggggggggggggggddddgSSSgggggggdggggg',
      'ggggggggggggTTTggffTTTffTTTTTTTTgggggggggggddddgSSSgggggggdggggg',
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
$$;
revoke execute on function public.plains_floor_code(integer, integer) from public, anon;
grant execute on function public.plains_floor_code(integer, integer) to authenticated;

commit;

select
  (select count(*) = 3 and bool_and(p.provolatile = 'i' and not p.prosecdef and p.proconfig = array['search_path=""']
      and has_function_privilege('authenticated', p.oid, 'execute') and not has_function_privilege('anon', p.oid, 'execute'))
    from pg_proc as p where p.pronamespace = 'public'::regnamespace and p.proname in ('plains_reserved', 'plains_decor_code', 'plains_floor_code')) as fn_attrs,
  (select md5(string_agg(case when public.plains_reserved(c.x, c.y) then '1' else '0' end, '' order by c.y, c.x)) = 'aaa8fa831ce41a4a252ad61728785f6b' from (select x, y from generate_series(0, 63) as y, generate_series(0, 63) as x) as c) as reserved_board_match,
  (select md5(string_agg(public.plains_decor_code(c.x, c.y), '' order by c.y, c.x)) = '11a5b1a81b28462c70148ba7c78f0d79' from (select x, y from generate_series(0, 63) as y, generate_series(0, 63) as x) as c) as decor_board_match,
  (select md5(string_agg(public.plains_floor_code(c.x, c.y), '' order by c.y, c.x)) = 'be32e6c8240881ed8354588b98075892' from (select x, y from generate_series(0, 63) as y, generate_series(0, 63) as x) as c) as floor_board_match,
  (select count(*) = 54 and bool_and(public.plains_reserved(c.x, c.y) and public.plains_decor_code(c.x, c.y) = '#' and not public.plains_cell_open(c.x, c.y))
    from (select x, y from generate_series(0, 63) as y, generate_series(0, 63) as x) as c where public.plains_floor_code(c.x, c.y) = 'w') as pond_closed,
  (not public.plains_reserved(-1, 0) and public.plains_decor_code(64, 0) = '0' and public.plains_floor_code(0, 64) = 'g') as outside_default,
  (select not exists (select 1 from public.blocks as b where b.map = 'plains' and public.plains_decor_code(b.x, b.y) = '#')) as no_block_on_closed,
  (select not exists (select 1 from public.blocks as b where b.map = 'plains' and public.plains_decor_code(b.x, b.y) not in ('0', '#') and not public.plains_cell_open(b.x, b.y))) as no_block_under_decor,
  (select not exists (select 1 from public.town_decor_removed as r where r.map = 'plains' and public.plains_decor_code(r.x, r.y) in ('a', 'A'))) as no_new_decor_on_removed;
