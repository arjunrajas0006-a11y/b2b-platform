import { useEffect, useState } from 'react';
import { Bell } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { api } from '../api/client.js';
import { useLoad } from '../hooks/useLoad.js';
import { formatDate } from '../utils/format.js';

export default function NotificationBell() {
  const { pathname } = useLocation();
  const { data, meta, reload } = useLoad('/notifications');
  const [open, setOpen] = useState(false);
  const unread = meta?.unread || 0;

  useEffect(() => { setOpen(false); reload(); }, [pathname, reload]);
  useEffect(() => {
    const timer = setInterval(() => { if (!document.hidden) reload(); }, 60000);
    return () => clearInterval(timer);
  }, [reload]);

  // Marked as read on closing, so new entries stay highlighted while the list is open.
  const close = async () => {
    setOpen(false);
    if (!unread) return;
    await api.post('/notifications/read').catch(() => {});
    reload();
  };

  return (
    <div className="bell-wrap" onKeyDown={(event) => { if (event.key === 'Escape' && open) close(); }}>
      <button className="icon-button" onClick={() => (open ? close() : setOpen(true))} aria-expanded={open} aria-label={`Notifications, ${unread} unread`}>
        <Bell size={20} />{unread > 0 && <span className="bell-count">{unread > 99 ? '99+' : unread}</span>}
      </button>
      {open && (
        <>
          <button className="click-catcher" onClick={close} aria-label="Close notifications" />
          <div className="profile-dropdown bell-panel">
            {!data?.length && <p className="muted">No notifications yet</p>}
            {data?.map((item) => (
              <Link key={item.id} to={item.link} onClick={close} className={item.is_read ? '' : 'unread'}>
                <span>{item.text}<small>{formatDate(item.created_at)}</small></span>
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
