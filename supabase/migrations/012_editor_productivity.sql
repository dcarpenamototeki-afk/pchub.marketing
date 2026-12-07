-- Safe additive migration: no existing calendar records are deleted or rewritten.
alter table public.marketing_posts
  add column if not exists assignment_date date,
  add column if not exists accepted_at timestamptz,
  add column if not exists production_date date,
  add column if not exists first_draft_deadline timestamptz,
  add column if not exists final_deadline timestamptz,
  add column if not exists first_draft_at timestamptz,
  add column if not exists final_approved_at timestamptz,
  add column if not exists published_at timestamptz,
  add column if not exists concept_proposal text not null default '',
  add column if not exists workflow_status text not null default 'Assigned',
  add column if not exists work_type text not null default 'Basic static',
  add column if not exists difficulty_points integer not null default 1,
  add column if not exists is_production boolean not null default true,
  add column if not exists revision_count integer not null default 0,
  add column if not exists delay_reason text not null default '',
  add column if not exists quality_score smallint;
do $$ begin alter table public.marketing_posts add constraint marketing_workflow_status_check check (workflow_status in ('Concept','Assigned','In production','First draft','Revision','Approved','Published')); exception when duplicate_object then null; end $$;
do $$ begin alter table public.marketing_posts add constraint marketing_work_type_check check (work_type in ('Basic static','Premium static','Infographic','Campaign artwork','AI video','Shoot + reel','Advanced video','Repost / resize')); exception when duplicate_object then null; end $$;
do $$ begin alter table public.marketing_posts add constraint marketing_difficulty_points_check check (difficulty_points between 0 and 20); exception when duplicate_object then null; end $$;
do $$ begin alter table public.marketing_posts add constraint marketing_revision_count_check check (revision_count >= 0); exception when duplicate_object then null; end $$;
do $$ begin alter table public.marketing_posts add constraint marketing_quality_score_check check (quality_score is null or quality_score between 1 and 5); exception when duplicate_object then null; end $$;
create index if not exists marketing_posts_production_date_idx on public.marketing_posts (production_date);
create index if not exists marketing_posts_workflow_status_idx on public.marketing_posts (workflow_status);
create index if not exists marketing_posts_accepted_at_idx on public.marketing_posts (accepted_at);
