import { NextResponse } from "next/server";
import { jsonError, readJsonBody, requireString } from "../../../lib/api";
import { verifyPiAccessToken } from "../../../lib/pi-server";
import { getAdminClient } from "../../../lib/supabase/admin";
import { upsertProfile } from "../../../lib/pitok-db";

const VIDEO_COLUMNS = "id, owner_pi_uid, owner_username, title, video_url, quality, category, tags, likes_count, created_at";

export async function POST(request: Request) {
  try {
    const body = await readJsonBody(request);
    const user = await verifyPiAccessToken(requireString(body, "accessToken", 4096));
    const profile = await upsertProfile(user);
    const section = body.section === "liked" ? "liked" : "videos";
    const admin = getAdminClient();
    const [videosResult, likesResult] = await Promise.all([
      admin.from("videos").select(VIDEO_COLUMNS).eq("owner_pi_uid", user.uid).order("created_at", { ascending: false }).limit(100),
      admin.from("video_likes").select("video_id").eq("pi_uid", user.uid).limit(100),
    ]);
    if (videosResult.error) throw videosResult.error;
    if (likesResult.error) throw likesResult.error;
    let videos = videosResult.data ?? [];
    if (section === "liked") {
      const ids = (likesResult.data ?? []).map((row) => row.video_id);
      if (!ids.length) videos = [];
      else {
        const { data, error } = await admin.from("videos").select(VIDEO_COLUMNS).in("id", ids).order("created_at", { ascending: false }).limit(100);
        if (error) throw error;
        videos = data ?? [];
      }
    }
    return NextResponse.json({ profile: { username: profile.username, bio: profile.bio ?? "", notificationsEnabled: profile.notifications_enabled ?? true }, videos });
  } catch (error) {
    return jsonError(error);
  }
}
