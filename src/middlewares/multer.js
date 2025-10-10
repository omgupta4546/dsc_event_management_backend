import multer from "multer";

/**
 * Multer Configuration
 * Stores files temporarily in memory before uploading to Cloudinary
 */
const storage = multer.memoryStorage();
const upload = multer({ storage });

export default upload;

