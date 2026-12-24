// ─────────────────────────────────────────────────────────────
//  อ่านสลิปในเครื่อง (QR + OCR) — ไม่เรียก API รูปไม่ออกจากเครื่องนี้
//  readSlipLocal(file) → { kind, amount, date, time, payee, ref, text }
//    kind: 'slip' = สลิปที่จ่ายแล้ว, 'pay' = QR พร้อมเพย์ก่อนจ่าย
// ─────────────────────────────────────────────────────────────
(() => {
  const DIR = new URL('vendor/slip/', document.currentScript.src).href;
  const loaded = {};
  let worker = null;

  function loadScript(name) {
    return loaded[name] || (loaded[name] = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = DIR + name;
      s.onload = resolve;
      s.onerror = () => { delete loaded[name]; s.remove(); reject(new Error('โหลดตัวอ่านสลิปไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่')); };
      document.head.appendChild(s);
    }));
  }

  function getWorker() {
    return worker || (worker = (async () => {
      await loadScript('tesseract.min.js');
      const w = await Tesseract.createWorker(['tha', 'eng'], 1, {
        workerPath: DIR + 'worker.min.js',
        corePath: DIR + 'tesseract-core-simd-lstm.wasm.js',
        langPath: DIR.replace(/\/$/, ''),
      });
      await w.setParameters({ tessedit_pageseg_mode: '11', preserve_interword_spaces: '1' });
      return w;
    })().catch(e => { worker = null; throw e; }));
  }

  // วาดรูปลง canvas ให้ด้านยาวเท่าที่กำหนด
  function draw(img, longSide) {
    const k = longSide / Math.max(img.width, img.height);
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.width * k));
    c.height = Math.max(1, Math.round(img.height * k));
    const g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingQuality = 'high';
    g.fillStyle = '#fff';
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    return c;
  }

  function openImage(file) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('เปิดรูปไม่ได้')); };
      img.src = url;
    });
  }

  async function readQr(img) {
    await loadScript('jsQR.js');
    for (const size of [1000, 1600, 2400]) {
      const c = draw(img, size);
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height);
      const r = jsQR(d.data, d.width, d.height);
      if (r && r.data) return r.data;
    }
    return '';
  }

  // ── ถอดข้อมูลใน QR (รูปแบบ TLV: รหัส 2 หลัก + ความยาว 2 หลัก + ค่า) ──
  function tlv(s) {
    const out = {};
    for (let i = 0; i < s.length;) {
      const n = Number(s.slice(i + 2, i + 4));
      if (!/^\d{4}$/.test(s.slice(i, i + 4)) || i + 4 + n > s.length) return null;
      out[s.slice(i, i + 2)] = s.slice(i + 4, i + 4 + n);
      i += 4 + n;
    }
    return out;
  }

  // เลขตรวจท้าย QR (CRC-16/CCITT) — ไม่ตรง = ไม่ใช่ QR ของธนาคาร หรืออ่านผิด
  function crcOk(s) {
    let crc = 0xFFFF;
    for (const ch of s.slice(0, -4)) {
      crc ^= ch.charCodeAt(0) << 8;
      for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF;
    }
    return crc.toString(16).toUpperCase().padStart(4, '0') === s.slice(-4).toUpperCase();
  }

  function parseQr(s) {
    const t = s && tlv(s);
    if (!t || !crcOk(s)) return null;
    const slip = t['00'] && t['00'].length > 4 ? tlv(t['00']) : null;
    if (slip && slip['00'] === '000001' && slip['02']) return { kind: 'slip', bank: slip['01'] || '', ref: slip['02'] };
    if (t['00'] === '01' && t['53'] === '764') return { kind: 'pay', amount: Number(t['54']) || 0, payee: (t['59'] || '').trim() };
    return null;
  }

  // ── หาข้อมูลจากตัวหนังสือบนสลิป ──────────────────────────────
  // OCR มักแยก "ำ" เป็นสองตัว และแทรกช่องว่าง
  const clean = s => String(s || '').replace(/ํา/g, 'ำ').replace(/[ \t]+/g, ' ');

  function parseAmount(text) {
    const lines = clean(text).split('\n').map(l => l.trim()).filter(Boolean);
    const money = /(?:^|[^\d.,])(\d{1,3}(?:,\d{3})+|\d+)(?:[.](\d{2})(?!\d|[.:]\d)|(?=\s*(?:บาท|THB)))/i;
    const found = [];
    let label = '';
    for (const line of lines) {
      if (/ธรรมเน|fee/i.test(line)) label = 'fee';
      else if (/คงเหลือ|balance/i.test(line)) label = 'fee';
      else if (/จ.{0,2}นวน|ยอด|amount|total|รวม/i.test(line)) label = 'amount';
      const m = line.match(money);
      if (!m) continue;
      const v = Number(m[1].replace(/,/g, '') + '.' + (m[2] || '0'));
      // วันที่แบบ 15.12.69 หรือเวลา 18.33 น. ไม่ใช่ยอดเงิน
      if (/\d\s*น\./.test(line) && !/บาท/.test(line)) continue;
      if (v < 1e7) found.push({ v, label });
      label = '';
    }
    const best = found.find(f => f.label === 'amount' && f.v > 0);
    if (best) return best.v;
    let rest = found.filter(f => f.label !== 'fee' && f.v > 0).map(f => f.v);
    // OCR บางครั้งเรียงหัวข้อรวมกันก่อน (จำนวน: ค่าธรรมเนียม: 60.00 0.00) ยอดจึงถูกนับเป็นค่าธรรมเนียม
    if (!rest.length && found.length > 1) rest = found.map(f => f.v).filter(v => v > 0);
    return rest.length ? Math.max(...rest) : 0;
  }

  const MONTHS = [
    'ม\\.?\\s?ค|มกราคม|jan(?:uary)?', 'ก\\.?\\s?พ|กุมภาพันธ์|feb(?:ruary)?', 'มี\\.?\\s?ค|มีนาคม|mar(?:ch)?',
    'เม\\.?\\s?ย|เมษายน|apr(?:il)?', 'พ\\.?\\s?ค|พฤษภาคม|may', 'มิ\\.?\\s?ย|มิถุนายน|june?',
    'ก\\.?\\s?ค|กรกฎาคม|july?', 'ส\\.?\\s?ค|สิงหาคม|aug(?:ust)?', 'ก\\.?\\s?ย|กันยายน|sep(?:t|tember)?',
    'ต\\.?\\s?ค|ตุลาคม|oct(?:ober)?', 'พ\\.?\\s?ย|พฤศจิกายน|nov(?:ember)?', 'ธ\\.?\\s?ค|ธันวาคม|dec(?:ember)?',
  ];

  const todayTH = () => new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10);

  // กติกาเดียวกับ parseSlipDate ใน google-apps-script/Code.gs
  function parseDate(text, now = todayTH()) {
    const t = clean(text).replace(/[๐-๙]/g, d => '๐๑๒๓๔๕๖๗๘๙'.indexOf(d));
    const found = [];
    let m;
    MONTHS.forEach((name, k) => {
      const re = new RegExp(`(?:^|\\D)(\\d{1,2})\\s*(?:${name})[.,]*\\s*(\\d{4}|\\d{2})(?!\\d)`, 'gi');
      while ((m = re.exec(t))) found.push({ i: m.index, end: re.lastIndex, d: +m[1], m: k + 1, y: +m[2] });
    });
    const dmy = /(?:^|[^\d\/.-])(\d{1,2})([\/.-])(\d{1,2})\2(\d{4}|\d{2})(?![\d\/-])/g;
    while ((m = dmy.exec(t))) found.push({ i: m.index, end: dmy.lastIndex, d: +m[1], m: +m[3], y: +m[4] });
    const iso = /(?:^|\D)(\d{4})-(\d{2})-(\d{2})(?!\d)/g;
    while ((m = iso.exec(t))) found.push({ i: m.index, end: iso.lastIndex, d: +m[3], m: +m[2], y: +m[1] });

    const oldest = `${Number(now.slice(0, 4)) - 2}${now.slice(4)}`;
    for (const f of found.sort((a, b) => a.i - b.i)) {
      let y = f.y;
      if (y < 100) y += y >= 60 ? 2500 : 2000;
      if (y > 2400) y -= 543;
      const dt = new Date(Date.UTC(y, f.m - 1, f.d));
      if (dt.getUTCMonth() !== f.m - 1 || dt.getUTCDate() !== f.d) continue;
      const date = dt.toISOString().slice(0, 10);
      if (date > now || date < oldest) continue;
      const tm = t.slice(f.end, f.end + 30).match(/(?:^|\D)([01]?\d|2[0-3])[:.]([0-5]\d)(?!\d)/);
      return { date, time: tm ? `${tm[1].padStart(2, '0')}:${tm[2]}` : '' };
    }
    return { date: '', time: '' };
  }

  function parsePayee(text) {
    const lines = clean(text).split('\n').map(l => l.trim()).filter(Boolean);
    const nameLike = l => (l.match(/[A-Za-zก-ฮ]/g) || []).length >= 4 && !/\d{4}/.test(l) &&
      !/^(?:ธ\.|ธนาคาร|จ.{0,2}นวน|ค่าธรรม|เลข|รหัส|วันที่|บันทึก|สแกน|ตรวจ|พร้อมเพย์|bank|promptpay)|บาท/i.test(l);
    const take = i => {
      for (let k = i; k < Math.min(i + 5, lines.length); k++) {
        if (!nameLike(lines[k])) continue;
        // ชื่อบริษัทที่ตัดไปบรรทัดถัดไป
        const next = (lines[k + 1] || '');
        return (lines[k] + (/^(?:co\b|ltd|จำกัด|บจก|หจก)/i.test(next) ? ' ' + next : '')).slice(0, 60);
      }
      return '';
    };
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(/^(?:ไปยัง|ไปที่|ผู้รับเงิน|ผู้รับ|to)(?:\s*[:：]\s*|\s+|$)(.*)$/i);
      if (m) return nameLike(m[1]) ? m[1].slice(0, 60) : take(i + 1);
    }
    // ไม่มีคำกำกับ: ผู้รับอยู่ถัดจากเลขบัญชีผู้โอนที่ถูกปิดบัง เช่น xxx-x-x6016-x (OCR อาจเห็น x เป็น % หรือ *)
    const acc = lines.findIndex(l => /-\S{0,2}\d{3,5}-\S/.test(l) && /[xX×%*]/.test(l));
    return acc >= 0 ? take(acc + 1) : '';
  }

  async function readSlipLocal(file, onStatus = () => {}) {
    const img = await openImage(file);
    let qr = null;
    try { qr = parseQr(await readQr(img)); } catch (e) { console.warn('QR:', e); }
    if (qr && qr.kind === 'pay') return { ...qr, date: todayTH(), time: '', ref: '', text: '' };

    onStatus('ocr');
    const c = draw(img, 1400);
    const g = c.getContext('2d');
    const d = g.getImageData(0, 0, c.width, c.height);
    for (let i = 0; i < d.data.length; i += 4) {
      d.data[i] = d.data[i + 1] = d.data[i + 2] = d.data[i] * 0.299 + d.data[i + 1] * 0.587 + d.data[i + 2] * 0.114;
    }
    g.putImageData(d, 0, 0);
    const { data } = await (await getWorker()).recognize(c);
    const when = parseDate(data.text);
    return {
      kind: 'slip', amount: parseAmount(data.text), date: when.date, time: when.time,
      payee: parsePayee(data.text), ref: qr ? qr.ref : '', text: data.text,
    };
  }

  // คีย์กันซ้ำ รูปแบบเดียวกับคอลัมน์ "เลขสลิป" ที่ Code.gs บันทึก
  function slipRefOf(r) {
    if (r.kind !== 'slip') return '';
    if (r.ref) return 'ref:' + r.ref.replace(/[\s-]/g, '').toUpperCase();
    return r.date && r.time && r.amount ? `at:${r.date} ${r.time} ฿${r.amount}` : '';
  }
  const slipKey = ref => String(ref || '').toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1');

  window.SlipReader = { read: readSlipLocal, refOf: slipRefOf, key: slipKey, _test: { parseQr, parseAmount, parseDate, parsePayee } };
})();
