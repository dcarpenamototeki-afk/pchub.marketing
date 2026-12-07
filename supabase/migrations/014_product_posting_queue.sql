create table if not exists public.product_posting_queue (
  id uuid primary key default gen_random_uuid(),
  product_text text not null,
  status text not null default 'Available',
  accepted_by text,
  accepted_at timestamptz,
  post_id text unique,
  created_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint product_posting_queue_status_check check (status in ('Available','For production','Scheduled','Published','Denied'))
);

create index if not exists product_posting_queue_status_idx on public.product_posting_queue (status);
create index if not exists product_posting_queue_post_id_idx on public.product_posting_queue (post_id);

alter table public.marketing_posts add column if not exists product_queue_id uuid references public.product_posting_queue(id);
create index if not exists marketing_posts_product_queue_id_idx on public.marketing_posts (product_queue_id);
