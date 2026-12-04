(function (root) {
  'use strict';
  const escape = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const date = v => { const d = new Date(v); return Number.isNaN(d.getTime()) ? '-' : d.toLocaleString('th-TH'); };
  function build(records, options = {}) {
    const count = s => records.filter(r => r.status === s).length;
    const groups = new Map();
    for (const r of records) {
      if (!groups.has(r.contractor)) groups.set(r.contractor, [0,0,0]);
      const i = ['Open','Fixed','Closed'].indexOf(r.status);
      if (i >= 0) groups.get(r.contractor)[i]++;
    }
    const groupRows = [...groups].map(([name,c]) => `<tr><td>${escape(name)}</td>${[...c,c[0]+c[1]].map(n=>`<td>${n}</td>`).join('')}</tr>`).join('');
    const cards = records.map((r,i) => {
      const photo = options.photos?.get(r.id);
      const safePhoto = typeof photo === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(photo);
      return `<article><h2>${i+1}. ${escape(r.loc)} <span>${escape(r.status)}</span></h2>
      <dl><dt>รหัสรายการ</dt><dd>${escape(r.id)}</dd><dt>ประเภทงาน</dt><dd>${escape(r.type)}</dd>
      <dt>ผู้รับเหมา</dt><dd>${escape(r.contractor)}</dd><dt>วันที่แจ้ง</dt><dd>${escape(date(r.date))}</dd>
      <dt>อัปเดตล่าสุด</dt><dd>${escape(date(r.updatedAt || r.date))}</dd></dl>
      <p class="detail">${escape(r.detail)}</p>
      ${safePhoto?`<img alt="รูป Defect" src="${photo}">`:options.includePhotos&&r.photoId?'<p class="warning">โหลดรูปไม่ได้ — กรุณาตรวจในแอป</p>':''}</article>`;
    }).join('');
    return `<!doctype html><html lang="th"><head><meta charset="utf-8"><title>รายงาน Defect Tracker</title>
    <style>@page{size:A4;margin:15mm}*{box-sizing:border-box}body{font:14px Tahoma,"Leelawadee UI",sans-serif;color:#172b40;margin:0}h1{font-size:24px;color:#12304a}h2{font-size:17px}p{line-height:1.6}table{width:100%;border-collapse:collapse;margin:15px 0}td,th{border:1px solid #bdcbd7;padding:8px;text-align:left;overflow-wrap:anywhere}th{background:#edf3f8}article{border-top:2px solid #075985;margin-top:22px;padding:8px 0;break-before:auto}h2,dl{break-after:avoid}dl{display:grid;grid-template-columns:110px 1fr;gap:5px}dt{font-weight:bold}dd{margin:0;overflow-wrap:anywhere}.detail{white-space:pre-wrap;overflow-wrap:anywhere}img{display:block;max-width:100%;max-height:115mm;object-fit:contain;break-inside:avoid}span{font-size:14px}.warning{color:#92400e}.toolbar{padding:15px;background:#edf3f8;margin-bottom:20px}button{padding:10px 16px;cursor:pointer}@media print{.toolbar{display:none}thead{display:table-header-group}tr{break-inside:avoid}}</style></head><body>
    <div class="toolbar"><button id="printReport">พิมพ์ / บันทึกเป็น PDF</button><p>เลือกปลายทาง Save as PDF / บันทึกเป็น PDF ในหน้าพิมพ์</p></div>
    <h1>รายงาน Defect Tracker</h1><p>ออกรายงาน: ${escape(date(options.now || new Date().toISOString()))}<br>ขอบเขต: ${escape(options.scope || 'ทั้งหมด')}<br>ข้อมูล ณ เวลาที่โหลดในแอป: ${escape(options.loadedAt ? date(options.loadedAt) : 'ไม่ระบุ')}</p>
    <p>ทั้งหมด ${records.length} รายการ · Open ${count('Open')} · Fixed ${count('Fixed')} · Closed ${count('Closed')} · ค้างปิด ${count('Open')+count('Fixed')}</p>
    <h2>สรุปตามผู้รับเหมา</h2><table><thead><tr><th>ผู้รับเหมา</th><th>Open</th><th>Fixed</th><th>Closed</th><th>ค้างปิด</th></tr></thead><tbody>${groupRows || '<tr><td colspan="5">ไม่มีข้อมูล</td></tr>'}</tbody></table>
    ${cards || '<p>ไม่มีรายการตามเงื่อนไขที่เลือก</p>'}</body></html>`;
  }
  root.DefectReport = { build };
})(globalThis);
