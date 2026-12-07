-- Adds admin-only review notes without altering or deleting existing content records.
alter table public.marketing_posts
  add column if not exists admin_notes text not null default '';

alter table public.marketing_posts
  drop constraint if exists marketing_workflow_status_check;

alter table public.marketing_posts
  add constraint marketing_workflow_status_check
  check (workflow_status in ('Concept','Assigned','In production','First draft','Revision','Approved','Published','Denied'));

do $$ begin
  alter table public.marketing_posts
    add constraint marketing_admin_notes_length_check
    check (char_length(admin_notes) <= 4000);
exception when duplicate_object then null;
end $$;
