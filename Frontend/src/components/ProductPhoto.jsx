import { Package } from 'lucide-react';
import { photoUrl } from '../utils/images.js';

/** Small square photo of a product or listing. */
export default function ProductPhoto({ url }) {
  if (!url) return <span className="product-photo"><Package size={20} strokeWidth={1.5} aria-hidden="true" /></span>;
  return <img className="product-photo" src={photoUrl(url, 112, 112)} alt="" width="56" height="56" loading="lazy" />;
}
