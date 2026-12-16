import { HttpError } from "./api";
import { getAdminClient } from "./supabase/admin";

export type RateLimitAction = "video_upload" | "creator_tip";

type RateLimitResult = {
  allowed: boolean;
  limit_count: number;
  retry_after_seconds: number;
};

const LIMIT_MESSAGES: Record<RateLimitAction, string> = {
  video_upload: "You've reached the upload limit of 5 videos per hour.",
  creator_tip: "You've reached the tip limit of 10 tips per minute.",
};

export async function enforceRateLimit(action: RateLimitAction, piUid: string, eventId: string): Promise<void> {
  const { data, error } = await getAdminClient().rpc("consume_pitok_rate_limit", {
    p_action: action,
    p_pi_uid: piUid,
    p_event_id: eventId,
  });
  if (error) throw error;

  const result = (Array.isArray(data) ? data[0] : data) as RateLimitResult | null;
  if (!result || typeof result.allowed !== "boolean") {
    throw new Error("The rate-limit service returned an invalid response.");
  }
  if (result.allowed) return;

  const retryAfter = Number.isFinite(result.retry_after_seconds)
    ? Math.max(1, Math.ceil(result.retry_after_seconds))
    : 60;
  throw new HttpError(429, `${LIMIT_MESSAGES[action]} Try again in ${retryAfter} seconds.`, {
    "Retry-After": String(retryAfter),
  });
}
