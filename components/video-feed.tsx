"use client";

import useSWR from "swr";
import { fetchVideos } from "../lib/videos-client";
import { VIDEOS_FEED_KEY } from "../lib/videos";

export function VideoFeed() {
  const { data: videos, error, isLoading } = useSWR(VIDEOS_FEED_KEY, fetchVideos);

  return (
    <section
      aria-labelledby="feed-heading"
      style={{ marginTop: "24px", background: "#111", padding: "20px", borderRadius: "20px" }}
    >
      <h2 id="feed-heading" style={{ textAlign: "center", fontSize: "18px", fontWeight: 900 }}>
        Latest videos
      </h2>

      {isLoading && <p style={{ textAlign: "center", fontSize: "13px", marginTop: "12px" }}>Loading videos...</p>}
      {error && (
        <p role="alert" style={{ textAlign: "center", fontSize: "13px", marginTop: "12px" }}>
          Could not load videos. Refresh to try again.
        </p>
      )}
      {videos?.length === 0 && (
        <p style={{ textAlign: "center", fontSize: "13px", marginTop: "12px", opacity: 0.8 }}>
          No videos yet. Be the first to post.
        </p>
      )}

      <ul style={{ listStyle: "none", padding: 0, margin: "16px 0 0", display: "grid", gap: "16px" }}>
        {videos?.map((video) => (
          <li key={video.id} style={{ background: "#000", borderRadius: "16px", overflow: "hidden" }}>
            <video
              src={video.video_url}
              controls
              playsInline
              preload="metadata"
              aria-label={video.title}
              style={{ width: "100%", display: "block" }}
            />
            <div style={{ padding: "12px 14px" }}>
              <p style={{ fontWeight: 800 }}>{video.title}</p>
              <p style={{ fontSize: "12px", opacity: 0.7, marginTop: "4px" }}>
                @{video.owner_username} · {video.quality === "hd" ? "HD" : "SD"}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
