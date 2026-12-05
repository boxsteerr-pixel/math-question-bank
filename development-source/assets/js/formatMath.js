import {displayQuestionOverrides} from './formulaDisplayOverrides.js';

const escapeHtml = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const superscriptDigits = {'⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9'};
const normalizeSuperscripts = value => String(value ?? '').replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, run => `^${[...run].map(char => superscriptDigits[char]).join('')}`);

export function normalizeMathInput(value) {
  let s = String(value ?? '').replace(/[−－]/g, '-').replace(/[＋]/g, '+').replace(/×/g, '*').replace(/[÷／⁄]/g, '/');
  s = s.replace(/[０-９]/g, char => String.fromCharCode(char.charCodeAt(0) - 0xFEE0));
  s = normalizeSuperscripts(s);
  return s.replace(/[［【{]/g, '(').replace(/[］】}]/g, ')');
}

function normalizeDisplay(value) {
  let s = String(value ?? '').replace(/[−－]/g, '-').replace(/[＋]/g, '+').replace(/＝/g, '=').replace(/×/g, '*');
  s = normalizeSuperscripts(s);
  return s;
}

const fraction = (numerator, denominator) =>
  `<span class="math-fraction"><span class="math-numerator">${numerator}</span><span class="math-denominator">${denominator}</span></span>`;

class MathParser {
  constructor(source) {
    this.tokens = [];
    const pattern = /\d+(?:\.\d+)?|[A-Za-z]|[π□又]|_{2,}|[…±·≠≤≥÷]|[+\-*/^()\[\]{}=|]/y;
    let cursor = 0;
    while (cursor < source.length) {
      if (/\s/.test(source[cursor])) { cursor++; continue; }
      pattern.lastIndex = cursor;
      const match = pattern.exec(source);
      if (!match) throw new Error(`unsupported character at ${cursor}`);
      this.tokens.push({value: match[0], type: this.tokenType(match[0])});
      cursor = pattern.lastIndex;
    }
    this.index = 0;
  }

  tokenType(value) {
    if (/^\d/.test(value)) return 'number';
    if (/^[A-Za-z]$/.test(value)) return 'letter';
    if (value === 'π' || value === '□' || /^_+$/.test(value) || /^[…±·≠≤≥]$/.test(value)) return 'atom';
    return 'operator';
  }

  peek() { return this.tokens[this.index]; }
  consume() { return this.tokens[this.index++]; }
  eof() { return this.index >= this.tokens.length; }

  startsFactor() {
    const token = this.peek();
    if (!token) return false;
    return token.type === 'number' || token.type === 'letter' || token.type === 'atom' ||
      ['(', '[', '{', '|'].includes(token.value);
  }

  expression(stops = new Set()) {
    if (this.peek() && stops.has(this.peek().value)) return '';
    let html = this.term(stops);
    while (this.peek() && ['+', '-', '='].includes(this.peek().value)) {
      const op = this.consume().value;
      const shown = op === '-' ? '−' : op;
      if (!this.peek() || stops.has(this.peek().value)) { html += ` ${shown} `; break; }
      html += ` ${shown} ` + this.term(stops);
    }
    return html;
  }

  term(stops) {
    let html = this.unary(stops);
    while (this.peek()) {
      const token = this.peek();
      if (stops.has(token.value)) break;
      if (token.value === '*') {
        this.consume();
        html += ' × ' + this.unary(stops);
      } else if (token.value === '/') {
        this.consume();
        // '/' expresses a fraction: render as a standard stacked fraction with the
        // confirmed numerator/denominator ranges (binds exactly the next factor).
        html = fraction(html, this.unary(stops));
      } else if (token.value === '÷') {
        this.consume();
        // Notation fidelity: the source used the ÷ operator, so the display keeps ÷
        // inline (a÷b·c stays a ÷ b·c); it must NOT be converted to a stacked fraction.
        html += ' ÷ ' + this.unary(stops);
      } else if (this.startsFactor()) {
        html += this.unary(stops);
      } else break;
    }
    return html;
  }


  unary(stops) {
    const token = this.peek();
    if (token && (token.value === '+' || token.value === '-')) {
      this.consume();
      return (token.value === '-' ? '−' : '+') + this.unary(stops);
    }
    return this.power(stops);
  }

  power(stops) {
    let html = this.atom(stops);
    if (this.peek()?.value === '^') {
      this.consume();
      html += `<sup class="math-exponent">${this.exponent()}</sup>`;
    }
    return html;
  }

  exponent() {
    const token = this.peek();
    if (!token) throw new Error('missing exponent');
    if (['(', '[', '{'].includes(token.value)) return this.group(this.consume().value);
    let sign = '';
    if (token.value === '+' || token.value === '-') {
      sign = this.consume().value === '-' ? '−' : '+';
    }
    const base = this.peek();
    if (!base || !['number', 'letter', 'atom'].includes(base.type)) throw new Error('unsupported exponent');
    this.consume();
    return sign + escapeHtml(base.value);
  }

  group(open) {
    const close = {'(': ')', '[': ']', '{': '}'}[open];
    const inner = this.expression(new Set([close]));
    if (this.peek()?.value === close) {
      this.consume();
      return escapeHtml(open) + inner + escapeHtml(close);
    }
    return escapeHtml(open) + inner;
  }

  mixedNumber(numberToken) {
    const saved = this.index;
    let cursor = this.index;
    if (this.tokens[cursor]?.value === '又') cursor++;
    if (this.tokens[cursor]?.type !== 'number') { this.index = saved; return escapeHtml(numberToken.value); }
    const numerator = this.tokens[cursor++].value;
    if (this.tokens[cursor]?.value !== '/') { this.index = saved; return escapeHtml(numberToken.value); }
    cursor++;
    const denominator = this.tokens[cursor];
    if (denominator?.type !== 'number') { this.index = saved; return escapeHtml(numberToken.value); }
    this.index = cursor + 1;
    return `<span class="math-mixed">${escapeHtml(numberToken.value)}${fraction(escapeHtml(numerator), escapeHtml(denominator.value))}</span>`;
  }

  atom(stops) {
    const token = this.consume();
    if (!token) throw new Error('missing operand');
    if (token.type === 'number') return this.mixedNumber(token);
    if (token.type === 'letter' || token.type === 'atom') return escapeHtml(token.value);
    if ([')', ']', '}'].includes(token.value)) return escapeHtml(token.value);
    if (token.value === '=') return ' = ';
    if (['(', '[', '{'].includes(token.value)) return this.group(token.value);
    if (token.value === '|') {
      const inner = this.expression(new Set(['|']));
      if (this.peek()?.value !== '|') throw new Error('unclosed absolute value');
      this.consume();
      return `|${inner}|`;
    }
    throw new Error(`unsupported token ${token.value}`);
  }
}

function renderMathSegment(source) {
  const trimmed = source.trim();
  if (trimmed === '/') return ' / ';
  if (trimmed === '*') return ' × ';
  if (trimmed === '+' || trimmed === '-' || trimmed === '=') return ` ${trimmed === '-' ? '−' : trimmed} `;
  try {
    const parser = new MathParser(source);
    let html = parser.expression();
    while (parser.peek() && [')', ']', '}'].includes(parser.peek().value)) html += escapeHtml(parser.consume().value);
    if (!parser.eof()) throw new Error('trailing tokens');
    return `<span class="math-rendered" role="math" aria-label="${escapeHtml(source)}">${html}</span>`;
  } catch (error) {
    return `<span class="math-unresolved" data-reason="${escapeHtml(error.message)}">${escapeHtml(source)}</span><small class="math-fallback-label">（原始输入，待核对）</small>`;
  }
}

const mathChar = /[0-9A-Za-zπ□又…±·≠≤≥÷+\-*/^()\[\]{}=|._]/;
const bridgeSpace = char => char === ' ' || char === '\t' || char === '\u00a0';

export function formatMath(value) {
  const source = normalizeDisplay(value);
  let output = '', offset = 0, index = 0;
  while (index < source.length) {
    if (!mathChar.test(source[index])) { index++; continue; }
    const start = index;
    let end = index;
    while (end < source.length) {
      if (mathChar.test(source[end])) { end++; continue; }
      if (bridgeSpace(source[end]) && end > start && end + 1 < source.length && mathChar.test(source[end + 1])) { end++; continue; }
      break;
    }
    output += escapeHtml(source.slice(offset, start));
    output += renderMathSegment(source.slice(start, end));
    offset = end;
    index = end;
  }
  return (output + escapeHtml(source.slice(offset))).replace(/\s+/g, ' ').trim();
}

export const questionText = q => {
  const override = q?.id && displayQuestionOverrides[q.id];
  return override || q?.displayQuestion || q?.question || (typeof q?.mathVerification?.expression === 'string' ? '计算 ' + q.mathVerification.expression : '题目内容暂不可用，请联系家长');
};
export const displayClass = s => s.length > 92 ? 'math-long' : s.length > 48 ? 'math-medium' : 'math-short';
