-- 시작마을 농장 거리(2026-12-29): 큰 축사, 과수원으로 나가는 나무 문, 갈림목 이정표, 두 곳으로 갈라지는 흙길.
-- 시작마을 판 셋(plains_reserved, plains_decor_code, plains_floor_code)을 새 화면(src/game/townPlan.ts)과 맞추고, 걷어 낸 담과 화단 칸의 블록 금지를 푼다.
-- 플레이어의 블록과 기록은 바꾸지 않는다.
-- 
-- 배포 순서: 이 파일 → 새 화면 배포. 다시 실행해도 된다. 전체가 한 트랜잭션이라 중간에 멈추면 아무것도 바뀌지 않는다.
-- 되돌리기: rollback/20270310100002_yard_town_rollback.sql
-- 
-- 맨 아래 확인 줄이 모두 true여야 한다.
--   town_boards_match 판 셋의 4096칸이 새 화면과 같음, town_new_cells_empty 새로 막는 칸에 블록도 장식을 치운 기록도 없음,
--   town_lane_untouched 새 흙길 칸에 바닥을 지운 기록이 없음, town_old_walls_open 걷어 낸 담 칸이 열림, town_functions_same_shape 함수 셋의 성질과 권한이 그대로임.

begin;
set local lock_timeout = '5s';

-- 지금 판이 이 파일을 만들 때 본 판도, 이 파일이 넣는 판도 아니면 멈춘다(다른 작업이 먼저 바꾼 것을 덮지 않는다).
lock table public.blocks in share row exclusive mode;
do $$
begin
  if (select md5(string_agg(case when public.plains_reserved(gx, gy) then '1' else '0' end, '' order by gy, gx)) from generate_series(0, 63) as gy cross join generate_series(0, 63) as gx) not in ('1012d517ef37bda66164b82107b79896', 'cc59be8dbcafb608777bf211f90ef2f1')
    or (select md5(string_agg(public.plains_decor_code(gx, gy), '' order by gy, gx)) from generate_series(0, 63) as gy cross join generate_series(0, 63) as gx) not in ('4174021d2a5a28cd9874fed049732fe7', '80e01987c19c2ab0f8c54feed70509ab')
    or (select md5(string_agg(public.plains_floor_code(gx, gy), '' order by gy, gx)) from generate_series(0, 63) as gy cross join generate_series(0, 63) as gx) not in ('b6f1a73157f43427009033d7618df8b3', 'cb3182aef6af15ae6eb9512c204ca3f9') then
    raise exception '시작마을 판이 예상과 다릅니다. 실행하지 않습니다.';
  end if;
  -- 새로 막는 칸에 블록이 있으면 멈춘다(플레이어의 블록을 건드리지 않는다). 여러 칸짜리 가구의 바깥 칸도 본다.
  if exists (select 1 from public.blocks b cross join lateral public.town_footprint(b.x, b.y, b.block) f
    where b.map = 'plains' and b.x between 48 and 63 and (f.gx, f.gy) in ((56, 16), (57, 16), (58, 16), (59, 16), (60, 16), (61, 16), (62, 16), (56, 17), (57, 17), (58, 17), (59, 17), (60, 17), (61, 17), (62, 17), (54, 18), (56, 18), (57, 18), (58, 18), (59, 18), (60, 18), (61, 18), (62, 18), (55, 19), (56, 19), (57, 19), (58, 19), (59, 19), (60, 19), (61, 19), (62, 19), (54, 20), (56, 20), (57, 20), (58, 20), (59, 20), (60, 20), (61, 20), (62, 20), (58, 21), (59, 21), (60, 21), (62, 21), (58, 22), (59, 22), (60, 22), (63, 22), (58, 23), (59, 23), (60, 23), (58, 28), (63, 30), (61, 31), (62, 31), (63, 31), (61, 32), (62, 32), (63, 32), (61, 33), (62, 33), (63, 33), (61, 34), (62, 34), (63, 34), (63, 37))) then
    raise exception '새로 막는 칸에 블록이 있습니다. 실행하지 않습니다.';
  end if;
end $$;

create or replace function public.plains_reserved(px integer, py integer)
 returns boolean
 language sql
 immutable
 set search_path to ''
as $function$
  -- 시작마을 판: '1'이 금지 칸
  select px between 0 and 63 and py between 0 and 63 and substr((array[
      '0000111111110000000000011100000000000000000000011111100000000100',
      '0000111111110000000000011100000000010000000000011111100000000001',
      '0000111111110000001000010111110001000000000000011111100000000010',
      '0100111101000000000000000111110000001000000000011111000011110000',
      '0000000000000000010011001011110010100000000000011111000001110000',
      '0000000000000001011011011011110000000111100111111111000111111110',
      '0100000000000000001011010011111000001111100111111110000011111000',
      '0000000000000000011011001111110000001111100111111100000001110000',
      '0000000000000000001111100011100000111111100111111100000001110000',
      '0100000000000000001111100011100000000111100000000000111000000000',
      '0000000000000000000011100000000000001111100000000000111100000000',
      '1111111111100000000011100011111111000011100000010000111000000000',
      '1111111111100000000011100011111111000011100000110001111100000000',
      '1111111111100000000011100011111111000011100000010001111000000000',
      '1111111111101000000000000011111111000011100000010001111000000000',
      '1111111111111100111100000011100111000000000000110001001000000000',
      '1111111111111111111100000011111111000000000000110001000011111110',
      '1111111111111111111101000000000000100000001111111001100011111110',
      '1111111111111111111100000000000001000000001111111001001011111110',
      '1111111111100000111110000000011111000000001111111000000111111110',
      '1111111111110000011100000000000000000000000000100000101011111110',
      '1111111111100011111111100011111110000000000111000000111011111010',
      '1100110000000011100000000011110110000000001111110001110001111001',
      '0010010000000011100000000011111000000000001111110000111111111000',
      '0001111100000011100000000111111110100011111111110000111111000000',
      '0111111100000011100000111001100110001011111111110000111111111111',
      '0111111111100011100000111000110000000011111111110000011101111111',
      '0111111111100000100000111000110000000011111111110000111111111111',
      '0111111111100000000000000000000000001011111111110000011100101111',
      '0000000000000000000000000000000001000011111111110000011100001111',
      '0100111100000000100000010000000001100011111111110000000000000001',
      '1110111100000000000000000011111111000011111111110000000000000111',
      '1100111100000000000000000011111101000001101111110000001001001111',
      '1101111100000000100000000011111100100000000011100000000000000111',
      '1000111000100000000000000011111100000000000011100000000000000111',
      '0111111100100000000000010011111100010000000000000000000001000001',
      '0000111000100000000111111111111100000111101000000000000001000000',
      '0111111100100000001111111101110000000111111111100000001111000001',
      '1000010000100000000111111111111000000111111111100000000011110000',
      '1111010000000000000000010001110000000111111111100001000010000001',
      '1111000000000000000000000001110000000000001000000000000010000000',
      '1111111111000000000000010000001000000001000000000000000000000000',
      '0001111011000000011011100000001000000001000000000000000000000000',
      '0000000001110110011010100000000000000000000000000000000000000001',
      '0001011101110110010000100000100100100100100100100000001001001000',
      '0001011111100010011110100000000000000000000000000000000000000000',
      '0001111111111110011111100000000000000000000000000000000000000000',
      '0000111110111110011111100000000000000000000000000000000001111111',
      '0000011100111110001110000010000000000000000000000000000001111111',
      '0000011100011100011111000000000000000000000000000000000001111111',
      '0000000000111110001110000000000000000000000000000000000000001111',
      '0000000000011100001110000000000000000000000000000000000000000111',
      '0000000000011100000000000000000000000000000000000000000000000001',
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

create or replace function public.plains_decor_code(px integer, py integer)
 returns text
 language sql
 immutable
 set search_path to ''
as $function$
  -- 시작마을 판: '0' 장식 아님, 'a'~'f' 지우면 풀림, 'A'~'F' 지워도 막음, '#' 아무것도 못 함
  select case when px between 0 and 63 and py between 0 and 63 then substr((array[
      '0000####000000000000000000000000000000000000000#00#0#00000000a00',
      '0000####000000000000000000000000000a000000000000000000000000000a',
      '0000####0000000000a0000a00aaba000a0000000000000000000000000000a0',
      '0a00####000000000000000000adea000000a0000000000000000000a###0000',
      '00000000000000000a00ab00a0aaaa00a0a0000000000000000000000###0000',
      '000000000000000a0aa0de0aa0aaaa0000000####00####00000000ab000abc0',
      '0a000000000000000000aa0000000aa00000a####00####00000000000000000',
      '00000000000000000aa0aa00a00000000000a####00####00000000000000000',
      '000000000000000000a000A00000000000aba####00####00000000000000000',
      '0a00000000000000000000000000000000000000000000000000###000000000',
      '0000000000000000000000000000000000000000000000000000###a00000000',
      '###########000000000000000aaaaaAaa0000000000000a0000000000000000',
      '###########000000000000000a###000A000000000000ad0000000000000000',
      '###########000000000000000a###00000000000000000a000a000000000000',
      '###########000000000000000a###000A0000000000000d000dA00000000000',
      '###########00000a###000000aaa00Aaa000000000000aa000a00a000000000',
      '###########000000###000000aaaaaaaa0000000000000d000d0000#######0',
      '###########00000A###0a000000000000a0000000###000000aa000#######0',
      '###########a000000000000000000000a00000000###000000d00a0#######0',
      '###########0000000000000000000aaa000000000###0000000000a#######0',
      '###########a0000000000000000000000000000000000000000a0a0#######0',
      '###########00000000Aaa0000####00a0000000000000000000aaa0aa0000a0',
      'aa00aa000000000#0000000000####00a000000000000000000#aa000a00000a',
      '00a00a00000000000000000000####00000000000000#0000000a###aa000000',
      '00000000000000000000000000####00a0a000######0#000000a###aa000000',
      '0####000000000000000000000000000a000a0######00000000a###aA00000#',
      '0#####00000000000000000000000000000000######00000000000000000000',
      '0####00000000000a00000000000aa00000000######0000000000000000000#',
      '0####0000000000000000000000000000000a0######00000000000000#00000',
      '000000000000000000000000000000000a0000#######000000000000000000#',
      '0a00####00000000a000000#000000000aa000######0#00000000000000000a',
      '#aa0####000000000000000000aaaaaaaa0000######0000000000000000000#',
      '##00####000000000000000000a###aa0a00000ab0a00000000000a00a00a00#',
      '##00####00000000a000000000a###Aa00a0000000000000000000000000000#',
      '#000000000a000000000000000a###aa0000000000000000000000000000000#',
      '0ab0000000a000000000000000aaAaaa000a000000000000000000000a00000a',
      '0000000000a00000000###0000aaaaaa00000####00000000000000000000000',
      '0abaBAAa00a0000000a###000000000000000####aa00000000000a0ab00000a',
      '#0000#0000#00000000###000000000000000####000000000000000de0a0000',
      '0000000000000000000000000000000000000####a000000000a00000000000a',
      '00000000000000000000000000000000000000000000000000000000a0000000',
      '#00Aaaaaaa0000000000000#000000a00000000a000000000000000000000000',
      '000aabc0aa0000000aa0aaa00000000000000000000000000000000000000000',
      '000000000aaa0aa00aa0a0a0000000000000000000000000000000000000000a',
      '000a0###0aaa0aa00a0000a00000a00a00a00a00a00a00a0000000a00a00a000',
      '000a0###aaa000a00a###0a00000000000000000000000000000000000000000',
      '000aa000aaa###a00a###aa00000000000000000000000000000000000000000',
      '0000000000a###a00a###aa0000000000000000000000000000000000000000#',
      '0000000000a###a00000000000#0000000000000000000000000000000000000',
      '000000000000000000000000000000000000000000000000000000000000000#',
      '0000000000000000000000000000000000000000000000000000000000000000',
      '0000000000000000000000000000000000000000000000000000000000000000',
      '000000000000000000000000000000000000000000000000000000000000000#',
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
      '00000000#0#0#000000000000000000000000000000000000a0000a00a000000'
  ])[py + 1], px + 1, 1) else '0' end;
$function$;

create or replace function public.plains_floor_code(px integer, py integer)
 returns text
 language sql
 immutable
 set search_path to ''
as $function$
  -- 시작마을 판: 'g' 잔디, 'T' 보도블록, 'S' 판석, 'P' 광장 돌, 'd' 흙길, 'f' 꽃밭, 'w' 연못, 'm' 다리 앞
  select case when px between 0 and 63 and py between 0 and 63 then substr((array[
      'ggggggggggggggggggggggggggggggggggggggggggggggggSSSggggggggggggg',
      'ggggggggTTTTTTTgggggggggggggggggggggggggggggggggSSSggggggggggggg',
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
      'ggggggggggggTTTggggggPPPPPPPPPPPPPPSSSSSSSSSSSSSSSSgggggggdddggg',
      'ggggggggggggTTTggggggPPPPPPPPPPPPPPgggggggggSSSSSSSgggggggdddggg',
      'ggggggggggggTTTTgggggPPPPPPPPPPPPPPgggggggggSSSSSSSggggggggddggg',
      'ggggggggggggTTTggggggPPPPPPPPPPPPPPgggggggggSSSSSSSggggggggddggg',
      'ggggggggggggTTTggggggPPPPPPPPPPPPPPgggggggggSSSSSSSggggggggddggg',
      'gggggTTTTTTTTTTggggggPPPPPPPPPPPPPPgggggggggmSSSSSSSSSSSSSSSSSSS',
      'gggggTTTTTTTTTTggggggPPPPPPPPPPPPPPgggggggggSSSSSSSSSSSSSSSSSSSS',
      'gggggTTTTTTTTTTggggggPPPPPPPPPPPPPPgggggggggSSSSSSSSSSSSSSSSSSSS',
      'ggggggggTTgggggggggggPPPPPPPPPPPPPPgggggggggSSSSSSSggggggddggggg',
      'ggggggggTTgggggggggggPPPPPPPPPPPPPPgggggggggSSSSSSSgdddddddddddg',
      'ggggggggTTggggggggggggggTTggggggggggggggggggSSSSSSSgdddddddddddg',
      'gdddggggTTggggggggggggggTTgggggggfffggggggggggggSSSgddgggggggddd',
      'gdddggggTTggggggggggggggTTgggggggfffggggggggggggSSSgddgfffffgddd',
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
      'ggggSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS',
      'ggggSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS',
      'ggggSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSS',
      'gggggdggggTTggggddgggggTTTgggggggddggggggTTgggggggggggdddggggggg',
      'gggggdggggTTggggddgggggTTTgggggggddggggggTTggggggggdddddddddgggg',
      'gggggdggggTTggggddgggggTTTggfffffddfffffgTTgggggggdddddddddddggg',
      'ggggggggggTTgddddddddggTTTggfffffddfffffgTTggggggdddwwwwwwwdddgg',
      'ggggggggggTTgddddddddggTTTggfffffddfffffgTTgggggdddwwwwwwwwwdddg',
      'ggggggggggTTgddddddddggTTTggffffddddffffgTTgggggddwwwwwwwwwwwddg',
      'ggggggggggTTgddddddddggTTTdddddddddddddddTTdddddddwwwwwwwwwwwddg',
      'ggggggggggTTgddddddddggTTTdddddddddddddddTTddddddddwwwwwwwwwdddg',
      'ggggggggggTTgddddddddggTTTggffffddddffffgggggggggdddwwwwwwwdddgg',
      'gTTTTTTTTTTTgggggggggggTTTggfffffddfffffggggggggggdddddddddddggg',
      'gTTTTTTTTTTTgggggggggggTTTggfffffddfffffgggggggggggdddddddddgggg',
      'ggggggggggTTgggggggggggTTTggggggggggggggggggggggggggggdddggggggg'
  ])[py + 1], px + 1, 1) else 'g' end;
$function$;

-- 걷어 낸 담과 화단 21칸
update public.map_closed_rows r
set cells = (select string_agg(case when c.x is not null then '0' else substr(r.cells, i + 1, 1) end, '' order by i)
  from generate_series(0, 63) i left join (values (53, 18), (54, 18), (55, 18), (56, 18), (57, 18), (58, 18), (59, 18), (60, 18), (61, 18), (62, 18), (63, 18), (63, 15), (63, 16), (63, 17), (56, 20), (57, 20), (58, 20), (58, 21), (58, 22), (58, 23), (58, 24)) c(x, y) on c.x = i and c.y = r.y)
where r.map = 'plains' and r.y in (15, 16, 17, 18, 20, 21, 22, 23, 24);

commit;

select
  (select md5(string_agg(case when public.plains_reserved(gx, gy) then '1' else '0' end, '' order by gy, gx)) from generate_series(0, 63) as gy cross join generate_series(0, 63) as gx) = 'cc59be8dbcafb608777bf211f90ef2f1'
    and (select md5(string_agg(public.plains_decor_code(gx, gy), '' order by gy, gx)) from generate_series(0, 63) as gy cross join generate_series(0, 63) as gx) = '80e01987c19c2ab0f8c54feed70509ab'
    and (select md5(string_agg(public.plains_floor_code(gx, gy), '' order by gy, gx)) from generate_series(0, 63) as gy cross join generate_series(0, 63) as gx) = 'cb3182aef6af15ae6eb9512c204ca3f9' as town_boards_match,
  not exists (select 1 from public.blocks b where b.map = 'plains' and (b.x, b.y) in ((56, 16), (57, 16), (58, 16), (59, 16), (60, 16), (61, 16), (62, 16), (56, 17), (57, 17), (58, 17), (59, 17), (60, 17), (61, 17), (62, 17), (54, 18), (56, 18), (57, 18), (58, 18), (59, 18), (60, 18), (61, 18), (62, 18), (55, 19), (56, 19), (57, 19), (58, 19), (59, 19), (60, 19), (61, 19), (62, 19), (54, 20), (56, 20), (57, 20), (58, 20), (59, 20), (60, 20), (61, 20), (62, 20), (58, 21), (59, 21), (60, 21), (62, 21), (58, 22), (59, 22), (60, 22), (63, 22), (58, 23), (59, 23), (60, 23), (58, 28), (63, 30), (61, 31), (62, 31), (63, 31), (61, 32), (62, 32), (63, 32), (61, 33), (62, 33), (63, 33), (61, 34), (62, 34), (63, 34), (63, 37)))
    and not exists (select 1 from public.town_decor_removed d where d.map = 'plains' and (d.x, d.y) in ((60, 15), (62, 15), (56, 16), (57, 16), (58, 16), (59, 16), (60, 16), (61, 16), (62, 16), (56, 17), (57, 17), (58, 17), (59, 17), (60, 17), (61, 17), (62, 17), (54, 18), (56, 18), (57, 18), (58, 18), (59, 18), (60, 18), (61, 18), (62, 18), (55, 19), (56, 19), (57, 19), (58, 19), (59, 19), (60, 19), (61, 19), (62, 19), (54, 20), (56, 20), (57, 20), (58, 20), (59, 20), (60, 20), (61, 20), (62, 20), (62, 21), (63, 22), (58, 28), (63, 30), (63, 31), (63, 32), (63, 33), (63, 34), (63, 37))) as town_new_cells_empty,
  not exists (select 1 from public.town_floor_removed f where f.map = 'plains' and (f.x, f.y) in ((58, 21), (59, 21), (60, 21), (58, 22), (59, 22), (60, 22), (59, 23), (60, 23), (59, 24), (60, 24), (59, 25), (60, 25), (63, 32), (63, 33))) as town_lane_untouched,
  not exists (select 1 from public.map_closed_rows r join (values (53, 18), (54, 18), (55, 18), (56, 18), (57, 18), (58, 18), (59, 18), (60, 18), (61, 18), (62, 18), (63, 18), (63, 15), (63, 16), (63, 17), (56, 20), (57, 20), (58, 20), (58, 21), (58, 22), (58, 23), (58, 24)) c(x, y) on r.y = c.y where r.map = 'plains' and substr(r.cells, c.x + 1, 1) <> '0') as town_old_walls_open,
  (select count(*) = 3 and bool_and(p.provolatile = 'i' and not p.prosecdef and p.proconfig = array['search_path=""'] and has_function_privilege('authenticated', p.oid, 'EXECUTE') and not has_function_privilege('anon', p.oid, 'EXECUTE'))
    from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('plains_reserved', 'plains_decor_code', 'plains_floor_code')) as town_functions_same_shape;
