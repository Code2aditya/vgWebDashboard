import { NextResponse } from 'next/server';

// WhatsApp via Twilio (replaces plain SMS).
// Setup:
//  1. Twilio Console -> Messaging -> Try it out -> Send a WhatsApp message
//     -> Sandbox: note the sandbox sender (usually +14155238886) and have the
//     target phone send "join <code>" to it once from WhatsApp.
//  2. Set TWILIO_WHATSAPP_FROM=whatsapp:+14155238886 (or your approved sender)
//     and EMERGENCY_TARGET_NUMBER=+918114547691 in .env.local (prefix added auto).
//  3. For production (no "join" needed): get your own WhatsApp sender approved
//     in Twilio and use approved templates for proactive alerts.
const TWILIO_ACCOUNT_SID = process.env.TWILIO_ACCOUNT_SID;
const TWILIO_AUTH_TOKEN = process.env.TWILIO_AUTH_TOKEN;
// Prefer dedicated WhatsApp sender, fall back to old SMS sender var if set.
const TWILIO_WHATSAPP_FROM = process.env.TWILIO_WHATSAPP_FROM || process.env.TWILIO_FROM_NUMBER;
const EMERGENCY_TARGET_NUMBER = process.env.EMERGENCY_TARGET_NUMBER;

function toWhatsAppAddr(num: string | undefined): string {
  const n = (num || '').trim();
  if (!n) return '';
  if (n.toLowerCase().startsWith('whatsapp:')) return n;
  return `whatsapp:${n}`;
}

export async function POST(req: Request) {
  try {
    const { type, location } = await req.json();

    console.log(`[Emergency] Received ${type} alert at ${location}`);

    const message = `VisionGuard CRITICAL ALERT! Type: ${type}. Location: ${location || 'Unknown'}. Maps: https://maps.google.com/?q=${location || ''} Immediate action required.`;

    // Send WhatsApp via Twilio REST API (using fetch to avoid extra dependencies)
    const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`;
    const auth = Buffer.from(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`).toString('base64');

    const res = await fetch(twilioUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Authorization': `Basic ${auth}`,
      },
      body: new URLSearchParams({
        From: toWhatsAppAddr(TWILIO_WHATSAPP_FROM),
        To: toWhatsAppAddr(EMERGENCY_TARGET_NUMBER),
        Body: message,
      }),
    });

    const data = await res.json();

    if (res.ok) {
      // Trigger a dashboard UI alert as well
      try {
        const baseUrl = req.url.split('/api/')[0];
        await fetch(`${baseUrl}/api/alerts`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            token: process.env.DASHBOARD_API_TOKEN || 'secret_token_123',
            type: 'crash',
            severity: 'CRITICAL',
            timestamp: new Date().toISOString()
          })
        });
      } catch (e) {
        console.error("[Emergency] Failed to update dashboard UI");
      }

      return NextResponse.json({ success: true, messageId: data.sid, channel: 'whatsapp' });
    } else {
      console.error('[Twilio WhatsApp Error]', data);
      return NextResponse.json({ success: false, error: data.message }, { status: 500 });
    }
  } catch (err: any) {
    console.error('[API Error]', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
