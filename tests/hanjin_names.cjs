'use strict';
// Source checks for era/name-pool separation and the reported historical-name regression.
// Native loading, visible names, and random distributions still require game verification.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { parse } = require('./helpers/ck3_source_parser');
const mod = path.resolve(__dirname, '..');
const game = process.env.CK3_GAME || 'E:/SteamLibrary/steamapps/common/Crusader Kings III/game';
const files = d => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap(x => x.isDirectory() ? files(path.join(d, x.name)) : [path.join(d, x.name)]) : [];
const read = f => fs.readFileSync(f, 'utf8');
const clean = s => s?.replace(/^"|"$/g, '') || '';
const digest = s => crypto.createHash('sha256').update(s).digest('hex');
const source = read(path.join(mod, 'common/culture/name_lists/zz_dm_bce_name_list_han.txt'));
const roots = parse(source).children;
const han = roots.find(x => x.key === 'name_list_han');
const minority = roots.find(x => x.key === 'name_list_wj_preserved_regional');
assert(han && minority);
assert.equal(roots.length, 2);
assert.equal(digest(source.slice(minority.openEnd, minority.closeStart)), '73bbbe9edafd46dd57813082ea9f2bf99fa99162a3dcb6b9427cb8a49764b7f9', 'Original non-Han vocabulary or naming settings changed');
const get = (root, key) => root.children.find(n => n.key === key);
function entries(root, key) {
  return get(root, key).children.flatMap(n => n.children ? n.children.map(c => ({ key: clean(c.key), weight: Number(n.key) })) : [{ key: clean(n.key), weight: 1 }]);
}
const loc = new Map();
for (const base of [game, mod]) for (const sub of ['localization/simp_chinese', 'localization/replace/simp_chinese']) {
  for (const f of files(path.join(base, sub)).filter(f => f.endsWith('.yml')).sort()) {
    for (const m of read(f).matchAll(/^\s*([^\s:#]+):\s*\d*\s*"([^"\r\n]*)"/gm)) loc.set(m[1], m[2]);
  }
}
function label(key, seen = new Set()) {
  assert(!seen.has(key), 'Localization loop: ' + key);
  seen.add(key);
  const value = loc.get(key);
  assert(value !== undefined, 'Missing Chinese localization: ' + key);
  return value.replace(/\$([^$]+)\$/g, (_, k) => label(k, new Set(seen)));
}
const pools = Object.fromEntries(['dynasty_names', 'cadet_dynasty_names', 'male_names', 'female_names'].map(k => [k, entries(han, k)]));
assert.deepEqual(pools.dynasty_names, pools.cadet_dynasty_names);
for (const key of ['dynasty_names', 'cadet_dynasty_names']) {
  const raw = source.slice(get(han, key).start, get(han, key).end);
  const activeKeys = new Set(pools[key].map(x => x.key));
  for (const item of entries(minority, key).filter(x => !activeKeys.has(x.key))) assert(raw.includes('# "' + item.key + '"'), 'Surname removed instead of commented: ' + item.key);
}
for (const [key, list] of Object.entries(pools)) {
  assert.equal(new Set(list.map(x => x.key)).size, list.length, 'Duplicate candidate keys: ' + key);
  for (const item of list) {
    assert(item.weight > 0);
    assert.match(label(item.key), /^[\p{Script=Han}]{1,2}$/u, 'Unexpected visible name: ' + item.key);
  }
}
for (const key of ['male_names', 'female_names']) {
  const labels = pools[key].map(x => label(x.key));
  assert.equal(new Set(labels).size, labels.length, 'Duplicate displayed given names');
  const raw = source.slice(get(han, key).start, get(han, key).end);
  const inactive = entries(minority, key).filter(x => !pools[key].some(y => y.key === x.key));
  for (const item of inactive) assert(raw.includes('# ' + item.key + '\n') || raw.includes('# ' + item.key + '\r\n') || raw.includes('# ' + item.key + ' #'), 'Removed instead of commented: ' + item.key);
}
const rare = pools.dynasty_names.filter(x => x.key.startsWith('dynn_max_rare_'));
assert.equal(rare.length, 260);
assert.equal(entries(minority, 'dynasty_names').filter(x => x.key.startsWith('dynn_max_rare_')).length - rare.length, 261);
const frequency = new Map();
for (const x of pools.dynasty_names) frequency.set(label(x.key), (frequency.get(label(x.key)) || 0) + 1);
for (const x of rare) assert.equal(frequency.get(label(x.key)), 1, 'Retained rare surname received common weighting');
for (const [name, count] of frequency) if (!rare.some(x => label(x.key) === name)) assert.equal(count, 32, 'Common surname alias count: ' + name);
assert(rare.length / pools.dynasty_names.length < 0.03, 'Rare surname share exceeds intended source-list ceiling');
for (const name of ['吗', '啊', '系', '瑞', '尉迟', '长孙', '拓跋', '慕容', '宇文', '独孤', '贺拔']) assert(!frequency.has(name), 'Disallowed Han surname: ' + name);
for (const name of ['禽处', '无知', '凤系羽', '德舆']) assert(!pools.male_names.some(x => label(x.key) === name), 'Excluded name returned: ' + name);
for (const name of ['玥', '璟', '晴', '霏', '清照', '圆圆', '如是', '小宛', '伽罗']) assert(!pools.female_names.some(x => label(x.key) === name), 'Unreviewed later/modern-style female candidate: ' + name);
for (const name of ['元姬', '徽瑜', '道韫', '惠风', '婉儿', '玉环']) assert(pools.female_names.some(x => label(x.key) === name), 'Reviewed female vocabulary lost: ' + name);

const expectedHan = new Set('han youzhou jizhou yanzhou qingzhou xuzhou yuzhou jingzhou yangzhou yizhou liangzhou bingzhou jiaozhou hd_qi_state hd_henei hd_hedong hd_zhou_state hd_zheng_state hd_han_state hd_chen_state hd_wei_state hd_dongbei hd_beidi hd_xibei'.split(' '));
const actualHan = new Set(), preserved = [];
for (const f of files(path.join(mod, 'common/culture/cultures')).filter(f => f.endsWith('.txt'))) {
  for (const c of parse(read(f)).children) {
    const value = get(c, 'name_list')?.value;
    if (value === 'name_list_han') actualHan.add(c.key);
    if (value === 'name_list_wj_preserved_regional') { assert(!expectedHan.has(c.key)); preserved.push(c.key); }
  }
}
assert.deepEqual(actualHan, expectedHan);
assert.equal(preserved.length, 30);
for (const culture of ['hlai', 'yi', 'bai', 'nakhi', 'banshun', 'shanyue']) assert(preserved.includes(culture));

// Pool identity is also used outside random name selection. Preserve the former routing.
const legacyId = 'name_list_wj_preserved_regional';
const shape = n => ({ key: n.key, value: n.value, op: n.op, ...(n.children ? { children: n.children.filter(c => c.key !== legacyId && !(c.key === 'has_name_list' && c.value === legacyId)).map(shape) } : {}) });
const nativeFlavors = new Map();
for (const f of ['10_tgp_flavorization.txt', '11_tgp_china_flavorization.txt']) for (const n of parse(read(path.join(game, 'common/flavorization', f))).children) nativeFlavors.set(n.key, n);
const compatibility = parse(read(path.join(mod, 'common/flavorization/zz_WJ_name_pool_compatibility.txt'))).children;
assert.equal(compatibility.length, 69);
for (const n of compatibility) {
  assert(get(n, 'name_lists').children.some(c => c.key === legacyId));
  assert.deepEqual(shape(n), shape(nativeFlavors.get(n.key)), 'Unrelated native title behavior changed: ' + n.key);
}
const nativeDynasty = parse(read(path.join(game, 'common/scripted_triggers/00_dynasty_triggers.txt'))).children.find(n => n.key === 'culture_uses_barony_dynasty_names_trigger');
const currentDynasty = parse(read(path.join(mod, 'common/scripted_triggers/WJ_name_triggers.txt'))).children.find(n => n.key === nativeDynasty.key);
assert.deepEqual(shape(currentDynasty), shape(nativeDynasty));
const birth = parse(read(path.join(mod, 'events/birth_events.txt'))).children.find(n => n.key === 'birth.9002');
const noReuse = get(get(get(birth, 'trigger'), 'culture'), 'NOR');
assert(noReuse.children.some(n => n.key === 'has_name_list' && n.value === legacyId));
assert(noReuse.children.some(n => n.key === 'has_name_list' && n.value === 'name_list_han'));
const curses = read(path.join(mod, 'common/customizable_localization/00_regional_custom_localization.txt'));
assert.equal((curses.match(/OR = \{ has_name_list = name_list_han has_name_list = name_list_wj_preserved_regional \}/g) || []).length, 3);

// Walk the complete effective history plus Beta events/templates/families. Only name fields
// matching registered old/new pool keys are relevant; literal and dynamic names stay intact.
const oldKeys = new Set(['male_names', 'female_names', 'dynasty_names', 'cadet_dynasty_names'].flatMap(k => entries(minority, k).map(x => x.key)));
const active = new Set(Object.values(pools).flatMap(a => a.map(x => x.key)));
// These three files explicitly contain fictional placements. Only their given names changed.
const placementHashes = {
  'WJ_184_distributed_county_holders.txt': '4a4e7ab0f889e93f81539fdf9f56d0fb21dc6e949fbb9b4c89540314bcce7637',
  'zz_hd_fictional_county_holders_184.txt': '2cd593a7462057e86bf44c3c3bf2c4deff1ab2b2a740112801f5117591d0c2b6',
  'zz_hd_fallback_county_holders_184.txt': 'ef060c27cff64bfa84e1e9973405b2ce5076f84e2cec7507a0054b73a9711a1b',
};
const plainShape = n => ({ key: n.key, value: n.value, op: n.op, ...(n.children ? { children: n.children.map(plainShape) } : {}) });
for (const [file, expected] of Object.entries(placementHashes)) {
  const tree = parse(read(path.join(mod, 'history/characters', file)));
  const withoutNames = tree.children.map(n => ({ ...plainShape(n), children: n.children?.filter(c => c.key !== 'name').map(plainShape) }));
  assert.equal(digest(JSON.stringify(withoutNames)), expected, 'Fictional placement data other than names changed: ' + file);
  for (const c of tree.children) if (expectedHan.has(clean(get(c, 'culture')?.value))) {
    const sex = get(c, 'female')?.value === 'yes' ? 'female_names' : 'male_names';
    assert(pools[sex].some(x => x.key === clean(get(c, 'name')?.value)), 'Unreviewed fictional Han name: ' + c.key);
  }
}
const historicalFiles = new Map();
for (const base of [game, mod]) for (const f of files(path.join(base, 'history/characters')).filter(f => f.endsWith('.txt'))) historicalFiles.set(path.relative(base, f), f);
const refs = [], stoppedRefs = [], datedMale = new Set();
const lexicalOnlyFiles = [];
let historyCharacters = 0, primitiveNameFields = 0;
function inspect(node, file, character) {
  if (['name', 'set_name', 'set_first_name'].includes(node.key) && node.value) {
    primitiveNameFields++;
    const key = clean(node.value);
    if (oldKeys.has(key) || active.has(key)) {
      const visible = label(key);
      const ref = { file, character, key, visible };
      refs.push(ref);
      if (oldKeys.has(key) && !active.has(key)) stoppedRefs.push(ref);
    }
  }
  for (const c of node.children || []) inspect(c, file, character);
}
function parsedOrScan(f, relative) {
  const text = read(f);
  try { return parse(text); }
  catch (error) {
    // Some untouched native files contain structures outside this narrow AST helper.
    // Still inspect every literal name assignment, excluding comments and quoted prose.
    lexicalOnlyFiles.push({ file: relative, reason: error.message });
    const tokens = (text.match(/#[^\r\n]*|"(?:\\[\s\S]|[^"\\])*"|[{}]|[=?!<>]+|[^\s{}=?!<>#"]+/g) || []).filter(t => !t.startsWith('#'));
    for (let i = 0; i + 2 < tokens.length; i++) {
      if (['name', 'set_name', 'set_first_name'].includes(tokens[i]) && tokens[i + 1] === '=' && !['{', '}'].includes(tokens[i + 2])) inspect({ key: tokens[i], value: tokens[i + 2] }, relative, 'literal_name_scan');
    }
    return { children: [] };
  }
}
for (const [relative, f] of historicalFiles) {
  for (const c of parsedOrScan(f, relative).children) {
    if (!c.children) continue;
    historyCharacters++;
    inspect(c, relative, c.key);
    const name = clean(get(c, 'name')?.value);
    const culture = clean(get(c, 'culture')?.value);
    const female = get(c, 'female')?.value === 'yes';
    const birth = c.children.find(n => n.children && /^-?\d+\.\d+\.\d+$/.test(n.key) && n.children.some(x => x.key === 'birth'));
    const year = birth ? Number(birth.key.split('.')[0]) : undefined;
    if (!female && expectedHan.has(culture) && year >= 1 && year <= 700 && loc.has(name)) datedMale.add(label(name));
  }
}
for (const sub of ['events', 'common/scripted_character_templates', 'common/dynasties', 'common/dynasty_houses', 'common/scripted_effects']) {
  for (const f of files(path.join(mod, sub)).filter(f => f.endsWith('.txt'))) inspect(parsedOrScan(f, path.relative(mod, f)), path.relative(mod, f), 'script_or_family');
}
for (const x of pools.male_names) assert(datedMale.has(label(x.key)), 'Male candidate has no AD 1-700 Han historical-record match: ' + x.key);
assert(stoppedRefs.length > 500, 'The important stopped-key/history overlap was not exercised');
const result = { status: 'source_checks_passed_engine_not_run', hanCultures: actualHan.size, preservedCultures: preserved.length, ordinarySurnames: frequency.size - rare.length, retainedRare: rare.length, commentedRare: 261, surnameCandidates: pools.dynasty_names.length, rareSourceEntryShare: rare.length / pools.dynasty_names.length, male: pools.male_names.length, female: pools.female_names.length, effectiveHistoricalFiles: historicalFiles.size, parsedHistoricalCharacters: historyCharacters, primitiveNameFields, registeredNameReferencesChecked: refs.length, stoppedKeyReferencesPreserved: stoppedRefs.length, lexicalOnlyFiles };
if (process.argv.includes('--report')) {
  const target = process.argv[process.argv.indexOf('--report') + 1];
  assert(target);
  fs.writeFileSync(target, JSON.stringify({ ...result, stoppedRefs }, null, 2) + '\n');
}
console.log(JSON.stringify(result));
