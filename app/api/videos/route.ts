import { NextResponse } from "next/server";
import { HttpError, jsonError, readJsonBody, requireString } from "../../../lib/api";
import { verifyPiAccessToken } from "../../../lib/pi-server";
import { toProStatus, upsertProfile } from "../../../lib/pitok-db";
import { getAdminClient } from "../../../lib/supabase/admin";
import { VIDEO_BUCKET, VIDEO_CATEGORIES } from "../../../lib/videos";

export const dynamic = "force-dynamic";

const VIDEO_FEED_COLUMNS = "id, owner_pi_uid, owner_username, title, video_url, quality, category, tags, likes_count, created_at";
const STORED_FILE_NAME = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(mp4|mov|webm)$/;

export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    const category = params.get("category");
    const sort = params.get("sort") === "trending" ? "trending" : "recent";
    const search = (params.get("q") ?? "").trim().slice(0, 80).replace(/[\\%_]/g, " ");
    const tagSearch = search.replace(/^#/, "").toLowerCase();
    if (category && !VIDEO_CATEGORIES.includes(category as (typeof VIDEO_CATEGORIES)[number])) {
      throw new HttpError(400, "Unknown video category.");
    }
    const admin = getAdminClient();
    const authorization = request.headers.get("authorization");
    let blockedUids = new Set<string>();
    if (authorization) {
      const match = /^Bearer\s+(.+)$/i.exec(authorization);
      if (!match) throw new HttpError(401, "Invalid Pi session.");
      const user = await verifyPiAccessToken(match[1].trim());
      const { data, error } = await admin.from("pitok_user_blocks").select("blocked_pi_uid").eq("blocker_pi_uid", user.uid);
      if (error) throw error;
      blockedUids = new Set((data ?? []).map((row) => row.blocked_pi_uid));
    }
    const now = new Date().toISOString();
    const { data: promotions, error: promotionError } = await admin.from("video_promotions")
      .select("video_id, starts_at, created_at")
      .eq("status", "active")
      .lte("starts_at", now)
      .gt("ends_at", now)
      .order("starts_at", { ascending: false })
      .limit(50);
    if (promotionError) throw promotionError;
    const featuredIds = Array.from(new Set((promotions ?? []).map((promotion) => promotion.video_id)));

    let regularQuery = admin.from("videos").select(VIDEO_FEED_COLUMNS).is("deleted_at", null);
    if (category) regularQuery = regularQuery.eq("category", category);
    if (search) {
      if (/^[\\p{L}\\p{N}-]{1,24}$/u.test(tagSearch)) regularQuery = regularQuery.or(`title.ilike.%${search}%,tags.cs.{${tagSearch}}`);
      else regularQuery = regularQuery.ilike("title", `%${search}%`);
    }
    regularQuery = sort === "trending"
      ? regularQuery.order("likes_count", { ascending: false }).order("created_at", { ascending: false })
      : regularQuery.order("created_at", { ascending: false });

    let featuredQuery = admin.from("videos").select(VIDEO_FEED_COLUMNS).is("deleted_at", null).in("id", featuredIds.length ? featuredIds : ["00000000-0000-0000-0000-000000000000"]);
    if (category) featuredQuery = featuredQuery.eq("category", category);
    if (search) {
      if (/^[\\p{L}\\p{N}-]{1,24}$/u.test(tagSearch)) featuredQuery = featuredQuery.or(`title.ilike.%${search}%,tags.cs.{${tagSearch}}`);
      else featuredQuery = featuredQuery.ilike("title", `%${search}%`);
    }
    const [{ data: regular, error }, { data: featured, error: featuredError }] = await Promise.all([regularQuery.limit(100), featuredQuery]);
    if (error) throw error;
    if (featuredError) throw featuredError;
    const featuredOrder = new Map(featuredIds.map((id, index) => [id, index]));
    const orderedFeatured = (featured ?? []).filter((video) => !blockedUids.has(video.owner_pi_uid)).sort((a, b) => (featuredOrder.get(a.id) ?? 0) - (featuredOrder.get(b.id) ?? 0));
    const featuredSet = new Set(orderedFeatured.map((video) => video.id));
    const visibleRegular = (regular ?? []).filter((video) => !blockedUids.has(video.owner_pi_uid) && !featuredSet.has(video.id));
    return NextResponse.json({ videos: [...orderedFeatured, ...visibleRegular].slice(0, 50) });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  try {
    const body = await readJsonBody(request);
    const user = await verifyPiAccessToken(requireString(body, "accessToken", 4096));
    const title = requireString(body, "title", 120).trim();
    const storagePath = requireString(body, "storagePath", 200);
    const category = typeof body.category === "string" ? body.category : "other";
    const rawTags = typeof body.tags === "string" ? body.tags : "";
    const tags = Array.from(new Set(rawTags.split(",").map((tag) => tag.trim().toLowerCase()).filter(Boolean))).slice(0, 8);
    if (!VIDEO_CATEGORIES.includes(category as (typeof VIDEO_CATEGORIES)[number]) || tags.some((tag) => tag.length > 24 || !/^[\p{L}\p{N}-]+$/u.test(tag))) {
      throw new HttpError(400, "Choose a supported category and use short, plain-text tags.");
    }

    const [ownerFolder, fileName, ...extraSegments] = storagePath.split("/");
    if (ownerFolder !== user.uid || !fileName || extraSegments.length > 0 || !STORED_FILE_NAME.test(fileName)) {
      throw new HttpError(400, "Invalid upload.");
    }

    const admin = getAdminClient();
    const profile = await upsertProfile(user);
    if (!profile.age_attested_at) throw new HttpError(403, "Confirm that you meet the legal age requirement before posting.");
    const { data: uploadedFiles, error: listError } = await admin.storage.from(VIDEO_BUCKET).list(user.uid, { search: fileName });
    if (listError) throw listError;
    if (!uploadedFiles?.some((file) => file.name === fileName)) throw new HttpError(400, "The video upload did not finish. Try again.");

    const { data: publicUrl } = admin.storage.from(VIDEO_BUCKET).getPublicUrl(storagePath);
    const { data, error } = await admin.from("videos").insert({
      owner_pi_uid: user.uid,
      owner_username: user.username,
      title,
      storage_path: storagePath,
      video_url: publicUrl.publicUrl,
      quality: toProStatus(profile).isPro ? "hd" : "sd",
      category,
      tags,
    }).select(VIDEO_FEED_COLUMNS).single();
    if (error) {
      if (error.code === "23505") throw new HttpError(409, "This video was already posted.");
      throw error;
    }
    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
