/**
 * Browser-direct Cloudinary uploads (no backend).
 * Uses an unsigned upload preset — secrets never leave Cloudinary console.
 *
 * Required env:
 *   VITE_CLOUDINARY_CLOUD_NAME
 *   VITE_CLOUDINARY_UPLOAD_PRESET
 */

const CLOUD_NAME = (import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || '').trim();
const UPLOAD_PRESET = (import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || '').trim();

export function isCloudinaryConfigured() {
  return Boolean(CLOUD_NAME && UPLOAD_PRESET);
}

/**
 * @param {File} file
 * @param {'products'|'branding'|'custom-orders'} _folder  reserved for tags / future use
 * @returns {Promise<{ url: string, publicId: string, deleteToken?: string }>}
 */
export async function uploadToCloudinary(file, _folder = 'products') {
  if (!file) throw new Error('No file selected');
  if (!isCloudinaryConfigured()) {
    throw new Error('Photo upload unavailable');
  }

  // Folder is locked on the unsigned preset (`galla`) — do not override from the client.
  const form = new FormData();
  form.append('file', file);
  form.append('upload_preset', UPLOAD_PRESET);
  if (_folder) {
    form.append('tags', `galla,${_folder}`);
  }

  const uploadUrl = `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`;
  const response = await fetch(uploadUrl, { method: 'POST', body: form });
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const msg = data.error?.message || data.message || 'Cloudinary upload failed';
    if (/preset|unsigned|not allowed|401|403/i.test(msg)) {
      throw new Error('Photo upload unavailable');
    }
    throw new Error(msg);
  }

  return {
    url: data.secure_url || data.url,
    publicId: data.public_id,
    deleteToken: data.delete_token || undefined,
  };
}

/**
 * Best-effort delete without backend secrets.
 * Uses the ~10min delete_token from unsigned upload when available.
 */
export async function destroyCloudinaryAsset(publicId, deleteToken) {
  if (!publicId && !deleteToken) return { success: true };

  if (deleteToken && CLOUD_NAME) {
    try {
      const form = new FormData();
      form.append('token', deleteToken);
      const res = await fetch(
        `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/delete_by_token`,
        { method: 'POST', body: form }
      );
      if (res.ok) return { success: true };
    } catch {
      /* ignore — local state already cleared */
    }
  }

  // Without BE Admin API, orphaned assets may remain until cleaned in Console.
  return { success: true, orphaned: Boolean(publicId) };
}
