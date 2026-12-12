import { postJson } from "./http-client";
import { MAX_VIDEO_BYTES, type Video, type VideoComment } from "./videos";

export async function fetchVideos(url: string, accessToken: string | null): Promise<Video[]> {
  const response = await fetch(url, {
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
  });
  if (!response.ok) {
    throw new Error("Could not load videos.");
  }
  const data = (await response.json()) as { videos: Video[] };
  return data.videos;
}

export async function fetchComments(url: string): Promise<VideoComment[]> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error("Could not load comments.");
  }
  const data = (await response.json()) as { comments: VideoComment[] };
  return data.comments;
}

export function setVideoLike(
  accessToken: string,
  videoId: string,
  liked: boolean,
): Promise<{ liked: boolean; likeCount: number }> {
  return postJson(`/api/videos/${encodeURIComponent(videoId)}/like`, { accessToken, liked });
}

export function postComment(accessToken: string, videoId: string, body: string): Promise<VideoComment> {
  return postJson<VideoComment>(`/api/videos/${encodeURIComponent(videoId)}/comments`, { accessToken, body });
}

export async function uploadVideo(
  accessToken: string,
  file: File,
  title: string,
  onProgress: (percent: number) => void,
): Promise<Video> {
  if (file.size > MAX_VIDEO_BYTES) {
    throw new Error("Videos must be 100 MB or smaller.");
  }
  const { path, signedUrl } = await postJson<{ path: string; signedUrl: string }>("/api/videos/upload-url", {
    accessToken,
    contentType: file.type,
  });
  await putFile(signedUrl, file, onProgress);
  return postJson<Video>("/api/videos", { accessToken, storagePath: path, title });
}

function putFile(url: string, file: File, onProgress: (percent: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("PUT", url);
    request.setRequestHeader("Content-Type", file.type);
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) {
        resolve();
      } else {
        reject(new Error("Upload failed. Please try again."));
      }
    };
    request.onerror = () => reject(new Error("Upload failed. Please try again."));
    request.send(file);
  });
}
