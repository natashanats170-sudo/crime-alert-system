importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: 'AIzaSyAWdUjQkQsZeHJL1-G26Y-UivM58ynNGss',
  projectId: 'crime-alert-system-719fb',
  messagingSenderId: '393904524715',
  appId: '1:393904524715:web:2726b91388e775ec1156ee',
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  const data = payload.data || {};
  self.registration.showNotification(data.title || 'Safety alert', {
    body: data.body || '',
    icon: '/icons/icon-192.png',
  });
});