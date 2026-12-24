// ─────────────────────────────────────────────────────────────
//  Rukphong Dashboard — GitHub Pages Config
//  Update GS_URL after deploying your Google Apps Script
// ─────────────────────────────────────────────────────────────

const GS_URL = 'https://script.google.com/macros/s/AKfycbzgn1rNxQ9MB-65dxuj-68c_MIbOHtnwBKXI-VSx54YM50fZ8t162r2Isb6UIcrdYXAoA/exec';

// ── รหัส API (ค่าเดียวกับ OS_TOKEN ใน Script Properties) ───────
// ถามครั้งเดียวต่อเครื่อง เก็บใน localStorage เท่านั้น — ห้ามเขียนรหัสลงไฟล์นี้ เพราะ repo เป็น public

const TOKEN_KEY = 'os.token';   // ใช้ร่วมกับ os.html / office.html
let _tokenAsk = null;           // กล่องถามรหัสที่เปิดอยู่ (ทุกคำขอรอกล่องเดียวกัน)
let _tokenSkipped = false;      // กดยกเลิกแล้ว ไม่ถามซ้ำตอนโหลดข้อมูล (แต่ถามอีกเมื่อกดบันทึก)

function apiToken() {
  try { return JSON.parse(localStorage.getItem(TOKEN_KEY)) || ''; } catch (e) { return ''; }
}

// คืน true เมื่อผู้ใช้ใส่รหัส, false เมื่อยกเลิก
function askToken(message) {
  if (_tokenAsk) return _tokenAsk;
  _tokenAsk = new Promise(resolve => {
    const d = document.createElement('dialog');
    d.style.cssText = 'border:0;border-radius:16px;padding:24px;width:min(360px,calc(100vw - 32px));box-sizing:border-box;margin:auto;' +
      'background:var(--surface,#fff);color:var(--text,#141B2E);font-family:inherit;box-shadow:0 12px 40px rgba(0,0,0,.3)';
    const btn = 'flex:1;padding:12px;border-radius:10px;font:inherit;font-weight:600;cursor:pointer;';
    d.innerHTML =
      '<form method="dialog" style="margin:0">' +
      '<b style="font-size:18px">ใส่รหัสเพื่อเปิดข้อมูล</b>' +
      '<p style="margin:8px 0 14px;font-size:14px;line-height:1.5">ค่าเดียวกับ OS_TOKEN ใน Script Properties ใส่ครั้งเดียว ระบบจำไว้ในเครื่องนี้</p>' +
      '<p data-err role="alert" style="margin:0 0 10px;font-size:14px;color:var(--danger,#D6423B)"></p>' +
      '<input type="password" autocomplete="off" aria-label="รหัส API" style="width:100%;box-sizing:border-box;padding:12px;font-size:16px;' +
      'border:1px solid #8792A6;border-radius:10px;background:transparent;color:inherit">' +
      '<div style="display:flex;gap:10px;margin-top:16px">' +
      '<button type="button" data-cancel style="' + btn + 'border:1px solid #8792A6;background:transparent;color:inherit">ยกเลิก</button>' +
      '<button type="submit" style="' + btn + 'border:0;background:#1E40AF;color:#fff">ตกลง</button></div></form>';
    d.querySelector('[data-err]').textContent = message || '';
    const input = d.querySelector('input');
    const done = ok => { d.remove(); _tokenAsk = null; _tokenSkipped = !ok; resolve(ok); };
    d.querySelector('form').addEventListener('submit', e => {
      e.preventDefault();
      const v = input.value.trim();
      if (!v) return input.focus();
      try { localStorage.setItem(TOKEN_KEY, JSON.stringify(v)); } catch (err) {}
      done(true);
    });
    d.querySelector('[data-cancel]').addEventListener('click', () => done(false));
    d.addEventListener('cancel', e => { e.preventDefault(); done(false); });   // ปุ่ม Esc
    document.body.appendChild(d);
    d.showModal();
  });
  return _tokenAsk;
}

// เรียก API พร้อมรหัส ถ้ารหัสไม่ผ่านให้ถามแล้วลองใหม่
async function _withToken(send, isWrite) {
  for (;;) {
    const used = apiToken();
    const j = await send(used);
    if (!j || j.ok || !/unauthorized/.test(j.error || '')) return j;
    if (apiToken() !== used) continue;                 // คำขออื่นเพิ่งได้รหัสใหม่ไปแล้ว
    if (_tokenSkipped && !isWrite && !_tokenAsk) return j;
    const why = String(j.error).replace(/^.*unauthorized:\s*/, '');
    const notSet = /ยังไม่ได้ตั้ง/.test(why);
    if (!(await askToken(used || notSet ? why : ''))) return j;
  }
}

// ── API Helpers ───────────────────────────────────────────────

async function gsGet(action, params = {}) {
  if (!GS_URL || GS_URL.includes('YOUR_APPS')) {
    console.warn('GS_URL not configured in docs/config.js');
    return { ok: false, data: [] };
  }
  try {
    return await _withToken(async token => {
      const url = new URL(GS_URL);
      url.searchParams.set('action', action);
      Object.entries({ ...params, token }).forEach(([k, v]) => { if (v) url.searchParams.set(k, v); });
      const r = await fetch(url.toString(), { redirect: 'follow' });
      return await r.json();
    }, false);
  } catch (e) {
    console.error('gsGet error:', e);
    return { ok: false, data: [] };
  }
}

async function gsPost(action, record) {
  if (!GS_URL || GS_URL.includes('YOUR_APPS')) return { ok: false };
  try {
    return await _withToken(async token => {
      const r = await fetch(GS_URL, {
        method: 'POST',
        // text/plain avoids CORS preflight — Apps Script still receives JSON
        body: JSON.stringify({ action, record: { ...record, token } }),
        redirect: 'follow',
      });
      return await r.json();
    }, true);
  } catch (e) {
    console.error('gsPost error:', e);
    return { ok: false };
  }
}
