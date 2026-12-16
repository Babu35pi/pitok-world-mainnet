import { NextResponse } from "next/server";
import { HttpError, jsonError, readJsonBody, requireString } from "../../../../../lib/api";
import { verifyPiAccessToken } from "../../../../../lib/pi-server";
import { getAdminClient } from "../../../../../lib/supabase/admin";
import { upsertProfile } from "../../../../../lib/pitok-db";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const COMMENT_COLUMNS = "id, username, body, created_at";

export async function GET(_request: Request, { params }: { params: { videoId: string } }) {
  try {
    if (!UUID.test(params.videoId)) throw new HttpError(400, "Invalid video.");
    const admin = getAdminClient();
    const { data: video, error: videoError } = await admin.from("videos").select("id").eq("id", params.videoId).is("deleted_at", null).maybeSingle();
    if (videoError) throw videoError;
    if (!video) throw new HttpError(404, "Video not found.");
    const { data, error } = await admin
      .from("comments")
      .select(COMMENT_COLUMNS)
      .eq("video_id", params.videoId)
      .order("created_at", { ascending: true })
      .limit(100);
    if (error) throw error;
    return NextResponse.json({ comments: data ?? [] });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request, { params }: { params: { videoId: string } }) {
  try {
    if (!UUID.test(params.videoId)) throw new HttpError(400, "Invalid video.");
    const body = await readJsonBody(request);
    const user = await verifyPiAccessToken(requireString(body, "accessToken", 4096));
    const text = requireString(body, "body", 500).trim();
    if (text.length > 500) throw new HttpError(400, "Comments must be 500 characters or fewer.");
    await upsertProfile(user);
    const { data: video, error: videoError } = await getAdminClient().from("videos").select("id").eq("id", params.videoId).is("deleted_at", null).maybeSingle();
    if (videoError) throw videoError;
    if (!video) throw new HttpError(404, "Video not found.");
    const { data, error } = await getAdminClient().rpc("add_video_comment", {
      p_video_id: params.videoId,
      p_pi_uid: user.uid,
      p_username: user.username,
      p_body: text,
    });
    if (error) throw error;
    const [result] = data as { comment_id: string; comment_created_at: string }[];
    if (!result) throw new Error("Comment could not be posted.");
    return NextResponse.json({
      comment: { id: result.comment_id, username: user.username, body: text, created_at: result.comment_created_at },
    }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
