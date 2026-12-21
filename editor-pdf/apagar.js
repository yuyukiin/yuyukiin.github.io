/*
 * Apaga de verdade o texto que está dentro de regiões de uma página PDF.
 *
 * Percorre o content stream da página acompanhando a matriz de texto e, em cada
 * operador que desenha texto (Tj, TJ, ' e "), descobre a posição de cada glifo.
 * Os glifos que caem numa região são trocados por um deslocamento numérico do
 * mesmo tamanho dentro de um TJ: o texto some do arquivo e o resto da linha
 * continua exatamente no mesmo lugar.
 *
 * Texto dentro de Form XObjects não é alterado (o mesmo objeto pode aparecer em
 * outras páginas). Quem chama deve conferir o resultado e avisar o usuário.
 */
(function (root) {
  'use strict';

  // ---------- Matrizes [a b c d e f] ----------
  const mul = (m, n) => [
    m[0] * n[0] + m[1] * n[2],
    m[0] * n[1] + m[1] * n[3],
    m[2] * n[0] + m[3] * n[2],
    m[2] * n[1] + m[3] * n[3],
    m[4] * n[0] + m[5] * n[2] + n[4],
    m[4] * n[1] + m[5] * n[3] + n[5],
  ];
  const apply = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  const ID = [1, 0, 0, 1, 0, 0];

  // ---------- Leitor de content stream ----------
  // Trabalha sobre uma string "binária" (1 caractere = 1 byte) para preservar tudo.
  const WS = new Set([0, 9, 10, 12, 13, 32]);
  const DELIM = new Set('()<>[]{}/%'.split('').map((c) => c.charCodeAt(0)));

  function tokenize(src) {
    const ops = []; // { op, args: [token], start, end }
    let args = [];
    let argStart = -1;
    const stack = []; // arrays/dicts abertos
    let i = 0;
    const n = src.length;
    const push = (tok) => {
      if (stack.length) stack[stack.length - 1].items.push(tok);
      else args.push(tok);
    };
    while (i < n) {
      const c = src.charCodeAt(i);
      if (WS.has(c)) {
        i++;
        continue;
      }
      const tokStart = i;
      if (argStart < 0 && !stack.length) argStart = i;
      if (c === 37) {
        // comentário
        while (i < n && src.charCodeAt(i) !== 10 && src.charCodeAt(i) !== 13) i++;
        if (!args.length && !stack.length) argStart = -1;
        continue;
      }
      if (c === 40) {
        // string literal
        let depth = 1;
        let out = '';
        i++;
        while (i < n && depth > 0) {
          let ch = src[i];
          if (ch === '\\') {
            i++;
            const e = src[i];
            const map = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', '(': '(', ')': ')', '\\': '\\' };
            if (e in map) {
              out += map[e];
              i++;
            } else if (e >= '0' && e <= '7') {
              let oct = '';
              while (oct.length < 3 && src[i] >= '0' && src[i] <= '7') oct += src[i++];
              out += String.fromCharCode(parseInt(oct, 8) & 255);
            } else if (e === '\r') {
              i++;
              if (src[i] === '\n') i++;
            } else if (e === '\n') {
              i++;
            } else {
              out += e || '';
              i++;
            }
            continue;
          }
          if (ch === '(') depth++;
          else if (ch === ')') {
            depth--;
            if (!depth) {
              i++;
              break;
            }
          }
          out += ch;
          i++;
        }
        push({ t: 'str', v: out, start: tokStart, end: i });
        continue;
      }
      if (c === 60) {
        if (src.charCodeAt(i + 1) === 60) {
          stack.push({ t: 'dict', items: [], start: tokStart });
          i += 2;
          continue;
        }
        const close = src.indexOf('>', i);
        const hex = src.slice(i + 1, close < 0 ? n : close).replace(/[^0-9a-fA-F]/g, '');
        const h = hex.length % 2 ? hex + '0' : hex;
        let out = '';
        for (let k = 0; k < h.length; k += 2) out += String.fromCharCode(parseInt(h.substr(k, 2), 16));
        i = close < 0 ? n : close + 1;
        push({ t: 'str', v: out, hex: true, start: tokStart, end: i });
        continue;
      }
      if (c === 62 && src.charCodeAt(i + 1) === 62) {
        const d = stack.pop();
        i += 2;
        if (d) push({ t: 'dict', items: d.items, start: d.start, end: i });
        continue;
      }
      if (c === 91) {
        stack.push({ t: 'arr', items: [], start: tokStart });
        i++;
        continue;
      }
      if (c === 93) {
        const a = stack.pop();
        i++;
        if (a) push({ t: 'arr', items: a.items, start: a.start, end: i });
        continue;
      }
      if (c === 47) {
        i++;
        while (i < n && !WS.has(src.charCodeAt(i)) && !DELIM.has(src.charCodeAt(i))) i++;
        push({ t: 'name', v: src.slice(tokStart + 1, i).replace(/#([0-9a-fA-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16))), start: tokStart, end: i });
        continue;
      }
      // número ou operador
      while (i < n && !WS.has(src.charCodeAt(i)) && !DELIM.has(src.charCodeAt(i))) i++;
      if (i === tokStart) {
        i++; // delimitador solto ({, }, ) ...)
        continue;
      }
      const word = src.slice(tokStart, i);
      if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(word)) {
        push({ t: 'num', v: parseFloat(word), start: tokStart, end: i });
        continue;
      }
      if (stack.length) {
        push({ t: 'kw', v: word, start: tokStart, end: i });
        continue;
      }
      // operador
      ops.push({ op: word, args, start: argStart < 0 ? tokStart : argStart, end: i });
      args = [];
      argStart = -1;
      if (word === 'BI') {
        // imagem inline: pula até "EI" isolado
        const m = /\sEI(?=[\s]|$)/g;
        m.lastIndex = i;
        const r = m.exec(src);
        const stop = r ? r.index + r[0].length : n;
        ops.push({ op: 'BI-data', args: [], start: i, end: stop });
        i = stop;
      }
    }
    return ops;
  }

  // ---------- Fontes ----------
  function fontInfo(PDFLib, doc, fontDict) {
    const { PDFName, PDFArray, PDFNumber, PDFDict } = PDFLib;
    const get = (d, k) => (d ? d.lookup(PDFName.of(k)) : undefined);
    const num = (o) => (o instanceof PDFNumber ? o.asNumber() : undefined);
    const subtype = String(get(fontDict, 'Subtype') || '').replace('/', '');
    const info = { twoByte: false, widths: new Map(), dw: 1000, scale: 0.001, ok: true };
    if (subtype === 'Type0') {
      const enc = String(get(fontDict, 'Encoding') || '');
      info.twoByte = true;
      if (!/Identity-[HV]/.test(enc)) info.ok = false; // CMap personalizado: códigos de tamanho variável
      const desc = get(fontDict, 'DescendantFonts');
      const cid = desc instanceof PDFArray ? desc.lookup(0) : undefined;
      if (cid instanceof PDFDict) {
        const dw = num(get(cid, 'DW'));
        if (dw !== undefined) info.dw = dw;
        const W = get(cid, 'W');
        if (W instanceof PDFArray) {
          const a = W.asArray().map((o) => doc.context.lookup(o));
          for (let k = 0; k < a.length; ) {
            const first = num(a[k]);
            const nxt = a[k + 1];
            if (nxt instanceof PDFArray) {
              nxt.asArray().forEach((w, j) => info.widths.set(first + j, num(doc.context.lookup(w))));
              k += 2;
            } else {
              const last = num(nxt);
              const w = num(a[k + 2]);
              for (let g = first; g <= last; g++) info.widths.set(g, w);
              k += 3;
            }
          }
        }
      }
      return info;
    }
    if (subtype === 'Type3') {
      const fm = get(fontDict, 'FontMatrix');
      info.scale = fm instanceof PDFArray ? num(fm.lookup(0)) ?? 0.001 : 0.001;
    }
    const first = num(get(fontDict, 'FirstChar')) ?? 0;
    const W = get(fontDict, 'Widths');
    const fd = get(fontDict, 'FontDescriptor');
    info.dw = num(get(fd, 'MissingWidth')) ?? 0;
    if (W instanceof PDFArray) {
      W.asArray().forEach((w, j) => info.widths.set(first + j, num(doc.context.lookup(w)) ?? 0));
    } else {
      // Fonte padrão sem /Widths: usa as métricas das 14 fontes padrão do pdf-lib.
      const base = String(get(fontDict, 'BaseFont') || '').replace('/', '');
      const key = stdName(base);
      if (!key) info.ok = false;
      else info.std = PDFLib.StandardFontEmbedder.for(PDFLib.StandardFonts[key]);
    }
    return info;
  }

  function stdName(base) {
    const b = base.replace(/^[A-Z]{6}\+/, '');
    const bold = /bold/i.test(b),
      it = /italic|oblique/i.test(b);
    if (/courier/i.test(b)) return ['Courier', 'CourierBold', 'CourierOblique', 'CourierBoldOblique'][bold + it * 2];
    if (/times/i.test(b)) return ['TimesRoman', 'TimesRomanBold', 'TimesRomanItalic', 'TimesRomanBoldItalic'][bold + it * 2];
    if (/helvetica|arial/i.test(b)) return ['Helvetica', 'HelveticaBold', 'HelveticaOblique', 'HelveticaBoldOblique'][bold + it * 2];
    if (/symbol/i.test(b)) return 'Symbol';
    if (/zapf/i.test(b)) return 'ZapfDingbats';
    return null;
  }

  function glyphs(bytes, f) {
    const out = [];
    if (f.twoByte) {
      for (let k = 0; k + 1 < bytes.length; k += 2) out.push({ code: (bytes.charCodeAt(k) << 8) | bytes.charCodeAt(k + 1), raw: bytes.substr(k, 2) });
    } else {
      for (let k = 0; k < bytes.length; k++) out.push({ code: bytes.charCodeAt(k), raw: bytes[k] });
    }
    return out;
  }

  function glyphWidth(f, code) {
    if (f.std) {
      try {
        return f.std.widthOfTextAtSize(String.fromCharCode(code), 1000) / 1000;
      } catch (e) {
        return 0.5;
      }
    }
    const w = f.widths.has(code) ? f.widths.get(code) : f.dw;
    return (w || 0) * f.scale;
  }

  const hex = (s) => {
    let o = '';
    for (let k = 0; k < s.length; k++) o += s.charCodeAt(k).toString(16).padStart(2, '0');
    return '<' + o + '>';
  };
  const fmt = (v) => (Math.abs(v) < 1e-6 ? '0' : String(Math.round(v * 1000) / 1000));

  /**
   * regions: [{ x0, x1, y0, y1 }] em coordenadas da página (as mesmas do PDF.js).
   * Devolve quantos glifos foram apagados.
   */
  function redactPage(PDFLib, doc, page, regions) {
    const { PDFName, PDFArray, PDFDict, PDFRawStream, PDFStream, decodePDFRawStream } = PDFLib;
    const node = page.node;
    const contents = node.Contents();
    if (!contents) return 0;
    const streams = contents instanceof PDFArray ? contents.asArray().map((r) => doc.context.lookup(r)) : [contents];
    let src = '';
    for (const s of streams) {
      let bytes;
      if (s instanceof PDFRawStream) bytes = decodePDFRawStream(s).decode();
      else if (s instanceof PDFStream) bytes = s.getContents();
      else continue;
      let chunk = '';
      for (let k = 0; k < bytes.length; k += 8192) chunk += String.fromCharCode.apply(null, bytes.subarray(k, k + 8192));
      src += chunk + '\n';
    }

    const res = node.Resources();
    const fonts = res && res.lookup(PDFName.of('Font'));
    const fontCache = new Map();
    const getFont = (name) => {
      if (fontCache.has(name)) return fontCache.get(name);
      const d = fonts instanceof PDFDict ? fonts.lookup(PDFName.of(name)) : undefined;
      const f = d instanceof PDFDict ? fontInfo(PDFLib, doc, d) : null;
      fontCache.set(name, f);
      return f;
    };
    const inside = (x, y) => regions.some((r) => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1);

    const ops = tokenize(src);
    const edits = []; // { start, end, text }
    let removed = 0;
    let gs = { ctm: ID, tc: 0, tw: 0, th: 1, tl: 0, font: null, fs: 0, rise: 0 };
    const stack = [];
    let tm = ID,
      tlm = ID;
    const nums = (a) => a.map((t) => (t.t === 'num' ? t.v : 0));

    for (const o of ops) {
      const a = o.args;
      switch (o.op) {
        case 'q':
          stack.push({ ...gs });
          break;
        case 'Q':
          if (stack.length) gs = stack.pop();
          break;
        case 'cm':
          gs.ctm = mul(nums(a).slice(0, 6), gs.ctm);
          break;
        case 'BT':
          tm = tlm = ID;
          break;
        case 'Tc':
          gs.tc = nums(a)[0];
          break;
        case 'Tw':
          gs.tw = nums(a)[0];
          break;
        case 'Tz':
          gs.th = nums(a)[0] / 100;
          break;
        case 'TL':
          gs.tl = nums(a)[0];
          break;
        case 'Ts':
          gs.rise = nums(a)[0];
          break;
        case 'Tf':
          gs.font = a[0] && a[0].t === 'name' ? a[0].v : null;
          gs.fs = nums(a)[1];
          break;
        case 'Td':
        case 'TD': {
          const [tx, ty] = nums(a);
          if (o.op === 'TD') gs.tl = -ty;
          tlm = mul([1, 0, 0, 1, tx, ty], tlm);
          tm = tlm;
          break;
        }
        case 'Tm':
          tm = tlm = nums(a).slice(0, 6);
          break;
        case 'T*':
          tlm = mul([1, 0, 0, 1, 0, -gs.tl], tlm);
          tm = tlm;
          break;
        case 'Tj':
        case 'TJ':
        case "'":
        case '"': {
          let prefix = '';
          if (o.op === '"') {
            const [aw, ac] = nums(a);
            gs.tw = aw;
            gs.tc = ac;
            prefix = `${fmt(aw)} Tw ${fmt(ac)} Tc T* `;
          } else if (o.op === "'") prefix = 'T* ';
          if (o.op === "'" || o.op === '"') {
            tlm = mul([1, 0, 0, 1, 0, -gs.tl], tlm);
            tm = tlm;
          }
          const f = gs.font ? getFont(gs.font) : null;
          let items;
          if (o.op === 'TJ') items = a[0] && a[0].t === 'arr' ? a[0].items : [];
          else items = a.filter((t) => t.t === 'str').slice(-1);
          const unit = gs.fs * gs.th;
          if (!f || !f.ok || !unit) {
            // sem métrica confiável: só acompanha a posição como dá
            break;
          }
          const out = [];
          let pend = 0; // ajuste numérico acumulado (unidades de TJ)
          let run = '';
          let changed = false;
          const flushRun = () => {
            if (run) {
              if (pend) out.push(fmt(pend));
              pend = 0;
              out.push(hex(run));
              run = '';
            }
          };
          for (const it of items) {
            if (it.t === 'num') {
              flushRun();
              pend += it.v;
              const tx = (-it.v / 1000) * unit;
              tm = mul([1, 0, 0, 1, tx, 0], tm);
              continue;
            }
            if (it.t !== 'str') continue;
            for (const g of glyphs(it.v, f)) {
              const w0 = glyphWidth(f, g.code);
              const space = !f.twoByte && g.code === 32 ? gs.tw : 0;
              const tx = (w0 * gs.fs + gs.tc + space) * gs.th;
              const m = mul(tm, gs.ctm);
              const [cx, cy] = apply(m, (w0 * gs.fs * gs.th) / 2, gs.rise);
              if (inside(cx, cy)) {
                flushRun();
                pend += (-tx * 1000) / unit;
                changed = true;
                removed++;
              } else {
                if (pend && !run) {
                  out.push(fmt(pend));
                  pend = 0;
                }
                run += g.raw;
              }
              tm = mul([1, 0, 0, 1, tx, 0], tm);
            }
          }
          flushRun();
          if (pend) out.push(fmt(pend));
          if (changed) edits.push({ start: o.start, end: o.end, text: `${prefix}[${out.join(' ')}] TJ` });
          break;
        }
      }
    }
    if (!edits.length) return 0;

    let res2 = '';
    let pos = 0;
    for (const e of edits) {
      res2 += src.slice(pos, e.start) + e.text;
      pos = e.end;
    }
    res2 += src.slice(pos);
    const bytes = new Uint8Array(res2.length);
    for (let k = 0; k < res2.length; k++) bytes[k] = res2.charCodeAt(k) & 255;
    const stream = doc.context.flateStream(bytes);
    node.set(PDFName.of('Contents'), doc.context.register(stream));
    return removed;
  }

  const api = { redactPage, tokenize };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Apagar = api;
})(typeof self !== 'undefined' ? self : this);
