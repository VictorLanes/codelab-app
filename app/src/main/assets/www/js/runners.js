/* Motores de execução de cada linguagem (todos offline, dentro do app) */
(function () {
  const loaded = {};
  function loadScript(src) {
    if (loaded[src]) return loaded[src];
    loaded[src] = new Promise((ok, fail) => {
      const s = document.createElement('script');
      s.src = src; s.onload = ok; s.onerror = () => { delete loaded[src]; fail(new Error('Falha ao carregar ' + src)); };
      document.head.appendChild(s);
    });
    return loaded[src];
  }
  const nextFrame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));

  // ---------------- Python (Pyodide) ----------------
  let pyodide = null, pyLoading = null;
  async function getPython(ui) {
    if (pyodide) return pyodide;
    if (!pyLoading) {
      pyLoading = (async () => {
        await loadScript('vendor/pyodide/pyodide.js');
        const py = await loadPyodide({ indexURL: new URL('vendor/pyodide/', location.href).href, fullStdLib: false });
        return py;
      })();
      pyLoading.catch(() => { pyLoading = null; });
    }
    ui.loading('Preparando Python 3 (só na primeira vez)…');
    pyodide = await pyLoading;
    return pyodide;
  }

  async function runPython(code, ui) {
    const py = await getPython(ui);
    ui.doneLoading();
    const dec = new TextDecoder();
    py.setStdout({ write: (buf) => { ui.write(dec.decode(buf, { stream: true })); return buf.length; } });
    py.setStderr({ write: (buf) => { ui.write(dec.decode(buf, { stream: true }), 'warn'); return buf.length; } });
    py.setStdin({
      stdin: () => {
        const v = ui.input();
        if (v === null) throw new Error('Entrada cancelada');
        return v + '\n';
      },
      autoEOF: true,
    });
    // Variáveis limpas a cada execução
    const ns = py.globals.get('dict')();
    try {
      await nextFrame();
      py.runPython(code, { globals: ns, filename: 'main.py' });
      py.runPython('import sys; sys.stdout.flush(); sys.stderr.flush()');
    } catch (e) {
      const msg = String(e.message || e);
      const lines = msg.trim().split('\n');
      // Mostra só a parte do erro que diz respeito ao código do usuário
      const start = lines.findIndex(l => l.includes('File "main.py"'));
      const relevant = start >= 0 ? lines.slice(start) : lines.slice(-3);
      let line = null;
      for (const l of relevant) { const m = /File "main\.py", line (\d+)/.exec(l); if (m) line = +m[1]; }
      const last = relevant[relevant.length - 1] || msg;
      ui.error(traduzPython(last), line, relevant.slice(0, -1).join('\n'));
      return false;
    } finally { ns.destroy && ns.destroy(); }
    return true;
  }
  function traduzPython(m) {
    const map = [
      [/^NameError: name '(.+)' is not defined/, "NameError: '$1' não foi definido"],
      [/^SyntaxError: invalid syntax/, 'SyntaxError: sintaxe inválida'],
      [/^IndentationError: (.*)/, 'IndentationError: indentação incorreta ($1)'],
      [/^ZeroDivisionError: (.*)/, 'ZeroDivisionError: divisão por zero'],
      [/^ValueError: invalid literal for int\(\) with base 10: (.*)/, 'ValueError: $1 não é um número inteiro válido'],
      [/^TypeError: (.*)/, 'TypeError: $1'],
      [/^IndexError: list index out of range/, 'IndexError: índice fora da lista'],
      [/^KeyError: (.*)/, 'KeyError: chave $1 não existe'],
      [/^EOFError.*/, 'EOFError: entrada cancelada'],
    ];
    for (const [re, rep] of map) if (re.test(m)) return m.replace(re, rep);
    return m;
  }

  // ---------------- JavaScript ----------------
  let jsConsoleOwner = null;
  function fmtJs(v, depth = 0) {
    if (typeof v === 'string') return depth ? JSON.stringify(v) : v;
    if (v === undefined) return 'undefined';
    if (typeof v === 'function') return 'ƒ ' + (v.name || 'anônima') + '()';
    if (v instanceof Error) return v.name + ': ' + v.message;
    if (typeof v !== 'object' || v === null) return String(v);
    if (depth > 2) return Array.isArray(v) ? '[…]' : '{…}';
    if (Array.isArray(v)) return '[' + v.map(x => fmtJs(x, depth + 1)).join(', ') + ']';
    if (v instanceof Map) return 'Map(' + v.size + ') {' + [...v].map(([k, x]) => fmtJs(k, depth + 1) + ' => ' + fmtJs(x, depth + 1)).join(', ') + '}';
    if (v instanceof Set) return 'Set(' + v.size + ') {' + [...v].map(x => fmtJs(x, depth + 1)).join(', ') + '}';
    try { return '{ ' + Object.keys(v).map(k => k + ': ' + fmtJs(v[k], depth + 1)).join(', ') + ' }'; } catch (e) { return String(v); }
  }
  function tableHtml(rows) {
    if (!rows || typeof rows !== 'object') return null;
    const arr = Array.isArray(rows) ? rows : Object.values(rows);
    const idx = Array.isArray(rows) ? arr.map((_, i) => i) : Object.keys(rows);
    const cols = [];
    arr.forEach(r => { if (r && typeof r === 'object') Object.keys(r).forEach(k => { if (!cols.includes(k)) cols.push(k); }); });
    const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    let h = '<div class="tbl-wrap"><table><tr><th>(índice)</th>' + (cols.length ? cols.map(c => '<th>' + esc(c) + '</th>').join('') : '<th>Valor</th>') + '</tr>';
    arr.forEach((r, i) => {
      h += '<tr><td>' + esc(idx[i]) + '</td>';
      if (cols.length) h += cols.map(c => { const v = r && typeof r === 'object' ? r[c] : ''; return '<td' + (typeof v === 'number' ? ' class="num"' : '') + '>' + esc(v === undefined ? '' : fmtJs(v, 1).replace(/^"|"$/g, '')) + '</td>'; }).join('');
      else h += '<td>' + esc(fmtJs(r, 1)) + '</td>';
      h += '</tr>';
    });
    return h + '</table></div>';
  }
  function makeConsole(ui, owner) {
    const out = (cls) => (...a) => { if (jsConsoleOwner !== owner) return; ui.write(a.map(x => fmtJs(x)).join(' ') + '\n', cls); };
    return {
      log: out(), info: out(), debug: out(), warn: out('warn'), error: out('warn'),
      table: (d) => { if (jsConsoleOwner !== owner) return; const h = tableHtml(d); if (h) ui.html(h); else ui.write(fmtJs(d) + '\n'); },
      clear: () => ui.clear(),
    };
  }
  function jsLine(e) {
    const st = (e && e.stack) || '';
    const m = /main\.js:(\d+)/.exec(st) || /<anonymous>:(\d+)/.exec(st);
    return m && +m[1] - 3 > 0 ? +m[1] - 3 : null;
  }
  async function runJs(code, ui) {
    const owner = {}; jsConsoleOwner = owner;
    const cons = makeConsole(ui, owner);
    const myPrompt = (msg) => { const v = ui.input(msg == null ? '' : String(msg)); return v; };
    const myAlert = (msg) => { ui.write(String(msg) + '\n'); };
    const onErr = (e) => {
      if (jsConsoleOwner !== owner) return;
      ui.error((e && e.name ? e.name + ': ' : '') + (e && e.message ? e.message : String(e)), jsLine(e));
    };
    await nextFrame();
    try {
      const fn = new Function('console', 'prompt', 'alert', '__err', '"use strict";\n' + code + '\n//# sourceURL=main.js');
      const r = fn(cons, myPrompt, myAlert, onErr);
      if (r && typeof r.then === 'function') r.catch(onErr);
    } catch (e) {
      ui.error(e.name + ': ' + e.message, jsLine(e));
      return false;
    }
    window.__jsOnErr = onErr;
    return true;
  }
  window.addEventListener('unhandledrejection', (ev) => { if (window.__jsOnErr) window.__jsOnErr(ev.reason); });

  // ---------------- C++ (JSCPP) ----------------
  async function runCpp(code, ui) {
    if (!window.JSCPP) { ui.loading('Preparando o compilador C++…'); await loadScript('vendor/jscpp.js'); ui.doneLoading(); }
    await nextFrame();
    try {
      // Cabeçalhos ainda não suportados pelo interpretador são ignorados com aviso
      const unsupported = [];
      const src = code.replace(/^\s*#\s*include\s*<(string|vector|algorithm|bits\/stdc\+\+\.h|cstdbool|locale)>\s*$/gm, (m, h) => { unsupported.push(h); return ''; });
      if (unsupported.includes('bits/stdc++.h')) {
        code = src.replace(/^/, '#include <iostream>\n#include <cmath>\n#include <cstdio>\n#include <cstring>\n#include <cstdlib>\n');
      } else code = src;
      const fixedSrc = code.replace(/^\s*using\s+namespace\s+std\s*;\s*$/m, m => m);
      const exit = JSCPP.run(fixedSrc, '', {
        stdio: {
          drain: () => '',
          refill: () => ui.input(),
          write: (s) => ui.write(s),
        },
        maxTimeout: 15000,
        unsigned_overflow: 'warn',
      });
      ui.sys('\nO programa terminou com código ' + exit);
    } catch (e) {
      const msg = String(e.message || e);
      const m = /^(\d+):(\d+)\s+([\s\S]*)/.exec(msg);
      if (m) ui.error(traduzCpp(m[3]), +m[1]);
      else {
        const pm = /line (\d+)/i.exec(msg);
        ui.error(traduzCpp(msg.replace(/^ERROR: /, '')), pm ? +pm[1] : null);
      }
      return false;
    }
    return true;
  }
  function traduzCpp(m) {
    return m
      .replace(/^Parsing Failure:\s*/, 'Erro de sintaxe: ')
      .replace(/variable (\S+) does not exist/, "a variável '$1' não foi declarada")
      .replace(/cannot find library: (.*)/, 'biblioteca não suportada: <$1>')
      .replace(/Time limit exceeded\./, 'Tempo limite excedido (laço infinito?)')
      .replace(/Division by zero/i, 'Divisão por zero')
      .replace(/index out of bound (.*)/, 'índice fora dos limites do vetor ($1)');
  }

  // ---------------- PHP (php-wasm) ----------------
  let php = null, phpLoading = null, phpSink = null;
  async function getPhp(ui) {
    if (php) return php;
    if (!phpLoading) {
      phpLoading = (async () => {
        const { PhpWebBase } = await import('../vendor/php/PhpWebBase.mjs');
        const inst = new PhpWebBase(import('../vendor/php/php8.3-web.mjs'), { version: '8.3' });
        const txt = (d) => Array.isArray(d) ? d.join('') : String(d);
        inst.addEventListener('output', e => phpSink && phpSink(txt(e.detail), null));
        inst.addEventListener('error', e => phpSink && phpSink(txt(e.detail), 'warn'));
        await inst.binary;
        return inst;
      })();
      phpLoading.catch(() => { phpLoading = null; });
    }
    ui.loading('Preparando PHP 8.3 (só na primeira vez)…');
    php = await phpLoading;
    return php;
  }
  async function runPhp(code, ui) {
    const p = await getPhp(ui);
    ui.doneLoading();
    let allText = '';
    phpSink = (t, cls) => { t = t.replace(/ in php-wasm run script/g, ''); allText += t; ui.write(t, cls); };
    try {
      await p.refresh();
      let src = code;
      if (!/<\?(php|=)?/.test(src)) src = '<?php\n' + src;
      const r = await p.run(src);
      const m = /(Fatal error|Parse error):\s*([^\n]*?)\s+on line (\d+)/.exec(allText);
      if (m) {
        const ln = +m[3] - (src === code ? 0 : 1);
        ui.error(m[1].replace('Parse error', 'Erro de sintaxe').replace('Fatal error', 'Erro fatal') + ': ' + m[2].replace(/^syntax error, /, ''), ln);
        return false;
      }
      if (r && r !== 0) ui.sys('\nCódigo de saída: ' + r);
    } catch (e) {
      ui.error('Erro: ' + (e.message || e));
      return false;
    } finally { phpSink = null; }
    return true;
  }

  // ---------------- SQL (SQLite via sql.js) ----------------
  let SQL = null;
  async function runSql(code, ui) {
    if (!SQL) {
      ui.loading('Preparando banco de dados SQLite…');
      await loadScript('vendor/sqljs/sql-wasm.js');
      SQL = await initSqlJs({ locateFile: f => 'vendor/sqljs/' + f });
      ui.doneLoading();
    }
    const db = new SQL.Database();
    const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    let count = 0;
    try {
      for (const stmt of db.iterateStatements(code)) {
        const sqlText = stmt.getSQL().replace(/--[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '').trim();
        const cols = stmt.getColumnNames();
        const rows = [];
        while (stmt.step()) rows.push(stmt.get());
        count++;
        const first = sqlText.split(/\s+/)[0].toUpperCase();
        if (cols.length) {
          let h = '<div class="sys">' + esc(sqlText.length > 70 ? sqlText.slice(0, 70).replace(/\s+/g, ' ') + '…' : sqlText.replace(/\s+/g, ' ')) + '</div>';
          h += '<div class="tbl-wrap"><table><tr>' + cols.map(c => '<th>' + esc(c) + '</th>').join('') + '</tr>';
          rows.forEach(r => { h += '<tr>' + r.map(v => v === null ? '<td class="null">NULL</td>' : '<td' + (typeof v === 'number' ? ' class="num"' : '') + '>' + esc(v) + '</td>').join('') + '</tr>'; });
          h += '</table></div><div class="sys">' + rows.length + ' linha(s)</div><br>';
          ui.html(h);
        } else {
          const n = db.getRowsModified();
          const verbo = { CREATE: 'Criado', INSERT: n + ' linha(s) inserida(s)', UPDATE: n + ' linha(s) atualizada(s)', DELETE: n + ' linha(s) removida(s)', DROP: 'Removido', ALTER: 'Alterado' }[first] || 'Executado';
          ui.write('✓ ' + verbo + '  ', 'ok');
          ui.write(sqlText.replace(/\s+/g, ' ').slice(0, 60) + (sqlText.length > 60 ? '…' : '') + '\n', 'sys');
        }
      }
      if (!count) ui.sys('Nenhum comando SQL encontrado.');
    } catch (e) {
      const msg = String(e.message || e);
      ui.error('Erro SQL: ' + msg.replace(/^no such table: (.*)/, 'a tabela "$1" não existe').replace(/^no such column: (.*)/, 'a coluna "$1" não existe').replace(/near "(.*)": syntax error/, 'erro de sintaxe perto de "$1"'));
      return false;
    } finally { db.close(); }
    return true;
  }

  // ---------------- Portugol ----------------
  async function runPortugol(code, ui) {
    await nextFrame();
    try {
      Portugol.run(code, {
        write: s => ui.write(s),
        read: () => ui.input(),
        clear: () => ui.clear(),
      });
      ui.sys('\n>>> Fim da execução do programa!');
    } catch (e) {
      if (e instanceof Portugol.PortugolError) { ui.error(e.message, e.line); return false; }
      ui.error('Erro interno: ' + e.message); return false;
    }
    return true;
  }

  // ---------------- HTML ----------------
  function runHtml(code, ui) {
    const bridge = `<script>(function(){var P=parent;function f(a){return Array.prototype.map.call(a,function(x){try{return typeof x==='object'?JSON.stringify(x):String(x)}catch(e){return String(x)}}).join(' ')}
['log','info','warn','error'].forEach(function(k){var o=console[k];console[k]=function(){P.postMessage({__cl:1,k:k,t:f(arguments)},'*');o&&o.apply(console,arguments)}});
window.onerror=function(m,s,l){P.postMessage({__cl:1,k:'error',t:m+(l?' (linha '+l+')':'')},'*')};})();<\/script>`;
    let doc = code;
    if (/<head[^>]*>/i.test(doc)) doc = doc.replace(/<head[^>]*>/i, m => m + bridge);
    else doc = bridge + doc;
    ui.showHtml(doc);
    return true;
  }

  window.Runners = {
    python: { label: 'Python 3.12', run: runPython },
    cpp: { label: 'C++ (interpretador)', run: runCpp },
    php: { label: 'PHP 8.3', run: runPhp },
    javascript: { label: 'JavaScript', run: runJs },
    portugol: { label: 'Portugol · VisualG', run: runPortugol },
    html: { label: 'HTML · CSS · JS', run: runHtml },
    sql: { label: 'SQLite', run: runSql },
    preload(lang) {
      // Aquece o motor em segundo plano para a primeira execução ser rápida
      const dummy = { loading() {}, doneLoading() {} };
      if (lang === 'python') getPython(dummy).catch(() => {});
      if (lang === 'php') getPhp(dummy).catch(() => {});
    },
  };
})();
