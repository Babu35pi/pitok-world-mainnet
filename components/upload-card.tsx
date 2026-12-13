"use client";

import { useEffect, useId, useRef, useState, type ChangeEvent } from "react";
import { mutate } from "swr";
import { postJson, uploadVideo } from "../lib/videos-client";
import { MAX_VIDEO_BYTES, VIDEO_CATEGORIES, VIDEO_MIME_TYPES, VIDEOS_FEED_KEY } from "../lib/videos";

type UploadCardProps = { accessToken: string | null; isPro: boolean; language: "en" | "sw" };
const categoryLabels: Record<(typeof VIDEO_CATEGORIES)[number], string> = {
  art: "Art", comedy: "Comedy", education: "Education", gaming: "Gaming", music: "Music", sports: "Sports", technology: "Technology", other: "Other",
};

export function UploadCard({ accessToken, isPro, language }: UploadCardProps) {
  const titleId = useId();
  const categoryId = useId();
  const tagsId = useId();
  const ageId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef<HTMLVideoElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<(typeof VIDEO_CATEGORIES)[number]>("other");
  const [tags, setTags] = useState("");
  const [ageAttested, setAgeAttested] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [recording, setRecording] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const isUploading = progress !== null;

  const stopCamera = () => {
    if (recordingTimerRef.current) clearTimeout(recordingTimerRef.current);
    recordingTimerRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    recorderRef.current = null;
    setRecording(false);
  };

  useEffect(() => () => {
    if (recordingTimerRef.current) clearTimeout(recordingTimerRef.current);
    streamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  const chooseFile = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0] ?? null;
    event.target.value = "";
    if (!selected) return;
    if (!VIDEO_MIME_TYPES.includes(selected.type)) return setMessage("Choose an MP4, MOV, or WebM video.");
    if (selected.size > MAX_VIDEO_BYTES) return setMessage("Videos must be 100 MB or smaller.");
    setFile(selected);
    setStep(2);
    setMessage("Video selected. Add a caption to continue.");
  };

  const toggleRecording = async () => {
    if (recording) {
      recorderRef.current?.stop();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setMessage("Camera recording is not supported in this browser. Choose a video file instead.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      streamRef.current = stream;
      if (previewRef.current) previewRef.current.srcObject = stream;
      const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp8,opus") ? "video/webm;codecs=vp8,opus" : "video/webm";
      const recorder = new MediaRecorder(stream, { mimeType });
      recorderRef.current = recorder;
      chunksRef.current = [];
      recorder.ondataavailable = (event) => { if (event.data.size) chunksRef.current.push(event.data); };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "video/webm" });
        stopCamera();
        if (!blob.size) return setMessage("No video was recorded. Try again.");
        if (blob.size > MAX_VIDEO_BYTES) return setMessage("That recording is over 100 MB. Record a shorter clip.");
        setFile(new File([blob], `pitok-recording-${Date.now()}.webm`, { type: "video/webm" }));
        setStep(2);
        setMessage("Recording ready. Add a caption to continue.");
      };
      recorder.start();
      setRecording(true);
      setMessage("Recording. Select Stop recording when finished; clips stop after 30 seconds.");
      recordingTimerRef.current = setTimeout(() => { if (recorder.state === "recording") recorder.stop(); }, 30_000);
    } catch {
      stopCamera();
      setMessage("Camera access was unavailable. Allow camera access or choose a video file.");
    }
  };

  const cancel = () => {
    if (recording) {
      const recorder = recorderRef.current;
      if (recorder?.state === "recording") {
        recorder.ondataavailable = null;
        recorder.onstop = null;
        recorder.stop();
      }
      stopCamera();
    }
    setFile(null);
    setStep(1);
    setTitle("");
    setTags("");
    setAgeAttested(false);
    setMessage("Draft cleared.");
  };

  const publish = async () => {
    if (!accessToken) return setMessage("Connect your Pi account before posting.");
    if (!file) return setMessage("Choose or record a video first.");
    if (!title.trim()) return setMessage("Add a title before publishing.");
    if (!ageAttested) return setMessage("Confirm the age and content requirements before posting.");
    setMessage(null);
    setProgress(0);
    try {
      await postJson("/api/me", { accessToken, ageAttested: true });
      await uploadVideo(accessToken, file, title.trim(), category, tags, setProgress);
      setFile(null);
      setStep(1);
      setTitle("");
      setTags("");
      setAgeAttested(false);
      await mutate((key) => typeof key === "string" && key.startsWith(VIDEOS_FEED_KEY));
      setMessage("Video published to the feed.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Upload failed. Please try again.");
    } finally {
      setProgress(null);
    }
  };

  const sw = language === "sw";
  const stepLabels = sw ? ["Video", "Maelezo", "Chapisha"] : ["Video", "Caption", "Post"];

  return (
    <section className="panel upload-panel" aria-labelledby="upload-heading">
      <div className="panel-heading"><div><p className="eyebrow">{sw ? "HATUA " + step + " KATI YA 3" : `STEP ${step} OF 3`}</p><h2 id="upload-heading">{sw ? "Shiriki video yako" : "Share your video"}</h2></div><span className="quality-pill">{isPro ? "HD · PRO" : "SD · FREE"}</span></div>
      <nav className="upload-stepper" aria-label={sw ? "Hatua za kuchapisha" : "Post steps"}>
        {stepLabels.map((label, index) => <span key={label} className={step === index + 1 ? "current" : step > index + 1 ? "complete" : ""}>{index + 1}. {label}</span>)}
      </nav>
      <div className="upload-fields">
        <input ref={fileInputRef} type="file" accept={VIDEO_MIME_TYPES.join(",")} onChange={chooseFile} disabled={recording || isUploading} tabIndex={-1} aria-hidden="true" className="sr-only" />
        {step === 1 && <>
          <button className="button upload-choice" type="button" onClick={() => fileInputRef.current?.click()} disabled={recording || isUploading}>{sw ? "Chagua video" : "Choose video"}</button>
          <details className="record-option"><summary>{sw ? "Rekodi video badala yake" : "Record a video instead"}</summary>
            <button className="button button-secondary upload-choice" type="button" onClick={() => void toggleRecording()} disabled={isUploading}>{recording ? (sw ? "Simamisha kurekodi" : "Stop recording") : (sw ? "Anza kurekodi" : "Start recording")}</button>
          </details>
          {recording && <video className="record-preview" ref={previewRef} muted autoPlay playsInline aria-label={sw ? "Muonekano wa kamera" : "Camera recording preview"} />}
          <p className="quiet-note">MP4, MOV, or WebM · up to 100 MB</p>
        </>}
        {file && <p className="selected-file">{file.name} · {(file.size / (1024 * 1024)).toFixed(1)} MB</p>}
        {step === 2 && <>
          <label className="field-label" htmlFor={titleId}>{sw ? "Maelezo mafupi" : "Add a caption"}</label>
          <input id={titleId} className="text-field caption-field" type="text" value={title} maxLength={120} disabled={isUploading} placeholder={sw ? "Video yako inahusu nini?" : "What is your video about?"} onChange={(event) => setTitle(event.target.value)} />
          <details className="upload-advanced"><summary>{sw ? "Maelezo ya hiari" : "Optional details"}</summary>
            <div className="form-row"><div className="form-field"><label className="field-label" htmlFor={categoryId}>{sw ? "Aina" : "Category"}</label><select id={categoryId} className="text-field" value={category} disabled={isUploading} onChange={(event) => setCategory(event.target.value as (typeof VIDEO_CATEGORIES)[number])}>{VIDEO_CATEGORIES.map((item) => <option key={item} value={item}>{categoryLabels[item]}</option>)}</select></div><div className="form-field"><label className="field-label" htmlFor={tagsId}>{sw ? "Lebo" : "Hashtags"}</label><input id={tagsId} className="text-field" value={tags} maxLength={200} disabled={isUploading} placeholder="pi, creator, topic" onChange={(event) => setTags(event.target.value)} /></div></div>
          </details>
          <button className="button upload-choice" type="button" onClick={() => setStep(3)} disabled={!title.trim() || isUploading}>{sw ? "Endelea" : "Continue"}</button>
        </>}
        {step === 3 && <>
          <div className="post-review"><span>{sw ? "Maelezo" : "Caption"}</span><strong>{title}</strong></div>
          <label className="attestation" htmlFor={ageId}><input id={ageId} type="checkbox" checked={ageAttested} disabled={isUploading} onChange={(event) => setAgeAttested(event.target.checked)} /><span>{sw ? "Nina haki ya kushiriki video hii na ninatimiza masharti ya umri." : "I have the right to share this video and meet the age requirements."}</span></label>
          <button className="button upload-choice" type="button" onClick={() => void publish()} disabled={isUploading || recording || !ageAttested}>{isUploading ? (sw ? `Inapakia ${progress}%` : `Uploading ${progress}%`) : (sw ? "Chapisha video" : "Post video")}</button>
          {isUploading && <div className="progress-track" role="progressbar" aria-label={sw ? "Maendeleo ya upakiaji" : "Upload progress"} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress ?? 0}><span style={{ width: `${progress}%` }} /></div>}
          <button className="text-action" type="button" onClick={() => setStep(2)} disabled={isUploading}>{sw ? "Rudi" : "Back"}</button>
        </>}
        {step > 1 && <button className="text-action upload-reset" type="button" onClick={cancel} disabled={isUploading}>{sw ? "Anza upya" : "Start over"}</button>}
        <p className="form-status" role="status" aria-live="polite">{message}</p>
      </div>
    </section>
  );
}
