const cloudinary = require('../config/cloudinary');

const extractPublicId = (url) => {
  if (!url || typeof url !== 'string') return null;
  const match = url.match(/\/upload\/(?:[^/]+\/)*v\d+\/(.+)\.[a-zA-Z0-9]+$/);
  if (match) return match[1];
  const fallback = url.match(/\/upload\/(?:[^/]+\/)?(.+)\.[a-zA-Z0-9]+$/);
  return fallback ? fallback[1] : null;
};

const detectResourceType = (url) => {
  if (!url) return 'image';
  if (url.includes('/video/upload/')) return 'video';
  if (url.includes('/raw/upload/')) return 'raw';
  return 'image';
};

async function destroyCloudinaryUrls(urls = []) {
  const unique = [...new Set(urls.filter(Boolean))];
  await Promise.all(
    unique.map(async (url) => {
      const publicId = extractPublicId(url);
      if (!publicId) return;
      const resourceType = detectResourceType(url);
      try {
        await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
      } catch (err) {
        console.error(`Cloudinary destroy failed (${publicId}):`, err.message);
      }
    })
  );
}

const escapeRegex = (str = '') => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

module.exports = { extractPublicId, destroyCloudinaryUrls, escapeRegex };
