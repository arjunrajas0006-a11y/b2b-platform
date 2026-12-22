import { getInitials } from '../utils/format.js';

export default function Avatar({ user, large = false }) {
  const className = `avatar ${large ? 'avatar-large' : ''}`;
  return user?.image_url ? <img className={className} src={user.image_url} alt="" /> : <span className={className}>{getInitials(user)}</span>;
}
