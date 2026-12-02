/* Realce de sintaxe leve e monocromático para o editor do CodeLab */
(function () {
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const words = s => new Set(s.split(/\s+/).filter(Boolean));

  const LANGS = {
    python: {
      comment: [/#[^\n]*/y],
      string: [/(?:[rbfuRBFU]{0,2})("""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$)|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?)/y],
      kw: words('False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case self'),
      type: words('int float str bool list dict set tuple object'),
    },
    cpp: {
      comment: [/\/\/[^\n]*/y, /\/\*[\s\S]*?(?:\*\/|$)/y, /#\s*\w+[^\n]*/y],
      string: [/"(?:\\.|[^"\\\n])*"?/y, /'(?:\\.|[^'\\\n])*'?/y],
      kw: words('if else for while do switch case default break continue return using namespace struct class public private protected new delete const static void true false sizeof typedef enum template typename this nullptr cout cin endl std'),
      type: words('int float double char bool long short unsigned signed string auto vector'),
      preIsKw: true,
    },
    php: {
      comment: [/\/\/[^\n]*/y, /#[^\n]*/y, /\/\*[\s\S]*?(?:\*\/|$)/y],
      string: [/"(?:\\.|[^"\\])*"?/y, /'(?:\\.|[^'\\])*'?/y],
      kw: words('abstract and array as break case catch class clone const continue declare default do echo else elseif empty endfor endforeach endif endwhile extends final finally fn for foreach function global if implements include instanceof interface isset list match namespace new or print private protected public readonly require require_once return static switch throw trait try unset use var while yield true false null TRUE FALSE NULL'),
      type: words('int float string bool void mixed self'),
      vars: true,
    },
    javascript: {
      comment: [/\/\/[^\n]*/y, /\/\*[\s\S]*?(?:\*\/|$)/y],
      string: [/`(?:\\.|[^`\\])*`?/y, /"(?:\\.|[^"\\\n])*"?/y, /'(?:\\.|[^'\\\n])*'?/y],
      kw: words('async await break case catch class const continue debugger default delete do else export extends finally for from function if import in instanceof let new of return static super switch this throw try typeof var void while yield true false null undefined'),
      type: words('console Math JSON Array Object String Number Promise Date document window'),
    },
    portugol: {
      comment: [/\/\/[^\n]*/y, /\{[^}]*\}?/y],
      string: [/"[^"\n]*"?/y],
      kw: words('algoritmo var inicio fimalgoritmo se entao senao fimse enquanto faca fimenquanto para de ate passo fimpara repita escolha caso outrocaso fimescolha funcao fimfuncao procedimento fimprocedimento retorne interrompa e ou nao xou div mod verdadeiro falso const leia escreva escreval limpatela'),
      type: words('inteiro real caractere caracter logico vetor literal'),
      ci: true,
    },
    sql: {
      comment: [/--[^\n]*/y, /\/\*[\s\S]*?(?:\*\/|$)/y],
      string: [/'(?:''|[^'])*'?/y, /"[^"]*"?/y],
      kw: words('select from where insert into values update set delete create table drop alter add column primary key foreign references not null unique default autoincrement and or in is like between order by group having limit offset join left right inner outer on as distinct count sum avg min max union all case when then else end exists index view if asc desc check'),
      type: words('integer int text real varchar char date datetime boolean numeric float double blob'),
      ci: true,
    },
  };

  function hlCode(src, L) {
    let out = '', i = 0;
    const n = src.length;
    const wordRe = /[A-Za-z_\u00C0-\u00FF$][\w\u00C0-\u00FF$]*/y;
    const numRe = /\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
    outer: while (i < n) {
      for (const re of L.comment) {
        re.lastIndex = i; const m = re.exec(src);
        if (m && m[0].length) {
          const cls = (L.preIsKw && m[0][0] === '#') ? 't-kw' : 't-com';
          out += '<span class="' + cls + '">' + esc(m[0]) + '</span>'; i += m[0].length; continue outer;
        }
      }
      for (const re of L.string) {
        re.lastIndex = i; const m = re.exec(src);
        if (m && m[0].length) { out += '<span class="t-str">' + esc(m[0]) + '</span>'; i += m[0].length; continue outer; }
      }
      const c = src[i];
      if (/\d/.test(c) && !/[\w$]/.test(src[i - 1] || '')) {
        numRe.lastIndex = i; const m = numRe.exec(src);
        out += '<span class="t-num">' + m[0] + '</span>'; i += m[0].length; continue;
      }
      wordRe.lastIndex = i; const w = wordRe.exec(src);
      if (w) {
        const word = w[0]; const key = L.ci ? word.toLowerCase() : word;
        let cls = null;
        if (L.vars && word[0] === '$') cls = 't-attr';
        else if (L.kw.has(key)) cls = 't-kw';
        else if (L.type && L.type.has(key)) cls = 't-type';
        else if (src[i + word.length] === '(') cls = 't-fn';
        out += cls ? '<span class="' + cls + '">' + esc(word) + '</span>' : esc(word);
        i += word.length; continue;
      }
      if ('+-*/%=<>!&|^~?:'.includes(c)) { out += '<span class="t-op">' + esc(c) + '</span>'; i++; continue; }
      out += esc(c); i++;
    }
    return out;
  }

  function hlHtml(src) {
    let out = '', i = 0;
    const n = src.length;
    while (i < n) {
      if (src.startsWith('<!--', i)) {
        const e = src.indexOf('-->', i); const end = e < 0 ? n : e + 3;
        out += '<span class="t-com">' + esc(src.slice(i, end)) + '</span>'; i = end; continue;
      }
      if (src[i] === '<' && /[a-zA-Z!\/]/.test(src[i + 1] || '')) {
        const m = /^<\/?[!a-zA-Z][\w-]*/.exec(src.slice(i));
        out += '<span class="t-tag">' + esc(m[0]) + '</span>'; i += m[0].length;
        const tagName = m[0].replace(/[<\/!]/g, '').toLowerCase();
        // atributos até '>'
        while (i < n && src[i] !== '>') {
          const rest = src.slice(i);
          let mm;
          if ((mm = /^\s+/.exec(rest))) { out += mm[0]; i += mm[0].length; continue; }
          if ((mm = /^("[^"]*"?|'[^']*'?)/.exec(rest))) { out += '<span class="t-str">' + esc(mm[0]) + '</span>'; i += mm[0].length; continue; }
          if ((mm = /^[^\s=>"']+/.exec(rest))) { out += '<span class="t-attr">' + esc(mm[0]) + '</span>'; i += mm[0].length; continue; }
          out += esc(src[i]); i++;
        }
        if (i < n) { out += '<span class="t-tag">&gt;</span>'; i++; }
        if ((tagName === 'script' || tagName === 'style') && m[0][1] !== '/') {
          const close = src.toLowerCase().indexOf('</' + tagName, i); const end = close < 0 ? n : close;
          const inner = src.slice(i, end);
          out += tagName === 'script' ? hlCode(inner, LANGS.javascript) : hlCss(inner);
          i = end;
        }
        continue;
      }
      if (src[i] === '&') { const m = /^&\w+;?/.exec(src.slice(i)); if (m) { out += '<span class="t-num">' + esc(m[0]) + '</span>'; i += m[0].length; continue; } }
      out += esc(src[i]); i++;
    }
    return out;
  }

  function hlCss(src) {
    return esc(src)
      .replace(/(\/\*[\s\S]*?\*\/)/g, '<span class="t-com">$1</span>')
      .replace(/([\w-]+)(\s*:)(?![^{]*\{)/g, '<span class="t-attr">$1</span>$2')
      .replace(/([^{};\n]+)(\{)/g, '<span class="t-kw">$1</span>$2');
  }

  window.Highlighter = {
    highlight(src, lang) {
      if (lang === 'html') return hlHtml(src);
      if (lang === 'php') {
        // Realça somente o que estiver entre <?php ... ?>; o resto é HTML.
        let out = '', i = 0;
        while (i < src.length) {
          const s = src.indexOf('<?', i);
          if (s < 0) { out += hlHtml(src.slice(i)); break; }
          out += hlHtml(src.slice(i, s));
          const e = src.indexOf('?>', s + 2); const end = e < 0 ? src.length : e + 2;
          const m = /^<\?(php|=)?/.exec(src.slice(s));
          out += '<span class="t-kw">' + esc(m[0]) + '</span>';
          const inner = src.slice(s + m[0].length, e < 0 ? src.length : e);
          out += hlCode(inner, LANGS.php);
          if (e >= 0) out += '<span class="t-kw">?&gt;</span>';
          i = end;
        }
        return out;
      }
      return hlCode(src, LANGS[lang] || LANGS.javascript);
    },
  };
})();
