import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

/** Native <dialog>: focus trapping, Escape and focus return come from the browser. */
export default function Modal({ title, children, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} className="modal-panel" aria-label={title} onCancel={(event) => { event.preventDefault(); onClose(); }}>
      <div className="modal-header"><h2>{title}</h2><button className="icon-button" onClick={onClose} aria-label="Close"><X size={20} /></button></div>
      {children}
    </dialog>
  );
}
