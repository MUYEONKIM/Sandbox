-- 랜드마크 사건의 글이 화면에 자막으로 뜬다: 끝에 마침표를 붙이고, 두 문장이 붙어 있던 10번은 그 사이에도 붙인다.
begin;
update public.content_landmark_events c
set events=n.events
from (
  select m.place, jsonb_agg(
    case when jsonb_typeof(m.e->1)='string' then jsonb_set(m.e,'{1}',to_jsonb(
      m.words||case when m.words ~ '[.?!…]$' then '' else '.' end)) else m.e end order by m.i) as events
  from (
    select l.place, x.e, x.i,
      case when x.i=11 and x.e->>1 not like '%다. %' then regexp_replace(x.e->>1,'다 ','다. ') else x.e->>1 end as words
    from public.content_landmark_events l, jsonb_array_elements(l.events) with ordinality x(e,i)
  ) m
  group by m.place
) n
where n.place=c.place and n.events is distinct from c.events;
commit;
