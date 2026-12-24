-- 기념품 더하기(2026-12-24): 새 언덕 맵 세 곳의 기념품 9가지, 언덕 맵 NPC 여덟 명이 좋아하는 기념품 셋씩, 그 여덟 명의 고마움 대사.
-- ⚠ 실행 순서: 20261225100000, 20261225110000, 20261225200000_hill_npcs.sql을 모두 실행한 다음에 이 파일. 앞의 것이 없으면 오류가 나고 아무것도 바뀌지 않는다.
-- 하는 일
--   1. content_souvenirs 9줄, content_gift_bundles 9줄. 놓이는 자리는 넣지 않는다(맵의 땅이 정해진 뒤 다른 파일로). 자리가 없는 동안에는 나오지 않는다.
--   2. content_gift_prefs 24줄.
--   3. 여덟 명의 thanks_liked 대사는 물건 이름을 못 박고 있어 다른 것을 줘도 같은 이름을 말한다. 물건 이름이 없는 글로 바꾼다. 처음 글 그대로일 때만 바꾸므로 관리 화면에서 고친 글은 그대로다.
-- 다시 실행해도 된다. 이미 있는 줄은 그대로 둔다. 전체가 한 트랜잭션이다. 되돌리기: 따로 둔 souvenir-rollback-2.sql.
--
-- 확인 쿼리(읽기만, 다섯 칸 모두 true. 파일을 실행하면 맨 아래에서도 같은 결과가 나온다):
--   select
--     (select count(*) = 9 from public.content_souvenirs s where s.id = any (array['vine_curl', 'ring_button', 'sap_gem', 'wax_seal', 'chain_links', 'rook_piece', 'jade_teapot', 'knot_tassel', 'peak_scroll'])) as "새_종류",
--     not exists (select 1 from public.content_souvenirs s where s.enabled group by s.map having count(*) filter (where s.rare) = 0 or count(*) filter (where not s.rare) = 0) as "맵마다_흔한것_드문것",
--     (select count(*) = 9 from public.content_gift_bundles g join public.content_souvenirs s on s.id = g.item where g.item_kind = 'souvenir' and s.id = any (array['vine_curl', 'ring_button', 'sap_gem', 'wax_seal', 'chain_links', 'rook_piece', 'jade_teapot', 'knot_tassel', 'peak_scroll'])) as "새_선물",
--     (select count(*) = 8 and min(n) >= 3 from (select f.npc_id, count(*) as n from public.content_gift_prefs f join public.content_gift_bundles g on g.id = f.bundle_id
--       where g.item_kind = 'souvenir' and f.npc_id = any (array['lightkeeper', 'teahouse', 'explorer', 'stargazer', 'excavator', 'windmiller', 'herbalist', 'ferryman']) group by f.npc_id) k) as "여덟_명_셋씩",
--     (select count(distinct l.speaker) = 8 and bool_and(l.text !~ '물고기|간식|포션|감자|당근|버섯') from public.content_lines l
--       where l.slot = 'thanks_liked' and l.speaker = any (array['lightkeeper', 'teahouse', 'explorer', 'stargazer', 'excavator', 'windmiller', 'herbalist', 'ferryman'])) as "대사에_물건_이름_없음";
begin;
set local lock_timeout = '5s';

insert into public.content_souvenirs (id, map, name, note, rare, sort) values
  ('vine_curl', 'worldtree', '덩굴손', '가늘게 말린 연두색 덩굴 끝이다.', false, 58),
  ('ring_button', 'worldtree', '나이테 단추', '구멍이 두 개 난 둥근 나무 단추다.', false, 59),
  ('sap_gem', 'worldtree', '수액 보석', '작은 잎이 든 금빛 나무 수액이다.', true, 60),
  ('wax_seal', 'oldcastle', '붉은 봉랍', '왕관 무늬가 찍힌 굳은 밀랍이다.', false, 61),
  ('chain_links', 'oldcastle', '쇠사슬 토막', '고리 세 개가 이어진 녹슨 사슬이다.', false, 62),
  ('rook_piece', 'oldcastle', '성탑 체스 말', '초록 돌을 깎아 만든 작은 성탑이다.', true, 63),
  ('jade_teapot', 'mistpeak', '옥빛 찻주전자', '손잡이가 달린 작은 도자기 주전자다.', false, 64),
  ('knot_tassel', 'mistpeak', '보라 매듭', '긴 술이 달린 보라색 끈 매듭이다.', false, 65),
  ('peak_scroll', 'mistpeak', '산수 두루마리', '안개 낀 산이 그려진 작은 그림이다.', true, 66)
on conflict (id) do nothing;

insert into public.content_gift_bundles (id, item_kind, item, count, sort) values
  ('sv_vine_curl', 'souvenir', 'vine_curl', 1, 158),
  ('sv_ring_button', 'souvenir', 'ring_button', 1, 159),
  ('sv_sap_gem', 'souvenir', 'sap_gem', 1, 160),
  ('sv_wax_seal', 'souvenir', 'wax_seal', 1, 161),
  ('sv_chain_links', 'souvenir', 'chain_links', 1, 162),
  ('sv_rook_piece', 'souvenir', 'rook_piece', 1, 163),
  ('sv_jade_teapot', 'souvenir', 'jade_teapot', 1, 164),
  ('sv_knot_tassel', 'souvenir', 'knot_tassel', 1, 165),
  ('sv_peak_scroll', 'souvenir', 'peak_scroll', 1, 166)
on conflict (id) do nothing;

insert into public.content_gift_prefs (npc_id, bundle_id) values
  ('lightkeeper', 'sv_beacon_lens'), ('lightkeeper', 'sv_train_spring'), ('lightkeeper', 'sv_wax_seal'),
  ('teahouse', 'sv_camellia_soap'), ('teahouse', 'sv_jade_teapot'), ('teahouse', 'sv_snail_shell'),
  ('explorer', 'sv_snow_compass'), ('explorer', 'sv_moss_vial'), ('explorer', 'sv_rope_knot'),
  ('stargazer', 'sv_peak_scroll'), ('stargazer', 'sv_pine_cone'), ('stargazer', 'sv_gull_feather'),
  ('excavator', 'sv_fig_seal'), ('excavator', 'sv_pigment_cake'), ('excavator', 'sv_ring_button'),
  ('windmiller', 'sv_toy_windmill'), ('windmiller', 'sv_sky_propeller'), ('windmiller', 'sv_oak_leaf'),
  ('herbalist', 'sv_mycelium_core'), ('herbalist', 'sv_sulfur_bead'), ('herbalist', 'sv_vine_curl'),
  ('ferryman', 'sv_reed_head'), ('ferryman', 'sv_toy_canoe'), ('ferryman', 'sv_fir_sprig')
on conflict (npc_id, bundle_id) do nothing;

update public.content_lines l set text = v.new
from (values
  ('lightkeeper', '물고기군요. 제가 좋아하는 것입니다.', '제가 좋아하는 것입니다. 고맙습니다.'),
  ('teahouse', '작은 동물 간식이네요. 제가 정말 좋아해요.', '손님, 제가 정말 좋아하는 거예요. 고마워요.'),
  ('explorer', '작은 체력 포션이네요. 제가 좋아하는 거예요.', '어, 제가 좋아하는 거예요! 잘 챙길게요.'),
  ('stargazer', '감자네요. 제가 참 좋아해요.', '제가 참 좋아하는 거예요. 고마워요.'),
  ('excavator', '작은 체력 포션이군요. 제가 좋아하는 것입니다.', '제가 좋아하는 것이군요. 잘 받겠습니다.'),
  ('windmiller', '당근이네요. 제가 참 좋아하거든요.', '와, 이거 제가 참 좋아하거든요. 고마워요.'),
  ('herbalist', '버섯이군요. 내가 좋아하는 걸 가져왔군요.', '눈썰미가 있군요. 내가 좋아하는 거지요.'),
  ('ferryman', '물고기군. 자네가 내 취향을 잘 아는군.', '자네가 내 취향을 잘 아는군. 고맙네.')
) v (speaker, old, new)
where l.speaker = v.speaker and l.slot = 'thanks_liked' and l.text = v.old;

commit;

select
  (select count(*) = 9 from public.content_souvenirs s where s.id = any (array['vine_curl', 'ring_button', 'sap_gem', 'wax_seal', 'chain_links', 'rook_piece', 'jade_teapot', 'knot_tassel', 'peak_scroll'])) as "새_종류",
  not exists (select 1 from public.content_souvenirs s where s.enabled group by s.map having count(*) filter (where s.rare) = 0 or count(*) filter (where not s.rare) = 0) as "맵마다_흔한것_드문것",
  (select count(*) = 9 from public.content_gift_bundles g join public.content_souvenirs s on s.id = g.item where g.item_kind = 'souvenir' and s.id = any (array['vine_curl', 'ring_button', 'sap_gem', 'wax_seal', 'chain_links', 'rook_piece', 'jade_teapot', 'knot_tassel', 'peak_scroll'])) as "새_선물",
  (select count(*) = 8 and min(n) >= 3 from (select f.npc_id, count(*) as n from public.content_gift_prefs f join public.content_gift_bundles g on g.id = f.bundle_id
    where g.item_kind = 'souvenir' and f.npc_id = any (array['lightkeeper', 'teahouse', 'explorer', 'stargazer', 'excavator', 'windmiller', 'herbalist', 'ferryman']) group by f.npc_id) k) as "여덟_명_셋씩",
  (select count(distinct l.speaker) = 8 and bool_and(l.text !~ '물고기|간식|포션|감자|당근|버섯') from public.content_lines l
    where l.slot = 'thanks_liked' and l.speaker = any (array['lightkeeper', 'teahouse', 'explorer', 'stargazer', 'excavator', 'windmiller', 'herbalist', 'ferryman'])) as "대사에_물건_이름_없음";
