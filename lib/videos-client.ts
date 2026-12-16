import type { Video } from "./videos";

async function sendJson<T>(url: string, method: "POST" | "DELETE", body: unknown): Promise<T> {
  const response = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(data.error ?? "Request failed. Please try again.");
  return data;
}

export function postJson<T>(url: string, body: unknown): Promise<T> {
  return sendJson<T>(url, "POST", body);
}

export function deleteJson<T>(url: string, body: unknown): Promise<T> {
  return sendJson<T>(url, "DELETE", body);
}

export async function fetchVideos(url: string, accessToken: string | null = null): Promise<Video[]> {
  const response = await fetch(url, {
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
  });
  if (!response.ok) {
    throw new Error("Could not load videos.");
  }
  const data = (await response.json()) as { videos: Video[] };
  return data.videos;
}

export async function uploadVideo(
  accessToken: string,
  file: File,
  title: string,
  category: string,
  tags: string,
  onProgress: (percent: number) => void,
): Promise<Video> {
  const { path, signedUrl } = await postJson<{ path: string; signedUrl: string }>("/api/videos/upload-url", {
    accessToken,
    contentType: file.type,
  });
  await putFile(signedUrl, file, onProgress);
  return postJson<Video>("/api/videos", { accessToken, storagePath: path, title, category, tags });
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
