import { NextResponse } from "next/server";
import { HttpError, jsonError, readJsonBody, requireString, requireUuid } from "../../../../../lib/api";
import { verifyPiAccessToken } from "../../../../../lib/pi-server";
import { upsertProfile } from "../../../../../lib/pitok-db";
import { getAdminClient } from "../../../../../lib/supabase/admin";

export const dynamic = "force-dynamic";

type LikeRow = { is_liked: boolean; total_likes: number };

export async function POST(request: Request, { params }: { params: { id: string } }) {
  try {
    const videoId = requireUuid(params.id);
    const body = await readJsonBody(request);
    const user = await verifyPiAccessToken(requireString(body, "accessToken", 4096));
    await upsertProfile(user);

    const { data, error } = await getAdminClient().rpc("toggle_video_like", {
      p_video_id: videoId,
      p_pi_uid: user.uid,
    });
    if (error) {
      if (error.code === "23503") throw new HttpError(404, "Video not found.");
      throw error;
    }

    const [row] = data as LikeRow[];
    if (!row) throw new HttpError(404, "Video not found.");
    return NextResponse.json({ isLiked: row.is_liked, totalLikes: row.total_likes });
  } catch (error) {
    return jsonError(error);
  }
}
