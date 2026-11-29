import AfricasTalking from 'africastalking';

let sms = null;

function client() {
  if (sms) return sms;
  if (!process.env.AT_API_KEY || !process.env.AT_USERNAME) return null;
  sms = AfricasTalking({ apiKey: process.env.AT_API_KEY, username: process.env.AT_USERNAME }).SMS;
  return sms;
}

export async function sendSms(to, message) {
  const c = client();
  if (!c) {
    console.log('[sms skipped: Africa\'s Talking is not configured yet]');
    return;
  }
  await c.send({ to: [to], message });
}