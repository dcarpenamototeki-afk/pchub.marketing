-- Adds general content categories and Instagram without rewriting existing posts.
alter table public.marketing_posts
  drop constraint if exists marketing_platform_check;
alter table public.marketing_posts
  add constraint marketing_platform_check
  check (platform in ('Facebook', 'TikTok', 'Instagram'));

alter table public.marketing_posts
  drop constraint if exists marketing_content_type_check;
alter table public.marketing_posts
  add constraint marketing_content_type_check
  check (content_type in (
    'Informative', 'Showcase', 'Shared post', 'Dealer post', 'Dealership post',
    'Entertainment', 'Product showcase', 'Educational', 'Community', 'Promotion', 'Other'
  ));
