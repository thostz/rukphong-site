// ═══════════════════════════════════════════════════════════════
//  Rukphong Personal Dashboard — Google Apps Script Backend
//  Handles: CRUD for all data types + LINE Webhook
// ═══════════════════════════════════════════════════════════════
//
//  SETUP (Script Properties → Project Settings → Script Properties):
//    SPREADSHEET_ID  → ID of your Google Sheet (from the URL)
//    LINE_TOKEN      → LINE Channel Access Token
//    OS_TOKEN        → รหัสของ API (ข้อความลับยาวๆ) ถ้าไม่ตั้ง เว็บและสคริปต์ในเครื่องจะใช้ไม่ได้
//    LINE_OWNER_ID   → LINE user ID ของเจ้าของ (U + 32 ตัว) บอทรับเฉพาะคนนี้
//    GEMINI_API_KEY  → จัดหมวดข้อความที่กฎในโค้ดไม่รู้จัก และข้อความยาว (ไม่ใช้กับสลิป)
//  Services → เพิ่ม Drive API v2 (อ่านสลิปที่ส่งทาง LINE)
//
//  DEPLOY:
//    Extensions → Apps Script → Deploy → New Deployment
//    Type: Web App | Execute as: Me | Who has access: Anyone
// ═══════════════════════════════════════════════════════════════

const P = PropertiesService.getScriptProperties();
const SLIP_SCAN_URL = 'https://thostz.github.io/rukphong-site/expense.html?openExternalBrowser=1#slipBtn';   // พารามิเตอร์ของ LINE: เปิดในเบราว์เซอร์หลัก

function getSS() {
  return SpreadsheetApp.openById(P.getProperty('SPREADSHEET_ID'));
}

// ── Sheet & Header Definitions ────────────────────────────────

const SH = {
  expense:    'รายจ่าย',
  task:       'งาน',
  note:       'บันทึก',
  portfolio:  'Portfolio',
  investment: 'การลงทุน',
  dividend:   'เงินปันผล',
  office_chat: 'Office-แชท',
  office_task: 'Office-งาน',
  office_log:  'Office-Log',
};

const HDR = {
  expense:    ['ID','วันที่','จำนวน','หมวดหมู่','วิธีชำระ','หมายเหตุ','เลขสลิป'],
  task:       ['ID','วันที่','ชื่องาน','Priority','Status','Due','หมายเหตุ'],
  note:       ['ID','วันที่','หัวข้อ','เนื้อหา','หมวดหมู่'],
  portfolio:  ['ID','ชื่อ','วันที่สร้าง'],
  investment: ['ID','PortfolioID','ประเภท','Symbol','ชื่อ','จำนวน','ราคาทุน','ราคาตลาด','หมายเหตุ'],
  dividend:   ['ID','PortfolioID','วันที่','จำนวนเงิน','Symbol','ประเภท','หมายเหตุ'],
  office_chat: ['ID','เวลา','Agent','ห้อง','ผู้พูด','ข้อความ'],
  office_task: ['ID','วันที่สร้าง','ห้อง','Agent','งาน','รายละเอียด','Status','Due','ผลลัพธ์','อัปเดตล่าสุด'],
  office_log:  ['ID','วันที่','โปรเจกต์','ห้อง/แผนก','ชั่วโมง','รายละเอียด'],
};

const FIELDS = {
  expense:    ['id','date','amount','category','payment','notes','slip_ref'],
  task:       ['id','date','title','priority','status','due','notes'],
  note:       ['id','date','title','content','category'],
  portfolio:  ['id','name','created_at'],
  investment: ['id','portfolio_id','type','symbol','name','qty','cost_price','current_price','note'],
  dividend:   ['id','portfolio_id','date','amount','symbol','type','note'],
  office_chat: ['id','time','agent','room','role','content'],
  office_task: ['id','date','room','agent','title','detail','status','due','result','updated'],
  office_log:  ['id','date','project','room','hours','detail'],
};

// ── Utilities ─────────────────────────────────────────────────

function uid() { return String(Date.now()); }

function today() {
  return Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd');
}

function jsonResp(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

function getOrCreate(name, headers) {
  const ss = getSS();
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.appendRow(headers);
    sh.getRange(1, 1, 1, headers.length)
      .setFontWeight('bold')
      .setBackground('#1A2340')
      .setFontColor('#FFFFFF');
    sh.setFrozenRows(1);
  } else if (sh.getLastColumn() < headers.length) {   // ชีตเดิมก่อนมีคอลัมน์ใหม่ → เติมหัวให้
    const n = sh.getLastColumn();   // เติมเฉพาะช่องที่ขาด ไม่ทับหัวเดิม
    sh.getRange(1, n + 1, 1, headers.length - n).setValues([headers.slice(n)]).setFontWeight('bold')
      .setBackground('#1A2340').setFontColor('#FFFFFF');
  }
  return sh;
}

// Google Sheets แปลง "2026-12-10" ที่บันทึกลงไปเป็นชนิดวันที่เอง พอ getValues() จะได้ Date object
// ถ้าใช้ String() จะได้ "Thu Dec 10 2026 07:00:00 GMT+0700 (...)" ซึ่งหน้าเว็บกรอง/สรุปตามวันไม่ได้
// Apps Script คืนวันที่ของชีตนี้เป็น "เที่ยงคืน UTC ของวันที่ที่เห็นในเซลล์" (ตรวจกับข้อมูลจริงทุกคอลัมน์)
// จึงอ่านวัน/เวลาจากค่า UTC ตรง ๆ ไม่ใช้ timezone ของชีต (ซึ่งอาจตั้งเป็นเวลาฝั่งอเมริกา ทำให้วันถอยหลัง)
// ผลลัพธ์: yyyy-MM-dd (หรือ yyyy-MM-dd HH:mm ถ้าเซลล์มีเวลา)
function cellOut(v) {
  if (v === undefined || v === null) return '';
  if (v instanceof Date) {
    if (isNaN(v.getTime())) return '';
    const hm = Utilities.formatDate(v, 'Etc/UTC', 'HH:mm');
    return Utilities.formatDate(v, 'Etc/UTC', hm === '00:00' ? 'yyyy-MM-dd' : 'yyyy-MM-dd HH:mm');
  }
  return String(v);
}

function sheetToObjects(sh, fields) {
  const data = sh.getDataRange().getValues();
  if (data.length <= 1) return [];
  return data.slice(1)
    .filter(row => row[0] !== '' && row[0] !== undefined)
    .map(row => {
      const obj = {};
      fields.forEach((f, i) => { obj[f] = cellOut(row[i]); });
      return obj;
    });
}

function deleteById(type, id) {
  const sh = getOrCreate(SH[type], HDR[type]);
  const data = sh.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]) === String(id)) {
      sh.deleteRow(i + 1);
      return true;
    }
  }
  return false;
}

// ── HTTP: GET ─────────────────────────────────────────────────

function doGet(e) {
  const action = (e.parameter.action || '').toLowerCase();
  try {
    if (action) _osGuard(e.parameter.token);   // ทุก action ต้องมีรหัส (ไม่มี action = health check)
    let data;
    switch (action) {
      case 'expenses':    data = getExpenses();   break;
      case 'tasks':       data = getTasks();      break;
      case 'notes':       data = getNotes();      break;
      case 'portfolios':  data = getPortfolios(); break;
      case 'investments': data = getInvestments(e.parameter.portfolio || ''); break;
      case 'dividends':   data = getDividends(e.parameter.portfolio || '');   break;
      case 'officechat':  data = getOfficeChat(e.parameter.agent || '', e.parameter.token);  break;
      case 'officetasks': data = getOfficeRows('office_task').filter(t => _osTokOk(e.parameter.token) || !_isPrjAgent(t.agent)); break;
      case 'officelogs':  data = getOfficeRows('office_log');             break;
      case 'officelayout': data = getOfficeLayout();                      break;
      case 'osrecords':   _osGuard(e.parameter.token); data = getOsRecords(e.parameter.kind || '', e.parameter.room || ''); break;
      default: return jsonResp({ ok: true, message: 'Rukphong Dashboard API v1 🚀' });
    }
    return jsonResp({ ok: true, data });
  } catch (err) {
    return jsonResp({ ok: false, error: err.toString() });
  }
}

// ── Warmup (set as 5-min trigger to prevent cold starts) ─────

function warmup() {
  // Touch PropertiesService to keep script warm
  PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  Logger.log('warmup ok ' + new Date().toISOString());
}

// ── HTTP: GET (also used as health check) ─────────────────────

// ── HTTP: POST ────────────────────────────────────────────────

function doPost(e) {
  // Always return 200 immediately — LINE webhook verify requires fast response
  const OK = ContentService.createTextOutput('{"ok":true}')
               .setMimeType(ContentService.MimeType.JSON);

  try {
    if (!e || !e.postData || !e.postData.contents) return OK;
    const body = JSON.parse(e.postData.contents);

    // ── LINE Webhook ──────────────────────────────────
    if (body.events !== undefined) {
      if (body.events.length === 0) return OK;   // verify ping — return instantly
      try { processLine(body.events); } catch(ex) { Logger.log('LINE err: '+ex); }
      return OK;
    }

    // ── Dashboard API Write ───────────────────────────
    const { action, record } = body;
    let result = { ok: false, error: 'Unknown action: ' + action };
    if (!_osTokOk((record || {}).token)) return jsonResp({ ok: false, error: _osTokErr() });   // ทุก action ต้องมีรหัส

    switch (action) {
      case 'smartClassify':    result = smartClassifyApi(record.text || '');         break;
      case 'scanSlip':         result = scanSlipApi(record);                         break;
      case 'saveExpense':      result = saveExpense(record);                         break;
      case 'deleteExpense':    deleteById('expense', record.id);   result = {ok:true}; break;
      case 'saveTask':         result = saveTask(record);                            break;
      case 'deleteTask':       deleteById('task', record.id);      result = {ok:true}; break;
      case 'saveNote':         result = saveNote(record);                            break;
      case 'deleteNote':       deleteById('note', record.id);      result = {ok:true}; break;
      case 'savePortfolio':    result = savePortfolio(record);                       break;
      case 'deletePortfolio':  deletePortfolioAll(record.id);      result = {ok:true}; break;
      case 'saveInvestment':   result = saveInvestment(record);                      break;
      case 'deleteInvestment': deleteById('investment', record.id); result = {ok:true}; break;
      case 'saveDividend':     result = saveDividend(record);                        break;
      case 'deleteDividend':   deleteById('dividend', record.id);  result = {ok:true}; break;
      // ── Consultant Office (docs/office.html) ──
      case 'agentChat':        result = _prjSafe(record, (record || {}).agent, () => agentChatApi(record)); break;
      case 'clearOfficeChat':  result = clearOfficeChat(record.agent || '', record.token); break;
      case 'saveOfficeTask':   result = _prjSafe(record, (record || {}).agent, () => saveOfficeRow('office_task', record)); break;
      case 'deleteOfficeTask': result = _prjSafe(record, _officeTaskAgent(record.id), () => ({ ok: deleteById('office_task', record.id) || true })); break;
      case 'saveOfficeLog':    result = saveOfficeRow('office_log', record);         break;
      case 'deleteOfficeLog':  deleteById('office_log', record.id);  result = {ok:true}; break;
      case 'saveOfficeLayout': result = saveOfficeLayout(record.layout);        break;
      // ── Mega Project (docs/os.html + local/ Claude Code) ──
      case 'saveOsRecord':     result = _osSafe(record, () => saveOsRecord(record));                 break;
      case 'saveOsBatch':      result = _osSafe(record, () => saveOsBatch(record.records));          break;
      case 'deleteOsRecord':   result = _osSafe(record, () => ({ ok: deleteById('os', record.id) || true })); break;
      case 'osAssist':         result = _osSafe(record, () => osAssist(record));                     break;
    }
    return jsonResp(result);

  } catch (err) {
    Logger.log('doPost err: ' + err);
    return OK;  // always 200 even on error
  }
}

// ── EXPENSES ──────────────────────────────────────────────────

function getExpenses() {
  return sheetToObjects(getOrCreate(SH.expense, HDR.expense), FIELDS.expense);
}

function saveExpense(r) {
  const sh = getOrCreate(SH.expense, HDR.expense);
  let slipRef = r.slip_ref || '';
  if (r.id) {   // แก้รายการเดิม (ลบแล้วเพิ่มใหม่) — เก็บเลขสลิปเดิมไว้ ไม่งั้นส่งสลิปซ้ำได้
    if (!slipRef) slipRef = (getExpenses().find(e => e.id === String(r.id)) || {}).slip_ref || '';
    deleteById('expense', r.id);
  }
  const id = r.id || uid();
  sh.appendRow([id, r.date || today(), Number(r.amount) || 0,
    r.category || '', r.payment || '', r.notes || '', slipRef]);
  return { ok: true, id };
}

// ── TASKS ─────────────────────────────────────────────────────

function getTasks() {
  return sheetToObjects(getOrCreate(SH.task, HDR.task), FIELDS.task);
}

function saveTask(r) {
  if (r.id) deleteById('task', r.id);
  const sh = getOrCreate(SH.task, HDR.task);
  const id = r.id || uid();
  sh.appendRow([id, r.date || today(), r.title || '',
    r.priority || 'medium', r.status || 'todo', r.due || '', r.notes || '']);
  return { ok: true, id };
}

// ── NOTES ─────────────────────────────────────────────────────

function getNotes() {
  return sheetToObjects(getOrCreate(SH.note, HDR.note), FIELDS.note);
}

function saveNote(r) {
  if (r.id) deleteById('note', r.id);
  const sh = getOrCreate(SH.note, HDR.note);
  const id = r.id || uid();
  sh.appendRow([id, r.date || today(), r.title || '', r.content || '', r.category || '']);
  return { ok: true, id };
}

// ── PORTFOLIOS ────────────────────────────────────────────────

function getPortfolios() {
  return sheetToObjects(getOrCreate(SH.portfolio, HDR.portfolio), FIELDS.portfolio);
}

function savePortfolio(r) {
  if (r.id) deleteById('portfolio', r.id);
  const sh = getOrCreate(SH.portfolio, HDR.portfolio);
  const id = r.id || uid();
  sh.appendRow([id, r.name || '', r.created_at || today()]);
  return { ok: true, id };
}

function deletePortfolioAll(pid) {
  deleteById('portfolio', pid);
  // Delete all related investments & dividends
  ['investment', 'dividend'].forEach(type => {
    const sh = getOrCreate(SH[type], HDR[type]);
    const data = sh.getDataRange().getValues();
    for (let i = data.length - 1; i >= 1; i--) {
      if (String(data[i][1]) === String(pid)) sh.deleteRow(i + 1);
    }
  });
}

// ── INVESTMENTS ───────────────────────────────────────────────

function getInvestments(portfolioId) {
  const all = sheetToObjects(getOrCreate(SH.investment, HDR.investment), FIELDS.investment);
  return portfolioId ? all.filter(r => r.portfolio_id === portfolioId) : all;
}

function saveInvestment(r) {
  if (r.id) deleteById('investment', r.id);
  const sh = getOrCreate(SH.investment, HDR.investment);
  const id = r.id || uid();
  sh.appendRow([id, r.portfolio_id || '', r.type || '', r.symbol || '',
    r.name || '', Number(r.qty) || 0, Number(r.cost_price || r.cost) || 0,
    Number(r.current_price || r.price) || 0, r.note || '']);
  return { ok: true, id };
}

// ── DIVIDENDS ─────────────────────────────────────────────────

function getDividends(portfolioId) {
  const all = sheetToObjects(getOrCreate(SH.dividend, HDR.dividend), FIELDS.dividend);
  return portfolioId ? all.filter(r => r.portfolio_id === portfolioId) : all;
}

function saveDividend(r) {
  if (r.id) deleteById('dividend', r.id);
  const sh = getOrCreate(SH.dividend, HDR.dividend);
  const id = r.id || uid();
  sh.appendRow([id, r.portfolio_id || '', r.date || today(),
    Number(r.amount) || 0, r.symbol || '', r.type || '', r.note || '']);
  return { ok: true, id };
}

// ── LINE WEBHOOK ──────────────────────────────────────────────

function processLine(events) {
  const token = P.getProperty('LINE_TOKEN');
  if (!token) return;
  const owner = (P.getProperty('LINE_OWNER_ID') || '').trim();

  for (const ev of events) {
    if (ev.type !== 'message') continue;

    const replyTok = ev.replyToken;
    const src = ev.source || {};

    // รับเฉพาะแชตส่วนตัวกับเจ้าของ — ในกลุ่มไม่ตอบ เพราะคนอื่นจะเห็นข้อมูล
    if (src.type !== 'user' || !src.userId) continue;
    if (!owner) {   // ยังไม่ตั้งค่า → ไม่ทำคำสั่งใด ๆ แค่บอก ID ของผู้ส่งเอง
      if (replyTok) replyToLine(token, replyTok,
        `🔒 บอทยังไม่ได้ตั้งค่าเจ้าของ\nใส่ค่านี้ใน Script Property ชื่อ LINE_OWNER_ID:\n${src.userId}`);
      continue;
    }
    if (src.userId !== owner) continue;

    let reply = '';

    if (ev.message.type === 'text') {
      const txt = ev.message.text.trim();
      // Long text (>120 chars) or starts with keyword → AI classify
      if (txt.length > 120 || /^(?:วิเคราะห์|analyze|ประชุม|meeting|สรุป|todo list|action)/i.test(txt)) {
        reply = smartClassify(txt);
      } else {
        reply = buildReply(txt) || quickExpense(txt) || '';
      }
    }
    else if (ev.message.type === 'image') {
      // 📸 Slip OCR flow
      reply = processSlipImage(ev.message.id, token);
    }

    if (reply && replyTok) replyToLine(token, replyTok, reply);
  }
}

// ── SLIP OCR ──────────────────────────────────────────────────

function processSlipImage(messageId, token) {
  try {
    // 1. Download image from LINE
    const blob = downloadLineImage(messageId, token);
    if (!blob) return '❌ ไม่สามารถดาวน์โหลดรูปได้';

    // 2. อ่านตัวหนังสือด้วย OCR ของ Drive (ฟรี แต่ Google จำกัดจำนวนครั้ง) — ไม่ใช้ Gemini กับสลิป
    let text;
    try {
      text = ocrWithDrive(blob);
    } catch (e) {
      Logger.log('Drive OCR error: ' + e);
      const limited = /rate limit|quota/i.test(e.message);
      return (limited ? '⏳ Google จำกัดจำนวนครั้งการอ่านรูป สลิปนี้ยังไม่ได้บันทึก' : `❌ อ่านสลิปไม่ได้ จึงยังไม่ได้บันทึก\n${e.message}`) +
             `\n\nสแกนในเครื่องแทนได้ ฟรีและไม่จำกัด:\n${SLIP_SCAN_URL}\n\nหรือพิมพ์: จ่าย [จำนวน] [หมวด]`;
    }
    if (!text || text.trim().length < 3) {
      return '❌ อ่านข้อความจากรูปไม่ได้\nลองส่งรูปที่ชัดขึ้น หรือพิมพ์ "จ่าย [จำนวน] [หมวด]" แทน';
    }

    // 3. อ่านยอด วันที่ เลขที่รายการ แล้วบันทึก (ไม่บันทึกถ้าซ้ำ)
    const r = saveSlip(text);
    if (r.noAmount) {
      return `📄 อ่านข้อความได้แต่ไม่พบจำนวนเงิน\n\n"${text.slice(0, 150)}"\n\nกรุณาพิมพ์:\nจ่าย [จำนวน] [หมวด]`;
    }
    const fmt = Number(r.amount).toLocaleString('th-TH', { minimumFractionDigits: 2 });
    if (r.duplicate) {
      return `⚠️ สลิปนี้บันทึกไปแล้ว จึงไม่ได้บันทึกซ้ำ\n` +
             `📅 ${thaiDate(r.date)}\n💰 ฿${fmt}\n📂 ${r.category}\n\n` +
             `ถ้าเป็นคนละรายการ พิมพ์:\nจ่าย ${r.amount} [หมวด]`;
    }
    return `✅ บันทึกจาก Slip อัตโนมัติ\n` +
           `📅 ${thaiDate(r.date)}${r.dateFound ? '' : ' (อ่านวันที่บนสลิปไม่ได้ ใช้วันนี้แทน)'}\n` +
           `💰 ฿${fmt}\n` +
           `📂 ${r.category}` +
           (r.merchant ? `\n🏪 ${r.merchant}` : '') +
           `\n\nถ้าข้อมูลไม่ถูก แก้ได้ที่หน้า Expense บนเว็บ`;

  } catch (e) {
    Logger.log('Slip OCR error: ' + e);
    return '❌ เกิดข้อผิดพลาด: ' + e.message;
  }
}

// Web/PWA: {action:'scanSlip', record:{image:<base64>, mimeType}} → OCR → บันทึกอัตโนมัติ
function scanSlipApi(r) {
  try {
    if (!r || !r.image) return { ok: false, error: 'ไม่มีรูปสลิป' };
    const blob = Utilities.newBlob(Utilities.base64Decode(r.image), r.mimeType || 'image/jpeg', 'slip.jpg');
    const text = ocrWithDrive(blob);
    if (!text || text.trim().length < 3) return { ok: false, error: 'อ่านข้อความจากรูปไม่ได้ ลองรูปที่ชัดขึ้น' };

    const r2 = saveSlip(text);
    if (r2.noAmount) return { ok: false, error: 'อ่านข้อความได้แต่ไม่พบจำนวนเงิน', text: text.slice(0, 300) };
    if (r2.duplicate) return Object.assign(r2, { ok: false, error: `สลิปนี้บันทึกไปแล้ว (${thaiDate(r2.date)} ฿${r2.amount}) จึงไม่ได้บันทึกซ้ำ` });
    return Object.assign({ ok: true }, r2);
  } catch (e) {
    Logger.log('scanSlipApi error: ' + e);
    return { ok: false, error: e.message };
  }
}

// ใช้ร่วมกันทั้ง LINE และเว็บ: ข้อความบนสลิป → ตรวจซ้ำ → บันทึก
function saveSlip(text) {
  const amount = parseSlipAmount(text);
  if (!amount) return { noAmount: true };

  const when = parseSlipDate(text);
  const date = when.date || today();
  const ref  = parseSlipRef(text) ||
    // ไม่มีเลขที่รายการ → ใช้วัน+เวลา+ยอดแทน (ต้องมีเวลา ไม่งั้นซื้อของราคาเดิมวันเดียวกันจะโดนนับว่าซ้ำ)
    (when.date && when.time ? `at:${when.date} ${when.time} ฿${amount}` : '');

  const findDup = () => ref ? getExpenses().find(e => _slipKey(e.slip_ref) === _slipKey(ref)) : null;
  const dupOut  = d => ({ duplicate: true, id: d.id, date: d.date.slice(0, 10), amount: Number(d.amount), category: d.category });

  let dup = findDup();
  if (dup) return dupOut(dup);

  const merchant = detectMerchant(text);
  const category = detectSlipCategory(merchant || text);   // ดูจากชื่อผู้รับก่อน ข้อความทั้งใบมีชื่อผู้โอนปน
  const notes    = merchant ? `Slip: ${merchant}` : 'จาก Slip';

  // ส่งหลายรูปพร้อมกัน LINE จะเรียกสคริปต์ขนานกัน จึงล็อกแล้วเช็กซ้ำอีกรอบก่อนเขียน
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    dup = findDup();
    if (dup) return dupOut(dup);
    const saved = saveExpense({ date, amount, category, notes, slip_ref: ref });
    SpreadsheetApp.flush();
    return { id: saved.id, date, dateFound: !!when.date, amount, category, merchant, notes };
  } finally {
    lock.releaseLock();
  }
}

// OCR สลับ O/0 และ I/L/1 ได้ จึงเทียบแบบไม่แยกตัวเหล่านี้
function _slipKey(ref) {
  return String(ref || '').toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1');
}

const TH_MONTHS = ['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];

function thaiDate(ymd) {   // 2026-12-15 → 15 ธ.ค. 2569
  const p = String(ymd).slice(0, 10).split('-').map(Number);
  return `${p[2]} ${TH_MONTHS[p[1] - 1]} ${p[0] + 543}`;
}

// หาวันที่จ่ายบนสลิป → {date:'yyyy-MM-dd', time:'HH:mm'} (ไม่พบ = ค่าว่าง)
function parseSlipDate(text) {
  const t = String(text).replace(/[๐-๙]/g, d => '๐๑๒๓๔๕๖๗๘๙'.indexOf(d));
  const MONTHS = [
    'ม\\.?\\s?ค|มกราคม|jan(?:uary)?', 'ก\\.?\\s?พ|กุมภาพันธ์|feb(?:ruary)?', 'มี\\.?\\s?ค|มีนาคม|mar(?:ch)?',
    'เม\\.?\\s?ย|เมษายน|apr(?:il)?', 'พ\\.?\\s?ค|พฤษภาคม|may', 'มิ\\.?\\s?ย|มิถุนายน|june?',
    'ก\\.?\\s?ค|กรกฎาคม|july?', 'ส\\.?\\s?ค|สิงหาคม|aug(?:ust)?', 'ก\\.?\\s?ย|กันยายน|sep(?:t|tember)?',
    'ต\\.?\\s?ค|ตุลาคม|oct(?:ober)?', 'พ\\.?\\s?ย|พฤศจิกายน|nov(?:ember)?', 'ธ\\.?\\s?ค|ธันวาคม|dec(?:ember)?',
  ];
  const found = [];   // {i, end, y, m, d}
  MONTHS.forEach((name, k) => {
    const re = new RegExp(`(?:^|\\D)(\\d{1,2})\\s*(?:${name})[.,]*\\s*(\\d{4}|\\d{2})(?!\\d)`, 'gi');
    let m; while ((m = re.exec(t))) found.push({ i: m.index, end: re.lastIndex, d: +m[1], m: k + 1, y: m[2] });
  });
  let m;
  const dmy = /(?:^|[^\d\/.-])(\d{1,2})([\/.-])(\d{1,2})\2(\d{4}|\d{2})(?![\d\/-])/g;
  while ((m = dmy.exec(t))) found.push({ i: m.index, end: dmy.lastIndex, d: +m[1], m: +m[3], y: m[4] });
  const iso = /(?:^|\D)(\d{4})-(\d{2})-(\d{2})(?!\d)/g;
  while ((m = iso.exec(t))) found.push({ i: m.index, end: iso.lastIndex, d: +m[3], m: +m[2], y: m[1] });

  const now = today();
  const oldest = `${Number(now.slice(0, 4)) - 2}${now.slice(4)}`;
  found.sort((a, b) => a.i - b.i);
  for (const f of found) {
    let y = Number(f.y);
    if (y < 100) y += y >= 60 ? 2500 : 2000;   // 69 = พ.ศ. 2569, 26 = ค.ศ. 2026
    if (y > 2400) y -= 543;
    const dt = new Date(Date.UTC(y, f.m - 1, f.d));
    if (dt.getUTCMonth() !== f.m - 1 || dt.getUTCDate() !== f.d) continue;   // เช่น 31 ก.พ.
    const date = dt.toISOString().slice(0, 10);
    if (date > now || date < oldest) continue;   // อนาคตหรือเก่าเกิน 2 ปี = น่าจะอ่านผิด
    const tm = t.slice(f.end, f.end + 30).match(/(?:^|\D)([01]?\d|2[0-3])[:.]([0-5]\d)(?!\d)/);
    return { date, time: tm ? `${tm[1].padStart(2, '0')}:${tm[2]}` : '' };
  }
  return { date: '', time: '' };
}

// เลขที่รายการ/รหัสอ้างอิงของธนาคาร → 'ref:XXXX' (มีคำนำหน้ากันชีตแปลงเลขยาวเป็นตัวเลขแล้วปัดทิ้ง)
// ต้องอยู่หลังคำกำกับเท่านั้น เพราะเลข biller/ref ของร้านบนสลิปเหมือนเดิมทุกครั้งที่จ่าย
function parseSlipRef(text) {
  // (?!...) = ข้าม "หมายเลขอ้างอิง 1/2" ซึ่งเป็นเลขลูกค้าของบิล ใช้ซ้ำทุกเดือน
  const label = /(?:เลขที่\s*(?:รายการ|อ้างอิง|ธุรกรรม)|(?:รหัส|หมายเลข)\s*(?:อ้างอิง|รายการ|ธุรกรรม)|(?:transaction|reference|ref\.?)\s*(?:id|no\.?|number|code))(?!\s*[12]\s*(?:\D|$))/ig;
  let m;
  while ((m = label.exec(text))) {
    const lines = text.slice(label.lastIndex, label.lastIndex + 160).split('\n');
    for (const line of lines) {
      const v = line.replace(/^[\s:.]+/, '').replace(/[\s-]/g, '').toUpperCase();
      if (/^[A-Z0-9]{10,40}$/.test(v) && (v.match(/\d/g) || []).length >= 6) return 'ref:' + v;
    }
  }
  return '';
}

function downloadLineImage(messageId, token) {
  const url = `https://api-data.line.me/v2/bot/message/${messageId}/content`;
  const res = UrlFetchApp.fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    muteHttpExceptions: true,
  });
  if (res.getResponseCode() !== 200) return null;
  return res.getBlob().setName('slip.jpg');
}

function ocrWithDrive(blob) {
  // Upload to Drive with OCR → Google converts to Google Doc → extract text
  let fileId = null;
  try {
    const file = Drive.Files.insert(
      // mimeType ต้องเป็นชนิดของรูปต้นทาง ถ้าใส่เป็น Google Doc จะ error "OCR is not supported"
      // (ocr: true แปลงผลลัพธ์เป็น Google Doc ให้เอง)
      { title: 'slip_ocr_' + Date.now(), mimeType: blob.getContentType() || 'image/jpeg' },
      blob,
      { ocr: true, ocrLanguage: 'th' }
    );
    fileId = file.id;
    const doc  = DocumentApp.openById(fileId);
    const text = doc.getBody().getText();
    return text;
  } finally {
    if (fileId) {
      try { Drive.Files.remove(fileId); } catch(e) {}
    }
  }
}

// ยอดและผู้รับ: กติกาเดียวกับ docs/slip-reader.js (แก้ที่หนึ่งต้องแก้อีกที่)
const _slipClean = s => String(s || '').replace(/ํา/g, 'ำ').replace(/[ \t]+/g, ' ');

function parseSlipAmount(text) {
  const lines = _slipClean(text).split('\n').map(l => l.trim()).filter(Boolean);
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
  return rest.length ? Math.max(...rest) : null;
}

function detectSlipCategory(text) {
  const t = text.toLowerCase();
  if (/ร้านอาหาร|food|restaurant|mcdonald|kfc|pizza|burger|coffee|cafe|กาแฟ|ชา|ข้าว|หมู|ไก่|ปลา|ก๋วยเตี๋ยว|ส้มตำ|sushi|buffet|bakery/.test(t)) return 'อาหาร/เครื่องดื่ม';
  if (/grab|bolt|taxi|mrt|bts|รถไฟ|รถเมล์|parking|จอดรถ|น้ำมัน|ptt|bangchak|esso/.test(t)) return 'เดินทาง';
  if (/7-eleven|seven|lotus|big c|makro|tops|villa|supermarket|department|fashion|clothing|เสื้อ|กางเกง|รองเท้า/.test(t)) return 'ช้อปปิ้ง';
  if (/โรงพยาบาล|hospital|clinic|pharmacy|เภสัช|drugstore|ยา|นวด|spa/.test(t)) return 'สุขภาพ';
  if (/hotel|ที่พัก|resort|airbnb|agoda|booking/.test(t)) return 'ที่พัก';
  if (/netflix|spotify|youtube|steam|game|cinema|sf|major|imax|concert/.test(t)) return 'ความบันเทิง';
  if (/course|udemy|book|หนังสือ|เรียน|tutor|school|university/.test(t)) return 'การศึกษา';
  return 'อื่นๆ';
}

function detectMerchant(text) {
  const lines = _slipClean(text).split('\n').map(l => l.trim()).filter(Boolean);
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
  // ไม่มีคำกำกับ: ผู้รับอยู่ถัดจากเลขบัญชีผู้โอนที่ถูกปิดบัง เช่น xxx-x-x1234-x (OCR อาจเห็น x เป็น % หรือ *)
  const acc = lines.findIndex(l => /-\S{0,2}\d{3,5}-\S/.test(l) && /[xX×%*]/.test(l));
  return acc >= 0 ? take(acc + 1) : '';
}

function buildReply(text) {
  const t = text.trim();
  const lo = t.toLowerCase();

  // ── จ่าย / ใช้ [amount] [category] [note?] ───────────────────
  // รูปแบบ: จ่าย 150 อาหาร  หรือ  จ่าย 150 อาหาร ข้าวผัด
  const expMatch = t.match(/^(?:จ่าย|ใช้|expense)\s+(\d+(?:[.,]\d+)?)\s+([฀-๿a-zA-Z\/]+)(.*)?$/i);
  if (expMatch) {
    const amount   = parseFloat(expMatch[1].replace(',', ''));
    const category = expMatch[2].trim();
    const note     = (expMatch[3] || '').trim();
    saveExpense({ amount, category, notes: note });
    const fmt = amount.toLocaleString('th-TH', { minimumFractionDigits: 2 });
    return `✅ บันทึกรายจ่าย\n` +
           `💰 ${fmt} บาท\n` +
           `📂 ${category}` +
           (note ? `\n📝 ${note}` : '') +
           `\n\nพิมพ์ "ดูรายจ่าย" เพื่อดูสรุป`;
  }

  // ── งาน [title] [#high|#medium|#low?] ────────────────────────
  // รูปแบบ: งาน ประชุม client  หรือ  งาน งานด่วน #high
  else if (/^(?:งาน|task)\s+/i.test(t)) {
    const body     = t.replace(/^(?:งาน|task)\s+/i, '').trim();
    const priMatch = body.match(/#(high|medium|low|สูง|กลาง|ต่ำ)$/i);
    const priority = priMatch
      ? ({ high:'high',สูง:'high',medium:'medium',กลาง:'medium',low:'low',ต่ำ:'low' }[priMatch[1].toLowerCase()] || 'medium')
      : 'medium';
    const title    = body.replace(/#\S+$/, '').trim();
    saveTask({ title, priority });
    const priLabel = { high:'🔴 สูง', medium:'🟡 กลาง', low:'🟢 ต่ำ' }[priority];
    return `✅ เพิ่มงานใหม่\n📋 ${title}\n${priLabel} Priority\n\nพิมพ์ "ดูงาน" เพื่อดูงานค้าง`;
  }

  // ── งานเสร็จ [title fragment] ─────────────────────────────────
  else if (/^(?:งานเสร็จ|done)\s+/i.test(t)) {
    const frag  = t.replace(/^(?:งานเสร็จ|done)\s+/i, '').trim().toLowerCase();
    const tasks = getTasks().filter(tk => tk.status !== 'done');
    const found = tasks.find(tk => tk.title.toLowerCase().includes(frag));
    if (found) {
      saveTask({ ...found, status: 'done' });
      return `✅ มาร์คงานเสร็จแล้ว\n"${found.title}"`;
    }
    return `❌ ไม่พบงานที่มีคำว่า "${frag}"`;
  }

  // ── โน้ต / note / memo [content] ─────────────────────────────
  else if (/^(?:โน้ต|note|memo)\s+/i.test(t)) {
    const content  = t.replace(/^(?:โน้ต|note|memo)\s+/i, '').trim();
    const catMatch = content.match(/#(\S+)$/);
    const category = catMatch ? catMatch[1] : '';
    const body     = content.replace(/#\S+$/, '').trim();
    const title    = body.slice(0, 50);
    saveNote({ title, content: body, category });
    return `✅ บันทึกโน้ต\n"${title}"` + (category ? `\n📂 ${category}` : '');
  }

  // ── สรุป / ดูรายจ่าย [วันนี้|เดือนนี้|เดือน] ─────────────────
  else if (/^(?:ดูรายจ่าย|สรุปรายจ่าย|รายจ่าย|summary)/i.test(lo)) {
    const all       = getExpenses();
    const todayStr  = today();
    const monthStr  = todayStr.slice(0, 7);

    const isMonth   = /เดือน|month/i.test(t);
    const label     = isMonth ? `เดือน ${monthStr}` : `วันนี้ ${todayStr}`;
    const filtered  = isMonth
      ? all.filter(e => e.date.startsWith(monthStr))
      : all.filter(e => e.date === todayStr);

    const total     = filtered.reduce((s, e) => s + Number(e.amount || 0), 0);
    const fmt       = total.toLocaleString('th-TH', { minimumFractionDigits: 2 });

    if (!filtered.length) return `📊 ไม่มีรายจ่าย${isMonth ? 'เดือนนี้' : 'วันนี้'}`;

    // Group by category
    const bycat = {};
    filtered.forEach(e => { bycat[e.category] = (bycat[e.category] || 0) + Number(e.amount || 0); });
    const catLines = Object.entries(bycat)
      .sort((a, b) => b[1] - a[1])
      .map(([c, v]) => `  • ${c}: ฿${v.toLocaleString('th-TH')}`)
      .join('\n');

    return `📊 สรุปรายจ่าย ${label}\n` +
           `รวม ฿${fmt} (${filtered.length} รายการ)\n\n` +
           catLines;
  }

  // ── ดูงาน [all?] ─────────────────────────────────────────────
  else if (/^(?:ดูงาน|งานค้าง|งาน\?)/i.test(lo)) {
    const showAll   = /ทั้งหมด|all/i.test(t);
    const tasks     = getTasks();
    const pending   = tasks.filter(tk => tk.status !== 'done');
    const display   = showAll ? tasks : pending;

    if (!display.length) return `✅ ไม่มีงาน${showAll ? '' : 'ค้าง'} 🎉`;

    const priIcon   = { high:'🔴', medium:'🟡', low:'🟢' };
    const statIcon  = { todo:'📋', inprog:'⚡', done:'✅' };
    const lines     = display.slice(0, 8).map(tk =>
      `${priIcon[tk.priority] || '⚪'} ${tk.title} ${statIcon[tk.status] || ''}`
        + (tk.due ? ` (${tk.due})` : '')
    ).join('\n');

    return `${showAll ? '📋 งานทั้งหมด' : '📋 งานค้าง'} (${display.length} รายการ)\n\n${lines}` +
           (display.length > 8 ? `\n...และอีก ${display.length - 8} รายการ` : '');
  }

  // ── ดูโน้ต ────────────────────────────────────────────────────
  else if (/^(?:ดูโน้ต|โน้ตล่าสุด|note\?)/i.test(lo)) {
    const notes = getNotes().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
    if (!notes.length) return '📝 ยังไม่มีโน้ต';
    return `📝 โน้ตล่าสุด\n\n` +
      notes.map(n => `• ${n.title}${n.category ? ' [' + n.category + ']' : ''}\n  ${n.date}`).join('\n');
  }

  // ── help ──────────────────────────────────────────────────────
  else if (/^(?:help|ช่วย|คำสั่ง|menu|\?)/i.test(lo)) {
    return `📱 คำสั่ง LINE Bot\n` +
      `─────────────────\n` +
      `💰 บันทึกรายจ่าย\n` +
      `  จ่าย 150 อาหาร\n` +
      `  จ่าย 500 ช้อปปิ้ง กระเป๋า\n` +
      `  กาแฟ 65  (จัดหมวดให้อัตโนมัติ)\n\n` +
      `✅ จัดการงาน\n` +
      `  งาน ชื่องาน\n` +
      `  งาน งานด่วน #high\n` +
      `  งานเสร็จ ชื่องาน\n\n` +
      `📝 บันทึกโน้ต\n` +
      `  โน้ต ข้อความ\n` +
      `  โน้ต ไอเดีย #Ideas\n\n` +
      `📊 ดูข้อมูล\n` +
      `  ดูรายจ่าย\n` +
      `  ดูรายจ่าย เดือนนี้\n` +
      `  ดูงาน\n` +
      `  ดูโน้ต`;
  }

  return null; // ไม่มีคำสั่งที่ตรงกัน — ไม่ตอบ
}

// ── SMART TEXT CLASSIFICATION (Gemini API) ────────────────────
//
//  Script Properties required:
//    GEMINI_API_KEY  → Get free key at https://aistudio.google.com/app/apikey
//
//  Called from:
//    ① LINE bot  — long text (>120 chars) or keyword trigger → returns reply string
//    ② Web UI    — doPost {action:'smartClassify', record:{text}} → returns JSON

// ลำดับโมเดลที่ลอง — ตัวแรกที่ตอบได้จะถูกใช้ (โมเดลเก่าบางตัวถูกปิดสำหรับบัญชีใหม่)
const GEMINI_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-flash-latest'];   // 2.5-flash / 2.0-flash ถูก Google เลิกใช้แล้ว
let _lastGeminiError = '';   // เหตุผลล่าสุดที่เรียก Gemini ไม่สำเร็จ (ไว้แสดงให้ผู้ใช้เห็น)

function _geminiErrMsg(body) {
  try { return JSON.parse(body).error.message; } catch (e) { return String(body).slice(0, 160); }
}

function _callGemini(text) {
  const prompt =
    `วิเคราะห์ข้อความต่อไปนี้และจัดหมวดหมู่เป็น JSON เท่านั้น ห้ามอธิบายเพิ่มเติม:\n\n` +
    `"${text.slice(0, 3000)}"\n\n` +
    `ตอบในรูปแบบ JSON เท่านั้น:\n` +
    `{\n` +
    `  "tasks": [{"title":"...","priority":"high|medium|low","due":"YYYY-MM-DD หรือ blank"}],\n` +
    `  "expenses": [{"amount":0,"category":"อาหาร/เครื่องดื่ม|เดินทาง|ช้อปปิ้ง|สุขภาพ|ที่พัก|ความบันเทิง|การศึกษา|อื่นๆ","notes":"..."}],\n` +
    `  "notes": [{"title":"...","content":"...","category":"..."}]\n` +
    `}\n\n` +
    `กฎสำคัญ:\n` +
    `- tasks = action items, สิ่งที่ต้องทำ, deliverables, follow-up\n` +
    `- expenses = รายจ่ายที่มีตัวเลขชัดเจน (ถ้าไม่มีตัวเลขอย่าใส่)\n` +
    `- notes = สรุปการประชุม, ข้อมูลสำคัญ, context, decisions\n` +
    `- ถ้าไม่มีประเภทใด ให้ใส่ [] ว่าง\n` +
    `- priority high = ด่วน/สำคัญมาก, low = ไม่เร่งด่วน, medium = ปกติ`;

  return _geminiJson(prompt);
}

// ส่ง prompt ให้ Gemini แล้วคืน JSON (null = ไม่มี key หรือเรียกไม่สำเร็จ)
function _geminiJson(prompt) {
  _lastGeminiError = '';
  const apiKey = P.getProperty('GEMINI_API_KEY');
  if (!apiKey) return null;   // no key → fallback

  const baseCfg = { temperature: 0.1, maxOutputTokens: 8192, responseMimeType: 'application/json' };

  for (const model of GEMINI_MODELS) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    // 2.5-flash นับ "thinking" รวมใน maxOutputTokens → ปิดไว้ ไม่งั้นคำตอบอาจว่าง/ถูกตัด
    // ถ้าโมเดลไม่รับ thinkingConfig (HTTP 400) ลองซ้ำแบบไม่ใส่
    for (const withThinking of [true, false]) {
      const cfg = withThinking ? Object.assign({ thinkingConfig: { thinkingBudget: 0 } }, baseCfg) : baseCfg;
      try {
        const res = UrlFetchApp.fetch(url, {
          method: 'post',
          contentType: 'application/json',
          headers: { 'x-goog-api-key': apiKey },
          payload: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: cfg }),
          muteHttpExceptions: true,
        });
        const code = res.getResponseCode();
        if (code !== 200) {
          _lastGeminiError = `${model} HTTP ${code}: ${_geminiErrMsg(res.getContentText())}`;
          Logger.log('Gemini ' + _lastGeminiError);
          if (code === 400 && withThinking) continue;   // ลองซ้ำโดยไม่ใส่ thinkingConfig
          break;                                        // โมเดลนี้ใช้ไม่ได้ → ไปตัวถัดไป
        }
        const resp   = JSON.parse(res.getContentText());
        const cand   = resp && resp.candidates && resp.candidates[0];
        const parts  = (cand && cand.content && cand.content.parts) || [];
        const raw    = parts.map(p => p.text || '').join('');
        const match  = raw.match(/\{[\s\S]*\}/);   // extract JSON block
        if (!match) {
          _lastGeminiError = `${model} ไม่ได้ส่ง JSON กลับมา (finishReason: ${(cand && cand.finishReason) || '?'})`;
          Logger.log('Gemini ' + _lastGeminiError + ': ' + raw.slice(0, 200));
          break;
        }
        return JSON.parse(match[0]);
      } catch (e) {
        _lastGeminiError = `${model}: ${e.message || e}`;
        Logger.log('_callGemini error: ' + _lastGeminiError);
        break;
      }
    }
  }
  return null;
}

function _saveClassified(classified) {
  const tasks    = Array.isArray(classified.tasks)    ? classified.tasks    : [];
  const expenses = Array.isArray(classified.expenses) ? classified.expenses : [];
  const notes    = Array.isArray(classified.notes)    ? classified.notes    : [];

  let savedTasks = 0, savedExpenses = 0, savedNotes = 0;

  tasks.forEach(tk => {
    if (!tk.title) return;
    saveTask({ title: tk.title, priority: tk.priority || 'medium', due: tk.due || '', notes: '' });
    savedTasks++;
  });

  expenses.forEach(ex => {
    const amt = Number(ex.amount);
    if (!amt || amt <= 0) return;
    saveExpense({ amount: amt, category: ex.category || 'อื่นๆ', notes: ex.notes || '' });
    savedExpenses++;
  });

  notes.forEach(n => {
    if (!n.content && !n.title) return;
    saveNote({ title: n.title || n.content.slice(0, 60), content: n.content || '', category: n.category || 'นำเข้า' });
    savedNotes++;
  });

  return { tasks, expenses, notes, savedTasks, savedExpenses, savedNotes };
}

// ── AI จัดหมวดรายจ่ายก่อนบันทึก ───────────────────────────────

const EXPENSE_CATEGORIES = ['อาหาร/เครื่องดื่ม', 'เดินทาง', 'ช้อปปิ้ง', 'สุขภาพ', 'ที่พัก', 'ความบันเทิง', 'การศึกษา', 'อื่นๆ'];

// คำที่รู้จักของแต่ละหมวด — เทียบกับต้นคำ (กาแฟ → กาแฟเย็น) เพิ่มคำใหม่ได้ที่นี่
const QUICK_WORDS = {
  'อาหาร/เครื่องดื่ม': /^(?:กาแฟ|ชา(?:$|เย็น|เขียว|นม|ไทย|ไข่มุก|มะนาว|ดำ)|โกโก้|นม(?:$|สด|เย็น)|น้ำ(?:เปล่า|ดื่ม|ส้ม|ผลไม้|ปั่น|แข็ง|อัดลม)|ข้าว|อาหาร(?:$|เช้า|กลางวัน|เที่ยง|เย็น|ว่าง|ตามสั่ง)|ก๋วยเตี๋ยว|ก๋วยจั๊บ|บะหมี่|มาม่า|ราเมน|ผัดไทย|ผัดกะเพรา|กะเพรา|กระเพรา|ส้มตำ|ไก่(?:ทอด|ย่าง)|หมู(?:กระทะ|ปิ้ง|ย่าง|ทอด)|ลูกชิ้น|สเต็ก|ชาบู|สุกี้|ซูชิ|พิซซ่า|เบอร์เกอร์|ขนม|เค้ก|ไอติม|ไอศกรีม|ผลไม้|บุฟเฟ่ต์|เบียร์|coffee|latte|americano|starbucks|kfc|mcdonald|pizza|burger|sushi|buffet|bakery|lunch|dinner|breakfast)/,
  'เดินทาง':     /^(?:แท็กซี่|แทกซี่|วิน(?:$|มอไซ|มอเตอร์ไซค์)|มอไซ|มอเตอร์ไซค์รับจ้าง|รถ(?:เมล์|ไฟ|ไฟฟ้า|ตู้|ทัวร์|แท็กซี่)|บีทีเอส|เรือ(?:$|ด่วน)|ตั๋ว(?:รถ|เครื่องบิน)|ทางด่วน|จอดรถ|ที่จอดรถ|น้ำมัน(?:$|รถ)|เติมน้ำมัน|taxi|grab$|bolt$|bts$|mrt$|parking|ptt$|bangchak)/,
  'ช้อปปิ้ง':    /^(?:เสื้อ|กางเกง|กระโปรง|รองเท้า|กระเป๋า|ถุงเท้า|เครื่องสำอาง|ลิปสติก|ของใช้|สบู่|แชมพู|ยาสีฟัน|ยาสระผม|ผงซักฟอก|shopee|lazada|uniqlo)/,
  'สุขภาพ':      /^(?:ยา(?:$|แก้|พารา|ลด|ดม|หม่อง)|พารา(?:$|เซตามอล)|วิตามิน|หมอ(?:$|ฟัน)|หาหมอ|ทำฟัน|โรงพยาบาล|คลินิก|ฟิตเนส|นวด|hospital|clinic|pharmacy|fitness|gym$)/,
  'ที่พัก':        /^(?:ค่าห้อง|ที่พัก|โรงแรม|หอพัก|รีสอร์ต|รีสอร์ท|เช่า(?:ห้อง|บ้าน|คอนโด)|hotel|airbnb|agoda)/,
  'ความบันเทิง':  /^(?:หนัง(?:$|โรง)|ดูหนัง|ตั๋วหนัง|คอนเสิร์ต|เกม|คาราโอเกะ|netflix|spotify|youtube|steam$|disney)/,
  'การศึกษา':    /^(?:หนังสือ|คอร์ส|เรียนพิเศษ|ค่าเทอม|สมุด|ปากกา|ดินสอ|udemy|coursera)/,
};

// มีคำพวกนี้ = อาจไม่ใช่เงินที่จ่ายไปแล้ว หรือเลขอาจไม่ใช่ยอดเงิน → ให้ Gemini ตัดสิน
const QUICK_UNSURE = /[?%:\/#@]|นัด|จะ|อยาก|พรุ่งนี้|มะรืน|หน้า|ไหม|มั้ย|หรือ|เท่าไ|กี่|โทร|เบอร์(?!เกอร์)|วันที่|เวลา|โมง|ทุ่ม|(?:^|\d ?)เที่ยว|รอบ|ชั้น|เลขที่|ห้อง\s*\d|สาย\s*\d|เตือน|อย่าลืม|ต้อง|งบ|แผน|ราคา|ลด\s*\d|ส่วนลด|ยังไม่|ไม่ได้|ยกเลิก|คืน|กับ|และ|แมว|หมา|สุนัข|ได้รับ|รับเงิน|ขาย|ฟรี|เลี้ยง|เมื่อวาน|budget|tomorrow|refund/;

// "กาแฟ 65", "ค่าแท็กซี่ 120 บาท", "65 กาแฟ" → { amount, category, notes }
// คืน null เมื่อไม่แน่ใจ (ไม่รู้จักคำ เข้าหลายหมวด มีเลขหลายตัว)
function parseQuickExpense(text) {
  const t = text.trim().replace(/\s+/g, ' ');
  const lo = t.toLowerCase();
  if (t.length > 60 || /[\n\r]/.test(text.trim()) || QUICK_UNSURE.test(lo)) return null;

  const num = '(\\d{1,3}(?:,\\d{3})+(?:\\.\\d{1,2})?|\\d+(?:\\.\\d{1,2})?)';
  const baht = '(บาท|฿|\\.-|thb)';
  let m = t.match(new RegExp(`^([^\\d฿]+?) ?฿? ?${num} ?${baht}?$`, 'i'));
  let label, raw, unit;
  if (m) { label = m[1]; raw = m[2]; unit = m[3]; }
  else {
    m = t.match(new RegExp(`^฿?${num} ?${baht}? ?([^\\d]+)$`, 'i'));
    if (!m) return null;
    raw = m[1]; unit = m[2]; label = m[3];
    if (!unit && Number(raw.replace(/,/g, '')) < 20) return null;   // "2 กาแฟ" อาจเป็นจำนวนแก้ว
  }

  const amount = Number(raw.replace(/,/g, ''));
  if (!(amount > 0) || amount >= 100000 || /^0\d/.test(raw)) return null;
  if (!unit && /^(?:20[2-3]\d|25[6-8]\d)$/.test(raw)) return null;   // อาจเป็นปี

  const words = label.trim().toLowerCase().split(' ');
  const hit = Object.keys(QUICK_WORDS).filter(cat => words.some(w =>
    [w, w.replace(/^(?:จ่ายค่า|จ่าย|ซื้อ|กิน|ค่า)/, '')].some(x => x && QUICK_WORDS[cat].test(x))));
  return hit.length === 1 ? { amount, category: hit[0], notes: label.trim() } : null;
}

function _saveQuick(r) {
  saveExpense(r);
  return `✅ บันทึกรายจ่าย\n💰 ${r.amount.toLocaleString('th-TH', { minimumFractionDigits: 2 })} บาท\n` +
         `📂 ${r.category}\n📝 ${r.notes}`;
}

// ข้อความสั้นแบบธรรมชาติ เช่น "กาแฟ 65" — คืน '' ถ้าไม่ใช่รายจ่าย (บอทไม่ตอบ)
// ใช้กฎในโค้ดก่อน (ฟรี) เรียก Gemini เฉพาะข้อความที่กฎไม่แน่ใจ
function quickExpense(text) {
  if (!/\d/.test(text)) return '';
  const local = parseQuickExpense(text);
  if (local) return _saveQuick(local);
  if (!P.getProperty('GEMINI_API_KEY')) return '';

  const r = _geminiJson(
    `ข้อความนี้เป็นการบันทึกเงินที่จ่ายไปแล้วหรือไม่\n"${text}"\n\n` +
    `ถ้าใช่ ให้ใส่ยอดเงินตามที่พิมพ์ และเลือกหมวดจาก: ${EXPENSE_CATEGORIES.join(', ')}\n` +
    `ถ้าไม่ใช่ (เช่น นัดหมาย เวลา วันที่ เบอร์โทร คำถาม แผนที่จะซื้อ) ให้ amount เป็น 0\n` +
    `ตอบเป็น JSON เท่านั้น: {"amount":0,"category":"...","notes":"..."}`
  );
  if (!r) return '🤔 ตอนนี้จัดหมวดอัตโนมัติไม่ได้ จึงยังไม่ได้บันทึก\nพิมพ์แบบนี้แทน: จ่าย 65 อาหาร';

  // รับเฉพาะยอดที่อยู่ในข้อความจริง กัน AI คำนวณหรือเดาเอง
  const amount = Number(r.amount);
  const typed = (text.match(/\d[\d,]*(\.\d+)?/g) || []).map(n => Number(n.replace(/,/g, '')));
  if (!(amount > 0) || typed.indexOf(amount) < 0) return '';

  const category = EXPENSE_CATEGORIES.indexOf(r.category) >= 0 ? r.category : 'อื่นๆ';
  const notes = String(r.notes || text).slice(0, 200);
  return _saveQuick({ amount, category, notes });
}

/** Called from LINE bot — returns text reply string. */
function smartClassify(text) {
  const classified = _callGemini(text);

  if (!classified) {
    // No Gemini key or API error → save whole text as note
    const title = text.slice(0, 60) + (text.length > 60 ? '…' : '');
    saveNote({ title, content: text, category: 'นำเข้า' });
    const hasKey = !!P.getProperty('GEMINI_API_KEY');
    return `📝 บันทึกเป็นโน้ตแล้ว\n"${title}"` +
           (hasKey ? '\n\n(เรียก Gemini ไม่สำเร็จ: ' + _lastGeminiError + ')'
                   : '\n\n(ตั้งค่า GEMINI_API_KEY เพื่อจำแนกอัตโนมัติ)');
  }

  const r = _saveClassified(classified);

  if (!r.savedTasks && !r.savedExpenses && !r.savedNotes) {
    const title = text.slice(0, 60) + (text.length > 60 ? '…' : '');
    saveNote({ title, content: text, category: 'นำเข้า' });
    return `📝 บันทึกเป็นโน้ต\n"${title}"`;
  }

  let reply = '🤖 วิเคราะห์เสร็จแล้ว!\n';
  if (r.savedTasks) {
    reply += `\n✅ งาน ${r.savedTasks} รายการ:\n` +
      r.tasks.slice(0, 5).map(t => `  • ${t.title}${t.priority === 'high' ? ' 🔴' : ''}`).join('\n');
  }
  if (r.savedExpenses) {
    reply += `\n\n💰 รายจ่าย ${r.savedExpenses} รายการ:\n` +
      r.expenses.slice(0, 3).map(e =>
        `  • ฿${Number(e.amount).toLocaleString('th-TH')} — ${e.category}`
      ).join('\n');
  }
  if (r.savedNotes) {
    reply += `\n\n📝 โน้ต ${r.savedNotes} รายการ:\n` +
      r.notes.slice(0, 3).map(n => `  • ${n.title || '…'}`).join('\n');
  }
  return reply;
}

/** Called from web UI via doPost {action:'smartClassify', record:{text}} — returns JSON. */
function smartClassifyApi(text) {
  if (!text || !text.trim()) return { ok: false, error: 'No text provided' };

  const classified = _callGemini(text);

  if (!classified) {
    // No key → just save as note and return
    const title = text.slice(0, 60) + (text.length > 60 ? '…' : '');
    const saved = saveNote({ title, content: text, category: 'นำเข้า' });
    return { ok: true, savedTasks: 0, savedExpenses: 0, savedNotes: 1,
             tasks: [], expenses: [], notes: [{ title, content: text }],
             warning: P.getProperty('GEMINI_API_KEY')
               ? 'เรียก Gemini ไม่สำเร็จ (' + _lastGeminiError + ') — บันทึกเป็นโน้ตก้อนเดียว'
               : 'GEMINI_API_KEY not set — saved as note' };
  }

  const r = _saveClassified(classified);
  return {
    ok: true,
    savedTasks:    r.savedTasks,
    savedExpenses: r.savedExpenses,
    savedNotes:    r.savedNotes,
    tasks:         r.tasks,
    expenses:      r.expenses,
    notes:         r.notes,
  };
}

// ── CONSULTANT OFFICE (docs/office.html) ──────────────────────
//
//  ชีต: Office-แชท, Office-งาน, Office-Log (สร้างเองอัตโนมัติ)
//  Agent ตอบด้วย Gemini — ใช้ GEMINI_API_KEY ตัวเดียวกับ Smart Import
//  บทบาท (system prompt) ของแต่ละ agent ส่งมาจากหน้าเว็บ

function nowStamp() {
  return Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm');
}

// ชีตของ office เก็บทุกคอลัมน์เป็นข้อความ (กัน Sheets แปลงวันที่/ตัวเลขเอง)
function officeSheet(type) {
  const sh = getOrCreate(SH[type], HDR[type]);
  const flag = 'fmt_' + type;
  if (!P.getProperty(flag)) {
    sh.getRange(1, 1, sh.getMaxRows(), HDR[type].length).setNumberFormat('@');
    P.setProperty(flag, '1');
  }
  return sh;
}

// กันข้อความที่ขึ้นต้นด้วย = + - @ ถูกตีความเป็นสูตร
function cellText(v, max) {
  let s = v === undefined || v === null ? '' : String(v);
  if (max) s = s.slice(0, max);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function getOfficeRows(type) {
  return sheetToObjects(officeSheet(type), FIELDS[type]);
}

function saveOfficeRow(type, r) {
  r = r || {};
  if (r.id) deleteById(type, r.id);
  const sh = officeSheet(type);
  const id = r.id || uid();
  let row;
  if (type === 'office_task') {
    row = [id, r.date || nowStamp(), r.room, r.agent, cellText(r.title, 500), cellText(r.detail, 20000),
           r.status || 'todo', r.due || '', cellText(r.result, 45000), nowStamp()];
  } else {
    row = [id, r.date || today(), cellText(r.project, 200), r.room || '', String(Number(r.hours) || 0), cellText(r.detail, 5000)];
  }
  sh.appendRow(row.map(v => v === undefined ? '' : v));
  return { ok: true, id };
}

// ทีม project ชั้น 4 ของ office (agent id ขึ้นต้นด้วย "prj.") คุยเรื่องลูกค้า — อ่าน/ลบแชทและงานของทีมนี้ต้องใช้ OS token
function _isPrjAgent(id) { return String(id || '').indexOf('prj.') === 0; }
// ไม่ได้ตั้ง OS_TOKEN = ปิดไว้ก่อน (ไม่ใช่เปิดให้ทุกคน)
function _osTokOk(tok) { const want = (P.getProperty('OS_TOKEN') || '').trim(); return !!want && String(tok || '').trim() === want; }
function _osTokErr() { return (P.getProperty('OS_TOKEN') || '').trim() ? 'unauthorized: รหัสไม่ถูกต้อง' : 'unauthorized: ยังไม่ได้ตั้ง OS_TOKEN ใน Script Properties'; }
// เขียน/ลบของทีม project (แชท, งาน) ก็ต้องใช้ OS token เหมือนกัน
function _prjSafe(record, agent, fn) {
  if (_isPrjAgent(agent) && !_osTokOk((record || {}).token)) return { ok: false, error: 'unauthorized: ต้องใส่ OS token' };
  return fn();
}
function _officeTaskAgent(id) {
  const t = getOfficeRows('office_task').filter(x => String(x.id) === String(id))[0];
  return t ? t.agent : '';
}

function getOfficeChat(agent, tok) {
  const ok = _osTokOk(tok);
  if (agent && _isPrjAgent(agent) && !ok) throw new Error('unauthorized: ต้องใส่ OS token');
  const all = getOfficeRows('office_chat').filter(m => ok || !_isPrjAgent(m.agent));
  if (agent) return all.filter(m => m.agent === agent).slice(-60);
  return all.slice(-80);   // ไม่ระบุ agent = feed แชทล่าสุดทุกคน
}

function clearOfficeChat(agent, tok) {
  if (!agent) return { ok: false, error: 'ไม่ระบุ agent' };
  if (_isPrjAgent(agent) && !_osTokOk(tok)) return { ok: false, error: 'unauthorized: ต้องใส่ OS token' };
  const sh = officeSheet('office_chat');
  const data = sh.getDataRange().getValues();
  for (let i = data.length - 1; i >= 1; i--) {
    if (String(data[i][2]) === agent) sh.deleteRow(i + 1);
  }
  return { ok: true };
}

// layout ของ office (ห้อง, เฟอร์นิเจอร์, สี, ที่นั่ง agent) เก็บเป็น JSON ใน Script Properties
function getOfficeLayout() {
  const raw = P.getProperty('OFFICE_LAYOUT');
  if (!raw) return null;
  try { return JSON.parse(raw); } catch (e) { return null; }
}

function saveOfficeLayout(layout) {
  if (layout === null || layout === undefined || layout === '') {
    P.deleteProperty('OFFICE_LAYOUT');
    return { ok: true, reset: true };
  }
  const json = typeof layout === 'string' ? layout : JSON.stringify(layout);
  try { JSON.parse(json); } catch (e) { return { ok: false, error: 'layout ไม่ใช่ JSON' }; }
  if (json.length > 8500) return { ok: false, error: 'layout ใหญ่เกินไป' };
  P.setProperty('OFFICE_LAYOUT', json);
  return { ok: true };
}

/** {action:'agentChat', record:{agent, room, system, history:[{role,content}], text, save}} */
function agentChatApi(r) {
  try {
    r = r || {};
    const text = String(r.text || '').trim();
    if (!text) return { ok: false, error: 'ไม่มีข้อความ' };

    let contents = (Array.isArray(r.history) ? r.history : []).slice(-16)
      .filter(m => m && m.content)
      .map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: String(m.content).slice(0, 6000) }] }));
    contents.push({ role: 'user', parts: [{ text: text.slice(0, 12000) }] });
    while (contents.length && contents[0].role !== 'user') contents.shift();
    // รวมข้อความที่ผู้พูดซ้ำกันติดกัน (Gemini ต้องการสลับ user/model)
    contents = contents.reduce((acc, c) => {
      const last = acc[acc.length - 1];
      if (last && last.role === c.role) last.parts[0].text += '\n\n' + c.parts[0].text;
      else acc.push(c);
      return acc;
    }, []);

    const reply = _geminiChat(String(r.system || '').slice(0, 16000), contents);   // ห้อง HQ ส่งบริบททุก project มาด้วย
    if (!reply) return { ok: false, error: P.getProperty('GEMINI_API_KEY') ? 'เรียก Gemini ไม่สำเร็จ: ' + _lastGeminiError : 'ยังไม่ได้ตั้ง GEMINI_API_KEY ใน Script Properties' };

    if (r.save !== false) {
      const sh = officeSheet('office_chat');
      const base = uid(), t = nowStamp();
      sh.appendRow([base + '-u', t, r.agent || '', r.room || '', 'user', cellText(text, 45000)]);
      sh.appendRow([base + '-a', t, r.agent || '', r.room || '', 'assistant', cellText(reply, 45000)]);
    }
    return { ok: true, reply };
  } catch (e) {
    Logger.log('agentChatApi error: ' + e);
    return { ok: false, error: e.message || String(e) };
  }
}

function _geminiChat(system, contents) {
  _lastGeminiError = '';
  const apiKey = P.getProperty('GEMINI_API_KEY');
  if (!apiKey) return null;
  const baseCfg = { temperature: 0.5, maxOutputTokens: 4096 };

  for (const model of GEMINI_MODELS) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    for (const withThinking of [true, false]) {
      const cfg = withThinking ? Object.assign({ thinkingConfig: { thinkingBudget: 0 } }, baseCfg) : baseCfg;
      const payload = { contents, generationConfig: cfg };
      if (system) payload.systemInstruction = { parts: [{ text: system }] };
      try {
        const res = UrlFetchApp.fetch(url, {
          method: 'post', contentType: 'application/json',
          headers: { 'x-goog-api-key': apiKey },
          payload: JSON.stringify(payload), muteHttpExceptions: true,
        });
        const code = res.getResponseCode();
        if (code !== 200) {
          _lastGeminiError = `${model} HTTP ${code}: ${_geminiErrMsg(res.getContentText())}`;
          Logger.log('GeminiChat ' + _lastGeminiError);
          if (code === 400 && withThinking) continue;
          break;
        }
        const resp  = JSON.parse(res.getContentText());
        const cand  = resp && resp.candidates && resp.candidates[0];
        const parts = (cand && cand.content && cand.content.parts) || [];
        const out   = parts.map(p => p.text || '').join('').trim();
        if (!out) {
          _lastGeminiError = `${model} ตอบว่าง (finishReason: ${(cand && cand.finishReason) || '?'})`;
          break;
        }
        return out;
      } catch (e) {
        _lastGeminiError = `${model}: ${e.message || e}`;
        break;
      }
    }
  }
  return null;
}

// ─────────────────────────────────────────────────────────────

function replyToLine(token, replyToken, text) {
  UrlFetchApp.fetch('https://api.line.me/v2/bot/message/reply', {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: `Bearer ${token}` },
    payload: JSON.stringify({ replyToken, messages: [{ type: 'text', text }] }),
    muteHttpExceptions: true,
  });
}

// ── MEGA PROJECT (docs/os.html + local/ Claude Code) ──────────
//
//  ชีต: OS-ข้อมูล (สร้างเองอัตโนมัติ) — ทุกห้องใช้ชีตเดียว แยกด้วยคอลัมน์ "ชนิด"
//  เช่น raid, milestone, followup, approval, brief, inbox, defect, opp, cert, bill …
//  หน้าเว็บ docs/os.html และ local/os_api.py (Claude Code บนเครื่อง) อ่าน/เขียนผ่าน action เหล่านี้

//  ความปลอดภัย: ตั้ง Script Property OS_TOKEN (ข้อความลับยาวๆ) แล้วทุก action ของ API ต้องแนบ token เดียวกัน
//  (หน้าเว็บถามครั้งเดียวแล้วจำในเครื่อง, local/ อ่านจาก local/.env) ถ้ายังไม่ตั้ง = ปฏิเสธทุก action

function _osGuard(tok) {
  if (!_osTokOk(tok)) throw new Error(_osTokErr());
}
function _osSafe(record, fn) {
  try { _osGuard((record || {}).token); return fn(); }
  catch (e) { return { ok: false, error: e.message || String(e) }; }
}

SH.os     = 'OS-ข้อมูล';
HDR.os    = ['ID','ชนิด','ห้อง','โปรเจกต์','ประเภท','หัวข้อ','รายละเอียด','สถานะ','ผู้รับผิดชอบ','กำหนด','Priority','ที่มา','สร้างเมื่อ','อัปเดตล่าสุด','ผลลัพธ์'];
FIELDS.os = ['id','kind','room','project','type','title','detail','status','owner','due','priority','source','created','updated','result'];

function getOsRecords(kind, room) {
  let rows = getOfficeRows('os');
  if (kind) { const ks = kind.split(','); rows = rows.filter(r => ks.indexOf(r.kind) >= 0); }
  if (room) rows = rows.filter(r => r.room === room);
  return rows;
}

function _osRow(r, id, created) {
  return [id, cellText(r.kind, 40), cellText(r.room, 40), cellText(r.project, 200), cellText(r.type, 60),
          cellText(r.title, 500), cellText(r.detail, 45000), cellText(r.status || 'open', 40), cellText(r.owner, 200),
          cellText(r.due, 20), cellText(r.priority, 20), cellText(r.source || 'web', 40), created, nowStamp(), cellText(r.result, 45000)];
}

// บันทึก 1 รายการ: มี id = แก้แถวเดิมในที่เดิม, ไม่มี id = เพิ่มแถวใหม่
function saveOsRecord(r) {
  r = r || {};
  if (!r.kind) return { ok: false, error: 'ไม่ระบุชนิด (kind)' };
  if (!r.title) return { ok: false, error: 'ไม่มีหัวข้อ (title)' };
  const sh = officeSheet('os');
  if (r.id) {
    const ids = sh.getRange(1, 1, sh.getLastRow(), 1).getValues();
    for (let i = 1; i < ids.length; i++) {
      if (String(ids[i][0]) === String(r.id)) {
        const created = sh.getRange(i + 1, 13).getValue() || nowStamp();
        sh.getRange(i + 1, 1, 1, HDR.os.length).setValues([_osRow(r, String(r.id), created)]);
        return { ok: true, id: String(r.id) };
      }
    }
  }
  const id = r.id ? String(r.id) : uid() + Math.floor(Math.random() * 1000);
  sh.appendRow(_osRow(r, id, nowStamp()));
  return { ok: true, id };
}

// บันทึกหลายรายการในครั้งเดียว (ใช้โดย Claude Code บนเครื่อง)
function saveOsBatch(records) {
  if (!Array.isArray(records)) return { ok: false, error: 'records ต้องเป็น array' };
  if (records.length > 200) return { ok: false, error: 'ครั้งละไม่เกิน 200 รายการ' };
  const out = records.map(r => saveOsRecord(r));
  return { ok: out.every(x => x.ok), results: out };
}

// ── AI สำรอง (ใช้เมื่อ Claude Code บนเครื่องไม่ได้เปิด) ────────────
//  ใช้ Gemini ตัวเดียวกับ Smart Import / Office (GEMINI_API_KEY)
//  task: brief | psr | followup | mom | triage | plan | run | merge (เลขาสั่งงานแผนก)
//  ตั้งให้ Morning Brief รันเองทุกเช้า: Triggers → Add Trigger → osDailyBrief → Time-driven → Day timer → 7am-8am

const OS_CLOSED = ['done','closed','paid','passed','won','lost','live','signed-off','reimbursed','validated','sent',
  'published','final','approved','rejected','revoked','inactive','agreed','expired'];
const OS_TRIAGE_KINDS = ['inbox','raid','followup','milestone','meeting','cr','defect','case','opp','event','bill','ptask','capture'];

function _osOpen() {
  return getOfficeRows('os').filter(r => OS_CLOSED.indexOf(r.status) < 0 && ['brief','capture'].indexOf(r.kind) < 0);
}

function _osCompact(rows) {
  return rows.slice(-150).map(r => [r.kind, r.project, r.type, r.title, r.status, r.owner, r.due, r.priority]
    .filter(Boolean).join(' | ')).join('\n');
}

function _parseJsonLoose(s) {
  s = String(s || '').replace(/```(json)?/g, '');
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b < a) return null;
  try { return JSON.parse(s.slice(a, b + 1)); } catch (e) { return null; }
}

function _osAsk(system, text) {
  const out = _geminiChat(system, [{ role: 'user', parts: [{ text: String(text).slice(0, 30000) }] }]);
  if (!out) throw new Error(P.getProperty('GEMINI_API_KEY') ? 'เรียก Gemini ไม่สำเร็จ: ' + _lastGeminiError : 'ยังไม่ได้ตั้ง GEMINI_API_KEY ใน Script Properties');
  return out;
}

/** {action:'osAssist', record:{task, project, text, id}} */
function osAssist(r) {
  try {
    r = r || {};
    const RULE = 'ตอบเป็นภาษาไทย ใช้ศัพท์เทคนิคภาษาอังกฤษได้ กระชับ ห้ามแต่งตัวเลข ชื่อคน หรือข้อเท็จจริงที่ไม่มีในข้อมูล ถ้าข้อมูลไม่พอให้เขียนว่า "ไม่มีข้อมูล"';
    const day = today();
    if (r.task === 'brief') {
      const open = _osOpen();
      const text = _osAsk('คุณคือผู้ช่วยของ Project Manager สรุป Morning Brief วันนี้ (' + day + ') จากรายการงานที่ยังเปิดอยู่: '
        + 'หัวข้อ 1) เกินกำหนด/ครบวันนี้ 2) 7 วันข้างหน้า 3) risk/issue สำคัญ 4) รออนุมัติ 5) 3 อย่างที่ควรทำก่อน. ' + RULE,
        'รายการ (kind | project | type | title | status | owner | due | priority):\n' + (_osCompact(open) || '(ไม่มีรายการ)'));
      return saveOsRecord({ kind: 'brief', room: 'lobby', type: 'daily', title: 'Morning Brief ' + day, detail: text, status: 'done', source: 'gemini' });
    }
    if (r.task === 'psr') {
      if (!r.project) return { ok: false, error: 'ไม่ระบุโปรเจกต์' };
      const rows = getOfficeRows('os').filter(x => x.project === r.project && x.kind !== 'brief');
      const text = _osAsk('คุณคือ Project Manager ร่าง Project Status Report (PSR) รายสัปดาห์ภาษาอังกฤษสำหรับลูกค้า หัวข้อ: Overall status (RAG), '
        + 'Accomplishments, Next week plan, Milestones, Risks & Issues, Decisions needed. ' + RULE.replace('ตอบเป็นภาษาไทย ใช้ศัพท์เทคนิคภาษาอังกฤษได้ ', ''),
        'Project: ' + r.project + ' / week of ' + day + '\nRecords:\n' + (_osCompact(rows) || '(none)') + (r.text ? '\nNotes:\n' + r.text : ''));
      return saveOsRecord({ kind: 'approval', room: 'pmo', project: r.project, type: 'psr', title: 'PSR ' + r.project + ' ' + day, detail: text, status: 'pending', source: 'gemini' });
    }
    if (r.task === 'followup') {
      const f = getOfficeRows('os').filter(x => x.id === String(r.id))[0];
      if (!f) return { ok: false, error: 'ไม่พบรายการ' };
      const text = _osAsk('ร่างอีเมลทวงงานแบบสุภาพ สั้น ภาษาเดียวกับหัวข้องาน (ไทยหรืออังกฤษ) ไม่ต้องมี subject ' + RULE,
        'งาน: ' + f.title + '\nผู้รับผิดชอบ: ' + (f.owner || '-') + '\nกำหนด: ' + (f.due || '-') + '\nโปรเจกต์: ' + (f.project || '-') + '\nรายละเอียด: ' + (f.detail || '-'));
      return saveOsRecord({ kind: 'approval', room: f.room || 'pmo', project: f.project, type: 'email', owner: f.owner, title: 'ทวง: ' + f.title, detail: text, status: 'pending', source: 'gemini' });
    }
    if (r.task === 'mom') {
      if (!r.text) return { ok: false, error: 'ไม่มีโน้ตประชุม' };
      const js = _parseJsonLoose(_osAsk('สรุปประชุมจากโน้ต ตอบเป็น JSON เท่านั้น รูปแบบ {"mom":"ข้อความ MoM พร้อมส่ง (Attendees, Decisions, Action items, Next meeting)","actions":[{"title":"","owner":"","due":"YYYY-MM-DD หรือว่าง"}]} ' + RULE,
        'โปรเจกต์: ' + (r.project || '-') + '\nโน้ต:\n' + r.text));
      if (!js || !js.mom) return { ok: false, error: 'AI ตอบไม่เป็นรูปแบบที่อ่านได้ ลองใหม่อีกครั้ง' };
      const res = saveOsRecord({ kind: 'approval', room: 'pmo', project: r.project, type: 'mom', title: 'MoM ' + (r.project || '') + ' ' + day, detail: js.mom, status: 'pending', source: 'gemini' });
      const acts = (Array.isArray(js.actions) ? js.actions : []).slice(0, 30).filter(a => a && a.title)
        .map(a => ({ kind: 'followup', room: 'pmo', project: r.project, title: a.title, owner: a.owner, due: /^\d{4}-\d{2}-\d{2}$/.test(a.due || '') ? a.due : '', status: 'open', source: 'gemini' }));
      if (acts.length) saveOsBatch(acts);
      return { ok: res.ok, id: res.id, actions: acts.length };
    }
    if (r.task === 'triage') {
      if (!r.text) return { ok: false, error: 'ไม่มีข้อความ' };
      const js = _parseJsonLoose(_osAsk('แยกข้อความ (อีเมล/แชท/โน้ต) เป็นรายการงาน ตอบเป็น JSON เท่านั้น รูปแบบ {"items":[{"kind":"","type":"","project":"","title":"","detail":"","owner":"","due":"YYYY-MM-DD หรือว่าง","priority":"high|medium|low หรือว่าง"}]} '
        + 'kind ใช้ได้เฉพาะ: ' + OS_TRIAGE_KINDS.join(', ') + ' (inbox.type = ต้องตอบ|รอคนอื่น|FYI, raid.type = Risk|Action|Issue|Decision) '
        + 'โปรเจกต์ที่รู้จัก: ' + (r.projects || '-') + ' ' + RULE, r.text));
      const items = js && Array.isArray(js.items) ? js.items : null;
      if (!items) return { ok: false, error: 'AI ตอบไม่เป็นรูปแบบที่อ่านได้ ลองใหม่อีกครั้ง' };
      const FIRST = { milestone: 'planned', meeting: 'planned', cr: 'draft', opp: 'new', event: 'upcoming', bill: 'unpaid', ptask: 'todo' };
      const ROOM = { inbox: 'lobby', capture: 'lobby', defect: 'func', case: 'func', opp: 'presales', event: 'personal', bill: 'personal', ptask: 'personal' };
      const recs = items.slice(0, 40).filter(x => x && x.title && OS_TRIAGE_KINDS.indexOf(x.kind) >= 0).map(x => ({
        kind: x.kind, room: ROOM[x.kind] || 'pmo', type: x.type, project: x.project, title: x.title, detail: x.detail, owner: x.owner,
        due: /^\d{4}-\d{2}-\d{2}$/.test(x.due || '') ? x.due : '', priority: x.priority, status: FIRST[x.kind] || 'open', source: 'gemini' }));
      if (!recs.length) return { ok: true, saved: 0 };
      const b = saveOsBatch(recs);
      return { ok: b.ok, saved: recs.length };
    }
    if (r.task === 'plan' || r.task === 'run' || r.task === 'merge') return _osDirective(r, RULE);
    return { ok: false, error: 'ไม่รู้จัก task: ' + r.task };
  } catch (e) {
    Logger.log('osAssist error: ' + e);
    return { ok: false, error: e.message || String(e) };
  }
}

// ตั้งเป็น Time-driven trigger รายวัน → Morning Brief ทำงานบน Google แม้ laptop ปิด
function osDailyBrief() {
  const res = osAssist({ task: 'brief' });
  Logger.log('osDailyBrief ' + JSON.stringify(res));
}

// ── เลขา (Secretary): รับคำสั่งระดับ vision/mission → แตกงานให้แผนก → รวมผลกลับ ──
//  ขั้นตอนแยกเป็น 3 request (plan → run ทีละแผนก → merge) กันเกินเวลา 6 นาทีของ Apps Script
//  record: directive (คำสั่ง, result = รายงานรวม) / dtask (งานของแผนก, type = id ของ directive, result = ผลงานแผนก)

const OS_DEPTS = {
  pmo:      'PMO — Project Manager อาวุโส: แผนงาน, milestone, RAID, status report, stakeholder, งบ/ชั่วโมง',
  func:     'Functional ERP/WMS Consultant (Infor CSIE / WMS): process, fit-gap, config, UAT, data migration',
  tech:     'Technical Consultant: integration (ION/BOD/API), extension (IDO/Mongoose), data, report, environment',
  train:    'Training & Docs: แผนอบรม, คู่มือ, เอกสารส่งมอบ, template, document control',
  presales: 'Pre-sales / Solution Consultant: opportunity, estimation, proposal/SOW, assumption, demo',
  career:   'Career & Growth Coach: ทักษะ, cert, ผลงาน, profile, content/ebook',
  personal: 'Personal Assistant: ปฏิทินส่วนตัว, ครอบครัว, บิล, ค่าใช้จ่าย, การเดินทาง',
};

function _osById(id) { return getOfficeRows('os').filter(x => x.id === String(id))[0]; }

function _osDirective(r, RULE) {
  if (r.task === 'plan') {
    const d = _osById(r.id);
    if (!d || d.kind !== 'directive') return { ok: false, error: 'ไม่พบคำสั่ง' };
    const depts = Object.keys(OS_DEPTS).map(k => k + ': ' + OS_DEPTS[k]).join('\n');
    const js = _parseJsonLoose(_osAsk('คุณคือเลขา (Chief of Staff) ของผู้บริหาร รับคำสั่งระดับ ' + (d.type || 'mission') + ' แล้วแตกเป็นงานให้แผนกที่เกี่ยวข้องเท่านั้น 1-6 งาน '
      + 'แต่ละงานต้องชัดว่าแผนกต้องส่งผลอะไรกลับมา ตอบเป็น JSON เท่านั้น {"summary":"เข้าใจคำสั่งว่าอย่างไร 1-2 ประโยค","tasks":[{"room":"","title":"","instruction":""}]} '
      + 'room ใช้ได้เฉพาะ: ' + Object.keys(OS_DEPTS).join(', ') + '\nแผนก:\n' + depts + '\n' + RULE,
      'คำสั่ง: ' + d.title + '\n' + (d.detail || '') + (d.project ? '\nโปรเจกต์: ' + d.project : '') + '\n\nงานที่เปิดอยู่ตอนนี้:\n' + (_osCompact(_osOpen()) || '-')));
    const tasks = js && Array.isArray(js.tasks) ? js.tasks.filter(t => t && t.title && OS_DEPTS[t.room]).slice(0, 6) : [];
    if (!tasks.length) return { ok: false, error: 'เลขาแตกงานไม่สำเร็จ ลองใหม่อีกครั้ง' };
    getOfficeRows('os').filter(x => x.kind === 'dtask' && x.type === d.id).forEach(x => deleteById('os', x.id));
    const b = saveOsBatch(tasks.map(t => ({ kind: 'dtask', room: t.room, project: d.project, type: d.id, title: t.title,
      detail: t.instruction, owner: OS_DEPTS[t.room].split(':')[0], status: 'todo', source: r.source || 'gemini' })));
    d.status = 'working'; d.result = 'แผนของเลขา: ' + (js.summary || ''); d.source = r.source || 'gemini';
    saveOsRecord(d);
    return { ok: b.ok, summary: js.summary || '', ids: b.results.map(x => x.id) };
  }
  if (r.task === 'run') {
    const t = _osById(r.id);
    if (!t || t.kind !== 'dtask') return { ok: false, error: 'ไม่พบงานแผนก' };
    const d = _osById(t.type) || {};
    const ctx = getOfficeRows('os').filter(x => (t.project && x.project === t.project) || x.room === t.room)
      .filter(x => OS_CLOSED.indexOf(x.status) < 0 && ['dtask','directive','brief'].indexOf(x.kind) < 0);
    const out = _osAsk('คุณคือ ' + OS_DEPTS[t.room] + ' ทำงานที่เลขามอบหมายให้เสร็จในคำตอบนี้ ส่งผลงานจริง (ร่าง แผน รายการ ข้อเสนอ) ไม่ใช่แค่บอกว่าจะทำ '
      + 'ปิดท้ายด้วย "สิ่งที่ต้องให้ผู้บริหารตัดสินใจ" ถ้ามี ' + RULE,
      'คำสั่งผู้บริหาร: ' + (d.title || '') + '\n' + (d.detail || '') + '\n\nงานของคุณ: ' + t.title + '\n' + (t.detail || '')
      + '\n\nข้อมูลที่เกี่ยวข้องในระบบ:\n' + (_osCompact(ctx) || '-'));
    t.result = out; t.status = 'done'; t.source = r.source || 'gemini';
    return saveOsRecord(t);
  }
  // merge
  const d = _osById(r.id);
  if (!d || d.kind !== 'directive') return { ok: false, error: 'ไม่พบคำสั่ง' };
  const parts = getOfficeRows('os').filter(x => x.kind === 'dtask' && x.type === d.id);
  if (!parts.length) return { ok: false, error: 'ยังไม่มีงานแผนก' };
  const out = _osAsk('คุณคือเลขา (Chief of Staff) รวมผลงานจากทุกแผนกเป็นรายงานเดียวถึงผู้บริหาร: 1) สรุปผู้บริหาร 3-5 บรรทัด 2) ผลจากแต่ละแผนก (สั้น) '
    + '3) จุดที่แผนกขัดกันหรือยังขาด 4) สิ่งที่ต้องตัดสินใจ 5) ขั้นต่อไปพร้อมผู้รับผิดชอบ ' + RULE,
    'คำสั่ง: ' + d.title + '\n' + (d.detail || '') + '\n\n' + parts.map(p => '### ' + p.owner + ' — ' + p.title + ' [' + p.status + ']\n' + (p.result || '(ยังไม่มีผล)')).join('\n\n'));
  d.result = out; d.status = 'done'; d.source = r.source || 'gemini';
  return saveOsRecord(d);
}
