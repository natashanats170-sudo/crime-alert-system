import { useEffect, useState } from 'react';
import { Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import MapPage from './pages/MapPage.jsx';
import ReportPage from './pages/ReportPage.jsx';
import SubscribePage from './pages/SubscribePage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import ModerationPage from './pages/ModerationPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import { listenForeground } from './firebase.js';

export default function App() {
  const [incoming, setIncoming] = useState(null);

  useEffect(() => {
    let unsubscribe = () => {};
    let cancelled = false;
    listenForeground((payload) => setIncoming(payload.data || null)).then((fn) => {
      if (cancelled) fn();
      else unsubscribe = fn;
    });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  return (
    <>
      <Navbar />
      {incoming && (
        <div className='banner'>
          <span>
            <strong>{incoming.title}</strong> {incoming.body}
          </span>
          <button className='secondary' onClick={() => setIncoming(null)}>Dismiss</button>
        </div>
      )}
      <main>
        <Routes>
          <Route path='/' element={<MapPage />} />
          <Route path='/report' element={<ReportPage />} />
          <Route path='/subscribe' element={<SubscribePage />} />
          <Route path='/login' element={<LoginPage />} />
          <Route
            path='/moderate'
            element={
              <ProtectedRoute roles={['moderator', 'admin']}>
                <ModerationPage />
              </ProtectedRoute>
            }
          />
          <Route
            path='/dashboard'
            element={
              <ProtectedRoute roles={['security', 'moderator', 'admin']}>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
        </Routes>
      </main>
    </>
  );
}