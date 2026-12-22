export default function ErrorNotice({ message, onRetry }) {
  if (!message) return null;
  return (
    <div className="inline-alert error-alert" role="alert">
      {message} {onRetry && <button type="button" className="text-button" onClick={onRetry}>Try again</button>}
    </div>
  );
}
