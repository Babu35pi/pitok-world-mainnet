export const VIDEOS_FEED_KEY = "/api/videos";
export const VIDEO_BUCKET = "videos";
export const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
export const VIDEO_CATEGORIES = ["art", "comedy", "education", "gaming", "music", "sports", "technology", "other"] as const;

export const VIDEO_EXTENSIONS = new Map<string, string>([
  ["video/mp4", "mp4"],
  ["video/quicktime", "mov"],
  ["video/webm", "webm"],
]);

export const VIDEO_MIME_TYPES = Array.from(VIDEO_EXTENSIONS.keys());

export type Video = {
  id: string;
  owner_pi_uid: string;
  owner_username: string;
  title: string;
  video_url: string;
  quality: "sd" | "hd";
  category: (typeof VIDEO_CATEGORIES)[number];
  tags: string[];
  likes_count: number;
  created_at: string;
};
