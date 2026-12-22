import { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';

/** Appears after scrolling; its ring shows how far down the page you are. */
export default function BackToTop() {
  const [progress, setProgress] = useState(0);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const update = () => {
      const length = document.documentElement.scrollHeight - window.innerHeight;
      setShown(window.scrollY > 240);
      setProgress(length > 0 ? Math.min(window.scrollY / length, 1) : 0);
    };
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);
  const toTop = () => window.scrollTo({
    top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
  });
  return (
    <button className={`back-to-top ${shown ? 'shown' : ''}`} onClick={toTop} aria-label="Back to top">
      <svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - progress} /></svg>
      <ArrowUp size={18} />
    </button>
  );
}
