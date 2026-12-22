import { api } from '../api/client.js';

/** Ask Cloudinary for a photo cropped to this size, in the best format for the browser. */
export function photoUrl(url, width, height) {
  return url.replace('/image/upload/', `/image/upload/c_fill,w_${width},h_${height},f_auto,q_auto/`);
}

/**
 * Create or update a record whose form has an `image_url` photo field (a new File, the current URL or null).
 * Returns an error if the record was saved but its photo was not.
 */
export async function saveWithPhoto(endpoint, record, { image_url: photo, ...values }) {
  const response = await (record.id ? api.put(`${endpoint}/${record.id}`, values) : api.post(endpoint, values));
  const path = `${endpoint}/${response.data.data.id}/image`;
  try {
    if (photo instanceof File) {
      const form = new FormData();
      form.append('image', photo);
      await api.put(path, form, { timeout: 120000 });
    } else if (!photo && record.image_url) {
      await api.delete(path);
    }
  } catch (error) { return error; }
  return null;
}
