import { NextResponse } from "next/server";
import { jsonError, optionalBoolean, optionalString, readJsonBody, requireString } from "../../../lib/api";
import { verifyPiAccessToken } from "../../../lib/pi-server";
import { toProStatus, upsertProfile } from "../../../lib/pitok-db";
import { getAdminClient } from "../../../lib/supabase/admin";

export const dynamic = "force-dynamic";

const PROFILE_COLUMNS = "pi_uid, username, bio, notifications_enabled, is_pro, pro_until";

type ProfileDetailsRow = {
  username: string;
  bio: string;
  notifications_enabled: boolean;
  is_pro: boolean;
  pro_until: string | null;
};

function toProfileResponse(row: ProfileDetailsRow) {
  return {
    username: row.username,
    bio: row.bio,
    notificationsEnabled: row.notifications_enabled,
    ...toProStatus(row),
  };
}

export async function POST(request: Request) {
  try {
    const body = await readJsonBody(request);
    const user = await verifyPiAccessToken(requireString(body, "accessToken", 4096));
    const bio = optionalString(body, "bio", 280);
    const notificationsEnabled = optionalBoolean(body, "notificationsEnabled");

    await upsertProfile(user);
    const admin = getAdminClient();

    const changes: Record<string, unknown> = {};
    if (bio !== undefined) changes.bio = bio.trim();
    if (notificationsEnabled !== undefined) changes.notifications_enabled = notificationsEnabled;

    if (Object.keys(changes).length > 0) {
      const { error } = await admin.from("profiles").update(changes).eq("pi_uid", user.uid);
      if (error) throw error;
    }

    const { data, error } = await admin.from("profiles").select(PROFILE_COLUMNS).eq("pi_uid", user.uid).single();
    if (error) throw error;
    return NextResponse.json(toProfileResponse(data as ProfileDetailsRow));
  } catch (error) {
    return jsonError(error);
  }
}
