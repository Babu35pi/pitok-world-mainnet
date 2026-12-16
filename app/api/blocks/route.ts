import { NextResponse } from "next/server";
import { HttpError, jsonError, readJsonBody, requireString } from "../../../lib/api";
import { verifyPiAccessToken } from "../../../lib/pi-server";
import { upsertProfile } from "../../../lib/pitok-db";
import { getAdminClient } from "../../../lib/supabase/admin";

export async function POST(request: Request) {
  try {
    const body = await readJsonBody(request);
    const user = await verifyPiAccessToken(requireString(body, "accessToken", 4096));
    const targetPiUid = requireString(body, "targetPiUid", 256);
    const action = body.action;
    if (action !== "block" && action !== "unblock") throw new HttpError(400, "Invalid block action.");
    if (targetPiUid === user.uid) throw new HttpError(400, "You cannot block your own account.");

    await upsertProfile(user);
    const admin = getAdminClient();
    const { data: target, error: targetError } = await admin
      .from("profiles")
      .select("pi_uid")
      .eq("pi_uid", targetPiUid)
      .maybeSingle();
    if (targetError) throw targetError;
    if (!target) throw new HttpError(404, "Creator not found.");

    if (action === "block") {
      const { error } = await admin.from("pitok_user_blocks").upsert(
        { blocker_pi_uid: user.uid, blocked_pi_uid: targetPiUid },
        { onConflict: "blocker_pi_uid,blocked_pi_uid", ignoreDuplicates: true },
      );
      if (error) throw error;
    } else {
      const { error } = await admin
        .from("pitok_user_blocks")
        .delete()
        .eq("blocker_pi_uid", user.uid)
        .eq("blocked_pi_uid", targetPiUid);
      if (error) throw error;
    }

    return NextResponse.json({ blocked: action === "block" });
  } catch (error) {
    return jsonError(error);
  }
}
