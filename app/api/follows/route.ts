import { NextResponse } from "next/server";
import { HttpError, jsonError, readJsonBody, requireString } from "../../../lib/api";
import { verifyPiAccessToken } from "../../../lib/pi-server";
import { upsertProfile } from "../../../lib/pitok-db";
import { getAdminClient } from "../../../lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await readJsonBody(request);
    const user = await verifyPiAccessToken(requireString(body, "accessToken", 4096));
    const followeePiUid = requireString(body, "followeePiUid", 64);
    const follow = body.follow;
    if (typeof follow !== "boolean") throw new HttpError(400, "Invalid follow.");
    if (followeePiUid === user.uid) throw new HttpError(400, "You cannot follow yourself.");

    await upsertProfile(user);
    const admin = getAdminClient();

    if (follow) {
      const { error } = await admin.from("follows").upsert(
        { follower_pi_uid: user.uid, followee_pi_uid: followeePiUid },
        { onConflict: "follower_pi_uid,followee_pi_uid", ignoreDuplicates: true },
      );
      if (error) {
        if (error.code === "23503") throw new HttpError(404, "User not found.");
        throw error;
      }
    } else {
      const { error } = await admin
        .from("follows")
        .delete()
        .eq("follower_pi_uid", user.uid)
        .eq("followee_pi_uid", followeePiUid);
      if (error) throw error;
    }

    return NextResponse.json({ isFollowing: follow });
  } catch (error) {
    return jsonError(error);
  }
}
