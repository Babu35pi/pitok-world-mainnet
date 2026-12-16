import { NextResponse } from "next/server";
import { HttpError, jsonError, readJsonBody, requireString } from "../../../../../lib/api";
import { verifyPiAccessToken } from "../../../../../lib/pi-server";
import { upsertProfile } from "../../../../../lib/pitok-db";
import { getAdminClient } from "../../../../../lib/supabase/admin";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: Request, { params }: { params: { videoId: string } }) {
  try {
    if (!UUID.test(params.videoId)) throw new HttpError(400, "Invalid video.");
    const body = await readJsonBody(request);
    const user = await verifyPiAccessToken(requireString(body, "accessToken", 4096));
    await upsertProfile(user);
    const admin = getAdminClient();
    const { data: video, error: videoError } = await admin.from("videos").select("id").eq("id", params.videoId).is("deleted_at", null).maybeSingle();
    if (videoError) throw videoError;
    if (!video) throw new HttpError(404, "Video not found.");
    const { data, error } = await admin.rpc("toggle_video_like", {
      p_video_id: params.videoId,
      p_pi_uid: user.uid,
    });
    if (error) throw error;
    const [result] = data as { is_liked: boolean; total_likes: number }[];
    if (!result) throw new Error("Like state could not be updated.");
    return NextResponse.json({ isLiked: result.is_liked, totalLikes: result.total_likes });
  } catch (error) {
    return jsonError(error);
  }
}
