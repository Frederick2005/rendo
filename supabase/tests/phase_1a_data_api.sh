#!/usr/bin/env bash
set -euo pipefail
umask 077

# This test uses only the disposable local Supabase stack. The local service-role
# key is read from `supabase status -o env` and is never printed or used in browser requests.
eval "$(supabase status -o env)"

: "${API_URL:?Supabase API_URL was not returned by supabase status}"
: "${ANON_KEY:?Supabase ANON_KEY was not returned by supabase status}"
: "${SERVICE_ROLE_KEY:?Supabase SERVICE_ROLE_KEY was not returned by supabase status}"

DEMO_SCHOOLS_JSON="$(curl -sS --fail-with-body -X POST "$API_URL/rest/v1/rpc/rendo_demo_schools" \
  -H "apikey: $ANON_KEY" -H "Authorization: Bearer $ANON_KEY" \
  -H 'Content-Type: application/json' -d '{}')"
DEMO_SCHOOL_COUNT="$(jq 'length' <<<"$DEMO_SCHOOLS_JSON")"
DEMO_STUDENT_COUNT="$(jq '[.[].student_count] | add' <<<"$DEMO_SCHOOLS_JSON")"
DEMO_SCHOOL_ID="$(jq -er '.[0].school_id' <<<"$DEMO_SCHOOLS_JSON")"
DEMO_SCHOOL_IDS_JSON="$(jq '[.[].school_id]' <<<"$DEMO_SCHOOLS_JSON")"
if [[ "$DEMO_SCHOOL_COUNT" != '5' || "$DEMO_STUDENT_COUNT" != '5000' ]]; then
  echo "FAIL: demo RPC returned $DEMO_SCHOOL_COUNT schools and $DEMO_STUDENT_COUNT learners" >&2
  exit 1
fi
DEMO_STUDENTS_JSON="$(curl -sS --fail-with-body -X POST "$API_URL/rest/v1/rpc/rendo_demo_students" \
  -H "apikey: $ANON_KEY" -H "Authorization: Bearer $ANON_KEY" \
  -H 'Content-Type: application/json' \
  -d "$(jq -cn --arg school_id "$DEMO_SCHOOL_ID" '{p_school_id:$school_id,p_search:"",p_limit:25,p_offset:0}')")"
if [[ "$(jq 'length' <<<"$DEMO_STUDENTS_JSON")" != '25' ]]; then
  echo 'FAIL: demo student RPC did not return the requested 25-row page' >&2
  exit 1
fi
DEMO_DIRECT_JSON="$(curl -sS --fail-with-body "$API_URL/rest/v1/students?select=id,school_id&limit=1000" \
  -H "apikey: $ANON_KEY" -H "Authorization: Bearer $ANON_KEY")"
if [[ "$(jq 'length' <<<"$DEMO_DIRECT_JSON")" != '1000' ]] ||
   ! jq -e --argjson ids "$DEMO_SCHOOL_IDS_JSON" \
     'all(.[]; .school_id as $id | ($ids | index($id)) != null)' <<<"$DEMO_DIRECT_JSON" >/dev/null; then
  echo 'FAIL: anonymous direct student table read escaped the five synthetic demo schools' >&2
  exit 1
fi
DEMO_SETTINGS_STATUS="$(curl -sS -o /dev/null -w '%{http_code}' "$API_URL/rest/v1/school_settings?select=school_id&limit=1" \
  -H "apikey: $ANON_KEY" -H "Authorization: Bearer $ANON_KEY")"
if [[ "$DEMO_SETTINGS_STATUS" != '401' && "$DEMO_SETTINGS_STATUS" != '403' ]]; then
  echo "FAIL: anonymous private school_settings read returned HTTP $DEMO_SETTINGS_STATUS" >&2
  exit 1
fi
printf 'PASS: public demo RPC returned five schools, 5,000 learners and a 25-row student page; direct reads were RLS-limited to demo schools.\n'

DB_URL="postgresql://postgres:postgres@127.0.0.1:54322/postgres"
TEST_PASSWORD='Rendo-Local-API-Test-Only-2027!'
EMAIL_A='data-api-school-a@rendo.invalid'
EMAIL_B='data-api-school-b@rendo.invalid'
TMP_DIR="$(mktemp -d)"
USER_A_AUTH_ID=''
USER_B_AUTH_ID=''
SCHOOL_A_ID=''
SCHOOL_B_ID=''
PROFILE_A_ID=''
PROFILE_B_ID=''

cleanup() {
  local nil='00000000-0000-0000-0000-000000000000'
  psql "$DB_URL" -X -q -v ON_ERROR_STOP=1 \
    -v user_a="${USER_A_AUTH_ID:-$nil}" \
    -v user_b="${USER_B_AUTH_ID:-$nil}" \
    -v school_a="${SCHOOL_A_ID:-$nil}" \
    -v school_b="${SCHOOL_B_ID:-$nil}" <<'SQL' >/dev/null 2>&1 || true
DELETE FROM public.students
WHERE school_id IN (:'school_a'::uuid, :'school_b'::uuid)
  AND admission_number IN ('API-TEST-TARGET', 'API-UNAUTHORISED-INSERT', 'API-UNAUTHORISED-INSERT-A');

DELETE FROM public.membership_roles mr
USING public.school_memberships sm, public.users u
WHERE mr.membership_id = sm.id
  AND sm.user_id = u.id
  AND u.auth_user_id IN (:'user_a'::uuid, :'user_b'::uuid);

DELETE FROM public.school_memberships sm
USING public.users u
WHERE sm.user_id = u.id
  AND u.auth_user_id IN (:'user_a'::uuid, :'user_b'::uuid);

DELETE FROM public.role_permissions rp
USING public.roles r
WHERE rp.role_id = r.id
  AND r.name = 'Rendo API Test Reader'
  AND r.school_id IN (:'school_a'::uuid, :'school_b'::uuid);

DELETE FROM public.roles
WHERE name = 'Rendo API Test Reader'
  AND school_id IN (:'school_a'::uuid, :'school_b'::uuid);
SQL

  if [[ -n "$USER_A_AUTH_ID" ]]; then
    curl -sS -X DELETE "$API_URL/auth/v1/admin/users/$USER_A_AUTH_ID" \
      -H "apikey: $SERVICE_ROLE_KEY" \
      -H "Authorization: Bearer $SERVICE_ROLE_KEY" >/dev/null 2>&1 || true
  fi
  if [[ -n "$USER_B_AUTH_ID" ]]; then
    curl -sS -X DELETE "$API_URL/auth/v1/admin/users/$USER_B_AUTH_ID" \
      -H "apikey: $SERVICE_ROLE_KEY" \
      -H "Authorization: Bearer $SERVICE_ROLE_KEY" >/dev/null 2>&1 || true
  fi
  rm -rf "$TMP_DIR"
}
trap cleanup EXIT

create_auth_user() {
  local email="$1"
  curl -sS --fail-with-body -X POST "$API_URL/auth/v1/admin/users" \
    -H "apikey: $SERVICE_ROLE_KEY" \
    -H "Authorization: Bearer $SERVICE_ROLE_KEY" \
    -H 'Content-Type: application/json' \
    -d "$(jq -cn --arg email "$email" --arg password "$TEST_PASSWORD" '{email:$email,password:$password,email_confirm:true}')" 
}

sign_in() {
  local email="$1"
  curl -sS --fail-with-body -X POST "$API_URL/auth/v1/token?grant_type=password" \
    -H "apikey: $ANON_KEY" \
    -H 'Content-Type: application/json' \
    -d "$(jq -cn --arg email "$email" --arg password "$TEST_PASSWORD" '{email:$email,password:$password}')"
}

school_id() {
  local slug="$1"
  psql "$DB_URL" -X -qAt -v ON_ERROR_STOP=1 \
    -c "SELECT id FROM public.schools WHERE slug = '$slug'"
}

profile_id() {
  local auth_id="$1"
  psql "$DB_URL" -X -qAt -v ON_ERROR_STOP=1 \
    -c "SELECT id FROM public.users WHERE auth_user_id = '$auth_id'::uuid"
}

create_reader_membership() {
  local school_id="$1"
  local profile_id="$2"
  local role_id
  role_id="$(psql "$DB_URL" -X -qAt -v ON_ERROR_STOP=1 \
    -c "INSERT INTO public.roles (school_id, role_key, name, is_system_role) VALUES ('$school_id'::uuid, 'teacher', 'Rendo API Test Reader', true) RETURNING id")"
  psql "$DB_URL" -X -q -v ON_ERROR_STOP=1 \
    -v school_id="$school_id" -v profile_id="$profile_id" -v role_id="$role_id" <<'SQL'
INSERT INTO public.role_permissions (school_id, role_id, permission_key)
VALUES (:'school_id'::uuid, :'role_id'::uuid, 'students.read');

WITH membership AS (
  INSERT INTO public.school_memberships (school_id, user_id, status, joined_at)
  VALUES (:'school_id'::uuid, :'profile_id'::uuid, 'active', now())
  RETURNING id
)
INSERT INTO public.membership_roles (school_id, membership_id, role_id)
SELECT :'school_id'::uuid, membership.id, :'role_id'::uuid
FROM membership;
SQL
}

assert_http_denied() {
  local label="$1"
  local method="$2"
  local url="$3"
  local token="$4"
  local data="${5:-}"
  local school_header="${6:-$SCHOOL_B_ID}"
  local status
  if [[ -n "$data" ]]; then
    status="$(curl -sS -o "$TMP_DIR/response" -w '%{http_code}' -X "$method" "$url" \
      -H "apikey: $ANON_KEY" -H "Authorization: Bearer $token" \
      -H "x-school-id: $school_header" -H 'Content-Type: application/json' \
      -H 'Prefer: return=representation' -d "$data")"
  else
    status="$(curl -sS -o "$TMP_DIR/response" -w '%{http_code}' -X "$method" "$url" \
      -H "apikey: $ANON_KEY" -H "Authorization: Bearer $token" \
      -H "x-school-id: $school_header" -H 'Prefer: return=representation')"
  fi
  if [[ "$status" != '401' && "$status" != '403' ]]; then
    printf 'FAIL: %s returned HTTP %s (expected 401 or 403)\n' "$label" "$status" >&2
    cat "$TMP_DIR/response" >&2
    exit 1
  fi
  printf 'PASS: %s denied (HTTP %s)\n' "$label" "$status"
}

AUTH_A_JSON="$(create_auth_user "$EMAIL_A")"
USER_A_AUTH_ID="$(jq -er '.id' <<<"$AUTH_A_JSON")"
AUTH_B_JSON="$(create_auth_user "$EMAIL_B")"
USER_B_AUTH_ID="$(jq -er '.id' <<<"$AUTH_B_JSON")"

TOKEN_A="$(sign_in "$EMAIL_A" | jq -er '.access_token')"
TOKEN_B="$(sign_in "$EMAIL_B" | jq -er '.access_token')"

SCHOOL_A_ID="$(school_id 'rendo-demo-lakeview')"
SCHOOL_B_ID="$(school_id 'rendo-demo-greenhill')"
PROFILE_A_ID="$(profile_id "$USER_A_AUTH_ID")"
PROFILE_B_ID="$(profile_id "$USER_B_AUTH_ID")"

[[ -n "$SCHOOL_A_ID" && -n "$SCHOOL_B_ID" && -n "$PROFILE_A_ID" && -n "$PROFILE_B_ID" ]] || {
  echo 'FAIL: could not resolve demo schools or Auth-linked user profiles' >&2
  exit 1
}

create_reader_membership "$SCHOOL_A_ID" "$PROFILE_A_ID"
create_reader_membership "$SCHOOL_B_ID" "$PROFILE_B_ID"
STUDENT_B_ID="$(psql "$DB_URL" -X -qAt -v ON_ERROR_STOP=1 -v school_id="$SCHOOL_B_ID" <<'SQL'
BEGIN;
SELECT set_config('app.requested_school_id', :'school_id', true) AS _requested_school_id \gset
INSERT INTO public.students (
  school_id, first_name, last_name, date_of_birth, sex, status, admission_date, admission_number
) VALUES (
  :'school_id'::uuid, 'API', 'Target', DATE '2010-01-01', 'female', 'enrolled',
  DATE '2027-01-01', 'API-TEST-TARGET'
) RETURNING id;
COMMIT;
SQL
)"

# A valid School A member can read School A, but not School B.
STATUS="$(curl -sS -o "$TMP_DIR/response" -w '%{http_code}' \
  "$API_URL/rest/v1/students?select=id,school_id&school_id=eq.$SCHOOL_A_ID&limit=1" \
  -H "apikey: $ANON_KEY" -H "Authorization: Bearer $TOKEN_A" -H "x-school-id: $SCHOOL_A_ID")"
[[ "$STATUS" == '200' ]] && jq -e 'length == 1' "$TMP_DIR/response" >/dev/null || {
  echo 'FAIL: School A member could not read School A through PostgREST' >&2
  cat "$TMP_DIR/response" >&2
  exit 1
}
echo 'PASS: authenticated School A member can read School A through PostgREST'

STATUS="$(curl -sS -o "$TMP_DIR/response" -w '%{http_code}' \
  "$API_URL/rest/v1/students?select=id,school_id&school_id=eq.$SCHOOL_B_ID&limit=1" \
  -H "apikey: $ANON_KEY" -H "Authorization: Bearer $TOKEN_A" -H "x-school-id: $SCHOOL_B_ID")"
[[ "$STATUS" == '200' ]] && jq -e 'length == 0' "$TMP_DIR/response" >/dev/null || {
  echo 'FAIL: School A member could read School B through PostgREST' >&2
  cat "$TMP_DIR/response" >&2
  exit 1
}
echo 'PASS: School A member cannot read School B through PostgREST'

STATUS="$(curl -sS -o "$TMP_DIR/response" -w '%{http_code}' \
  "$API_URL/rest/v1/students?select=id,school_id&school_id=eq.$SCHOOL_B_ID&limit=1" \
  -H "apikey: $ANON_KEY" -H "Authorization: Bearer $TOKEN_B" -H "x-school-id: $SCHOOL_B_ID")"
[[ "$STATUS" == '200' ]] && jq -e 'length == 1' "$TMP_DIR/response" >/dev/null || {
  echo 'FAIL: authenticated School B member could not read School B through PostgREST' >&2
  cat "$TMP_DIR/response" >&2
  exit 1
}
echo 'PASS: authenticated School B member can read School B through PostgREST'

assert_http_denied 'direct Data API insert into own School A' POST \
  "$API_URL/rest/v1/students" "$TOKEN_A" \
  "$(jq -cn --arg school "$SCHOOL_A_ID" '{school_id:$school,admission_number:"API-UNAUTHORISED-INSERT-A",first_name:"Test",last_name:"Denied",date_of_birth:"2010-01-01",sex:"female",admission_date:"2027-01-01"}')" "$SCHOOL_A_ID"

assert_http_denied 'direct Data API insert into School B' POST \
  "$API_URL/rest/v1/students" "$TOKEN_A" \
  "$(jq -cn --arg school "$SCHOOL_B_ID" '{school_id:$school,admission_number:"API-UNAUTHORISED-INSERT",first_name:"Test",last_name:"Denied",date_of_birth:"2010-01-01",sex:"female",admission_date:"2027-01-01"}')"

assert_http_denied 'direct Data API update of School B student' PATCH \
  "$API_URL/rest/v1/students?id=eq.$STUDENT_B_ID" "$TOKEN_A" \
  '{"first_name":"Unauthorised update"}'

assert_http_denied 'direct Data API delete of School B student' DELETE \
  "$API_URL/rest/v1/students?id=eq.$STUDENT_B_ID" "$TOKEN_A"

# A teacher with only students.read cannot inspect role permissions, which require memberships.read.
STATUS="$(curl -sS -o "$TMP_DIR/response" -w '%{http_code}' \
  "$API_URL/rest/v1/role_permissions?select=permission_key&school_id=eq.$SCHOOL_A_ID&limit=1" \
  -H "apikey: $ANON_KEY" -H "Authorization: Bearer $TOKEN_A" -H "x-school-id: $SCHOOL_A_ID")"
[[ "$STATUS" == '200' ]] && jq -e 'length == 0' "$TMP_DIR/response" >/dev/null || {
  echo 'FAIL: teacher with students.read could inspect role permissions' >&2
  cat "$TMP_DIR/response" >&2
  exit 1
}
echo 'PASS: wrong-role teacher cannot inspect role permissions'

# The permission catalogue is server-only and has no authenticated table grant.
assert_http_denied 'direct Data API read of server-only permission catalog' GET \
  "$API_URL/rest/v1/permission_catalog?select=permission_key&limit=1" "$TOKEN_A"

# Signed-out anon requests cannot read learner rows.
STATUS="$(curl -sS -o "$TMP_DIR/response" -w '%{http_code}' \
  "$API_URL/rest/v1/students?select=id&limit=1" -H "apikey: $ANON_KEY")"
if [[ "$STATUS" == '200' ]]; then
  jq -e 'length == 0' "$TMP_DIR/response" >/dev/null || {
    echo 'FAIL: signed-out Data API request returned learner rows' >&2
    exit 1
  }
elif [[ "$STATUS" != '401' && "$STATUS" != '403' ]]; then
  printf 'FAIL: signed-out Data API request returned HTTP %s\n' "$STATUS" >&2
  cat "$TMP_DIR/response" >&2
  exit 1
fi
echo "PASS: signed-out Data API learner read denied (HTTP $STATUS)"

echo 'PASS: direct PostgREST tenant-isolation and write-denial tests completed'
