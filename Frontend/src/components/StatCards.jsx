import { Link } from 'react-router-dom';
import { hasPermission } from '../config/navigation.js';
import { useAuth } from '../context/AuthContext.jsx';

/** `cards`: [{ key, label, icon, to, permission, format }]. Shows a dash until `data` is loaded. */
export default function StatCards({ cards, data }) {
  const { user } = useAuth();
  return (
    <div className="stats-grid">
      {cards.map(({ key, label, icon: Icon, to, permission, format = (value) => value.toLocaleString('en-IN') }) => {
        const content = <><Icon size={20} /><span className="stat-value">{data ? format(data[key]) : '–'}</span><span className="stat-label">{label}</span></>;
        return to && (!permission || hasPermission(user, permission))
          ? <Link key={key} to={to} className="panel stat-card">{content}</Link>
          : <div key={key} className="panel stat-card">{content}</div>;
      })}
    </div>
  );
}
