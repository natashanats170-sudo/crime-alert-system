import fs from 'fs';
import admin from 'firebase-admin';

let ready = false;

function init() {
  if (ready) return true;
  try {
    let raw = process.env.FIREBASE_SERVICE_ACCOUNT;
    const file = process.env.FIREBASE_SERVICE_ACCOUNT_FILE;
    if (!raw && file && fs.existsSync(file)) raw = fs.readFileSync(file, 'utf8');
    if (!raw) return false;
    admin.initializeApp({ credential: admin.credential.cert(JSON.parse(raw)) });
    ready = true;
    return true;
  } catch (err) {
    console.error('Firebase init failed:', err.message);
    return false;
  }
}

export async function sendPush(tokens, title, body) {
  if (!init()) {
    console.log('[push skipped: Firebase is not configured yet]');
    return { invalidTokens: [] };
  }
  const invalidTokens = [];
  const dead = ['messaging/registration-token-not-registered', 'messaging/invalid-registration-token'];

  for (let i = 0; i < tokens.length; i += 500) {
    const batch = tokens.slice(i, i + 500);
    // Data-only message: our service worker shows the notification itself.
    const res = await admin.messaging().sendEachForMulticast({ tokens: batch, data: { title, body } });
    res.responses.forEach((r, idx) => {
      if (!r.success && dead.includes(r.error?.code)) invalidTokens.push(batch[idx]);
    });
  }
  return { invalidTokens };
}