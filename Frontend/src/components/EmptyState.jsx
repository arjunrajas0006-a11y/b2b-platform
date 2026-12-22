import { Link } from 'react-router-dom';

/** Explains why a list is empty and what to do next. */
export default function EmptyState({ icon: Icon, title, text, to, action }) {
  return (
    <div className="empty-list">
      <span className="empty-icon"><Icon size={26} strokeWidth={1.7} aria-hidden="true" /></span>
      <h2>{title}</h2>
      <p>{text}</p>
      {to && <Link className="primary-button" to={to}>{action}</Link>}
    </div>
  );
}
