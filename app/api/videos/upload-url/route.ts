import { NextResponse } from "next/server";
import { HttpError, jsonError, readJsonBody, requireString } from "../../../../lib/api";
import { getAdminClient } from "../../../../lib/supabase/admin";
import { verifyPiAccessToken } from "../../../../lib/pi-server";
import { enforceRateLimit } from "../../../../lib/rate-limit";
import { VIDEO_BUCKET, VIDEO_EXTENSIONS } from "../../../../lib/videos";

export async function POST(request: Request) {
  try {
    const body = await readJsonBody(request);
    const user = await verifyPiAccessToken(requireString(body, "accessToken", 4096));
    const extension = VIDEO_EXTENSIONS.get(requireString(body, "contentType", 64));
    if (!extension) {
      throw new HttpError(400, "Upload an MP4, MOV, or WebM video.");
    }

    const path = `${user.uid}/${crypto.randomUUID()}.${extension}`;
    await enforceRateLimit("video_upload", user.uid, path);
    const { data, error } = await getAdminClient().storage.from(VIDEO_BUCKET).createSignedUploadUrl(path);
    if (error) throw error;

    return NextResponse.json({ path: data.path, signedUrl: data.signedUrl });
  } catch (error) {
    return jsonError(error);
  }
}
