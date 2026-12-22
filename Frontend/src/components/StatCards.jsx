import { Link } from 'react-router-dom';
import { hasPermission } from '../config/navigation.js';
import { useAuth } from '../context/AuthContext.jsx';
import CountUp from './effects/CountUp.jsx';

/** `cards`: [{ key, label, icon, to, permission, format }]. Shows a dash until `data` is loaded. */
export default function StatCards({ cards, data }) {
  const { user } = useAuth();
  return (
    <div className="stats-grid">
      {cards.map(({ key, label, icon: Icon, to, permission, format = (value) => value.toLocaleString('en-IN') }) => {
        const content = <><span className="card-icon"><Icon size={22} /></span><span className="stat-value" style={{ '--length': data ? String(format(data[key])).length : 1 }}>{!data ? '–' : typeof data[key] === 'number' ? <CountUp value={data[key]} format={format} /> : format(data[key])}</span><span className="stat-label">{label}</span></>;
        return to && (!permission || hasPermission(user, permission))
          ? <Link key={key} to={to} className="panel stat-card fill-card">{content}</Link>
          : <div key={key} className="panel stat-card">{content}</div>;
      })}
    </div>
  );
}
