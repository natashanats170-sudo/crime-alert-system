import { useEffect, useState } from 'react';
import api from '../api/client.js';
import MapView from '../components/MapView.jsx';
import { label } from '../config.js';

export default function ModerationPage() {
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const { data } = await api.get('/moderation/queue');
      setItems(data);
      setError('');
    } catch {
      setError('Could not load the queue.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const act = async (id, action) => {
    try {
      await api.patch(`/moderation/${id}`, { action });
      setItems((list) => list.filter((i) => i.id !== id));
    } catch {
      setError('That action failed. Please try again.');
    }
  };

  return (
    <>
      <div className='card'>
        <h2>Moderation queue</h2>
        <p>Flagged reports are listed first. Verifying a report publishes it on the map and alerts nearby subscribers.</p>
        <button className='secondary' onClick={load}>Refresh</button>
        {error && <p className='msg-err'>{error}</p>}
        {loading && <p>Loading...</p>}
        {!loading && items.length === 0 && <p>Nothing waiting for review.</p>}
      </div>

      {items.map((r) => (
        <div className='card' key={r.id}>
          <div className='row'>
            <strong>{label(r.incident_type)}</strong>
            {r.status === 'flagged' && <span className='badge'>Flagged: {r.flag_reason}</span>}
          </div>
          <p>Occurred: {new Date(r.occurred_at).toLocaleString()}</p>
          {r.description && <p>Description: {r.description}</p>}
          <MapView center={[r.lat, r.lng]} zoom={16} marker={{ lat: r.lat, lng: r.lng }} height='180px' />
          <div className='row'>
            <button onClick={() => act(r.id, 'verify')}>Verify and alert nearby</button>
            <button className='secondary' onClick={() => act(r.id, 'reject')}>Reject</button>
          </div>
        </div>
      ))}
    </>
  );
}