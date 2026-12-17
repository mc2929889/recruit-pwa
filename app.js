
(function () {
'use strict';
var D = window.DATA, N = window.NOTES;
var ITEMS = D.items, BYK = {};
ITEMS.forEach(function (x) { BYK[x.k] = x; });
var SEC = { tf: '是非題', mc: '選擇題', qa: '問答題' };
var SECS = ['tf', 'mc', 'qa'];
var KEY = 'recruit-pwa:v1';

/* ---------- storage ---------- */
var storageOK = true;
function emptyState() { return { daily: {}, wrong: {}, stat: {} }; }
function load() {
  try {
    localStorage.setItem(KEY + ':probe', '1'); localStorage.removeItem(KEY + ':probe');
    var raw = localStorage.getItem(KEY);
    var s = raw ? JSON.parse(raw) : {};
    var e = emptyState();
    return { daily: s.daily || e.daily, wrong: s.wrong || e.wrong, stat: s.stat || e.stat };
  } catch (err) { storageOK = false; return emptyState(); }
}
var S = load();
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch (err) { if (storageOK) { storageOK = false; renderBanner(); } }
}
function pruneDaily() {
  var ks = Object.keys(S.daily).sort();
  while (ks.length > 14) { delete S.daily[ks.shift()]; }
}

/* ---------- helpers ---------- */
function h(tag, attrs) {
  var el = document.createElement(tag);
  if (attrs) for (var k in attrs) {
    var v = attrs[k];
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.indexOf('on') === 0) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (var i = 2; i < arguments.length; i++) add(el, arguments[i]);
  return el;
}
function add(el, c) {
  if (c == null || c === false) return;
  if (Array.isArray(c)) { c.forEach(function (x) { add(el, x); }); return; }
  el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
}
function taipeiToday() {
  var t = new Date(Date.now() + 8 * 3600000);
  var p = function (n) { return (n < 10 ? '0' : '') + n; };
  return t.getUTCFullYear() + '-' + p(t.getUTCMonth() + 1) + '-' + p(t.getUTCDate());
}
function hashStr(s) {
  var x = 2166136261;
  for (var i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); }
  return x >>> 0;
}
function mulberry32(a) {
  var s = a;
  return function () {
    s = (s + 0x6d2b79f5) | 0;
    var t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffled(arr, rnd) {
  var b = arr.slice();
  for (var i = b.length - 1; i > 0; i--) {
    var j = Math.floor(rnd() * (i + 1)); var t = b[i]; b[i] = b[j]; b[j] = t;
  }
  return b;
}
function keysOf(sec) { return ITEMS.filter(function (x) { return x.s === sec; }).map(function (x) { return x.k; }); }
function dailyKeys(date) {
  var out = [];
  [['tf', 34], ['mc', 33], ['qa', 33]].forEach(function (p) {
    out = out.concat(shuffled(keysOf(p[0]), mulberry32(hashStr(date + '|' + p[0]))).slice(0, p[1]));
  });
  return out;
}
function wrongKeys(sec) {
  return Object.keys(S.wrong).filter(function (k) { return BYK[k] && (!sec || sec === 'all' || BYK[k].s === sec); })
    .sort(function (a, b) { return ITEMS.indexOf(BYK[a]) - ITEMS.indexOf(BYK[b]); });
}
function record(k, ok) {
  var st = S.stat[k] || { ok: 0, ng: 0, last: 0 };
  if (ok) { st.ok++; st.last = 1; delete S.wrong[k]; }
  else { st.ng++; st.last = 0; var w = S.wrong[k] || { n: 0 }; w.n++; S.wrong[k] = w; }
  S.stat[k] = st;
  save();
  renderTabs();
}
function pct(a, b) { return b ? Math.round(a * 100 / b) : 0; }

/* ---------- chrome ---------- */
var view = 'daily';
var sess = null;       // running session
var $app = document.getElementById('app');
var $title = document.getElementById('title');
var $sub = document.getElementById('sub');
var $tabs = document.getElementById('tabs');
var $banner = document.getElementById('banner');
var ICONS = {
  daily: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17M9 15l2 2 4-4"/></svg>',
  notes: '<svg viewBox="0 0 24 24"><path d="M5 4.5h10a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3z"/><path d="M8 9h7M8 13h7"/></svg>',
  quiz: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.6 2.2c-.7.4-1.1.9-1.1 1.8M12 16.8v.2"/></svg>',
  cards: '<svg viewBox="0 0 24 24"><rect x="3.5" y="6.5" width="14" height="11" rx="2.5"/><path d="M7 3.5h11a2.5 2.5 0 0 1 2.5 2.5v9"/></svg>',
  qall: '<svg viewBox="0 0 24 24"><path d="M4 5.5h16M4 10h10M4 14.5h16M4 19h10"/><path d="M17 9.5l1.6 1.6 3-3.2M17 18.5l1.6 1.6 3-3.2"/></svg>',
  wrong: '<svg viewBox="0 0 24 24"><path d="M6 4h12v16l-6-3.5L6 20z"/><path d="M9.5 8.5l5 5M14.5 8.5l-5 5"/></svg>'
};
var TABS = [['daily', '今日100題'], ['qall', '問答總覽'], ['notes', '速記筆記'], ['quiz', '自由刷題'], ['cards', '閃卡'], ['wrong', '錯題本']];
function renderTabs() {
  $tabs.innerHTML = '';
  var wc = wrongKeys().length;
  TABS.forEach(function (t) {
    var b = h('button', { class: view === t[0] ? 'on' : '', 'aria-label': t[1], onclick: function () { go(t[0]); } });
    b.innerHTML = ICONS[t[0]];
    b.appendChild(document.createTextNode(t[1]));
    if (t[0] === 'wrong' && wc > 0) b.appendChild(h('span', { class: 'dot', text: wc > 99 ? '99+' : wc }));
    $tabs.appendChild(b);
  });
}
function renderBanner() {
  $banner.innerHTML = '';
  if (!storageOK) $banner.appendChild(h('div', { class: 'warn', text: '⚠ 這個瀏覽器目前無法儲存進度（可能是無痕模式）。作答仍可進行，但關閉後紀錄會消失。' }));
  var standalone = window.navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
  var ios = /iPad|iPhone|iPod/.test(navigator.userAgent);
  var dismissed = false;
  try { dismissed = localStorage.getItem(KEY + ':hint') === '1'; } catch (e) {}
  if (ios && !standalone && !dismissed) {
    $banner.appendChild(h('div', { class: 'hint' },
      h('div', { text: '安裝成 App：點 Safari 下方「分享」圖示 →「加入主畫面」，之後可全螢幕、離線使用。' }),
      h('button', { 'aria-label': '關閉提示', text: '×', onclick: function () { try { localStorage.setItem(KEY + ':hint', '1'); } catch (e) {} renderBanner(); } })));
  }
}
function go(v) {
  view = v; sess = null;
  render();
  window.scrollTo(0, 0);
}
function setTitle(t, s) { $title.textContent = t; $sub.textContent = s || ''; }

/* ---------- question card ---------- */
function answerOf(it) { return it.s === 'qa' ? it.t : it.t; }
function qaList(it) {
  var ul = h('ul');
  it.t.forEach(function (x) { ul.appendChild(h('li', { text: x })); });
  return ul;
}
function mnemBlock(it) {
  if (it.s !== 'qa' || !it.m) return null;
  return h('div', { class: 'mnem' },
    h('div', { class: 'mh', text: '💡 口訣' }),
    h('div', { class: 'mt', text: it.m }),
    h('div', { class: 'md', text: '拆解：' + it.d }));
}
function whyBlock(it, label) {
  return [h('div', { class: 'lab', text: label }), h('div', { class: 'why', text: it.w })];
}
function revealFb(el) {
  try {
    var r = el.getBoundingClientRect();
    var limit = window.innerHeight - 58 - 34 - 16; // tab bar + safe area + margin
    if (r.bottom > limit) {
      var by = Math.min(r.bottom - limit, Math.max(0, r.top - 120));
      window.scrollBy({ top: by, behavior: 'smooth' });
    }
  } catch (e) {}
}
// opts: {saved, flash, onAnswer(ok, choice), onNext, nextLabel, num}
function questionCard(it, o) {
  var wrap = h('div', { class: 'card' });
  var fbBox = h('div');
  var nextBox = h('div');
  var done = false;
  var head = h('div', { class: 'qhead' }, h('span', { class: 'tag' + (it.s === 'qa' ? ' gold' : ''), text: SEC[it.s] + ' 第 ' + it.n + ' 題' }), h('span', { text: o.num || '' }));
  wrap.appendChild(head);
  wrap.appendChild(h('div', { class: 'qtext', text: it.q }));
  var optsBox = h('div');
  wrap.appendChild(optsBox);
  var hintBox = h('div');
  wrap.appendChild(hintBox);
  wrap.appendChild(fbBox);
  wrap.appendChild(nextBox);

  function nextBtn(ok) {
    nextBox.innerHTML = '';
    if (o.onNext) nextBox.appendChild(h('div', { class: 'next' },
      h('button', { class: 'btn primary', text: o.nextLabel || '下一題 ›', onclick: o.onNext })));
  }
  function showChoice(choice, ok, animate) {
    done = true;
    optsBox.innerHTML = '';
    fbBox.innerHTML = '';
    var correct = it.a;
    if (it.s === 'tf') {
      var tfb = h('div', { class: 'tf' });
      [1, 2].forEach(function (i) {
        var cls = 'opt' + (i === correct ? ' good' : (i === choice ? ' bad' : ''));
        tfb.appendChild(h('button', { class: cls, disabled: true },
          h('span', null, i === 1 ? 'O' : 'X', h('span', { class: 'sm', text: i === 1 ? '正確' : '錯誤' }))));
      });
      optsBox.appendChild(tfb);
    } else {
      var ob = h('div', { class: 'opts' });
      it.o.forEach(function (t, idx) {
        var i = idx + 1;
        var cls = 'opt' + (i === correct ? ' good' : (i === choice ? ' bad' : ''));
        ob.appendChild(h('button', { class: cls, disabled: true }, h('span', { class: 'no', text: String(i) }), h('span', { text: t })));
      });
      optsBox.appendChild(ob);
    }
    var fb = h('div', { class: 'fb ' + (ok ? 'ok' : 'ng') });
    fb.appendChild(h('div', { class: 'st', text: ok ? '✓ 答對了' : '✗ 答錯了' }));
    if (!ok && choice) fb.appendChild(h('div', { class: 'small muted', text: '你選的：' + (it.s === 'tf' ? (choice === 1 ? 'O' : 'X') : '(' + choice + ') ' + it.o[choice - 1]) }));
    fb.appendChild(h('div', { class: 'lab', text: '正確答案' }));
    fb.appendChild(h('div', { class: 'val', text: it.t }));
    whyBlock(it, ok ? '解析' : '解析（為什麼）').forEach(function (n) { fb.appendChild(n); });
    fbBox.appendChild(fb);
    nextBtn(ok);
    if (animate) setTimeout(function () { revealFb(fb); }, 60);
  }
  function showReveal(selfOk, animate) {
    // for qa and flashcards: reveal answer + memory point, then 會 / 不會
    optsBox.innerHTML = '';
    fbBox.innerHTML = '';
    nextBox.innerHTML = '';
    hintBox.innerHTML = '';
    var fb = h('div', { class: 'fb info' });
    fb.appendChild(h('div', { class: 'st', text: '答案' }));
    if (it.s === 'qa') fb.appendChild(qaList(it)); else fb.appendChild(h('div', { class: 'val', text: it.t }));
    if (it.nt) fb.appendChild(h('div', { class: 'small muted', text: '備註：' + it.nt }));
    var mb = mnemBlock(it); if (mb) fb.appendChild(mb);
    whyBlock(it, it.s === 'qa' ? '記憶重點／解析' : '解析（為什麼）').forEach(function (n) { fb.appendChild(n); });
    fbBox.appendChild(fb);
    if (selfOk == null) {
      nextBox.appendChild(h('div', { class: 'next' },
        h('button', { class: 'btn danger', text: '不會', onclick: function () { rate(false); } }),
        h('button', { class: 'btn primary', text: '會', onclick: function () { rate(true); } })));
    } else {
      fb.insertBefore(h('div', { class: 'st', text: selfOk ? '✓ 你標記：會' : '✗ 你標記：不會' }), fb.firstChild);
      fb.className = 'fb ' + (selfOk ? 'ok' : 'ng');
      nextBtn(selfOk);
    }
    if (animate) setTimeout(function () { revealFb(fb); }, 60);
  }
  function rate(ok) {
    if (done) return;
    done = true;
    o.onAnswer(ok, ok ? 1 : 0);
    showReveal(ok, true);
  }
  function initial() {
    var useReveal = it.s === 'qa' || o.flash;
    if (o.saved) {
      if (useReveal) { showReveal(o.saved.r === 1); }
      else showChoice(o.saved.c, o.saved.r === 1, false);
      return;
    }
    if (useReveal) {
      if (o.flash && it.s !== 'qa') {
        var ob = h('div', { class: it.s === 'tf' ? 'tf' : 'opts' });
        if (it.s === 'tf') it.o.forEach(function (t) { ob.appendChild(h('div', { class: 'opt', style: 'justify-content:center;min-height:56px' }, t)); });
        else it.o.forEach(function (t, i) { ob.appendChild(h('div', { class: 'opt' }, h('span', { class: 'no', text: String(i + 1) }), h('span', { text: t }))); });
        optsBox.appendChild(ob);
      }
      if (it.s === 'qa' && it.m) {
        var hintShown = false;
        var hb = h('button', { class: 'btn hintbtn full', style: 'margin-top:8px', text: '💡 看口訣提示', 'aria-expanded': 'false', onclick: function () {
          hintShown = !hintShown;
          hintBox.innerHTML = '';
          if (hintShown) hintBox.appendChild(mnemBlock(it));
          hb.textContent = hintShown ? '💡 收起口訣提示' : '💡 看口訣提示';
          hb.setAttribute('aria-expanded', hintShown ? 'true' : 'false');
        } });
        nextBox.appendChild(hb);
      }
      nextBox.appendChild(h('button', { class: 'btn primary full', style: 'margin-top:8px', text: '顯示答案', onclick: function () { showReveal(null, true); } }));
      return;
    }
    if (it.s === 'tf') {
      var tfb = h('div', { class: 'tf' });
      [1, 2].forEach(function (i) {
        tfb.appendChild(h('button', { class: 'opt', onclick: function () { pick(i); } },
          h('span', null, i === 1 ? 'O' : 'X', h('span', { class: 'sm', text: i === 1 ? '正確' : '錯誤' }))));
      });
      optsBox.appendChild(tfb);
    } else {
      var obx = h('div', { class: 'opts' });
      it.o.forEach(function (t, idx) {
        obx.appendChild(h('button', { class: 'opt', onclick: function () { pick(idx + 1); } }, h('span', { class: 'no', text: String(idx + 1) }), h('span', { text: t })));
      });
      optsBox.appendChild(obx);
    }
  }
  function pick(i) {
    if (done) return;
    var ok = i === it.a;
    o.onAnswer(ok, i);
    showChoice(i, ok, true);
  }
  initial();
  return wrap;
}

/* ---------- session runner (daily / quiz / cards / wrong) ---------- */
function startSession(cfg) {
  // cfg: {mode, keys, title, daily(date)}
  sess = { mode: cfg.mode, keys: cfg.keys, i: 0, res: {}, title: cfg.title, date: cfg.date || null, flash: cfg.mode === 'cards' };
  if (sess.date) {
    var d = S.daily[sess.date] || (S.daily[sess.date] = { ans: {} });
    sess.res = d.ans;
    var first = 0;
    for (; first < sess.keys.length; first++) if (!d.ans[sess.keys[first]]) break;
    sess.i = first >= sess.keys.length ? sess.keys.length : first;
  }
  render();
}
function sessAnswer(k, ok, choice) {
  sess.res[k] = { r: ok ? 1 : 0, c: choice };
  if (sess.date) { pruneDaily(); }
  record(k, ok);
}
function renderSession() {
  var s = sess, keys = s.keys, n = keys.length;
  var answered = keys.filter(function (k) { return s.res[k]; }).length;
  setTitle(s.title, Math.min(s.i + 1, n) + ' / ' + n);
  var root = h('div');
  if (s.i >= n) { root.appendChild(summary()); return root; }
  var k = keys[s.i], it = BYK[k];
  var bar = h('div', { class: 'bar' }, h('i', { style: 'width:' + pct(answered, n) + '%' }));
  if (s.date) {
    var chips = h('div', { class: 'seg' });
    SECS.forEach(function (sc) {
      var ks = keys.filter(function (x) { return BYK[x].s === sc; });
      var a = ks.filter(function (x) { return s.res[x]; }).length;
      chips.appendChild(h('button', { class: it.s === sc ? 'on' : '', onclick: function () {
        var j = 0; for (; j < keys.length; j++) if (BYK[keys[j]].s === sc && !s.res[keys[j]]) break;
        if (j >= keys.length) { for (j = 0; j < keys.length; j++) if (BYK[keys[j]].s === sc) break; }
        s.i = j; render(); window.scrollTo(0, 0);
      } }, SEC[sc].replace('題', ''), h('small', { text: a + '/' + ks.length })));
    });
    root.appendChild(chips);
  }
  root.appendChild(bar);
  var secPos = keys.slice(0, s.i + 1).filter(function (x) { return BYK[x].s === it.s; }).length;
  var secTot = keys.filter(function (x) { return BYK[x].s === it.s; }).length;
  var last = s.i === n - 1;
  var saved = s.res[k] || null;
  var card = questionCard(it, {
    saved: saved, flash: s.flash,
    num: SEC[it.s] + ' ' + secPos + '/' + secTot,
    onAnswer: function (ok, choice) { sessAnswer(k, ok, choice); },
    onNext: function () { s.i++; render(); window.scrollTo(0, 0); },
    nextLabel: last ? '看成績 ›' : '下一題 ›'
  });
  root.appendChild(card);
  var nav = h('div', { class: 'row', style: 'margin-top:4px' });
  nav.appendChild(h('button', { class: 'btn grow', text: '‹ 上一題', disabled: s.i === 0, onclick: function () { s.i--; render(); window.scrollTo(0, 0); } }));
  if (saved && !last) nav.appendChild(h('button', { class: 'btn grow', text: '跳到未答 ›', onclick: function () {
    var j = s.i + 1; while (j < n && s.res[keys[j]]) j++; s.i = j; render(); window.scrollTo(0, 0);
  } }));
  root.appendChild(nav);
  root.appendChild(h('div', { class: 'row', style: 'margin-top:12px' },
    h('button', { class: 'btn grow', text: s.date ? '看目前成績' : '結束本次', onclick: function () { s.i = n; render(); window.scrollTo(0, 0); } })));
  return root;
}
function summary() {
  var s = sess, keys = s.keys, n = keys.length;
  var done = keys.filter(function (k) { return s.res[k]; });
  var good = done.filter(function (k) { return s.res[k].r === 1; });
  var bad = done.filter(function (k) { return s.res[k].r !== 1; });
  var left = n - done.length;
  var root = h('div');
  var card = h('div', { class: 'card score' });
  card.appendChild(h('div', { class: 'muted', text: s.date ? '今日 ' + s.date + ' 成績' : s.title + ' 成績' }));
  card.appendChild(h('div', { class: 'big', text: good.length + ' / ' + done.length }));
  card.appendChild(h('div', { class: 'muted', text: done.length ? '答對率 ' + pct(good.length, done.length) + '%' : '還沒有作答' }));
  if (left > 0) card.appendChild(h('div', { class: 'small', style: 'margin-top:6px', text: '還有 ' + left + ' 題未作答' }));
  var g = h('div', { class: 'sec3' });
  SECS.forEach(function (sc) {
    var ks = keys.filter(function (k) { return BYK[k].s === sc; });
    if (!ks.length) return;
    var d = ks.filter(function (k) { return s.res[k]; });
    var c = d.filter(function (k) { return s.res[k].r === 1; });
    g.appendChild(h('div', { class: 'stat' }, h('b', { text: c.length + '/' + d.length }), h('span', { text: SEC[sc] + (d.length < ks.length ? '（共' + ks.length + '）' : '') })));
  });
  card.appendChild(g);
  var tagline = !done.length ? '' : pct(good.length, done.length) >= 90 ? '太強了，維持手感！' : pct(good.length, done.length) >= 70 ? '不錯，把錯題再看一遍就更穩。' : '沒關係，錯題本會幫你重複練到會。';
  if (tagline) card.appendChild(h('div', { class: 'small', text: tagline }));
  root.appendChild(card);
  var btns = h('div', { class: 'row' });
  if (left > 0) btns.appendChild(h('button', { class: 'btn primary grow', text: '繼續作答', onclick: function () {
    var j = 0; while (j < n && s.res[keys[j]]) j++; s.i = j; render(); window.scrollTo(0, 0); } }));
  if (bad.length) btns.appendChild(h('button', { class: 'btn gold grow', text: '練習這次答錯的 ' + bad.length + ' 題', onclick: function () {
    startSession({ mode: s.mode === 'cards' ? 'cards' : 'wrong', keys: bad, title: '答錯重練' }); window.scrollTo(0, 0); } }));
  btns.appendChild(h('button', { class: 'btn grow', text: '回到主頁', onclick: function () { go(s.mode === 'daily' ? 'daily' : s.mode === 'cards' ? 'cards' : s.mode === 'wrong' ? 'wrong' : 'quiz'); } }));
  root.appendChild(btns);
  if (bad.length) {
    root.appendChild(h('h2', { text: '這次答錯的題目' }));
    bad.forEach(function (k) { root.appendChild(reviewCard(BYK[k])); });
  }
  return root;
}
function reviewCard(it) {
  var c = h('div', { class: 'card' });
  c.appendChild(h('div', { class: 'qhead' }, h('span', { class: 'tag' + (it.s === 'qa' ? ' gold' : ''), text: SEC[it.s] + ' 第 ' + it.n + ' 題' })));
  c.appendChild(h('div', { style: 'font-weight:600', text: it.q }));
  if (it.s === 'mc') {
    var ul = h('ul', { class: 'small muted', style: 'margin:6px 0;padding-left:20px' });
    it.o.forEach(function (t, i) { ul.appendChild(h('li', { text: '(' + (i + 1) + ') ' + t })); });
    c.appendChild(ul);
  }
  var fb = h('div', { class: 'fb ok' });
  fb.appendChild(h('div', { class: 'lab', style: 'margin-top:0', text: '正確答案' }));
  if (it.s === 'qa') fb.appendChild(qaList(it)); else fb.appendChild(h('div', { class: 'val', text: it.t }));
  var rmb = mnemBlock(it); if (rmb) fb.appendChild(rmb);
  fb.appendChild(h('div', { class: 'lab', text: it.s === 'qa' ? '記憶重點／解析' : '解析（為什麼）' }));
  fb.appendChild(h('div', { class: 'why', text: it.w }));
  c.appendChild(fb);
  return c;
}

/* ---------- views ---------- */
function viewDaily() {
  var date = taipeiToday();
  if (!sess || sess.mode !== 'daily' || sess.date !== date) {
    startSessionQuiet({ mode: 'daily', keys: dailyKeys(date), title: '今日 100 題', date: date });
  }
  if (sess && sess.mode === 'daily' && sess.intro) {
    return dailyIntro();
  }
  return renderSession();
}
function startSessionQuiet(cfg) {
  startSession2(cfg);
}
function startSession2(cfg) {
  sess = { mode: cfg.mode, keys: cfg.keys, i: 0, res: {}, title: cfg.title, date: cfg.date || null, flash: false, intro: !!cfg.date };
  var d = S.daily[cfg.date] || (S.daily[cfg.date] = { ans: {} });
  sess.res = d.ans;
  var first = 0;
  for (; first < sess.keys.length; first++) if (!d.ans[sess.keys[first]]) break;
  sess.i = first;
  sess.fresh = Object.keys(d.ans).length === 0;
}
function dailyIntro() {
  var s = sess, keys = s.keys, n = keys.length;
  setTitle('今日 100 題', s.date);
  var answered = keys.filter(function (k) { return s.res[k]; });
  var good = answered.filter(function (k) { return s.res[k].r === 1; }).length;
  var root = h('div');
  var c = h('div', { class: 'card' });
  c.appendChild(h('h3', { text: '今天的練習（' + s.date + '，台北時間）' }));
  c.appendChild(h('div', { class: 'muted', text: '每天自動換一組：是非 34 題、選擇 33 題、問答 33 題。全部用點的，不用打字。答錯會立刻顯示正確答案和解析。' }));
  c.appendChild(h('div', { class: 'bar' }, h('i', { style: 'width:' + pct(answered.length, n) + '%' })));
  c.appendChild(h('div', { text: '已作答 ' + answered.length + ' / ' + n + (answered.length ? '，答對 ' + good : '') }));
  var g = h('div', { class: 'sec3' });
  SECS.forEach(function (sc) {
    var ks = keys.filter(function (k) { return BYK[k].s === sc; });
    var a = ks.filter(function (k) { return s.res[k]; }).length;
    g.appendChild(h('div', { class: 'stat' }, h('b', { text: a + '/' + ks.length }), h('span', { text: SEC[sc] })));
  });
  c.appendChild(g);
  var label = answered.length === 0 ? '開始今天的 100 題' : answered.length >= n ? '看今日成績' : '繼續（第 ' + (s.i + 1) + ' 題）';
  c.appendChild(h('button', { class: 'btn primary full', text: label, onclick: function () {
    s.intro = false;
    if (answered.length >= n) s.i = n;
    render(); window.scrollTo(0, 0);
  } }));
  root.appendChild(c);
  return root;
}

function setupView(kind) {
  setTitle(kind === 'quiz' ? '自由刷題' : '閃卡', '');
  var cfgKey = '_' + kind;
  var cfg = window[cfgKey] || (window[cfgKey] = { sec: 'tf', order: 'seq', count: 20, src: 'all' });
  var root = h('div');
  var box = h('div', { class: 'card' });
  function seg(label, opts, key) {
    box.appendChild(h('div', { class: 'muted', text: label }));
    var sg = h('div', { class: 'seg' });
    opts.forEach(function (op) {
      sg.appendChild(h('button', { class: cfg[key] === op[0] ? 'on' : '', onclick: function () { cfg[key] = op[0]; render(); } }, op[1]));
    });
    box.appendChild(sg);
  }
  seg('題型', [['tf', '是非'], ['mc', '選擇'], ['qa', '問答'], ['all', '全部']], 'sec');
  seg('順序', [['seq', '依題號'], ['rand', '隨機']], 'order');
  seg('題數', [[10, '10'], [20, '20'], [50, '50'], [0, '全部']], 'count');
  seg('題目來源', [['all', '全部題庫'], ['wrong', '只練錯題本']], 'src');
  var pool = cfg.src === 'wrong' ? wrongKeys(cfg.sec) : (cfg.sec === 'all' ? ITEMS.map(function (x) { return x.k; }) : keysOf(cfg.sec));
  var total = cfg.count && cfg.count < pool.length ? cfg.count : pool.length;
  box.appendChild(h('div', { class: 'muted', style: 'margin:6px 0 10px', text: '本次共 ' + total + ' 題' + (cfg.src === 'wrong' && !pool.length ? '（錯題本這個題型目前沒有題目）' : '') }));
  box.appendChild(h('button', { class: 'btn primary full', text: kind === 'quiz' ? '開始刷題' : '開始閃卡', disabled: !pool.length, onclick: function () {
    var keys = pool.slice();
    if (cfg.order === 'rand') keys = shuffled(keys, Math.random);
    if (cfg.count && cfg.count < keys.length) keys = keys.slice(0, cfg.count);
    startSession({ mode: kind, keys: keys, title: kind === 'quiz' ? '自由刷題' : '閃卡' });
    window.scrollTo(0, 0);
  } }));
  root.appendChild(box);
  root.appendChild(h('div', { class: 'muted small', text: kind === 'quiz'
    ? '是非和選擇題點選項作答；問答題先按「顯示答案」，再按「會」或「不會」。答對的題目會從錯題本移出。'
    : '閃卡：先想答案，按「顯示答案」，再誠實按「會」或「不會」；不會的會進錯題本。' }));
  return root;
}

function viewWrong() {
  setTitle('錯題本', '');
  var wk = wrongKeys();
  var seen = Object.keys(S.stat).filter(function (k) { return BYK[k]; });
  var mastered = seen.filter(function (k) { return S.stat[k].last === 1; }).length;
  var root = h('div');
  root.appendChild(h('div', { class: 'stats' },
    h('div', { class: 'stat' }, h('b', { text: seen.length }), h('span', { text: '已練習（共300）' })),
    h('div', { class: 'stat' }, h('b', { style: 'color:var(--ok)', text: mastered }), h('span', { text: '已掌握' })),
    h('div', { class: 'stat' }, h('b', { style: 'color:var(--ng)', text: wk.length }), h('span', { text: '待複習' }))));
  var c = h('div', { class: 'card' });
  c.appendChild(h('h3', { text: '練習錯題' }));
  if (!wk.length) c.appendChild(h('div', { class: 'muted', text: '目前沒有錯題，繼續刷題吧！答錯或按「不會」的題目會自動收進來，之後答對就會移出。' }));
  else {
    var sg = h('div', { class: 'sec3' });
    SECS.forEach(function (sc) {
      var ks = wrongKeys(sc);
      sg.appendChild(h('button', { class: 'stat', style: 'border:0;font:inherit;color:inherit', disabled: !ks.length, onclick: function () {
        startSession({ mode: 'wrong', keys: ks, title: '錯題・' + SEC[sc] }); window.scrollTo(0, 0); } },
        h('b', { text: ks.length }), h('span', { text: SEC[sc] })));
    });
    c.appendChild(sg);
    c.appendChild(h('button', { class: 'btn primary full', text: '全部錯題一起練（' + wk.length + '）', onclick: function () {
      startSession({ mode: 'wrong', keys: wk, title: '錯題本' }); window.scrollTo(0, 0); } }));
  }
  root.appendChild(c);
  if (wk.length) {
    var d = h('details', { class: 'card' }, h('summary', { text: '錯題清單與解析（' + wk.length + '）' }));
    wk.forEach(function (k) { d.appendChild(h('div', { style: 'margin-top:12px' }, reviewCard(BYK[k]))); });
    root.appendChild(d);
  }
  var st = h('div', { class: 'card' });
  st.appendChild(h('h3', { text: '紀錄與重設' }));
  st.appendChild(h('div', { class: 'muted', text: storageOK ? '進度儲存：正常（只存在這支手機的這個 App 裡）' : '進度儲存：無法使用（本次作答不會保留）' }));
  var r = h('div', { class: 'row', style: 'margin-top:10px;flex-direction:column' });
  r.appendChild(h('button', { class: 'btn', text: '重做今天的 100 題', onclick: function () {
    if (!confirm('要清除「今天」的作答紀錄、重新開始嗎？（錯題本不受影響）')) return;
    delete S.daily[taipeiToday()]; save(); sess = null; go('daily'); } }));
  r.appendChild(h('button', { class: 'btn danger', text: '清空錯題本', onclick: function () {
    if (!confirm('確定清空錯題本嗎？')) return;
    S.wrong = {}; save(); render(); } }));
  r.appendChild(h('button', { class: 'btn danger', text: '清除全部紀錄', onclick: function () {
    if (!confirm('確定清除所有作答、統計與錯題本嗎？此動作無法復原。')) return;
    S = emptyState(); save(); sess = null; render(); } }));
  st.appendChild(r);
  root.appendChild(st);
  return root;
}

/* ---------- 問答總覽：題目與答案一起看 ---------- */
var QA_PREF = { range: 0, wrongOnly: false, mnem: true, whyAll: false };
var QA_RANGES = [[1, 100, '全部'], [1, 20, '1-20'], [21, 40, '21-40'], [41, 60, '41-60'], [61, 80, '61-80'], [81, 100, '81-100']];
function viewQAll() {
  setTitle('問答總覽', '題目＋答案一次看');
  var root = h('div');
  var ctl = h('div', { class: 'card qctl' });
  ctl.appendChild(h('div', { class: 'muted small', text: '點選題號範圍，分段背誦' }));
  var grid = h('div', { class: 'rgrid' });
  QA_RANGES.forEach(function (r, i) {
    grid.appendChild(h('button', { class: 'rbtn' + (QA_PREF.range === i && !QA_PREF.wrongOnly ? ' on' : ''), text: r[2], onclick: function () { QA_PREF.range = i; QA_PREF.wrongOnly = false; render(); } }));
  });
  ctl.appendChild(grid);
  var wrongN = wrongKeys('qa').length;
  var row = h('div', { class: 'tgrid' });
  function tog(label, on, fn) { row.appendChild(h('button', { class: 'tbtn' + (on ? ' on' : ''), 'aria-pressed': on ? 'true' : 'false', onclick: fn }, label + (on ? '：開' : '：關'))); }
  row.appendChild(h('button', { class: 'tbtn' + (QA_PREF.wrongOnly ? ' on' : ''), 'aria-pressed': QA_PREF.wrongOnly ? 'true' : 'false', text: '只看錯題（' + wrongN + '）', onclick: function () { QA_PREF.wrongOnly = !QA_PREF.wrongOnly; render(); } }));
  tog('💡 口訣', QA_PREF.mnem, function () { QA_PREF.mnem = !QA_PREF.mnem; render(); });
  tog('📖 詳細解析', QA_PREF.whyAll, function () { QA_PREF.whyAll = !QA_PREF.whyAll; render(); });
  ctl.appendChild(row);
  root.appendChild(ctl);

  var rg = QA_RANGES[QA_PREF.range];
  var list = ITEMS.filter(function (x) { return x.s === 'qa'; }).sort(function (a, b) { return a.n - b.n; });
  if (QA_PREF.wrongOnly) list = list.filter(function (x) { return !!S.wrong[x.k]; });
  else list = list.filter(function (x) { return x.n >= rg[0] && x.n <= rg[1]; });
  root.appendChild(h('div', { class: 'muted small', style: 'margin:4px 2px 8px', text: (QA_PREF.wrongOnly ? '只看錯題' : (QA_PREF.range === 0 ? '全部' : '第 ' + rg[2] + ' 題')) + '：共 ' + list.length + ' 題' }));
  if (!list.length) root.appendChild(h('div', { class: 'card muted', text: '目前沒有問答錯題。答「不會」的問答題會出現在這裡。' }));
  list.forEach(function (it) {
    var c = h('div', { class: 'card qall' });
    c.appendChild(h('div', { class: 'qhead' }, h('span', { class: 'tag gold', text: '問答題 第 ' + it.n + ' 題' }), S.wrong[it.k] ? h('span', { class: 'wtag', text: '錯題' }) : h('span')));
    c.appendChild(h('div', { class: 'qq2', text: it.q }));
    c.appendChild(h('div', { class: 'ansbox' }, h('div', { class: 'alab', text: '✔ 正確答案' }), qaList(it)));
    if (QA_PREF.mnem && it.m) c.appendChild(mnemBlock(it));
    var why = h('div', { class: 'whybox' + (QA_PREF.whyAll ? '' : ' hide') }, h('div', { class: 'lab', text: '記憶重點／解析' }), h('div', { class: 'why', text: it.w }));
    var wb = h('button', { class: 'wbtn', text: QA_PREF.whyAll ? '收起解析' : '展開解析', onclick: function () {
      var hidden = why.classList.contains('hide');
      why.classList.toggle('hide', !hidden);
      wb.textContent = hidden ? '收起解析' : '展開解析';
    } });
    c.appendChild(wb);
    c.appendChild(why);
    root.appendChild(c);
  });
  root.appendChild(h('button', { class: 'btn full', style: 'margin-top:8px', text: '↑ 回到頂端', onclick: function () { window.scrollTo({ top: 0, behavior: 'smooth' }); } }));
  return root;
}

function viewNotes() {
  setTitle('速記筆記', '115/3/17 題庫');
  var root = h('div');
  var anchors = {};
  var chips = h('div', { class: 'chips' });
  function chip(label, id) {
    chips.appendChild(h('button', { class: 'chip', text: label, onclick: function () {
      var el = anchors[id]; if (!el) return;
      if (el.tagName === 'DETAILS') el.open = true;
      var y = el.getBoundingClientRect().top + window.scrollY - 70;
      window.scrollTo({ top: y, behavior: 'smooth' });
    } }));
  }
  root.appendChild(h('button', { class: 'btn full', style: 'margin:8px 0', text: '📋 問答總覽：題目＋答案一起看（100 題）›', onclick: function () { go('qall'); } }));
  chip('速記總表', 'cheat'); chip('陷阱對照', 'traps'); chip('問答口訣', 'qamnem');
  N.TOPICS.forEach(function (t, i) { chip(t.h.length > 8 ? t.h.slice(0, 8) + '…' : t.h, 't' + i); });
  root.appendChild(chips);
  root.appendChild(h('div', { class: 'muted', text: '建議順序：先背「速記總表」的口訣，再看「陷阱對照」（題庫常考的錯誤版本），最後按主題複習。' }));

  var h1 = h('h2', { text: '速記總表（先背這張）' }); anchors.cheat = h1; root.appendChild(h1);
  N.CHEAT.forEach(function (r) {
    var c = h('div', { class: 'card cheat' }, h('b', { text: r[0] }), h('div', { text: r[1] }));
    if (r[2]) c.appendChild(h('span', { class: 'mn', text: '口訣：' + r[2] }));
    root.appendChild(c);
  });
  var hq = h('h2', { text: '問答口訣（100 題）' }); anchors.qamnem = hq; root.appendChild(hq);
  root.appendChild(h('div', { class: 'muted small', text: '每題一句口訣：點題目可展開看「拆解」。口訣是幫你回想答案的提示，完整答案以題庫為準。' }));
  ITEMS.filter(function (x) { return x.s === 'qa'; }).forEach(function (it) {
    var d = h('details', { class: 'card qmn' },
      h('summary', null,
        h('span', { class: 'qn', text: '第 ' + it.n + ' 題' }),
        h('span', { class: 'qq', text: it.q }),
        h('span', { class: 'qm', text: '💡 ' + it.m })));
    d.appendChild(h('div', { class: 'md', text: '拆解：' + it.d }));
    d.appendChild(h('div', { class: 'lab', text: '答案' }));
    d.appendChild(qaList(it));
    root.appendChild(d);
  });
  var h2 = h('h2', { text: '陷阱對照（常見錯誤版本）' }); anchors.traps = h2; root.appendChild(h2);
  N.TRAPS.forEach(function (r) {
    root.appendChild(h('div', { class: 'card trap' },
      h('b', { text: r[0] }),
      h('div', { class: 'x', text: '✗ 錯：' + r[1] }),
      h('div', { class: 'o', text: '✓ 對：' + r[2] })));
  });
  root.appendChild(h('h2', { text: '各主題重點' }));
  N.TOPICS.forEach(function (t, i) {
    var d = h('details', { class: 'card' }, h('summary', { text: t.h }));
    t.rows.forEach(function (r) { d.appendChild(h('div', { class: 'kv' }, h('div', { class: 'k', text: r[0] }), h('div', { text: r[1] }))); });
    anchors['t' + i] = d; root.appendChild(d);
  });
  root.appendChild(h('div', { class: 'card' }, h('b', { text: '題庫備註' }),
    h('div', { class: 'small', text: '是非題裡打 X 的句子，題庫沒有另外給正確版本時，筆記只收題庫明確寫出的正確內容。問答題第 57 題答案在 PDF 原文以逗號結尾，疑似被截斷；選擇題第 88 題原本只有 3 個選項。' })));
  return root;
}

function render() {
  renderTabs();
  $app.innerHTML = '';
  var node;
  if (sess && sess.mode !== 'daily') node = renderSession();
  else if (view === 'daily') node = viewDaily();
  else if (view === 'qall') node = viewQAll();
  else if (view === 'notes') node = viewNotes();
  else if (view === 'quiz') node = setupView('quiz');
  else if (view === 'cards') node = setupView('cards');
  else node = viewWrong();
  $app.appendChild(node);
}

document.addEventListener('visibilitychange', function () {
  if (document.visibilityState === 'visible' && view === 'daily' && sess && sess.mode === 'daily' && sess.date !== taipeiToday()) { sess = null; render(); }
});
window.addEventListener('pagehide', save);

renderBanner();
render();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('sw.js').catch(function () {});
  });
}
window.__app = { S: function () { return S; }, go: go, dailyKeys: dailyKeys, today: taipeiToday };
})();
