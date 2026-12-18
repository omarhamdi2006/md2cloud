import "dotenv/config";
import path from "path"; // <-- Added (needed for path.extname)
import express from "express";
import cors from "cors";
import multer from "multer";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import { initializeApp, cert } from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";

// rate limiter: 100 requests per 15 minutes per IP
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

const encodedServiceAccount = process.env.FIREBASE_SERVICE_ACCOUNT_BASE64;
if (!encodedServiceAccount) {
  throw new Error("FIREBASE_SERVICE_ACCOUNT_BASE64 is required");
}

const serviceAccount = JSON.parse(
  Buffer.from(encodedServiceAccount, "base64").toString("utf8"),
);
const projectId = process.env.FIREBASE_PROJECT_ID;
if (!projectId) {
  throw new Error(
    "FIREBASE_PROJECT_ID is required and must match VITE_FIREBASE_PROJECT_ID in the frontend",
  );
}
if (serviceAccount.project_id !== projectId) {
  throw new Error(
    "Firebase project mismatch: use a service account from the project configured by FIREBASE_PROJECT_ID",
  );
}

// initialize firebase with service account cert
initializeApp({
  credential: cert(serviceAccount),
  projectId,
});
const db = getFirestore("default");
const auth = getAuth();

// main app
const app = express();

// calling rate limiter and helmet before any routes are defined to apply them globally
app.use(helmet());
app.use("/api", limiter);

app.use(express.json());
// cors restricted to the frontend; localhost and deployed frontend domain
app.use(
  cors({
    origin: ["http://localhost:5173", "https://your-frontend-domain.web.app"],
  }),
);

// check if a buffer is valid UTF-8
function isValidUtf8(buffer) {
  const decoded = buffer.toString("utf8");

  // Reject invalid UTF-8 sequences
  if (!Buffer.from(decoded, "utf8").equals(buffer)) {
    return false;
  }

  // Reject null bytes (common in binary files)
  if (buffer.includes(0)) {
    return false;
  }

  return true;
}

// auth middleware requireAuth()
async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;

  if (!token) {
    return res.status(401).json({ error: "Missing auth token" });
  }

  try {
    const decoded = await auth.verifyIdToken(token, true); // verify the token and check if revoked
    req.user = decoded; // contains req.user.uid and req.user.email
    return next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}

// multer upload config (900 KB max to stay under Firestore's 1 MiB document limit)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 900 * 1024, files: 1 },
});

// 1. Upload a .md or .txt file

// constants for file limits
const MAX_FILES_PER_USER = 50;
const MAX_STORAGE_PER_USER = 10 * 1024 * 1024;

app.post("/api/files", requireAuth, upload.single("file"), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "File is required" });
  }

  const allowed = [".md", ".txt"];

  const ext = path.extname(req.file.originalname).toLowerCase();
  if (!allowed.includes(ext)) {
    return res
      .status(400)
      .json({ error: "Only .md and .txt files are allowed" });
  }

  const safeFileName = req.file.originalname
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 120);

  if (!isValidUtf8(req.file.buffer)) {
    return res.status(400).json({ error: "Invalid UTF-8 content" });
  }

  const content = req.file.buffer.toString("utf8");
  const preview = content.slice(0, 200);

  // check user storage usage and file count
  const uid = req.user.uid;
  const fileSize = req.file.size;

  // this collection reference was made to record storage for each user and file count to maintain the limits in uploading for each user and ALSO not read every file document to calculate the total storage used by the user (which would be inefficient)
  // this collection reference will be treated  using transactions to avoid race conditions and ensure atomic updates
  const usageRef = db.collection("userStorage").doc(uid);
  // file ref to add file to add files to file collection
  const fileRef = db.collection("files").doc();

  try {
    await db.runTransaction(async (transaction) => {
      const usageDoc = await transaction.get(usageRef);

      // get current file count for user
      const currentFileCount = usageDoc.exists ? usageDoc.data().fileCount : 0;
      // get current total size for user
      const currentTotalSize = usageDoc.exists
        ? usageDoc.data().totalSizeBytes
        : 0;

      // throw file limit or storage limit errors if files or storage exceeds the defined consts
      if (currentFileCount >= MAX_FILES_PER_USER) {
        throw new Error("FILE_LIMIT_REACHED");
      }

      if (currentTotalSize + fileSize > MAX_STORAGE_PER_USER) {
        throw new Error("STORAGE_LIMIT_REACHED");
      }

      // use fileRef in a transaction to upload files
      transaction.set(fileRef, {
        ownerId: req.user.uid,
        fileName: safeFileName,
        sizeBytes: req.file.size,
        content,
        preview,
        createdAt: FieldValue.serverTimestamp(),
      });

      // update usageStorage collection documents using usageRef for each user
      transaction.set(usageRef, {
        fileCount: currentFileCount + 1,
        totalSizeBytes: currentTotalSize + fileSize,
      });
    });

    return res.status(201).json({
      id: fileRef.id,
      fileName: safeFileName,
      sizeBytes: fileSize,
      preview,
    });
  } catch (error) {
    if (error.message === "FILE_LIMIT_REACHED") {
      return res.status(403).json({
        error: "You have reached your maximum file limit.",
      });
    }

    if (error.message === "STORAGE_LIMIT_REACHED") {
      return res.status(403).json({
        error: "You have reached your storage limit.",
      });
    }

    throw error;
  }
});

// 2. List only the logged-in user's files
app.get("/api/files", requireAuth, async (req, res) => {
  const snapshot = await db
    .collection("files")
    .where("ownerId", "==", req.user.uid)
    .orderBy("createdAt", "desc")
    .select("fileName", "sizeBytes", "preview", "createdAt")
    .get();

  const files = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  res.json(files);
});

// 3. Download a specific file (checks ownership!)
app.get("/api/files/:id/download", requireAuth, async (req, res) => {
  const doc = await db.collection("files").doc(req.params.id).get();
  if (!doc.exists) return res.status(404).json({ error: "File not found" });

  const file = doc.data();
  if (file.ownerId !== req.user.uid) {
    return res.status(403).json({ error: "Forbidden" });
  }

  res.setHeader("X-Content-Type-Options", "nosniff"); // prevent MIME type sniffing and xss attacks
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="${file.fileName}"`,
  );
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  return res.send(file.content);
});

// 4. Delete a file (checks ownership!)
app.delete("/api/files/:id", requireAuth, async (req, res) => {
  const docRef = db.collection("files").doc(req.params.id);
  const doc = await docRef.get();
  if (!doc.exists) return res.status(404).json({ error: "File not found" });

  if (doc.data().ownerId !== req.user.uid) {
    return res.status(403).json({ error: "Forbidden" });
  }

  await docRef.delete();
  return res.json({ deleted: true });
});

// catch server errors on any route
app.use((err, req, res, next) => {
  console.error(err);

  if (err.code === "LIMIT_FILE_SIZE") {
    return res.status(413).json({ error: "File is too large (max 900 KB)" });
  }

  return res.status(500).json({ error: "Internal server error" });
});

// LISTEN
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`server running on port: ${PORT}`);
});
