const multer = require("multer");
const path = require("path");
const fs = require("fs");

// NEW file for the Advertisement module — deliberately NOT a shared
// import of product/middleware/uploadMiddleware.js, and that file is
// not modified. Product's uploader is image-only; Advertisement needs
// to additionally accept a single video, so it gets its own
// self-contained multer instance following the exact same
// disk-storage pattern already used by product/ and kyc/.
const uploadDir = path.join(__dirname, "../../uploads/advertisements");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const ALLOWED_IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];
const ALLOWED_IMAGE_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp"];
const ALLOWED_VIDEO_MIME_TYPES = ["video/mp4", "video/webm"];
const ALLOWED_VIDEO_EXTENSIONS = [".mp4", ".webm"];

const ALLOWED_MIME_TYPES = [
  ...ALLOWED_IMAGE_MIME_TYPES,
  ...ALLOWED_VIDEO_MIME_TYPES,
];
const ALLOWED_EXTENSIONS = [
  ...ALLOWED_IMAGE_EXTENSIONS,
  ...ALLOWED_VIDEO_EXTENSIONS,
];

// No existing upload middleware in this project sets an explicit
// fileSize limit (product/ only caps file COUNT; kyc/ has no limits
// at all), so there is no in-repo precedent to reuse for the byte
// cap. 20 MB is chosen here as a reasonable explicit ceiling that
// comfortably covers a short promotional video while still bounding
// disk usage per upload, per the task's "use a reasonable explicit
// file-size limit" requirement. This is a judgment call, not a value
// taken from the codebase or the spec — flagged in the final report.
const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024; // 20 MB

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const sellerId = req.seller ? req.seller._id : "unknown";
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${sellerId}-${uniqueSuffix}${ext}`);
  },
});

const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  const isMimeAllowed = ALLOWED_MIME_TYPES.includes(file.mimetype);
  const isExtAllowed = ALLOWED_EXTENSIONS.includes(ext);

  if (!isMimeAllowed || !isExtAllowed) {
    return cb(
      new Error(
        "Only jpg, jpeg, png, webp images or mp4, webm videos are allowed"
      )
    );
  }

  cb(null, true);
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    files: 1,
    fileSize: MAX_FILE_SIZE_BYTES,
  },
});

module.exports = upload;
module.exports.ALLOWED_IMAGE_MIME_TYPES = ALLOWED_IMAGE_MIME_TYPES;
module.exports.ALLOWED_VIDEO_MIME_TYPES = ALLOWED_VIDEO_MIME_TYPES;
