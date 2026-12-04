-- Opt-out meal planner: recipes the user X-ed out on the Preferences page
-- (src/state/blocked.js), as a jsonb array of items. Additive only; the existing
-- owner-only RLS policies on `profiles` already cover this column.
alter table profiles add column if not exists blocked jsonb not null default '[]'::jsonb;
