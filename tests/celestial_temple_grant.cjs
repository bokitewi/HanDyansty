'use strict';
const assert = require('node:assert/strict');
const {read, parse, byName, one, runner} = require('./helpers/ck3_effect_harness');
const defs = file => byName(parse(read(file)));
const triggers = defs('common/scripted_triggers/WJ_contract_privilege_triggers.txt');
const actions = defs('common/on_action/WJ_contract_privilege_on_actions.txt');
const engine = runner({
  effects: {}, triggers, values: {},
  primitives: {
    has_government: (holder, _, node) => holder.government === node.value,
    has_holding_type: (province, _, node) => province.type === node.value,
    rite_has_doctrine: (rite, _, node) => rite.doctrine === node.value,
  },
  onEffect(node, holder) {
    if (node.key === 'change_government') holder.government = node.value;
    else if (node.key !== 'WJ_title_style_reconcile' && node.key !== 'WJ_pass_county_reconcile') return false;
    return true;
  },
});
for (const key of ['on_title_gain', 'on_baron_found_or_created_for_title']) {
  assert(one(actions[key], 'on_actions').children.some(node => node.key === 'WJ_celestial_temple_granted'));
}
const grant = actions.WJ_celestial_temple_granted;
const title = {title_province: {type: 'church_holding'}};
const holder = {
  government: 'mandala_government', highest_held_title_tier: 1, is_independent_ruler: false,
  liege: {governmentFlags: ['government_is_celestial']}, primary_title: title,
  rite: {doctrine: 'doctrine_theocracy_lay_clergy'},
};
const applies = (candidate, gained = title) => engine.check(one(grant, 'trigger').children, candidate, {title: gained});
assert(applies(holder));
assert(!applies(holder, {}));
for (const change of [
  {is_independent_ruler: true}, {liege: undefined}, {liege: {governmentFlags: []}},
  {highest_held_title_tier: 2}, {rite: {}}, {government: 'theocracy_government'},
]) assert(!applies({...holder, ...change}));
for (const type of ['temple_citadel_holding', 'city_holding']) {
  const other = {title_province: {type}};
  assert(!applies({...holder, primary_title: other}, other));
}
const province = {barony: {...title}};
const atCompletion = {...holder, primary_title: province.barony};
province.barony.holder = atCompletion;
engine.execute(one(actions.WJ_pass_holding_completed, 'effect').children, province, {root: province});
assert.equal(atCompletion.government, 'celestial_government');
engine.execute(one(grant, 'effect').children, holder, {title});
assert.equal(holder.government, 'celestial_government');
assert(!applies(holder), 'the second callback cannot convert the same holder twice');
console.log('PASS temple grant/finish guards, allowed temple baron and duplicate callback. Native callback timing NOT_RUN.');
