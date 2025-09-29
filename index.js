import multer from "multer";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import sanitize from "sanitize-filename";
import { ragChain } from "./entry.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Configure storage to preserve original filenames
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, "data/");
  },
  filename: function (req, file, cb) {
    // Sanitize the original filename to prevent path traversal attacks
    const sanitizedName = sanitize(file.originalname);
    const timestamp = Date.now();
    const ext = path.extname(sanitizedName);
    const nameWithoutExt = path.basename(sanitizedName, ext);

    // Format: originalname-timestamp.ext to prevent collisions
    cb(null, `${nameWithoutExt}-${timestamp}${ext}`);
  },
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/pdf",
    ];

    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`File type ${file.mimetype} is not allowed.`));
    }
  },
});

const app = express();

app.use(express.json());

app.get("/", (_, res) => {
  res.send({
    msg: "Server is Live now",
  });
});

app.post("/upload", (req, res) => {
  upload.array("file")(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({
          error: "File exceeds the size limit of 5MB.",
        });
      }
      return res.status(400).json({
        error: `Upload error: ${err.message}`,
      });
    } else if (err) {
      return res.status(400).json({
        error: err.message,
      });
    }

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        error: "No files uploaded.",
      });
    }

    res.status(200).json({
      message: "Files uploaded successfully",
      files: req.files.map((file) => ({
        originalName: file.originalname,
        storedName: file.filename,
        size: file.size,
        type: file.mimetype,
        path: file.path,
      })),
    });
  });
});

app.post("/query", async (req, res) => {
  try {
    const { query } = req.body;

    if (!query) {
      return res.status(400).json({
        error: "Query parameter is required.",
      });
    }

    const response = await ragChain(query);

    res.json({
      response: response,
    });
  } catch (error) {
    res.status(500).json({
      error: "An error occurred while processing your query.",
      details: error.message,
    });
  }
});

app.listen(3000, () => {
  console.log("Listening on http://localhost:3000");
});
