'use strict';
const assert = require('node:assert/strict');
const { read, parse, byName, one, runner } = require('./helpers/ck3_effect_harness');

const defs = file => byName(parse(read(file)));
const titleHistory = defs('history/titles/zz_hd_190_titles.txt');
const before = defs('history/titles/00_uuii_184_start.txt');
const after = defs('history/titles/zz_hd_218_titles.txt');
const date = '190.1.1';
const county = 'c_uuii_p_2345';
const realm = 'd_chenguo';
const liu = 'liu_chong_4';
const luo = 'luo_jun';
const rank = 'WJ_mr_jiangjun_fuhan';
const countyIds = [county, ...'1435 2847 2913 4238 4658 599 606 6895 7092'.split(' ').map(id => 'c_uuii_p_' + id)];
assert.equal(one(one(titleHistory[realm], date), 'holder').value, luo);
for (const id of countyIds) {
  const history = one(titleHistory[id], date);
  assert.equal(one(history, 'holder').value, id === county ? liu : luo);
  const liege = history.children.find(node => node.key === 'liege') || one(one(before[id], '184.1.1'), 'liege');
  assert.equal(liege.value, realm, id);
  assert.equal(one(one(after[id], '218.1.1'), 'holder').value, 'cao_cao');
}
const bookmark = defs('common/bookmarks/bookmarks/00_bookmarks.txt').bm_hd_190.children
  .find(node => node.key === 'character' && node.children.some(field => field.key === 'history_id' && field.value === liu));
assert.equal(one(bookmark, 'title').value, county);
assert(one(defs('common/subject_contracts/contracts/zz_WJ_celestial_provinces.txt').celestial_provinces, 'obligation_levels')
  .children.some(node => node.key === 'celestial_province_military'));
assert(defs('common/traits/WJ_military_rank_traits.txt')[rank]);
assert.equal(one(defs('common/scripted_triggers/WJ_military_rank_names.txt')[rank + '_available'], 'always').value, 'no');

const history = one(one(defs('history/characters/01_peiguo_liu.txt')[liu], date), 'effect');
const warlords = defs('common/scripted_triggers/zz_hd_hist_warlords_triggers.txt');
const aspirations = defs('common/scripted_triggers/zz_hd_asp_triggers.txt');
const names = defs('common/scripted_triggers/WJ_name_triggers.txt');
const triggers = {
  hd_hw_chen_start_layout_trigger: warlords.hd_hw_chen_start_layout_trigger,
  hd_asp_lc_baojing_main_trigger: aspirations.hd_asp_lc_baojing_main_trigger,
  WJ_name_peer_is_primary: names.WJ_name_peer_is_primary,
  WJ_name_xiang_trigger: names.WJ_name_xiang_trigger,
  WJ_name_title_office_can_use_full: names.WJ_name_title_office_can_use_full,
  WJ_name_title_office_full: names.WJ_name_title_office_full,
  WJ_name_title_office_full_default: names.WJ_name_title_office_full_default
};
// Native setters are modeled here. Loading order, diarchy selection and the
// GUI click handling and actual localization rendering still require the game.
const traces = {
  designate_diarch: 'designated',
  try_start_diarchy: 'diarchy',
  set_diarch: 'diarch',
  set_diarchy_swing: 'swing',
  add_trait: 'trait'
};
const engine = runner({
  effects: {}, values: {}, triggers,
  primitives: {
    game_start_date: (context, scopes, node) => scopes.start === node.value,
    has_diarchy_type: (context, scopes, node) => context.diarchy === node.value,
    hd_asp_duchy_trigger: context => context.directControl,
    hd_asp_dong_dead_trigger: context => context.dongDead,
    WJ_peer_valid: context => context.validPeer,
    WJ_peer_realm_head: context => context.isHanEmperor,
    WJ_name_local_official_display_trigger: () => true,
    can_have_external_ruler_puppet_trigger: () => false,
    has_pam_dlc_trigger: () => true,
    is_ai: (actor, scopes, n) => !!actor.is_ai === (n.value === 'yes'),
    has_government: (actor, scopes, n) => actor.government === n.value,
    is_landless_type_title: (context, scopes, node) => !!context.landless === (node.value === 'yes')
  },
  onEffect(node, context, scopes) {
    if (node.key in traces) {
      context[traces[node.key]] = engine.resolve(node.value, context, scopes) ?? node.value;
      return true;
    }
    if (node.key === 'vassal_contract_set_obligation_level') {
      context.contract = [one(node, 'type').value, one(node, 'level').value];
      return true;
    }
    if (node.key === 'hd190_peer_wang_effect') {
      assert(scopes.hd190_peer_issuer?.isHanEmperor);
      assert.equal(one(node, 'WHO').value, liu);
      assert.equal(one(node, 'NAME').value, realm);
      context.chenPeerGranted = true;
      return true;
    }
    if (node.key === 'spawn_army') {
      assert.equal(context, scopes.root);
      assert.equal(one(node, 'name').value, 'hd190_liu_chong_army');
      assert.equal(engine.resolve(one(node, 'location').value, context, scopes), context.capital_province);
      assert.equal(one(node, 'origin').value, 'capital_province');
      assert.equal(one(node, 'uses_supply').value, 'yes');
      assert.equal(one(node, 'inheritable').value, 'yes');
      const troops = node.children.filter(field => field.key === 'men_at_arms');
      assert.deepEqual(troops.map(group => [one(group, 'type').value, Number(one(group, 'men').value)]),
        [['crossbowmen', 500], ['light_footmen', 500]]);
      context.startArmies = (context.startArmies || 0) + 1;
      return true;
    }
    if (node.key === 'add_character_flag' && node.value === 'hd190_liu_chong_army_paid') {
      (context.flags ||= []).push(node.value);
      return true;
    }
    if (node.key === 'set_puppet') {
      const target = engine.resolve(one(node, 'target').value, context, scopes);
      assert.equal(one(node, 'type').value, 'external_ruler_puppet');
      target.puppeteer = context;
      return true;
    }
    return false;
  }
});
function actors() {
  const refs = {};
  const make = fields => Object.assign(Object.create(refs), fields);
  const fief = make({ tier: 2, is_noble_family_title: false });
  const commandery = make({ tier: 3, is_noble_family_title: false, vars: {} });
  const chancellor = make({ titles: [commandery], primary_title: commandery });
  const prince = make({ titles: [fief], primary_title: fief, liege: chancellor, capital_province: {}, dongDead: true,
    directControl: false, validPeer: true, is_alive: true, vars: { wj_peer_name: commandery } });
  commandery.holder = chancellor;
  commandery.vars.wj_peer_xiang_owner = prince;
  fief.holder = prince;
  Object.assign(refs, {
    'title:h_china': { holder: { isHanEmperor: true } },
    ['character:' + liu]: prince, ['character:' + luo]: chancellor, ['title:' + county]: fief, ['title:' + realm]: commandery
  });
  return { prince, chancellor, fief, commandery };
}
const canKeepPuppet = one(defs('common/puppets/types/pam_puppet_types.txt').external_ruler_puppet, 'can_have').children;
for (const start of ['184.1.1', date, '218.1.1']) {
  const { prince, chancellor } = actors();
  const scopes = { start, root: prince };
  engine.execute(history.children, prince, scopes);
  assert.equal(prince.startArmies, start === date ? 1 : undefined);
  assert.equal(prince.trait, start === date ? rank : undefined);
  assert.equal(prince.chenPeerGranted, start === date ? true : undefined);
  assert.equal(scopes.hd190_peer_issuer, undefined);
  assert.equal(chancellor.diarch, start === date ? prince : undefined);
  assert.equal(chancellor.puppeteer, start === date ? prince : undefined);
  assert.equal(engine.check(canKeepPuppet, prince, scopes), start === date);
  if (start === date) {
    assert.deepEqual(prince.contract, ['celestial_provinces', 'celestial_province_military']);
    assert.equal(chancellor.swing, 60);
    engine.execute(history.children, prince, scopes);
    assert.equal(prince.startArmies, 1, 'The army can only be awarded once');
  }
}
const { prince, chancellor, fief, commandery } = actors();
const scopes = { start: date, root: prince };
const ambition = triggers.hd_asp_lc_baojing_main_trigger.children;
assert(!engine.check(ambition, prince, scopes));
engine.execute(history.children, prince, scopes);
assert(engine.check(ambition, prince, scopes));
prince.flags = ['hd_asp_lc_submitted_yuan_shu'];
assert(!engine.check(ambition, prince, scopes));
prince.flags = [];
delete chancellor.puppeteer;
delete chancellor.diarch;
assert(!engine.check(ambition, prince, scopes));
assert(!engine.check(canKeepPuppet, prince, scopes));
prince.directControl = true;
assert(engine.check(ambition, prince, scopes));
const protectedLayout = triggers.hd_hw_chen_start_layout_trigger.children;
assert(engine.check(protectedLayout, prince, scopes));
delete prince.liege;
assert(!engine.check(protectedLayout, prince, scopes));
for (const [file, effect] of [
  ['zz_hd_hist_warlords_effects.txt', 'hd_hw_spawn_all_effect'],
  ['zz_hd184r_placement_effects.txt', 'hd184r_hw_adjust_all_effect']
]) {
  const branch = one(defs('common/scripted_effects/' + file)[effect], 'character:' + liu);
  assert.equal(one(one(one(branch, 'if'), 'limit'), 'hd_hw_chen_start_layout_trigger').value, 'no');
}
const peer = triggers.WJ_name_peer_is_primary.children;
assert(!engine.check(peer, prince, scopes), 'Yangxia is neither the Chen peerage source nor its original food title');
prince.vars.wj_peer_food = fief;
assert(engine.check(peer, prince, scopes), 'Holding the actual food title should suppress the local office');
delete prince.vars.wj_peer_food;
const xiang = triggers.WJ_name_xiang_trigger.children;
assert(engine.check(xiang, chancellor, { root: chancellor }), 'Luo Jun is Chancellor while holding Chen');
prince.primary_title = commandery;
commandery.holder = prince;
assert(engine.check(peer, prince, scopes));
assert(!engine.check(xiang, prince, scopes), 'Liu Chong cannot be the chancellor of his own peerage');
prince.is_alive = false;
assert(!engine.check(peer, prince, scopes));

const loc = read('localization/simp_chinese/custom_localization/WJ_names_l_simp_chinese.yml');
for (const [key, kind, office] of [
  ['WJ_name_commandery_office', 'commandery', '太守'], ['WJ_name_county_magistrate', 'county', '令'],
  ['WJ_name_county_chief', 'county', '长'], ['WJ_peer_xiang_office', 'state', '相']
]) {
  const raw = loc.split(/\r?\n/).find(line => line.trimStart().startsWith(key + ':'));
  assert(raw.includes('GetBaseNameNoTierNoTooltip]$WJ_hanjin_office_full_' + kind + '$' + office));
}

const defaults = one(names.WJ_name_title_office_full_default, 'OR').children.map(node => node.value);
assert.equal(defaults.length, 22);
assert.equal(new Set(defaults).size, defaults.length);
assert.deepEqual(defaults.filter(key => key.startsWith('title:c_')), ['title:c_uuii_p_4262', 'title:c_uuii_p_6063']);
for (const id of ['d_chenguo', 'd_dongjun']) assert(defaults.includes('title:' + id));
for (const id of [county, 'd_henei']) assert(!defaults.includes('title:' + id));
const gui = defs('common/scripted_guis/WJ_title_office_customization.txt');
const toggle = gui.WJ_title_office_full_toggle;
const readFull = gui.WJ_title_office_full_read;
const custom = defs('common/customizable_localization/WJ_name_offices.txt').WJ_HanjinOfficeFull;
const full = one(custom.children.find(node => node.key === 'text'), 'trigger');
const root = { is_alive: true, governmentFlags: ['government_is_celestial'] };
const titlesByKey = Object.fromEntries(defaults.map(key => [key, {}]));
function renderOffice(title, name, kind, office) {
  root.primary_title = title;
  const checked = engine.check(full.children, root, { root });
  const suffix = ({commandery:'郡', county:'县', state:'国'})[kind];
  assert(loc.includes("ROOT.Char.Custom('WJ_HanjinOfficeFull') ) )") && loc.includes("'" + suffix + "' )]"));
  return name + (checked ? suffix : '') + office;
}
const cEast = Object.assign(Object.create(titlesByKey), { holder: root, tier: 3, is_noble_family_title: false, vars: {} });
titlesByKey['title:d_dongjun'] = cEast;
const secondary = Object.assign(Object.create(titlesByKey), { holder: root, tier: 2, is_noble_family_title: false, vars: {} });
const editor = { root, office_title: cEast };
assert(engine.check(one(toggle, 'is_valid').children, root, editor));
assert(engine.check(one(readFull, 'is_shown').children, root, editor));
assert.equal(renderOffice(cEast, '东', 'commandery', '太守'), '东郡太守');
const chen = Object.assign(Object.create(titlesByKey), { tier: 3, is_noble_family_title: false });
titlesByKey['title:d_chenguo'] = chen;
assert.equal(renderOffice(chen, '陈', 'state', '相'), '陈国相');
const mei = Object.assign(Object.create(titlesByKey), { tier: 2, is_noble_family_title: false });
titlesByKey['title:c_uuii_p_891'] = mei;
assert.equal(renderOffice(mei, '郿城', 'county', '令'), '郿城令');
const republic = {is_alive:true, governmentFlags:[], government:'republic_government'};
const town = Object.assign(Object.create(titlesByKey), {tier:2, is_noble_family_title:false, holder:republic, vars:{}});
republic.primary_title = town;
const editTown = {root:republic,office_title:town};
assert(engine.check(one(toggle, 'is_shown').children, republic, editTown));
assert(engine.check(one(toggle, 'is_valid').children, republic, editTown));
assert(!engine.check(one(readFull, 'is_shown').children, republic, editTown));
engine.execute(one(toggle,'effect').children, republic, editTown);
assert(engine.check(one(readFull, 'is_shown').children, republic, editTown));
republic.primary_title = {tier:3};
assert(!engine.check(one(toggle,'is_shown').children, republic, editTown));
const native = defs('common/customizable_localization/WJ_native_names.txt');
const primaryStem = native.WJ_NativePrimaryTitleStem.children.find(node => node.key === 'text');
assert.equal(one(primaryStem, 'localization_key').value, 'WJ_peer_name_title');
assert.equal(one(native.WJ_NativeCountyRank.children.find(node => node.key === 'text'), 'localization_key').value, 'WJ_native_primary_peer_rank');
const rankTrigger = one(native.WJ_NativeCountyRank.children.find(node => node.key === 'text'), 'trigger');
prince.is_alive = true;
prince.primary_title = fief;
prince.vars.wj_peer_food = fief;
prince.governmentFlags = root.governmentFlags;
assert(engine.check(one(primaryStem, 'trigger').children, prince, { root: prince }));
assert(engine.check(rankTrigger.children, prince, { root: prince }));
delete prince.vars.wj_peer_food;
assert(!engine.check(one(primaryStem, 'trigger').children, prince, { root: prince }));
engine.execute(one(toggle, 'effect').children, root, editor);
assert.equal(renderOffice(cEast, '东', 'commandery', '太守'), '东太守');
assert(!engine.check(one(readFull, 'is_shown').children, root, editor));
assert.equal(renderOffice(secondary, '阳夏', 'county', '令'), '阳夏令');
engine.execute(one(toggle, 'effect').children, root, { root, office_title: secondary });
assert.equal(renderOffice(secondary, '新原', 'county', '令'), '新原县令');
assert.equal(renderOffice(cEast, '东', 'commandery', '太守'), '东太守');
const heir = { is_alive: true, governmentFlags: root.governmentFlags, primary_title: secondary };
secondary.holder = heir;
assert(engine.check(full.children, heir, { root: heir }));
assert(!engine.check(one(toggle, 'is_valid').children, root, { root, office_title: secondary }));
assert(!engine.check(one(toggle, 'is_shown').children, root, { root }));
secondary.is_noble_family_title = true;
assert(!engine.check(full.children, heir, { root: heir }));
const renameGui = read('gui/window_title_customization.gui');
assert(renameGui.includes('TitleCustomizationWindow.ToggleUsesDefiniteForm'));
assert(renameGui.includes("AddScope('office_title', TitleCustomizationWindow.GetTitle.MakeScope)"));
assert(renameGui.includes("GetScriptedGui('WJ_title_office_full_toggle').Execute"));
assert(renameGui.includes("GetScriptedGui('WJ_title_office_full_read').IsShown"));
assert.equal([...renameGui.matchAll(/TitleCustomizationWindow.OnClickFinish/g)].length, 1);

const estates = parse(read('history/titles/zz_hd_190_titles.txt')).children
  .filter(node => /^c_hd(?:184)?_nf_/.test(node.key))
  .flatMap(node => node.children.filter(d => d.key === date && d.children.some(n => n.key === 'effect'))
    .map(d => [node.key, d]));
assert.equal(estates.length, 20);
for (const [id, holder, liege] of [
  ['c_hd_nf_pengcheng_liu', 'liu_xie', 'h_china'],
  ['c_hd_nf_famous_h_house_111010016007013', 'yang_biao', 'h_china'],
  ['c_hd184_nf_jiuquan_huang', 'huang_juan', 'd_wuwei'],
]) {
  const [, setup] = estates.find(([key]) => key === id);
  assert.equal(one(setup, 'holder').value, holder);
  assert.equal(one(setup, 'liege').value, liege);
}
for (const [, setup] of estates) {
  assert.equal(one(setup, 'government').value, 'celestial_government');
  assert.equal(one(one(one(setup, 'effect'), 'destroy_landless_title_no_tgp_dlc_effect'), 'DATE').value, date);
}
assert.equal(estates.filter(([key]) => key === 'c_hd_nf_famous_h_house_111010250025013').length, 0);
console.log('PASS: saved title toggle, both defaults, exclusive title scope, changed holder, expected office strings and 20 estate changes. Native rendering and persistent saves NOT RUN.');
console.log('PASS: Chen title/county history, bookmark, one 1,000-man starting army, staged regency and puppet scopes, the active aspiration, both placement guards and titular-vs-local name branches.');

const choice = defs('events/zz_hdn_lc_events.txt')['hdn_lc.1001'];
const aspChoice = defs('events/zz_hd_asp_events.txt')['hd_asp.0008'];
const afterChoice = one(one(aspChoice, 'after'), 'if');
assert.equal(one(afterChoice, 'trigger_event').value, 'hdn_lc.1001');
assert.equal(aspChoice.children.filter(n => n.key === 'option').length, 3);
assert.equal(one(one(choice, 'immediate'), 'add_character_flag').value, 'hdn_lc_takeover_offered');
assert.equal(one(one(one(choice, 'trigger'), 'NOT'), 'has_character_flag').value, 'hdn_lc_takeover_offered');
const [accept, refuse] = choice.children.filter(n => n.key === 'option');
assert.equal(one(one(accept, 'trigger'), 'hdn_lc_takeover_available_trigger').value, 'yes');
assert.equal(one(accept, 'hdn_lc_takeover_effect').value, 'yes');
assert.equal(one(one(accept, 'ai_chance'), 'base').value, '0');
assert.equal(one(one(refuse, 'ai_chance'), 'base').value, '100');
assert.deepEqual(refuse.children.map(n => n.key), ['name', 'ai_chance']);
const available = defs('common/scripted_triggers/zz_hdn_lc_triggers.txt').hdn_lc_takeover_available_trigger;
assert.equal(one(available, 'game_start_date').value, date);
assert.equal(one(available, 'this').value, 'character:' + liu);
assert.equal(one(available, 'has_title').value, 'title:' + county);
const oldLord = one(available, 'character:' + luo);
assert.equal(one(oldLord, 'is_independent_ruler').value, 'yes');
assert(oldLord.children.some(n => n.key === 'has_title' && n.value === 'title:' + realm));
assert(oldLord.children.some(n => n.key === 'has_title' && n.value === 'title:c_uuii_p_2847'));
const transfer = one(defs('common/scripted_effects/zz_hdn_lc_effects.txt').hdn_lc_takeover_effect, 'if');
const collect = one(one(transfer, 'character:' + luo), 'every_held_title');
assert.equal(one(one(one(collect, 'limit'), 'NOT'), 'this').value, 'title:c_uuii_p_2847');
assert(transfer.children.findIndex(n => n.key === 'hd_nbc_become_independent_effect') < transfer.children.findIndex(n => n.key === 'create_title_and_vassal_change'));
assert.equal(one(one(one(transfer, 'title:' + realm), 'change_title_holder_include_vassals'), 'holder').value, 'scope:hdn_lc_new_lord');
assert.equal(one(one(transfer, 'every_in_list'), 'list').value, 'hdn_lc_transfer_counties');
const settle = transfer.children.filter(n => n.key === 'if').at(-1);
assert.equal(one(settle, 'set_primary_title_to').value, 'title:' + realm);
assert.equal(one(one(one(settle, 'scope:hdn_lc_old_lord'), 'hd_nbc_swear_fealty_effect'), 'LIEGE').value, 'scope:hdn_lc_new_lord');
const generatedState = JSON.parse(read('tools/hd190/_state190.json')).state;
assert.equal(generatedState[realm].h, luo);
for (const id of countyIds) assert.equal(generatedState[id].h, id === county ? liu : luo);
for (const f of ['localization/simp_chinese/zz_hdn_lc_l_simp_chinese.yml','localization/english/zz_tr_hdn_lc_l_english.yml']) {
  const loc=read(f);
  for (const key of ['t','desc','a','a.tt','b']) assert(loc.includes(' hdn_lc.1001.'+key+':'), f+':'+key);
}
console.log('PASS: Chen optional takeover: all three aspirations, one-shot prompt, refusal unchanged, guarded title and county transfer, restoration-state agreement, both localization files.');
