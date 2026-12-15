/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * Dependency-free, CSP-safe declarative template and branching engine for HVPgg cartridges.
 *
 * Uses {{@ ... }} delimiters so templates never collide with:
 * - Bash variables (${VAR}) or Bash conditionals ([[ ... ]])
 * - Helm / Go templates ({{ .Values.foo }})
 * - XML tags (<...>) or YAML syntax
 */

import * as yaml from 'js-yaml';

export type TemplateScope = Record<string, unknown>;

export interface RenderTemplateOptions {
  fragments?: Record<string, string>;
  includeStack?: string[];
}

/* ==============================================================================
 * 1. Path Resolution & Filters
 * ============================================================================== */

export function resolvePath(scope: TemplateScope, pathExpr: string): unknown {
  const trimmed = pathExpr.trim();
  if (!trimmed) return undefined;
  if (trimmed === 'true') return true;
  if (trimmed === 'false') return false;
  if (trimmed === 'null') return null;

  const parts = trimmed.split('.');
  let current: unknown = scope;
  for (const part of parts) {
    if (current === null || current === undefined) return undefined;
    if (typeof current === 'object') {
      current = (current as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return current;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function quoteShell(str: string): string {
  return `'${str.replace(/'/g, `'\\''`)}'`;
}

function formatYamlScalar(val: unknown): string {
  if (val === null || val === undefined) return '""';
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  const dumped = yaml.dump(String(val), { lineWidth: -1 }).trim();
  return dumped;
}

export function applyFilter(value: unknown, filterExpr: string): unknown {
  const trimmed = filterExpr.trim();
  const str = value === null || value === undefined ? '' : String(value);

  switch (trimmed) {
    case 'upper':
      return str.toUpperCase();
    case 'lower':
      return str.toLowerCase();
    case 'trim':
      return str.trim();
    case 'shellQuote':
      return quoteShell(str);
    case 'xmlEscape':
      return escapeXml(str);
    case 'urlEncode':
      return encodeURIComponent(str);
    case 'json':
      return JSON.stringify(value);
    case 'jsonPretty':
      return JSON.stringify(value, null, 2);
    case 'yamlScalar':
      return formatYamlScalar(value);
    default: {
      if (trimmed.startsWith('default:')) {
        const fallback = trimmed.slice('default:'.length).trim().replace(/^['"]|['"]$/g, '');
        return value === undefined || value === null || value === '' ? fallback : value;
      }
      throw new Error(`Unknown cartridge template filter: "${trimmed}"`);
    }
  }
}

function evaluateValueExpression(expr: string, scope: TemplateScope): unknown {
  // Split on top-level | filters (ignoring | inside quotes)
  const segments: string[] = [];
  let current = '';
  let quote: '"' | "'" | null = null;

  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    if (quote) {
      current += ch;
      if (ch === quote && expr[i - 1] !== '\\') quote = null;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      current += ch;
    } else if (ch === '|' && expr[i + 1] !== '|' && expr[i - 1] !== '|') {
      segments.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) segments.push(current.trim());

  if (segments.length === 0) return '';

  const baseExpr = segments[0];
  let value: unknown;

  if (
    (baseExpr.startsWith('"') && baseExpr.endsWith('"')) ||
    (baseExpr.startsWith("'") && baseExpr.endsWith("'"))
  ) {
    value = baseExpr.slice(1, -1);
  } else if (/^-?\d+(\.\d+)?$/.test(baseExpr)) {
    value = Number(baseExpr);
  } else {
    value = resolvePath(scope, baseExpr);
  }

  for (let i = 1; i < segments.length; i++) {
    value = applyFilter(value, segments[i]);
  }

  return value;
}

/* ==============================================================================
 * 2. Safe Recursive-Descent Condition Evaluator (No eval / No new Function)
 * ============================================================================== */

type CondToken =
  | { type: 'op'; value: '&&' | '||' | '==' | '!=' | '!' | 'in' }
  | { type: 'paren'; value: '(' | ')' | '[' | ']' | ',' }
  | { type: 'string'; value: string }
  | { type: 'number'; value: number }
  | { type: 'boolean'; value: boolean }
  | { type: 'null'; value: null }
  | { type: 'ident'; value: string };

function tokenizeCondition(input: string): CondToken[] {
  const tokens: CondToken[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    if (input.startsWith('&&', i) || input.startsWith('||', i) || input.startsWith('==', i) || input.startsWith('!=', i)) {
      tokens.push({ type: 'op', value: input.slice(i, i + 2) as '&&' | '||' | '==' | '!=' });
      i += 2;
      continue;
    }

    if (ch === '!') {
      tokens.push({ type: 'op', value: '!' });
      i++;
      continue;
    }

    if (ch === '(' || ch === ')' || ch === '[' || ch === ']' || ch === ',') {
      tokens.push({ type: 'paren', value: ch });
      i++;
      continue;
    }

    if (ch === '"' || ch === "'") {
      const quote = ch;
      i++;
      let str = '';
      while (i < input.length && input[i] !== quote) {
        if (input[i] === '\\' && i + 1 < input.length) {
          i++;
        }
        str += input[i];
        i++;
      }
      if (i >= input.length) {
        throw new Error(`Unterminated string literal in condition: "${input}"`);
      }
      i++;
      tokens.push({ type: 'string', value: str });
      continue;
    }

    if (/[0-9-]/.test(ch)) {
      let numStr = ch;
      i++;
      while (i < input.length && /[0-9.]/.test(input[i])) {
        numStr += input[i];
        i++;
      }
      tokens.push({ type: 'number', value: Number(numStr) });
      continue;
    }

    if (/[A-Za-z_@]/.test(ch)) {
      let ident = ch;
      i++;
      while (i < input.length && /[A-Za-z0-9_.@-]/.test(input[i])) {
        ident += input[i];
        i++;
      }
      if (ident === 'true') tokens.push({ type: 'boolean', value: true });
      else if (ident === 'false') tokens.push({ type: 'boolean', value: false });
      else if (ident === 'null') tokens.push({ type: 'null', value: null });
      else if (ident === 'in') tokens.push({ type: 'op', value: 'in' });
      else tokens.push({ type: 'ident', value: ident });
      continue;
    }

    throw new Error(`Unexpected character "${ch}" in condition: "${input}"`);
  }

  return tokens;
}

export function evaluateCondition(input: string, scope: TemplateScope): boolean {
  const tokens = tokenizeCondition(input);
  let pos = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseOr(): unknown {
    let left = parseAnd();
    while (peek()?.type === 'op' && peek()?.value === '||') {
      consume();
      const right = parseAnd();
      left = Boolean(left) || Boolean(right);
    }
    return left;
  }

  function parseAnd(): unknown {
    let left = parseComparison();
    while (peek()?.type === 'op' && peek()?.value === '&&') {
      consume();
      const right = parseComparison();
      left = Boolean(left) && Boolean(right);
    }
    return left;
  }

  function parseComparison(): unknown {
    let left = parseUnary();
    const next = peek();
    if (next?.type === 'op' && (next.value === '==' || next.value === '!=' || next.value === 'in')) {
      consume();
      const right = parseUnary();
      if (next.value === '==') return left === right;
      if (next.value === '!=') return left !== right;
      if (next.value === 'in') {
        return Array.isArray(right) ? right.includes(left) : false;
      }
    }
    return left;
  }

  function parseUnary(): unknown {
    if (peek()?.type === 'op' && peek()?.value === '!') {
      consume();
      return !Boolean(parseUnary());
    }
    return parsePrimary();
  }

  function parsePrimary(): unknown {
    const tok = peek();
    if (!tok) {
      throw new Error(`Unexpected end of condition expression: "${input}"`);
    }

    if (tok.type === 'paren' && tok.value === '(') {
      consume();
      const val = parseOr();
      const closing = consume();
      if (!closing || closing.type !== 'paren' || closing.value !== ')') {
        throw new Error(`Expected closing ")" in condition: "${input}"`);
      }
      return val;
    }

    if (tok.type === 'paren' && tok.value === '[') {
      consume();
      const arr: unknown[] = [];
      while (peek() && !(peek()?.type === 'paren' && peek()?.value === ']')) {
        arr.push(parseOr());
        if (peek()?.type === 'paren' && peek()?.value === ',') {
          consume();
        } else {
          break;
        }
      }
      const closing = consume();
      if (!closing || closing.type !== 'paren' || closing.value !== ']') {
        throw new Error(`Expected closing "]" in condition: "${input}"`);
      }
      return arr;
    }

    if (tok.type === 'string' || tok.type === 'number' || tok.type === 'boolean' || tok.type === 'null') {
      consume();
      return tok.value;
    }

    if (tok.type === 'ident') {
      consume();
      return resolvePath(scope, tok.value);
    }

    throw new Error(`Unexpected token in condition "${input}": ${JSON.stringify(tok)}`);
  }

  const result = parseOr();
  if (pos < tokens.length) {
    throw new Error(`Unexpected trailing tokens in condition: "${input}"`);
  }
  return Boolean(result);
}

/* ==============================================================================
 * 3. Template Parser & AST Renderer ({{@ ... }})
 * ============================================================================== */

type TemplateToken =
  | { kind: 'text'; text: string }
  | { kind: 'var'; expr: string }
  | { kind: 'include'; path: string; standalone: boolean }
  | { kind: 'if'; condition: string }
  | { kind: 'elif'; condition: string }
  | { kind: 'else' }
  | { kind: 'endif' }
  | { kind: 'each'; listExpr: string; itemName: string }
  | { kind: 'endeach' };

type AstNode =
  | { kind: 'text'; text: string }
  | { kind: 'var'; expr: string }
  | { kind: 'include'; path: string; standalone: boolean }
  | {
      kind: 'if';
      branches: Array<{ condition: string | null; body: AstNode[] }>;
    }
  | { kind: 'each'; listExpr: string; itemName: string; body: AstNode[] };

const CONTROL_TAG_PREFIXES = ['if ', 'elif ', 'else', '/if', 'each ', '/each', 'include '];

function isControlTagContent(inner: string): boolean {
  const trimmed = inner.trim();
  return CONTROL_TAG_PREFIXES.some((prefix) =>
    prefix.endsWith(' ') ? trimmed.startsWith(prefix) : trimmed === prefix
  );
}

function tokenizeTemplate(template: string): TemplateToken[] {
  const rawTokens: Array<{ kind: 'text'; text: string } | { kind: 'tag'; inner: string }> = [];
  const openDelim = '{{@';
  const closeDelim = '}}';
  let cursor = 0;

  while (cursor < template.length) {
    const start = template.indexOf(openDelim, cursor);
    if (start === -1) {
      if (cursor < template.length) {
        rawTokens.push({ kind: 'text', text: template.slice(cursor) });
      }
      break;
    }
    if (start > cursor) {
      rawTokens.push({ kind: 'text', text: template.slice(cursor, start) });
    }
    const end = template.indexOf(closeDelim, start + openDelim.length);
    if (end === -1) {
      throw new Error(`Unclosed template tag starting at offset ${start}`);
    }
    const inner = template.slice(start + openDelim.length, end).trim();
    rawTokens.push({ kind: 'tag', inner });
    cursor = end + closeDelim.length;
  }

  // Strip standalone line whitespace + trailing newline around control tags
  for (let i = 0; i < rawTokens.length; i++) {
    const tok = rawTokens[i];
    if (tok.kind !== 'tag' || !isControlTagContent(tok.inner)) continue;

    const prev = i > 0 ? rawTokens[i - 1] : null;
    const next = i + 1 < rawTokens.length ? rawTokens[i + 1] : null;

    const prevEndsLineStart =
      !prev ||
      (prev.kind === 'text' && /(?:^|\r?\n)[ \t]*$/.test(prev.text));
    const nextStartsWithNewline =
      !next ||
      (next.kind === 'text' && /^[ \t]*\r?\n/.test(next.text));

    if (prevEndsLineStart && nextStartsWithNewline) {
      if (prev && prev.kind === 'text') {
        prev.text = prev.text.replace(/[ \t]*$/, '');
      }
      if (next && next.kind === 'text') {
        next.text = next.text.replace(/^[ \t]*\r?\n/, '');
      }
    }
  }

  const tokens: TemplateToken[] = [];
  for (let i = 0; i < rawTokens.length; i++) {
    const tok = rawTokens[i];
    if (tok.kind === 'text') {
      if (tok.text.length > 0) tokens.push(tok);
      continue;
    }

    const inner = tok.inner;
    if (inner.startsWith('if ')) {
      tokens.push({ kind: 'if', condition: inner.slice(3).trim() });
    } else if (inner.startsWith('elif ')) {
      tokens.push({ kind: 'elif', condition: inner.slice(5).trim() });
    } else if (inner === 'else') {
      tokens.push({ kind: 'else' });
    } else if (inner === '/if') {
      tokens.push({ kind: 'endif' });
    } else if (inner.startsWith('each ')) {
      const rest = inner.slice(5).trim();
      const asMatch = rest.match(/^(.+?)\s+as\s+([A-Za-z_][A-Za-z0-9_]*)$/);
      if (asMatch) {
        tokens.push({ kind: 'each', listExpr: asMatch[1].trim(), itemName: asMatch[2] });
      } else {
        tokens.push({ kind: 'each', listExpr: rest, itemName: 'item' });
      }
    } else if (inner === '/each') {
      tokens.push({ kind: 'endeach' });
    } else if (inner.startsWith('include ')) {
      const rawPath = inner.slice(8).trim().replace(/^['"]|['"]$/g, '');
      tokens.push({ kind: 'include', path: rawPath, standalone: true });
    } else {
      tokens.push({ kind: 'var', expr: inner });
    }
  }

  return tokens;
}

function buildAst(tokens: TemplateToken[]): AstNode[] {
  let pos = 0;

  function parseUntil(stopKinds: string[]): { nodes: AstNode[]; stopToken?: TemplateToken } {
    const nodes: AstNode[] = [];

    while (pos < tokens.length) {
      const tok = tokens[pos];
      if (stopKinds.includes(tok.kind)) {
        return { nodes, stopToken: tok };
      }
      pos++;

      if (tok.kind === 'text') {
        nodes.push({ kind: 'text', text: tok.text });
      } else if (tok.kind === 'var') {
        nodes.push({ kind: 'var', expr: tok.expr });
      } else if (tok.kind === 'include') {
        nodes.push({ kind: 'include', path: tok.path, standalone: tok.standalone });
      } else if (tok.kind === 'if') {
        const branches: Array<{ condition: string | null; body: AstNode[] }> = [];
        let currentCond: string | null = tok.condition;

        while (true) {
          const { nodes: body, stopToken } = parseUntil(['elif', 'else', 'endif']);
          branches.push({ condition: currentCond, body });

          if (!stopToken) {
            throw new Error(`Unclosed {{@if ${tok.condition}}} block`);
          }
          pos++;
          if (stopToken.kind === 'endif') {
            break;
          } else if (stopToken.kind === 'elif') {
            if (currentCond === null) {
              throw new Error('Unexpected {{@elif}} after {{@else}}');
            }
            currentCond = stopToken.condition;
          } else if (stopToken.kind === 'else') {
            if (currentCond === null) {
              throw new Error('Duplicate {{@else}} in {{@if}} block');
            }
            currentCond = null;
          }
        }
        nodes.push({ kind: 'if', branches });
      } else if (tok.kind === 'each') {
        const { nodes: body, stopToken } = parseUntil(['endeach']);
        if (!stopToken || stopToken.kind !== 'endeach') {
          throw new Error(`Unclosed {{@each ${tok.listExpr}}} block`);
        }
        pos++;
        nodes.push({ kind: 'each', listExpr: tok.listExpr, itemName: tok.itemName, body });
      } else {
        throw new Error(`Unexpected control tag "${tok.kind}" outside enclosing block`);
      }
    }

    return { nodes };
  }

  const { nodes, stopToken } = parseUntil([]);
  if (stopToken) {
    throw new Error(`Unexpected closing tag "${stopToken.kind}"`);
  }
  return nodes;
}

function renderAst(
  nodes: AstNode[],
  scope: TemplateScope,
  options: RenderTemplateOptions
): string {
  let out = '';

  for (const node of nodes) {
    switch (node.kind) {
      case 'text':
        out += node.text;
        break;
      case 'var': {
        const val = evaluateValueExpression(node.expr, scope);
        out += val === undefined || val === null ? '' : String(val);
        break;
      }
      case 'include': {
        const fragments = options.fragments || {};
        const normalizedPath = node.path.replace(/^\.\//, '');
        const fragmentText =
          fragments[normalizedPath] ??
          fragments[`fragments/${normalizedPath}`];
        if (fragmentText === undefined) {
          throw new Error(`Missing included cartridge fragment: "${node.path}"`);
        }
        const stack = options.includeStack || [];
        if (stack.includes(normalizedPath) || stack.length > 16) {
          throw new Error(`Circular or excessive cartridge fragment include: "${node.path}"`);
        }
        const renderedFrag = renderCartridgeTemplate(fragmentText, scope, {
          fragments,
          includeStack: [...stack, normalizedPath],
        });
        out +=
          node.standalone && renderedFrag.length > 0 && !renderedFrag.endsWith('\n')
            ? `${renderedFrag}\n`
            : renderedFrag;
        break;
      }
      case 'if': {
        for (const branch of node.branches) {
          if (branch.condition === null || evaluateCondition(branch.condition, scope)) {
            out += renderAst(branch.body, scope, options);
            break;
          }
        }
        break;
      }
      case 'each': {
        const listVal = resolvePath(scope, node.listExpr);
        if (Array.isArray(listVal)) {
          for (let idx = 0; idx < listVal.length; idx++) {
            const childScope: TemplateScope = {
              ...scope,
              [node.itemName]: listVal[idx],
              '@index': idx,
              '@first': idx === 0,
              '@last': idx === listVal.length - 1,
            };
            out += renderAst(node.body, childScope, options);
          }
        }
        break;
      }
    }
  }

  return out;
}

export function renderCartridgeTemplate(
  template: string,
  scope: TemplateScope,
  options: RenderTemplateOptions = {}
): string {
  const tokens = tokenizeTemplate(template);
  const ast = buildAst(tokens);
  return renderAst(ast, scope, options);
}
