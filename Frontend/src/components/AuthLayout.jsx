import PublicLayout from './PublicLayout.jsx';

export default function AuthLayout({ title, intro, children }) {
  return (
    <PublicLayout title={title}>
      <div className="login-screen">
        <div className="login-form-wrap">
          <h1>{title}</h1>
          {intro && <p className="muted">{intro}</p>}
          {children}
        </div>
      </div>
    </PublicLayout>
  );
}
