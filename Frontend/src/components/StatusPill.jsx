import { titleCase } from '../utils/format.js';

export default function StatusPill({ status }) {
  return <span className={`status-pill status-${status.toLowerCase()}`}>{titleCase(status)}</span>;
}
