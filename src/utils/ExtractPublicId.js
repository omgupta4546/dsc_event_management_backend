/**
 * Extracts Cloudinary public_id from a Cloudinary URL
 * @param {string} url - Full Cloudinary URL
 * @returns {string|null} - Extracted public_id or null if invalid
 */
export const extractPublicId = (url) => {
  try {
    const parsedUrl = new URL(url);
    const pathParts = parsedUrl.pathname.split('/');

    // Find where "upload" occurs in the URL path
    const uploadIndex = pathParts.indexOf('upload');
    if (uploadIndex === -1) return null;

    // Take everything after /upload/
    const filePathParts = pathParts.slice(uploadIndex + 1);

    // Filter out Cloudinary version folder (like v1762946787)
    const filteredParts = filePathParts.filter((part) => !/^v\d+$/.test(part));

    // Remove the file extension (.jpg, .png, etc.)
    const lastPart = filteredParts.pop();
    const fileNameWithoutExt = lastPart.substring(0, lastPart.lastIndexOf('.'));

    // Rebuild the full public_id (including folder, e.g. event_images/xyz)
    const publicId = [...filteredParts, fileNameWithoutExt].join('/');

    return publicId;
  } catch (error) {
    console.error('❌ Error extracting Cloudinary public_id:', error);
    return null;
  }
};
