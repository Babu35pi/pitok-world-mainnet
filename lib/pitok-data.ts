import useSWR from "swr";
import type { ProStatus } from "./pitok-pro";
import { getJson, postJson } from "./videos-client";

export type MeState = {
  likedVideoIds: string[];
  followingPiUids: string[];
};

export type Comment = {
  id: string;
  username: string;
  body: string;
  created_at: string;
};

export type ProfileDetails = ProStatus & {
  username: string;
  bio: string;
  notificationsEnabled: boolean;
};

export type ProfileChanges = {
  bio?: string;
  notificationsEnabled?: boolean;
};

export type LikeResult = {
  isLiked: boolean;
  totalLikes: number;
};

export const meStateKey = (accessToken: string) => ["me-state", accessToken] as const;
export const profileKey = (accessToken: string) => ["profile", accessToken] as const;
export const commentsKey = (videoId: string) => `/api/videos/${videoId}/comments`;

export function useMeState(accessToken: string | null) {
  return useSWR(accessToken ? meStateKey(accessToken) : null, ([, token]) =>
    postJson<MeState>("/api/me/state", { accessToken: token }),
  );
}

export function useProfile(accessToken: string | null) {
  return useSWR(accessToken ? profileKey(accessToken) : null, ([, token]) =>
    postJson<ProfileDetails>("/api/profile", { accessToken: token }),
  );
}

export function useComments(videoId: string, enabled: boolean) {
  return useSWR(enabled ? commentsKey(videoId) : null, (url: string) =>
    getJson<{ comments: Comment[] }>(url).then((data) => data.comments),
  );
}

export function likeVideo(videoId: string, accessToken: string) {
  return postJson<LikeResult>(`/api/videos/${videoId}/like`, { accessToken });
}

export function followUser(followeePiUid: string, accessToken: string, follow: boolean) {
  return postJson<{ isFollowing: boolean }>("/api/follows", { accessToken, followeePiUid, follow });
}

export function addComment(videoId: string, accessToken: string, body: string) {
  return postJson<Comment>(`/api/videos/${videoId}/comments`, { accessToken, body });
}

export function saveProfile(accessToken: string, changes: ProfileChanges) {
  return postJson<ProfileDetails>("/api/profile", { accessToken, ...changes });
}

export function restoreProStatus(accessToken: string) {
  return postJson<ProStatus & { username: string }>("/api/me", { accessToken });
}
