import { auth } from "./firebase";

const API_URL = import.meta.env.VITE_API_URL;

async function getAuthHeader(): Promise<HeadersInit> {
  const user = auth.currentUser;
  if (!user) throw new Error("Not authenticated");
  const token = await user.getIdToken();
  return { Authorization: `Bearer ${token}` };
}

export interface FileItem {
  id: string;
  fileName: string;
  sizeBytes: number;
  createdAt?: { _seconds: number };
  preview: string;
}

// 1. List files
export async function fetchFiles(): Promise<FileItem[]> {
  const headers = await getAuthHeader();
  const res = await fetch(`${API_URL}/api/files`, { headers });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || "Failed to fetch files");
  }
  return res.json();
}

// 2. Upload a .md or .txt file
export async function uploadFile(file: File): Promise<FileItem> {
  const headers = await getAuthHeader();
  const formData = new FormData();
  formData.append("file", file);

  // Do NOT set Content-Type manually with FormData
  const res = await fetch(`${API_URL}/api/files`, {
    method: "POST",
    headers,
    body: formData,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || "Upload failed");
  }
  return res.json();
}

// 3. Download a file (triggers browser save dialog)
export async function downloadFile(id: string, fileName: string) {
  const headers = await getAuthHeader();
  const res = await fetch(`${API_URL}/api/files/${id}/download`, { headers });

  if (!res.ok) {
    throw new Error("Download failed");
  }

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// 4. Delete a file
export async function deleteFile(id: string): Promise<void> {
  const headers = await getAuthHeader();
  const res = await fetch(`${API_URL}/api/files/${id}`, {
    method: "DELETE",
    headers,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || "Delete failed");
  }
}