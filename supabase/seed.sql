-- Synthetic Rendo demo data only. Never put real learner data in this file.
-- Guarded intentionally: this seed refuses to run if any school already exists.
DO $seed_guard$
BEGIN
  IF EXISTS (SELECT 1 FROM public.schools LIMIT 1) THEN
    RAISE EXCEPTION 'Rendo demo seed aborted: database already contains a school. Use a clean disposable database.';
  END IF;
END
$seed_guard$;

DO $seed$
DECLARE
  v_school record;
  v_school_id uuid;
  v_year_id uuid;
  v_subscription_id uuid;
  v_first_names text[] := ARRAY[
    'Amina','Brian','Cynthia','Daniel','Esther','Faridah','Grace','Hassan','Irene','Joel',
    'Kevin','Lydia','Moses','Nadia','Oliver','Patricia','Quincy','Rita','Samuel','Tracy',
    'Umar','Vanessa','Winnie','Yusuf','Zainab','Aaron','Beatrice','Caleb','Diana','Emmanuel',
    'Faith','George','Hellen','Isaac','Janet','Kenneth','Lillian','Martin','Noreen','Peter'
  ];
  v_last_names text[] := ARRAY[
    'Akello','Akena','Akurut','Alupo','Atim','Bukenya','Byaruhanga','Kato','Kiconco','Lukwago',
    'Mugisha','Mugume','Mukasa','Nabirye','Nakalema','Namara','Nambasa','Nansubuga','Nanyonga','Nassali',
    'Ocen','Odongo','Okello','Okot','Okwir','Ssemanda','Ssekandi','Tumusiime','Wanyama','Were'
  ];
BEGIN
  FOR v_school IN
    SELECT * FROM (VALUES
      ('rendo-demo-lakeview', 'Rendo Demo: Lakeview Academy', 'Jinja', 500),
      ('rendo-demo-greenhill', 'Rendo Demo: Greenhill School', 'Wakiso', 750),
      ('rendo-demo-brightfuture', 'Rendo Demo: Bright Future College', 'Mbarara', 1000),
      ('rendo-demo-kigezi', 'Rendo Demo: Kigezi Valley School', 'Kabale', 1250),
      ('rendo-demo-sunrise', 'Rendo Demo: Sunrise Comprehensive', 'Gulu', 1500)
    ) AS s(slug, school_name, district, student_count)
  LOOP
    INSERT INTO public.schools (slug, name, country_code, timezone, currency_code, status, district, is_demo)
    VALUES (v_school.slug, v_school.school_name, 'UG', 'Africa/Kampala', 'UGX', 'active', v_school.district, true)
    RETURNING id INTO v_school_id;

    PERFORM set_config('app.requested_school_id', v_school_id::text, true);

    INSERT INTO public.school_settings (school_id, settings)
    VALUES (
      v_school_id,
      jsonb_build_object(
        'demo', true,
        'district', v_school.district,
        'country', 'Uganda',
        'locale', 'en-UG',
        'seed_version', '2027-01-01'
      )
    );

    INSERT INTO public.school_modules (school_id, module_key, enabled)
    SELECT v_school_id, module_key, is_core
    FROM public.module_catalog
    ON CONFLICT (school_id, module_key) DO NOTHING;

    INSERT INTO public.school_subscriptions (
      school_id, plan_id, status, started_at, current_period_start,
      current_period_end, grace_ends_at, read_only_until
    )
    SELECT
      v_school_id, p.id, 'active', now(), now(),
      timestamptz '2027-12-31 23:59:59+03',
      timestamptz '2028-01-14 23:59:59+03',
      timestamptz '2028-01-28 23:59:59+03'
    FROM public.subscription_plans AS p
    WHERE p.plan_key = 'demo'
    RETURNING id INTO v_subscription_id;

    IF v_subscription_id IS NULL THEN
      RAISE EXCEPTION 'Rendo demo subscription plan is missing';
    END IF;

    INSERT INTO public.subscription_events (
      school_id, subscription_id, event_key, new_status, reason
    ) VALUES (
      v_school_id, v_subscription_id, 'demo.subscription.activated', 'active',
      'Synthetic demo subscription for local and hosted test environments'
    );

    INSERT INTO public.academic_years (school_id, name, start_date, end_date, status)
    VALUES (v_school_id, '2027', DATE '2027-01-01', DATE '2027-12-31', 'active')
    RETURNING id INTO v_year_id;

    INSERT INTO public.academic_terms (school_id, academic_year_id, term_number, name, start_date, end_date, status)
    VALUES
      (v_school_id, v_year_id, 1, 'Term 1', DATE '2027-01-01', DATE '2027-04-30', 'active'),
      (v_school_id, v_year_id, 2, 'Term 2', DATE '2027-05-01', DATE '2027-08-31', 'draft'),
      (v_school_id, v_year_id, 3, 'Term 3', DATE '2027-09-01', DATE '2027-12-31', 'draft');

    INSERT INTO public.class_levels (school_id, code, name, sort_order)
    SELECT v_school_id, level_code, level_name, level_order
    FROM (VALUES
      ('P1','Primary 1',1),('P2','Primary 2',2),('P3','Primary 3',3),
      ('P4','Primary 4',4),('P5','Primary 5',5),('P6','Primary 6',6),('P7','Primary 7',7),
      ('S1','Senior 1',8),('S2','Senior 2',9),('S3','Senior 3',10),
      ('S4','Senior 4',11),('S5','Senior 5',12),('S6','Senior 6',13)
    ) AS levels(level_code, level_name, level_order);

    INSERT INTO public.classes (school_id, class_level_id, code, name, is_active)
    SELECT v_school_id, cl.id, cl.code, cl.name, true
    FROM public.class_levels AS cl
    WHERE cl.school_id = v_school_id;

    INSERT INTO public.students (
      school_id, first_name, last_name, other_names, date_of_birth,
      sex, status, admission_date, admission_number
    )
    SELECT
      v_school_id,
      v_first_names[1 + ((g - 1) % array_length(v_first_names, 1))],
      v_last_names[1 + ((g * 7 - 1) % array_length(v_last_names, 1))],
      CASE WHEN g % 4 = 0 THEN 'Demo' ELSE NULL END,
      make_date(2009 + (g % 10), 1 + (g % 12), 1 + (g % 27)),
      CASE WHEN g % 2 = 0 THEN 'female' ELSE 'male' END,
      'enrolled',
      DATE '2027-01-01',
      'ADM-' || lpad(g::text, 5, '0')
    FROM generate_series(1, v_school.student_count) AS g;

    WITH ordered_students AS (
      SELECT
        st.id,
        st.school_id,
        row_number() OVER (ORDER BY st.student_number) AS row_no
      FROM public.students AS st
      WHERE st.school_id = v_school_id
    )
    INSERT INTO public.student_enrolments (
      school_id, student_id, academic_year_id, class_id, roll_number, status, start_date
    )
    SELECT
      v_school_id,
      os.id,
      v_year_id,
      c.id,
      'R-' || lpad(os.row_no::text, 5, '0'),
      'active',
      DATE '2027-01-01'
    FROM ordered_students AS os
    JOIN public.classes AS c
      ON c.school_id = v_school_id
     AND c.code = CASE ((os.row_no - 1) % 13)
       WHEN 0 THEN 'P1' WHEN 1 THEN 'P2' WHEN 2 THEN 'P3' WHEN 3 THEN 'P4'
       WHEN 4 THEN 'P5' WHEN 5 THEN 'P6' WHEN 6 THEN 'P7'
       WHEN 7 THEN 'S1' WHEN 8 THEN 'S2' WHEN 9 THEN 'S3'
       WHEN 10 THEN 'S4' WHEN 11 THEN 'S5' ELSE 'S6'
     END;
  END LOOP;

  IF (SELECT count(*) FROM public.schools WHERE slug LIKE 'rendo-demo-%') <> 5 THEN
    RAISE EXCEPTION 'Demo seed validation failed: expected exactly five schools';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.schools s
    LEFT JOIN public.students st ON st.school_id = s.id
    WHERE s.slug LIKE 'rendo-demo-%'
    GROUP BY s.id
    HAVING count(st.id) NOT BETWEEN 500 AND 1500
  ) THEN
    RAISE EXCEPTION 'Demo seed validation failed: each school must have 500–1500 learners';
  END IF;
END
$seed$;
