export const VIDEOS_FEED_KEY = "/api/videos";
export const VIDEO_BUCKET = "videos";
export const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
export const MAX_VIDEO_TAGS = 5;

export const VIDEO_EXTENSIONS = new Map<string, string>([
  ["video/mp4", "mp4"],
  ["video/quicktime", "mov"],
  ["video/webm", "webm"],
]);

export const VIDEO_MIME_TYPES = Array.from(VIDEO_EXTENSIONS.keys());

export const VIDEO_CATEGORIES = [
  "general",
  "comedy",
  "music",
  "education",
  "sports",
  "food",
  "travel",
  "tech",
] as const;

export type VideoCategory = (typeof VIDEO_CATEGORIES)[number];

export type Video = {
  id: string;
  owner_pi_uid: string;
  owner_username: string;
  title: string;
  video_url: string;
  quality: "sd" | "hd";
  category: VideoCategory;
  tags: string[];
  likes_count: number;
  comments_count: number;
  created_at: string;
};

const TAG_PATTERN = /^[a-z0-9-]{1,30}$/;

export function isVideoCategory(value: unknown): value is VideoCategory {
  return typeof value === "string" && (VIDEO_CATEGORIES as readonly string[]).includes(value);
}

export function parseVideoTags(value: unknown): string[] | null {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > MAX_VIDEO_TAGS) return null;

  const tags = value.map((tag) => (typeof tag === "string" ? tag.trim().toLowerCase().replace(/^#/, "") : ""));
  if (!tags.every((tag) => TAG_PATTERN.test(tag))) return null;
  return Array.from(new Set(tags));
}

export function sanitizeSearchTerm(value: string): string {
  return value.replace(/[%_,()*\\]/g, " ").trim().slice(0, 60);
}
