export const VIDEOS_FEED_KEY = "/api/videos";
export const VIDEO_BUCKET = "videos";
export const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
export const MAX_CAPTION_LENGTH = 120;
export const MAX_COMMENT_LENGTH = 300;

export const VIDEO_EXTENSIONS = new Map<string, string>([
  ["video/mp4", "mp4"],
  ["video/quicktime", "mov"],
  ["video/webm", "webm"],
]);

export const VIDEO_MIME_TYPES = Array.from(VIDEO_EXTENSIONS.keys());

export const VIDEO_COLUMNS =
  "id, owner_pi_uid, owner_username, title, video_url, quality, created_at, like_count, comment_count";

const VIDEO_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isVideoId(value: string): boolean {
  return VIDEO_ID_PATTERN.test(value);
}

export type VideoRow = {
  id: string;
  owner_pi_uid: string;
  owner_username: string;
  title: string;
  video_url: string;
  quality: "sd" | "hd";
  created_at: string;
  like_count: number;
  comment_count: number;
};

export type Video = {
  id: string;
  owner_username: string;
  owner_display_name: string | null;
  title: string;
  video_url: string;
  quality: "sd" | "hd";
  created_at: string;
  like_count: number;
  comment_count: number;
  liked_by_me: boolean;
};

export type VideoComment = {
  id: string;
  username: string;
  body: string;
  created_at: string;
};

export function toPublicVideo(
  row: VideoRow,
  viewer: { ownerDisplayName: string | null; likedByMe: boolean },
): Video {
  return {
    id: row.id,
    owner_username: row.owner_username,
    owner_display_name: viewer.ownerDisplayName,
    title: row.title,
    video_url: row.video_url,
    quality: row.quality,
    created_at: row.created_at,
    like_count: row.like_count,
    comment_count: row.comment_count,
    liked_by_me: viewer.likedByMe,
  };
}
