alter table public.employee_daily_evaluations
  add column if not exists reviewer_name text;
