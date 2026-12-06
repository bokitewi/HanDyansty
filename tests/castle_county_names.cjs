'use strict';
// Native flavor matching/IsCountyCapital are fixture inputs; actual rendering remains a CK3 check.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const {read, parse, byName, one, runner} = require('./helpers/ck3_effect_harness');
const base = path.resolve(__dirname, '..');
const defs = file => byName(parse(read(file)));
const registered = new Set();
for (const file of fs.readdirSync(path.join(base, 'common/landed_titles')).filter(f => f.endsWith('.txt'))) {
 const walk = rows => { for (const n of rows) {
  if (/^b_/.test(n.key) && n.children) registered.add(n.key);
  if (n.children) walk(n.children);
 }};
 walk(parse(read('common/landed_titles/' + file)).children);
}
const adapters = Object.values(defs('common/flavorization/WJ_peerage_title_suffixes.txt')).filter(n => n.key.startsWith('WJ_castle_suffix_'));
assert.deepEqual(new Set(adapters.map(n => one(n, 'titles').children[0].key)), registered);
for (const n of adapters) {
 assert.equal(one(n, 'tier').value, 'barony');
 assert.equal(one(n, 'holding').value, 'castle_holding');
 assert.equal(one(n, 'priority').value, '901');
 assert.equal(one(one(n, 'flavourization_rules'), 'top_liege').value, 'no');
 assert.deepEqual(one(n, 'governments').children.map(x => x.key), ['celestial_government']);
 assert(!n.children.some(x => x.key === 'flag'), 'a holder-wide flag cannot identify a capital barony');
 assert.equal(one(n, 'titles').children.length, 1);
}
const namedPass = defs('common/flavorization/WJ_hanjin_land_titles.txt').WJ_title_named_pass;
assert.equal(one(namedPass, 'holding').value, 'castle_holding');
assert.equal(one(namedPass, 'priority').value, '902');
assert.equal(one(one(namedPass, 'flavourization_rules'), 'top_liege').value, 'no');
assert.deepEqual(one(namedPass, 'governments').children.map(n => n.key), ['celestial_government']);
const passIDs = new Set(one(namedPass, 'titles').children.map(n => n.key));
for (const id of passIDs) assert(registered.has(id), id);
for (const id of ['b_uuii_p_758', 'b_uuii_p_770']) assert(passIDs.has(id));
const suffix = defs('common/customizable_localization/WJ_peerage_names.txt').WJ_CastleBaronySuffix;
assert.equal(one(suffix, 'type').value, 'landed_title');
const engine = runner({effects: {}, triggers: {}, values: {}});
const suffixKey = title => one(suffix.children.find(n => n.key === 'text' &&
 (!n.children.some(x => x.key === 'trigger') || engine.check(one(n, 'trigger').children, title))), 'localization_key').value;
const county = defs('common/customizable_localization/WJ_peerage_names.txt').WJ_PeerCountySuffix;
const countyRows = county.children.filter(n => n.key === 'text');
assert.equal(one(countyRows[0], 'localization_key').value, 'WJ_peer_country_suffix', 'a valid peerage still takes priority');
const passCountyRow = countyRows.find(n => n.children.some(x => x.key === 'trigger' && x.children.some(x => x.key === 'OR')));
for (const condition of one(one(passCountyRow, 'trigger'), 'OR').children) {
 const title = Object.fromEntries(one(one(passCountyRow, 'trigger'), 'OR').children.map(n => [n.value, {}]));
 title[condition.value] = title;
 assert(engine.check(one(passCountyRow, 'trigger').children, title));
 assert.equal(one(passCountyRow, 'localization_key').value, 'WJ_name_empty');
}
assert(one(one(passCountyRow, 'trigger'), 'OR').children.some(n => n.value === 'title:c_uuii_p_758'));
const loc = (file, key) => {
 const matches = [...read(file).matchAll(new RegExp('^\\s*' + key + ':\\d*\\s+"([^"\\r\\n]*)"', 'gm'))];
 assert.equal(matches.length, 1, file + ' ' + key);
 return matches[0][1];
};
const languages = [
 ['simp_chinese', 'WJ_names_l_simp_chinese.yml', 'WJ_name_memorial_l_simp_chinese.yml', '守将'],
 ['english', 'zz_tr_WJ_names_l_english.yml', 'zz_tr_WJ_name_memorial_l_english.yml', 'Garrison Commander'],
 ['japanese', 'WJ_names_l_japanese.yml', 'WJ_name_memorial_l_japanese.yml', '守将'],
 ['korean', 'WJ_names_l_korean.yml', 'WJ_name_memorial_l_korean.yml', '수장']
];
for (const [lang, names, memorial, rank] of languages) {
 const dir = 'localization/' + lang + '/custom_localization/';
 const file = dir + (lang === 'english' ? 'zz_tr_' : '') + 'WJ_peerage_title_suffixes_l_' + lang + '.yml';
 const locs = new Map([...read(file).matchAll(/^\s*(WJ_castle_suffix_[^\s:]+):\d*\s+"([^"\r\n]*)"/gm)].map(m => [m[1], m[2]]));
 assert.equal(locs.size, registered.size);
 for (const n of adapters) {
  const id = one(n, 'titles').children[0].key;
  assert.equal(locs.get(n.key), "[GetTitleByKey('" + id + "').Custom('WJ_CastleBaronySuffix')]");
 }
 assert.equal(loc(dir + names, 'WJ_title_named_pass'), '');
 assert.equal(loc(dir + names, 'WJ_title_pass'), '$WJ_title_county$');
 assert.equal(loc(dir + names, 'WJ_name_pass_office'), rank);
 assert.equal(loc(dir + memorial, 'WJ_snapshot_WJ_dead_WJ_name_pass_office'), rank + ' ');
 const countyNames = lang === 'english' ? 'localization/english/zz_hd_english_recovery_mixed14a_l_english.yml' : dir + names;
 const deadNames = lang === 'english' ? countyNames : dir + memorial;
 assert(loc(countyNames, 'WJ_name_county_pass').includes(rank));
 assert(loc(deadNames, 'WJ_snapshot_WJ_dead_WJ_name_county_pass').includes(rank));
}
const names = 'localization/simp_chinese/custom_localization/WJ_names_l_simp_chinese.yml';
const geography = 'localization/replace/simp_chinese/uuii_dm_barony_missing_l_simp_chinese.yml';
assert.equal(loc(geography, 'b_uuii_p_1172'), '邺城');
assert.equal(loc(geography, 'b_uuii_p_758'), '虎牢关');
assert.equal(loc(geography, 'b_uuii_p_770'), '轩辕关');
const render = (id, name, capital, government = 'celestial_government', holding = 'castle_holding') => {
 if (government !== one(namedPass, 'governments').children[0].key || holding !== one(namedPass, 'holding').value) return null;
 return name + (passIDs.has(id) ? loc(names, namedPass.key) : loc(names, suffixKey({title_province: {is_county_capital: capital}})));
};
const capital = ['b_uuii_p_1172', '邺城'], secondary = ['b_uuii_p_1173', '附城'];
for (const currentCapital of [capital[0], secondary[0]]) for (const [id, name] of [capital, secondary]) {
 assert.equal(render(id, name, id === currentCapital), name + (id === currentCapital ? '' : '县'));
}
for (const [id, name] of [['b_uuii_p_758', '虎牢关'], ['b_uuii_p_770', '轩辕关']]) {
 for (const capital of [true, false]) assert.equal(render(id, name, capital), name);
}
assert.equal(render(...capital, true, 'feudal_government'), null);
assert.equal(render(...capital, true, 'celestial_government', 'city_holding'), null);
assert.equal(render(...capital, true), '邺城');
assert.equal(loc(names, 'WJ_name_county_pass').replace('[ROOT.Char.GetPrimaryTitle.GetNameNoTierNoTooltip]', '邺城'), '邺城守将');
assert.equal(loc('localization/simp_chinese/custom_localization/WJ_name_memorial_l_simp_chinese.yml', 'WJ_snapshot_WJ_dead_WJ_name_county_pass').replace("[ROOT.Char.Custom('WJ_LastTitleBase')]", '邺城'), '邺城守将 ');
console.log('PASS: all registered barony adapters and four languages; capital swaps, secondary holdings, real passes, government/holding boundaries, live/dead defender text. Native render/performance pending.');
