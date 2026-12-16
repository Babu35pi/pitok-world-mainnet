"use client";

import { useState, type FormEvent } from "react";
import useSWR, { mutate as globalMutate } from "swr";
import { deleteJson, postJson } from "../lib/videos-client";
import type { Video } from "../lib/videos";

type ProfileData = {
  profile: { username: string; bio: string; notificationsEnabled: boolean };
  videos: Video[];
  blockedUsers?: { piUid: string; username: string }[];
};
type Props = { accessToken: string | null; username: string | null; language: "en" | "sw"; piSdkStatus: "loading" | "ready" | "unavailable"; connecting: boolean; onConnect: () => void; onLogout: () => void; onMessage: (message: string) => void };

export function ProfileScreen({ accessToken, username, language, piSdkStatus, connecting, onConnect, onLogout, onMessage }: Props) {
  const [section, setSection] = useState<"videos" | "liked" | "blocked">("videos");
  const [deletingVideoId, setDeletingVideoId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [bio, setBio] = useState("");
  const [saving, setSaving] = useState(false);
  const key = accessToken ? ["profile", accessToken, section] as const : null;
  const isSwahili = language === "sw";
  const { data, error, isLoading, mutate } = useSWR<ProfileData>(key, ([, token, selected]) => postJson<ProfileData>("/api/profile", { accessToken: token, section: selected }));

  const openEditor = () => {
    setBio(data?.profile.bio ?? "");
    setEditing(true);
  };
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!accessToken) return;
    setSaving(true);
    try {
      await postJson("/api/me", { accessToken, bio });
      await mutate();
      setEditing(false);
      onMessage(isSwahili ? "Wasifu umehifadhiwa." : "Profile saved.");
    } catch (saveError) {
      onMessage(saveError instanceof Error ? saveError.message : "Could not save profile settings.");
    } finally {
      setSaving(false);
    }
  };

  const deleteVideo = async (video: Video) => {
    if (!accessToken || deletingVideoId) return;
    const confirmed = window.confirm(isSwahili ? `Ufute video “${video.title}”?` : `Delete “${video.title}”? This removes it from the feed and deletes its stored file.`);
    if (!confirmed) return;
    setDeletingVideoId(video.id);
    try {
      await deleteJson(`/api/videos/${video.id}`, { accessToken });
      await mutate();
      await globalMutate((key) => Array.isArray(key) && typeof key[0] === "string" && key[0].startsWith("/api/videos"));
      onMessage(isSwahili ? "Video imeondolewa." : "Video deleted.");
    } catch (deleteError) {
      onMessage(deleteError instanceof Error ? deleteError.message : "Could not delete this video.");
    } finally {
      setDeletingVideoId(null);
    }
  };

  const unblockUser = async (blockedUser: { piUid: string; username: string }) => {
    if (!accessToken) return;
    try {
      await postJson("/api/blocks", { accessToken, action: "unblock", targetPiUid: blockedUser.piUid });
      await mutate();
      await globalMutate((key) => Array.isArray(key) && typeof key[0] === "string" && key[0].startsWith("/api/videos"));
      onMessage(isSwahili ? `Umemruhusu tena @${blockedUser.username}.` : `Unblocked @${blockedUser.username}.`);
    } catch (unblockError) {
      onMessage(unblockError instanceof Error ? unblockError.message : "Could not unblock this creator.");
    }
  };

  if (!accessToken) return <section className="panel profile-screen"><p className="eyebrow">{isSwahili ? "WASIFU WAKO" : "YOUR PROFILE"}</p><h1>{isSwahili ? "Ingia kwa akaunti yako ya Pi" : "Sign in with Pi"}</h1><p role="status" aria-live="polite">{piSdkStatus === "loading" ? (isSwahili ? "Inaanzisha Pi SDK…" : "Initializing Pi SDK…") : piSdkStatus === "ready" ? (isSwahili ? "Gusa mara moja ili kufungua wasifu wako." : "One tap to open your profile.") : "Open in Pi Browser"}</p><button className="button pi-login-button" type="button" onClick={onConnect} disabled={connecting || piSdkStatus !== "ready"}><span className="pi-login-mark" aria-hidden="true">π</span>{connecting ? (isSwahili ? "Inaunganisha…" : "Connecting…") : (isSwahili ? "Endelea kwa Pi" : "Continue with Pi")}</button></section>;

  return (
    <section className="panel profile-screen" aria-labelledby="profile-heading">
      <div className="profile-heading-row"><div><p className="eyebrow">{isSwahili ? "WASIFU WAKO" : "YOUR PROFILE"}</p><h1 id="profile-heading">@{username}</h1><p className="profile-bio">{data?.profile.bio || (isSwahili ? "Ongeza maelezo mafupi kuhusu unachounda." : "Add a short bio about what you create.")}</p></div><div className="profile-actions"><button className="button" type="button" onClick={openEditor}>{isSwahili ? "Hariri wasifu" : "Edit Profile"}</button><button className="button button-secondary" type="button" onClick={onLogout}>{isSwahili ? "Toka" : "Log out"}</button></div></div>
      {editing && <form className="settings-form" onSubmit={(event) => void save(event)}>
        <label className="field-label" htmlFor="profile-bio">{isSwahili ? "Wasifu · herufi 160" : "Bio · up to 160 characters"}</label>
        <textarea id="profile-bio" className="text-field" rows={3} maxLength={160} value={bio} onChange={(event) => setBio(event.target.value)} />
        <div className="inline-actions"><button className="button" type="submit" disabled={saving}>{saving ? (isSwahili ? "Inahifadhi…" : "Saving…") : (isSwahili ? "Hifadhi wasifu" : "Save Profile")}</button><button className="text-action" type="button" onClick={() => setEditing(false)}>{isSwahili ? "Ghairi" : "Cancel"}</button></div>
      </form>}
      <div className="profile-tabs" role="tablist" aria-label={isSwahili ? "Shughuli za wasifu" : "Profile activity"}>
        <button type="button" role="tab" aria-selected={section === "videos"} className={section === "videos" ? "profile-tab active" : "profile-tab"} onClick={() => setSection("videos")}>{isSwahili ? "Video zangu" : "My videos"}</button>
        <button type="button" role="tab" aria-selected={section === "liked"} className={section === "liked" ? "profile-tab active" : "profile-tab"} onClick={() => setSection("liked")}>{isSwahili ? "Zilizopendwa" : "Liked"}</button>
        <button type="button" role="tab" aria-selected={section === "blocked"} className={section === "blocked" ? "profile-tab active" : "profile-tab"} onClick={() => setSection("blocked")}>{isSwahili ? "Waliopigwa marufuku" : "Blocked creators"}</button>
      </div>
      {isLoading && <p className="empty-state">{isSwahili ? "Inapakia…" : "Loading…"}</p>}
      {error && <p className="empty-state" role="alert">{isSwahili ? "Shughuli hazijapakiwa." : "Could not load profile activity."}</p>}
      {!isLoading && !error && section !== "blocked" && data?.videos.length === 0 && <p className="empty-state">{section === "videos" ? (isSwahili ? "Video zako zitaonekana hapa." : "Your videos will appear here after you post.") : (isSwahili ? "Video unazopenda zitaonekana hapa." : "Videos you like will appear here.")}</p>}
      {!isLoading && !error && section === "blocked" && data?.blockedUsers?.length === 0 && <p className="empty-state">{isSwahili ? "Hujamzuia mtu yeyote." : "You have not blocked any creators."}</p>}
      {section === "blocked" && Boolean(data?.blockedUsers?.length) && <div className="blocked-user-list" aria-label={isSwahili ? "Wabunifu waliozuiwa" : "Blocked creators"}>{data?.blockedUsers?.map((blockedUser) => <div className="blocked-user" key={blockedUser.piUid}><span>@{blockedUser.username}</span><button className="text-action" type="button" onClick={() => void unblockUser(blockedUser)}>{isSwahili ? "Ruhusu tena" : "Unblock"}</button></div>)}</div>}
      {section !== "blocked" && <div className="profile-video-grid">{data?.videos.map((video) => <article className="profile-video" key={video.id}><video src={video.video_url} controls playsInline preload="none" aria-label={`Video: ${video.title}`} /><div><strong>{video.title}</strong><span>{video.likes_count} {isSwahili ? "zinazopendwa" : "likes"} · {video.category}</span>{section === "videos" && <button className="text-action profile-video-delete" type="button" disabled={deletingVideoId !== null} onClick={() => void deleteVideo(video)}>{deletingVideoId === video.id ? (isSwahili ? "Inafuta…" : "Deleting…") : (isSwahili ? "Futa video" : "Delete video")}</button>}</div></article>)}</div>}
    </section>
  );
}
