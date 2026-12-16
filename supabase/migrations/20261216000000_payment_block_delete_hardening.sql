BEGIN;

ALTER TABLE public.videos
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

CREATE TABLE IF NOT EXISTS public.pitok_user_blocks (
  blocker_pi_uid text NOT NULL,
  blocked_pi_uid text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_pi_uid, blocked_pi_uid),
  CONSTRAINT pitok_user_blocks_not_self CHECK (blocker_pi_uid <> blocked_pi_uid),
  CONSTRAINT pitok_user_blocks_blocker_length CHECK (char_length(btrim(blocker_pi_uid)) BETWEEN 1 AND 256),
  CONSTRAINT pitok_user_blocks_blocked_length CHECK (char_length(btrim(blocked_pi_uid)) BETWEEN 1 AND 256)
);

ALTER TABLE public.pitok_user_blocks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pitok_user_blocks FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, DELETE ON public.pitok_user_blocks TO service_role;

CREATE UNIQUE INDEX IF NOT EXISTS pro_payments_txid_key
  ON public.pro_payments (txid)
  WHERE txid IS NOT NULL;

CREATE OR REPLACE FUNCTION public.complete_pro_payment(
  p_payment_id text,
  p_txid text,
  p_days integer
)
RETURNS TABLE(is_pro boolean, pro_until timestamptz)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_pi_uid text;
  v_status text;
  v_amount numeric;
  v_txid text;
  v_current_until timestamptz;
  v_new_until timestamptz;
BEGIN
  IF p_payment_id IS NULL OR pg_catalog.length(pg_catalog.btrim(p_payment_id)) NOT BETWEEN 1 AND 128
    OR p_txid IS NULL OR pg_catalog.length(pg_catalog.btrim(p_txid)) NOT BETWEEN 1 AND 256
    OR p_days IS DISTINCT FROM 30 THEN
    RAISE EXCEPTION 'Invalid Pitok Pro payment';
  END IF;

  SELECT pp.pi_uid, pp.status, pp.amount, pp.txid
  INTO v_pi_uid, v_status, v_amount, v_txid
  FROM public.pro_payments pp
  WHERE pp.payment_id = p_payment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Unknown Pitok Pro payment';
  END IF;
  IF v_amount <> 2 THEN
    RAISE EXCEPTION 'Invalid Pitok Pro amount';
  END IF;

  IF v_status = 'completed' THEN
    IF v_txid IS DISTINCT FROM p_txid THEN
      RAISE EXCEPTION 'Payment already completed with a different transaction';
    END IF;
    RETURN QUERY
      SELECT p.is_pro, p.pro_until
      FROM public.profiles p
      WHERE p.pi_uid = v_pi_uid;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Pitok Pro profile not found';
    END IF;
    RETURN;
  END IF;

  IF v_status <> 'approved' THEN
    RAISE EXCEPTION 'Pitok Pro payment has not been approved';
  END IF;
  IF v_txid IS NOT NULL AND v_txid <> p_txid THEN
    RAISE EXCEPTION 'Payment transaction does not match';
  END IF;

  SELECT p.pro_until INTO v_current_until
  FROM public.profiles p
  WHERE p.pi_uid = v_pi_uid
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pitok Pro profile not found';
  END IF;

  v_new_until := greatest(now(), coalesce(v_current_until, now())) + make_interval(days => p_days);

  UPDATE public.pro_payments pp
  SET status = 'completed', txid = p_txid, completed_at = now()
  WHERE pp.payment_id = p_payment_id;

  UPDATE public.profiles p
  SET is_pro = true, pro_until = v_new_until, updated_at = now()
  WHERE p.pi_uid = v_pi_uid;

  RETURN QUERY SELECT true, v_new_until;
END;
$function$;

REVOKE ALL ON FUNCTION public.complete_pro_payment(text, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_pro_payment(text, text, integer) TO service_role;

CREATE OR REPLACE FUNCTION public.settle_creator_payment(
  p_payment_id text,
  p_video_id uuid,
  p_creator_pi_uid text,
  p_payer_pi_uid text,
  p_entry_type text,
  p_amount numeric,
  p_txid text
)
RETURNS TABLE(payment_id text, creator_amount numeric, platform_fee numeric, entry_type text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_expected numeric(20, 8);
  v_fee numeric(20, 8);
  v_net numeric(20, 8);
  v_existing public.creator_ledger%rowtype;
BEGIN
  IF p_payment_id IS NULL OR p_txid IS NULL OR p_video_id IS NULL OR p_creator_pi_uid IS NULL OR p_payer_pi_uid IS NULL THEN
    RAISE EXCEPTION 'Invalid creator payment';
  END IF;
  IF p_creator_pi_uid = p_payer_pi_uid THEN
    RAISE EXCEPTION 'Creators cannot pay themselves';
  END IF;

  v_expected := CASE
    WHEN p_entry_type = 'tip' AND p_amount IN (0.1, 0.5, 1) THEN p_amount
    WHEN p_entry_type = 'download' THEN 0.1
    WHEN p_entry_type = 'feature' THEN 1
    ELSE NULL
  END;
  IF v_expected IS NULL OR p_amount <> v_expected THEN
    RAISE EXCEPTION 'Invalid product or amount';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(p_payment_id));
  SELECT * INTO v_existing
  FROM public.creator_ledger
  WHERE creator_ledger.payment_id = p_payment_id;

  IF FOUND THEN
    IF v_existing.video_id <> p_video_id
      OR v_existing.creator_pi_uid <> p_creator_pi_uid
      OR v_existing.payer_pi_uid <> p_payer_pi_uid
      OR v_existing.entry_type <> p_entry_type
      OR v_existing.gross_amount <> p_amount
      OR v_existing.txid <> p_txid THEN
      RAISE EXCEPTION 'Payment already settled with different details';
    END IF;
    RETURN QUERY
      SELECT v_existing.payment_id, v_existing.creator_amount, v_existing.platform_fee, v_existing.entry_type;
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.videos v
    WHERE v.id = p_video_id AND v.owner_pi_uid = p_creator_pi_uid
  ) THEN
    RAISE EXCEPTION 'Creator does not own this video';
  END IF;

  v_fee := CASE WHEN p_entry_type = 'feature' THEN p_amount ELSE round(p_amount * 0.10, 8) END;
  v_net := p_amount - v_fee;

  INSERT INTO public.creator_ledger (
    payment_id, video_id, creator_pi_uid, payer_pi_uid, entry_type,
    gross_amount, platform_fee, creator_amount, txid
  ) VALUES (
    p_payment_id, p_video_id, p_creator_pi_uid, p_payer_pi_uid, p_entry_type,
    p_amount, v_fee, v_net, p_txid
  );

  IF p_entry_type = 'feature' THEN
    INSERT INTO public.video_promotions (video_id, owner_pi_uid, payment_id)
    VALUES (p_video_id, p_creator_pi_uid, p_payment_id);
  ELSIF p_entry_type = 'download' THEN
    INSERT INTO public.download_grants (payment_id, video_id, pi_uid)
    VALUES (p_payment_id, p_video_id, p_payer_pi_uid);
  END IF;

  RETURN QUERY SELECT p_payment_id, v_net, v_fee, p_entry_type;
END;
$function$;

REVOKE ALL ON FUNCTION public.settle_creator_payment(text, uuid, text, text, text, numeric, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.settle_creator_payment(text, uuid, text, text, text, numeric, text) TO service_role;

COMMIT;
