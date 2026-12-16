"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import useSWR, { mutate } from "swr";
import { Ban, Heart, MessageCircle, MoreHorizontal, Radio, Share2, Sparkles, UserRoundPlus } from "lucide-react";
import { payForCreator, PaymentCancelledError, type PiSession } from "../lib/pi-client";
import { CANONICAL_SITE_URL } from "../lib/site-url";
import type { Video } from "../lib/videos";
import { postJson, fetchVideos } from "../lib/videos-client";
import { VIDEOS_FEED_KEY } from "../lib/videos";

type FeedSort = "recent" | "trending";
type Props = {
  accessToken: string | null;
  sort: FeedSort;
  category: string | null;
  search: string;
  language: "en" | "sw";
  onRequireAuth: () => Promise<PiSession | null>;
  onMessage: (message: string) => void;
};

type CommentItem = { id: string; username: string; body: string; created_at: string };
type CommentsResponse = { comments: CommentItem[] };

async function fetchComments(url: string): Promise<CommentItem[]> {
  const response = await fetch(url);
  if (!response.ok) throw new Error("Could not load comments.");
  return ((await response.json()) as CommentsResponse).comments;
}

const categoryLabels: Record<string, string> = {
  art: "Art", comedy: "Comedy", education: "Education", gaming: "Gaming",
  music: "Music", sports: "Sports", technology: "Technology", other: "Other",
};

export function VideoFeed({ accessToken, sort, category, search, language, onRequireAuth, onMessage }: Props) {
  const params = new URLSearchParams({ sort });
  if (category) params.set("category", category);
  if (search.trim()) params.set("q", search.trim());
  const key = [`${VIDEOS_FEED_KEY}?${params.toString()}`, accessToken] as const;
  const { data: videos, error, isLoading } = useSWR(key, ([url, token]) => fetchVideos(url, token));

  return (
    <section className="feed-column" aria-labelledby="feed-heading">
      <div className="feed-heading-row">
        <div>
          <p className="eyebrow">{language === "sw" ? "VIDEO MPYA ZA WABUNIFU" : "FRESH FROM CREATORS"}</p>
          <h2 id="feed-heading">{language === "sw" ? "Kwa ajili yako" : "For you"}</h2>
        </div>
        <span className="feed-live"><Radio size={18} aria-hidden="true" /> {language === "sw" ? "VIDEO" : "VIDEOS"}</span>
      </div>
      {isLoading && <p className="empty-state">{language === "sw" ? "Inapakia video…" : "Loading videos…"}</p>}
      {error && <p className="empty-state" role="alert">{language === "sw" ? "Video hazijapakiwa. Jaribu tena." : "Could not load videos. Refresh to try again."}</p>}
      {!isLoading && !error && videos?.length === 0 && <p className="empty-state">{language === "sw" ? "Hakuna video bado. Kuwa wa kwanza kuchapisha." : "No videos yet. Be the first to post."}</p>}
      <div className="video-list">
        {videos?.map((video) => (
          <VideoCard key={video.id} video={video} accessToken={accessToken} language={language} onRequireAuth={onRequireAuth} onMessage={onMessage} />
        ))}
      </div>
    </section>
  );
}

function VideoCard({ video, accessToken, language, onRequireAuth, onMessage }: {
  video: Video;
  accessToken: string | null;
  language: "en" | "sw";
  onRequireAuth: () => Promise<PiSession | null>;
  onMessage: (message: string) => void;
}) {
  const [likes, setLikes] = useState(video.likes_count ?? 0);
  const [liked, setLiked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [tipAmount, setTipAmount] = useState(0.5);
  const videoRef = useRef<HTMLVideoElement>(null);
  const date = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(new Date(video.created_at));

  useEffect(() => {
    const element = videoRef.current;
    if (!element) return;
    if (!("IntersectionObserver" in window)) {
      element.preload = "metadata";
      void element.play().catch(() => undefined);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        element.preload = "metadata";
        void element.play().catch(() => undefined);
      } else {
        element.pause();
      }
    }, { threshold: 0.6 });
    observer.observe(element);
    return () => observer.disconnect();
  }, [video.video_url]);

  const like = async () => {
    if (busy) return;
    const session = accessToken ? { accessToken } : await onRequireAuth();
    if (!session) return;
    setBusy(true);
    try {
      const result = await postJson<{ isLiked: boolean; totalLikes: number }>(`/api/videos/${video.id}/like`, { accessToken: session.accessToken });
      setLiked(result.isLiked);
      setLikes(result.totalLikes);
    } catch (error) {
      onMessage(error instanceof Error ? error.message : "Could not update your like.");
    } finally {
      setBusy(false);
    }
  };

  const follow = async () => {
    const session = accessToken ? { accessToken } : await onRequireAuth();
    if (!session) return;
    try {
      const result = await postJson<{ isFollowing: boolean }>("/api/follow", { accessToken: session.accessToken, targetPiUid: video.owner_pi_uid });
      onMessage(result.isFollowing ? `Following @${video.owner_username}.` : `Unfollowed @${video.owner_username}.`);
    } catch (error) {
      onMessage(error instanceof Error ? error.message : "Could not update your follow.");
    }
  };

  const creatorPayment = async (product: "tip" | "feature", amount = product === "tip" ? tipAmount : 1) => {
    const session = accessToken ? { accessToken } : await onRequireAuth();
    if (!session) return;
    try {
      const result = await payForCreator(session.accessToken, video.id, product, amount);
      if (result.status === "completed") {
        onMessage(product === "tip" ? "Tip received. Creator earnings were recorded." : "Feature payment recorded. Placement is pending moderation review.");
        await mutate((key) => Array.isArray(key) && typeof key[0] === "string" && key[0].startsWith(VIDEOS_FEED_KEY));
      }
    } catch (error) {
      if (error instanceof PaymentCancelledError) onMessage("Pi payment cancelled.");
      else onMessage(error instanceof Error ? error.message : "Payment could not be completed.");
    }
  };

  const blockCreator = async () => {
    const session = accessToken ? { accessToken } : await onRequireAuth();
    if (!session) return;
    try {
      await postJson("/api/blocks", { accessToken: session.accessToken, action: "block", targetPiUid: video.owner_pi_uid });
      onMessage(language === "sw" ? `Umemzuia @${video.owner_username}; video zake zimefichwa.` : `Blocked @${video.owner_username}. Their videos are hidden from your feed.`);
      await mutate((key) => Array.isArray(key) && typeof key[0] === "string" && key[0].startsWith(VIDEOS_FEED_KEY));
    } catch (error) {
      onMessage(error instanceof Error ? error.message : "Could not block this creator.");
    }
  };

  const share = async () => {
    const shareUrl = new URL("/", CANONICAL_SITE_URL);
    shareUrl.searchParams.set("video", video.id);
    const url = shareUrl.toString();
    try {
      if (navigator.share) await navigator.share({ title: video.title, url });
      else if (navigator.clipboard) { await navigator.clipboard.writeText(url); onMessage("Video link copied."); }
      else onMessage(url);
    } catch (error) {
      if (error instanceof Error && error.name !== "AbortError") onMessage("Could not share this video.");
    }
  };

  return (
    <article className="video-card">
      <div className="video-stage">
        <video ref={videoRef} src={video.video_url} controls muted loop playsInline preload="none" aria-label={`Video: ${video.title}`} />
        <span className="video-quality">{video.quality.toUpperCase()}</span>
      </div>
      <div className="video-content">
        <div className="video-meta-row">
          <span className="category-tag">{categoryLabels[video.category] ?? "Other"}</span>
          <time className="video-date" dateTime={video.created_at}>{date}</time>
        </div>
        <h3>{video.title}</h3>
        <div className="creator-row">
          <div className="creator-avatar" aria-hidden="true">{video.owner_username.slice(0, 1).toUpperCase()}</div>
          <span className="creator-name">@{video.owner_username}</span>
          {video.quality === "hd" && <span className="pro-badge">PRO</span>}
          <button className="icon-button follow-button" type="button" aria-label={language === "sw" ? `Fuata ${video.owner_username}` : `Follow ${video.owner_username}`} onClick={() => void follow()}><UserRoundPlus size={18} aria-hidden="true" /><span>{language === "sw" ? "Fuata" : "Follow"}</span></button>
        </div>
        {video.tags?.length > 0 && <div className="tag-row">{video.tags.map((tag) => <span key={tag}>#{tag}</span>)}</div>}
        <div className="action-row" aria-label={language === "sw" ? "Vitendo vya video" : "Video actions"}>
          <button className={`action-button${liked ? " is-liked" : ""}`} type="button" onClick={() => void like()} disabled={busy} aria-pressed={liked}>
            <Heart size={22} aria-hidden="true" /> <span>{language === "sw" ? "Penda" : "Like"} · {likes}</span>
          </button>
          <button className="action-button" type="button" onClick={() => { const comments = document.getElementById(`comments-${video.id}`); const toggle = comments?.querySelector<HTMLButtonElement>(".comments-toggle"); if (toggle?.getAttribute("aria-expanded") !== "true") toggle?.click(); comments?.scrollIntoView({ behavior: "smooth", block: "center" }); }}>
            <MessageCircle size={22} aria-hidden="true" /> <span>{language === "sw" ? "Maoni" : "Comment"}</span>
          </button>
          <button className="action-button" type="button" onClick={() => void share()}><Share2 size={22} aria-hidden="true" /><span>{language === "sw" ? "Shiriki" : "Share"}</span></button>
          <button className="action-button tip-action" type="button" onClick={() => void creatorPayment("tip", 0.1)}><Sparkles size={22} aria-hidden="true" /><span>{language === "sw" ? "Tuma 0.1 Pi" : "Tip 0.1 Pi"}</span></button>
          <details className="more-menu">
            <summary className="action-button more-summary" aria-label={language === "sw" ? "Vitendo zaidi" : "More video actions"}><MoreHorizontal size={22} aria-hidden="true" /></summary>
            <div className="menu-panel">
              <label className="menu-label" htmlFor={`tip-amount-${video.id}`}>{language === "sw" ? "Msaada wa ziada" : "Choose a tip amount"}</label>
              <div className="tip-controls"><select id={`tip-amount-${video.id}`} className="text-field" value={tipAmount} onChange={(event) => setTipAmount(Number(event.target.value))}><option value={0.1}>0.1 Pi</option><option value={0.5}>0.5 Pi</option><option value={1}>1 Pi</option></select><button type="button" onClick={() => void creatorPayment("tip", tipAmount)}>{language === "sw" ? "Tuma" : "Tip"}</button></div>
              <button type="button" onClick={() => void creatorPayment("feature", 1)}><Sparkles size={18} aria-hidden="true" /> {language === "sw" ? "Tangaza · 1 Pi" : "Feature for 24h · 1 Pi"}</button>
              <button type="button" onClick={() => void blockCreator()}><Ban size={18} aria-hidden="true" /> {language === "sw" ? `Zuia @${video.owner_username}` : `Block @${video.owner_username}`}</button>
              <ReportForm videoId={video.id} accessToken={accessToken} onRequireAuth={onRequireAuth} onMessage={onMessage} />
            </div>
          </details>
        </div>
        <Comments videoId={video.id} accessToken={accessToken} language={language} onRequireAuth={onRequireAuth} onMessage={onMessage} />
      </div>
    </article>
  );
}

function Comments({ videoId, accessToken, language, onRequireAuth, onMessage }: {
  videoId: string; accessToken: string | null; language: "en" | "sw"; onRequireAuth: () => Promise<PiSession | null>; onMessage: (message: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const key = open ? `/api/videos/${videoId}/comments` : null;
  const { data: comments, mutate: refreshComments } = useSWR(key, fetchComments);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!body.trim() || sending) return;
    const session = accessToken ? { accessToken } : await onRequireAuth();
    if (!session) return;
    setSending(true);
    try {
      const result = await postJson<{ comment: CommentItem }>(`/api/videos/${videoId}/comments`, { accessToken: session.accessToken, body: body.trim() });
      await refreshComments((current = []) => [...current, result.comment], { revalidate: false });
      setBody("");
    } catch (error) {
      onMessage(error instanceof Error ? error.message : "Could not post your comment.");
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="comments" id={`comments-${videoId}`} aria-label="Video discussion">
      <button className="comments-toggle" type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? (language === "sw" ? "Ficha maoni" : "Hide comments") : (language === "sw" ? "Fungua maoni" : "View comments")}<span>{comments?.length ?? ""}</span>
      </button>
      {open && <>
        <ul className="comment-list">
          {comments?.map((comment) => <li key={comment.id}><strong>@{comment.username}</strong><span>{comment.body}</span></li>)}
          {comments?.length === 0 && <li className="comment-empty">{language === "sw" ? "Anza mazungumzo mazuri." : "Start a thoughtful conversation."}</li>}
        </ul>
        <form className="comment-form" onSubmit={(event) => void submit(event)}>
          <label className="sr-only" htmlFor={`comment-${videoId}`}>{language === "sw" ? "Andika maoni" : "Write a comment"}</label>
          <input id={`comment-${videoId}`} className="text-field" value={body} maxLength={500} onChange={(event) => setBody(event.target.value)} placeholder={language === "sw" ? "Andika maoni" : "Add a comment"} />
          <button className="button button-small" type="submit" disabled={!body.trim() || sending}>{sending ? "…" : (language === "sw" ? "Tuma" : "Post")}</button>
        </form>
      </>}
    </section>
  );
}

function ReportForm({ videoId, accessToken, onRequireAuth, onMessage }: {
  videoId: string; accessToken: string | null; onRequireAuth: () => Promise<PiSession | null>; onMessage: (message: string) => void;
}) {
  const [reason, setReason] = useState("spam");
  const [details, setDetails] = useState("");
  const [sent, setSent] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const session = accessToken ? { accessToken } : await onRequireAuth();
    if (!session) return;
    try {
      await postJson("/api/reports", { accessToken: session.accessToken, videoId, reason, details });
      setSent(true);
      onMessage("Report received for moderation review.");
    } catch (error) {
      onMessage(error instanceof Error ? error.message : "Could not submit the report.");
    }
  };
  return <form className="report-form" onSubmit={(event) => void submit(event)}>
    <label htmlFor={`report-${videoId}`}>Report this video</label>
    <select id={`report-${videoId}`} className="text-field" value={reason} onChange={(event) => setReason(event.target.value)}>
      <option value="spam">Spam</option><option value="harassment">Harassment</option><option value="hate">Hate or abuse</option><option value="sexual_content">Sexual content</option><option value="violence">Violence</option><option value="copyright">Copyright</option><option value="minor_safety">Minor safety</option><option value="other">Other</option>
    </select>
    <label className="sr-only" htmlFor={`report-details-${videoId}`}>Optional report details</label>
    <textarea id={`report-details-${videoId}`} className="text-field" maxLength={1000} rows={2} value={details} onChange={(event) => setDetails(event.target.value)} placeholder="Add context (optional)" />
    <button className="text-action" type="submit" disabled={sent}>{sent ? "Report sent" : "Send to moderators"}</button>
  </form>;
}
