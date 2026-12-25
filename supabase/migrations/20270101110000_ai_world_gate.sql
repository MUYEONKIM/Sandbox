-- AI 대화 세계 설명의 장소 줄에 역 앞 광장 줄을 더한다(20270101100000 뒤에 실행). 그 줄만 더한다. 여러 번 실행해도 같다.
begin;
update public.content_ai_texts t set text = replace(t.text, $q$- 문화 거리: 계단 광장의 도서관과 미술관, 극장 앞 길의 작은 극장$q$, $q$- 문화 거리: 계단 광장의 도서관과 미술관, 극장 앞 길의 작은 극장$q$ || chr(10) || $q$- 역 앞 광장: 시계탑과 분수대, 버스 승차장, 역 대합실, 버스 종점 대합실$q$)
 where t.key = 'world' and position($q$- 문화 거리: 계단 광장의 도서관과 미술관, 극장 앞 길의 작은 극장$q$ in t.text) > 0 and position($q$- 역 앞 광장: 시계탑과 분수대, 버스 승차장, 역 대합실, 버스 종점 대합실$q$ in t.text) = 0;

-- 확인: 결과 한 줄이 통과여야 한다.
select case when bool_and(v.ok) then '통과' else '확인 필요' end as "결과", count(*) as "확인한_칸",
  coalesce(string_agg(v.k, ', ') filter (where v.ok is not true), '없음') as "통과_못_한_칸"
from (select e.key as k, (e.value)::text = 'true' as ok from (
select
  (select count(*) = 1 from public.content_ai_texts where key = 'world' and enabled) as "세계_글_한_줄",
  position($q$- 강변: 둑 위 산책로와 강변 카페, 선착장의 매표소와 유람선, 큰 돌다리와 다리 밑 낚시 자리$q$ || chr(10) || $q$- 주택가: 꼭대기 쉼터, 골목과 놀이터, 동네 가게, 버스 정류장$q$ || chr(10) || $q$- 중앙공원: 호수와 보트 대여소, 정자와 분수, 매점$q$ || chr(10) || $q$- 타워 언덕: 산 아래와 산 위의 승강장, 케이블카, 전망 타워의 로비 기념품 가게와 전망층$q$ || chr(10) || $q$- 골목길과 빌라촌: 계단 골목의 작은 책방과 빨래방, 쉼터, 빌라촌의 정자와 텃밭, 빌라 로비$q$ || chr(10) || $q$- 시장 골목: 채소 좌판과 생선 좌판, 국숫집, 식재료 가게, 시장 안뜰의 그릇 공방$q$ || chr(10) || $q$- 놀이동산: 입구의 매표소, 회전목마 마당과 간식 가게, 관람차 언덕$q$ || chr(10) || $q$- 문화 거리: 계단 광장의 도서관과 미술관, 극장 앞 길의 작은 극장$q$ in (select text from public.content_ai_texts where key = 'world')) > 0 as "새_장소_줄_일곱",
  (length((select text from public.content_ai_texts where key = 'world')) - length(replace((select text from public.content_ai_texts where key = 'world'), $q$- 주택가: 꼭대기 쉼터, 골목과 놀이터, 동네 가게, 버스 정류장$q$, ''))) = length($q$- 주택가: 꼭대기 쉼터, 골목과 놀이터, 동네 가게, 버스 정류장$q$) as "한_번만_들어감",
  position($q$- 문화 거리: 계단 광장의 도서관과 미술관, 극장 앞 길의 작은 극장$q$ || chr(10) || $q$- 역 앞 광장: 시계탑과 분수대, 버스 승차장, 역 대합실, 버스 종점 대합실$q$ in (select text from public.content_ai_texts where key = 'world')) > 0 and (length((select text from public.content_ai_texts where key = 'world')) - length(replace((select text from public.content_ai_texts where key = 'world'), $q$- 역 앞 광장: 시계탑과 분수대, 버스 승차장, 역 대합실, 버스 종점 대합실$q$, ''))) = length($q$- 역 앞 광장: 시계탑과 분수대, 버스 승차장, 역 대합실, 버스 종점 대합실$q$) as "역_앞_광장_줄_있음",
  md5(replace(replace((select text from public.content_ai_texts where key = 'world'), chr(10) || $q$- 역 앞 광장: 시계탑과 분수대, 버스 승차장, 역 대합실, 버스 종점 대합실$q$, ''), chr(10) || $q$- 주택가: 꼭대기 쉼터, 골목과 놀이터, 동네 가게, 버스 정류장$q$ || chr(10) || $q$- 중앙공원: 호수와 보트 대여소, 정자와 분수, 매점$q$ || chr(10) || $q$- 타워 언덕: 산 아래와 산 위의 승강장, 케이블카, 전망 타워의 로비 기념품 가게와 전망층$q$ || chr(10) || $q$- 골목길과 빌라촌: 계단 골목의 작은 책방과 빨래방, 쉼터, 빌라촌의 정자와 텃밭, 빌라 로비$q$ || chr(10) || $q$- 시장 골목: 채소 좌판과 생선 좌판, 국숫집, 식재료 가게, 시장 안뜰의 그릇 공방$q$ || chr(10) || $q$- 놀이동산: 입구의 매표소, 회전목마 마당과 간식 가게, 관람차 언덕$q$ || chr(10) || $q$- 문화 거리: 계단 광장의 도서관과 미술관, 극장 앞 길의 작은 극장$q$, '')) = '7f977b820204413ad02a468233a5a00f' as "다른_줄_그대로",
  position(chr(13) in (select text from public.content_ai_texts where key = 'world')) = 0 as "줄_끝_깨끗함",
  ((select md5(text) from public.content_ai_texts where key = 'flow') = '17307381dbe5e4fa87a3bd8bc2c4e456' and (select md5(text) from public.content_ai_texts where key = 'format') = '865634d4b86369bba59c1d3801f93d54' and (select md5(text) from public.content_ai_texts where key = 'judge') = '1af725159aad2dd217a9ecf4362e1080' and (select md5(text) from public.content_ai_texts where key = 'memo') = 'bc2c7f536babf7ec943c02cae2da066b' and (select md5(text) from public.content_ai_texts where key = 'recall') = '6c893d075a219e1a2ef35b912c3260b8' and (select md5(text) from public.content_ai_texts where key = 'rules') = 'b5a5ca733210ff80ce38e7708abc102d') as "다른_글_그대로",
  (select count(*) = 7 from public.content_ai_texts) as "글_일곱",
  not has_table_privilege('anon', 'public.content_ai_texts', 'SELECT,INSERT,UPDATE,DELETE') and not has_table_privilege('authenticated', 'public.content_ai_texts', 'SELECT,INSERT,UPDATE,DELETE') as "글_표_밖에서_못_봄"
  ) a, jsonb_each(to_jsonb(a)) e) v;
commit;
