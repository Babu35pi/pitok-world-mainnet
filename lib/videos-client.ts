import type { Video, VideoCategory } from "./videos";

export type VideoDetails = {
  category: VideoCategory;
  tags: string[];
};

export async function postJson<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) {
    throw new Error(data.error ?? "Request failed. Please try again.");
  }
  return data;
}

export async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) {
    throw new Error(data.error ?? "Request failed. Please try again.");
  }
  return data;
}

export async function fetchVideos(url: string): Promise<Video[]> {
  const data = await getJson<{ videos: Video[] }>(url);
  return data.videos;
}

export async function uploadVideo(
  accessToken: string,
  file: File,
  title: string,
  details: VideoDetails,
  onProgress: (percent: number) => void,
): Promise<Video> {
  const { path, signedUrl } = await postJson<{ path: string; signedUrl: string }>("/api/videos/upload-url", {
    accessToken,
    contentType: file.type,
  });
  await putFile(signedUrl, file, onProgress);
  return postJson<Video>("/api/videos", {
    accessToken,
    storagePath: path,
    title,
    category: details.category,
    tags: details.tags,
  });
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
