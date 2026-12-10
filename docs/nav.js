/* Rukphong — เมนูซ้ายร่วม (แบบ Infor WMS): ช่องค้นหา + กลุ่ม +/− + หัวข้อย่อย
   ใช้ 3 แบบ:
   1) index.html  : RPNav.mount(el, { onOpen(src) })  → เมนูซ้ายถาวร
   2) หน้าลูกของ site ที่เปิดตรง ๆ (ไม่ได้อยู่ใน index) → ปุ่ม ☰ เปิดเมนูแบบเลื่อนออก
      (ถ้าอยู่ใน iframe ของ index จะไม่แสดงอะไร)
   3) artifact บน claude.ai : ตั้ง window.RPNAV = { mode:'drawer', current:'a:<code>' } ก่อนโหลดสคริปต์นี้
   แก้รายการเมนูที่ MENU ด้านล่างที่เดียว (artifact มีสำเนาของไฟล์นี้ ต้อง publish ใหม่ถ้าแก้) */
(function () {
  if (window.RPNav) return;

  var SITE = 'https://thostz.github.io/rukphong-site/';
  var ART = 'https://claude.ai/artifact/';
  function P(src, label) { return { id: src, label: label, src: src }; }
  function A(code, label) { return { id: 'a:' + code, label: label, art: ART + code }; }

  var MENU = [
    { label: 'ส่วนตัว', open: true, items: [
      P('dashboard.html', 'Dashboard'), P('expense.html', 'รายจ่าย'), P('tasks.html', 'งาน'),
      P('notes.html', 'โน้ต'), P('investment.html', 'การลงทุน'), P('smart-import.html', 'Smart Import'),
      A('B96U48f4GnwshMmyNJ7icR', 'วงล้อชีวิต 7 ด้าน')
    ]},
    { label: 'Consultant Office', open: true, items: [
      P('office.html', 'Office'), P('os.html', 'Mega Project'),
      A('Q3hJTw6K27BkrnMxwCMaEk', 'Consultant Office (v1)'),
      A('PpRLoEkVwAGSMs5E6yWsZn', 'Consultant Office Mega Project')
    ]},
    { label: 'โปรเจกต์ลูกค้า', open: true, items: [
      { label: 'SBPD', open: false, items: [
        A('VKQsRAYNcET4o6dFZButbY', 'WMS Training Progress'),
        A('A798hEk7emeQW2PB6dhYeB', 'Day 1 Summary (Doc)')
      ]},
      { label: 'CPCP', open: false, items: [
        A('Gq8uTMZcWzDZMf2wd8oGyy', 'สรุปโปรเจกต์ (Sheet)')
      ]}
    ]},
    { label: 'เครื่องมือ', open: true, items: [
      A('JUkngMD1Si3xtWUrj4hzpa', 'WMS Excel → JSON'),
      A('WshbCwsyfeFFTKRNfVxkYi', 'Msg to Sheet Proposal'),
      A('ASRrFC9BYciqW63Z2pBEMN', 'สรุป OneNote (Doc)')
    ]},
    { label: 'ระบบ', open: true, items: [
      P('help.html', 'วิธีใช้'), A('Rh7i6TDhRDPhoXbthFA9nZ', 'Rukphong System Guide'), P('profile.html', 'โปรไฟล์')
    ]}
  ];

  var cfg = window.RPNAV || {};
  var me = document.currentScript;
  if (me && me.dataset.pos && !cfg.pos) cfg.pos = me.dataset.pos;   // <script src="nav.js" data-pos="bottom-left">
  var onSite = /(^|\.)thostz\.github\.io$/.test(location.hostname) || location.protocol === 'file:' ||
               location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  var here = (location.pathname.split('/').pop() || 'index.html');

  var LIGHT = '--rpn-bg:#F3F4F6;--rpn-surface:#fff;--rpn-hover:#E7E9EE;--rpn-text:#1F2433;--rpn-muted:#5B6478;--rpn-line:rgba(20,27,46,.12);--rpn-acc:#9F7F2E;--rpn-acc-soft:rgba(184,150,62,.16);' +
              '--rpn-btn-bg:rgba(255,255,255,.92);--rpn-btn-tx:#1F2433;--rpn-btn-bd:rgba(20,27,46,.14)';
  var DARK = '--rpn-bg:#131822;--rpn-surface:#1B2130;--rpn-hover:#232A3B;--rpn-text:#E9EDF4;--rpn-muted:#A4AEC1;--rpn-line:rgba(255,255,255,.12);--rpn-acc:#E3C47A;--rpn-acc-soft:rgba(212,175,90,.16);' +
             '--rpn-btn-bg:rgba(27,33,48,.92);--rpn-btn-tx:#E9EDF4;--rpn-btn-bd:rgba(255,255,255,.14)';
  var CSS = '' +
'.rpn,.rpn-wrap{' + LIGHT + '}' +
'@media (prefers-color-scheme:dark){.rpn,.rpn-wrap{' + DARK + '}}' +
/* artifact บน claude.ai: ใช้ธีมที่ตัว viewer ตั้งไว้ */
':root[data-theme=light] .rpn,:root[data-theme=light] .rpn-wrap{' + LIGHT + '}' +
':root[data-theme=dark] .rpn,:root[data-theme=dark] .rpn-wrap{' + DARK + '}' +
'.rpn{font-family:var(--font,"Inter","Noto Sans Thai",system-ui,-apple-system,"Segoe UI",sans-serif);color:var(--rpn-text);background:var(--rpn-bg);' +
  'display:flex;flex-direction:column;min-height:0;height:100%;font-size:14px;line-height:1.3;text-align:left;box-sizing:border-box}' +
'.rpn.rpn-site{--rpn-bg:var(--surface-2);--rpn-surface:var(--surface);--rpn-hover:var(--surface-3);--rpn-text:var(--text);--rpn-muted:var(--muted);--rpn-line:var(--border-strong);--rpn-acc:var(--accent-ink);--rpn-acc-soft:var(--accent-soft)}' +
'.rpn *,.rpn *::before,.rpn *::after{box-sizing:border-box}' +
'.rpn-search{flex-shrink:0;padding:10px 10px 8px}' +
'.rpn-search input{width:100%;height:34px;padding:0 10px;border:1px solid var(--rpn-line);border-radius:6px;background:var(--rpn-surface);color:var(--rpn-text);font:inherit;font-size:13.5px;outline:none}' +
'.rpn-search input:focus{border-color:var(--rpn-acc);box-shadow:0 0 0 3px var(--rpn-acc-soft)}' +
'.rpn-tree{flex:1;min-height:0;overflow-y:auto;padding:2px 10px 16px}' +
'.rpn-tree ul{list-style:none;margin:0;padding:0}' +
'.rpn-g{margin:0 0 4px}' +
'.rpn-gh{display:flex;align-items:center;gap:10px;width:100%;min-height:40px;padding:0 12px;border:0;border-radius:8px;background:var(--rpn-hover);color:var(--rpn-text);font:inherit;font-size:14.5px;font-weight:600;cursor:pointer;text-align:left}' +
'.rpn-sub>.rpn-gh{background:none;font-size:14px;font-weight:500;min-height:36px;padding-left:22px}' +
'.rpn-sub>.rpn-gh:hover{background:var(--rpn-hover)}' +
'.rpn-pm{width:14px;height:14px;flex-shrink:0;position:relative;opacity:.75}' +
'.rpn-pm::before,.rpn-pm::after{content:"";position:absolute;left:0;right:0;top:6px;height:1.6px;background:currentColor;border-radius:1px}' +
'.rpn-pm::after{transform:rotate(90deg);transition:transform .15s}' +
'.rpn-g.open>.rpn-gh .rpn-pm::after{transform:rotate(0deg)}' +
'.rpn-g>ul{display:none;padding:2px 0 4px}' +
'.rpn-g.open>ul{display:block}' +
'.rpn-i{display:flex;align-items:center;gap:6px;min-height:36px;padding:6px 10px 6px 36px;border-radius:7px;color:var(--rpn-text);text-decoration:none;font-size:14px;cursor:pointer}' +
'.rpn-sub .rpn-i{padding-left:50px}' +
'.rpn-i:hover{background:var(--rpn-hover)}' +
'.rpn-i.active{background:var(--rpn-acc-soft);color:var(--rpn-acc);font-weight:600}' +
'.rpn-ext{width:11px;height:11px;flex-shrink:0;margin-left:auto;opacity:.45}' +
'.rpn-empty{display:none;padding:14px 12px;color:var(--rpn-muted);font-size:13px}' +
'.rpn.no-hit .rpn-empty{display:block}' +
'.rpn-hide{display:none!important}' +
/* drawer (หน้าเปิดตรง / artifact) */
'.rpn-btn{position:fixed;top:10px;left:10px;z-index:2147483000;width:38px;height:38px;border-radius:10px;border:1px solid var(--rpn-btn-bd);background:var(--rpn-btn-bg);color:var(--rpn-btn-tx);display:grid;place-items:center;cursor:pointer;box-shadow:0 2px 10px rgba(16,24,40,.12);padding:0;-webkit-tap-highlight-color:transparent}' +
'.rpn-btn svg{width:20px;height:20px}' +
'.rpn-back{position:fixed;inset:0;z-index:2147483001;background:rgba(0,0,0,.35);opacity:0;pointer-events:none;transition:opacity .2s}' +
'.rpn-drawer{position:fixed;top:0;left:0;bottom:0;z-index:2147483002;width:280px;max-width:86vw;height:auto;transform:translateX(-102%);transition:transform .25s cubic-bezier(.2,.8,.2,1);box-shadow:0 12px 32px rgba(16,24,40,.2)}' +
'.rpn-open .rpn-back{opacity:1;pointer-events:auto}' +
'.rpn-open .rpn-drawer{transform:none}' +
'.rpn-head{flex-shrink:0;display:flex;align-items:center;gap:10px;height:52px;padding:0 10px 0 16px;border-bottom:1px solid var(--rpn-line)}' +
'.rpn-head b{flex:1;font-size:15px}' +
'.rpn-head a{font-size:12.5px;color:var(--rpn-acc);text-decoration:none;font-weight:600}' +
'.rpn-x{width:32px;height:32px;border:0;border-radius:8px;background:none;color:var(--rpn-muted);font-size:20px;line-height:1;cursor:pointer}' +
'.rpn-x:hover{background:var(--rpn-hover)}';

  var EXT = '<svg class="rpn-ext" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M4.5 2H2v8h8V7.5M7 2h3v3M10 2 5.5 6.5"/></svg>';

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function injectCss() {
    if (document.getElementById('rpn-css')) return;
    var st = document.createElement('style'); st.id = 'rpn-css'; st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  // href ของแต่ละรายการตามที่ที่เมนูอยู่
  function hrefOf(it, shell) {
    if (it.art) return it.art;
    if (shell) return '#p=' + it.src;
    return (onSite ? 'index.html' : SITE) + '#p=' + it.src;
  }

  function renderItems(items, shell) {
    return items.map(function (it) {
      if (it.items) {
        return '<li class="rpn-g rpn-sub' + (it.open ? ' open' : '') + '"><button type="button" class="rpn-gh" aria-expanded="' + !!it.open + '"><span class="rpn-pm"></span>' + esc(it.label) + '</button><ul>' + renderItems(it.items, shell) + '</ul></li>';
      }
      var newTab = it.art || (!shell && !onSite);
      return '<li><a class="rpn-i" data-id="' + esc(it.id) + '"' + (it.src ? ' data-src="' + esc(it.src) + '"' : '') +
        ' href="' + esc(hrefOf(it, shell)) + '"' + (newTab ? ' target="_blank" rel="noopener"' : '') +
        ' title="' + esc(it.label) + (it.art ? ' (เปิดแท็บใหม่)' : '') + '">' + esc(it.label) + (it.art ? EXT : '') + '</a></li>';
    }).join('');
  }

  function build(root, shell) {
    root.classList.add('rpn');
    // ใช้สีธีมของ site เมื่อหน้านั้นโหลด theme.css (มีตัวแปร --surface)
    if (onSite && !cfg.mode && getComputedStyle(document.documentElement).getPropertyValue('--surface-3').trim()) root.classList.add('rpn-site');
    root.insertAdjacentHTML('beforeend',
      '<div class="rpn-search"><input type="search" placeholder="Search This Menu" aria-label="ค้นหาเมนู"></div>' +
      '<nav class="rpn-tree" aria-label="เมนู"><ul>' +
      MENU.map(function (g) {
        return '<li class="rpn-g' + (g.open ? ' open' : '') + '"><button type="button" class="rpn-gh" aria-expanded="' + !!g.open + '"><span class="rpn-pm"></span>' + esc(g.label) + '</button><ul>' + renderItems(g.items, shell) + '</ul></li>';
      }).join('') +
      '</ul><div class="rpn-empty">ไม่พบเมนู</div></nav>');

    root.addEventListener('click', function (e) {
      var gh = e.target.closest('.rpn-gh');
      if (gh) {
        var li = gh.parentNode, open = !li.classList.contains('open');
        li.classList.toggle('open', open); gh.setAttribute('aria-expanded', open);
      }
    });

    var input = root.querySelector('.rpn-search input');
    // พิมพ์ในช่องค้นหาแล้วไม่ให้คีย์ไปสั่งงานหน้าเดิม (เช่น ปุ่มลูกศร/เกม)
    input.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Escape' && root.rpnClose) root.rpnClose(); });
    input.addEventListener('input', function () {
      var q = input.value.trim().toLowerCase(), any = false;
      root.querySelectorAll('.rpn-i').forEach(function (a) {
        // ตรงกับชื่อรายการ หรือชื่อกลุ่มที่อยู่ (เช่น พิมพ์ SBPD แล้วเห็นทุกหน้าในกลุ่ม)
        var text = a.textContent;
        for (var p = a.parentNode; p && p !== root; p = p.parentNode)
          if (p.classList && p.classList.contains('rpn-g')) text += ' ' + p.querySelector('.rpn-gh').textContent;
        var hit = !q || text.toLowerCase().indexOf(q) > -1;
        a.parentNode.classList.toggle('rpn-hide', !hit); if (hit) any = true;
      });
      // กลุ่ม: ซ่อนถ้าไม่มีรายการตรง, กางออกถ้ากำลังค้นหา (ตรวจกลุ่มย่อยก่อนกลุ่มแม่)
      var groups = [].slice.call(root.querySelectorAll('.rpn-g')).reverse();
      groups.forEach(function (g) {
        if (!q) { g.classList.remove('rpn-hide'); g.classList.toggle('open', g.dataset.wasOpen ? g.dataset.wasOpen === '1' : g.classList.contains('open')); delete g.dataset.wasOpen; return; }
        if (g.dataset.wasOpen === undefined) g.dataset.wasOpen = g.classList.contains('open') ? '1' : '0';
        var has = !!g.querySelector('li:not(.rpn-g):not(.rpn-hide) .rpn-i');
        g.classList.toggle('rpn-hide', !has); g.classList.toggle('open', has);
      });
      root.classList.toggle('no-hit', !any);
    });
    return root;
  }

  function setActive(root, id) {
    root.querySelectorAll('.rpn-i').forEach(function (a) {
      var on = a.dataset.id === id;
      a.classList.toggle('active', on);
      if (on) { a.setAttribute('aria-current', 'page'); for (var p = a.parentNode; p && p !== root; p = p.parentNode) if (p.classList && p.classList.contains('rpn-g')) p.classList.add('open'); }
      else a.removeAttribute('aria-current');
    });
  }

  // 1) เมนูซ้ายถาวรใน index.html
  function mount(el, opts) {
    injectCss(); build(el, true);
    el.addEventListener('click', function (e) {
      var a = e.target.closest('.rpn-i[data-src]');
      if (!a) return;
      e.preventDefault(); opts && opts.onOpen && opts.onOpen(a.dataset.src);
    });
    return { setActive: function (src) { setActive(el, src); } };
  }

  // 2,3) ปุ่ม ☰ + เมนูเลื่อนออก
  function drawer() {
    injectCss();
    var wrap = document.createElement('div'); wrap.className = 'rpn-wrap';
    wrap.innerHTML = '<button type="button" class="rpn-btn" aria-label="เปิดเมนู" title="เมนู"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button>' +
      '<div class="rpn-back"></div><aside class="rpn-drawer" aria-label="เมนู"></aside>';
    if (cfg.pos === 'bottom-left') { wrap.firstChild.style.top = 'auto'; wrap.firstChild.style.bottom = '14px'; }
    document.body.appendChild(wrap);
    var d = wrap.querySelector('.rpn-drawer');
    d.innerHTML = '<div class="rpn-head"><b>เมนู</b><a href="' + (onSite ? 'index.html' : SITE) + '"' + (onSite ? '' : ' target="_blank" rel="noopener"') + '>หน้าหลัก</a><button type="button" class="rpn-x" aria-label="ปิดเมนู">×</button></div>';
    build(d, false);
    var cur = cfg.current || here;
    setActive(d, cur);
    d.rpnClose = function () { toggle(false); };
    function toggle(v) { wrap.classList.toggle('rpn-open', v); if (v) setTimeout(function () { d.querySelector('input').focus({ preventScroll: true }); }, 220); }
    wrap.querySelector('.rpn-btn').addEventListener('click', function () { toggle(true); });
    wrap.querySelector('.rpn-back').addEventListener('click', function () { toggle(false); });
    wrap.querySelector('.rpn-x').addEventListener('click', function () { toggle(false); });
    d.addEventListener('click', function (e) { if (e.target.closest('.rpn-i')) toggle(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') toggle(false); });
  }

  window.RPNav = { MENU: MENU, mount: mount, drawer: drawer };

  function auto() {
    if (cfg.mode === 'drawer') return drawer();
    if (cfg.mode === 'none' || document.body.hasAttribute('data-rpnav-shell')) return;
    if (window.self !== window.top) return; // อยู่ใน iframe ของ index แล้ว ใช้เมนูของ index
    drawer();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto); else auto();
})();
