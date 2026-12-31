#!/usr/bin/env bash
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL must point to the disposable PostgreSQL test database}"

school_id="33000000-0000-4000-8000-000000000033"
psql "$DATABASE_URL" --set ON_ERROR_STOP=1 --command "
  INSERT INTO public.schools (id, slug, name)
  VALUES ('$school_id', 'parallel-school', 'Parallel ID Test School');
"

insert_batch() {
  psql "$DATABASE_URL" --set ON_ERROR_STOP=1 --command "
    BEGIN;
    SELECT set_config('app.current_school_id', '$school_id', true);
    INSERT INTO public.students (school_id, first_name, last_name, status, admission_date)
    SELECT '$school_id', 'Concurrent', 'Learner ' || n, 'enrolled', DATE '2027-02-01'
    FROM generate_series(1, 50) AS n;
    COMMIT;
  "
}

insert_batch &
pid_a=$!
insert_batch &
pid_b=$!
wait "$pid_a"
wait "$pid_b"

result="$(psql "$DATABASE_URL" --tuples-only --no-align --set ON_ERROR_STOP=1 --command "
  SELECT count(*)::text || ':' || count(DISTINCT student_number)::text
  FROM public.students
  WHERE school_id = '$school_id';
")"

if [[ "$result" != "100:100" ]]; then
  printf 'Expected 100 unique student IDs from concurrent inserts; got %s\n' "$result" >&2
  exit 1
fi

printf 'Concurrency check passed: %s student records have unique generated IDs.\n' "$result"
