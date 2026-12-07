-- Safe additive migration. Archived products are hidden from the active list,
-- while their immutable monthly-report snapshot remains available for audit.
alter table public.product_posting_queue
  add column if not exists posted_at timestamptz,
  add column if not exists posted_url text not null default '',
  add column if not exists archived_at timestamptz;

create table if not exists public.product_posting_monthly_reports (
  id uuid primary key default gen_random_uuid(),
  report_month date not null unique,
  generated_at timestamptz not null default now()
);

alter table public.product_posting_queue
  add column if not exists report_id uuid references public.product_posting_monthly_reports(id);

create table if not exists public.product_posting_monthly_report_items (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.product_posting_monthly_reports(id) on delete cascade,
  source_queue_id uuid not null,
  product_text text not null,
  entry_date timestamptz not null,
  assigned_to text,
  status text not null,
  admin_task text,
  date_posted timestamptz,
  date_published timestamptz,
  days_to_post integer not null,
  is_overdue boolean not null default false,
  facebook_url text not null default ''
);

create index if not exists product_monthly_report_items_report_idx
  on public.product_posting_monthly_report_items (report_id);
create index if not exists product_posting_queue_active_idx
  on public.product_posting_queue (archived_at, created_at desc);

alter table public.product_posting_queue
  drop constraint if exists product_posting_queue_status_check;
alter table public.product_posting_queue
  add constraint product_posting_queue_status_check
  check (status in ('Available', 'For production', 'For posting', 'Scheduled', 'Posted', 'Published', 'Denied'));

drop trigger if exists product_posting_queue_updated_at on public.product_posting_queue;
create trigger product_posting_queue_updated_at
before update on public.product_posting_queue
for each row execute function public.marketing_set_updated_at();

create or replace function public.archive_product_posting_month(target_month date)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  report_uuid uuid;
  archived_on date := timezone('Asia/Manila', now())::date;
begin
  if target_month <> date_trunc('month', target_month)::date then
    raise exception 'target_month must be the first day of a month';
  end if;
  if target_month >= date_trunc('month', timezone('Asia/Manila', now()))::date then
    raise exception 'Only completed months can be archived';
  end if;

  select id into report_uuid
  from public.product_posting_monthly_reports
  where report_month = target_month;
  if report_uuid is not null then
    return report_uuid;
  end if;

  insert into public.product_posting_monthly_reports (report_month)
  values (target_month)
  returning id into report_uuid;

  insert into public.product_posting_monthly_report_items (
    report_id, source_queue_id, product_text, entry_date, assigned_to, status,
    admin_task, date_posted, date_published, days_to_post, is_overdue, facebook_url
  )
  select
    report_uuid,
    q.id,
    q.product_text,
    q.created_at,
    q.accepted_by,
    q.status,
    coalesce(p.workflow_status, case when q.status = 'Posted' then 'Review Facebook link' else null end),
    q.posted_at,
    p.published_at,
    greatest(
      0,
      coalesce(q.posted_at, p.published_at, archived_on::timestamptz)::date
      - coalesce(q.accepted_at, q.created_at)::date
    ),
    coalesce(q.posted_at, p.published_at, archived_on::timestamptz)::date
      - coalesce(q.accepted_at, q.created_at)::date > 7,
    coalesce(nullif(q.posted_url, ''), nullif(p.url, ''), '')
  from public.product_posting_queue q
  left join public.marketing_posts p on p.product_queue_id = q.id
  where q.archived_at is null
    and date_trunc('month', timezone('Asia/Manila', q.created_at))::date = target_month;

  update public.product_posting_queue
  set archived_at = now(), report_id = report_uuid
  where archived_at is null
    and date_trunc('month', timezone('Asia/Manila', created_at))::date = target_month;

  return report_uuid;
end;
$$;
