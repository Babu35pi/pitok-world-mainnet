import { NextResponse } from "next/server";
import { HttpError, jsonError, readJsonBody, requireString, requireUuid } from "../../../../../lib/api";
import { verifyPiAccessToken } from "../../../../../lib/pi-server";
import { upsertProfile } from "../../../../../lib/pitok-db";
import { getAdminClient } from "../../../../../lib/supabase/admin";

export const dynamic = "force-dynamic";

const COMMENT_COLUMNS = "id, username, body, created_at";

type CommentRow = { comment_id: string; comment_created_at: string };

export async function GET(_request: Request, { params }: { params: { id: string } }) {
  try {
    const videoId = requireUuid(params.id);
    const { data, error } = await getAdminClient()
      .from("comments")
      .select(COMMENT_COLUMNS)
      .eq("video_id", videoId)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw error;
    return NextResponse.json({ comments: data });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request, { params }: { params: { id: string } }) {
  try {
    const videoId = requireUuid(params.id);
    const body = await readJsonBody(request);
    const user = await verifyPiAccessToken(requireString(body, "accessToken", 4096));
    const commentBody = requireString(body, "body", 500);
    await upsertProfile(user);

    const { data, error } = await getAdminClient().rpc("add_video_comment", {
      p_video_id: videoId,
      p_pi_uid: user.uid,
      p_username: user.username,
      p_body: commentBody,
    });
    if (error) {
      if (error.code === "23503") throw new HttpError(404, "Video not found.");
      throw error;
    }

    const [row] = data as CommentRow[];
    if (!row) throw new HttpError(500, "Comment could not be saved.");
    return NextResponse.json(
      { id: row.comment_id, username: user.username, body: commentBody, created_at: row.comment_created_at },
      { status: 201 },
    );
  } catch (error) {
    return jsonError(error);
  }
}
