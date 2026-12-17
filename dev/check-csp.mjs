#!/usr/bin/env node
// Fails if the meta Content-Security-Policy in any HTML file has been weakened.
// Usage: node check-csp.mjs <app-dir>   (default: current directory)
//
// Two layers:
//  1. Generic weakening rules that must never be broken (unsafe-*, wildcards, schemes, data:, blob:).
//  2. An exact baseline: every directive must match BASELINE below. Changing the policy therefore
//     means changing this file too, so any policy change is visible in review.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

// The approved policy while there is no backend. connect-src stays 'none' until a backend is approved;
// then replace 'none' with the single exact API origin (https://api.example...), never a wildcard.
const BASELINE = {
  'default-src': ["'none'"],
  'script-src': ["'self'"],
  'style-src': ["'self'"],
  'font-src': ["'self'"],
  // blob: lets the practice app preview a board photo held in memory (URL.createObjectURL). img-src only.
  'img-src': ["'self'", 'blob:'],
  'manifest-src': ["'self'"],
  'worker-src': ["'self'"],
  'connect-src': ["'none'"],
  'form-action': ["'none'"],
  'base-uri': ["'none'"],
  'object-src': ["'none'"],
};

const BANNED_TOKENS = [
  "'unsafe-inline'", "'unsafe-eval'", "'unsafe-hashes'", "'wasm-unsafe-eval'",
  "'strict-dynamic'", "'inline-speculation-rules'", "'report-sample'",
];
// blob: is banned everywhere except img-src (see BLOB_ALLOWED_IN).
const BLOB_ALLOWED_IN = new Set(['img-src']);
const BANNED_SCHEMES = ['data:', 'blob:', 'filesystem:', 'http:', 'https:', 'ws:', 'wss:', 'mediastream:'];

const root = process.argv[2] || '.';
const errors = [];
const fail = (file, msg) => errors.push(`${file}: ${msg}`);

function htmlFiles(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.')) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...htmlFiles(p));
    else if (/\.html?$/i.test(name)) out.push(p);
  }
  return out;
}

function decode(s) {
  return s.replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&');
}

// Find <meta http-equiv="Content-Security-Policy" content="..."> in any attribute order.
function metaCsps(html) {
  const found = [];
  for (const tag of html.match(/<meta\b[^>]*>/gis) || []) {
    const attrs = {};
    for (const m of tag.matchAll(/([a-z-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)) {
      attrs[m[1].toLowerCase()] = decode(m[2] ?? m[3] ?? m[4] ?? '');
    }
    const he = (attrs['http-equiv'] || '').toLowerCase();
    if (he === 'content-security-policy') found.push(attrs.content ?? '');
    if (he === 'content-security-policy-report-only') found.push({ reportOnly: attrs.content ?? '' });
  }
  return found;
}

function parse(policy) {
  const map = new Map();
  for (const part of policy.split(';')) {
    const [name, ...values] = part.trim().split(/\s+/).filter(Boolean);
    if (!name) continue;
    const key = name.toLowerCase();
    if (map.has(key)) return { duplicate: key };
    map.set(key, values);
  }
  return { map };
}

const files = htmlFiles(root);
if (files.length === 0) fail(root, 'no HTML files found');

for (const abs of files) {
  const file = relative(root, abs) || abs;
  const html = readFileSync(abs, 'utf8');
  const csps = metaCsps(html);

  if (csps.some((c) => typeof c === 'object')) fail(file, 'report-only CSP found: it enforces nothing, use the enforcing header');
  const enforcing = csps.filter((c) => typeof c === 'string');
  if (enforcing.length === 0) { fail(file, 'no meta Content-Security-Policy'); continue; }
  if (enforcing.length > 1) fail(file, `found ${enforcing.length} CSP meta tags; keep exactly one`);

  const policy = enforcing[0];
  // The meta must come before any script, style or link so it covers them.
  const metaAt = html.search(/<meta\b[^>]*http-equiv\s*=\s*["']?content-security-policy["']?/i);
  const firstRes = html.search(/<(script|link|style)\b/i);
  if (firstRes !== -1 && metaAt > firstRes) fail(file, 'CSP meta must appear before the first <script>, <link> or <style>');

  const lower = policy.toLowerCase();
  for (const t of BANNED_TOKENS) if (lower.includes(t)) fail(file, `banned source ${t}`);
  const tokens = lower.split(/[\s;]+/).filter(Boolean);
  for (const t of tokens) {
    if (t === 'blob:') continue; // checked per directive below
    if (t.includes('*')) fail(file, `wildcard source "${t}"`);
    if (BANNED_SCHEMES.includes(t)) fail(file, `bare scheme source "${t}" allows any host`);
    if (t.startsWith("'nonce-") || t.startsWith("'sha")) fail(file, `hash/nonce source "${t}" is not in the baseline; inline code is not allowed`);
  }

  const { map, duplicate } = parse(policy);
  if (duplicate) { fail(file, `directive ${duplicate} appears twice (browsers ignore the second)`); continue; }
  for (const [dir, srcs] of map) {
    if ([...srcs].some((s) => s.toLowerCase() === 'blob:') && !BLOB_ALLOWED_IN.has(dir)) {
      fail(file, `blob: is only allowed in img-src, found in ${dir}`);
    }
  }

  for (const [dir, want] of Object.entries(BASELINE)) {
    const got = map.get(dir);
    if (!got) { fail(file, `missing directive ${dir}`); continue; }
    const g = [...got].map((s) => s.toLowerCase()).sort().join(' ');
    const w = [...want].sort().join(' ');
    if (g !== w) fail(file, `${dir} is "${got.join(' ')}" but the approved baseline is "${want.join(' ')}"`);
  }
  for (const dir of map.keys()) {
    if (!(dir in BASELINE)) fail(file, `unexpected directive ${dir}: add it to BASELINE in check-csp.mjs with security review`);
  }

  // Inline code would need 'unsafe-inline'. Catch it at source, not only at runtime.
  if (/<script\b(?![^>]*\bsrc\s*=)[^>]*>/i.test(html)) fail(file, 'inline <script> without src');
  if (/<style\b/i.test(html)) fail(file, 'inline <style> block');
  if (/\son[a-z]+\s*=/i.test(html.replace(/<meta\b[^>]*>/gi, ''))) fail(file, 'inline event handler attribute (on...=)');
  if (/\sstyle\s*=/i.test(html)) fail(file, 'inline style attribute');
  if (/javascript:/i.test(html)) fail(file, 'javascript: URL');
  // Any absolute http(s) URL in a src/href would be a cross-origin load.
  for (const m of html.matchAll(/\s(?:src|href)\s*=\s*["']?(https?:)?\/\/[^"'\s>]+/gi)) fail(file, `absolute URL in markup: ${m[0].trim()}`);

  if (!/<meta\b[^>]*name\s*=\s*["']?referrer["']?[^>]*content\s*=\s*["']?no-referrer/i.test(html)) {
    fail(file, 'missing <meta name="referrer" content="no-referrer">');
  }
}

if (errors.length) {
  console.error(`CSP check FAILED (${errors.length}):\n  - ${errors.join('\n  - ')}`);
  process.exit(1);
}
console.log(`CSP check passed for ${files.length} HTML file(s).`);
