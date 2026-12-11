import { NextResponse } from "next/server";
import { jsonError, readJsonBody, requireString } from "../../../../lib/api";
import { verifyPiAccessToken } from "../../../../lib/pi-server";
import { upsertProfile } from "../../../../lib/pitok-db";
import { getAdminClient } from "../../../../lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await readJsonBody(request);
    const user = await verifyPiAccessToken(requireString(body, "accessToken", 4096));
    await upsertProfile(user);

    const admin = getAdminClient();
    const [likes, follows] = await Promise.all([
      admin.from("video_likes").select("video_id").eq("pi_uid", user.uid),
      admin.from("follows").select("followee_pi_uid").eq("follower_pi_uid", user.uid),
    ]);
    if (likes.error) throw likes.error;
    if (follows.error) throw follows.error;

    return NextResponse.json({
      likedVideoIds: (likes.data ?? []).map((row) => row.video_id),
      followingPiUids: (follows.data ?? []).map((row) => row.followee_pi_uid),
    });
  } catch (error) {
    return jsonError(error);
  }
}
