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

// main app

const app = express();

app.use(express.json());
app.use(cors());

// auth middleware verifyAdmin() function to make sure the admin is only to access post/api/mdfiles
const verifyAdmin = async (req, res, next) => {
  // take AuthHeaders from request headers "Bear with bearer access token"
  const header = req.headers.authorization || " ";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;

  // handle missing token from header
  if (!token) {
    return res
      .status(401)
      .json({ error: "Missing authentication token from request headers" });
  }

  try {
    // retrieve decoded user token
    const decodeTokenData = await getAuth().verifyIdToken(token);
    // check if token email matches admin email
    if (!decodeTokenData.email !== process.env.ADMIN_EMAIL) {
      return res.status(403).json({ error: "Admin acces required" });
    }
    // if admin; assign token data to user
    req.user = decodeTokenData;
    return next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid or expired auth token" });
  }
};

// define multer upload function to handle uploaded file
// using max size of 5 MB for each file
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

// routes (upgraded later )
// GET/api/mdfiles -> public to anyone
// POST/api/mdfiles -> classified to admin only

app.get("/api/mdfiles", (req, res) => {});

app.post(
  "/api/mdfiles/upload",
  verifyAdmin,
  upload.single("file"),
  async (req, res) => {
    const { fileName, fileSize } = req.body;
    // handle missing file
    if (!req.file) {
      return res.status(400).json({ error: "Markdown/text file is required " });
    }
    // can't accept files other than .md or .txt
    if (
      !req.file.originalname.endsWith(".md") ||
      !req.file.originalname.endsWith(".txt")
    ) {
      return res
        .status(400)
        .json({ error: "Only .md and .txt files are allowed" });
    }
    // fileName is required
    if (!fileName) {
      return res.status(400).json({ error: "File Name is required" });
    }

    // get fileSize
    const fileSizeInBytes = req.file.size;
    const fileSizeInKB = (sizeInBytes / 1024).toFixed(2);

    // Convert uploaded .md file buffer to UTF-8 string
    const fileContent = req.file.buffer.toString("utf8");

    // add uploaded file to the NoSQL firebase database
    const docRef = await db.collection("mdfiles").add({
      fileName: fileName || req.file.originalname,
      fileSize: fileSize,
      fileContent: fileContent,
      createdAt: FieldValue.serverTimestamp(),
    });

    // store file object and return it
    const createdFile = await docRef.get();
    return res.status(201).json({ id: createdFile.id, ...createdFile.data() });
  },
);

// LISTEN
const PORT = process.env.PORT;
app.listen(PORT, () => {
  console.log(`server running on port:  ${PORT}`);
});
