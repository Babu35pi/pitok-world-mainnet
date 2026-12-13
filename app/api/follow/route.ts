import { NextResponse } from "next/server";
import { HttpError, jsonError, readJsonBody, requireString } from "../../../lib/api";
import { verifyPiAccessToken } from "../../../lib/pi-server";
import { upsertProfile } from "../../../lib/pitok-db";
import { getAdminClient } from "../../../lib/supabase/admin";

export async function POST(request: Request) {
  try {
    const body = await readJsonBody(request);
    const user = await verifyPiAccessToken(requireString(body, "accessToken", 4096));
    const targetUid = requireString(body, "targetPiUid", 256);
    if (targetUid === user.uid) throw new HttpError(400, "You cannot follow your own account.");
    await upsertProfile(user);
    const { data: creator, error: creatorError } = await getAdminClient()
      .from("profiles")
      .select("pi_uid")
      .eq("pi_uid", targetUid)
      .maybeSingle();
    if (creatorError) throw creatorError;
    if (!creator) throw new HttpError(404, "Creator not found.");

    const { data, error } = await getAdminClient().rpc("toggle_profile_follow", {
      p_follower_pi_uid: user.uid,
      p_followee_pi_uid: targetUid,
    });
    if (error) throw error;
    const [result] = data as { is_following: boolean }[];
    return NextResponse.json({ isFollowing: result?.is_following ?? false });
  } catch (error) {
    return jsonError(error);
  }
}
