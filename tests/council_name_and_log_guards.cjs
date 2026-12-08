'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { read, parse, one, byName, runner } = require('./helpers/ck3_effect_harness');

const definitions = file => byName(parse(read(file)));
const triggers = definitions('common/scripted_triggers/WJ_name_triggers.txt');
const engine = runner({
  effects: {}, values: {}, triggers,
  primitives: {
    always: (_, __, entry) => entry.value === 'yes',
    has_dead_character_variable: (person, _, entry) => Object.hasOwn(person, 'dead_var:' + entry.value),
    has_trait: (person, _, entry) => person.traits?.includes(entry.value) ?? false,
  },
});
const death = definitions('common/customizable_localization/WJ_name_death_details.txt');
function memorial(name, fields) {
  for (const text of death[name].children.filter(entry => entry.key === 'text')) {
    const condition = text.children.find(entry => entry.key === 'trigger');
    if (!condition || engine.check(condition.children, fields)) return one(text, 'localization_key').value;
  }
}
for (const slot of [1, 2]) {
  assert.equal(memorial('WJ_LastYangwang', {'dead_var:wj_yangwang_custom_slot': slot}), 'WJ_memorial_yangwang_custom_' + slot);
}
assert.equal(memorial('WJ_LastYangwang', {'dead_var:wj_yangwang_name': true}), 'WJ_memorial_yangwang_fixed');
assert.equal(memorial('WJ_LastYangwang', {}), 'WJ_name_empty');
assert.equal(memorial('WJ_LastRelativeSuffix', {}), 'WJ_name_empty');
for (const relation of ['wife', 'husband', 'son', 'daughter']) {
  const fields = {'dead_var:wj_last_relation': 'flag:' + relation};
  if (['son', 'daughter'].includes(relation)) {
    assert.equal(memorial('WJ_LastRelativeSuffix', fields), 'WJ_name_empty');
    fields['dead_var:wj_last_relative'] = {};
  }
  assert.equal(memorial('WJ_LastRelativeSuffix', fields), 'WJ_memorial_' + relation + '_suffix');
}
// A dead official can lack an old fixed chancellery-name flag. The runtime
// reports each unguarded dead_var comparison even if the fallback is present.
const memorialNames=definitions('common/customizable_localization/WJ_name_memorial.txt').WJ_DeadChancellorName;
for(const text of memorialNames.children.filter(entry=>entry.key==='text')){
 const condition=text.children.find(entry=>entry.key==='trigger');
 if(!condition)continue;
 if(condition.children.some(entry=>entry.key==='dead_var:wj_cx_name')){
  assert.equal(condition.children[0].key,'has_dead_character_variable');
  assert.equal(condition.children[0].value,'wj_cx_name');
 }
}
function deadChancellor(fields){
 for(const text of memorialNames.children.filter(entry=>entry.key==='text')){
  const condition=text.children.find(entry=>entry.key==='trigger');
  if(!condition||engine.check(condition.children,fields))return one(text,'localization_key').value;
 }
}
assert.equal(deadChancellor({}),'WJ_cx_name_chengxiang');
assert.equal(deadChancellor({'dead_var:wj_cx_name_text':true}),'WJ_cx_name_from_text');
for(const name of ['chengxiang','taishi','taifu','zhongzai','xiangguo','dazai']){
 assert.equal(deadChancellor({'dead_var:wj_cx_name':'flag:WJ_cx_name_'+name}),'WJ_cx_name_'+name);
}

const military = definitions('common/script_values/WJ_tingyi_values.txt').WJ_ty_tt_military_seat;
const seat = vars => engine.number(military, {vars});
assert.equal(seat({wj_ty_seat_0: {}}), -1);
assert.equal(seat({wj_ty_capital_command: 1}), -1);
assert.equal(seat({wj_ty_seat_0: {}, wj_ty_capital_command: 0}), -1);
assert.equal(seat({wj_ty_seat_0: {}, wj_ty_capital_command: 1}), 0);
assert.equal(seat({wj_ty_seat_0: {}, wj_ty_capital_command: 1, wj_ty_seat_3: {traits: ['WJ_zhongwai']}}), 3);

const returning = definitions('common/scripted_effects/zz_hd_lbxz_shu_b_effects.txt').hd_lbxz_shu_b_return_effect;
const searchIndex = returning.children.findIndex(e => e.key === 'hd_lbxz_find_jing_regent_effect');
assert.ok(searchIndex >= 0);
const [found, missing, cleanup] = returning.children.slice(searchIndex + 1);
assert.deepEqual([found.key, missing.key, cleanup.key], ['if', 'else', 'hd_lbxz_shu_b_regent_cleanup_effect']);
const exists = one(found, 'limit').children;
assert.equal(engine.check(exists, {}, {hd_lbxz_active_regent: {}}), true);
assert.equal(engine.check(exists, {}, {}), false);
one(one(found, 'scope:hd_lbxz_active_regent'), 'resolve_title_and_vassal_change');
assert.equal(one(one(missing, 'every_in_global_list'), 'variable').value, 'hd_lbxz_regent_retinue');

// The native task looks up the selected council name with "_possessive" appended.
const names = new Set();
function collect(entry) {
  if (['name', 'desc'].includes(entry.key) && /^WJ_/.test(entry.value)) names.add(entry.value);
  for (const child of entry.children ?? []) collect(child);
}
const dir = path.join(__dirname, '../common/council_positions');
for (const file of fs.readdirSync(dir).filter(f => f.endsWith('.txt'))) {
  for (const office of parse(read(path.join(dir, file))).children) {
    for (const name of office.children?.filter(entry => entry.key === 'name') ?? []) collect(name);
  }
}
const aliases = read('localization/simp_chinese/council/WJ_council_l_simp_chinese.yml').split(/\r?\n/);
assert.ok(names.has('WJ_baiguan_label_grand_marshal'));
for (const name of names) {
  assert.deepEqual(aliases.filter(line => line.trimStart().startsWith(name + '_possessive:')),
    [' ' + name + '_possessive:0 "$' + name + '$"']);
}
console.log('PASS ' + names.size + ' council names, memorial dispatch, military seat selection and Jing return branches.');
