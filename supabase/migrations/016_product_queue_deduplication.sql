-- Keep the earliest available copy and remove only duplicate products that
-- have not been accepted or linked to production work.
with ranked as (
  select id,
    row_number() over (
      partition by lower(regexp_replace(btrim(product_text), '\s+', ' ', 'g'))
      order by created_at asc, id asc
    ) as duplicate_number
  from public.product_posting_queue
  where archived_at is null and status = 'Available'
)
delete from public.product_posting_queue queue
using ranked
where queue.id = ranked.id and ranked.duplicate_number > 1;

-- Prevent concurrent imports from creating the same available product again.
create unique index if not exists product_posting_queue_available_unique_product_idx
  on public.product_posting_queue
  (lower(regexp_replace(btrim(product_text), '\s+', ' ', 'g')))
  where archived_at is null and status = 'Available';
