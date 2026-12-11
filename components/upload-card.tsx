"use client";

import { useId, useRef, useState, type ChangeEvent } from "react";
import { mutate } from "swr";
import { uploadVideo } from "../lib/videos-client";
import { MAX_VIDEO_BYTES, VIDEO_MIME_TYPES, VIDEOS_FEED_KEY } from "../lib/videos";

type UploadCardProps = {
  accessToken: string | null;
  isPro: boolean;
};

export function UploadCard({ accessToken, isPro }: UploadCardProps) {
  const titleId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const isUploading = progress !== null;

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const trimmedTitle = title.trim();
    if (!accessToken) {
      setMessage("Connect your Pi wallet before posting.");
      return;
    }
    if (!trimmedTitle) {
      setMessage("Add a title before choosing a video.");
      return;
    }
    if (!VIDEO_MIME_TYPES.includes(file.type)) {
      setMessage("Upload an MP4, MOV, or WebM video.");
      return;
    }
    if (file.size > MAX_VIDEO_BYTES) {
      setMessage("Videos must be 100 MB or smaller.");
      return;
    }

    setMessage(null);
    setProgress(0);
    try {
      await uploadVideo(accessToken, file, trimmedTitle, setProgress);
      setTitle("");
      await mutate(VIDEOS_FEED_KEY);
      setMessage("Video posted.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Upload failed. Please try again.");
    } finally {
      setProgress(null);
    }
  };

  return (
    <section
      aria-labelledby="upload-heading"
      style={{ marginTop: "40px", background: "#111", padding: "20px", borderRadius: "20px" }}
    >
      <h2 id="upload-heading" style={{ textAlign: "center" }}>
        Post a Video &amp; Earn Pi
      </h2>

      <div style={{ marginTop: "16px" }}>
        <label htmlFor={titleId} style={{ display: "block", fontSize: "13px", marginBottom: "6px" }}>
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
          style={{
            width: "100%",
            padding: "12px",
            borderRadius: "12px",
            border: "1px solid #333",
            background: "#000",
            color: "#fff",
            fontSize: "14px",
          }}
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isUploading}
          style={{
            width: "100%",
            marginTop: "16px",
            padding: "14px",
            borderRadius: "30px",
            border: "none",
            background: "linear-gradient(90deg,#f9ff00,#a855f7)",
            fontWeight: 900,
            opacity: isUploading ? 0.6 : 1,
          }}
        >
          {isUploading ? `Uploading ${progress}%...` : "Choose video and post"}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept={VIDEO_MIME_TYPES.join(",")}
          onChange={handleFileChange}
          disabled={isUploading}
          tabIndex={-1}
          aria-hidden="true"
          className="sr-only"
        />

        {isUploading && (
          <div
            role="progressbar"
            aria-label="Upload progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
            style={{ marginTop: "8px", height: "6px", background: "#222", borderRadius: "3px", overflow: "hidden" }}
          >
            <div style={{ width: `${progress}%`, height: "100%", background: "#f9ff00", transition: "width 100ms linear" }} />
          </div>
        )}

        <p role="status" aria-live="polite" style={{ textAlign: "center", fontSize: "12px", marginTop: "10px", minHeight: "16px" }}>
          {message}
        </p>
        <p style={{ textAlign: "center", fontSize: "11px", marginTop: "4px", opacity: 0.8 }}>
          {isPro ? "Upload quality: HD (Pro)" : "Upload quality: SD. Go Pro for HD."}
        </p>
        {!accessToken && (
          <p style={{ textAlign: "center", fontSize: "11px", marginTop: "8px", opacity: 0.7 }}>
            Connect your Pi wallet to post videos
          </p>
        )}
      </div>
    </section>
  );
}
