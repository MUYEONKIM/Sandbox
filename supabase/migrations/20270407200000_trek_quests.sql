-- 깊은 원정. 칸 번호는 길 전체의 첨자이고, 층은 그 지역 안의 번호다.
do $patch$
declare id regprocedure:='public.quest_progress()'::regprocedure; sig text; def text;
begin
 select md5(prosrc),pg_get_functiondef(oid) into strict sig,def from pg_proc where oid=id;
 if sig='bb27ea7f63171f6cc0281948e01f7007' then return; end if;
 if sig<>'f6421dea163b72403a7d649cf32dd4c5' then raise exception 'unexpected body: %',id; end if;
 execute replace(def,$old$    when 'player_runs' then$old$,$new$    when 'player_treks' then
      if public.trek_setting('on',0)<1 then return new; end if;
      me:=new.player; event:='run'; region:=new.land; node:=new.road->new.at;
      won:=new.wins>old.wins and new.fight_status='won';
      if node->>'land' is distinct from region then return new; end if;
    when 'player_runs' then$new$);
 if (select md5(prosrc) from pg_proc where oid=id)<>'bb27ea7f63171f6cc0281948e01f7007' then raise exception 'patch failed: %',id; end if;
end $patch$;
drop trigger if exists quest_progress on public.player_treks;
create trigger quest_progress after update of wins,at on public.player_treks for each row
 when (new.at is not null and (new.wins>old.wins or new.at is distinct from old.at))
 execute function public.quest_progress();
