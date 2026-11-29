import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const data = await login(email, password);
      navigate(data.role === 'security' ? '/dashboard' : '/moderate');
    } catch {
      setError('Invalid email or password, or too many attempts. Try again later.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className='card' style={{ maxWidth: 420, margin: '2rem auto' }}>
      <h2>Staff login</h2>
      <p>For moderators and authorised security-agency viewers only. Reporters do not need an account.</p>
      <form onSubmit={submit}>
        <label>Email</label>
        <input type='email' value={email} onChange={(e) => setEmail(e.target.value)} required />
        <label>Password</label>
        <input type='password' value={password} onChange={(e) => setPassword(e.target.value)} required />
        <div className='row'>
          <button type='submit' disabled={busy}>{busy ? 'Signing in...' : 'Sign in'}</button>
        </div>
        {error && <p className='msg-err'>{error}</p>}
      </form>
    </div>
  );
}