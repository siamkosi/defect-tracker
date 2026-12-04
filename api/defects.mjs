import { notifyLine } from '../lib/line.mjs';
import { randomUUID } from 'node:crypto';
import { createHash, timingSafeEqual } from 'node:crypto';

function reply(status, value) {
  return Response.json(value, {
    status,
    headers: { 'Cache-Control': 'no-store' }
  });
}

function same(a, b) {
  const hash = value => createHash('sha256').update(value).digest();
  return timingSafeEqual(hash(a), hash(b));
}

export default {
  async fetch(request) {
    if (request.method !== 'POST') {
      return reply(405, { ok: false, error: 'ใช้ POST เท่านั้น' });
    }

    const url = process.env.GAS_API_URL;
    const secret = process.env.GAS_API_SECRET;
    const password = process.env.APP_PASSWORD;

    if (!url ||
        !/^https:\/\/script\.google\.com\/macros\/s\/[-\w]+\/exec$/.test(url) ||
        !secret || secret.length < 32 ||
        !password || password.length < 24) {
      return reply(503, {
        ok: false,
        error: 'กรุณาตั้งค่าการเชื่อมต่อใน Vercel ให้ครบ'
      });
    }

    const auth = request.headers.get('Authorization') || '';

    if (!auth.startsWith('Bearer ') ||
        !same(auth.slice(7), password)) {
      return reply(401, {
        ok: false,
        error: 'กรุณาเข้าสู่ระบบด้วยรหัสผ่านทีมที่ถูกต้อง'
      });
    }

    let payload;

    try {
      const text = await request.text();

      if (Buffer.byteLength(text, 'utf8') > 2200000) {
        throw Error();
      }

      payload = JSON.parse(text);

      if (!payload ||
          !['read', 'create', 'status', 'photo', 'lineTest'].includes(payload.action)) {
        throw Error();
      }
    } catch {
      return reply(400, {
        ok: false,
        error: 'คำขอไม่ถูกต้องหรือมีขนาดใหญ่เกินไป'
      });
    }

    if (payload.action === 'lineTest') {
      const notification = await notifyLine(null, 'test', {retryKey:randomUUID()});
      return reply(200, {ok:true,data:{},notification});
    }

    try {
      const upstream = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret, request: payload }),
        signal: AbortSignal.timeout(45000),
        redirect: 'follow'
      });

      if (!upstream.ok) throw Error('upstream');

      let result;

      try {
        result = await upstream.json();
      } catch {
        return reply(502, {
          ok: false,
          error: 'Google ไม่ส่ง JSON กลับมา กรุณาตรวจ URL และสิทธิ์ Deploy ของ API'
        });
      }

      if (result?.ok === false) {
        return reply(400, {
          ok: false,
          error: String(result.error || 'Google API ปฏิเสธคำขอ')
        });
      }

      if (result?.ok !== true ||
          !Object.hasOwn(result, 'data')) {
        throw Error('response');
      }

      let notification;
      if (['create', 'status'].includes(payload.action) && result.data?.record) {
        try { notification = await notifyLine(result.data.record, payload.action); }
        catch { notification = {status:'failed',message:'ส่ง LINE ไม่สำเร็จ แต่บันทึกข้อมูลแล้ว'}; }
      }
      return reply(200, { ok: true, data: result.data, notification });
    } catch (error) {
      const timeout =
        error.name === 'TimeoutError' ||
        error.name === 'AbortError';

      return reply(timeout ? 504 : 502, {
        ok: false,
        error: timeout
          ? 'Google ตอบกลับช้า รายการอาจบันทึกแล้ว ให้โหลดข้อมูลใหม่ก่อนส่งซ้ำ'
          : 'ติดต่อ Google API ไม่สำเร็จ กรุณาลองใหม่'
      });
    }
  }
};
