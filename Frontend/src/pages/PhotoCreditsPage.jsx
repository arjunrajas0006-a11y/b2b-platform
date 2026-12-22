import PublicLayout from '../components/PublicLayout.jsx';
import { photos } from '../config/photos.js';
import SplitTitle from '../components/effects/SplitTitle.jsx';

export default function PhotoCreditsPage() {
  return (
    <PublicLayout title="Photo credits">
      <section className="page-hero"><div><SplitTitle>Photo credits</SplitTitle><p>Product photos are illustrations, not stock from a particular supplier. They are resized, and shown cropped on some screens.</p></div></section>
      <section className="public-section">
        <ul className="credit-list">
          {Object.entries(photos).map(([name, photo]) => (
            <li key={name}>
              <strong>{name}:</strong> <a href={photo.source}>{photo.title}</a>{photo.author && ` by ${photo.author}`},{' '}
              {photo.licenseUrl ? <a href={photo.licenseUrl}>{photo.license}</a> : photo.license}
            </li>
          ))}
        </ul>
      </section>
    </PublicLayout>
  );
}
