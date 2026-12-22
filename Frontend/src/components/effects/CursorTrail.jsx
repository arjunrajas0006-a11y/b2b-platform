import { useEffect, useRef } from 'react';

/** A ring that follows the mouse and grows over links and buttons. The normal cursor stays visible. */
export default function CursorTrail() {
  const ref = useRef(null);
  useEffect(() => {
    if (!window.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches) return undefined;
    const ring = ref.current;
    const target = { x: 0, y: 0 };
    const current = { x: 0, y: 0 };
    let frame = null;
    let visible = false;
    const draw = () => {
      current.x += (target.x - current.x) * 0.2;
      current.y += (target.y - current.y) * 0.2;
      ring.style.translate = `${current.x}px ${current.y}px`;
      const moving = Math.abs(target.x - current.x) + Math.abs(target.y - current.y) > 0.3;
      frame = moving ? requestAnimationFrame(draw) : null; // idle when the mouse rests
    };
    const move = (event) => {
      target.x = event.clientX;
      target.y = event.clientY;
      if (!visible) { Object.assign(current, target); visible = true; ring.classList.add('visible'); }
      ring.classList.toggle('grow', Boolean(event.target.closest?.('a, button, select, label')));
      frame ??= requestAnimationFrame(draw);
    };
    const leave = () => { visible = false; ring.classList.remove('visible'); };
    window.addEventListener('pointermove', move, { passive: true });
    document.documentElement.addEventListener('pointerleave', leave);
    return () => {
      window.removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', leave);
      cancelAnimationFrame(frame);
    };
  }, []);
  return <div ref={ref} className="cursor-trail" aria-hidden="true" />;
}
