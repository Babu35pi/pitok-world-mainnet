import { getAdminClient } from "./supabase/admin";
import type { PiUser } from "./pi-server";
import { PITOK_PRO_DAYS, type ProStatus } from "./pitok-pro";
import type { VideoComment } from "./videos";

export type ProfileRow = {
  pi_uid: string;
  username: string;
  display_name: string | null;
  bio: string | null;
  is_pro: boolean;
  pro_until: string | null;
};

export type ProfileDetailsInput = { displayName: string | null; bio: string | null };

const PROFILE_COLUMNS = "pi_uid, username, display_name, bio, is_pro, pro_until";
const COMMENT_COLUMNS = "id, username, body, created_at";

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

export async function updateProfileDetails(piUid: string, details: ProfileDetailsInput): Promise<ProfileRow> {
  const { data, error } = await getAdminClient()
    .from("profiles")
    .update({ display_name: details.displayName, bio: details.bio, updated_at: new Date().toISOString() })
    .eq("pi_uid", piUid)
    .select(PROFILE_COLUMNS)
    .single();
  if (error) throw error;
  return data as ProfileRow;
}

export async function getProfileDisplayNames(piUids: string[]): Promise<Map<string, string | null>> {
  const names = new Map<string, string | null>();
  if (piUids.length === 0) return names;

  const { data, error } = await getAdminClient().from("profiles").select("pi_uid, display_name").in("pi_uid", piUids);
  if (error) throw error;
  for (const row of (data ?? []) as { pi_uid: string; display_name: string | null }[]) {
    names.set(row.pi_uid, row.display_name);
  }
  return names;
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

export async function recordTip(input: {
  paymentId: string;
  videoId: string;
  fromPiUid: string;
  amount: number;
}): Promise<void> {
  const { error } = await getAdminClient()
    .from("tips")
    .upsert(
      {
        payment_id: input.paymentId,
        video_id: input.videoId,
        from_pi_uid: input.fromPiUid,
        amount: input.amount,
      },
      { onConflict: "payment_id", ignoreDuplicates: true },
    );
  if (error) throw error;
}

export async function videoExists(videoId: string): Promise<boolean> {
  const { data, error } = await getAdminClient().from("videos").select("id").eq("id", videoId).maybeSingle();
  if (error) throw error;
  return data !== null;
}

export async function getLikedVideoIds(piUid: string, videoIds: string[]): Promise<Set<string>> {
  if (videoIds.length === 0) return new Set();

  const { data, error } = await getAdminClient()
    .from("video_likes")
    .select("video_id")
    .eq("pi_uid", piUid)
    .in("video_id", videoIds);
  if (error) throw error;
  return new Set((data ?? []).map((row) => (row as { video_id: string }).video_id));
}

export async function setVideoLike(
  piUid: string,
  videoId: string,
  liked: boolean,
): Promise<{ liked: boolean; likeCount: number }> {
  const admin = getAdminClient();
  if (liked) {
    const { error } = await admin
      .from("video_likes")
      .upsert({ video_id: videoId, pi_uid: piUid }, { onConflict: "video_id,pi_uid", ignoreDuplicates: true });
    if (error) throw error;
  } else {
    const { error } = await admin.from("video_likes").delete().eq("video_id", videoId).eq("pi_uid", piUid);
    if (error) throw error;
  }

  const { data, error } = await admin.from("videos").select("like_count").eq("id", videoId).single();
  if (error) throw error;
  return { liked, likeCount: (data as { like_count: number }).like_count };
}

export async function listVideoComments(videoId: string): Promise<VideoComment[]> {
  const { data, error } = await getAdminClient()
    .from("video_comments")
    .select(COMMENT_COLUMNS)
    .eq("video_id", videoId)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw error;
  return (data ?? []) as VideoComment[];
}

export async function addVideoComment(user: PiUser, videoId: string, body: string): Promise<VideoComment> {
  const { data, error } = await getAdminClient()
    .from("video_comments")
    .insert({ video_id: videoId, pi_uid: user.uid, username: user.username, body })
    .select(COMMENT_COLUMNS)
    .single();
  if (error) throw error;
  return data as VideoComment;
}
