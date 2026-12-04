import { createHmac, timingSafeEqual } from 'node:crypto';

export default {
  async fetch(request) {
    if (request.method !== 'POST') return new Response('Method not allowed', {status:405});
    const secret = process.env.LINE_CHANNEL_SECRET;
    if (!secret) return new Response('Not configured', {status:503});
    const raw = await request.text();
    if (Buffer.byteLength(raw) > 262144) return new Response('Too large', {status:413});
    const expected = createHmac('sha256', secret).update(raw).digest('base64');
    const supplied = Buffer.from(request.headers.get('x-line-signature') || '');
    const correct = Buffer.from(expected);
    if (supplied.length !== correct.length || !timingSafeEqual(supplied, correct)) {
      return new Response('Invalid signature', {status:401});
    }
    let body;
    try { body = JSON.parse(raw); } catch { return new Response('Invalid JSON', {status:400}); }
    if (!Array.isArray(body.events)) return new Response('Invalid events', {status:400});
    const owner = process.env.LINE_SETUP_USER_ID;
    for (const event of body.events) {
      if (owner && event?.type === 'message' && event.message?.type === 'text' &&
          typeof event.message.text === 'string' && event.message.text.trim() === 'เชื่อม Defect Tracker' &&
          event.source?.type === 'group' && event.source.userId === owner &&
          /^C[0-9a-f]{32}$/i.test(event.source.groupId || '')) {
        // Record only the requested group ID, never chat contents or tokens.
        console.info('LINE_GROUP_DISCOVERY ' + event.source.groupId);
      }
    }
    return new Response('OK', {status:200});
  }
};
