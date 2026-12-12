"use client";

import { useEffect, useId, useRef, useState, type ChangeEvent } from "react";
import { ArrowLeft, ArrowRight, Upload } from "lucide-react";
import { errorText } from "../lib/errors";
import type { Messages } from "../lib/i18n";
import type { PiSession } from "../lib/pi-client";
import { uploadVideo } from "../lib/videos-client";
import { MAX_CAPTION_LENGTH, MAX_VIDEO_BYTES, VIDEO_MIME_TYPES } from "../lib/videos";

type Step = 1 | 2 | 3;

type UploadFlowProps = {
  t: Messages;
  session: PiSession | null;
  ensureSession: () => Promise<PiSession | null>;
  onPosted: () => void;
};

export function UploadFlow({ t, session, ensureSession, onPosted }: UploadFlowProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const captionId = useId();
  const [step, setStep] = useState<Step>(1);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isUploading = progress !== null;

  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const chooseFile = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0];
    event.target.value = "";
    if (!selected) return;

    if (!VIDEO_MIME_TYPES.includes(selected.type)) {
      setError(t.upload.invalidType);
      return;
    }
    if (selected.size > MAX_VIDEO_BYTES) {
      setError(t.upload.tooLarge);
      return;
    }

    setError(null);
    setFile(selected);
    setPreviewUrl(URL.createObjectURL(selected));
    setStep(2);
  };

  const goToPostStep = () => {
    if (caption.trim().length === 0) {
      setError(t.upload.captionRequired);
      return;
    }
    setError(null);
    setStep(3);
  };

  const startOver = () => {
    setFile(null);
    setPreviewUrl(null);
    setCaption("");
    setError(null);
    setStep(1);
  };

  const postVideo = async () => {
    if (!file || isUploading) return;
    const active = session ?? (await ensureSession());
    if (!active) return;

    setError(null);
    setProgress(0);
    try {
      await uploadVideo(active.accessToken, file, caption.trim(), setProgress);
      startOver();
      onPosted();
    } catch (uploadError) {
      setError(errorText(uploadError));
    } finally {
      setProgress(null);
    }
  };

  const headings: Record<Step, string> = {
    1: t.upload.chooseTitle,
    2: t.upload.captionTitle,
    3: t.upload.postTitle,
  };

  return (
    <section aria-labelledby="upload-heading" className="flex h-full flex-col gap-6 overflow-y-auto p-5">
      <div>
        <p className="text-lg font-bold text-accent">{t.upload.stepLabel(step)}</p>
        <h1 id="upload-heading" className="mt-1 text-3xl font-black">
          {headings[step]}
        </h1>
      </div>

      {step === 1 && (
        <div className="flex flex-col gap-4">
          {session ? (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex h-44 w-full flex-col items-center justify-center gap-3 rounded-3xl bg-primary text-xl font-black text-foreground"
            >
              <Upload size={48} aria-hidden="true" />
              {t.upload.chooseButton}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void ensureSession()}
              className="flex h-44 w-full items-center justify-center rounded-3xl bg-primary text-xl font-black text-foreground"
            >
              {t.logIn}
            </button>
          )}
          <p className="text-lg text-foreground/80">{t.upload.chooseHelp}</p>
          <input
            ref={fileInputRef}
            type="file"
            accept={VIDEO_MIME_TYPES.join(",")}
            onChange={chooseFile}
            tabIndex={-1}
            aria-hidden="true"
            className="sr-only"
          />
        </div>
      )}

      {step === 2 && previewUrl && (
        <div className="flex flex-col gap-4">
          <video
            src={previewUrl}
            controls
            playsInline
            muted
            className="max-h-72 w-full rounded-3xl bg-black object-contain"
          />
          <label htmlFor={captionId} className="text-xl font-bold">
            {t.upload.captionLabel}
          </label>
          <textarea
            id={captionId}
            value={caption}
            maxLength={MAX_CAPTION_LENGTH}
            rows={3}
            onChange={(event) => setCaption(event.target.value)}
            placeholder={t.upload.captionPlaceholder}
            className="rounded-2xl bg-surface p-4 text-xl text-foreground placeholder:text-foreground/60"
          />
          <p className="text-right text-base text-foreground/80">
            {caption.length}/{MAX_CAPTION_LENGTH}
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={startOver}
              className="flex h-16 flex-1 items-center justify-center gap-2 rounded-2xl border-2 border-foreground/30 text-xl font-bold"
            >
              <ArrowLeft size={22} aria-hidden="true" />
              {t.back}
            </button>
            <button
              type="button"
              onClick={goToPostStep}
              className="flex h-16 flex-1 items-center justify-center gap-2 rounded-2xl bg-primary text-xl font-black text-foreground"
            >
              {t.next}
              <ArrowRight size={22} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {step === 3 && previewUrl && (
        <div className="flex flex-col gap-4">
          <p className="rounded-2xl bg-surface p-4 text-xl leading-snug">{caption}</p>
          {isUploading && (
            <div
              role="progressbar"
              aria-label={t.upload.posting(progress)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
              className="h-4 w-full overflow-hidden rounded-full bg-surface"
            >
              <div className="h-full bg-accent transition-all" style={{ width: `${progress}%` }} />
            </div>
          )}
          <button
            type="button"
            onClick={() => void postVideo()}
            disabled={isUploading}
            className="h-16 w-full rounded-2xl bg-accent text-xl font-black text-background disabled:opacity-60"
          >
            {isUploading ? t.upload.posting(progress) : t.upload.postButton}
          </button>
          <button
            type="button"
            onClick={() => setStep(2)}
            disabled={isUploading}
            className="flex h-16 w-full items-center justify-center gap-2 rounded-2xl border-2 border-foreground/30 text-xl font-bold disabled:opacity-60"
          >
            <ArrowLeft size={22} aria-hidden="true" />
            {t.back}
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="rounded-2xl bg-surface p-4 text-lg font-bold">
          {error}
        </p>
      )}
    </section>
  );
}
