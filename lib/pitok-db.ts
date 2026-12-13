import { getAdminClient } from "./supabase/admin";
import type { PiUser } from "./pi-server";
import { PITOK_PRO_DAYS, type ProStatus } from "./pitok-pro";

type ProfileRow = {
  pi_uid: string;
  username: string;
  is_pro: boolean;
  pro_until: string | null;
  age_attested_at: string | null;
  bio: string;
  notifications_enabled: boolean;
};

const PROFILE_COLUMNS = "pi_uid, username, is_pro, pro_until, age_attested_at, bio, notifications_enabled";

export function toProStatus(profile: Pick<ProfileRow, "is_pro" | "pro_until">): ProStatus {
  const isPro = profile.is_pro && profile.pro_until !== null && Date.parse(profile.pro_until) > Date.now();
  return { isPro, proUntil: profile.pro_until };
}

export async function upsertProfile(user: PiUser): Promise<ProfileRow> {
  const { data, error } = await getAdminClient()
    .from("profiles")
    .upsert(
      { pi_uid: user.uid, username: user.username, updated_at: new Date().toISOString() },
      { onConflict: "pi_uid" },
    )
    .select(PROFILE_COLUMNS)
    .single();
  if (error) throw error;
  return data as ProfileRow;
}

export async function getProStatus(piUid: string): Promise<ProStatus> {
  const { data, error } = await getAdminClient()
    .from("profiles")
    .select(PROFILE_COLUMNS)
    .eq("pi_uid", piUid)
    .single();
  if (error) throw error;
  return toProStatus(data as ProfileRow);
}

export async function recordPaymentAttempt(paymentId: string, piUid: string, amount: number): Promise<void> {
  const { error } = await getAdminClient()
    .from("pro_payments")
    .upsert(
      { payment_id: paymentId, pi_uid: piUid, amount, status: "pending" },
      { onConflict: "payment_id", ignoreDuplicates: true },
    );
  if (error) throw error;
}

export async function setPaymentStatus(paymentId: string, status: "approved" | "cancelled"): Promise<void> {
  const { error } = await getAdminClient()
    .from("pro_payments")
    .update({ status })
    .eq("payment_id", paymentId)
    .neq("status", "completed");
  if (error) throw error;
}

export async function completeProPayment(paymentId: string, txid: string): Promise<ProStatus> {
  const { data, error } = await getAdminClient().rpc("complete_pro_payment", {
    p_payment_id: paymentId,
    p_txid: txid,
    p_days: PITOK_PRO_DAYS,
  });
  if (error) throw error;

  const [row] = data as ProfileRow[];
  if (!row) throw new Error("Pro membership could not be updated.");
  return toProStatus(row);
}

export async function getVideoProfileStatus(user: PiUser): Promise<ProStatus> {
  return toProStatus(await upsertProfile(user));
}
