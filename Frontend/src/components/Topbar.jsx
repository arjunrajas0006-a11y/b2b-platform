import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronDown, LockKeyhole, LogOut, Menu, UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import Avatar from './Avatar.jsx';
import NotificationBell from './NotificationBell.jsx';
import { titleCase } from '../utils/format.js';

export default function Topbar({ onMenu }) {
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (!menuOpen) return undefined;
    const close = (event) => { if (event.key === 'Escape') setMenuOpen(false); };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [menuOpen]);

  const handleLogout = () => {
    flushSync(logout); // first leave the page, so the next login does not return to it
    navigate('/login', { replace: true });
  };

  return (
    <header className="topbar">
      <button className="icon-button menu-toggle" onClick={onMenu} aria-label="Open navigation"><Menu size={21} /></button>
      <NotificationBell />
      <div className="profile-menu-wrap">
        <button className="profile-trigger" onClick={() => setMenuOpen((open) => !open)} aria-expanded={menuOpen}>
          <Avatar user={user} />
          <span className="profile-trigger-copy"><strong>{user?.name}</strong><small>{titleCase(user?.role)}</small></span>
          <ChevronDown size={15} />
        </button>
        {menuOpen && (
          <>
            <button className="click-catcher" onClick={() => setMenuOpen(false)} aria-label="Close profile menu" />
            <div className="profile-dropdown">
              <Link to="/profile" onClick={() => setMenuOpen(false)}><UserRound size={16} /> My profile</Link>
              <Link to="/change-password" onClick={() => setMenuOpen(false)}><LockKeyhole size={16} /> Change password</Link>
              <button onClick={handleLogout}><LogOut size={16} /> Log out</button>
            </div>
          </>
        )}
      </div>
    </header>
  );
}
