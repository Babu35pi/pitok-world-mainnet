"use client";

import { useState, type CSSProperties, type FormEvent } from "react";
import Link from "next/link";
import useSWR, { mutate } from "swr";
import {
  profileKey,
  saveProfile,
  useMeState,
  useProfile,
  type ProfileChanges,
} from "../lib/pitok-data";
import {
  cardStyle,
  chipStyle,
  headingStyle,
  inputStyle,
  mutedTextStyle,
  primaryButtonStyle,
  secondaryButtonStyle,
} from "../lib/pitok-styles";
import { VIDEOS_FEED_KEY } from "../lib/videos";
import { fetchVideos } from "../lib/videos-client";
import { usePitok } from "./pitok-provider";
import { VideoList } from "./video-feed";

const rowButtonStyle: CSSProperties = {
  ...secondaryButtonStyle,
  width: "100%",
  justifyContent: "flex-start",
  textAlign: "left",
};

export function ProfileScreen() {
  const { session, connect, setTab } = usePitok();

  if (!session) {
    return <SignedOutProfile onConnect={() => void connect()} onContinue={() => setTab("home")} />;
  }
  return <SignedInProfile accessToken={session.accessToken} username={session.username} />;
}

function LegalLinks() {
  const linkStyle: CSSProperties = { color: "var(--pitok-text)", textDecoration: "underline", fontSize: 13 };
  return (
    <nav aria-label="Legal" style={{ display: "flex", gap: 16, justifyContent: "center", marginTop: 16 }}>
      <Link href="/privacy" style={linkStyle}>
        Privacy
      </Link>
      <Link href="/terms" style={linkStyle}>
        Terms
      </Link>
    </nav>
  );
}

function SignedOutProfile({ onConnect, onContinue }: { onConnect: () => void; onContinue: () => void }) {
  return (
    <section aria-labelledby="profile-heading" style={cardStyle}>
      <h2 id="profile-heading" style={headingStyle}>
        Sign in to PiTok
      </h2>
      <p style={{ ...mutedTextStyle, marginTop: 8 }}>
        Connect your Pi account to post, like, follow, and comment.
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 16 }}>
        <button type="button" onClick={onConnect} style={primaryButtonStyle}>
          Login with Pi
        </button>
        <button type="button" onClick={onContinue} style={secondaryButtonStyle}>
          Continue without login
        </button>
      </div>
      <LegalLinks />
    </section>
  );
}

function SignedInProfile({ accessToken, username }: { accessToken: string; username: string }) {
  const { pro, openPaywall, logout, theme, toggleTheme, comingSoon, showToast } = usePitok();
  const { data: profile, error: profileError } = useProfile(accessToken);
  const { data: meState } = useMeState(accessToken);
  const { data: feed, error: feedError, isLoading: isFeedLoading } = useSWR(VIDEOS_FEED_KEY, fetchVideos);
  const [listView, setListView] = useState<"mine" | "liked">("mine");
  const [isEditing, setIsEditing] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [bioDraft, setBioDraft] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const listedVideos =
    listView === "mine"
      ? feed?.filter((video) => video.owner_username === username)
      : feed?.filter((video) => meState?.likedVideoIds.includes(video.id));
  const emptyMessage =
    listView === "mine" ? "You have not posted any videos yet." : "You have not liked any videos yet.";

  const persistChanges = async (changes: ProfileChanges, successMessage: string): Promise<boolean> => {
    setIsSaving(true);
    try {
      await saveProfile(accessToken, changes);
      await mutate(profileKey(accessToken));
      showToast(successMessage);
      return true;
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Could not save your changes.");
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleEditToggle = () => {
    if (isEditing) {
      setIsEditing(false);
      return;
    }
    setBioDraft(profile?.bio ?? "");
    setIsEditing(true);
  };

  const handleSaveBio = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (await persistChanges({ bio: bioDraft.trim() }, "Profile saved.")) {
      setIsEditing(false);
    }
  };

  const handleToggleNotifications = () => {
    if (!profile) return;
    void persistChanges(
      { notificationsEnabled: !profile.notificationsEnabled },
      profile.notificationsEnabled ? "Notifications turned off." : "Notifications turned on.",
    );
  };

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <section aria-labelledby="profile-heading" style={cardStyle}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <h2 id="profile-heading" style={headingStyle}>
            @{username}
          </h2>
          <span style={{ fontSize: 12, fontWeight: 800 }}>{pro.isPro ? "Verified Pro" : "Free account"}</span>
        </div>
        <p style={{ ...mutedTextStyle, marginTop: 8 }}>{profile?.bio || "No bio yet."}</p>
        {profileError && (
          <p role="alert" style={{ ...mutedTextStyle, marginTop: 8 }}>
            Could not load your profile.
          </p>
        )}

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 16 }}>
          <button type="button" onClick={handleEditToggle} aria-expanded={isEditing} style={secondaryButtonStyle}>
            Edit Profile
          </button>
          <button
            type="button"
            onClick={() => setShowSettings((open) => !open)}
            aria-expanded={showSettings}
            style={secondaryButtonStyle}
          >
            Settings
          </button>
          {!pro.isPro && (
            <button type="button" onClick={openPaywall} style={primaryButtonStyle}>
              Go Pro
            </button>
          )}
          <button type="button" onClick={logout} style={secondaryButtonStyle}>
            Logout
          </button>
        </div>

        {isEditing && (
          <form onSubmit={handleSaveBio} style={{ display: "grid", gap: 8, marginTop: 16 }}>
            <label htmlFor="bio-input" style={{ fontSize: 13, fontWeight: 700 }}>
              Bio
            </label>
            <textarea
              id="bio-input"
              value={bioDraft}
              maxLength={280}
              rows={3}
              onChange={(event) => setBioDraft(event.target.value)}
              style={{ ...inputStyle, resize: "vertical" }}
            />
            <div style={{ display: "flex", gap: 8 }}>
              <button type="submit" disabled={isSaving} style={primaryButtonStyle}>
                {isSaving ? "Saving..." : "Save profile"}
              </button>
              <button type="button" onClick={() => setIsEditing(false)} style={secondaryButtonStyle}>
                Cancel
              </button>
            </div>
          </form>
        )}

        {showSettings && (
          <section aria-label="Settings" style={{ display: "grid", gap: 8, marginTop: 16, paddingTop: 16, borderTop: "1px solid var(--pitok-border)" }}>
            <button type="button" onClick={toggleTheme} style={rowButtonStyle}>
              Theme: {theme === "dark" ? "Dark" : "Light"}
            </button>
            <button type="button" onClick={comingSoon} style={rowButtonStyle}>
              Language: English
            </button>
            <button
              type="button"
              role="switch"
              aria-checked={profile?.notificationsEnabled ?? false}
              onClick={handleToggleNotifications}
              disabled={!profile || isSaving}
              style={rowButtonStyle}
            >
              Notifications: {profile?.notificationsEnabled ? "On" : "Off"}
            </button>
            <button type="button" onClick={comingSoon} style={rowButtonStyle}>
              Delete account
            </button>
          </section>
        )}
      </section>

      <section aria-label="Your videos and likes" style={{ display: "grid", gap: 12 }}>
        <div role="group" aria-label="Video lists" style={{ display: "flex", gap: 8 }}>
          <button type="button" aria-pressed={listView === "mine"} onClick={() => setListView("mine")} style={chipStyle(listView === "mine")}>
            My Videos
          </button>
          <button type="button" aria-pressed={listView === "liked"} onClick={() => setListView("liked")} style={chipStyle(listView === "liked")}>
            Liked
          </button>
        </div>
        <VideoList videos={listedVideos} isLoading={isFeedLoading} error={feedError} emptyMessage={emptyMessage} />
      </section>

      <LegalLinks />
    </div>
  );
}
