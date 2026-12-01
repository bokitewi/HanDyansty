'use strict';
const assert = require('node:assert/strict');
const {read, parse, byName, one, runner} = require('./helpers/ck3_effect_harness');
const parsed = parse(read('common/customizable_localization/WJ_mci3000_kinship.txt'));
const definitions = byName(parsed);
function requireGuard(node, parent) {
  if (node.children && /^(father|mother)(\.(father|mother))*$/.test(node.key)) {
    assert.equal(node.op, '=');
    assert.equal(parent.key, 'AND');
    assert.equal(parent.children[0].key, 'exists');
    assert.equal(parent.children[0].value, node.key);
  }
  for (const child of node.children || []) requireGuard(child, node);
}
requireGuard(parsed);

let checks = 0;
let engine;
const parents = person => [person.father, person.mother].filter(Boolean);
const siblings = (a, b) => a !== b && parents(a).some(parent => parents(b).includes(parent));
const iterate = (people, node, character, scopes, params) => people.some(person =>
  engine.check(node.children.filter(child => child.key !== 'even_if_dead'), person, {...scopes, prev: character}, params));
const rank = (person, female) => person.father?.children.filter(child =>
  child.is_female === female && child.birth_date <= person.birth_date).length || 0;
engine = runner({
  effects: {},
  triggers: byName(parse(read('common/scripted_triggers/WJ_mci3000_rank_triggers.txt'))),
  values: {wj_mci3000_rk_br: person => rank(person, false), wj_mci3000_rk_si: person => rank(person, true)},
  primitives: {
    is_female: (person, _, node) => person.is_female === (node.value === 'yes'),
    is_alive: (person, _, node) => person.is_alive === (node.value === 'yes'),
    'prev.birth_date': (person, scopes, node) => {
      const left = scopes.prev.birth_date;
      const right = node.value === 'this.birth_date' ? person.birth_date : engine.resolve(node.value, person, scopes);
      return node.op === '<=' ? left <= right : left > right;
    },
    is_child_of: (person, scopes, node, params) => parents(person).includes(engine.resolve(node.value, person, scopes, params)),
    is_sibling_of: (person, scopes, node, params) => siblings(person, engine.resolve(node.value, person, scopes, params)),
    is_cousin_of: (person, scopes, node, params) => {
      const other = engine.resolve(node.value, person, scopes, params);
      return parents(person).some(a => parents(other).some(b => siblings(a, b)));
    },
    any_parent: (person, scopes, node, params) => {
      checks++;
      return iterate(parents(person), node, person, scopes, params);
    },
    any_sibling: (person, scopes, node, params) => {
      checks++;
      const people = [...new Set(parents(person).flatMap(parent => parent.children))].filter(other => other !== person);
      return iterate(people, node, person, scopes, params);
    },
  },
});
function person(father, birth = 0, female = false) {
  const character = {birth_date: birth, is_female: female, is_alive: true, father, children: []};
  if (father) father.children.push(character);
  return character;
}
function label(name, root, second) {
  const scope = {root, second};
  const entry = definitions[name].children.filter(node => node.key === 'text').find(node => {
    const trigger = node.children.find(child => child.key === 'trigger');
    return !trigger || engine.check(trigger.children, root, scope);
  });
  assert(entry);
  return one(entry, 'localization_key').value;
}
const stranger = person();
const viewer = person(person());
for (const root of [person(), person(undefined, 1, true), person(person(), 2)]) {
  for (const second of [undefined, stranger, viewer]) {
    for (const name of Object.keys(definitions)) label(name, root, second);
  }
}
for (const name of ['WJ_Mci3000ExtendedKinTerm','WJ_Mci3000FarKinPrefixTerm','WJ_Mci3000FarKinSuffixTerm']) {
  assert.equal(label(name, person(), viewer), 'wj_mci3000_empty', 'a missing parent cannot fabricate a relationship');
}
const oldest = person(undefined, -10000);
oldest.is_alive = false;
let descendant = oldest;
for (let generation = 1; generation <= 300; generation++) descendant = person(descendant, oldest.birth_date + generation * 20);
assert.equal(label('WJ_Mci3000ExtendedKinTerm', oldest, descendant), 'wj_mci3000_anc_300_m');
let fourth = oldest;
for (let generation = 1; generation <= 4; generation++) fourth = person(fourth, oldest.birth_date + generation * 20);
assert.equal(label('WJ_Mci3000ExtendedKinTerm', fourth, oldest), 'wj_mci3000_desc_4_m');
const common = person(undefined, -1000);
const elder = person(common, -980);
const younger = person(common, -970);
const elderDesc = person(person(elder, -950), -930);
const youngerDesc = person(person(person(younger, -940), -920), -900);
assert.equal(label('WJ_Mci3000FarKinPrefixTerm', youngerDesc, elderDesc), 'wj_mci3000_far_p2_y');
assert.equal(label('WJ_Mci3000FarKinSuffixTerm', youngerDesc, elderDesc), 'wj_mci3000_far_s3_m');
assert(checks > 0);
console.log('PASS all 17 kinship lookups on missing parents, unrelated people, dead-safe scopes, 300-generation ancestor and far-cousin paths. Native UI timing NOT_RUN.');
