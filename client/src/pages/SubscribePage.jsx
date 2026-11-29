import { useState } from 'react';
import api from '../api/client.js';
import MapView from '../components/MapView.jsx';
import { DEFAULT_CENTER } from '../config.js';
import { getPushToken } from '../firebase.js';

export default function SubscribePage() {
  const [channel, setChannel] = useState('push');
  const [phone, setPhone] = useState('+254');
  const [radius, setRadius] = useState(1000);
  const [point, setPoint] = useState(null);
  const [center, setCenter] = useState(DEFAULT_CENTER);
  const [msg, setMsg] = useState({ kind: '', text: '' });
  const [busy, setBusy] = useState(false);

  const locateMe = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setPoint(p);
        setCenter([p.lat, p.lng]);
      },
      () => setMsg({ kind: 'err', text: 'Could not get your location. Tap the map instead.' })
    );
  };

  const subscribe = async (e) => {
    e.preventDefault();
    if (!point) return setMsg({ kind: 'err', text: 'Tap the map to choose the area you want alerts for.' });
    setBusy(true);
    setMsg({ kind: '', text: '' });
    try {
      const common = { lat: point.lat, lng: point.lng, radius_m: Number(radius) };
      if (channel === 'push') {
        const token = await getPushToken();
        await api.post('/subscriptions', { ...common, channel: 'push', fcm_token: token });
      } else {
        await api.post('/subscriptions', { ...common, channel: 'sms', phone: phone.trim() });
      }
      setMsg({ kind: 'ok', text: 'You are subscribed. You will get an alert when a verified incident is reported nearby.' });
    } catch (err) {
      setMsg({
        kind: 'err',
        text: err.response
          ? 'Please check the phone number (format +2547XXXXXXXX) and the chosen location.'
          : err.message,
      });
    } finally {
      setBusy(false);
    }
  };

  const unsubscribe = async () => {
    setBusy(true);
    setMsg({ kind: '', text: '' });
    try {
      if (channel === 'push') {
        const token = await getPushToken();
        await api.delete('/subscriptions', { data: { fcm_token: token } });
      } else {
        await api.delete('/subscriptions', { data: { phone: phone.trim() } });
      }
      setMsg({ kind: 'ok', text: 'You have been unsubscribed.' });
    } catch (err) {
      setMsg({ kind: 'err', text: err.response ? 'Could not unsubscribe. Check your details.' : err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className='card'>
      <h2>Get safety alerts near you</h2>
      <p className='notice'>
        Your alert area is stored only to send you alerts and is never linked to any crime report.
        You can unsubscribe at any time.
      </p>
      <form onSubmit={subscribe}>
        <label>How should we alert you?</label>
        <select value={channel} onChange={(e) => setChannel(e.target.value)}>
          <option value='push'>Push notification (needs internet)</option>
          <option value='sms'>SMS (works without data)</option>
        </select>

        {channel === 'sms' && (
          <>
            <label>Phone number</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder='+254712345678' />
          </>
        )}

        <label>Alert radius</label>
        <select value={radius} onChange={(e) => setRadius(e.target.value)}>
          <option value={500}>500 m</option>
          <option value={1000}>1 km</option>
          <option value={2000}>2 km</option>
          <option value={5000}>5 km</option>
        </select>

        <label>Tap the map to choose the centre of your alert area</label>
        <div className='row'>
          <button type='button' className='secondary' onClick={locateMe}>Use my current location</button>
        </div>
        <MapView center={center} marker={point} radiusM={Number(radius)} onMapClick={setPoint} height='320px' />

        <div className='row'>
          <button type='submit' disabled={busy}>{busy ? 'Please wait...' : 'Subscribe'}</button>
          <button type='button' className='secondary' disabled={busy} onClick={unsubscribe}>Unsubscribe</button>
        </div>
        {msg.text && <p className={msg.kind === 'ok' ? 'msg-ok' : 'msg-err'}>{msg.text}</p>}
      </form>
    </div>
  );
}