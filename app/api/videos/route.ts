import { NextResponse } from "next/server";
import { HttpError, jsonError, readJsonBody, requireString } from "../../../lib/api";
import { verifyPiAccessToken } from "../../../lib/pi-server";
import { toProStatus, upsertProfile } from "../../../lib/pitok-db";
import { getAdminClient } from "../../../lib/supabase/admin";
import {
  VIDEO_BUCKET,
  isVideoCategory,
  parseVideoTags,
  sanitizeSearchTerm,
} from "../../../lib/videos";

export const dynamic = "force-dynamic";

const VIDEO_FEED_COLUMNS =
  "id, owner_pi_uid, owner_username, title, video_url, quality, category, tags, likes_count, comments_count, created_at";
const STORED_FILE_NAME = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(mp4|mov|webm)$/;

export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    let query = getAdminClient()
      .from("videos")
      .select(VIDEO_FEED_COLUMNS)
      .order("created_at", { ascending: false })
      .limit(50);

    const search = sanitizeSearchTerm(params.get("q") ?? "");
    if (search) {
      query = query.ilike("title", `%${search}%`);
    }

    const category = params.get("category");
    if (category) {
      if (!isVideoCategory(category)) throw new HttpError(400, "Unknown category.");
      query = query.eq("category", category);
    }

    const tag = params.get("tag");
    if (tag) {
      const [normalizedTag] = parseVideoTags([tag]) ?? [];
      if (!normalizedTag) throw new HttpError(400, "Unknown tag.");
      query = query.contains("tags", [normalizedTag]);
    }

    const { data, error } = await query;
    if (error) throw error;
    return NextResponse.json({ videos: data });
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

    const category = body.category ?? "general";
    if (!isVideoCategory(category)) throw new HttpError(400, "Invalid category.");
    const tags = parseVideoTags(body.tags);
    if (tags === null) throw new HttpError(400, "Invalid tags.");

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
        category,
        tags,
      })
      .select(VIDEO_FEED_COLUMNS)
      .single();
    if (error) {
      if (error.code === "23505") throw new HttpError(409, "This video was already posted.");
      throw error;
    }

    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
