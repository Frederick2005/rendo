-- Catalogs are intentionally server-only. Policy helper functions read them
-- under the non-login function-owner role; browser clients use safe DTOs.
BEGIN;
REVOKE SELECT ON public.permission_catalog, public.module_catalog
  FROM PUBLIC, anon, authenticated;
COMMIT;
