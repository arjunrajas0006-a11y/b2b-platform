export default function Spinner({ label = 'Loading…', fullPage = false }) {
  return <div className={fullPage ? 'spinner-screen' : 'spinner-inline'}><span className="spinner" />{label}</div>;
}
