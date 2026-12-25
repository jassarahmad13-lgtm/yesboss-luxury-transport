-- A customer may have only one open rewards redemption at a time, including concurrent submissions.
create unique index if not exists customer_loyalty_one_pending_redemption_uidx
  on public.customer_loyalty_redemption_requests(customer_user_id)
  where status='pending';
