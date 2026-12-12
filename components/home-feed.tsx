"use client";

import { useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import { CommentsSheet } from "./comments-sheet";
import { FeedVideo } from "./feed-video";
import { LanguageToggle } from "./language-toggle";
import { errorText } from "../lib/errors";
import type { Lang, Messages } from "../lib/i18n";
import { PaymentCancelledError, tipVideo, type PiSession } from "../lib/pi-client";
import { fetchVideos, setVideoLike } from "../lib/videos-client";
import { VIDEOS_FEED_KEY, type Video } from "../lib/videos";

type FeedKey = readonly [string, string | null];

const loadFeed = ([url, accessToken]: FeedKey) => fetchVideos(url, accessToken);

const isFeedKey = (key: unknown) => Array.isArray(key) && key[0] === VIDEOS_FEED_KEY;

type HomeFeedProps = {
  t: Messages;
  lang: Lang;
  onLanguageChange: (lang: Lang) => void;
  session: PiSession | null;
  isLoggingIn: boolean;
  ensureSession: () => Promise<PiSession | null>;
  notify: (message: string) => void;
};

export function HomeFeed({
  t,
  lang,
  onLanguageChange,
  session,
  isLoggingIn,
  ensureSession,
  notify,
}: HomeFeedProps) {
  const feedKey: FeedKey = [VIDEOS_FEED_KEY, session?.accessToken ?? null];
  const { data: videos, error, isLoading } = useSWR(feedKey, loadFeed);
  const { mutate: globalMutate } = useSWRConfig();
  const [isMuted, setIsMuted] = useState(true);
  const [openCommentsId, setOpenCommentsId] = useState<string | null>(null);
  const openVideo = videos?.find((video) => video.id === openCommentsId) ?? null;

  const updateVideo = (videoId: string, change: (video: Video) => Partial<Video>) =>
    globalMutate(
      isFeedKey,
      (current: Video[] | undefined) =>
        current?.map((video) => (video.id === videoId ? { ...video, ...change(video) } : video)),
      { revalidate: false },
    );

  const toggleLike = async (video: Video) => {
    const active = await ensureSession();
    if (!active) return;

    const liked = !video.liked_by_me;
    void updateVideo(video.id, () => ({
      liked_by_me: liked,
      like_count: video.like_count + (liked ? 1 : -1),
    }));
    try {
      const result = await setVideoLike(active.accessToken, video.id, liked);
      void updateVideo(video.id, () => ({ liked_by_me: result.liked, like_count: result.likeCount }));
    } catch (likeError) {
      notify(errorText(likeError));
      void globalMutate(isFeedKey);
    }
  };

  const sendTip = async (video: Video) => {
    const active = await ensureSession();
    if (!active) return;

    notify(t.feed.tipSending);
    try {
      await tipVideo(active.accessToken, video.id);
      notify(t.feed.tipSent);
    } catch (tipError) {
      notify(
        tipError instanceof PaymentCancelledError
          ? t.paymentCancelled
          : `${t.feed.tipFailed}: ${errorText(tipError)}`,
      );
    }
  };

  const shareVideo = async (video: Video) => {
    const shareData = { title: `${video.title} | PiTok`, url: window.location.origin };
    try {
      if (typeof navigator.share === "function") {
        await navigator.share(shareData);
        return;
      }
      await navigator.clipboard.writeText(shareData.url);
      notify(t.feed.linkCopied);
    } catch (shareError) {
      if (shareError instanceof DOMException && shareError.name === "AbortError") return;
      notify(t.feed.shareFailed);
    }
  };

  return (
    <>
      <header className="absolute inset-x-0 top-0 z-20 flex flex-wrap items-center justify-between gap-2 bg-background/80 p-3">
        <h1 className="text-2xl font-black">{t.brand}</h1>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <LanguageToggle lang={lang} label={t.languageLabel} onChange={onLanguageChange} />
          {session ? (
            <p className="flex min-h-11 items-center rounded-full bg-surface px-4 text-base font-bold">
              @{session.username}
            </p>
          ) : (
            <button
              type="button"
              onClick={() => void ensureSession()}
              disabled={isLoggingIn}
              className="min-h-11 rounded-full bg-primary px-4 text-base font-black text-foreground disabled:opacity-60"
            >
              {isLoggingIn ? t.loggingIn : t.logIn}
            </button>
          )}
        </div>
      </header>

      <section
        aria-label={t.tabs.home}
        className="absolute inset-0 snap-y snap-mandatory overflow-y-auto overscroll-contain"
      >
        {isLoading && <p className="flex h-full items-center justify-center text-xl">{t.feed.loading}</p>}
        {error && (
          <p role="alert" className="flex h-full items-center justify-center p-6 text-center text-xl">
            {t.feed.error}
          </p>
        )}
        {videos?.length === 0 && (
          <p className="flex h-full items-center justify-center p-6 text-center text-xl">{t.feed.empty}</p>
        )}
        {videos?.map((video) => (
          <FeedVideo
            key={video.id}
            video={video}
            t={t}
            muted={isMuted}
            onToggleMute={() => setIsMuted((current) => !current)}
            onLike={() => void toggleLike(video)}
            onComment={() => setOpenCommentsId(video.id)}
            onShare={() => void shareVideo(video)}
            onTip={() => void sendTip(video)}
          />
        ))}
      </section>

      {openVideo && (
        <CommentsSheet
          key={openVideo.id}
          videoId={openVideo.id}
          t={t}
          ensureSession={ensureSession}
          notify={notify}
          onCountChange={(delta) =>
            void updateVideo(openVideo.id, (video) => ({ comment_count: video.comment_count + delta }))
          }
          onClose={() => setOpenCommentsId(null)}
        />
      )}
    </>
  );
}
