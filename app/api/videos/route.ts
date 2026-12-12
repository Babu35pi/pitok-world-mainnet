import { NextResponse } from "next/server";
import { HttpError, jsonError, readJsonBody, requireString } from "../../../lib/api";
import { verifyOptionalViewer, verifyPiAccessToken } from "../../../lib/pi-server";
import { getLikedVideoIds, getProfileDisplayNames, toProStatus, upsertProfile } from "../../../lib/pitok-db";
import { getAdminClient } from "../../../lib/supabase/admin";
import { VIDEO_BUCKET, VIDEO_COLUMNS, toPublicVideo, type VideoRow } from "../../../lib/videos";

export const dynamic = "force-dynamic";

const STORED_FILE_NAME = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(mp4|mov|webm)$/;

export async function GET(request: Request) {
  try {
    const viewer = await verifyOptionalViewer(request);
    const { data, error } = await getAdminClient()
      .from("videos")
      .select(VIDEO_COLUMNS)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw error;

    const rows = (data ?? []) as VideoRow[];
    const [ownerNames, likedIds] = await Promise.all([
      getProfileDisplayNames(Array.from(new Set(rows.map((row) => row.owner_pi_uid)))),
      viewer ? getLikedVideoIds(viewer.uid, rows.map((row) => row.id)) : new Set<string>(),
    ]);

    return NextResponse.json({
      videos: rows.map((row) =>
        toPublicVideo(row, {
          ownerDisplayName: ownerNames.get(row.owner_pi_uid) ?? null,
          likedByMe: likedIds.has(row.id),
        }),
      ),
    });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    const body = await readJsonBody(request);
    const user = await verifyPiAccessToken(requireString(body, "accessToken", 4096));
    const title = requireString(body, "title", 120);
    const storagePath = requireString(body, "storagePath", 200);

    const [ownerFolder, fileName, ...extraSegments] = storagePath.split("/");
    if (
      ownerFolder !== user.uid ||
      !fileName ||
      extraSegments.length > 0 ||
      !STORED_FILE_NAME.test(fileName)
    ) {
      throw new HttpError(400, "Invalid upload.");
    }

    const admin = getAdminClient();
    const profile = await upsertProfile(user);

    const { data: uploadedFiles, error: listError } = await admin.storage
      .from(VIDEO_BUCKET)
      .list(user.uid, { search: fileName });
    if (listError) throw listError;
    if (!uploadedFiles?.some((file) => file.name === fileName)) {
      throw new HttpError(400, "The video upload did not finish. Try again.");
    }

    const { data: publicUrl } = admin.storage.from(VIDEO_BUCKET).getPublicUrl(storagePath);
    const { data, error } = await admin
      .from("videos")
      .insert({
        owner_pi_uid: user.uid,
        owner_username: user.username,
        title,
        storage_path: storagePath,
        video_url: publicUrl.publicUrl,
        quality: toProStatus(profile).isPro ? "hd" : "sd",
      })
      .select(VIDEO_COLUMNS)
      .single();
    if (error) {
      if (error.code === "23505") throw new HttpError(409, "This video was already posted.");
      throw error;
    }

    return NextResponse.json(
      toPublicVideo(data as VideoRow, { ownerDisplayName: profile.display_name, likedByMe: false }),
      { status: 201 },
    );
  } catch (error) {
    return jsonError(error);
  }
}
