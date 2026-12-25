-- AI 대화 세계 설명의 장소 줄에 강변 줄을 더한다(20261230840000 뒤에 실행). 그 줄만 더한다. 여러 번 실행해도 같다.
begin;
update public.content_ai_texts t set text = replace(t.text, $q$- 학교: 정문 앞 거리의 문구점과 분식집, 운동장, 본관의 교실·미술실·음악실·도서실, 체육관, 뒤뜰$q$, $q$- 학교: 정문 앞 거리의 문구점과 분식집, 운동장, 본관의 교실·미술실·음악실·도서실, 체육관, 뒤뜰$q$ || chr(10) || $q$- 강변: 둑 위 산책로와 강변 카페, 선착장의 매표소와 유람선, 큰 돌다리와 다리 밑 낚시 자리$q$)
 where t.key = 'world' and position($q$- 학교: 정문 앞 거리의 문구점과 분식집, 운동장, 본관의 교실·미술실·음악실·도서실, 체육관, 뒤뜰$q$ in t.text) > 0 and position($q$- 강변: 둑 위 산책로와 강변 카페, 선착장의 매표소와 유람선, 큰 돌다리와 다리 밑 낚시 자리$q$ in t.text) = 0;

-- 확인: 결과 한 줄이 통과여야 한다.
select case when bool_and(v.ok) then '통과' else '확인 필요' end as "결과", count(*) as "확인한_칸",
  coalesce(string_agg(v.k, ', ') filter (where v.ok is not true), '없음') as "통과_못_한_칸"
from (select e.key as k, (e.value)::text = 'true' as ok from (
select
  (select count(*) = 1 from public.content_ai_texts where key = 'world' and enabled) as "세계_글_한_줄",
  position($q$- 상점, 대장간, 노동청, 농협, 농장, 성형외과, 증권거래소, 인생한방 도박장, 낚시터, 캠프파이어, 아이티공간 1층 카페 ITS'room, 작업장, 모험$q$ in (select text from public.content_ai_texts where key = 'world')) = 0 as "옛_장소_줄_없음",
  position($q$- 상점, 대장간, 노동청, 농협, 농장, 주점, 낚시터, 캠프파이어, 아이티공간 1층 카페 ITS'room, 작업장, 모험$q$ || chr(10) || $q$- 번화가: 사거리의 증권거래소와 모퉁이 카페, 가게 거리의 성형외과·사진관·옷 가게·오락실, 작은 광장, 뒷골목의 인생한방 도박장. 시작마을에서는 버스를 타고 간다.$q$ || chr(10) || $q$- 학교: 정문 앞 거리의 문구점과 분식집, 운동장, 본관의 교실·미술실·음악실·도서실, 체육관, 뒤뜰$q$ in (select text from public.content_ai_texts where key = 'world')) > 0 as "새_장소_줄_셋",
  position($q$주점$q$ in (select text from public.content_ai_texts where key = 'world')) > 0 and position($q$번화가$q$ in (select text from public.content_ai_texts where key = 'world')) > 0 and position($q$학교$q$ in (select text from public.content_ai_texts where key = 'world')) > 0 as "주점_번화가_학교",
  position($q$- 학교: 정문 앞 거리의 문구점과 분식집, 운동장, 본관의 교실·미술실·음악실·도서실, 체육관, 뒤뜰$q$ || chr(10) || $q$- 강변: 둑 위 산책로와 강변 카페, 선착장의 매표소와 유람선, 큰 돌다리와 다리 밑 낚시 자리$q$ in (select text from public.content_ai_texts where key = 'world')) > 0 as "강변_줄_있음",
  md5(replace(replace((select text from public.content_ai_texts where key = 'world'), chr(10) || $q$- 강변: 둑 위 산책로와 강변 카페, 선착장의 매표소와 유람선, 큰 돌다리와 다리 밑 낚시 자리$q$, ''), $q$- 상점, 대장간, 노동청, 농협, 농장, 주점, 낚시터, 캠프파이어, 아이티공간 1층 카페 ITS'room, 작업장, 모험$q$ || chr(10) || $q$- 번화가: 사거리의 증권거래소와 모퉁이 카페, 가게 거리의 성형외과·사진관·옷 가게·오락실, 작은 광장, 뒷골목의 인생한방 도박장. 시작마을에서는 버스를 타고 간다.$q$ || chr(10) || $q$- 학교: 정문 앞 거리의 문구점과 분식집, 운동장, 본관의 교실·미술실·음악실·도서실, 체육관, 뒤뜰$q$, $q$- 상점, 대장간, 노동청, 농협, 농장, 성형외과, 증권거래소, 인생한방 도박장, 낚시터, 캠프파이어, 아이티공간 1층 카페 ITS'room, 작업장, 모험$q$)) = 'd8e328ebe7e87c9520ad3a34f8a51e35' as "다른_줄_그대로",
  position(chr(13) in (select text from public.content_ai_texts where key = 'world')) = 0 as "줄_끝_깨끗함",
  ((select md5(text) from public.content_ai_texts where key = 'flow') = '17307381dbe5e4fa87a3bd8bc2c4e456' and (select md5(text) from public.content_ai_texts where key = 'format') = '865634d4b86369bba59c1d3801f93d54' and (select md5(text) from public.content_ai_texts where key = 'judge') = '1af725159aad2dd217a9ecf4362e1080' and (select md5(text) from public.content_ai_texts where key = 'memo') = 'bc2c7f536babf7ec943c02cae2da066b' and (select md5(text) from public.content_ai_texts where key = 'recall') = '6c893d075a219e1a2ef35b912c3260b8' and (select md5(text) from public.content_ai_texts where key = 'rules') = 'b5a5ca733210ff80ce38e7708abc102d') as "다른_글_그대로",
  (select count(*) = 7 from public.content_ai_texts) as "글_일곱",
  not has_table_privilege('anon', 'public.content_ai_texts', 'SELECT,INSERT,UPDATE,DELETE') and not has_table_privilege('authenticated', 'public.content_ai_texts', 'SELECT,INSERT,UPDATE,DELETE') as "글_표_밖에서_못_봄"
  ) a, jsonb_each(to_jsonb(a)) e) v;
commit;
