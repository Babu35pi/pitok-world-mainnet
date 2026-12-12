"use client";

import { useEffect, useRef } from "react";
import { Coins, Heart, MessageCircle, Share2, Volume2, VolumeX, type LucideIcon } from "lucide-react";
import type { Messages } from "../lib/i18n";
import type { Video } from "../lib/videos";

type FeedVideoProps = {
  video: Video;
  t: Messages;
  muted: boolean;
  onToggleMute: () => void;
  onLike: () => void;
  onComment: () => void;
  onShare: () => void;
  onTip: () => void;
};

export function FeedVideo({
  video,
  t,
  muted,
  onToggleMute,
  onLike,
  onComment,
  onShare,
  onTip,
}: FeedVideoProps) {
  const slideRef = useRef<HTMLElement>(null);
  const playerRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const slide = slideRef.current;
    const player = playerRef.current;
    if (!slide || !player) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          // Some phones block autoplay until the viewer interacts; the video then stays paused.
          void player.play().catch(() => undefined);
        } else {
          player.pause();
        }
      },
      { threshold: 0.6 },
    );
    observer.observe(slide);
    return () => observer.disconnect();
  }, []);

  const togglePlayback = () => {
    const player = playerRef.current;
    if (!player) return;
    if (player.paused) {
      void player.play().catch(() => undefined);
    } else {
      player.pause();
    }
  };

  const ownerName = video.owner_display_name ?? video.owner_username;

  return (
    <article
      ref={slideRef}
      aria-label={video.title}
      className="relative h-full w-full snap-start snap-always overflow-hidden bg-black"
    >
      <video
        ref={playerRef}
        src={video.video_url}
        className="absolute inset-0 h-full w-full object-contain"
        muted={muted}
        loop
        playsInline
        preload="metadata"
      />
      <button
        type="button"
        aria-label={t.feed.playPause}
        onClick={togglePlayback}
        className="absolute inset-0 z-0"
      />

      <div className="absolute inset-x-0 bottom-0 z-10 bg-background/70 p-4 pr-28">
        <p className="text-xl font-black">{ownerName}</p>
        {ownerName !== video.owner_username && (
          <p className="text-base text-foreground/80">@{video.owner_username}</p>
        )}
        <p className="mt-1 text-lg leading-snug">{video.title}</p>
      </div>

      <div className="absolute bottom-6 right-2 z-10 flex flex-col items-center gap-3">
        <RailButton
          icon={Heart}
          label={t.feed.like}
          count={video.like_count}
          active={video.liked_by_me}
          onClick={onLike}
        />
        <RailButton icon={MessageCircle} label={t.feed.comment} count={video.comment_count} onClick={onComment} />
        <RailButton icon={Share2} label={t.feed.share} onClick={onShare} />
        <RailButton icon={Coins} label={t.feed.tip} onClick={onTip} />
        <RailButton
          icon={muted ? VolumeX : Volume2}
          label={muted ? t.feed.sound : t.feed.mute}
          onClick={onToggleMute}
        />
      </div>
    </article>
  );
}

type RailButtonProps = {
  icon: LucideIcon;
  label: string;
  count?: number;
  active?: boolean;
  onClick: () => void;
};

function RailButton({ icon: Icon, label, count, active = false, onClick }: RailButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active ? true : undefined}
      aria-label={count === undefined ? label : `${label}, ${count}`}
      className="flex w-20 flex-col items-center gap-1 text-base font-bold"
    >
      <span
        className={`flex h-14 w-14 items-center justify-center rounded-full ${
          active ? "bg-accent text-background" : "bg-surface text-foreground"
        }`}
      >
        <Icon size={28} aria-hidden="true" fill={active ? "currentColor" : "none"} />
      </span>
      {count !== undefined && <span>{count}</span>}
      <span>{label}</span>
    </button>
  );
}
