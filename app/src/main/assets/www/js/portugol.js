/* Interpretador de Portugol no estilo VisualG — CodeLab
 * Suporta: algoritmo, var, inicio/fimalgoritmo, tipos inteiro/real/caractere/logico,
 * vetor[1..n] e matriz[1..n,1..m], escreva/escreval/leia, se/senao/fimse,
 * enquanto, para (com passo), repita/ate, escolha/caso/outrocaso,
 * funcao/procedimento (com parâmetros por valor e "var" por referência),
 * operadores + - * / div mod \ % ^ e ou nao xou, funções nativas e limpatela.
 */
(function (global) {
  'use strict';

  class PortugolError extends Error {
    constructor(msg, line) { super(msg); this.line = line; }
  }

  const KEYWORDS = new Set(('algoritmo var inicio fimalgoritmo inteiro real caractere caracter literal logico ' +
    'vetor de se entao senao fimse enquanto faca fimenquanto para ate passo fimpara repita escolha caso ' +
    'outrocaso fimescolha funcao fimfuncao procedimento fimprocedimento retorne e ou nao xou div mod ' +
    'verdadeiro falso escreva escreval leia limpatela interrompa const tipo pausa debug eco cronometro ' +
    'arquivo aleatorio timer').split(' '));

  function norm(s) {
    return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  }

  // ---------------- Lexer ----------------
  function tokenize(src) {
    const toks = [];
    let i = 0, line = 1;
    const n = src.length;
    while (i < n) {
      const c = src[i];
      if (c === '\n') { toks.push({ t: 'nl', line }); line++; i++; continue; }
      if (c === ' ' || c === '\t' || c === '\r') { i++; continue; }
      if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
      if (c === '{') { // comentário de bloco
        while (i < n && src[i] !== '}') { if (src[i] === '\n') line++; i++; }
        i++; continue;
      }
      if (c === '"' || c === "'" || c === '“' || c === '”') {
        const close = c === '“' ? '”' : c;
        let j = i + 1, s = '';
        while (j < n && src[j] !== close && !(close === '”' && src[j] === '"') && src[j] !== '\n') { s += src[j]; j++; }
        if (j >= n || src[j] === '\n') throw new PortugolError('Texto sem aspas de fechamento', line);
        toks.push({ t: 'str', v: s, line }); i = j + 1; continue;
      }
      if (/[0-9]/.test(c)) {
        let j = i; while (j < n && /[0-9]/.test(src[j])) j++;
        let isReal = false;
        if (src[j] === '.' && /[0-9]/.test(src[j + 1] || '')) { isReal = true; j++; while (j < n && /[0-9]/.test(src[j])) j++; }
        const txt = src.slice(i, j);
        toks.push({ t: 'num', v: isReal ? parseFloat(txt) : parseInt(txt, 10), real: isReal, line }); i = j; continue;
      }
      if (/[A-Za-z_À-ÿ]/.test(c)) {
        let j = i; while (j < n && /[A-Za-z0-9_À-ÿ]/.test(src[j])) j++;
        const raw = src.slice(i, j); const w = norm(raw);
        if (KEYWORDS.has(w)) toks.push({ t: 'kw', v: w, line }); else toks.push({ t: 'id', v: w, raw, line });
        i = j; continue;
      }
      const two = src.substr(i, 2);
      if (['<-', ':=', '<=', '>=', '<>', '..', '=='].includes(two)) { toks.push({ t: 'op', v: two === '==' ? '=' : two, line }); i += 2; continue; }
      if (c === '←') { toks.push({ t: 'op', v: '<-', line }); i++; continue; }
      if ('+-*/\\%^()[],:;=<>'.includes(c)) { toks.push({ t: 'op', v: c, line }); i++; continue; }
      throw new PortugolError('Caractere inesperado "' + c + '"', line);
    }
    toks.push({ t: 'nl', line }); toks.push({ t: 'eof', line });
    return toks;
  }

  // ---------------- Parser ----------------
  function Parser(toks) { this.toks = toks; this.p = 0; }
  const P = Parser.prototype;
  P.peek = function (o) { return this.toks[this.p + (o || 0)]; };
  P.next = function () { return this.toks[this.p++]; };
  P.isKw = function (v, o) { const t = this.peek(o); return t.t === 'kw' && t.v === v; };
  P.isOp = function (v, o) { const t = this.peek(o); return t.t === 'op' && t.v === v; };
  P.skipNl = function () { while (this.peek().t === 'nl' || this.isOp(';')) this.p++; };
  P.err = function (msg, tok) { throw new PortugolError(msg, (tok || this.peek()).line); };
  P.desc = function (t) {
    if (t.t === 'nl') return 'fim de linha'; if (t.t === 'eof') return 'fim do arquivo';
    if (t.t === 'str') return '"' + t.v + '"'; return '"' + (t.raw || t.v) + '"';
  };
  P.expectKw = function (v) {
    if (!this.isKw(v)) this.err('Esperado "' + v + '" mas encontrado ' + this.desc(this.peek()));
    return this.next();
  };
  P.expectOp = function (v) {
    if (!this.isOp(v)) this.err('Esperado "' + v + '" mas encontrado ' + this.desc(this.peek()));
    return this.next();
  };
  P.expectId = function () {
    const t = this.peek();
    if (t.t !== 'id') this.err('Esperado um nome (identificador) mas encontrado ' + this.desc(t));
    return this.next();
  };

  P.program = function () {
    this.skipNl();
    const prog = { name: '', vars: [], funcs: {}, body: [] };
    if (this.isKw('algoritmo')) {
      this.next();
      if (this.peek().t === 'str' || this.peek().t === 'id') prog.name = this.next().v;
    }
    this.skipNl();
    this.declSection(prog.vars, prog.funcs, true);
    this.expectKw('inicio');
    prog.body = this.block(['fimalgoritmo']);
    this.expectKw('fimalgoritmo');
    return prog;
  };

  P.declSection = function (vars, funcs, allowFuncs) {
    for (;;) {
      this.skipNl();
      if (this.isKw('var')) { this.next(); continue; }
      if (this.isKw('const')) { this.next(); continue; }
      if (allowFuncs && (this.isKw('funcao') || this.isKw('procedimento'))) { const f = this.funcDecl(); funcs[f.name] = f; continue; }
      if (this.peek().t === 'id') { vars.push(...this.varDecl()); continue; }
      break;
    }
  };

  P.typeSpec = function () {
    if (this.isKw('vetor')) {
      this.next(); this.expectOp('[');
      const dims = [];
      for (;;) {
        const lo = this.expr(); this.expectOp('..'); const hi = this.expr();
        dims.push({ lo, hi });
        if (this.isOp(',')) { this.next(); continue; }
        break;
      }
      this.expectOp(']'); this.expectKw('de');
      const base = this.baseType();
      return { kind: 'vetor', dims, base };
    }
    return { kind: 'simples', base: this.baseType() };
  };
  P.baseType = function () {
    const t = this.next();
    const map = { inteiro: 'inteiro', real: 'real', caractere: 'caractere', caracter: 'caractere', literal: 'caractere', logico: 'logico' };
    if (t.t === 'kw' && map[t.v]) return map[t.v];
    if (t.t === 'id' && (t.v === 'numerico' || t.v === 'numero')) return 'real';
    this.err('Tipo desconhecido ' + this.desc(t), t);
  };

  P.varDecl = function () {
    const names = [];
    const line = this.peek().line;
    names.push(this.expectId().v);
    while (this.isOp(',')) { this.next(); names.push(this.expectId().v); }
    if (this.isOp('=')) { // constante simples: nome = valor
      this.next(); const e = this.expr();
      return [{ name: names[0], type: null, init: e, line }];
    }
    this.expectOp(':');
    const type = this.typeSpec();
    return names.map(n => ({ name: n, type, line }));
  };

  P.funcDecl = function () {
    const isFunc = this.next().v === 'funcao';
    const name = this.expectId().v;
    const params = [];
    if (this.isOp('(')) {
      this.next();
      while (!this.isOp(')')) {
        let byRef = false;
        if (this.isKw('var')) { this.next(); byRef = true; }
        const names = [this.expectId().v];
        while (this.isOp(',')) { this.next(); names.push(this.expectId().v); }
        this.expectOp(':');
        const type = this.typeSpec();
        names.forEach(n => params.push({ name: n, type, byRef }));
        if (this.isOp(';') || this.isOp(',')) this.next();
      }
      this.expectOp(')');
    }
    let ret = null;
    if (isFunc) { this.expectOp(':'); ret = this.baseType(); }
    const vars = [];
    this.declSection(vars, null, false);
    this.expectKw('inicio');
    const end = isFunc ? 'fimfuncao' : 'fimprocedimento';
    const body = this.block([end]);
    this.expectKw(end);
    return { name, params, ret, vars, body, isFunc };
  };

  P.block = function (terminators) {
    const stmts = [];
    for (;;) {
      this.skipNl();
      const t = this.peek();
      if (t.t === 'eof') this.err('Fim do arquivo inesperado: faltou "' + terminators[0] + '"');
      if (t.t === 'kw' && terminators.includes(t.v)) break;
      stmts.push(this.statement());
    }
    return stmts;
  };

  P.statement = function () {
    const t = this.peek();
    const line = t.line;
    if (t.t === 'kw') {
      switch (t.v) {
        case 'escreva': case 'escreval': {
          this.next(); const args = [];
          if (this.isOp('(')) {
            this.next();
            if (!this.isOp(')')) {
              for (;;) {
                const e = this.expr(); let w = null, d = null;
                if (this.isOp(':')) { this.next(); w = this.expr(); if (this.isOp(':')) { this.next(); d = this.expr(); } }
                args.push({ e, w, d });
                if (this.isOp(',')) { this.next(); continue; }
                break;
              }
            }
            this.expectOp(')');
          }
          return { k: 'escreva', nl: t.v === 'escreval', args, line };
        }
        case 'leia': {
          this.next(); this.expectOp('('); const targets = [this.lvalue()];
          while (this.isOp(',')) { this.next(); targets.push(this.lvalue()); }
          this.expectOp(')');
          return { k: 'leia', targets, line };
        }
        case 'se': {
          this.next(); const cond = this.expr(); this.expectKw('entao');
          const then = this.block(['senao', 'fimse']); let els = null;
          if (this.isKw('senao')) {
            this.next();
            els = this.block(['fimse']);
          }
          this.expectKw('fimse');
          return { k: 'se', cond, then, els, line };
        }
        case 'enquanto': {
          this.next(); const cond = this.expr(); this.expectKw('faca');
          const body = this.block(['fimenquanto']); this.expectKw('fimenquanto');
          return { k: 'enquanto', cond, body, line };
        }
        case 'para': {
          this.next(); const v = this.lvalue();
          if (!this.isKw('de')) { if (this.isOp('<-') || this.isOp(':=')) this.next(); else this.expectKw('de'); } else this.next();
          const from = this.expr(); this.expectKw('ate'); const to = this.expr();
          let step = null; if (this.isKw('passo')) { this.next(); step = this.expr(); }
          this.expectKw('faca'); const body = this.block(['fimpara']); this.expectKw('fimpara');
          return { k: 'para', v, from, to, step, body, line };
        }
        case 'repita': {
          this.next(); const body = this.block(['ate']); this.expectKw('ate'); const cond = this.expr();
          return { k: 'repita', body, cond, line };
        }
        case 'escolha': {
          this.next(); const subj = this.expr(); const cases = []; let other = null;
          this.skipNl();
          while (this.isKw('caso')) {
            this.next(); const vals = [];
            for (;;) {
              const a = this.expr();
              if (this.isKw('ate')) { this.next(); vals.push({ lo: a, hi: this.expr() }); } else vals.push({ v: a });
              if (this.isOp(',')) { this.next(); continue; }
              break;
            }
            const body = this.block(['caso', 'outrocaso', 'fimescolha']);
            cases.push({ vals, body });
          }
          if (this.isKw('outrocaso')) { this.next(); other = this.block(['fimescolha']); }
          this.expectKw('fimescolha');
          return { k: 'escolha', subj, cases, other, line };
        }
        case 'retorne': {
          this.next(); let e = null;
          if (this.peek().t !== 'nl' && !this.isOp(';')) e = this.expr();
          return { k: 'retorne', e, line };
        }
        case 'interrompa': this.next(); return { k: 'interrompa', line };
        case 'limpatela': this.next(); return { k: 'limpatela', line };
        case 'pausa': case 'debug': case 'eco': case 'cronometro': case 'arquivo': case 'timer': case 'aleatorio':
          this.next(); while (this.peek().t !== 'nl' && this.peek().t !== 'eof') this.next();
          return { k: 'nada', line };
      }
      this.err('Comando inesperado ' + this.desc(t));
    }
    if (t.t === 'id') {
      // atribuição ou chamada de procedimento
      if (this.isOp('(', 1)) {
        const name = this.next().v; const args = this.callArgs();
        return { k: 'chamada', name, args, line };
      }
      const target = this.lvalue();
      if (this.isOp('<-') || this.isOp(':=') || this.isOp('=')) this.next();
      else if (this.peek().t === 'nl' || this.peek().t === 'eof' || this.isOp(';')) return { k: 'chamada', name: target.name, args: [], line };
      else this.err('Esperado "<-" para atribuição');
      const e = this.expr();
      return { k: 'atrib', target, e, line };
    }
    this.err('Comando inesperado ' + this.desc(t));
  };

  P.callArgs = function () {
    this.expectOp('('); const args = [];
    if (!this.isOp(')')) {
      for (;;) { args.push(this.expr()); if (this.isOp(',')) { this.next(); continue; } break; }
    }
    this.expectOp(')');
    return args;
  };

  P.lvalue = function () {
    const id = this.expectId(); const idx = [];
    if (this.isOp('[')) {
      this.next();
      for (;;) { idx.push(this.expr()); if (this.isOp(',')) { this.next(); continue; } break; }
      this.expectOp(']');
      while (this.isOp('[')) { this.next(); idx.push(this.expr()); this.expectOp(']'); }
    }
    return { k: 'var', name: id.v, raw: id.raw, idx, line: id.line };
  };

  // Precedência: ou/xou < e < nao < relacionais < + - < * / div mod < ^ < unário
  P.expr = function () { return this.orExpr(); };
  P.orExpr = function () {
    let l = this.andExpr();
    while (this.isKw('ou') || this.isKw('xou')) { const op = this.next().v; l = { k: 'bin', op, l, r: this.andExpr() }; }
    return l;
  };
  P.andExpr = function () {
    let l = this.notExpr();
    while (this.isKw('e')) { this.next(); l = { k: 'bin', op: 'e', l, r: this.notExpr() }; }
    return l;
  };
  P.notExpr = function () {
    if (this.isKw('nao')) { this.next(); return { k: 'un', op: 'nao', e: this.notExpr() }; }
    return this.relExpr();
  };
  P.relExpr = function () {
    let l = this.addExpr();
    while (this.peek().t === 'op' && ['=', '<>', '<', '>', '<=', '>='].includes(this.peek().v)) {
      const op = this.next().v; l = { k: 'bin', op, l, r: this.addExpr() };
    }
    return l;
  };
  P.addExpr = function () {
    let l = this.mulExpr();
    while (this.isOp('+') || this.isOp('-')) { const op = this.next().v; l = { k: 'bin', op, l, r: this.mulExpr() }; }
    return l;
  };
  P.mulExpr = function () {
    let l = this.powExpr();
    for (;;) {
      if (this.isOp('*') || this.isOp('/') || this.isOp('\\') || this.isOp('%')) { const op = this.next().v; l = { k: 'bin', op: op === '\\' ? 'div' : op === '%' ? 'mod' : op, l, r: this.powExpr() }; }
      else if (this.isKw('div') || this.isKw('mod')) { const op = this.next().v; l = { k: 'bin', op, l, r: this.powExpr() }; }
      else break;
    }
    return l;
  };
  P.powExpr = function () {
    const b = this.unary();
    if (this.isOp('^')) { this.next(); return { k: 'bin', op: '^', l: b, r: this.powExpr() }; }
    return b;
  };
  P.unary = function () {
    if (this.isOp('-')) { this.next(); return { k: 'un', op: '-', e: this.unary() }; }
    if (this.isOp('+')) { this.next(); return this.unary(); }
    if (this.isKw('nao')) { this.next(); return { k: 'un', op: 'nao', e: this.unary() }; }
    return this.primary();
  };
  P.primary = function () {
    const t = this.peek();
    if (t.t === 'num') { this.next(); return { k: 'lit', v: t.v, type: t.real ? 'real' : 'inteiro' }; }
    if (t.t === 'str') { this.next(); return { k: 'lit', v: t.v, type: 'caractere' }; }
    if (t.t === 'kw' && (t.v === 'verdadeiro' || t.v === 'falso')) { this.next(); return { k: 'lit', v: t.v === 'verdadeiro', type: 'logico' }; }
    if (t.t === 'kw' && t.v === 'aleatorio') { this.next(); return { k: 'call', name: 'aleatorio', args: this.isOp('(') ? this.callArgs() : [], line: t.line }; }
    if (this.isOp('(')) { this.next(); const e = this.expr(); this.expectOp(')'); return e; }
    if (t.t === 'id') {
      if (this.isOp('(', 1)) { this.next(); return { k: 'call', name: t.v, args: this.callArgs(), line: t.line }; }
      return this.lvalue();
    }
    this.err('Expressão inválida perto de ' + this.desc(t));
  };

  // ---------------- Interpretador ----------------
  const BREAK = { brk: true };
  class ReturnSignal { constructor(v) { this.v = v; } }

  function defaultValue(base) {
    switch (base) { case 'inteiro': case 'real': return 0; case 'caractere': return ''; case 'logico': return false; }
    return 0;
  }

  function Interpreter(io) {
    this.io = io; // { write(s), read(promptText) -> string|null, clear() }
    this.steps = 0;
    this.maxSteps = io.maxSteps || 5000000;
    this.callDepth = 0;
  }
  const I = Interpreter.prototype;

  I.tick = function (line) {
    if (++this.steps > this.maxSteps) throw new PortugolError('Execução interrompida: limite de passos atingido (possível laço infinito)', line);
  };

  I.makeCell = function (type, line) {
    if (type.kind === 'vetor') {
      const dims = type.dims.map(d => {
        const lo = this.evalExpr(d.lo, null), hi = this.evalExpr(d.hi, null);
        if (hi < lo) throw new PortugolError('Faixa de vetor inválida', line);
        return { lo: Math.trunc(lo), hi: Math.trunc(hi) };
      });
      const size = dims.reduce((a, d) => a * (d.hi - d.lo + 1), 1);
      if (size > 1000000) throw new PortugolError('Vetor grande demais', line);
      const data = new Array(size).fill(defaultValue(type.base));
      return { arr: true, dims, data, base: type.base };
    }
    return { v: defaultValue(type.base), base: type.base };
  };

  I.declare = function (scope, decls) {
    for (const d of decls) {
      if (!d.type) { // constante
        const v = this.evalExpr(d.init, scope);
        scope.vars[d.name] = { v, base: typeof v === 'number' ? (Number.isInteger(v) ? 'inteiro' : 'real') : typeof v === 'boolean' ? 'logico' : 'caractere' };
        continue;
      }
      scope.vars[d.name] = this.makeCell(d.type, d.line);
    }
  };

  I.lookup = function (scope, name, line, raw) {
    let s = scope;
    while (s) { if (Object.prototype.hasOwnProperty.call(s.vars, name)) return s.vars[name]; s = s.parent; }
    throw new PortugolError('Variável "' + (raw || name) + '" não foi declarada', line);
  };

  I.arrIndex = function (cell, idxVals, line, raw) {
    if (idxVals.length !== cell.dims.length) throw new PortugolError('Número de índices incorreto para "' + raw + '"', line);
    let off = 0;
    for (let k = 0; k < cell.dims.length; k++) {
      const d = cell.dims[k]; const i = Math.trunc(idxVals[k]);
      if (i < d.lo || i > d.hi) throw new PortugolError('Índice ' + i + ' fora dos limites [' + d.lo + '..' + d.hi + '] em "' + raw + '"', line);
      off = off * (d.hi - d.lo + 1) + (i - d.lo);
    }
    return off;
  };

  // Retorna referência {get(), set(v), base}
  I.ref = function (lv, scope) {
    const cell = this.lookup(scope, lv.name, lv.line, lv.raw);
    if (lv.idx.length) {
      if (!cell.arr) throw new PortugolError('"' + lv.raw + '" não é um vetor', lv.line);
      const off = this.arrIndex(cell, lv.idx.map(e => this.evalExpr(e, scope)), lv.line, lv.raw);
      return { get: () => cell.data[off], set: v => { cell.data[off] = v; }, base: cell.base, line: lv.line, name: lv.raw };
    }
    if (cell.arr) return { get: () => cell, set: () => { throw new PortugolError('Não é possível atribuir a um vetor inteiro', lv.line); }, base: cell.base, arrCell: cell, line: lv.line, name: lv.raw };
    return { get: () => cell.v, set: v => { cell.v = v; }, base: cell.base, line: lv.line, name: lv.raw, cell };
  };

  I.coerce = function (base, v, line, name) {
    switch (base) {
      case 'inteiro':
        if (typeof v !== 'number') throw new PortugolError('Tipo incompatível: "' + name + '" é inteiro', line);
        return Math.trunc(v);
      case 'real':
        if (typeof v !== 'number') throw new PortugolError('Tipo incompatível: "' + name + '" é real', line);
        return v;
      case 'caractere':
        if (typeof v !== 'string') return fmt(v);
        return v;
      case 'logico':
        if (typeof v !== 'boolean') throw new PortugolError('Tipo incompatível: "' + name + '" é lógico', line);
        return v;
    }
    return v;
  };

  function fmt(v) {
    if (typeof v === 'boolean') return v ? 'VERDADEIRO' : 'FALSO';
    if (typeof v === 'number') {
      if (Number.isInteger(v)) return String(v);
      return String(+v.toFixed(10));
    }
    return String(v);
  }

  I.run = function (prog) {
    const g = { vars: {}, parent: null };
    this.funcs = prog.funcs; this.global = g;
    this.declare(g, prog.vars);
    try { this.execBlock(prog.body, g); } catch (e) { if (e instanceof ReturnSignal || e === BREAK) return; throw e; }
  };

  I.execBlock = function (stmts, scope) {
    for (const s of stmts) {
      const r = this.exec(s, scope);
      if (r === BREAK) return BREAK;
    }
  };

  I.exec = function (s, scope) {
    this.tick(s.line);
    switch (s.k) {
      case 'escreva': {
        let out = '';
        for (const a of s.args) {
          const v = this.evalExpr(a.e, scope);
          if (a.w) {
            const w = this.evalExpr(a.w, scope);
            let str;
            if (a.d && typeof v === 'number') str = v.toFixed(this.evalExpr(a.d, scope));
            else str = fmt(v);
            out += str.padStart(w, ' ');
          } else {
            out += fmt(v);
          }
        }
        this.io.write(out + (s.nl ? '\n' : ''));
        return;
      }
      case 'leia': {
        for (const t of s.targets) {
          const r = this.ref(t, scope);
          const txt = this.io.read(r.name);
          if (txt === null || txt === undefined) throw new PortugolError('Execução cancelada pelo usuário', s.line);
          let v;
          if (r.base === 'inteiro' || r.base === 'real') {
            const num = Number(String(txt).trim().replace(',', '.'));
            if (isNaN(num) || String(txt).trim() === '') throw new PortugolError('Valor "' + txt + '" não é um número válido para "' + r.name + '"', s.line);
            v = r.base === 'inteiro' ? Math.trunc(num) : num;
          } else if (r.base === 'logico') {
            const n = norm(String(txt).trim());
            v = n === 'verdadeiro' || n === 'v' || n === 's' || n === 'sim' || n === '1' || n === 'true';
          } else v = String(txt);
          r.set(v);
        }
        return;
      }
      case 'atrib': {
        const r = this.ref(s.target, scope);
        let v = this.evalExpr(s.e, scope);
        if (r.base === 'real' && typeof v === 'number') v = +v;
        r.set(this.coerce(r.base, v, s.line, r.name));
        return;
      }
      case 'se': {
        const c = this.evalExpr(s.cond, scope);
        if (typeof c !== 'boolean') throw new PortugolError('A condição do "se" deve ser lógica', s.line);
        if (c) return this.execBlock(s.then, scope);
        if (s.els) return this.execBlock(s.els, scope);
        return;
      }
      case 'enquanto': {
        for (;;) {
          this.tick(s.line);
          const c = this.evalExpr(s.cond, scope);
          if (typeof c !== 'boolean') throw new PortugolError('A condição do "enquanto" deve ser lógica', s.line);
          if (!c) break;
          if (this.execBlock(s.body, scope) === BREAK) break;
        }
        return;
      }
      case 'repita': {
        for (;;) {
          this.tick(s.line);
          if (this.execBlock(s.body, scope) === BREAK) break;
          const c = this.evalExpr(s.cond, scope);
          if (typeof c !== 'boolean') throw new PortugolError('A condição do "ate" deve ser lógica', s.line);
          if (c) break;
        }
        return;
      }
      case 'para': {
        const r = this.ref(s.v, scope);
        const from = this.evalExpr(s.from, scope), to = this.evalExpr(s.to, scope);
        const step = s.step ? this.evalExpr(s.step, scope) : 1;
        if (step === 0) throw new PortugolError('O passo do "para" não pode ser zero', s.line);
        let i = from;
        r.set(i);
        while (step > 0 ? i <= to : i >= to) {
          this.tick(s.line);
          if (this.execBlock(s.body, scope) === BREAK) break;
          i = r.get() + step; r.set(i);
        }
        return;
      }
      case 'escolha': {
        const v = this.evalExpr(s.subj, scope);
        for (const c of s.cases) {
          for (const cv of c.vals) {
            let hit;
            if (cv.lo) { const lo = this.evalExpr(cv.lo, scope), hi = this.evalExpr(cv.hi, scope); hit = v >= lo && v <= hi; }
            else { const x = this.evalExpr(cv.v, scope); hit = typeof v === 'string' && typeof x === 'string' ? v.toLowerCase() === x.toLowerCase() : v === x; }
            if (hit) return this.execBlock(c.body, scope);
          }
        }
        if (s.other) return this.execBlock(s.other, scope);
        return;
      }
      case 'retorne': throw new ReturnSignal(s.e ? this.evalExpr(s.e, scope) : undefined);
      case 'interrompa': return BREAK;
      case 'limpatela': this.io.clear(); return;
      case 'nada': return;
      case 'chamada': this.callFunc(s.name, s.args, scope, s.line, false); return;
    }
  };

  I.callFunc = function (name, argExprs, scope, line, needValue) {
    const f = this.funcs[name];
    if (!f) {
      const nat = NATIVE[name];
      if (nat) return nat.call(this, argExprs.map(a => this.evalExpr(a, scope)), line);
      throw new PortugolError('Função ou procedimento "' + name + '" não existe', line);
    }
    if (needValue && !f.isFunc) throw new PortugolError('"' + name + '" é um procedimento e não retorna valor', line);
    if (argExprs.length !== f.params.length) throw new PortugolError('"' + name + '" espera ' + f.params.length + ' parâmetro(s), recebeu ' + argExprs.length, line);
    if (++this.callDepth > 2000) throw new PortugolError('Recursão muito profunda', line);
    const local = { vars: {}, parent: this.global };
    f.params.forEach((p, i) => {
      if (p.byRef) {
        if (argExprs[i].k !== 'var') throw new PortugolError('Parâmetro por referência "' + p.name + '" precisa de uma variável', line);
        const r = this.ref(argExprs[i], scope);
        if (r.arrCell) { local.vars[p.name] = r.arrCell; return; }
        const proxy = { base: p.type.base };
        Object.defineProperty(proxy, 'v', { get: r.get, set: r.set });
        local.vars[p.name] = proxy;
      } else {
        const v = this.evalExpr(argExprs[i], scope);
        if (v && v.arr) { local.vars[p.name] = { arr: true, dims: v.dims, data: v.data.slice(), base: v.base }; return; }
        local.vars[p.name] = { v: this.coerce(p.type.base, v, line, p.name), base: p.type.base };
      }
    });
    this.declare(local, f.vars);
    let result;
    try { this.execBlock(f.body, local); }
    catch (e) { if (e instanceof ReturnSignal) result = e.v; else throw e; }
    finally { this.callDepth--; }
    if (f.isFunc) {
      if (result === undefined) throw new PortugolError('A função "' + name + '" terminou sem "retorne"', line);
      return this.coerce(f.ret, result, line, name);
    }
  };

  I.evalExpr = function (e, scope) {
    switch (e.k) {
      case 'lit': return e.v;
      case 'var': {
        if (!scope) throw new PortugolError('Use apenas números nos limites do vetor', e.line);
        return this.ref(e, scope).get();
      }
      case 'call': return this.callFunc(e.name, e.args, scope, e.line, true);
      case 'un': {
        const v = this.evalExpr(e.e, scope);
        if (e.op === '-') { if (typeof v !== 'number') throw new PortugolError('Operador "-" exige número', e.line); return -v; }
        if (typeof v !== 'boolean') throw new PortugolError('"nao" exige valor lógico', e.line);
        return !v;
      }
      case 'bin': {
        const op = e.op;
        if (op === 'e') { const l = this.evalExpr(e.l, scope); if (l === false) return false; const r = this.evalExpr(e.r, scope); chkBool(l, r, op); return l && r; }
        if (op === 'ou') { const l = this.evalExpr(e.l, scope); if (l === true) return true; const r = this.evalExpr(e.r, scope); chkBool(l, r, op); return l || r; }
        const l = this.evalExpr(e.l, scope), r = this.evalExpr(e.r, scope);
        switch (op) {
          case 'xou': chkBool(l, r, op); return l !== r;
          case '+':
            if (typeof l === 'string' || typeof r === 'string') {
              if (typeof l !== 'string' || typeof r !== 'string') throw new PortugolError('Não é possível somar texto com número (use numpcarac)', lineOf(e));
              return l + r;
            }
            chkNum(l, r, op, e); return l + r;
          case '-': chkNum(l, r, op, e); return l - r;
          case '*': chkNum(l, r, op, e); return l * r;
          case '/': chkNum(l, r, op, e); if (r === 0) throw new PortugolError('Divisão por zero', lineOf(e)); return l / r;
          case 'div': chkNum(l, r, op, e); if (r === 0) throw new PortugolError('Divisão por zero', lineOf(e)); return Math.trunc(l / r);
          case 'mod': chkNum(l, r, op, e); if (r === 0) throw new PortugolError('Divisão por zero', lineOf(e)); return Math.trunc(l) % Math.trunc(r);
          case '^': chkNum(l, r, op, e); return Math.pow(l, r);
          case '=': return cmpEq(l, r);
          case '<>': return !cmpEq(l, r);
          case '<': return cmpOrd(l, r) < 0;
          case '>': return cmpOrd(l, r) > 0;
          case '<=': return cmpOrd(l, r) <= 0;
          case '>=': return cmpOrd(l, r) >= 0;
        }
      }
    }
    throw new PortugolError('Expressão inválida', e.line);
  };

  function lineOf(e) { return e.line || (e.l && lineOf(e.l)) || (e.r && lineOf(e.r)) || 0; }
  function chkNum(l, r, op, e) { if (typeof l !== 'number' || typeof r !== 'number') throw new PortugolError('Operador "' + op + '" exige números', lineOf(e)); }
  function chkBool(l, r, op) { if (typeof l !== 'boolean' || typeof r !== 'boolean') throw new PortugolError('Operador "' + op + '" exige valores lógicos', 0); }
  function cmpEq(l, r) { if (typeof l === 'string' && typeof r === 'string') return l.toLowerCase() === r.toLowerCase(); return l === r; }
  function cmpOrd(l, r) {
    if (typeof l === 'string' && typeof r === 'string') { const a = l.toLowerCase(), b = r.toLowerCase(); return a < b ? -1 : a > b ? 1 : 0; }
    return l < r ? -1 : l > r ? 1 : 0;
  }

  function need(args, n, name, line) { if (args.length !== n) throw new PortugolError('"' + name + '" espera ' + n + ' parâmetro(s)', line); }
  const NATIVE = {
    abs(a, l) { need(a, 1, 'abs', l); return Math.abs(a[0]); },
    raizq(a, l) { need(a, 1, 'raizq', l); if (a[0] < 0) throw new PortugolError('raizq de número negativo', l); return Math.sqrt(a[0]); },
    quad(a, l) { need(a, 1, 'quad', l); return a[0] * a[0]; },
    exp(a, l) { need(a, 2, 'exp', l); return Math.pow(a[0], a[1]); },
    int(a, l) { need(a, 1, 'int', l); return Math.trunc(a[0]); },
    trunca(a, l) { need(a, 1, 'trunca', l); return Math.trunc(a[0]); },
    arredonda(a, l) { need(a, 1, 'arredonda', l); return Math.round(a[0]); },
    sen(a, l) { need(a, 1, 'sen', l); return Math.sin(a[0]); },
    cos(a, l) { need(a, 1, 'cos', l); return Math.cos(a[0]); },
    tan(a, l) { need(a, 1, 'tan', l); return Math.tan(a[0]); },
    log(a, l) { need(a, 1, 'log', l); return Math.log10(a[0]); },
    logn(a, l) { need(a, 1, 'logn', l); return Math.log(a[0]); },
    pi() { return Math.PI; },
    grauprad(a) { return a[0] * Math.PI / 180; },
    radpgrau(a) { return a[0] * 180 / Math.PI; },
    rand() { return Math.random(); },
    randi(a, l) { need(a, 1, 'randi', l); return Math.floor(Math.random() * a[0]); },
    aleatorio(a) { if (a.length >= 2) return a[0] + Math.floor(Math.random() * (a[1] - a[0] + 1)); return Math.random(); },
    compr(a, l) { need(a, 1, 'compr', l); return String(a[0]).length; },
    copia(a, l) { need(a, 3, 'copia', l); return String(a[0]).substr(a[1] - 1, a[2]); },
    maiusc(a, l) { need(a, 1, 'maiusc', l); return String(a[0]).toUpperCase(); },
    minusc(a, l) { need(a, 1, 'minusc', l); return String(a[0]).toLowerCase(); },
    pos(a, l) { need(a, 2, 'pos', l); return String(a[1]).indexOf(String(a[0])) + 1; },
    asc(a, l) { need(a, 1, 'asc', l); return String(a[0]).charCodeAt(0) || 0; },
    carac(a, l) { need(a, 1, 'carac', l); return String.fromCharCode(a[0]); },
    numpcarac(a, l) { need(a, 1, 'numpcarac', l); return fmt(a[0]); },
    caracpnum(a, l) {
      need(a, 1, 'caracpnum', l); const n = Number(String(a[0]).trim().replace(',', '.'));
      if (isNaN(n)) throw new PortugolError('"' + a[0] + '" não pode ser convertido em número', l); return n;
    },
    min(a) { return Math.min(...a); },
    max(a) { return Math.max(...a); },
  };

  function run(src, io) {
    const toks = tokenize(src);
    const prog = new Parser(toks).program();
    const it = new Interpreter(io);
    it.run(prog);
    return it.steps;
  }

  global.Portugol = { run, PortugolError, format: fmt };
})(typeof window !== 'undefined' ? window : globalThis);
