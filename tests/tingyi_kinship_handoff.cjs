'use strict';
const assert = require('node:assert/strict');
const { read, parse, byName, one, runner } = require('./helpers/ck3_effect_harness');
const defs = file => byName(parse(read(file)));
const loc = defs('common/customizable_localization/WJ_name_offices.txt');
const kin = runner({
  triggers: defs('common/scripted_triggers/WJ_kinship_triggers.txt'), effects: {}, values: {},
  primitives: {
    is_female: (character, _scope, node) => Boolean(character.is_female) === (node.value === 'yes'),
    is_sibling_of: (character, scope, node, params) => {
      const other = kin.resolve(node.value, character, scope, params);
      return Boolean(character.father && character !== other && character.father === other?.father);
    },
    is_spouse_of: (character, scope) => character.spouse === scope.second,
    is_cousin_of: (character, scope) => character.cousin === scope.second,
  },
});
const child = (father, is_female = false, birth_date = father.birth_date + 20) => ({ father, is_female, birth_date });
const ancestor = { birth_date: 0, is_female: false };
const parent = { ...child(ancestor), mother: { birth_date: 0 } };
const grandfather = child(parent);
const father = child(grandfather);
const viewer = child(father);
const available = (character, second) => kin.check(kin.triggers.WJ_kinship_enhanced.children, character, { second });
function label(character, second) {
  if (!available(character, second)) return null;
  const terms = loc.WJ_KinshipTerm.children.filter(n => n.key === 'text');
  return one(terms.find(n => kin.check(n.children.find(c => c.key === 'trigger')?.children || [], character, { second })), 'localization_key').value;
}
assert.equal(label(child(child(grandfather)), viewer), 'WJ_kinship_paternal_first');
assert.equal(label(child(child(child(parent))), viewer), 'WJ_kinship_paternal_second');
assert.equal(label(child(child(child(child(ancestor)))), viewer), 'WJ_kinship_paternal_third');
assert.equal(label(ancestor, viewer), 'WJ_kinship_greatgreat_grandfather');
assert.equal(label(parent.mother, viewer), 'WJ_kinship_greatgreat_grandmother');
assert.equal(label(viewer, ancestor), 'WJ_kinship_greatgreat_grandson');
assert.equal(label(child(father, true), ancestor), 'WJ_kinship_greatgreat_granddaughter');
assert.equal(label({ cousin: viewer, birth_date: viewer.birth_date }, viewer), 'WJ_kinship_other_first');
assert.equal(label({ cousin: viewer, birth_date: viewer.birth_date - 1, is_female: true }, viewer), 'WJ_kinship_other_older_female');
assert.equal(label(child(child(grandfather), false, viewer.birth_date + 1), viewer), 'WJ_kinship_paternal_younger_male');
assert.equal(label(child(grandfather, false, father.birth_date - 1), viewer), 'WJ_kinship_fathers_older_brother');
assert.equal(label(child(grandfather, false, father.birth_date + 1), viewer), 'WJ_kinship_fathers_younger_brother');
assert.equal(label(child(grandfather, true), viewer), 'WJ_kinship_fathers_sister');
viewer.mother = child(parent, true);
assert.equal(label(child(parent), viewer), 'WJ_kinship_mothers_brother');
assert.equal(label({ cousin: viewer, spouse: viewer }, viewer), null);
assert.equal(label(child(father), viewer), null);
assert.equal(label(viewer, viewer), null);
assert.equal(label({}, viewer), null);
assert.equal(label(viewer), null);
for (const n of ['WJ_RelationToViewer', 'WJ_RelationToViewerLight']) {
  assert(loc[n].children.some(term => term.children?.some(x => x.value === 'WJ_relation_kinship_name')));
}

// Detailed relations use the hovered character and an explicit viewer exactly once.
const detail = loc.WJ_CharacterFamilyRelation;
const branches = detail.children.filter(node => node.key === 'text');
assert.equal(one(branches[0], 'localization_key').value, 'WJ_name_empty');
assert.equal(one(branches[1], 'localization_key').value, 'WJ_relation_own_mufu');
assert.equal(one(branches[2], 'localization_key').value, 'WJ_relation_native');
assert.equal(branches.slice(3, -1).length, 14);
assert.equal(one(branches.at(-1), 'fallback').value, 'yes');
assert.match(read('gui/window_character.gui'), /name = "character_relation_to_you"\s+text = "\[Character.Custom2\('WJ_CharacterFamilyRelation', GetPlayer\)\]"/);
assert(!read('gui/WJ_baiguan_people.gui').includes('WJ_CharacterFamilyRelation'));
const source = read('common/customizable_localization/WJ_mci3000_kinship.txt');
assert(source.startsWith('\uFEFF'));
assert(!source.includes('scope:target'));
const termNames = [...source.matchAll(/^(WJ_Mci3000\w+) = \{/gm)].map(match => match[1]);
assert.equal(termNames.length, 17);
const sourceKeys = new Set([...source.matchAll(/localization_key = (wj_mci3000_\w+)/g)].map(match => match[1]));
for (const sample of ['anc_300_m', 'desc_12_f', 'far_p100_o', 'far_s100_f', 'r_bro_30_o', 'r_gunc_bo_10']) {
  assert(sourceKeys.has('wj_mci3000_' + sample), sample);
}
for (const language of ['simp_chinese', 'english']) {
  const localization = read('localization/' + language + '/WJ_mci3000_l_' + language + '.yml');
  assert(localization.startsWith('\uFEFFl_' + language + ':'));
  const keys = new Set([...localization.matchAll(/^\s*(wj_mci3000_\w+):/gm)].map(match => match[1]));
  for (const key of sourceKeys) assert(keys.has(key), language + ' ' + key);
  for (const branch of branches.slice(3)) assert(keys.has(one(branch, 'localization_key').value));
  for (const term of termNames) assert(localization.includes("Custom2('" + term + "', SCOPE.sC('second'))"), term);
}

const placement = defs('common/scripted_effects/WJ_abdication_effects.txt').WJ_ab_prepare_placement;
const dynasty = defs('common/scripted_effects/WJ_peerage_effects.txt');
const titleCheck = placement.children.find(n => n.key === 'if' && JSON.stringify(one(n, 'limit')).includes('scope:wj_ab_throne'));
assert(titleCheck);
assert.match(JSON.stringify(one(titleCheck, 'limit')), /title:h_china/);
assert.equal(one(dynasty.WJ_peer_get_family, 'WJ_peer_get_family_for').children[0].value, 'top_liege');
const heritage = runner({
  triggers: {}, effects: {}, values: {},
  onEffect(node, who, scopes) {
    if (node.key === 'set_house_head') {
      assert.equal(who, scopes.wj_ab_successor.house);
      who.house_head = scopes.wj_ab_successor;
      if (scopes.wj_ab_old_emperor.house === who) scopes.wj_ab_old_emperor.titles = [];
      return true;
    }
    if (node.key === 'WJ_peer_get_family_for') {
      assert.equal(who, scopes.wj_ab_old_emperor);
      assert.equal(scopes.wj_ab_successor.house.house_head, scopes.wj_ab_successor);
      assert.equal(scopes.noble_family_suggested_liege, scopes.wj_ab_successor);
      who.house = { house_head: who };
      who.titles = [{ is_noble_family_title: true }];
      return true;
    }
    return false;
  },
});
function handover(sameHouse) {
  const old = { house: {}, is_alive: true, titles: [{ is_noble_family_title: true }] };
  old.house.house_head = old;
  const family = old.house;
  const next = { house: sameHouse ? family : { house_head: {} } };
  const throne = { holder: next };
  next['title:h_china'] = throne;
  const scopes = { wj_ab_old_emperor: old, wj_ab_successor: next, wj_ab_throne: throne };
  heritage.execute([titleCheck], next, scopes);
  assert.equal(next.house.house_head, next);
  assert.equal(old.house.house_head, old);
  assert.equal(old.house === family, !sameHouse);
  assert.equal(old.titles.length, 1);
  assert(!scopes.noble_family_suggested_liege);
}
handover(true);
handover(false);
console.log('PASS: full character-page kinship wiring and localization, lightweight roster terms and former-emperor estate handover.');
