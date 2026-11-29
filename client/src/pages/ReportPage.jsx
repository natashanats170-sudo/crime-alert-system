import { useState } from 'react';
import api from '../api/client.js';
import MapView from '../components/MapView.jsx';
import { DEFAULT_CENTER, INCIDENT_TYPES } from '../config.js';

const nowLocal = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};

export default function ReportPage() {
  const [type, setType] = useState('theft');
  const [point, setPoint] = useState(null);
  const [center, setCenter] = useState(DEFAULT_CENTER);
  const [when, setWhen] = useState(nowLocal());
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState({ kind: '', text: '' });
  const [busy, setBusy] = useState(false);

  const locateMe = () => {
    if (!navigator.geolocation) {
      return setStatus({ kind: 'err', text: 'Location is not available on this device. Tap the map instead.' });
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setPoint(p);
        setCenter([p.lat, p.lng]);
      },
      () => setStatus({ kind: 'err', text: 'Could not get your location. Tap the map instead.' })
    );
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!point) return setStatus({ kind: 'err', text: 'Please tap the map to mark where it happened.' });
    setBusy(true);
    setStatus({ kind: '', text: '' });
    try {
      await api.post('/reports', {
        incident_type: type,
        lat: point.lat,
        lng: point.lng,
        occurred_at: new Date(when).toISOString(),
        description: description.trim() || undefined,
      });
      setStatus({ kind: 'ok', text: 'Thank you. Your anonymous report was received and will appear after review.' });
      setPoint(null);
      setDescription('');
      setWhen(nowLocal());
    } catch (err) {
      setStatus({
        kind: 'err',
        text: err.response?.status === 429
          ? 'Too many reports from this connection. Please try again later.'
          : 'Could not send the report. Please check the details and try again.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className='card'>
      <h2>Report an incident anonymously</h2>
      <p className='notice'>
        No account, name or phone number is needed. Your IP address and device details are never stored.
        Please do not type names, phone numbers or anything about yourself.
      </p>
      <form onSubmit={submit}>
        <label>What happened?</label>
        <select value={type} onChange={(e) => setType(e.target.value)}>
          {INCIDENT_TYPES.map((t) => (
            <option key={t.value} value={t.value}>{t.label}</option>
          ))}
        </select>

        <label>Where did it happen? Tap the map to drop a pin.</label>
        <div className='row'>
          <button type='button' className='secondary' onClick={locateMe}>Use my current location</button>
          {point && <small>Pin placed. Tap again to move it.</small>}
        </div>
        <MapView center={center} marker={point} onMapClick={setPoint} height='320px' />

        <label>When did it happen?</label>
        <input type='datetime-local' value={when} max={nowLocal()} onChange={(e) => setWhen(e.target.value)} required />

        <label>Short description (optional, max 280 characters)</label>
        <textarea rows={3} maxLength={280} value={description} onChange={(e) => setDescription(e.target.value)} />

        <div className='row'>
          <button type='submit' disabled={busy}>{busy ? 'Sending...' : 'Send anonymous report'}</button>
        </div>
        {status.text && <p className={status.kind === 'ok' ? 'msg-ok' : 'msg-err'}>{status.text}</p>}
      </form>
    </div>
  );
}