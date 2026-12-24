-- 증권거래소 시세를 매시 정각에 바꾸는 예약 작업을 다시 넣는다(2026-12-24).
-- 20261112040000_stock_exchange.sql이 처음 넣었지만, 2026-11-25에 서버를 옮길 때 예약 작업이 따라오지 않아
-- 운영 시세가 그날 09시(한국)부터 멈춰 있었다. 이름이 같으면 덮어쓰므로 여러 번 실행해도 하나만 남는다.
-- 되돌리기: select cron.unschedule('stock-prices');

select cron.schedule('stock-prices', '0 * * * *', 'select public.refresh_stock_prices()');

-- 정각을 기다리지 않고 지금 한 번 받는다. 시세를 받지 못해도 오류로 멈추지 않는다(함수가 경고만 남김).
select public.refresh_stock_prices();

select
  (select count(*) = 1 and bool_and(active) from cron.job where jobname = 'stock-prices' and schedule = '0 * * * *') as stock_job,
  (select bool_and(updated_at > now() - interval '10 minutes') from public.stocks where code is null) as stock_unlisted_new,
  (select bool_and(updated_at > now() - interval '10 minutes') from public.stocks where code is not null) as stock_listed_new;
