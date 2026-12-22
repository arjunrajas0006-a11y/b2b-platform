import { Children } from 'react';
import { useInView } from '../../hooks/useInView.js';

/** Heading whose letters slide in one by one. Screen readers get the plain text. */
export default function SplitTitle({ as: Tag = 'h1', className = '', children }) {
  const text = Children.toArray(children).join('');
  const [ref, inView] = useInView();
  const step = Math.min(0.03, 0.6 / Math.max(text.length, 1)); // long titles must not take longer
  let index = 0;
  return (
    <Tag ref={ref} className={`split-title ${inView ? 'in-view' : ''} ${className}`}>
      <span className="visually-hidden">{text}</span>
      <span key={text} aria-hidden="true">
        {text.split(' ').map((word, wordIndex) => (
          <span key={wordIndex}>
            {wordIndex > 0 && ' '}
            <span className="split-word">
              {[...word].map((char, charIndex) => <span key={charIndex} className="split-char" style={{ animationDelay: `${(index++ * step).toFixed(3)}s` }}>{char}</span>)}
            </span>
          </span>
        ))}
      </span>
    </Tag>
  );
}
