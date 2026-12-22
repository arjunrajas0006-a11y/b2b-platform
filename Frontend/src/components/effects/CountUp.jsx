import { useEffect, useRef, useState } from 'react';

const DURATION = 900;

/** Counts to `value`, then on refresh from the old value to the new one. `format` turns the number into text. */
export default function CountUp({ value, format }) {
  const [shown, setShown] = useState(0);
  const current = useRef(0);
  useEffect(() => {
    const from = current.current;
    const set = (number) => { current.current = number; setShown(number); };
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { set(value); return undefined; }
    let frame;
    let start;
    const tick = (time) => {
      start ??= time;
      const progress = Math.min((time - start) / DURATION, 1);
      // The last step uses the exact value, so amounts with paise are not rounded.
      set(progress < 1 ? Math.round(from + (value - from) * (1 - (1 - progress) ** 3)) : value);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return format(shown);
}
