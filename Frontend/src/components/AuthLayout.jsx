import MaterialPhoto from './MaterialPhoto.jsx';
import PublicLayout from './PublicLayout.jsx';
import SplitTitle from './effects/SplitTitle.jsx';

const welcome = {
  photo: 'Long steel', title: 'Quotations, orders and deliveries in one place.',
  points: ['Compare offers on price, delivery and payment terms', 'Follow every order from confirmation to delivery', 'Keep invoices and documents with the order'],
};

/** The form on one side and a photo with a short text on the other. The photo side is hidden on small screens. */
export default function AuthLayout({ title, intro, aside = welcome, children }) {
  const List = aside.ordered ? 'ol' : 'ul';
  return (
    <PublicLayout title={title} compact>
      <div className="auth-screen">
        <aside className="auth-aside">
          <MaterialPhoto key={aside.photo} name={aside.photo} eager />
          <div className="auth-aside-copy">
            <h2>{aside.title}</h2>
            <List>{aside.points.map((point) => <li key={point}>{point}</li>)}</List>
          </div>
        </aside>
        <div className="auth-form">
          <div className="login-form-wrap">
            <div><SplitTitle>{title}</SplitTitle>{intro && <p className="muted">{intro}</p>}</div>
            {children}
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
