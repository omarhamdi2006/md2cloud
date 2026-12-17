import "dotenv/config";
import express from "express";
import cors from "cors";
import multer from "multer";
// import dbAdmin from "firebase-admin";
import { initializeApp, cert } from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";

// decode service account to auth firebase
const serviceAccount = JSON.parse(
  Buffer.from(process.env.FIREBASE_SERVICE_ACCOUNT_BASE64, "base64").toString(
    "utf8",
  ),
);

// initialize firebaSE WITH SERV ACC CERT
initializeApp({
  credential: cert(serviceAccount),
});
const db = getFirestore();
const auth = getAuth();

// main app

const app = express();

app.use(express.json());
// cors restricted to the frontend; localhost and deployed frontend domain
app.use(
  cors({
    origin: ["http://localhost:5173", "https://your-frontend-domain.web.app"],
  }),
);

// auth middleware requiredAuth() function
async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;

  if (!token) {
    return res.status(401).json({ error: "Missing auth token" });
  }

  try {
    const decoded = await auth.verifyIdToken(token);
    req.user = decoded; // contains req.user.uid and req.user.email
    return next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}
// define multer upload function to handle uploaded file
// using max size of 5 MB for each file
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 900 * 1024, files: 1 }, // 900 KB max
});

// routes (upgraded later )
// GET/api/mdfiles -> public to anyone
// POST/api/mdfiles -> classified to admin only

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

  // 1. Create the sanitized filename here
  const safeFileName = req.file.originalname
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 120);

  // 2. Save safeFileName to Firestore instead of req.file.originalname
  const docRef = await db.collection("files").add({
    ownerId: req.user.uid,
    fileName: safeFileName,
    sizeBytes: req.file.size,
    content: req.file.buffer.toString("utf8"),
    createdAt: FieldValue.serverTimestamp(),
  });

  // 3. Return safeFileName in the response
  return res.status(201).json({
    id: docRef.id,
    fileName: safeFileName,
    sizeBytes: req.file.size,
  });
});
// 2. List only the logged-in user's files
app.get("/api/files", requireAuth, async (req, res) => {
  const snapshot = await db
    .collection("files")
    .where("ownerId", "==", req.user.uid)
    .orderBy("createdAt", "desc")
    .select("fileName", "sizeBytes", "createdAt") // Don't send full file contents in the list view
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

  res.setHeader("X-Content-Type-Options", "nosniff");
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

  // Catch Multer errors specifically (e.g., file larger than 900 KB)
  if (err.code === "LIMIT_FILE_SIZE") {
    return res.status(413).json({ error: "File is too large (max 900 KB)" });
  }

  return res.status(500).json({ error: "Internal server error" });
});

// LISTEN
const PORT = process.env.PORT;
app.listen(PORT, () => {
  console.log(`server running on port:  ${PORT}`);
});
