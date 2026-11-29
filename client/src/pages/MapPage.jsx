import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client.js';
import MapView from '../components/MapView.jsx';

const NONE = [];

export default function MapPage() {
  const [days, setDays] = useState(30);
  const [view, setView] = useState('hotspots');
  const [incidents, setIncidents] = useState(NONE);
  const [hotspots, setHotspots] = useState(NONE);
  const [error, setError] = useState('');
  const [updated, setUpdated] = useState(null);

  const load = useCallback(async () => {
    try {
      const [i, h] = await Promise.all([
        api.get('/map/incidents', { params: { days } }),
        api.get('/map/hotspots', { params: { days } }),
      ]);
      setIncidents(i.data);
      setHotspots(h.data);
      setUpdated(new Date());
      setError('');
    } catch {
      setError('Could not load map data. Check your connection.');
    }
  }, [days]);

  useEffect(() => {
    load();
    const timer = setInterval(load, 60000); // refresh every minute
    return () => clearInterval(timer);
  }, [load]);

  return (
    <>
      <div className='card'>
        <h2>Community crime map</h2>
        <p className='notice'>
          Only reports checked by community moderators appear here. Reports are anonymous, blurred to about
          100 m, and are not police evidence.
        </p>
        <div className='row'>
          <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>
          <select value={view} onChange={(e) => setView(e.target.value)}>
            <option value='hotspots'>Hotspots</option>
            <option value='points'>Individual incidents</option>
            <option value='both'>Both</option>
          </select>
          <Link to='/report'>
            <button type='button'>Report an incident</button>
          </Link>
        </div>
        {error && <p className='msg-err'>{error}</p>}
        {updated && <small>Updated {updated.toLocaleTimeString()}</small>}
      </div>
      <MapView
        hotspots={view !== 'points' ? hotspots : NONE}
        incidents={view !== 'hotspots' ? incidents : NONE}
      />
    </>
  );
}