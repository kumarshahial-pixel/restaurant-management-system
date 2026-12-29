const fs = require('fs');
const multer = require('multer');
const os = require('os');
const path = require('path');
const cloudinary = require('cloudinary').v2;

const isCloudinaryConfigured = () =>
  Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET &&
      !process.env.CLOUDINARY_CLOUD_NAME.includes('your_')
  );

if (isCloudinaryConfigured()) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dest = process.env.VERCEL ? os.tmpdir() : path.join(__dirname, '..', 'uploads');
    if (!fs.existsSync(dest)) {
      fs.mkdirSync(dest, { recursive: true });
    }
    cb(null, dest);
  },
  filename: (req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
    cb(null, `${unique}${path.extname(file.originalname).toLowerCase()}`);
  },
});

const fileFilter = (req, file, cb) => {
  const allowed = /jpeg|jpg|png|webp/;
  const ext = allowed.test(path.extname(file.originalname).toLowerCase());
  const mime = allowed.test(file.mimetype);
  if (ext && mime) return cb(null, true);
  cb(new Error('Only image files (JPG, JPEG, PNG, WEBP) are allowed'));
};

const upload = multer({ storage, fileFilter, limits: { fileSize: 5 * 1024 * 1024 } });

const uploadImage = async (filePath, mimeType = 'image/png') => {
  if (isCloudinaryConfigured()) {
    const result = await cloudinary.uploader.upload(filePath, { folder: 'chilli-express' });
    fs.unlink(filePath, () => {});
    return result.secure_url;
  }
  if (process.env.VERCEL) {
    const buffer = fs.readFileSync(filePath);
    fs.unlink(filePath, () => {});
    return `data:${mimeType};base64,${buffer.toString('base64')}`;
  }
  return `/uploads/${path.basename(filePath)}`;
};

module.exports = { upload, uploadImage };
