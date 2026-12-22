import { Link } from 'react-router-dom';
import { APP_NAME } from '../config/app.js';

export default function Brand({ subtitle }) {
  return (
    <Link to="/" className="brand">
      <img src="/favicon.svg" alt="" width="34" height="34" />
      <span className="brand-copy"><strong>{APP_NAME}</strong>{subtitle && <small>{subtitle}</small>}</span>
    </Link>
  );
}
