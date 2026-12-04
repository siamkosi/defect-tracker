import { createHash } from 'node:crypto';

export function eventKey(record, action) {
  const stamp = action === 'create' ? record.date : record.updatedAt;
  const hex = createHash('sha256').update(JSON.stringify([record.id, action, stamp])).digest('hex').slice(0, 32);
  return `${hex.slice(0,8)}-${hex.slice(8,12)}-4${hex.slice(13,16)}-a${hex.slice(17,20)}-${hex.slice(20)}`;
}

export async function notifyLine(record, action, options = {}) {
  const env = options.env || process.env;
  const send = options.fetch || globalThis.fetch;
  const token = env.LINE_CHANNEL_ACCESS_TOKEN;
  const to = env.LINE_TARGET_ID;
  if (!token && !to) return { status: 'disabled', message: 'ยังไม่ได้เปิดแจ้งเตือน LINE' };
  if (!token || !/^[UCR][a-fA-F0-9]{32}$/.test(to || '')) {
    return { status: 'failed', message: 'ตั้งค่า LINE_CHANNEL_ACCESS_TOKEN และ LINE_TARGET_ID ให้ครบและถูกต้อง' };
  }
  const title = action === 'test' ? 'ทดสอบแจ้งเตือน Defect Tracker' :
    action === 'create' ? 'แจ้ง Defect ใหม่' : 'เปลี่ยนสถานะ Defect';
  const lines = [title];
  if (record) {
    lines.push('รหัส: ' + record.id, 'ตำแหน่ง: ' + record.loc,
      'ประเภท: ' + record.type, 'ผู้รับเหมา: ' + record.contractor,
      'สถานะ: ' + record.status, 'รายละเอียด: ' + record.detail,
      'เวลาบันทึก: ' + (action === 'create' ? record.date : record.updatedAt));
  }
  if ((env.APP_PUBLIC_URL || '').startsWith('https://') && !env.APP_PUBLIC_URL.includes(' ')) lines.push('เปิดแอป: ' + env.APP_PUBLIC_URL);
  const text = lines.join(String.fromCharCode(10)).slice(0, 4500);
  const retry = options.retryKey || eventKey(record, action);
  try {
    const result = await send('https://api.line.me/v2/bot/message/push', {
      method: 'POST', headers: { 'Content-Type': 'application/json',
        Authorization: 'Bearer ' + token, 'X-Line-Retry-Key': retry },
      body: JSON.stringify({ to, messages: [{ type: 'text', text }] }),
      signal: AbortSignal.timeout(6000)
    });
    if (result.ok || (result.status === 409 && result.headers.get('x-line-accepted-request-id'))) {
      return { status: 'accepted', message: 'LINE รับคำขอแจ้งเตือนแล้ว' };
    }
    return { status: 'failed', message: 'ส่ง LINE ไม่สำเร็จ (HTTP ' + result.status + ') ตรวจ token ผู้รับ และโควตา' };
  } catch {
    return { status: 'failed', message: 'ติดต่อ LINE ไม่สำเร็จหรือหมดเวลา ข้อมูล Defect ยังคงบันทึกแล้ว' };
  }
}
