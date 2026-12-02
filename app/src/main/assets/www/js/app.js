/* CodeLab — interface principal */
(function () {
  const $ = (id) => document.getElementById(id);
  const Bridge = window.AndroidBridge || null;
  const store = {
    get(k, d) { try { const v = localStorage.getItem('codelab.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('codelab.' + k, JSON.stringify(v)); } catch (e) {} },
  };

  const LANGS = [
    { id: 'python', name: 'Python', tag: 'PY', file: 'main.py', indent: 4 },
    { id: 'cpp', name: 'C++', tag: 'C++', file: 'main.cpp', indent: 4 },
    { id: 'php', name: 'PHP', tag: 'PHP', file: 'index.php', indent: 4 },
    { id: 'javascript', name: 'JavaScript', tag: 'JS', file: 'script.js', indent: 2 },
    { id: 'portugol', name: 'Portugol', tag: 'VG', file: 'algoritmo.alg', indent: 3 },
    { id: 'html', name: 'HTML', tag: '</>', file: 'index.html', indent: 2 },
    { id: 'sql', name: 'SQL', tag: 'DB', file: 'banco.sql', indent: 2 },
  ];
  const langById = (id) => LANGS.find(l => l.id === id) || LANGS[0];
  const EXT = { python: '.py', cpp: '.cpp', php: '.php', javascript: '.js', portugol: '.alg', html: '.html', sql: '.sql' };

  const SYMBOLS = {
    python: [':', '(', ')', '[', ']', '{', '}', '=', '"', "'", '#', '+', '-', '*', '/', '<', '>', '_', '.', ',', 'print(', 'input(', 'def ', 'for ', 'if '],
    cpp: ['{', '}', '(', ')', ';', '<<', '>>', '"', "'", '=', '<', '>', '+', '-', '*', '/', '&', '|', '!', '#', '[', ']', 'cout << ', 'cin >> ', 'endl'],
    php: ['$', ';', '(', ')', '{', '}', '[', ']', '->', '=>', '"', "'", '.', '=', '<', '>', '!', 'echo ', '<?php'],
    javascript: ['{', '}', '(', ')', ';', '=', '=>', '"', "'", '`', '[', ']', '.', ',', '+', '-', '<', '>', '!', '&', '|', 'console.log(', 'const ', 'function '],
    portugol: ['<-', '(', ')', '"', ':', ',', '[', ']', '..', '=', '<>', '<', '>', '+', '-', '*', '/', 'escreval(', 'leia(', 'se ', 'entao', 'fimse', 'para ', 'fimpara', 'inteiro', 'real', 'caractere'],
    html: ['<', '>', '/', '=', '"', "'", '{', '}', ';', ':', '<div>', '</', '!', '-', '#', '.'],
    sql: ['*', '(', ')', ',', ';', "'", '=', '<', '>', '.', 'SELECT ', 'FROM ', 'WHERE ', 'INSERT INTO ', 'VALUES ', 'CREATE TABLE ', 'UPDATE ', 'JOIN '],
  };

  // ---------------- Estado ----------------
  let files = store.get('files', {});
  let current = store.get('current', {}); // lang -> fileId
  let lang = store.get('lang', 'python');
  let fontSize = store.get('fontSize', 14);
  let errorLine = null;
  let running = false;

  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function persist() { store.set('files', files); store.set('current', current); }

  function ensureFile(l) {
    let id = current[l];
    if (id && files[id]) return files[id];
    const existing = Object.values(files).filter(f => f.lang === l).sort((a, b) => b.updated - a.updated)[0];
    if (existing) { current[l] = existing.id; persist(); return existing; }
    const ex = (EXAMPLES[l] || [])[0];
    const f = { id: uid(), name: langById(l).file, lang: l, code: ex ? ex.code : '', updated: Date.now() };
    files[f.id] = f; current[l] = f.id; persist();
    return f;
  }
  const curFile = () => ensureFile(lang);

  // ---------------- Tema ----------------
  function applyTheme(t) {
    document.documentElement.dataset.theme = t;
    store.set('theme', t);
    if (Bridge && Bridge.setDarkTheme) Bridge.setDarkTheme(t === 'dark');
  }
  $('btnTheme').onclick = () => applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');

  // ---------------- Linguagens ----------------
  function renderLangs() {
    $('langs').innerHTML = LANGS.map(l => `<button class="chip${l.id === lang ? ' active' : ''}" data-lang="${l.id}"><span class="tag">${l.tag.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</span>${l.name}</button>`).join('');
    $('langs').querySelectorAll('.chip').forEach(b => b.onclick = () => switchLang(b.dataset.lang));
    const a = $('langs').querySelector('.active'); if (a) a.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }
  function switchLang(l) {
    saveNow();
    lang = l; store.set('lang', l);
    errorLine = null;
    renderLangs(); loadFile(); renderSymbols();
    setView('editor');
    Runners.preload(l);
  }

  // ---------------- Editor ----------------
  const ta = $('code'), hl = $('hl'), gutter = $('gutter');
  let renderQueued = false;
  function applyFont() {
    document.documentElement.style.setProperty('--fs', fontSize + 'px');
    document.documentElement.style.setProperty('--lh', Math.round(fontSize * 1.58) + 'px');
    store.set('fontSize', fontSize);
  }
  function render() {
    renderQueued = false;
    const code = ta.value;
    let html = Highlighter.highlight(code, lang);
    if (errorLine) {
      const parts = html.split('\n');
      if (parts[errorLine - 1] !== undefined) parts[errorLine - 1] = '<span class="err-line">' + (parts[errorLine - 1] || ' ') + '</span>';
      html = parts.join('\n');
    }
    hl.innerHTML = html + '\n ';
    const n = code.split('\n').length;
    const curLine = code.slice(0, ta.selectionStart).split('\n').length;
    let g = '';
    for (let i = 1; i <= n; i++) g += '<div class="' + (i === errorLine ? 'err' : i === curLine ? 'cur' : '') + '">' + i + '</div>';
    gutter.innerHTML = g;
    syncScroll();
  }
  function queueRender() { if (!renderQueued) { renderQueued = true; requestAnimationFrame(render); } }
  function syncScroll() {
    hl.scrollTop = ta.scrollTop; hl.scrollLeft = ta.scrollLeft;
    gutter.scrollTop = ta.scrollTop;
  }
  ta.addEventListener('scroll', syncScroll);

  let saveTimer = null;
  function scheduleSave() { clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 600); }
  function saveNow() {
    clearTimeout(saveTimer);
    const f = files[current[lang]];
    if (!f || f.code === ta.value) return;
    f.code = ta.value; f.updated = Date.now(); persist();
    const m = $('savedMark'); m.classList.add('show'); setTimeout(() => m.classList.remove('show'), 1200);
  }

  ta.addEventListener('input', (e) => {
    if (e.inputType === 'insertLineBreak' || (e.inputType === 'insertText' && e.data === null)) autoIndent();
    if (errorLine) errorLine = null;
    queueRender(); scheduleSave();
  });
  document.addEventListener('selectionchange', () => { if (document.activeElement === ta) queueRender(); });

  function insertText(text) {
    ta.focus();
    if (!document.execCommand('insertText', false, text)) {
      ta.setRangeText(text, ta.selectionStart, ta.selectionEnd, 'end');
      ta.dispatchEvent(new Event('input'));
    }
  }
  function autoIndent() {
    const pos = ta.selectionStart;
    const before = ta.value.slice(0, pos - 1);
    const prevLine = before.slice(before.lastIndexOf('\n') + 1);
    let indent = (/^[ \t]*/.exec(prevLine) || [''])[0];
    const unit = ' '.repeat(langById(lang).indent);
    const t = prevLine.trim().toLowerCase();
    const opens = /[:{(\[]$/.test(t) ||
      (lang === 'portugol' && (/\b(entao|faca|senao|inicio|repita|var)$/.test(t) || /^(caso|outrocaso)\b/.test(t))) ||
      (lang === 'html' && /<(?!\/)(?!.*\/>)(?!(br|img|input|meta|link|hr)\b)[a-z][^>]*>$/i.test(prevLine.trim()) && !/<\/[a-z]+>$/i.test(prevLine.trim()));
    if (opens) indent += unit;
    if (indent) document.execCommand('insertText', false, indent);
  }
  ta.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') { e.preventDefault(); insertText(' '.repeat(langById(lang).indent)); }
  });

  function loadFile() {
    const f = curFile();
    ta.value = f.code;
    $('fileName').textContent = f.name;
    ta.scrollTop = 0; ta.scrollLeft = 0;
    ta.setSelectionRange(0, 0);
    render();
  }

  $('fileName').onclick = () => {
    const f = curFile();
    const n = prompt('Nome do arquivo', f.name);
    if (n && n.trim()) { f.name = n.trim(); f.updated = Date.now(); persist(); $('fileName').textContent = f.name; }
  };

  // ---------------- Barra de símbolos ----------------
  const ICON_UNDO = '<svg viewBox="0 0 24 24"><path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>';
  const ICON_REDO = '<svg viewBox="0 0 24 24"><path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/></svg>';
  function renderSymbols() {
    const items = [
      { html: '⇥', act: () => insertText(' '.repeat(langById(lang).indent)), cls: '' },
      { html: ICON_UNDO, act: () => { ta.focus(); document.execCommand('undo'); } },
      { html: ICON_REDO, act: () => { ta.focus(); document.execCommand('redo'); } },
      { html: 'A−', act: () => { fontSize = Math.max(10, fontSize - 1); applyFont(); render(); }, cls: 'wide' },
      { html: 'A+', act: () => { fontSize = Math.min(24, fontSize + 1); applyFont(); render(); }, cls: 'wide' },
      ...SYMBOLS[lang].map(s => ({ html: s.replace(/&/g, '&amp;').replace(/</g, '&lt;'), act: () => insertText(s), cls: s.length > 3 ? 'wide' : '' })),
    ];
    const bar = $('symbols');
    bar.innerHTML = '';
    items.forEach(it => {
      const b = document.createElement('button');
      b.className = 'sym ' + (it.cls || ''); b.innerHTML = it.html;
      // pointerdown + preventDefault mantém o teclado aberto
      b.addEventListener('pointerdown', (e) => e.preventDefault());
      b.addEventListener('click', (e) => { e.preventDefault(); it.act(); });
      bar.appendChild(b);
    });
  }

  // ---------------- Views ----------------
  let view = 'editor';
  function setView(v) {
    view = v;
    document.querySelectorAll('.seg-btn').forEach(b => b.classList.toggle('active', b.dataset.view === v));
    $('viewEditor').classList.toggle('active', v === 'editor');
    $('viewRun').classList.toggle('active', v === 'run');
    $('btnRun').classList.toggle('on-run', v === 'run');
    if (v === 'run') ta.blur();
  }
  document.querySelectorAll('.seg-btn').forEach(b => b.onclick = () => setView(b.dataset.view));

  // ---------------- Console / execução ----------------
  const cons = $('console');
  let lastLine = '';
  let textNode = null;
  const escHtml = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

  const ui = {
    write(text, cls) {
      if (!text) return;
      if (cls) {
        const s = document.createElement('span'); s.className = cls; s.textContent = text; cons.appendChild(s); textNode = null;
      } else {
        if (!textNode) { textNode = document.createTextNode(''); cons.appendChild(textNode); }
        textNode.data += text;
      }
      const i = text.lastIndexOf('\n');
      lastLine = i >= 0 ? text.slice(i + 1) : lastLine + text;
      cons.scrollTop = cons.scrollHeight;
    },
    sys(text) { ui.write(text + (text.endsWith('\n') ? '' : '\n'), 'sys'); },
    html(h) { const d = document.createElement('div'); d.innerHTML = h; cons.appendChild(d); textNode = null; lastLine = ''; cons.scrollTop = cons.scrollHeight; },
    clear() { cons.innerHTML = ''; textNode = null; lastLine = ''; },
    input(msg) {
      const label = (msg && msg.trim()) || lastLine.trim() || 'Digite um valor';
      if (msg) ui.write(msg + ' ');
      const v = window.prompt(label, '');
      if (v === null) { ui.write('\n'); return null; }
      ui.write(v, 'in'); ui.write('\n');
      return v;
    },
    loading(msg) {
      ui.doneLoading();
      const d = document.createElement('div'); d.className = 'loading'; d.id = 'loadingRow';
      d.innerHTML = '<span class="spinner"></span>' + escHtml(msg);
      cons.appendChild(d); textNode = null;
    },
    doneLoading() { const d = $('loadingRow'); if (d) d.remove(); },
    error(msg, line, detail) {
      ui.doneLoading();
      if (lastLine) ui.write('\n');
      const d = document.createElement('div'); d.className = 'err';
      d.innerHTML = '✕ ' + (line ? 'Erro na linha ' + line : 'Erro') + '<small>' + escHtml(msg) + '</small>';
      if (detail && detail.trim()) {
        const s = document.createElement('small'); s.textContent = detail; s.style.whiteSpace = 'pre-wrap'; s.style.opacity = '.7'; d.appendChild(s);
      }
      if (line) {
        const b = document.createElement('button'); b.className = 'text-btn'; b.textContent = 'Ir para a linha ' + line;
        b.style.marginTop = '8px'; b.onclick = () => goToLine(line); d.appendChild(b);
      }
      cons.appendChild(d); textNode = null; lastLine = '';
      cons.scrollTop = cons.scrollHeight;
      ui.markError(line);
    },
    markError(line) { if (line) { errorLine = line; render(); } },
    showHtml(doc) {
      $('viewRun').classList.add('html-mode');
      // Recria o iframe a cada execução para começar sempre do zero
      const old = $('htmlFrame'); const fr = document.createElement('iframe');
      fr.id = 'htmlFrame'; fr.className = 'html-frame'; fr.title = 'Resultado HTML';
      fr.setAttribute('sandbox', 'allow-scripts allow-modals allow-forms');
      old.replaceWith(fr);
      requestAnimationFrame(() => { fr.srcdoc = doc; });
      ui.sys('Console da página:');
    },
  };

  function goToLine(n) {
    setView('editor');
    const lines = ta.value.split('\n');
    let pos = 0; for (let i = 0; i < n - 1 && i < lines.length; i++) pos += lines[i].length + 1;
    ta.focus(); ta.setSelectionRange(pos, pos + (lines[n - 1] || '').length);
    const lh = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--lh'));
    ta.scrollTop = Math.max(0, (n - 4) * lh);
    render();
  }

  window.addEventListener('message', (ev) => {
    const d = ev.data;
    if (d && d.__cl && lang === 'html') ui.write(d.t + '\n', d.k === 'error' ? 'warn' : null);
  });

  async function run() {
    if (running) return;
    saveNow();
    running = true; errorLine = null; render();
    const btn = $('btnRun'); btn.classList.add('running');
    setView('run');
    ui.clear();
    $('viewRun').classList.remove('html-mode');
    const R = Runners[lang];
    $('runTitle').textContent = langById(lang).name;
    $('runStatus').textContent = '· executando…';
    const t0 = performance.now();
    let ok = false;
    try { ok = await R.run(ta.value, ui); }
    catch (e) { ui.error(String(e.message || e)); ok = false; }
    ui.doneLoading();
    const ms = Math.round(performance.now() - t0);
    $('runStatus').textContent = ok ? '· concluído em ' + (ms < 1000 ? ms + ' ms' : (ms / 1000).toFixed(1) + ' s') : '· terminou com erro';
    if (!cons.childNodes.length && lang !== 'html') cons.innerHTML = '<div class="empty">O programa não gerou nenhuma saída.</div>';
    running = false; btn.classList.remove('running');
  }
  $('btnRun').onclick = run;
  $('btnClear').onclick = () => { ui.clear(); };

  // ---------------- Arquivos ----------------
  function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 1800); }
  function openSheet() { saveNow(); renderSheet(); $('sheet').classList.add('show'); $('sheetBackdrop').classList.add('show'); ta.blur(); }
  function closeSheet() { $('sheet').classList.remove('show'); $('sheetBackdrop').classList.remove('show'); }
  $('btnFiles').onclick = openSheet;
  $('btnCloseSheet').onclick = closeSheet;
  $('sheetBackdrop').onclick = closeSheet;

  function fmtDate(t) { const d = new Date(t); return d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); }
  function renderSheet() {
    $('sheetTitle').textContent = 'Arquivos · ' + langById(lang).name;
    const mine = Object.values(files).filter(f => f.lang === lang).sort((a, b) => b.updated - a.updated);
    const fl = $('fileList'); fl.innerHTML = '';
    if (!mine.length) fl.innerHTML = '<li class="none">Nenhum arquivo ainda.</li>';
    mine.forEach(f => {
      const li = document.createElement('li'); if (f.id === current[lang]) li.className = 'current';
      li.innerHTML = '<span class="nm"></span><span class="meta"></span><button class="del" aria-label="Excluir">Excluir</button>';
      li.querySelector('.nm').textContent = f.name; li.querySelector('.meta').textContent = fmtDate(f.updated);
      li.onclick = (e) => { if (e.target.classList.contains('del')) return; current[lang] = f.id; persist(); loadFile(); closeSheet(); setView('editor'); };
      li.querySelector('.del').onclick = () => {
        if (!confirm('Excluir "' + f.name + '"?')) return;
        delete files[f.id]; if (current[lang] === f.id) delete current[lang]; persist(); loadFile(); renderSheet();
      };
      fl.appendChild(li);
    });
    const el = $('exampleList'); el.innerHTML = '';
    (EXAMPLES[lang] || []).forEach(ex => {
      const li = document.createElement('li');
      li.innerHTML = '<span class="nm"></span><span class="meta">abrir</span>';
      li.querySelector('.nm').textContent = ex.name;
      li.onclick = () => newFile(ex.name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') + EXT[lang], ex.code);
      el.appendChild(li);
    });
  }
  function newFile(name, code) {
    let base = name, i = 2;
    const names = new Set(Object.values(files).filter(f => f.lang === lang).map(f => f.name));
    while (names.has(name)) { name = base.replace(/(\.\w+)$/, '_' + i + '$1'); i++; }
    const f = { id: uid(), name, lang, code: code || '', updated: Date.now() };
    files[f.id] = f; current[lang] = f.id; persist();
    loadFile(); closeSheet(); setView('editor');
    toast('Arquivo "' + name + '" criado');
  }
  $('btnNew').onclick = () => {
    const n = prompt('Nome do novo arquivo', 'novo' + EXT[lang]);
    if (n && n.trim()) newFile(n.trim(), '');
  };
  $('btnSaveAs').onclick = () => {
    const f = curFile();
    const n = prompt('Salvar uma cópia como', f.name.replace(/(\.\w+)?$/, '_copia$1'));
    if (n && n.trim()) newFile(n.trim(), ta.value);
  };
  $('btnShare').onclick = () => {
    const f = curFile();
    if (Bridge && Bridge.share) Bridge.share(f.name, ta.value);
    else if (navigator.share) navigator.share({ title: f.name, text: ta.value }).catch(() => {});
    else { navigator.clipboard && navigator.clipboard.writeText(ta.value); toast('Código copiado'); }
  };

  // ---------------- Botão voltar do Android ----------------
  window.onAndroidBack = function () {
    if ($('sheet').classList.contains('show')) { closeSheet(); return 'handled'; }
    if (view === 'run') { setView('editor'); return 'handled'; }
    saveNow();
    return 'exit';
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });
  window.addEventListener('pagehide', saveNow);

  // ---------------- Início ----------------
  applyTheme(store.get('theme', 'dark'));
  applyFont();
  renderLangs(); renderSymbols(); loadFile();
  Runners.preload(lang);
})();
