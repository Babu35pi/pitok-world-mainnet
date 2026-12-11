"use client";

import useSWR from "swr";
import { fetchVideos } from "../lib/videos-client";
import { VIDEOS_FEED_KEY, type Video } from "../lib/videos";
import { mutedTextStyle } from "../lib/pitok-styles";
import { VideoCard } from "./video-card";

type VideoListProps = {
  videos: Video[] | undefined;
  isLoading: boolean;
  error: unknown;
  emptyMessage: string;
};

export function VideoList({ videos, isLoading, error, emptyMessage }: VideoListProps) {
  if (isLoading) {
    return <p role="status" style={{ ...mutedTextStyle, textAlign: "center" }}>Loading videos...</p>;
  }
  if (error) {
    return (
      <p role="alert" style={{ ...mutedTextStyle, textAlign: "center" }}>
        Could not load videos. Refresh to try again.
      </p>
    );
  }
  if (!videos || videos.length === 0) {
    return <p style={{ ...mutedTextStyle, textAlign: "center" }}>{emptyMessage}</p>;
  }
  return (
    <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 16 }}>
      {videos.map((video) => (
        <li key={video.id}>
          <VideoCard video={video} />
        </li>
      ))}
    </ul>
  );
}

export function VideoFeed() {
  const { data: videos, error, isLoading } = useSWR(VIDEOS_FEED_KEY, fetchVideos);

  return (
    <section aria-labelledby="feed-heading" style={{ display: "grid", gap: 12 }}>
      <h2 id="feed-heading" style={{ fontSize: 18, fontWeight: 900 }}>
        Latest videos
      </h2>
      <VideoList
        videos={videos}
        isLoading={isLoading}
        error={error}
        emptyMessage="No videos yet. Be the first to post."
      />
    </section>
  );
}
