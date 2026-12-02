-- Add AI folder tracking and webhook metadata columns to app_settings
alter table public.app_settings
  add column if not exists ai_target_folder_id integer,
  add column if not exists last_webhook_at timestamptz,
  add column if not exists last_webhook_workout_id text;
