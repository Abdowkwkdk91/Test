/* فكرني - ملف مشترك بين كل الصفحات */
(function () {
  const Z = (window.Z = {});
  const root = document.documentElement;
  const NAME = 'ZakerniAppDB_v9';
  Z.stores = { subjects: 'subjects', lessons: 'lessons', notes: 'notes', tutors: 'tutors', sessions: 'sessions', payments: 'payments' };

  /* ---------- أدوات صغيرة ---------- */
  Z.$ = (id) => document.getElementById(id);
  Z.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  Z.h = (tag, props = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (k === 'html') e.innerHTML = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : v);
    }
    kids.flat().forEach((c) => { if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c)); });
    return e;
  };
  Z.i = (name) => Z.h('i', { class: 'fa-solid fa-' + name });
  Z.dayKey = (d = new Date()) => d.toLocaleDateString('sv-SE');
  Z.parseDay = (s) => new Date(s + 'T00:00:00');
  Z.startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  Z.fmtDate = (d) => new Date(d).toLocaleDateString('ar-DZ', { day: '2-digit', month: 'short', year: 'numeric' });
  Z.ago = (iso) => {
    if (!iso) return 'لم تُراجَع بعد';
    const n = Math.floor((Date.now() - new Date(iso).getTime()) / 864e5);
    return n <= 0 ? 'روجعت اليوم' : n === 1 ? 'روجعت أمس' : 'روجعت قبل ' + n + ' يوم';
  };

  /* ---------- قاعدة البيانات (نفس الاسم القديم، فلا تضيع بياناتك) ---------- */
  let db = null, dbPromise = null;
  function ensureStores(d) {
    Object.values(Z.stores).forEach((n) => {
      if (!d.objectStoreNames.contains(n)) {
        const s = d.createObjectStore(n, { keyPath: 'id', autoIncrement: true });
        if (n === 'lessons') s.createIndex('subjectId', 'subjectId', { unique: false });
        if (n === 'sessions' || n === 'payments') s.createIndex('tutorId', 'tutorId', { unique: false });
      }
    });
  }
  Z.db = {
    init() {
      if (dbPromise) return dbPromise;
      dbPromise = new Promise((res, rej) => {
        const open = (ver) => {
          const r = ver ? indexedDB.open(NAME, ver) : indexedDB.open(NAME);
          r.onupgradeneeded = () => ensureStores(r.result);
          r.onerror = () => rej(r.error);
          r.onsuccess = () => {
            const d = r.result;
            // إصلاح: إذا فُتحت قاعدة قديمة ينقصها مخزن الملاحظات نُنشئه
            if (Object.values(Z.stores).some((n) => !d.objectStoreNames.contains(n))) {
              const v = d.version + 1; d.close(); open(v);
            } else { db = d; d.onversionchange = () => d.close(); res(d); }
          };
        };
        open();
      });
      return dbPromise;
    },
    _run(store, mode, fn) {
      return new Promise((res, rej) => {
        const tx = db.transaction(store, mode);
        let out;
        const r = fn(tx.objectStore(store));
        if (r) r.onsuccess = () => { out = r.result; };
        tx.oncomplete = () => res(out);
        tx.onerror = tx.onabort = () => rej(tx.error);
      });
    },
    getAll(s) { return this._run(s, 'readonly', (o) => o.getAll()); },
    get(s, id) { return this._run(s, 'readonly', (o) => o.get(id)); },
    add(s, d) { return this._run(s, 'readwrite', (o) => o.add(d)); },
    put(s, d) { return this._run(s, 'readwrite', (o) => o.put(d)); },
    delete(s, id) { return this._run(s, 'readwrite', (o) => o.delete(id)); },
    clear(s) { return this._run(s, 'readwrite', (o) => o.clear()); }
  };

  /* ---------- المظهر ---------- */
  Z.theme = {
    get() { return root.dataset.theme || 'light'; },
    set(t) {
      root.dataset.theme = t;
      try { localStorage.setItem('zk_theme', t); } catch (e) {}
      document.querySelectorAll('[data-theme-toggle]').forEach((b) => {
        b.innerHTML = '';
        b.append(Z.i(t === 'dark' ? 'sun' : 'moon'));
        b.setAttribute('aria-label', t === 'dark' ? 'الوضع الفاتح' : 'الوضع الداكن');
      });
      const sw = Z.$('themeSwitch');
      if (sw) sw.checked = t === 'dark';
    }
  };

  /* ---------- إشعارات وتأكيد ونوافذ ---------- */
  Z.toast = (msg, type) => {
    let box = Z.$('toasts');
    if (!box) { box = Z.h('div', { id: 'toasts', 'aria-live': 'polite' }); document.body.append(box); }
    const t = Z.h('div', { class: 'toast ' + (type || ''), text: msg });
    box.append(t);
    setTimeout(() => t.classList.add('out'), 2400);
    setTimeout(() => t.remove(), 2800);
  };
  Z.open = (id) => Z.$(id) && Z.$(id).classList.add('show');
  Z.close = (id) => Z.$(id) && Z.$(id).classList.remove('show');
  Z.confirm = (msg, okText = 'حذف') => new Promise((res) => {
    const done = (v) => { w.classList.remove('show'); setTimeout(() => w.remove(), 250); res(v); };
    const w = Z.h('div', { class: 'sheet-wrap', onclick: (e) => { if (e.target === w) done(false); } },
      Z.h('div', { class: 'sheet', role: 'alertdialog' },
        Z.h('p', { class: 'confirm-msg', text: msg }),
        Z.h('div', { class: 'row-btns' },
          Z.h('button', { class: 'btn danger', text: okText, onclick: () => done(true) }),
          Z.h('button', { class: 'btn ghost', text: 'إلغاء', onclick: () => done(false) }))));
    document.body.append(w);
    requestAnimationFrame(() => w.classList.add('show'));
  });

  /* ---------- ضغط الصور (توفير مساحة كبير) ---------- */
  Z.compress = (file, max = 1280, q = 0.78) => new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      res(c.toDataURL('image/jpeg', q));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('تعذّر قراءة الصورة')); };
    img.src = url;
  });

  /* ---------- سجل المذاكرة (دقائق يوميًا + سلسلة الأيام) ---------- */
  Z.study = {
    all() { try { return JSON.parse(localStorage.getItem('zk_study') || '{}'); } catch (e) { return {}; } },
    add(min) {
      const a = this.all(), k = Z.dayKey();
      a[k] = (a[k] || 0) + min;
      try { localStorage.setItem('zk_study', JSON.stringify(a)); } catch (e) {}
    },
    today() { return this.all()[Z.dayKey()] || 0; },
    week() {
      const a = this.all(); let t = 0;
      for (let i = 0; i < 7; i++) { const d = new Date(); d.setDate(d.getDate() - i); t += a[Z.dayKey(d)] || 0; }
      return t;
    },
    streak() {
      const a = this.all(); let n = 0; const d = new Date();
      if (!a[Z.dayKey(d)]) d.setDate(d.getDate() - 1);
      while (a[Z.dayKey(d)] > 0) { n++; d.setDate(d.getDate() - 1); }
      return n;
    }
  };

  /* ---------- شريط التنقل ---------- */
  Z.nav = (active) => {
    const items = [
      ['lessons', 'house', 'الرئيسية'], ['add', 'circle-plus', 'إضافة'], ['review', 'book-open', 'مراجعة'],
      ['timer', 'stopwatch', 'المؤقت'], ['more', 'ellipsis', 'المزيد']
    ];
    const nav = Z.h('nav', { class: 'bottom-nav', 'aria-label': 'التنقل' },
      Z.h('div', { class: 'in' }, items.map(([p, ic, label]) =>
        Z.h('a', { class: 'nav-item' + (p === active ? ' on' : ''), href: p + '.html', 'aria-current': p === active ? 'page' : null }, Z.i(ic), Z.h('span', { text: label })))));
    document.body.append(nav);
  };

  document.addEventListener('click', (e) => {
    const wrap = e.target.closest && e.target.classList.contains('sheet-wrap') ? e.target : null;
    if (wrap && wrap.id) wrap.classList.remove('show');
    const c = e.target.closest && e.target.closest('[data-close]');
    if (c) { const w = c.closest('.sheet-wrap'); if (w) w.classList.remove('show'); }
    if (e.target.closest && e.target.closest('[data-theme-toggle]')) Z.theme.set(Z.theme.get() === 'dark' ? 'light' : 'dark');
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') document.querySelectorAll('.sheet-wrap.show[id]').forEach((w) => w.classList.remove('show'));
  });
  document.addEventListener('DOMContentLoaded', () => Z.theme.set(Z.theme.get()));

  /* ---------- الذكاء الاصطناعي: المفتاح يضعه المطوّر في config.js والتلميذ لا يرى شيئًا ---------- */
  Z.ai = (function () {
    const NO_KEY = 'خدمة الذكاء الاصطناعي غير مفعّلة بعد. (للمطوّر: ضع المفتاح في ملف config.js)';
    const conf = () => window.ZK_CONFIG || {};
    const MKEY = (p) => 'zk_ai_model_' + p;
    function cfg() {
      const d = conf(), k = d.API_KEY || '';
      let provider = d.PROVIDER || 'gemini';
      if (/^sk-or-/.test(k)) provider = 'openrouter';            // نتعرّف على المزوّد من شكل المفتاح
      else if (/^(AIza|AQ\.)/.test(k)) provider = 'gemini';
      else if (/^gsk_/.test(k)) provider = 'groq';
      let cached = ''; try { cached = localStorage.getItem(MKEY(provider)) || ''; } catch (e) {}
      return { provider, key: d.API_KEY || '', base: (d.BASE_URL || '').replace(/\/$/, ''), model: d.MODEL || cached };
    }
    const remember = (p, m) => { try { localStorage.setItem(MKEY(p), m); } catch (e) {} };
    const ready = (c) => !!(c.key || c.base);

    function explain(status, msg) {
      if (console && console.warn) console.warn('AI error', status, msg);
      if (status === 401 || status === 403) return 'تعذّر تشغيل الخدمة حاليًا. (للمطوّر: مفتاح API غير صالح أو غير مفعّل)';
      if (status === 402) return 'تعذّر تشغيل الخدمة حاليًا. (للمطوّر: لا يوجد رصيد في المفتاح)';
      if (status === 404) return 'تعذّر العثور على النموذج، أعد المحاولة.';
      if (status === 429) return 'الخدمة مزدحمة الآن. انتظر دقيقة ثم أعد المحاولة.';
      if (status >= 500) return 'الخدمة مشغولة حاليًا، أعد المحاولة بعد قليل.';
      return 'تعذّر تنفيذ الطلب. أعد المحاولة.';
    }
    async function call(url, init) {
      const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 45000);
      let r;
      try { r = await fetch(url, { ...init, signal: ctl.signal }); }
      catch (e) { throw new Error(e.name === 'AbortError' ? 'انتهت مهلة الاتصال، حاول مرة أخرى.' : 'تعذّر الاتصال بالإنترنت.'); }
      finally { clearTimeout(t); }
      let data = null; try { data = await r.json(); } catch (e) {}
      if (!r.ok) {
        const m = data && (data.error ? (data.error.message || data.error) : data.message);
        const det = data && data.error && ((data.error.details && data.error.details[0] && data.error.details[0].reason) || data.error.status);
        const dbg = conf().DEBUG ? ' [HTTP ' + r.status + (det ? ' · ' + det : '') + (m ? ' · ' + String(m).slice(0, 140) : '') + ']' : '';
        const base = det === 'ACCESS_TOKEN_TYPE_UNSUPPORTED'
          ? 'مفتاح Google (AQ.) مرفوض من حسابك، وهذه مشكلة معروفة عند بعض الحسابات. (للمطوّر: استعمل مفتاح OpenRouter في config.js)'
          : explain(r.status, m);
        const err = new Error(base + dbg); err.status = r.status; throw err;
      }
      return data;
    }
    const gBase = (c) => c.base || 'https://generativelanguage.googleapis.com';
    const gHead = (c, extra) => ({ ...(c.key ? { 'x-goog-api-key': c.key } : {}), ...(extra || {}) });
    async function gcall(c, path, init = {}) {
      const url = gBase(c) + path;
      try { return await call(url, { ...init, headers: gHead(c, init.headers) }); }
      catch (e) {
        if (c.key && !c.base && (e.status === 401 || e.status === 403)) {
          try { return await call(url + (url.includes('?') ? '&' : '?') + 'key=' + encodeURIComponent(c.key), { ...init, headers: init.headers || {} }); }
          catch (e2) { /* نُظهر الخطأ الأول */ }
        }
        throw e;
      }
    }

    /* نجلب أسماء النماذج المتاحة بدل تثبيتها، لأنها تتغير كثيرًا */
    async function models() {
      const c = cfg();
      if (!ready(c)) throw new Error(NO_KEY);
      if (c.provider === 'gemini') {
        const d = await gcall(c, '/v1beta/models?pageSize=200');
        const list = (d.models || [])
          .filter((m) => (m.supportedGenerationMethods || []).includes('generateContent'))
          .map((m) => m.name.replace('models/', ''))
          .filter((n) => /^gemini-/.test(n) && /flash/.test(n) && !/image|tts|live|audio|embed|vision|robot|computer|native|thinking|exp/.test(n));
        const ver = (n) => parseFloat((n.match(/gemini-(\d+(?:\.\d+)?)/) || [0, 0])[1]);
        list.sort((a, b) => (/preview/.test(a) - /preview/.test(b)) || (/lite/.test(b) - /lite/.test(a)) || (ver(b) - ver(a)));
        return list;
      }
      if (c.provider === 'groq') {
        const d = await call((c.base || 'https://api.groq.com/openai') + '/v1/models', { headers: { Authorization: 'Bearer ' + c.key } });
        const pref = [/llama-3\.3-70b/, /gpt-oss/, /llama/, /qwen/, /kimi/];
        const rank = (id) => { const k = pref.findIndex((re) => re.test(id)); return k < 0 ? 99 : k; };
        return (d.data || []).filter((m) => m.active !== false && !/whisper|guard|tts|playai|orpheus|embed|compound|safeguard/.test(m.id))
          .map((m) => m.id).sort((x, y) => rank(x) - rank(y));
      }
      const d = await call((c.base || 'https://openrouter.ai/api') + '/v1/models', {});
      const pref = [/gemini/, /llama/, /qwen/, /gpt-oss/, /deepseek/, /mistral/];
      const rank = (id) => { const k = pref.findIndex((re) => re.test(id)); return k < 0 ? 99 : k; };
      return (d.data || [])
        .filter((m) => (String(m.pricing && m.pricing.prompt) === '0' && String(m.pricing && m.pricing.completion) === '0') || /:free$/.test(m.id))
        .filter((m) => !/vision|image|audio|embed|guard|safety/.test(m.id))
        .sort((x, y) => rank(x.id) - rank(y.id) || (y.context_length || 0) - (x.context_length || 0)).map((m) => m.id);
    }

    async function send(c, model, messages, opt) {
      const max = opt.maxTokens || 2048;
      if (c.provider === 'gemini') {
        const body = {
          contents: messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
          generationConfig: { maxOutputTokens: max, ...(opt.json && { responseMimeType: 'application/json' }) }
        };
        if (opt.system) body.systemInstruction = { parts: [{ text: opt.system }] };
        const d = await gcall(c, '/v1beta/models/' + model + ':generateContent', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
        });
        const parts = (d.candidates && d.candidates[0] && d.candidates[0].content && d.candidates[0].content.parts) || [];
        const text = parts.map((p) => p.text || '').join('').trim();
        if (!text) throw new Error(d.promptFeedback && d.promptFeedback.blockReason ? 'حُجب الرد لأسباب أمان. أعد صياغة سؤالك.' : 'لم يصل رد. حاول مرة أخرى.');
        return text;
      }
      const msgs = (opt.system ? [{ role: 'system', content: opt.system }] : []).concat(messages);
      const root = c.base || (c.provider === 'groq' ? 'https://api.groq.com/openai' : 'https://openrouter.ai/api');
      const d = await call(root + '/v1/chat/completions', {
        method: 'POST', headers: { ...(c.key ? { Authorization: 'Bearer ' + c.key } : {}), 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, messages: msgs, max_tokens: max })
      });
      const text = d.choices && d.choices[0] && d.choices[0].message && d.choices[0].message.content;
      if (!text || !String(text).trim()) throw new Error('لم يصل رد. حاول مرة أخرى.');
      return String(text).trim();
    }

    async function ask(messages, opt = {}) {
      const c = cfg();
      if (!ready(c)) throw new Error(NO_KEY);
      let model = c.model;
      if (!model) {
        model = (await models())[0];
        if (!model) throw new Error('لا توجد نماذج متاحة لهذا المفتاح.');
        remember(c.provider, model);
      }
      try { return await send(c, model, messages, opt); }
      catch (e) {
        if (e.status === 404 && !opt._retry) {   // اسم نموذج قديم: نختار نموذجًا حاليًا ونعيد مرة واحدة
          const fresh = (await models())[0];
          if (fresh && fresh !== model) { remember(c.provider, fresh); return ask(messages, { ...opt, _retry: true }); }
        }
        throw e;
      }
    }

    function parseJSON(text) {
      try { return JSON.parse(text); } catch (e) {}
      const a = text.indexOf('{'), b = text.lastIndexOf('}');
      if (a >= 0 && b > a) { try { return JSON.parse(text.slice(a, b + 1)); } catch (e) {} }
      throw new Error('وصل الرد بصيغة غير مفهومة. أعد المحاولة.');
    }

    return { cfg, models, ask, parseJSON, NO_KEY, enabled: () => conf().ENABLE_AI !== false };
  })();
})();
