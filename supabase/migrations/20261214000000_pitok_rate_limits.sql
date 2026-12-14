BEGIN;

CREATE TABLE public.pitok_rate_limit_events (
  action text NOT NULL CHECK (action IN ('video_upload', 'creator_tip')),
  pi_uid text NOT NULL,
  event_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (action, pi_uid, event_id)
);

CREATE INDEX pitok_rate_limit_events_window_idx
  ON public.pitok_rate_limit_events (action, pi_uid, created_at);

ALTER TABLE public.pitok_rate_limit_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pitok_rate_limit_events FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.consume_pitok_rate_limit(
  p_action text,
  p_pi_uid text,
  p_event_id text
)
RETURNS TABLE (allowed boolean, limit_count integer, retry_after_seconds integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_limit integer;
  v_window interval;
  v_count bigint;
  v_oldest timestamptz;
BEGIN
  IF p_action = 'video_upload' THEN
    v_limit := 5;
    v_window := interval '1 hour';
  ELSIF p_action = 'creator_tip' THEN
    v_limit := 10;
    v_window := interval '1 minute';
  ELSE
    RAISE EXCEPTION 'Unsupported rate limit action';
  END IF;

  IF p_pi_uid IS NULL OR pg_catalog.length(p_pi_uid) < 1 OR pg_catalog.length(p_pi_uid) > 256
    OR p_event_id IS NULL OR pg_catalog.length(p_event_id) < 1 OR pg_catalog.length(p_event_id) > 256 THEN
    RAISE EXCEPTION 'Invalid rate limit identity';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_action || ':' || p_pi_uid, 0)
  );

  DELETE FROM public.pitok_rate_limit_events
  WHERE action = p_action
    AND pi_uid = p_pi_uid
    AND created_at <= v_now - v_window;

  IF EXISTS (
    SELECT 1
    FROM public.pitok_rate_limit_events e
    WHERE e.action = p_action
      AND e.pi_uid = p_pi_uid
      AND e.event_id = p_event_id
  ) THEN
    RETURN QUERY SELECT true, v_limit, 0;
    RETURN;
  END IF;

  SELECT pg_catalog.count(*), pg_catalog.min(e.created_at)
  INTO v_count, v_oldest
  FROM public.pitok_rate_limit_events e
  WHERE e.action = p_action
    AND e.pi_uid = p_pi_uid
    AND e.created_at > v_now - v_window;

  IF v_count >= v_limit THEN
    RETURN QUERY SELECT
      false,
      v_limit,
      GREATEST(1, CEIL(EXTRACT(EPOCH FROM (v_oldest + v_window - v_now)))::integer);
    RETURN;
  END IF;

  INSERT INTO public.pitok_rate_limit_events (action, pi_uid, event_id, created_at)
  VALUES (p_action, p_pi_uid, p_event_id, v_now);

  RETURN QUERY SELECT true, v_limit, 0;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_pitok_rate_limit(text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_pitok_rate_limit(text, text, text) TO service_role;

COMMIT;
