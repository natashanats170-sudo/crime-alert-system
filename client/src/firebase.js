import { initializeApp } from 'firebase/app';
import { getMessaging, getToken, onMessage, isSupported } from 'firebase/messaging';

const app = initializeApp({
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
});

// Asks permission and returns this device's push token.
export async function getPushToken() {
  if (!(await isSupported())) {
    throw new Error('Push notifications are not supported on this browser.');
  }
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new Error('Notification permission was not granted.');

  const token = await getToken(getMessaging(app), { vapidKey: import.meta.env.VITE_FIREBASE_VAPID_KEY });
  if (!token) throw new Error('Could not get a push token. Check your Firebase settings.');
  return token;
}

// Shows alerts that arrive while the app is open. Returns an unsubscribe function.
export async function listenForeground(callback) {
  try {
    if (!(await isSupported())) return () => {};
    return onMessage(getMessaging(app), callback);
  } catch {
    return () => {};
  }
}