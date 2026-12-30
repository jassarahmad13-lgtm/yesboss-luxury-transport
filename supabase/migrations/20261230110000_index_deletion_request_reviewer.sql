-- Cover the reviewer foreign key used by deletion-request audit/review queries.
create index if not exists customer_account_deletion_requests_reviewed_by_idx
  on public.customer_account_deletion_requests (reviewed_by)
  where reviewed_by is not null;
