import { useInView } from '../../hooks/useInView.js';

/** Slides an element in the first time it is scrolled into view. `as` keeps the markup it replaces, for example "li". */
export default function Reveal({ as: Tag = 'div', from = 'bottom', delay = 0, className = '', children, ...props }) {
  const [ref, inView] = useInView();
  return (
    <Tag ref={ref} className={`reveal reveal-${from} ${inView ? 'in-view' : ''} ${className}`} style={{ animationDelay: `${delay}s` }} {...props}>
      {children}
    </Tag>
  );
}
