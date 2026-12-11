// Run: node --test tests
// Checks the translation helpers and that every text app.js / logic.js asks for has a Vietnamese entry.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const I18N = require('../i18n.js');

// Turn the escapes of a JS string / template literal into the real characters (as the runtime does).
function unescape(raw) {
  return raw.replace(/\\(u\{[0-9a-fA-F]+\}|u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|[\s\S])/g, (m, e) => {
    if (e[0] === 'u' && e.length > 1) return String.fromCodePoint(parseInt(e.replace(/[u{}]/g, ''), 16));
    if (e[0] === 'x' && e.length === 3) return String.fromCharCode(parseInt(e.slice(1), 16));
    return { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', v: '\v', 0: '\0', '\n': '', '\r': '' }[e] ?? e;
  });
}

// t('...') / t("...") with a single literal as the key (more arguments may follow).
function tKeys(src) {
  const out = [];
  const re = /(?<![\w$.])t\(\s*(['"])((?:\\.|(?!\1)[^\\\n])*)\1\s*[,)]/g;
  let m;
  while ((m = re.exec(src))) out.push(unescape(m[2]));
  return out;
}

// L`...${x}...` templates: the key is the static parts joined with {0}, {1}… (same as I18N.L).
// A nested backtick inside an L template is not allowed (keeps keys short), so it is reported.
function lKeys(src) {
  const out = [], bad = [];
  const re = /(?<=[\s(,=?:+{[!|&>;])L`/g; // not "…}L`" (the end of another template)
  let m;
  while ((m = re.exec(src))) {
    let i = m.index + 2, part = '', parts = [];
    for (;;) {
      if (i >= src.length) throw new Error('Unclosed L template at ' + m.index);
      const c = src[i];
      if (c === '\\') { part += c + src[i + 1]; i += 2; continue; }
      if (c === '`') { i++; break; }
      if (c === '$' && src[i + 1] === '{') {
        parts.push(part); part = '';
        let depth = 1; i += 2;
        while (depth) {
          const d = src[i];
          if (d === '`') { bad.push(src.slice(m.index, m.index + 80)); }
          if (d === '{') depth++;
          else if (d === '}') depth--;
          else if (d === "'" || d === '"') { // skip a string literal inside the expression
            i++;
            while (src[i] !== d) i += src[i] === '\\' ? 2 : 1;
          }
          i++;
        }
        continue;
      }
      part += c; i++;
    }
    parts.push(part);
    out.push(parts.map(unescape).reduce((k, p, n) => (n ? `${k}{${n - 1}}${p}` : p), ''));
  }
  return { keys: out, bad };
}

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('t fills {0}, {1}… placeholders, in both languages', () => {
  I18N.setLang('en');
  assert.equal(I18N.lang, 'en');
  assert.equal(I18N.t('{0} unpaid', 3), '3 unpaid');
  assert.equal(I18N.t('Not a key {0} {1} {0}', 'a', 'b'), 'Not a key a b a');
  I18N.setLang('vi');
  assert.equal(I18N.lang, 'vi');
  assert.equal(I18N.t('{0} unpaid', 3), I18N.VI['{0} unpaid'].replace('{0}', '3'));
  assert.equal(I18N.t('Sessions'), 'Buổi chơi');
  I18N.setLang('en');
});

test('a missing Vietnamese text falls back to English and is recorded', () => {
  I18N.setLang('vi');
  I18N.missing.clear();
  assert.equal(I18N.t('No such text {0}', 1), 'No such text 1');
  assert.ok(I18N.missing.has('No such text {0}'));
  I18N.setLang('en');
});

test('L builds the key from the static parts of the template', () => {
  I18N.setLang('en');
  const n = 4, m = 7;
  assert.equal(I18N.L`${n} players · ${m} matches`, '4 players · 7 matches');
  I18N.setLang('vi');
  I18N.missing.clear();
  I18N.L`Zzz ${n} yyy ${m}`;
  assert.ok(I18N.missing.has('Zzz {0} yyy {1}'));
  assert.equal(I18N.L`Players (${n})`, I18N.VI['Players ({0})'].replace('{0}', '4'));
  I18N.setLang('en');
});

test('tr translates known messages only, and never records them as missing', () => {
  I18N.setLang('vi');
  I18N.missing.clear();
  assert.equal(I18N.tr('Not signed in'), I18N.VI['Not signed in']);
  assert.equal(I18N.tr('Tuna added'), 'Tuna added');
  assert.match(I18N.tr('A member called Tuna already exists – decline and ask them to pick that name'), /Tuna/);
  assert.notEqual(I18N.tr('A member called Tuna already exists – decline and ask them to pick that name'),
    'A member called Tuna already exists – decline and ask them to pick that name');
  assert.equal(I18N.missing.size, 0);
  I18N.setLang('en');
  assert.equal(I18N.tr('Not signed in'), 'Not signed in');
});

test('scanner reads t() and L`` keys the same way as the runtime', () => {
  const src = "x = t('It’s {0}', 1) + t(\"Say 'hi'\") + L`a ${b + c} b ${ f('}') } c` + toast('no') + L`line\\nbreak`;";
  assert.deepEqual(tKeys(src), ['It’s {0}', "Say 'hi'"]);
  assert.deepEqual(lKeys(src).keys, ['a {0} b {1} c', 'line\nbreak']);
});

for (const file of ['app.js', 'logic.js']) {
  test(`every text in ${file} has a Vietnamese translation`, () => {
    const src = read(file);
    const { keys, bad } = lKeys(src);
    assert.deepEqual(bad, [], 'nested template literal inside an L template');
    const all = [...new Set(tKeys(src).concat(keys))];
    assert.ok(all.length > (file === 'app.js' ? 200 : 3), `only ${all.length} keys found in ${file}`);
    const missing = all.filter((k) => !Object.prototype.hasOwnProperty.call(I18N.VI, k));
    assert.deepEqual(missing, []);
  });
}

test('texts looked up through a variable have translations too', () => {
  const app = read('app.js'), logic = read('logic.js'), store = read('store.js');
  const list = (name) => JSON.parse(app.match(new RegExp(`const ${name} = (\\[[^\\]]*\\])`))[1].replace(/'/g, '"'));
  const dynamic = [...list('MONTHS'), ...list('WEEKDAYS')];
  // Badge names and descriptions (logic.js) are translated when shown.
  for (const m of logic.matchAll(/name: '([^']+)', desc: '([^']+)'/g)) dynamic.push(m[1], m[2]);
  // Error texts thrown by store.js and raised by the database reach toast() unchanged.
  for (const m of store.matchAll(/new Error\('([^']+)'\)/g)) dynamic.push(m[1]);
  const sqlDir = path.join(__dirname, '..', 'supabase');
  for (const f of fs.readdirSync(sqlDir).filter((x) => x.endsWith('.sql'))) {
    for (const m of fs.readFileSync(path.join(sqlDir, f), 'utf8').matchAll(/raise exception '([^']+)'/g)) {
      if (!m[1].includes('%')) dynamic.push(m[1]);
    }
  }
  assert.ok(dynamic.length > 40);
  const missing = [...new Set(dynamic)].filter((k) => !Object.prototype.hasOwnProperty.call(I18N.VI, k));
  assert.deepEqual(missing, []);
});

test('every Vietnamese text keeps the same placeholders as its English key', () => {
  const ph = (s) => (s.match(/\{\d+\}/g) || []).sort().join();
  const tags = (s) => (s.match(/<\/?[a-z]+/g) || []).sort().join();
  const wrong = Object.entries(I18N.VI).filter(([en, vi]) => ph(en) !== ph(vi) || tags(en) !== tags(vi) || !vi.trim());
  assert.deepEqual(wrong, []);
});
