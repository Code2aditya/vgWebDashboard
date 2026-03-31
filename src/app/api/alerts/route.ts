import { NextResponse } from 'next/server';

// Global variable to store the latest alert (for prototype purposes)
let latestAlert: any = null;

export async function POST(request: Request) {
  try {
    const data = await request.json();
    
    // In a production app, verify the token and store in a database.
    // Here we just store the most recent alert in memory.
    if (data.token === process.env.DASHBOARD_API_TOKEN) {
      latestAlert = {
        type: data.type,
        severity: data.severity,
        timestamp: data.timestamp,
      };
      return NextResponse.json({ success: true, message: 'Alert received' });
    } else {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }
  } catch (error) {
    return NextResponse.json({ success: false, message: 'Invalid payload' }, { status: 400 });
  }
}

export async function GET() {
  // Returns the latest alert and clears it so we don't trigger it twice
  const alertToSend = latestAlert;
  latestAlert = null;
  return NextResponse.json({ alert: alertToSend });
}
