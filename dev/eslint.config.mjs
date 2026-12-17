// ESLint flat config for the Handover client (app.js, sw.js).
// Purpose: catch bugs and block code patterns that would weaken the security model:
// no eval, no network calls from the page, no browser storage, no HTML sinks beyond innerHTML-with-esc().
// Run from dev/:  npm run lint:js   (it lints ../app.js and ../sw.js from the repository root)
import js from '@eslint/js';
import globals from 'globals';

// Shared rules for both files.
const base = {
  ...js.configs.recommended.rules,
  'no-eval': 'error',
  'no-implied-eval': 'error',
  'no-new-func': 'error',
  'no-script-url': 'error',
  'no-proto': 'error',
  'no-extend-native': 'error',
  'no-with': 'error',
  'no-alert': 'error',
  'no-console': 'error',
  'no-debugger': 'error',
  eqeqeq: ['error', 'always'],
  'no-var': 'error',
  'prefer-const': 'error',
  'no-shadow': 'error',
  strict: ['error', 'global'],
  'no-unused-vars': ['error', { args: 'after-used', caughtErrors: 'none' }],
};

// Storage is banned in the client until the storage design is approved (no storage until a reviewed storage design exists).
const storageGlobals = [
  { name: 'localStorage', message: 'No browser storage: data must live in memory only.' },
  { name: 'sessionStorage', message: 'No browser storage: data must live in memory only.' },
  { name: 'indexedDB', message: 'No IndexedDB: offline copies of real data need an approved design first.' },
  { name: 'openDatabase', message: 'No WebSQL.' },
];

const storageProps = [
  { object: 'window', property: 'localStorage', message: 'No browser storage.' },
  { object: 'window', property: 'sessionStorage', message: 'No browser storage.' },
  { object: 'window', property: 'indexedDB', message: 'No IndexedDB.' },
  { object: 'self', property: 'indexedDB', message: 'No IndexedDB.' },
  { object: 'document', property: 'cookie', message: 'No cookies.' },
  { object: 'document', property: 'write', message: 'No document.write: use DOM APIs.' },
  { object: 'document', property: 'writeln', message: 'No document.writeln.' },
  { object: 'document', property: 'domain', message: 'Do not relax the same-origin policy.' },
  { object: 'navigator', property: 'sendBeacon', message: 'No beacons: the app makes no network calls.' },
  { object: 'navigator', property: 'storage', message: 'No storage APIs.' },
];

const htmlSinks = [
  { selector: "MemberExpression[property.name='outerHTML']", message: 'Use innerHTML with esc() or DOM APIs only.' },
  { selector: "CallExpression[callee.property.name='insertAdjacentHTML']", message: 'Use innerHTML with esc() or DOM APIs only.' },
  { selector: "CallExpression[callee.property.name='createContextualFragment']", message: 'No HTML parsing sinks.' },
  { selector: "NewExpression[callee.name='DOMParser']", message: 'No HTML parsing sinks.' },
  { selector: "CallExpression[callee.name='setTimeout'][arguments.0.type='Literal']", message: 'No string timers (implied eval).' },
  { selector: "CallExpression[callee.name='setInterval'][arguments.0.type='Literal']", message: 'No string timers (implied eval).' },
];

// The page has no backend: connect-src is 'none'. Ban the network APIs so the lint fails before the CSP has to.
const pageNetwork = [
  { name: 'fetch', message: 'The page makes no network calls while connect-src is none.' },
  { name: 'XMLHttpRequest', message: 'The page makes no network calls.' },
  { name: 'WebSocket', message: 'The page makes no network calls.' },
  { name: 'EventSource', message: 'The page makes no network calls.' },
  { name: 'importScripts', message: 'No dynamic script loading.' },
];

export default [
  {
    files: ['**/app.js'],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'script',
      globals: { ...globals.browser },
    },
    rules: {
      ...base,
      'no-restricted-globals': ['error', ...storageGlobals, ...pageNetwork],
      'no-restricted-properties': ['error', ...storageProps],
      'no-restricted-syntax': ['error', ...htmlSinks],
    },
  },
  {
    files: ['**/sw.js'],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'script',
      globals: { ...globals.serviceworker },
    },
    rules: {
      ...base,
      // The service worker may use fetch and caches (app shell only); storage and dynamic imports stay banned.
      'no-restricted-globals': ['error', ...storageGlobals,
        { name: 'importScripts', message: 'No dynamic script loading in the service worker.' }],
      'no-restricted-properties': ['error', ...storageProps],
      'no-restricted-syntax': ['error', ...htmlSinks],
    },
  },
];
