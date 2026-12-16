import { NextResponse } from "next/server";
import { HttpError, jsonError, readJsonBody, requireString } from "../../../lib/api";
import { verifyPiAccessToken } from "../../../lib/pi-server";
import { getAdminClient } from "../../../lib/supabase/admin";
import { upsertProfile } from "../../../lib/pitok-db";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const REASONS = new Set(["spam", "harassment", "hate", "sexual_content", "violence", "copyright", "minor_safety", "other"]);

export async function POST(request: Request) {
  try {
    const body = await readJsonBody(request);
    const user = await verifyPiAccessToken(requireString(body, "accessToken", 4096));
    const videoId = requireString(body, "videoId", 36);
    const reason = requireString(body, "reason", 40);
    const details = typeof body.details === "string" ? body.details.trim() : "";
    if (!UUID.test(videoId) || !REASONS.has(reason) || details.length > 1000) {
      throw new HttpError(400, "Invalid report details.");
    }
    await upsertProfile(user);
    const { data: video, error: videoError } = await getAdminClient().from("videos").select("id").eq("id", videoId).is("deleted_at", null).maybeSingle();
    if (videoError) throw videoError;
    if (!video) throw new HttpError(404, "Video not found.");
    const { error } = await getAdminClient().from("content_reports").insert({
      reporter_pi_uid: user.uid,
      video_id: videoId,
      reason,
      details,
    });
    if (error?.code === "23505") throw new HttpError(409, "You already reported this video.");
    if (error) throw error;
    return NextResponse.json({ submitted: true }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
