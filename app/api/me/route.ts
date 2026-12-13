import { NextResponse } from "next/server";
import { HttpError, jsonError, readJsonBody, requireString } from "../../../lib/api";
import { verifyPiAccessToken } from "../../../lib/pi-server";
import { toProStatus, upsertProfile } from "../../../lib/pitok-db";
import { getAdminClient } from "../../../lib/supabase/admin";

export async function POST(request: Request) {
  try {
    const body = await readJsonBody(request);
    const user = await verifyPiAccessToken(requireString(body, "accessToken", 4096));
    let profile = await upsertProfile(user);
    const updates: Record<string, unknown> = {};
    if (body.ageAttested === true && !profile.age_attested_at) updates.age_attested_at = new Date().toISOString();
    if (typeof body.bio === "string") {
      const bio = body.bio.trim();
      if (bio.length > 160) throw new HttpError(400, "Bio must be 160 characters or fewer.");
      updates.bio = bio;
    }
    if (typeof body.notificationsEnabled === "boolean") updates.notifications_enabled = body.notificationsEnabled;
    if (Object.keys(updates).length) {
      const { data, error } = await getAdminClient().from("profiles").update(updates).eq("pi_uid", user.uid).select("pi_uid, username, is_pro, pro_until, age_attested_at, bio, notifications_enabled").single();
      if (error) throw error;
      profile = data;
    }
    return NextResponse.json({
      username: profile.username,
      bio: profile.bio,
      notificationsEnabled: profile.notifications_enabled,
      ageAttested: Boolean(profile.age_attested_at),
      ...toProStatus(profile),
    });
  } catch (error) {
    return jsonError(error);
  }
}
