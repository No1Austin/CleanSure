BEGIN;
CREATE OR REPLACE FUNCTION public.cs_profile_ratings(p_kind text, p_keys text[])
RETURNS TABLE(profile_key text, completed_jobs bigint, review_count bigint, average_rating numeric, five_star_count bigint, breakdown jsonb)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
 WITH records AS (
 SELECT CASE WHEN p_kind='cleaner' THEN crm_assigned_cleaner_id::text ELSE lower(trim(customer_email)) END AS k,
 CASE WHEN p_kind='cleaner' THEN cleaner_rating ELSE customer_rating END AS rating
 FROM public.bookings WHERE status='completed' AND p_kind IN ('cleaner','customer')
 ), grouped AS (SELECT k, count(*) AS jobs, count(*) FILTER(WHERE rating BETWEEN 1 AND 5) AS reviews,
 avg(rating) FILTER(WHERE rating BETWEEN 1 AND 5) AS average,
 count(*) FILTER(WHERE rating=5) AS five,
 jsonb_build_object('1',count(*) FILTER(WHERE rating=1),'2',count(*) FILTER(WHERE rating=2),'3',count(*) FILTER(WHERE rating=3),'4',count(*) FILTER(WHERE rating=4),'5',count(*) FILTER(WHERE rating=5)) AS counts
 FROM records WHERE k=ANY(p_keys) GROUP BY k)
 SELECT k,jobs,reviews,average,five,counts FROM grouped;
$$;
REVOKE ALL ON FUNCTION public.cs_profile_ratings(text,text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cs_profile_ratings(text,text[]) TO service_role;
COMMIT;
