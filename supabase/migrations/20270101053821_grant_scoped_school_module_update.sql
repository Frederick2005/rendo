-- Module switches are server-only. The function owner can update only the
-- state and timestamps changed by app_private.set_school_module().
GRANT UPDATE (enabled, enabled_at, updated_at)
  ON public.school_modules TO rendo_function_owner;
