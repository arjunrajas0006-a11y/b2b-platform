import { Package } from 'lucide-react';
import { photos } from '../config/photos.js';

/** The photo of a product group. Groups without one in photos.js get a plain placeholder. */
export default function MaterialPhoto({ name, eager = false }) {
  const photo = photos[name];
  if (!photo) return <span className="photo photo-empty"><Package size={34} strokeWidth={1.5} aria-hidden="true" /></span>;
  return <img className="photo" src={`/products/${photo.file}`} alt="" width="800" height="500" loading={eager ? 'eager' : 'lazy'} />;
}
