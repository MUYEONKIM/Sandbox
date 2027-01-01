-- 챕터의 되풀이를 한 번에 1~5번 받는다(전에는 1과 5만). 함수는 그대로 두고 그 한 줄만 바꾼다.
-- 본문이 생각한 것과 다르면 아무것도 바꾸지 않고 멈춘다. 두 번 돌려도 같다.
do $patch$
declare was text; def text; old constant text:='(times in (1,5))'; new constant text:='(times between 1 and 5)';
begin
 select replace(pg_get_functiondef(p.oid),chr(13),'') into strict def from pg_proc p where p.pronamespace='public'::regnamespace and p.proname='chapter_start';
 if position(new in def)>0 then return; end if;
 was:=def; def:=replace(def,old,new);
 if length(was)-length(replace(was,old,''))<>length(old) then raise exception 'unexpected body of chapter_start'; end if;
 execute def;
end $patch$;
