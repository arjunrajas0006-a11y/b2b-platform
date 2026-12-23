import { useEffect, useState } from 'react';
import { ChevronDown, Menu, X } from 'lucide-react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { APP_NAME, CONTACT, DEVELOPER } from '../config/app.js';
import { categories, groupPath } from '../config/materials.js';
import { homePath } from '../config/navigation.js';
import { useAuth } from '../context/AuthContext.jsx';
import Brand from './Brand.jsx';

const links = [
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Help & contact' },
];

/** Header and footer for every page that does not need a login. `compact` leaves out the footer's link lists. */
export default function PublicLayout({ title, compact, children }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);

  useEffect(() => { window.scrollTo(0, 0); setOpen(false); }, [pathname]);
  useEffect(() => {
    document.title = title ? `${title} | ${APP_NAME}` : APP_NAME;
    return () => { document.title = APP_NAME; };
  }, [title]);

  return (
    <div className="public-site">
      <header className="public-header">
        <Brand />
        <button className="icon-button public-menu-toggle" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="public-nav" aria-label={open ? 'Close menu' : 'Open menu'}>
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
        <nav id="public-nav" className={open ? 'public-nav open' : 'public-nav'} aria-label="Main">
          <MaterialsMenu />
          {links.map((link) => <NavLink key={link.to} className="public-link" to={link.to}>{link.label}</NavLink>)}
          <span className="public-nav-actions">
            {user
              ? <Link className="primary-button" to={homePath(user)}>Open my dashboard</Link>
              : <><Link className="secondary-button" to="/login">Log in</Link><Link className="primary-button" to="/register">Register</Link></>}
          </span>
        </nav>
      </header>
      <main className={compact ? 'fill' : undefined}>{children}</main>
      <footer className={compact ? 'public-footer compact' : 'public-footer'}>
        {!compact && <div className="footer-columns">
          {categories.map((category) => (
            <div key={category.slug}>
              <h2><Link to={`/materials/${category.slug}`}>{category.name}</Link></h2>
              <ul>{category.groups.map((group) => <li key={group.name}><Link to={groupPath(category, group)}>{group.name}</Link></li>)}</ul>
            </div>
          ))}
          <div>
            <h2>{APP_NAME}</h2>
            <ul>
              <li><Link to="/about">About</Link></li>
              <li><Link to="/contact">Help & contact</Link></li>
              <li><Link to="/register?role=customer">Register to buy</Link></li>
              <li><Link to="/register?role=supplier">Register to supply</Link></li>
              {CONTACT.email && <li><a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a></li>}
              {CONTACT.phone && <li><a href={`tel:${CONTACT.phone.replace(/\s/g, '')}`}>{CONTACT.phone}</a></li>}
            </ul>
          </div>
        </div>}
        <div className="footer-bottom">
          <p>© {new Date().getFullYear()} {APP_NAME} · <Link to="/photo-credits">Photo credits</Link></p>
          <p>Developed by <strong>{DEVELOPER}</strong></p>
        </div>
      </footer>
    </div>
  );
}

/** The Materials link. On wide screens it opens a panel on hover or keyboard focus. */
function MaterialsMenu() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => { setOpen(false); }, [pathname]);
  return (
    <div
      className={open ? 'mega open' : 'mega'}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
      onKeyDown={(event) => { if (event.key === 'Escape') setOpen(false); }}
      onClick={(event) => { if (event.target.closest('a')) setOpen(false); }}
    >
      <NavLink className="public-link" to="/materials">Materials <ChevronDown className="mega-arrow" size={16} aria-hidden="true" /></NavLink>
      <div className="mega-panel">
        {categories.map((category) => (
          <div key={category.slug}>
            <Link className="mega-title" to={`/materials/${category.slug}`}>{category.name}</Link>
            <ul>{category.groups.map((group) => <li key={group.name}><Link to={groupPath(category, group)}>{group.name}</Link></li>)}</ul>
          </div>
        ))}
      </div>
    </div>
  );
}
