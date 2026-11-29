import { useEffect, useState } from 'react';
import api from '../api/client.js';
import { label } from '../config.js';

export default function DashboardPage() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api
      .get('/stats', { params: { days } })
      .then((res) => {
        if (active) {
          setData(res.data);
          setError('');
        }
      })
      .catch(() => active && setError('Could not load statistics.'));
    return () => {
      active = false;
    };
  }, [days]);

  const maxType = Math.max(1, ...(data ? data.byType.map((r) => r.total) : [0]));
  const maxDay = Math.max(1, ...(data ? data.byDay.map((r) => r.total) : [0]));
  const total = data ? data.byType.reduce((sum, r) => sum + r.total, 0) : 0;

  return (
    <>
      <div className='card'>
        <h2>Crime trend dashboard</h2>
        <select value={days} onChange={(e) => setDays(Number(e.target.value))} style={{ maxWidth: 200 }}>
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
          <option value={90}>Last 90 days</option>
        </select>
        {error && <p className='msg-err'>{error}</p>}
        {data && (
          <p>
            <strong>{total}</strong> verified incidents in the last {data.days} days. Reports waiting for review: <strong>{data.pending}</strong>.
          </p>
        )}
      </div>

      {data && (
        <>
          <div className='card'>
            <h3>Incidents by type</h3>
            {data.byType.length === 0 && <p>No verified incidents in this period.</p>}
            {data.byType.map((r) => (
              <div className='barrow' key={r.incident_type}>
                <span className='name'>{label(r.incident_type)}</span>
                <div className='bar' style={{ width: `${(r.total / maxType) * 60}%` }} />
                <span>{r.total}</span>
              </div>
            ))}
          </div>

          <div className='card'>
            <h3>Incidents per day</h3>
            {data.byDay.length === 0 && <p>No verified incidents in this period.</p>}
            {data.byDay.map((r) => (
              <div className='barrow' key={r.day}>
                <span className='name'>{r.day}</span>
                <div className='bar' style={{ width: `${(r.total / maxDay) * 60}%` }} />
                <span>{r.total}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}