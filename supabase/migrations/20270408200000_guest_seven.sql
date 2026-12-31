-- 랜드마크의 손님
begin;
do $seven$
declare
 fn constant regprocedure := 'public.hero_scale(jsonb,integer,integer)'::regprocedure;
 q text := pg_get_functiondef(fn);
 sig text := (select md5(prosrc) from pg_proc where oid=fn);
begin
 if sig='90e56d5b1d8da4861f29b29694d7bf92' then return; end if;
 if sig<>'03cd6d5a5624611736128dbd617e513e' then raise exception 'unexpected body: %',fn; end if;
 q:=replace(q,$old$('well','plant'$old$,$new$('bud','pull','well','plant'$new$);
 q:=replace(q,$old$('bell','shell'$old$,$new$('pin','bell','shell'$new$);
 execute q;
 if (select md5(prosrc) from pg_proc where oid=fn)<>'90e56d5b1d8da4861f29b29694d7bf92' then raise exception 'patch failed: %',fn; end if;
end $seven$;
do $seven$
declare
 fn constant regprocedure := 'public.hero_rules(jsonb,jsonb,jsonb)'::regprocedure;
 q text := pg_get_functiondef(fn);
 sig text := (select md5(prosrc) from pg_proc where oid=fn);
begin
 if sig='13386f8de3dda399e0b609af37345033' then return; end if;
 if sig<>'1b3fb7369c4ee2366fdde8ae11126498' then raise exception 'unexpected body: %',fn; end if;
 q:=replace(q,$old$when 'plant' then$old$,$new$when 'bud' then '회복' when 'pin' then '추가 피해' when 'plant' then$new$);
 q:=replace(q,$old$and m.hero not in ('visitor_01'$old$,$new$and m.hero not in ('visitor_07','visitor_08','visitor_09','visitor_10','visitor_11','visitor_12','visitor_13','visitor_01'$new$);
 execute q;
 if (select md5(prosrc) from pg_proc where oid=fn)<>'13386f8de3dda399e0b609af37345033' then raise exception 'patch failed: %',fn; end if;
end $seven$;
do $seven$
declare
 fn constant regprocedure := 'public.trip_play(jsonb,jsonb,text[])'::regprocedure;
 q text := pg_get_functiondef(fn);
 sig text := (select md5(prosrc) from pg_proc where oid=fn);
begin
 if sig='2d1f90c93e5989a0aca335e730843ebf' then return; end if;
 if sig<>'241ee2e59348aa2196b903ad73d5f611' then raise exception 'unexpected body: %',fn; end if;
 q:=replace(q,$old$  starting text; begins boolean; moving boolean; taking text; want integer; fresh boolean := true;$old$,$new$  starting text; begins boolean; moving boolean; taking text; want integer; fresh boolean := true;
  carry int := 0; spare int; peer int; keep int; pins jsonb; shot int; heavy boolean;$new$);
 q:=replace(q,$old$'form', 'again', 'bell'$old$,$new$'bank','bud','pass','send','join','pull','pin','form', 'again', 'bell'$new$);
 q:=replace(q,$old$        if partner is null and gauge>0 and (k ? 'special' or not effect ? 'encore') then effect:=effect||jsonb_build_object('gauge',case when k ? 'special' then 0 else least(gauge,coalesce((effect->>'gauge')::int,0)+1) end); end if;$old$,$new$        if partner is null and gauge>0 and (k ? 'special' or not effect ? 'encore') then
          if k ? 'send' and b<>h_id[me] and coalesce((fx->b->>'gauge')::int,0)<(r->'heroes'->b->>'gauge')::int then
            fx:=jsonb_set(fx,array[b,'gauge'],to_jsonb(coalesce((fx->b->>'gauge')::int,0)+1));
            if (effect->>'gauge')::int=gauge then effect:=effect||jsonb_build_object('gauge',gauge-1); end if;
          else
            effect:=effect||jsonb_build_object('gauge',case when k ? 'special' then 0 else least(gauge,coalesce((effect->>'gauge')::int,0)+1) end);
          end if;
        end if;
        if k ? 'bank' then effect:=effect||jsonb_build_object('bank',greatest((effect->>'bank')::int,(k->>'bank')::int)); end if;
        if k ? 'pin' then
          pins:='{}';
          foreach i in array targets loop
            shot:=case when k_to='foes' then (effect->'pins'->>((i-1)::text))::int
              else (select max(value::int) from jsonb_each_text(effect->'pins')) end;
            pins:=pins||jsonb_build_object((i-1)::text,greatest(shot,(k->>'pin')::int));
          end loop;
          effect:=effect||jsonb_build_object('pins',pins);
        end if;$new$);
 q:=replace(q,$old$      base := 0; struck := 1;$old$,$new$      base := 0; struck := 1;
      if k ? 'pull' then
        i:=targets[1]; spare:=least(e_sh[i],(k->>'pull')::int);
        e_sh[i]:=e_sh[i]-spare; h_sh[me]:=h_sh[me]+spare;
        if spare>0 and h_id[me]=f_bolt then f_held:=true; end if;
      end if;$new$);
 q:=replace(q,$old$          if k ? 'drain' then drained:=drained+least(e_hp[i],n-block); end if;$old$,$new$          if k ? 'drain' then drained:=drained+least(e_hp[i],n-block); end if;
          if k ? 'pass' then spare:=n-block-e_hp[i]; end if;$new$);
 q:=replace(q,$old$            killed:=true;$old$,$new$            killed:=true;
            if k ? 'pass' and spare>0 then
              for peer in 1..cardinality(e_hp)-1 loop
                keep:=1+(i-1+peer)%cardinality(e_hp);
                continue when e_hp[keep]<=0 or e_under[keep];
                shot:=least(spare,e_sh[keep]);
                e_sh[keep]:=e_sh[keep]-shot;
                e_hp[keep]:=greatest(0,e_hp[keep]-spare+shot);
                if e_hp[keep] <= 0 then
                  e_under[keep] := false; e_droop[keep] := 0; e_thorn[keep] := 0; e_air[keep] := 0; e_fell[keep] := false; e_crust[keep] := 0; e_veil[keep] := false; e_whole[keep] := false; e_born[keep] := false; e_glow[keep] := 0; e_wet[keep] := 0; e_charge[keep] := 0; e_open[keep] := false; e_was[keep] := 0;
                  for p in 1..3 loop
                    if h_hp[p] > 0 then h_po[p] := h_po[p] + (coalesce((r -> 'foes' -> e_kind[keep] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
                  end loop;
                  if r -> 'foes' -> e_kind[keep] ? 'root' then
                    -- 우두머리가 쓰러지면 남은 부하도 쓰러진다
                    for x in 1..cardinality(e_hp) loop
                      if e_hp[x] > 0 and r -> 'foes' -> e_kind[x] ? 'kin' then e_hp[x] := 0; e_under[x] := false; e_droop[x] := 0; e_thorn[x] := 0; e_air[x] := 0; e_fell[x] := false; e_crust[x] := 0; e_veil[x] := false; e_whole[x] := false; e_born[x] := false; e_glow[x] := 0; e_wet[x] := 0; e_charge[x] := 0; e_open[x] := false; e_was[x] := 0; end if;
                    end loop;
                  end if;
                end if;
                exit;
              end loop;
            end if;$new$);
 q:=replace(q,$old$        continue when h_hp[p]<=0 and p<>recalled;$old$,$new$        continue when h_hp[p]<=0 and p<>recalled;
        if k ? 'bud' then fx:=jsonb_set(fx,array[h_id[p],'bud'],to_jsonb(greatest((fx->h_id[p]->>'bud')::int,(k->>'bud')::int))); end if;
        if k ? 'join' then
          fx:=case when me=p then fx#-array[h_id[me],'mate'] else jsonb_set(fx,array[h_id[me],'mate'],to_jsonb(h_id[p])) end;
        end if;$new$);
 q:=replace(q,$old$        if partner is not null and k ? 'counter' then$old$,$new$        if (partner is not null or (h_id[me]='visitor_11' and k_to='allies')) and k ? 'counter' then$new$);
 q:=replace(q,$old$    elsif pick = 't' and phase = 'fight' then$old$,$new$    elsif pick = 't' and phase = 'fight' then
      carry:=least(energy,coalesce((fx#>>'{visitor_07,bank}')::int,0));
      if fx->'visitor_07' ? 'bank' then fx:=fx#-'{visitor_07,bank}'; end if;$new$);
 q:=replace(q,$old$      energy := (r -> 'cfg' ->> 'energy')::integer + case when f_turn = 1 then coalesce((perks ->> 'first_energy')::integer, 0) else 0 end;$old$,$new$      energy := (r -> 'cfg' ->> 'energy')::integer + case when f_turn = 1 then coalesce((perks ->> 'first_energy')::integer, 0) else 0 end;
      if f_turn>1 then energy:=energy+carry; end if;$new$);
 q:=replace(q,$old$        did := e_did[i]; again := false;$old$,$new$        did := e_did[i]; again := false;
        shot:=(fx#>>array['visitor_13','pins',(i-1)::text])::int;
        if shot>0 and not e_broken[i] and (e_full[i] or m->>'t' in ('hit','all','big','drink','verdict','bury') or (m->>'t'='echo' and did>=0)) then
          heavy:=not coalesce(e_full[i],false) and (case when m->>'t'='echo' then r->'foes'->e_kind[i]->'moves'->did->>'t' else m->>'t' end) in ('big','drink');
          if heavy then shot:=shot*2; end if;
          fx:=fx#-array['visitor_13','pins',(i-1)::text];
          block:=least(e_sh[i],shot); e_sh[i]:=e_sh[i]-block;
          e_hp[i]:=greatest(0,e_hp[i]-shot+block);
          if e_hp[i] <= 0 then
            e_under[i] := false; e_droop[i] := 0; e_thorn[i] := 0; e_air[i] := 0; e_fell[i] := false; e_crust[i] := 0; e_veil[i] := false; e_whole[i] := false; e_born[i] := false; e_glow[i] := 0; e_wet[i] := 0; e_charge[i] := 0; e_open[i] := false; e_was[i] := 0;
            for p in 1..3 loop
              if h_hp[p] > 0 then h_po[p] := h_po[p] + (coalesce((r -> 'foes' -> e_kind[i] ->> 'burst')::integer, 0) * c_venom + 50) / 100; end if;
            end loop;
            if r -> 'foes' -> e_kind[i] ? 'root' then
              -- 우두머리가 쓰러지면 남은 부하도 쓰러진다
              for x in 1..cardinality(e_hp) loop
                if e_hp[x] > 0 and r -> 'foes' -> e_kind[x] ? 'kin' then e_hp[x] := 0; e_under[x] := false; e_droop[x] := 0; e_thorn[x] := 0; e_air[x] := 0; e_fell[x] := false; e_crust[x] := 0; e_veil[x] := false; e_whole[x] := false; e_born[x] := false; e_glow[x] := 0; e_wet[x] := 0; e_charge[x] := 0; e_open[x] := false; e_was[x] := 0; end if;
              end loop;
            end if;
          end if;
          continue when e_hp[i]<=0;
          if e_brk[i]>0 then
            e_brk[i]:=greatest(0,e_brk[i]-case when heavy then 3 else 1 end);
            if e_brk[i]=0 then
              e_broken[i]:=true;
              breaks := breaks + 1;
              if r -> 'foes' -> e_kind[i] -> 'droop' is not null then e_droop[i] := 2; end if;
              energy := energy + coalesce((perks ->> 'break_energy')::integer, 0);
              for p in 1..3 loop
                if h_hp[p] > 0 then h_sh[p] := h_sh[p] + coalesce((perks ->> 'break_shield')::integer, 0); end if;
              end loop;
            end if;
          end if;
        end if;$new$);
 q:=replace(q,$old$            e_hp[x] := greatest(1, (e_max[x] * coalesce((m ->> 'n')::integer, 0) + 50) / 100);$old$,$new$            e_hp[x] := greatest(1, (e_max[x] * coalesce((m ->> 'n')::integer, 0) + 50) / 100);
            if fx->'visitor_13' ? 'pins' then fx:=fx#-array['visitor_13','pins',(x-1)::text]; end if;$new$);
 q:=replace(q,$old$            blow := case when h_wet[p] > 0 and (m ->> 'volt')::boolean then (n * c_wet + 50) / 100 else n end;$old$,$new$            blow := case when h_wet[p] > 0 and (m ->> 'volt')::boolean then (n * c_wet + 50) / 100 else n end;
            if fx->'visitor_11' ? 'mate' and blow>h_sh[p] then
              peer:=array_position(h_id,case when h_id[p]='visitor_11' then fx#>>'{visitor_11,mate}' when h_id[p]=fx#>>'{visitor_11,mate}' then 'visitor_11' end);
              if h_hp[peer]>0 then
                keep:=0;
                if m->>'t'='all' and peer>p and not coalesce(ready and (kit->h_id[peer]#>>'{dodge,wide}')::boolean,false) then
                  keep:=case when h_wet[peer]>0 and (m->>'volt')::boolean then (n*c_wet+50)/100 else n end;
                end if;
                spare:=greatest(0,least(h_sh[peer]-keep,blow-h_sh[p]));
                h_sh[peer]:=h_sh[peer]-spare; h_sh[p]:=h_sh[p]+spare;
              end if;
            end if;$new$);
 q:=replace(q,$old$      -- 낙뢰: 적이 모두 움직인 뒤에 떨어진다. 막아 두었으면 체력이 가장 많은 적에게 튕긴다. 그 사람이 쓰러졌으면 없다$old$,$new$      -- 낙뢰: 적이 모두 움직인 뒤에 떨어진다. 막아 두었으면 체력이 가장 많은 적에게 튕긴다. 그 사람이 쓰러졌으면 없다
      if fx->'visitor_11' ? 'mate' then fx:=fx#-'{visitor_11,mate}'; end if;$new$);
 q:=replace(q,$old$            h_hp[me] := h_hp[me] - least(h_hp[me] - 1, thorn - block);$old$,$new$            spare:=least(h_hp[me]-1,thorn-block);
            h_hp[me] := h_hp[me] - least(h_hp[me] - 1, thorn - block);
            if spare>0 and fx->h_id[me] ? 'bud' then
              if h_hp[me]>0 then h_hp[me]:=least(h_max[me],h_hp[me]+(fx->h_id[me]->>'bud')::int); end if;
              fx:=fx#-array[h_id[me],'bud'];
            end if;$new$);
 q:=replace(q,$old$            blow := case when h_wet[p] > 0 then (n * c_wet + 50) / 100 else n end;
            block := least(h_sh[p], blow);
            h_sh[p] := h_sh[p] - block;
            h_hp[p] := greatest(0, h_hp[p] - (blow - block));$old$,$new$            blow := case when h_wet[p] > 0 then (n * c_wet + 50) / 100 else n end;
            block := least(h_sh[p], blow);
            h_sh[p] := h_sh[p] - block;
            h_hp[p] := greatest(0, h_hp[p] - (blow - block));
            if blow>block and fx->h_id[p] ? 'bud' then
              if h_hp[p]>0 then h_hp[p]:=least(h_max[p],h_hp[p]+(fx->h_id[p]->>'bud')::int); end if;
              fx:=fx#-array[h_id[p],'bud'];
            end if;
            if h_hp[p]=0 and h_id[p]='visitor_13' then fx:=fx#-'{visitor_13,pins}'; end if;$new$);
 q:=replace(q,$old$            end if;
            block := least(h_sh[p], blow);
            h_sh[p] := h_sh[p] - block;
            h_hp[p] := greatest(0, h_hp[p] - (blow - block));$old$,$new$            end if;
            block := least(h_sh[p], blow);
            h_sh[p] := h_sh[p] - block;
            h_hp[p] := greatest(0, h_hp[p] - (blow - block));
            if blow>block and fx->h_id[p] ? 'bud' then
              if h_hp[p]>0 then h_hp[p]:=least(h_max[p],h_hp[p]+(fx->h_id[p]->>'bud')::int); end if;
              fx:=fx#-array[h_id[p],'bud'];
            end if;
            if h_hp[p]=0 and h_id[p]='visitor_13' then fx:=fx#-'{visitor_13,pins}'; end if;$new$);
 q:=replace(q,$old$          h_sh[p] := h_sh[p] - block;
          h_hp[p] := greatest(0, h_hp[p] - (n - block));$old$,$new$          h_sh[p] := h_sh[p] - block;
          h_hp[p] := greatest(0, h_hp[p] - (n - block));
          if n>block and fx->h_id[p] ? 'bud' then
            if h_hp[p]>0 then h_hp[p]:=least(h_max[p],h_hp[p]+(fx->h_id[p]->>'bud')::int); end if;
            fx:=fx#-array[h_id[p],'bud'];
          end if;
          if h_hp[p]=0 and h_id[p]='visitor_13' then fx:=fx#-'{visitor_13,pins}'; end if;$new$);
 q:=replace(q,$old$            h_hp[p] := greatest(0, h_hp[p] - (sky_n - block));$old$,$new$            h_hp[p] := greatest(0, h_hp[p] - (sky_n - block));
            if sky_n>block and fx->h_id[p] ? 'bud' then
              if h_hp[p]>0 then h_hp[p]:=least(h_max[p],h_hp[p]+(fx->h_id[p]->>'bud')::int); end if;
              fx:=fx#-array[h_id[p],'bud'];
            end if;
            if h_hp[p]=0 and h_id[p]='visitor_13' then fx:=fx#-'{visitor_13,pins}'; end if;$new$);
 q:=replace(q,$old$            h_hp[p] := greatest(0, h_hp[p] - (n - block));$old$,$new$            h_hp[p] := greatest(0, h_hp[p] - (n - block));
            if n>block and fx->h_id[p] ? 'bud' then
              if h_hp[p]>0 then h_hp[p]:=least(h_max[p],h_hp[p]+(fx->h_id[p]->>'bud')::int); end if;
              fx:=fx#-array[h_id[p],'bud'];
            end if;
            if h_hp[p]=0 and h_id[p]='visitor_13' then fx:=fx#-'{visitor_13,pins}'; end if;$new$);
 q:=replace(q,$old$            h_hp[p] := greatest(0, h_hp[p] - h_po[p]);$old$,$new$            h_hp[p] := greatest(0, h_hp[p] - h_po[p]);
            if h_po[p]>0 and fx->h_id[p] ? 'bud' then
              if h_hp[p]>0 then h_hp[p]:=least(h_max[p],h_hp[p]+(fx->h_id[p]->>'bud')::int); end if;
              fx:=fx#-array[h_id[p],'bud'];
            end if;
            if h_hp[p]=0 and h_id[p]='visitor_13' then fx:=fx#-'{visitor_13,pins}'; end if;$new$);
 q:=replace(q,$old$    -- 갈라지기: 기술 하나가 끝난 뒤나 차례의 끝에 절반 아래로 남은 적. 새 적은 맨 뒤에 붙고 이번 차례에는 움직이지 않는다$old$,$new$    -- 갈라지기: 기술 하나가 끝난 뒤나 차례의 끝에 절반 아래로 남은 적. 새 적은 맨 뒤에 붙고 이번 차례에는 움직이지 않는다
    if fx->'visitor_13' ? 'pins' then
      select jsonb_object_agg(key,value) into pins from jsonb_each(fx#>'{visitor_13,pins}') where e_hp[key::int+1]>0;
      fx:=case when pins is null then fx#-'{visitor_13,pins}' else jsonb_set(fx,'{visitor_13,pins}',pins) end;
    end if;$new$);
 q:=replace(q,$old$effect-'ambush'-'bird'-'bell'$old$,$new$effect-'pins'-'ambush'-'bird'-'bell'$new$);
 q:=replace(q,$old$(h_was-h_hp[1]-h_hp[2]-h_hp[3])$old$,$new$greatest(0,h_was-h_hp[1]-h_hp[2]-h_hp[3])$new$);
 execute q;
 if (select md5(prosrc) from pg_proc where oid=fn)<>'2d1f90c93e5989a0aca335e730843ebf' then raise exception 'patch failed: %',fn; end if;
end $seven$;
commit;
