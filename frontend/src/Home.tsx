import { useEffect, useRef, useState } from "react";
import { useAuth } from "../src/context/AuthContext";
import {
  type FileItem,
  fetchFiles,
  uploadFile,
  downloadFile,
  deleteFile,
} from "../src/lib/api";

export default function Home() {
  const imgUrl = "/logo.png";
  const { user, logout } = useAuth();

  const [files, setFiles] = useState<FileItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    setError(null);

    fetchFiles()
      .then(setFiles)
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load files"),
      )
      .finally(() => setLoading(false));
  }, [user]);

  const triggerFilePicker = () => {
    fileInputRef.current?.click();
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    setUploading(true);
    try {
      const created = await uploadFile(file);
      setFiles((prev) => [created, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleDownload = async (file: FileItem) => {
    setError(null);
    try {
      await downloadFile(file.id, file.fileName);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Download failed");
    }
  };

  const handleDelete = async (id: string) => {
    setError(null);
    try {
      await deleteFile(id);
      setFiles((prev) => prev.filter((f) => f.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    }
  };

  const isFiles = files.length > 0;

  return (
    <>
      <main className="flex flex-col items-center justify-center">
        {/* Top bar */}
        <div className="w-full flex items-center justify-end gap-4 px-10 pt-5">
          {user?.email && (
            <span className="text-sm text-black/60">{user.email}</span>
          )}
          <button
            type="button"
            onClick={triggerFilePicker}
            disabled={uploading}
            className="bg-red-600 text-white px-4 py-2 rounded-md hover:bg-red-500 cursor-pointer disabled:opacity-50"
          >
            {uploading ? "Uploading..." : "Upload File"}
          </button>
          <button
            type="button"
            onClick={logout}
            className="border border-black/20 px-4 py-2 rounded-md hover:bg-black/5 cursor-pointer"
          >
            Sign out
          </button>
        </div>

        {/* Hidden file input */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".md,.txt"
          onChange={handleUpload}
          className="hidden"
        />

        {/* Logo & message */}
        <div className="logo w-60 flex">
          <img src={imgUrl} alt="logo" />
        </div>
        <div className="title mt-5 mb-10">
          <h1>
            Organize your <span className="text-red-600">Markdown</span> and
            <span className="text-red-600"> text </span>
            files in one place
          </h1>
        </div>

        {error && (
          <p role="alert" className="text-red-600 mb-4 font-mono text-sm">
            {error}
          </p>
        )}

        {loading ? (
          <p className="text-black/60 font-mono">Loading files...</p>
        ) : isFiles ? (
          <FileList
            files={files}
            onDownload={handleDownload}
            onDelete={handleDelete}
          />
        ) : (
          <div className="text-center">
            <p className="text-red-600 text-xl italic">
              {"// no Markdown or Text files found //"}
            </p>
            <button
              type="button"
              onClick={triggerFilePicker}
              disabled={uploading}
              className="text-red-600 text-xl italic underline cursor-pointer hover:text-red-300 mt-2"
            >
              {uploading ? "Uploading..." : "Upload a File"}
            </button>
          </div>
        )}
      </main>

      <footer className="mt-10">
        <ul className="text-black/50 font-mono text-center">
          <li>Created by Omar Hamdy</li>
          <li className="text-red-700/60 underline">
            <a
              href="https://github.com/omarhamdi2006"
              target="_blank"
              rel="noopener noreferrer"
            >
              GitHub
            </a>
          </li>
        </ul>
      </footer>
    </>
  );
}

interface FileArrayProp {
  files: FileItem[];
  onDownload: (file: FileItem) => void;
  onDelete: (id: string) => void;
}

interface SingleFileProp {
  file: FileItem;
  onDownload: (file: FileItem) => void;
  onDelete: (id: string) => void;
}

function FileList({ files, onDownload, onDelete }: FileArrayProp) {
  return (
    <div className="w-full flex flex-col items-start justify-center px-10 m-5 gap-5">
      {files.map((file) => (
        <FileCard
          key={file.id}
          file={file}
          onDownload={onDownload}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
}

function FileCard({ file, onDownload, onDelete }: SingleFileProp) {
  const sizeKB = Math.max(1, Math.round(file.sizeBytes / 1024));

  return (
    <div className="fileCard w-full flex items-center justify-between gap-4">
      <div className="text min-w-0 max-w-250">
        <p className="font-bold text-2xl truncate">{file.fileName}</p>
        {file.preview && (
          <p className="line-clamp-2 opacity-70">
            <i>Preview: </i>
            {file.preview}
          </p>
        )}
      </div>

      <div className="shrink-0">{sizeKB} KB</div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => onDownload(file)}
          className="btn bg-green-600 text-white p-2 rounded-md hover:bg-green-500 hover:text-white/80 cursor-pointer"
        >
          Download
        </button>
        <button
          type="button"
          onClick={() => onDelete(file.id)}
          className="btn bg-red-600 text-white p-2 rounded-md hover:bg-red-500 hover:text-white/80 cursor-pointer"
        >
          Delete
        </button>
      </div>
    </div>
  );
}