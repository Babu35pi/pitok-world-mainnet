"use client";

import { useEffect, useId, useState, type FormEvent } from "react";
import useSWR, { type KeyedMutator } from "swr";
import { X } from "lucide-react";
import { errorText } from "../lib/errors";
import type { Messages } from "../lib/i18n";
import type { PiSession } from "../lib/pi-client";
import { fetchComments, postComment } from "../lib/videos-client";
import { MAX_COMMENT_LENGTH, type VideoComment } from "../lib/videos";

type CommentsSheetProps = {
  videoId: string;
  t: Messages;
  ensureSession: () => Promise<PiSession | null>;
  notify: (message: string) => void;
  onCountChange: (delta: number) => void;
  onClose: () => void;
};

export function CommentsSheet({ videoId, t, ensureSession, notify, onCountChange, onClose }: CommentsSheetProps) {
  const commentsKey = `/api/videos/${encodeURIComponent(videoId)}/comments`;
  const { data: comments, error, isLoading, mutate } = useSWR(commentsKey, fetchComments);
  const [draft, setDraft] = useState("");
  const [isPosting, setIsPosting] = useState(false);
  const titleId = useId();
  const inputId = useId();

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const body = draft.trim();
    if (!body || isPosting) return;

    const active = await ensureSession();
    if (!active) return;

    setIsPosting(true);
    try {
      const created = await postComment(active.accessToken, videoId, body);
      setDraft("");
      await mutate(
        (current: VideoComment[] | undefined) => [created, ...(current ?? [])],
        { revalidate: false },
      );
      onCountChange(1);
    } catch (postError) {
      notify(`${t.comments.failed}: ${errorText(postError)}`);
    } finally {
      setIsPosting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-40 flex items-end justify-center bg-background/70"
    >
      <section className="flex max-h-[80dvh] w-full max-w-lg flex-col gap-4 rounded-t-3xl bg-surface p-5">
        <header className="flex items-center justify-between gap-3">
          <h2 id={titleId} className="text-2xl font-black">
            {t.comments.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.comments.close}
            className="flex h-14 w-14 items-center justify-center rounded-full bg-background"
          >
            <X size={28} aria-hidden="true" />
          </button>
        </header>

        <CommentList
          comments={comments}
          error={error}
          isLoading={isLoading}
          loadingLabel={t.feed.loading}
          emptyLabel={t.comments.empty}
          errorLabel={t.feed.error}
          mutate={mutate}
        />

        <form onSubmit={(event) => void submit(event)} className="flex gap-2">
          <label htmlFor={inputId} className="sr-only">
            {t.comments.placeholder}
          </label>
          <input
            id={inputId}
            type="text"
            value={draft}
            maxLength={MAX_COMMENT_LENGTH}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={t.comments.placeholder}
            className="min-h-14 min-w-0 flex-1 rounded-2xl bg-background px-4 text-lg text-foreground placeholder:text-foreground/60"
          />
          <button
            type="submit"
            disabled={isPosting || draft.trim().length === 0}
            className="min-h-14 rounded-2xl bg-primary px-5 text-lg font-black text-foreground disabled:opacity-50"
          >
            {t.comments.send}
          </button>
        </form>
      </section>
    </div>
  );
}

type CommentListProps = {
  comments: VideoComment[] | undefined;
  error: Error | undefined;
  isLoading: boolean;
  loadingLabel: string;
  emptyLabel: string;
  errorLabel: string;
  mutate: KeyedMutator<VideoComment[]>;
};

function CommentList({ comments, error, isLoading, loadingLabel, emptyLabel, errorLabel }: CommentListProps) {
  if (isLoading) return <p className="text-lg">{loadingLabel}</p>;
  if (error) return <p role="alert" className="text-lg font-bold">{errorLabel}</p>;
  if (!comments || comments.length === 0) return <p className="text-lg text-foreground/80">{emptyLabel}</p>;

  return (
    <ul className="flex flex-1 flex-col gap-3 overflow-y-auto">
      {comments.map((comment) => (
        <li key={comment.id} className="rounded-2xl bg-background p-4">
          <p className="text-base font-bold">@{comment.username}</p>
          <p className="mt-1 text-lg leading-snug">{comment.body}</p>
        </li>
      ))}
    </ul>
  );
}
