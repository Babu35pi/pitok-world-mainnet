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
declare
  v_expected numeric(20, 8);
  v_fee numeric(20, 8);
  v_net numeric(20, 8);
  v_existing public.creator_ledger%rowtype;
begin
  if p_payment_id is null or p_txid is null or p_video_id is null or p_creator_pi_uid is null or p_payer_pi_uid is null then
    raise exception 'Invalid creator payment';
  end if;
  if p_creator_pi_uid = p_payer_pi_uid then
    raise exception 'Creators cannot pay themselves';
  end if;

  v_expected := case
    when p_entry_type = 'tip' and p_amount in (0.1, 0.5, 1) then p_amount
    when p_entry_type = 'download' then 0.1
    when p_entry_type = 'feature' then 1
    else null
  end;
  if v_expected is null or p_amount <> v_expected then
    raise exception 'Invalid product or amount';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(p_payment_id));
  select * into v_existing
  from public.creator_ledger
  where creator_ledger.payment_id = p_payment_id;

  if found then
    if v_existing.video_id <> p_video_id
      or v_existing.creator_pi_uid <> p_creator_pi_uid
      or v_existing.payer_pi_uid <> p_payer_pi_uid
      or v_existing.entry_type <> p_entry_type
      or v_existing.gross_amount <> p_amount
      or v_existing.txid <> p_txid then
      raise exception 'Payment already settled with different details';
    end if;
    return query
      select v_existing.payment_id, v_existing.creator_amount, v_existing.platform_fee, v_existing.entry_type;
    return;
  end if;

  v_fee := case when p_entry_type = 'feature' then p_amount else round(p_amount * 0.10, 8) end;
  v_net := p_amount - v_fee;

  insert into public.creator_ledger (
    payment_id, video_id, creator_pi_uid, payer_pi_uid, entry_type,
    gross_amount, platform_fee, creator_amount, txid
  ) values (
    p_payment_id, p_video_id, p_creator_pi_uid, p_payer_pi_uid, p_entry_type,
    p_amount, v_fee, v_net, p_txid
  );

  if p_entry_type = 'feature' then
    insert into public.video_promotions (video_id, owner_pi_uid, payment_id)
    values (p_video_id, p_creator_pi_uid, p_payment_id);
  elsif p_entry_type = 'download' then
    insert into public.download_grants (payment_id, video_id, pi_uid)
    values (p_payment_id, p_video_id, p_payer_pi_uid);
  end if;

  return query select p_payment_id, v_net, v_fee, p_entry_type;
end;
$function$;

REVOKE ALL ON FUNCTION public.settle_creator_payment(text, uuid, text, text, text, numeric, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.settle_creator_payment(text, uuid, text, text, text, numeric, text) TO service_role;
