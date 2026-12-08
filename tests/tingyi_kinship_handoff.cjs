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
    is_child_of: (character, scope) => character.father === scope.second || character.mother === scope.second,
    is_grandchild_of: (character, scope) => [character.father?.father, character.father?.mother, character.mother?.father, character.mother?.mother].includes(scope.second),
    is_uncle_or_aunt_of: () => false,
    is_nibling_of: () => false,
    is_spouse_of: (character, scope) => character.spouse === scope.second,
    is_cousin_of: (character, scope) => character.cousin === scope.second,
    is_close_or_extended_family_of: (character, scope) => character.father === scope.second,
    is_great_grandparent_of: () => false,
    is_great_grandchild_of: () => false,
    is_consort_of: () => false,
    has_RelationToMe_relation: character => Boolean(character.native_relation),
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

const royalTerms = loc.WJ_RoyalKinshipRelation.children.filter(node => node.key === 'text');
const royalLabel = (character, second) => one(royalTerms.find(node =>
  kin.check(node.children.find(part => part.key === 'trigger')?.children || [], character, {second, root: character})
), 'localization_key').value;
viewer.dynasty = {};
assert.equal(royalLabel(child(viewer), viewer), 'WJ_relation_family_detail');
assert.equal(royalLabel(child(child(child(parent))), viewer), 'WJ_relation_kinship_name');
assert.equal(royalLabel({dynasty: viewer.dynasty}, viewer), 'WJ_relation_family_detail');
assert.equal(royalLabel({dynasty: {}}, viewer), 'WJ_name_empty');
assert.equal(royalLabel(viewer, viewer), 'WJ_name_empty');
assert.equal(royalLabel(child(viewer)), 'WJ_name_empty');
assert.equal(royalLabel({spouse: viewer}, viewer), 'WJ_relation_light_kin');
assert.equal(royalLabel({native_relation: 'daughter-in-law'}, viewer), 'WJ_relation_light_kin');
const thirdCousin = child(child(child(child(ancestor))));
assert.equal(label(thirdCousin, viewer), 'WJ_kinship_paternal_third');
assert.equal(royalLabel(thirdCousin, viewer), 'WJ_relation_kinship_name');
assert.equal(royalLabel(thirdCousin, thirdCousin), 'WJ_name_empty', 'changing the throne holder changes the reference');
const courtRelative = {dynasty: viewer.dynasty, var: {wj_mufu_owner: viewer}};
assert.equal(royalLabel(courtRelative, viewer), 'WJ_relation_family_detail', 'court employment does not replace a family relation');

// Character-window role overrides delegate to the same detailed family dispatch as the roster.
const detail = loc.WJ_CharacterFamilyRelation;
const characterBranches = detail.children.filter(node => node.key === 'text');
assert.equal(one(characterBranches[0], 'localization_key').value, 'WJ_name_empty');
assert.equal(one(characterBranches[1], 'localization_key').value, 'WJ_relation_own_mufu');
assert.equal(one(characterBranches[2], 'localization_key').value, 'WJ_relation_native');
assert.equal(one(characterBranches.at(-1), 'localization_key').value, 'WJ_relation_family_detail');
const branches = loc.WJ_FamilyKinshipRelation.children.filter(node => node.key === 'text');
assert.equal(branches.slice(0, -1).length, 14);
assert.equal(one(branches.at(-1), 'fallback').value, 'yes');
const familyLabel = (character, second) => one(branches.find(node =>
  kin.check(node.children.find(part => part.key === 'trigger')?.children || [], character, {second, root: character})
), 'localization_key').value;
assert.equal(familyLabel(child(viewer), viewer), 'wj_mci3000_beta_Son');
assert.equal(familyLabel(child(viewer, true), viewer), 'wj_mci3000_beta_Daughter');
assert.equal(familyLabel(child(child(viewer)), viewer), 'wj_mci3000_beta_Grandson');
assert.equal(familyLabel(child(father), viewer), 'wj_mci3000_beta_Brother');
assert.equal(familyLabel({dynasty: viewer.dynasty}, viewer), 'wj_mci3000_beta_extended_relation');
for (const file of ['gui/WJ_baiguan_people.gui', 'gui/WJ_royal_pages.gui']) {
  const gui = read(file);
  assert(gui.includes("Character.Custom2('WJ_RoyalKinshipRelation', GetTitleByKey('h_china').GetHolder)"), file);
  assert(!gui.includes("Custom2('WJ_RoyalKinshipRelation', CouncilWindow.GetCharacter)"), file);
}
assert(read('gui/WJ_baiguan_people.gui').includes("Custom2('WJ_WaiqiRelation', GetPlayer.MakeScope.Var('wj_royal_waiqi_woman').Char)"));
for (const file of [
  'localization/simp_chinese/custom_localization/WJ_names_l_simp_chinese.yml',
  'localization/english/custom_localization/zz_tr_WJ_names_l_english.yml',
  'localization/japanese/custom_localization/WJ_names_l_japanese.yml',
  'localization/korean/custom_localization/WJ_names_l_korean.yml',
]) {
  assert(read(file).includes("WJ_relation_family_detail:0 \"[ROOT.Char.Custom2('WJ_FamilyKinshipRelation', SCOPE.sC('second'))]\""), file);
  assert(!read(file).includes('WJ_royal_clan_distant_relation:'), file);
}
assert.match(read('gui/window_character.gui'), /name = "character_relation_to_you"\s+text = "\[Character.Custom2\('WJ_CharacterFamilyRelation', GetPlayer\)\]"/);
const window = read('gui/window_character.gui');
const relationRows = window.slice(window.indexOf('type vbox_character_relation_and_ai'), window.indexOf('type hbox_character_panel_status'));
const relationTree = parse(relationRows.replace('type vbox_character_relation_and_ai = vbox', 'relation =').replace('blockoverride "character_panel_status_text"', 'status_text ='));
const livePlayer = one(one(relationTree, 'relation'), 'vbox');
assert.equal(one(livePlayer, 'visible').value, '"[GetPlayer.IsValid]"');
const [splitRow, compactRow] = livePlayer.children.filter(node => node.key === 'hbox');
const relationText = one(splitRow, 'text_multi');
const panelStatus = one(splitRow, 'hbox_character_panel_status');
const statusText = one(panelStatus, 'status_text');
const widthLimit = node => Number(one(node, 'maximumsize').children[0].key);
assert.equal(widthLimit(splitRow), 451, 'relation row fits beside the house panel');
assert.equal(widthLimit(relationText) + Number(one(splitRow, 'spacing').value) + widthLimit(panelStatus), widthLimit(splitRow));
assert.equal(widthLimit(statusText) + 20 + 2, widthLimit(panelStatus), 'reserve the icon and gap inside the right column');
for (const textColumn of [relationText, statusText]) {
  assert.equal(Number(one(textColumn, 'max_width').value), widthLimit(textColumn));
  assert.equal(one(textColumn, 'multiline').value, 'yes');
}
const [splitVisible, compactVisible, selfVisible] = [splitRow, compactRow, one(compactRow, 'text_single')].map(node => JSON.parse(one(node, 'visible').value));
for (const file of [
  'localization/simp_chinese/custom_localization/WJ_names_l_simp_chinese.yml',
  'localization/english/custom_localization/zz_tr_WJ_names_l_english.yml',
]) {
  const text = read(file);
  for (const relation of ['kin', 'rival', 'lover', 'friend']) {
    assert(text.includes(' WJ_panel_other_' + relation + ':0 "\\n'), file + ': ' + relation);
  }
}
assert.equal(one(loc.WJ_PanelOtherKin.children.filter(node => node.key === 'text').at(-1), 'localization_key').value, 'WJ_name_empty');
assert.match(splitVisible, /Not\( Character.IsLocalPlayer \)/);
assert.match(splitVisible, /Not\( StringIsEmpty\(/);
assert.equal(compactVisible, '[Not( ' + splitVisible.slice(1, -1) + ' )]');
assert.equal(selfVisible, '[Character.IsLocalPlayer]');
assert.match(relationRows, /text = "THIS_IS_YOU_STATIC"[\s\S]+?hbox_character_panel_status = \{\}/);

function checkEmployerGuards(node) {
  for (const [index, child] of (node.children || []).entries()) {
    if (child.key === 'is_court_position_employer') {
      assert.equal(node.children[index - 1]?.key, 'has_court_position');
      assert.equal(node.children[index - 1].value, one(child, 'court_position').value);
    }
    checkEmployerGuards(child);
  }
}
for (const id of ['WJ_CharacterFamilyRelation', 'WJ_PanelShizhong', 'WJ_PanelChamberlain', 'WJ_PanelDasima']) {
  checkEmployerGuards(loc[id]);
}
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
  for (const branch of branches) assert(keys.has(one(branch, 'localization_key').value));
  for (const term of termNames) assert(localization.includes("Custom2('" + term + "', SCOPE.sC('second'))"), term);
}

const placement = defs('common/scripted_effects/WJ_abdication_effects.txt').WJ_ab_prepare_placement;
const dynasty = defs('common/scripted_effects/WJ_peerage_effects.txt');
const titleCheck = placement.children.find(n => n.key === 'if' && JSON.stringify(one(n, 'limit')).includes('scope:wj_ab_throne'));
assert(titleCheck);
assert.match(JSON.stringify(one(titleCheck, 'limit')), /title:h_china/);
assert.equal(one(dynasty.WJ_peer_get_family, 'WJ_peer_get_family_for').children[0].value, 'top_liege');
const familyEffects = defs('common/scripted_effects/WJ_abdication_effects.txt');
const heritage = runner({
  triggers: {}, effects: familyEffects, values: {},
  primitives: {
    is_noble_family_title: (title, _, node) => Boolean(title.is_noble_family_title) === (node.value === 'yes'),
    WJ_peer_family_possible: () => true,
  },
  onEffect(node, who, scopes, args) {
    if (node.key === 'every_held_title') {
      for (const title of who.titles) {
        if (heritage.check(one(node, 'limit').children, title, scopes, args)) {
          heritage.execute(node.children.filter(n => n.key !== 'limit'), title, scopes, args);
        }
      }
      return true;
    }
    if (node.key === 'set_house_head') {
      const from = who.house_head;
      const to = heritage.resolve(node.value, who, scopes, args);
      const title = from.titles.find(t => t.is_noble_family_title);
      if (title) {
        from.titles = from.titles.filter(t => t !== title);
        to.titles.push(title);
        title.holder = to;
      }
      who.house_head = to;
      return true;
    }
    if (node.key === 'WJ_peer_get_family_for') {
      assert.equal(who, scopes.wj_ab_old_emperor);
      assert.equal(scopes.noble_family_suggested_liege, scopes.wj_ab_successor);
      who.house = { house_head: who };
      createFamily(who);
      return true;
    }
    if (node.key === 'create_noble_family_effect') {
      assert.equal(who.house.house_head, who);
      createFamily(who);
      return true;
    }
    return false;
  },
});
function createFamily(person) {
  const title = { is_noble_family_title: true, holder: person };
  person.titles.push(title);
  return title;
}
for (const branch of ['same', 'different-empty', 'different-existing', 'personal']) {
  const old = { house: {}, is_alive: true, titles: [] };
  old.house.house_head = old;
  const original = createFamily(old);
  const next = { house: branch === 'same' ? old.house : {}, titles: [] };
  const house = next.house;
  let existing;
  if (branch === 'different-existing') {
    house.house_head = { titles: [] };
    existing = createFamily(house.house_head);
  } else if (branch === 'personal') {
    house.house_head = next;
    existing = createFamily(next);
  } else if (branch !== 'same') house.house_head = { titles: [] };
  const throne = { holder: next };
  next['title:h_china'] = throne;
  const scopes = { root: next, wj_ab_old_emperor: old, wj_ab_successor: next, wj_ab_throne: throne };
  heritage.run('WJ_ab_capture_families', next, scopes);
  heritage.execute([titleCheck], next, scopes);
  assert.equal(next.house, house);
  assert.equal(next.house.house_head, next);
  assert.equal(old.house.house_head, old);
  assert.equal(old.titles.length, 1);
  assert.equal(next.titles.length, 1);
  assert.equal(original.holder, branch === 'same' ? next : old);
  if (existing) assert.equal(next.titles[0], existing);
  assert(!scopes.noble_family_suggested_liege);
}
console.log('PASS: kinship terms and all four cases of the shared imperial family estate handover.');
