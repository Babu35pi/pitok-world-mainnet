"use client";

import { useState, type FormEvent, type KeyboardEvent } from "react";
import { X } from "lucide-react";
import { mutate } from "swr";
import { addComment, commentsKey, useComments } from "../lib/pitok-data";
import { inputStyle, mutedTextStyle, primaryButtonStyle, secondaryButtonStyle } from "../lib/pitok-styles";
import { usePitok } from "./pitok-provider";

type CommentSheetProps = {
  videoId: string;
  onClose: () => void;
  onPosted: () => void;
};

export function CommentSheet({ videoId, onClose, onPosted }: CommentSheetProps) {
  const { requireSession, showToast } = usePitok();
  const { data: comments, error, isLoading } = useComments(videoId, true);
  const [draft, setDraft] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || isSaving) return;

    setIsSaving(true);
    try {
      const active = await requireSession();
      if (!active) return;
      await addComment(videoId, active.accessToken, text);
      setDraft("");
      onPosted();
      await mutate(commentsKey(videoId));
    } catch (submitError) {
      showToast(submitError instanceof Error ? submitError.message : "Could not post your comment.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === "Escape") onClose();
  };

  return (
    <div
      onKeyDown={handleKeyDown}
      style={{
        position: "fixed",
        inset: 0,
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "center",
        background: "rgba(0, 0, 0, 0.6)",
        zIndex: 50,
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="comments-heading"
        style={{
          width: "100%",
          maxWidth: 560,
          maxHeight: "80vh",
          display: "flex",
          flexDirection: "column",
          gap: 12,
          padding: 16,
          borderRadius: "20px 20px 0 0",
          background: "var(--pitok-surface)",
          color: "var(--pitok-text)",
        }}
      >
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h2 id="comments-heading" style={{ fontSize: 16, fontWeight: 800 }}>
            Comments
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comments"
            style={{
              minWidth: 44,
              minHeight: 44,
              border: "none",
              background: "transparent",
              color: "var(--pitok-text)",
              cursor: "pointer",
            }}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        <form onSubmit={handleSubmit} style={{ display: "flex", gap: 8 }}>
          <label htmlFor={`comment-input-${videoId}`} className="sr-only">
            Write a comment
          </label>
          <input
            id={`comment-input-${videoId}`}
            type="text"
            value={draft}
            maxLength={500}
            placeholder="Add a comment"
            onChange={(event) => setDraft(event.target.value)}
            style={{ ...inputStyle, flex: 1 }}
          />
          <button
            type="submit"
            disabled={!draft.trim() || isSaving}
            style={{ ...primaryButtonStyle, opacity: !draft.trim() || isSaving ? 0.5 : 1 }}
          >
            {isSaving ? "Posting..." : "Post"}
          </button>
        </form>

        <div style={{ overflowY: "auto", display: "grid", gap: 12 }}>
          {isLoading && <p style={mutedTextStyle}>Loading comments...</p>}
          {error && (
            <p role="alert" style={mutedTextStyle}>
              Could not load comments.
            </p>
          )}
          {comments?.length === 0 && <p style={mutedTextStyle}>No comments yet. Start the conversation.</p>}
          <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 12 }}>
            {comments?.map((comment) => (
              <li key={comment.id}>
                <p style={{ fontSize: 13, fontWeight: 700 }}>@{comment.username}</p>
                <p style={{ fontSize: 14, marginTop: 2 }}>{comment.body}</p>
              </li>
            ))}
          </ul>
        </div>

        <button type="button" onClick={onClose} style={{ ...secondaryButtonStyle, alignSelf: "flex-end" }}>
          Done
        </button>
      </section>
    </div>
  );
}
