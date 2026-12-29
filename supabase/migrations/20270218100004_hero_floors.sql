-- 네 기술 원정의 층별 힘. 별 하늘과 뼈 사막은 세 기술 때의 지역 기준에 맞춘다.
-- 이미 시작한 전투의 적과 플레이어의 편성, 물건, 승리 기록은 바꾸지 않는다.
update public.content_hero_floors f
set might = v.might, power = v.power, elite_power = v.elite_power
from (values
  ('forest', 1, 115, 76, 90),
  ('forest', 2, 115, 83, 90),
  ('forest', 3, 115, 90, 90),
  ('forest', 4, 115, 95, 90),
  ('forest', 5, 115, 102, 97),
  ('forest', 6, 115, 107, 103),
  ('forest', 7, 115, 111, 107),
  ('forest', 8, 115, 83, 107),
  ('star', 1, 350, 267, 315),
  ('star', 2, 350, 289, 315),
  ('star', 3, 350, 315, 315),
  ('star', 4, 350, 335, 315),
  ('star', 5, 350, 357, 335),
  ('star', 6, 350, 376, 357),
  ('star', 7, 350, 392, 372),
  ('star', 8, 350, 321, 372),
  ('bone', 1, 360, 249, 295),
  ('bone', 2, 360, 270, 295),
  ('bone', 3, 360, 295, 295),
  ('bone', 4, 360, 312, 295),
  ('bone', 5, 360, 333, 312),
  ('bone', 6, 360, 350, 333),
  ('bone', 7, 360, 367, 348),
  ('bone', 8, 360, 301, 348)
) as v(region, floor, might, power, elite_power)
where f.region = v.region and f.floor = v.floor
  and (f.might, f.power, f.elite_power) is distinct from (v.might, v.power, v.elite_power);
