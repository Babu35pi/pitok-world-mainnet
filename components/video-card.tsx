"use client";

import { useState, type CSSProperties } from "react";
import { Heart, Maximize, MessageCircle, Pause, Play, Share2, UserCheck, UserPlus, Volume2, VolumeX } from "lucide-react";
import { mutate } from "swr";
import { followUser, likeVideo, meStateKey, useMeState } from "../lib/pitok-data";
import { secondaryButtonStyle } from "../lib/pitok-styles";
import type { Video } from "../lib/videos";
import { CommentSheet } from "./comment-sheet";
import { usePitok } from "./pitok-provider";

type VideoCardProps = {
  video: Video;
};

type LikeOverride = {
  liked: boolean;
  total: number;
};

const actionStyle: CSSProperties = {
  ...secondaryButtonStyle,
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  minWidth: 44,
};

const overlayButtonStyle: CSSProperties = {
  width: 44,
  height: 44,
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  borderRadius: 999,
  border: "none",
  background: "rgba(0, 0, 0, 0.6)",
  color: "#ffffff",
  cursor: "pointer",
};

export function VideoCard({ video }: VideoCardProps) {
  const { session, requireSession, showToast } = usePitok();
  const { data: meState } = useMeState(session?.accessToken ?? null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [likeOverride, setLikeOverride] = useState<LikeOverride | null>(null);
  const [followOverride, setFollowOverride] = useState<boolean | null>(null);
  const [commentDelta, setCommentDelta] = useState(0);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<"like" | "follow" | null>(null);
  const [videoElement, setVideoElement] = useState<HTMLVideoElement | null>(null);

  const isLiked = likeOverride?.liked ?? meState?.likedVideoIds.includes(video.id) ?? false;
  const likeTotal = likeOverride?.total ?? video.likes_count;
  const isFollowing = followOverride ?? meState?.followingPiUids.includes(video.owner_pi_uid) ?? false;
  const isOwnVideo = session?.username === video.owner_username;
  const commentTotal = video.comments_count + commentDelta;

  const togglePlayback = () => {
    if (!videoElement) return;
    if (videoElement.paused) {
      videoElement.play().catch(() => showToast("Playback was blocked by the browser."));
    } else {
      videoElement.pause();
    }
  };

  const enterFullscreen = () => {
    const element = videoElement as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (!element) return;
    if (element.requestFullscreen) {
      element.requestFullscreen().catch(() => showToast("Fullscreen is not available here."));
    } else if (element.webkitEnterFullscreen) {
      element.webkitEnterFullscreen();
    } else {
      showToast("Fullscreen is not available here.");
    }
  };

  const handleLike = async () => {
    setPendingAction("like");
    try {
      const active = await requireSession();
      if (!active) return;
      const result = await likeVideo(video.id, active.accessToken);
      setLikeOverride({ liked: result.isLiked, total: result.totalLikes });
      await mutate(meStateKey(active.accessToken));
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Could not update your like.");
    } finally {
      setPendingAction(null);
    }
  };

  const handleFollow = async () => {
    setPendingAction("follow");
    try {
      const active = await requireSession();
      if (!active) return;
      const nextFollowing = !isFollowing;
      const result = await followUser(video.owner_pi_uid, active.accessToken, nextFollowing);
      setFollowOverride(result.isFollowing);
      await mutate(meStateKey(active.accessToken));
      showToast(result.isFollowing ? `Following @${video.owner_username}` : `Unfollowed @${video.owner_username}`);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Could not update follow.");
    } finally {
      setPendingAction(null);
    }
  };

  const handleShare = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: video.title, text: `${video.title} by @${video.owner_username} on PiTok`, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      showToast("Link copied.");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      showToast("Sharing is not available here.");
    }
  };

  return (
    <article aria-label={video.title} style={{ background: "var(--pitok-surface)", borderRadius: 16, overflow: "hidden" }}>
      <div style={{ position: "relative", background: "#000000" }}>
        <video
          ref={setVideoElement}
          src={video.video_url}
          playsInline
          preload="metadata"
          muted={isMuted}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onEnded={() => setIsPlaying(false)}
          aria-label={`Video: ${video.title}`}
          style={{ width: "100%", display: "block" }}
        />
        <div style={{ position: "absolute", right: 8, bottom: 8, display: "flex", gap: 8 }}>
          <button
            type="button"
            onClick={togglePlayback}
            aria-label={isPlaying ? "Pause video" : "Play video"}
            style={overlayButtonStyle}
          >
            {isPlaying ? <Pause size={20} aria-hidden="true" /> : <Play size={20} aria-hidden="true" />}
          </button>
          <button
            type="button"
            onClick={() => setIsMuted((muted) => !muted)}
            aria-label={isMuted ? "Unmute video" : "Mute video"}
            style={overlayButtonStyle}
          >
            {isMuted ? <VolumeX size={20} aria-hidden="true" /> : <Volume2 size={20} aria-hidden="true" />}
          </button>
          <button type="button" onClick={enterFullscreen} aria-label="Fullscreen" style={overlayButtonStyle}>
            <Maximize size={20} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div style={{ padding: "12px 14px 14px" }}>
        <h3 style={{ fontWeight: 800, fontSize: 16 }}>{video.title}</h3>
        <p style={{ fontSize: 12, color: "var(--pitok-muted)", marginTop: 4 }}>
          @{video.owner_username} · {video.quality === "hd" ? "HD" : "SD"} · {video.category}
        </p>
        {video.tags.length > 0 && (
          <p style={{ fontSize: 12, marginTop: 4 }}>{video.tags.map((tag) => `#${tag}`).join(" ")}</p>
        )}

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
          <button
            type="button"
            onClick={() => void handleLike()}
            disabled={pendingAction !== null}
            aria-pressed={isLiked}
            aria-label={`Like, ${likeTotal} likes`}
            style={actionStyle}
          >
            <Heart size={18} aria-hidden="true" fill={isLiked ? "currentColor" : "none"} />
            <span>{likeTotal}</span>
          </button>
          <button
            type="button"
            onClick={() => setCommentsOpen(true)}
            aria-expanded={commentsOpen}
            aria-label={`Comments, ${commentTotal} comments`}
            style={actionStyle}
          >
            <MessageCircle size={18} aria-hidden="true" />
            <span>{commentTotal}</span>
          </button>
          <button type="button" onClick={() => void handleShare()} aria-label="Share video" style={actionStyle}>
            <Share2 size={18} aria-hidden="true" />
            <span>Share</span>
          </button>
          {!isOwnVideo && (
            <button
              type="button"
              onClick={() => void handleFollow()}
              disabled={pendingAction !== null}
              aria-pressed={isFollowing}
              style={actionStyle}
            >
              {isFollowing ? <UserCheck size={18} aria-hidden="true" /> : <UserPlus size={18} aria-hidden="true" />}
              <span>{isFollowing ? "Following" : "Follow"}</span>
            </button>
          )}
        </div>
      </div>

      {commentsOpen && (
        <CommentSheet
          videoId={video.id}
          onClose={() => setCommentsOpen(false)}
          onPosted={() => setCommentDelta((delta) => delta + 1)}
        />
      )}
    </article>
  );
}
