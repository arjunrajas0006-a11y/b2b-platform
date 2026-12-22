import { useEffect, useState } from 'react';
import { APP_NAME } from '../../config/app.js';

const SEEN_KEY = 'b2b_preloader_seen';

/** Opening curtain, shown once per browser tab. */
export default function Preloader() {
  const [stage, setStage] = useState(() => (
    sessionStorage.getItem(SEEN_KEY) || window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'done' : 'show'
  ));
  useEffect(() => {
    if (stage === 'done') return undefined;
    const timer = setTimeout(() => {
      sessionStorage.setItem(SEEN_KEY, '1');
      setStage(stage === 'show' ? 'leave' : 'done');
    }, stage === 'show' ? 900 : 600);
    return () => clearTimeout(timer);
  }, [stage]);
  if (stage === 'done') return null;
  return (
    <div className={`preloader ${stage === 'leave' ? 'preloader-leave' : ''}`} aria-hidden="true">
      {[...APP_NAME.toUpperCase()].map((char, index) => (
        <span key={index} className={char === ' ' ? 'gap' : ''} style={{ animationDelay: `${index * 0.07}s` }}>{char}</span>
      ))}
    </div>
  );
}
