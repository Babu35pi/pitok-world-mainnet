import { NextResponse } from "next/server";
import { HttpError, jsonError, readJsonBody, requireString } from "../../../../lib/api";
import { verifyPiAccessToken } from "../../../../lib/pi-server";
import { getAdminClient } from "../../../../lib/supabase/admin";
import { VIDEO_BUCKET } from "../../../../lib/videos";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const STORED_FILE_NAME = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(mp4|mov|webm)$/i;

export async function DELETE(request: Request, { params }: { params: { videoId: string } }) {
  try {
    if (!UUID.test(params.videoId)) throw new HttpError(400, "Invalid video.");
    const body = await readJsonBody(request);
    const user = await verifyPiAccessToken(requireString(body, "accessToken", 4096));
    const admin = getAdminClient();
    const { data: video, error: videoError } = await admin
      .from("videos")
      .select("id, owner_pi_uid, storage_path, deleted_at")
      .eq("id", params.videoId)
      .maybeSingle();
    if (videoError) throw videoError;
    if (!video || video.owner_pi_uid !== user.uid) throw new HttpError(404, "Video not found.");

    const [ownerFolder, fileName, ...extraSegments] = video.storage_path.split("/");
    if (ownerFolder !== user.uid || !fileName || extraSegments.length > 0 || !STORED_FILE_NAME.test(fileName)) {
      throw new Error("Video storage path failed ownership validation.");
    }

    if (!video.deleted_at) {
      const { error } = await admin
        .from("videos")
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", video.id)
        .eq("owner_pi_uid", user.uid)
        .is("deleted_at", null);
      if (error) throw error;
    }

    const { error: storageError } = await admin.storage.from(VIDEO_BUCKET).remove([video.storage_path]);
    if (storageError) throw storageError;
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return jsonError(error);
  }
}
