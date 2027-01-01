-- Remove now-redundant function-owner demo policies. Demo reads run as the
-- anonymous invoker under the narrowly scoped public demo RLS policies; support
-- reads run as the function owner under its ordinary membership/platform-admin
-- scope policy.
DROP POLICY IF EXISTS schools_demo_read_for_function_owner ON public.schools;
DROP POLICY IF EXISTS school_settings_demo_read_for_function_owner ON public.school_settings;
DROP POLICY IF EXISTS students_demo_read_for_function_owner ON public.students;
DROP POLICY IF EXISTS student_enrolments_demo_read_for_function_owner ON public.student_enrolments;
DROP POLICY IF EXISTS classes_demo_read_for_function_owner ON public.classes;
DROP POLICY IF EXISTS class_levels_demo_read_for_function_owner ON public.class_levels;
DROP POLICY IF EXISTS academic_years_demo_read_for_function_owner ON public.academic_years;

CREATE INDEX IF NOT EXISTS module_dependencies_depends_on_idx
  ON public.module_dependencies (depends_on_module_key);
CREATE INDEX IF NOT EXISTS subscription_plan_modules_module_idx
  ON public.subscription_plan_modules (module_key);
CREATE INDEX IF NOT EXISTS school_subscriptions_plan_idx
  ON public.school_subscriptions (plan_id);
CREATE INDEX IF NOT EXISTS subscription_events_school_idx
  ON public.subscription_events (school_id);
CREATE INDEX IF NOT EXISTS subscription_events_subscription_idx
  ON public.subscription_events (subscription_id);
CREATE INDEX IF NOT EXISTS subscription_events_actor_idx
  ON public.subscription_events (actor_auth_user_id);
CREATE INDEX IF NOT EXISTS support_access_requests_requester_idx
  ON public.support_access_requests (requested_by_auth_user_id);
CREATE INDEX IF NOT EXISTS support_access_requests_decider_idx
  ON public.support_access_requests (decided_by_user_id);
CREATE INDEX IF NOT EXISTS support_access_grants_support_user_idx
  ON public.support_access_grants (support_auth_user_id);
CREATE INDEX IF NOT EXISTS support_access_grants_approver_idx
  ON public.support_access_grants (approved_by_user_id);
CREATE INDEX IF NOT EXISTS support_access_events_school_idx
  ON public.support_access_events (school_id);
CREATE INDEX IF NOT EXISTS support_access_events_request_idx
  ON public.support_access_events (request_id);
CREATE INDEX IF NOT EXISTS support_access_events_grant_idx
  ON public.support_access_events (grant_id);
CREATE INDEX IF NOT EXISTS support_access_events_actor_idx
  ON public.support_access_events (actor_auth_user_id);
CREATE INDEX IF NOT EXISTS school_export_requests_requester_idx
  ON public.school_export_requests (requested_by_user_id);
CREATE INDEX IF NOT EXISTS school_export_requests_reviewer_idx
  ON public.school_export_requests (reviewed_by_auth_user_id);
CREATE INDEX IF NOT EXISTS school_export_requests_releaser_idx
  ON public.school_export_requests (released_by_auth_user_id);
CREATE INDEX IF NOT EXISTS school_export_artifacts_school_idx
  ON public.school_export_artifacts (school_id);
CREATE INDEX IF NOT EXISTS school_export_artifacts_creator_idx
  ON public.school_export_artifacts (created_by_auth_user_id);
CREATE INDEX IF NOT EXISTS school_export_events_school_idx
  ON public.school_export_events (school_id);
CREATE INDEX IF NOT EXISTS school_export_events_request_idx
  ON public.school_export_events (request_id);
CREATE INDEX IF NOT EXISTS school_export_events_actor_idx
  ON public.school_export_events (actor_auth_user_id);
