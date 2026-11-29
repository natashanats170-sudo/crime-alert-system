import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const canModerate = user && ['moderator', 'admin'].includes(user.role);

  return (
    <nav>
      <strong>Community Crime Alert</strong>
      <Link to='/'>Map</Link>
      <Link to='/report'>Report</Link>
      <Link to='/subscribe'>Get alerts</Link>
      {canModerate && <Link to='/moderate'>Moderation</Link>}
      {user && <Link to='/dashboard'>Dashboard</Link>}
      <span className='spacer' />
      {user ? (
        <button
          className='secondary'
          onClick={() => {
            logout();
            navigate('/');
          }}
        >
          Log out
        </button>
      ) : (
        <Link to='/login'>Staff login</Link>
      )}
    </nav>
  );
}