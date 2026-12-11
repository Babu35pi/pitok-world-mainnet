"use client";

import { useEffect, useId, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { mutate } from "swr";
import { inputStyle, mutedTextStyle, primaryButtonStyle, secondaryButtonStyle, cardStyle, headingStyle } from "../lib/pitok-styles";
import {
  MAX_VIDEO_BYTES,
  VIDEO_CATEGORIES,
  VIDEO_MIME_TYPES,
  VIDEOS_FEED_KEY,
  parseVideoTags,
  type VideoCategory,
} from "../lib/videos";
import { uploadVideo } from "../lib/videos-client";
import { usePitok } from "./pitok-provider";

type UploadStep = "select" | "details";

function parseTagInput(text: string): string[] {
  return text
    .split(/[\s,]+/)
    .map((tag) => tag.replace(/^#/, ""))
    .filter((tag) => tag.length > 0);
}

export function UploadCard() {
  const { pro, requireSession, setTab, showToast, openPaywall } = usePitok();
  const titleId = useId();
  const categoryId = useId();
  const tagsId = useId();
  const tagsHintId = useId();
  const selectInputRef = useRef<HTMLInputElement>(null);
  const recordInputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [step, setStep] = useState<UploadStep>("select");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<VideoCategory>("general");
  const [tagsText, setTagsText] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const isUploading = progress !== null;

  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const resetDraft = () => {
    setFile(null);
    setPreviewUrl(null);
    setStep("select");
    setTitle("");
    setCategory("general");
    setTagsText("");
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0];
    event.target.value = "";
    if (!picked) return;
    if (!VIDEO_MIME_TYPES.includes(picked.type)) {
      setMessage("Upload an MP4, MOV, or WebM video.");
      return;
    }
    if (picked.size > MAX_VIDEO_BYTES) {
      setMessage("Videos must be 100 MB or smaller.");
      return;
    }
    setFile(picked);
    setPreviewUrl(URL.createObjectURL(picked));
    setStep("select");
    setMessage(null);
  };

  const handleNext = () => {
    if (!file) {
      setMessage("Choose or record a video first.");
      return;
    }
    setMessage(null);
    setStep("details");
  };

  const handleCancel = () => {
    resetDraft();
    setMessage("Upload cancelled.");
  };

  const handlePublish = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!file) {
      setMessage("Choose or record a video first.");
      return;
    }
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setMessage("Add a title before publishing.");
      return;
    }
    const tags = parseVideoTags(parseTagInput(tagsText));
    if (tags === null) {
      setMessage("Use up to 5 tags with letters, numbers, or dashes.");
      return;
    }

    setMessage(null);
    setProgress(0);
    try {
      const active = await requireSession();
      if (!active) return;
      await uploadVideo(active.accessToken, file, trimmedTitle, { category, tags }, setProgress);
      await mutate(VIDEOS_FEED_KEY);
      resetDraft();
      showToast("Video posted.");
      setTab("home");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Upload failed. Please try again.");
    } finally {
      setProgress(null);
    }
  };

  return (
    <section aria-labelledby="upload-heading" style={{ ...cardStyle, display: "grid", gap: 16 }}>
      <h2 id="upload-heading" style={headingStyle}>
        Upload a video
      </h2>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button
          type="button"
          onClick={() => selectInputRef.current?.click()}
          disabled={isUploading}
          style={primaryButtonStyle}
        >
          Select Video
        </button>
        <button
          type="button"
          onClick={() => recordInputRef.current?.click()}
          disabled={isUploading}
          style={secondaryButtonStyle}
        >
          Record
        </button>
      </div>
      <input
        ref={selectInputRef}
        type="file"
        accept={VIDEO_MIME_TYPES.join(",")}
        onChange={handleFileChange}
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only"
      />
      <input
        ref={recordInputRef}
        type="file"
        accept="video/*"
        capture="environment"
        onChange={handleFileChange}
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only"
      />

      {previewUrl && (
        <div style={{ display: "grid", gap: 6 }}>
          <video
            src={previewUrl}
            controls
            playsInline
            muted
            preload="metadata"
            aria-label="Selected video preview"
            style={{ width: "100%", borderRadius: 12, background: "#000000" }}
          />
          <p style={mutedTextStyle}>{file?.name}</p>
        </div>
      )}

      {step === "details" && (
        <form onSubmit={handlePublish} style={{ display: "grid", gap: 12 }}>
          <div style={{ display: "grid", gap: 6 }}>
            <label htmlFor={titleId} style={{ fontSize: 13, fontWeight: 700 }}>
              Video title
            </label>
            <input
              id={titleId}
              type="text"
              value={title}
              maxLength={120}
              disabled={isUploading}
              placeholder="Name your video"
              onChange={(event) => setTitle(event.target.value)}
              style={inputStyle}
            />
          </div>

          <div style={{ display: "grid", gap: 6 }}>
            <label htmlFor={categoryId} style={{ fontSize: 13, fontWeight: 700 }}>
              Category
            </label>
            <select
              id={categoryId}
              value={category}
              disabled={isUploading}
              onChange={(event) => setCategory(event.target.value as VideoCategory)}
              style={inputStyle}
            >
              {VIDEO_CATEGORIES.map((option) => (
                <option key={option} value={option}>
                  {option.charAt(0).toUpperCase() + option.slice(1)}
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: "grid", gap: 6 }}>
            <label htmlFor={tagsId} style={{ fontSize: 13, fontWeight: 700 }}>
              Tags
            </label>
            <input
              id={tagsId}
              type="text"
              value={tagsText}
              disabled={isUploading}
              placeholder="#pi #music"
              aria-describedby={tagsHintId}
              onChange={(event) => setTagsText(event.target.value)}
              style={inputStyle}
            />
            <p id={tagsHintId} style={{ ...mutedTextStyle, fontSize: 12 }}>
              Up to 5 tags, separated by spaces or commas.
            </p>
          </div>
        </form>
      )}

      <p style={{ ...mutedTextStyle, fontSize: 13 }}>
        {pro.isPro ? "Upload quality: HD (Pro)" : "Upload quality: SD."}{" "}
        {!pro.isPro && (
          <button
            type="button"
            onClick={openPaywall}
            style={{ background: "none", border: "none", padding: 0, color: "var(--pitok-text)", textDecoration: "underline", cursor: "pointer", fontSize: 13 }}
          >
            Go Pro for HD
          </button>
        )}
      </p>

      {progress !== null && (
        <div
          role="progressbar"
          aria-label="Upload progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
          style={{ height: 6, background: "var(--pitok-border)", borderRadius: 3, overflow: "hidden" }}
        >
          <div style={{ width: `${progress}%`, height: "100%", background: "var(--pitok-accent)", transition: "width 100ms linear" }} />
        </div>
      )}

      <p role="status" aria-live="polite" style={{ ...mutedTextStyle, minHeight: 20 }}>
        {message}
      </p>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {step === "select" ? (
          <button type="button" onClick={handleNext} disabled={isUploading || !file} style={primaryButtonStyle}>
            Next
          </button>
        ) : (
          <button
            type="submit"
            form={undefined}
            onClick={(event) => {
              const form = event.currentTarget.closest("section")?.querySelector("form");
              form?.requestSubmit();
            }}
            disabled={isUploading}
            style={primaryButtonStyle}
          >
            {isUploading ? `Publishing ${progress}%...` : "Publish"}
          </button>
        )}
        <button type="button" onClick={handleCancel} disabled={isUploading} style={secondaryButtonStyle}>
          Cancel
        </button>
      </div>
    </section>
  );
}
