import { NavLink } from 'react-router-dom';
import { X } from 'lucide-react';
import { canSee, navigation, portalName } from '../config/navigation.js';
import { useAuth } from '../context/AuthContext.jsx';
import Brand from './Brand.jsx';

export default function Sidebar({ mobileOpen, onClose }) {
  const { user } = useAuth();
  return (
    <>
      {mobileOpen && <button className="sidebar-scrim" onClick={onClose} aria-label="Close navigation" />}
      <aside className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
        <div className="brand-row">
          <Brand subtitle={portalName(user)} />
          <button className="icon-button sidebar-close" onClick={onClose} aria-label="Close sidebar"><X size={19} /></button>
        </div>
        <nav className="side-nav" aria-label="Main">
          {navigation.filter((item) => canSee(item, user)).map(({ path, label, icon: Icon }) => (
            <NavLink key={path} to={path} onClick={onClose} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <Icon size={18} /><span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </aside>
    </>
  );
}
