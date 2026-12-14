\set ON_ERROR_STOP on
CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
CREATE SCHEMA private; CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
CREATE TABLE public.student_profiles(user_id uuid PRIMARY KEY, full_name text,student_code text, grade_level text,is_active boolean,group_code text);
CREATE TABLE private.yr_c2_final_results(student uuid,code text,released boolean,report jsonb);
CREATE TABLE private.student_account_reviews(user_id uuid,status text,access_scope text);
CREATE TABLE public.assessment_cycles(id uuid,cycle_code text,status text);
CREATE TABLE public.assessment_cycle_snapshots(user_id uuid,cycle_id uuid,readiness_score numeric,metrics jsonb);
CREATE TABLE private.yr_c2_final_attempts(student uuid,ref text,response jsonb,correct boolean,unique(student,ref));
CREATE TABLE private.yr_c2_final_content(ref text,payload jsonb);
CREATE TABLE private.yr_c2_final_assets(ref text,data text);
INSERT INTO public.student_profiles VALUES
('00000000-0000-0000-0000-000000000001','Synthetic A','A','الصف الثالث الثانوي',true,'N3-A'),
('00000000-0000-0000-0000-000000000002','Synthetic B','B','الصف الثالث الثانوي',true,'N3-A'),
('00000000-0000-0000-0000-000000000003','Synthetic C','C','الصف الثالث الثانوي',true,'K3-A'),
('00000000-0000-0000-0000-000000000004','Synthetic D','D','الصف الثالث الثانوي',true,'N3-A'),
('00000000-0000-0000-0000-000000000005','Synthetic E','E','الصف الثاني الثانوي',true,'N2-A'),
('00000000-0000-0000-0000-000000000006','Synthetic F','F','الصف الثالث الثانوي',true,'N3-A');
INSERT INTO private.yr_c2_final_results VALUES
('00000000-0000-0000-0000-000000000001','A',true,'{"rank":1,"adj":59,"msg":"private A","wrong":[]}'),
('00000000-0000-0000-0000-000000000002','B',true,'{"rank":10,"adj":49,"msg":"private B","wrong":[]}'),
('00000000-0000-0000-0000-000000000003','C',true,'{"rank":10,"adj":49,"msg":"private C","wrong":[]}'),
('00000000-0000-0000-0000-000000000004','D',true,'{"rank":11,"adj":48,"msg":"private D","wrong":[]}'),
('00000000-0000-0000-0000-000000000005','E',true,'{"rank":12,"adj":47,"msg":"private E","wrong":[]}'),
('00000000-0000-0000-0000-000000000006','F',true,'{"rank":13,"adj":46,"msg":"private F","wrong":[]}');
INSERT INTO private.student_account_reviews VALUES ('00000000-0000-0000-0000-000000000006','pending','restricted');
\i tools/sql/ch2_exam_honor_display.sql
DO $$BEGIN IF has_function_privilege('anon','public.yr_c2_exam_portal(text,text,jsonb)','execute') THEN RAISE EXCEPTION 'anon can execute'; END IF; END$$;
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
DO $$DECLARE d jsonb; BEGIN
d:=public.yr_c2_exam_portal('home');
IF d->'leaders' IS DISTINCT FROM '[{"place":1,"name":"Synthetic A","score":59},{"place":10,"name":"Synthetic B","score":49},{"place":10,"name":"Synthetic C","score":49}]'::jsonb THEN RAISE EXCEPTION 'wrong honor data %',d->'leaders'; END IF;
IF d->'result'->>'msg' IS DISTINCT FROM 'private A' THEN RAISE EXCEPTION 'own report changed'; END IF;
END$$;
SELECT set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000005',false);
DO $$BEGIN IF public.yr_c2_exam_portal('home') IS DISTINCT FROM '{"unavailable":true}'::jsonb THEN RAISE EXCEPTION 'wrong grade admitted'; END IF; END$$;
SELECT set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000006',false);
DO $$BEGIN IF public.yr_c2_exam_portal('home') IS DISTINCT FROM '{"unavailable":true}'::jsonb THEN RAISE EXCEPTION 'pending admitted'; END IF; END$$;
SELECT set_config('request.jwt.claim.sub','',false);
DO $$BEGIN PERFORM public.yr_c2_exam_portal('home'); RAISE EXCEPTION 'missing authentication accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END$$;
RESET ROLE;
