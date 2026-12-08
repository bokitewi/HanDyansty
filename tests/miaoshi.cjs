'use strict';

const assert = require('node:assert/strict');
const { read, parse, one, byName, runner } = require('./helpers/ck3_effect_harness');
const defs = file => byName(parse(read(file)));

const actions = defs('common/on_action/WJ_tianjia_miaoshi_on_actions.txt');
const events = defs('events/WJ_tianjia_miaoshi_events.txt');
const effects = {
  ...defs('common/scripted_effects/WJ_tianjia_miaoshi_effects.txt'),
  ...defs('common/scripted_effects/WJ_abdication_effects.txt'),
  ...defs('common/scripted_effects/WJ_realm_memorial_effects.txt'),
};
const triggers = defs('common/scripted_triggers/WJ_tianjia_miaoshi_triggers.txt');
const names = defs('common/customizable_localization/WJ_tianjia_miaoshi_names.txt');
const is = property => (person, scopes, node) => Boolean(person[property]) === (node.value === 'yes');

const engine = runner({
  effects, triggers, values: defs('common/script_values/WJ_tianjia_miaoshi_values.txt'),
  primitives: {
    is_target_in_variable_list: (target, scopes, node, args) =>
      target.lists?.[one(node, 'name').value]?.includes(engine.resolve(one(node, 'target').value, target, scopes, args)) ?? false,
    has_variable_list: (target, scopes, node) => Object.hasOwn(target.lists || {}, node.value),
    any_in_list: (target, scopes, node) => {
      assert.equal(one(node, 'always').value, 'yes');
      assert(Object.hasOwn(target.lists || {}, one(node, 'variable').value), 'engine reports reads of undefined lists');
      return (target.lists?.[one(node, 'variable').value]?.length || 0) > 0;
    },
    WJ_fief_qin_is_main: is('mainFief'),
    WJ_inner_emperor_trigger: is('emperor'),
    WJ_name_actual_emperor_trigger: is('emperor'),
    WJ_rf_has_fief: is('fief'),
    WJ_cr_crowned_king: is('king'),
    WJ_cr_local_empire_title: is('territorialEmpire'),
    any_character_situation: () => false,
    has_trait: (person, scopes, node) => person.traits.includes(node.value),
    has_dead_character_variable: (person, scopes, node) => Object.hasOwn(person.dead || {}, node.value),
    'dead_var:wj_miaoshi_custom_ending': (person, scopes, node) => person.dead.wj_miaoshi_custom_ending === Number(node.value),
  },
  onEffect(node, target, scopes, args) {
    if (['WJ_name_save_memorial_value', 'WJ_name_save_memorial_field', 'WJ_name_before_death', 'WJ_miaoshi_initialize_effect', 'WJ_name_store_memorial_field', 'debug_log', 'debug_log_scopes'].includes(node.key)) return true;
    if (['add_to_variable_list', 'remove_list_variable'].includes(node.key)) {
      const name = one(node, 'name').value;
      const items = ((target.lists ||= {})[name] ||= []);
      const item = engine.resolve(one(node, 'target').value, target, scopes, args);
      if (node.key === 'add_to_variable_list') items.push(item);
      else target.lists[name] = items.filter(existing => existing !== item);
      return true;
    }
    if (node.key === 'add_character_modifier') {
      (target.modifiers ||= []).push(one(node, 'modifier').value);
      return true;
    }
    if (node.key === 'remove_character_modifier') {
      target.modifiers = target.modifiers.filter(modifier => modifier !== node.value);
      return true;
    }
    if (node.key === 'every_held_title') {
      const limit = one(node, 'limit');
      for (const title of target.titles) {
        if (engine.check(limit.children, title, scopes, args))
          engine.execute(node.children.filter(n => n !== limit), title, scopes, args);
      }
      return true;
    }
    if (node.key === 'every_in_list' && node.children.some(n => n.key === 'variable')) {
      for (const item of target.lists?.[one(node, 'variable').value] || []) {
        const local = { ...scopes, prev: target };
        const limit = node.children.find(n => n.key === 'limit');
        if (!limit || engine.check(limit.children, item, local, args))
          engine.execute(node.children.filter(n => n.key !== 'variable' && n !== limit), item, local, args);
      }
      return true;
    }
    if (node.key === 'add_trait') target.traits.push(node.value);
    else if (node.key === 'create_character') scopes[one(node, 'save_scope_as').value] = { is_alive: true, vars: {} };
    else if (node.key === 'give_nickname') {
      target.nickname = node.value === 'WJ_realm_frozen_name' ? target.vars.wj_realm_source_title.name : node.value;
    } else if (node.key === 'death') {
      target.is_alive = false;
      target.vars = {};
    } else if (node.key === 'make_unprunable') {
      assert.equal(target.is_alive, false);
    } else if (node.key === 'set_dead_character_variable') {
      assert.equal(target.is_alive, false);
      const key = one(node, 'name').value;
      const value = engine.resolve(one(node, 'value').value, target, scopes, args);
      target.dead[key] = value;
      target['dead_var:' + key] = value;
    } else if (node.key === 'change_first_name') {
      assert.equal(node.value, 'WJ_miaoshi_custom_input_name');
      assert.equal(target.is_alive, true);
      assert(scopes.wj_miaoshi_name_author.stem, 'an uncommitted blank must never reach this effect');
      target.firstName = scopes.wj_miaoshi_name_author.stem;
    } else if (node.key === 'remove_localized_text') {
      delete target.stem;
    } else if (node.key === 'ZunFengShiHao_event_effect') {
      target.proceedsToShihao = true;
    } else if (node.key === 'trigger_event') {
      const payload = key => node.children?.find(entry => entry.key === key)?.value;
      const timer = payload('on_action');
      if (timer && timer.startsWith('WJ_health_')) {
        (target.timers ||= []).push({ id: timer, days: engine.number(one(node, 'days'), target, scopes, args), scopes: { ...scopes } });
        return true;
      }
      target.events.push({
        id: node.value ?? payload('on_action') ?? payload('id'),
        days: Number(payload('days') ?? 0),
        target,
        scopes: { ...scopes, root: target },
      });
    } else return false;
    return true;
  },
});

const dynasty = { vars: {} };
const actualHeir = { dynasty, emperor: true, is_alive: true, events: [] };
const otherHeir = { dynasty, events: [] };
const throne = { tier: 5, name: '汉', territorialEmpire: true, current_heir: otherHeir, events: [] };
const ruler = {
  emperor: true, dynasty, traits: [], is_alive: true, dead: {}, events: [], vars: {
    Dengji_sub_realm_var: 20, SanGong_XiongZhu_var: 30, SanGong_HunJun_var: 10,
  },
  primary_title: throne, primary_heir: otherHeir,
  titles: [throne], age: 40, sub_realm_size: 20, prestige_level: 1,
};

function accession(type, previousHolder) {
  const scopes = { root: ruler, title: throne, transfer_type: type, previous_holder: previousHolder };
  const action = actions.WJ_miaoshi_accession;
  if (engine.check(one(action, 'trigger').children, ruler, scopes)) {
    engine.execute(one(action, 'effect').children, ruler, scopes);
  }
}

accession('flag:inheritance', { dynasty });
assert.equal(ruler.vars.wj_miaoshi_founded_throne, undefined);
throne.previous_holder = { dynasty };
accession('flag:created');
assert.equal(ruler.vars.wj_miaoshi_founded_throne, undefined, 'Recreated old throne');
delete throne.previous_holder;
accession('flag:created');
assert.equal(ruler.vars.wj_miaoshi_founded_throne, throne);
assert.equal(ruler.traits.includes('SanGong_KaiGuo'), false, 'Founder classification waits for death');

assert.equal(engine.check(one(actions.WJ_health_on_memorial_gain, 'trigger').children, ruler,
  { root: ruler, title: throne }), false, 'ordinary title gains never enumerate an absent memorial list');

const funeral = actions.WJ_miaoshi_death;
const queue = person => {
  const scopes = { root: person };
  assert(engine.check(one(funeral, 'trigger').children, person, scopes));
  const priorCount = throne.events.length;
  engine.execute(one(funeral, 'effect').children, person, scopes);
  assert.equal(person.events.length, 0);
  assert.equal(throne.events.length, priorCount + 1);
  const relay = throne.events.at(-1);
  assert.equal(relay.id, 'WJ_miaoshi_dispatch_imperial');
  assert.equal(relay.days, 3);
  assert.equal(relay.target, throne, 'the deferred callback is anchored to the title through consecutive deaths');
  assert.equal(relay.scopes.XianDi, person);
  return relay;
};
function deliver(relay) {
  const handler = actions[relay.id];
  assert(!handler.children.some(node => node.key === 'trigger'), 'late checks must not prevent queuing while the emperor lives');
  engine.execute(one(handler, 'effect').children, relay.target, relay.scopes);
}
const first = queue(ruler);
assert(ruler.traits.includes('SanGong_KaiGuo'));
const secondRuler = { ...ruler, traits: [], vars: { ...ruler.vars }, dead: {}, events: [] };
delete secondRuler.vars.wj_miaoshi_founded_throne;
delete throne.current_heir;
throne.holder = secondRuler;
throne.name = '后汉';
ruler.is_alive = false;
ruler.days_since_death = 3;
const second = queue(secondRuler);
assert.deepEqual(secondRuler.traits, ['SanGong_ShouCheng']);

secondRuler.is_alive = false;
secondRuler.days_since_death = 3;
throne.holder = actualHeir;
throne.name = '改元后';
deliver(first);
deliver(second);
assert.deepEqual(otherHeir.events, []);
assert.deepEqual(actualHeir.events.map(event => [event.id, event.days, event.scopes.XianDi]),
  [['HuangDi_miaoshi.009', 0, ruler], ['HuangDi_miaoshi.009', 0, secondRuler]]);
assert.equal(ruler.dead.wj_realm_frozen_label.nickname, '汉');
assert.equal(secondRuler.dead.wj_realm_frozen_label.nickname, '后汉');

const foreign = { emperor: true, dynasty: {}, is_alive: true, events: [] };
for (const holder of [foreign, undefined]) {
  const deceased = { ...secondRuler, is_alive: true, traits: [], dead: {}, events: [] };
  throne.holder = deceased;
  const relay = queue(deceased);
  deceased.is_alive = false;
  throne.holder = holder;
  deliver(relay);
  assert.equal(deceased.dead.wj_realm_frozen_label.nickname, '改元后');
}
assert.deepEqual(foreign.events, [], 'different dynasty never receives the old court case');

// Two deceased emperors can be adjudicated by the same living successor.
assert.deepEqual(actualHeir.lists.wj_health_cases, [ruler, secondRuler]);
assert.deepEqual(actualHeir.modifiers, ['WJ_handoff_health']);
assert.deepEqual(actualHeir.timers.map(timer => timer.days), [57, 57]);
const close = deceased => engine.run('WJ_health_close_memorial', actualHeir,
  { root: actualHeir, XianDi: deceased, wj_health_memorial_title: throne });
close(ruler);
close(ruler);
assert.deepEqual(actualHeir.modifiers, ['WJ_handoff_health']);
const due = defs('common/on_action/WJ_abdication_on_actions.txt');
for (const timer of actualHeir.timers)
  engine.execute(one(due[timer.id], 'effect').children, actualHeir, timer.scopes);
assert.deepEqual(actualHeir.modifiers, []);
assert.equal(actualHeir.events.length, 2, 'expiry does not choose a posthumous name');
secondRuler.days_since_death = 60;
engine.run('WJ_health_open_memorial', actualHeir, { root: actualHeir, XianDi: secondRuler });
assert.equal(actualHeir.timers.length, 2, 'a late dispatch cannot re-arm an expired case');

// Fief actually transfers to another person than the predicted heir. The office check and funeral share health once.
const fief = { mainFief: true, events: [], vars: {} };
const lateDuke = { ...ruler, emperor: false, fief: true, traits: [], events: [], is_alive: true,
  vars: { ...ruler.vars, wj_rf_owned_title: fief, wj_rf_miaoshi_rank: 1 }, titles: [fief] };
const successor = { dynasty, is_alive: true, events: [] };
fief.holder = lateDuke;
fief.current_heir = otherHeir;
engine.execute(one(funeral, 'effect').children, lateDuke, { root: lateDuke });
const fiefRelay = fief.events.at(-1);
assert.equal(fiefRelay.id, 'WJ_miaoshi_dispatch_fief');
lateDuke.is_alive = false;
lateDuke.days_since_death = 0;
fief.holder = successor;
engine.execute(one(actions.WJ_health_on_memorial_gain, 'effect').children, successor, { root: successor, title: fief });
assert.deepEqual(successor.timers.map(timer => timer.days), [60]);
const caseScopes = { root: successor, wj_health_case: 19 };
engine.run('WJ_health_begin', successor, caseScopes, { KEY: 'scope:wj_health_case', DAYS: 3, TIMEOUT: 'WJ_health_power_due' });
engine.run('WJ_health_end', successor, caseScopes, { KEY: 'scope:wj_health_case' });
assert.deepEqual(successor.modifiers, ['WJ_handoff_health']);
lateDuke.days_since_death = 3;
deliver(fiefRelay);
assert.equal(successor.events.at(-1).id, 'WJ_rf_shihao.1');
assert.deepEqual(successor.timers.map(timer => timer.days), [60, 3], 'day three does not restart the funeral timer');
engine.run('WJ_health_close_memorial', successor, successor.events.at(-1).scopes);
assert.deepEqual(successor.modifiers, []);

// Publication releases the regent and the new monarch. Placement still protects the previous emperor.
const regent = { is_alive: true }, monarch = { is_alive: true }, retired = { is_alive: true };
const crown = { vars: { wj_deposition_health_case: 31, wj_deposition_health_regent: regent,
  wj_deposition_health_monarch: monarch } };
regent['title:h_china'] = crown;
for (const actor of [regent, monarch, retired])
  engine.run('WJ_health_begin', actor, { root: actor, wj_health_case: 31 },
    { KEY: 'scope:wj_health_case', DAYS: 60, TIMEOUT: 'WJ_health_power_due' });
engine.run('WJ_health_finish_deposition', regent, { root: regent, wj_health_case: 30 });
assert.deepEqual(regent.modifiers, ['WJ_handoff_health'], 'superseded proclamation');
engine.run('WJ_health_finish_deposition', regent, { root: regent, wj_health_case: 31 });
assert.deepEqual(regent.modifiers, []);
assert.deepEqual(monarch.modifiers, []);
assert.deepEqual(retired.modifiers, ['WJ_handoff_health']);
assert.deepEqual(crown.vars, {});
engine.run('WJ_health_end', retired, { root: retired, wj_health_case: 31 }, { KEY: 'scope:wj_health_case' });
assert.deepEqual(retired.modifiers, []);

const inputPage = events['HuangDi_miaoshi.008'];
const widget = one(inputPage, 'widget');
assert.equal(one(widget, 'gui').value, '"event_window_widget_enter_text"');
assert.deepEqual(one(one(widget, 'controller'), 'data').children.map(node => node.key), ['key'],
  'the native widget requires text without a prefilled option');
const chooser = { vars: {} };
const cases = [];
for (const [button, ending, key, suffix, stem] of [['a', 1, 'zu', '祖', '文'], ['b', 2, 'zong', '宗', '宣']]) {
  const option = inputPage.children.find(node =>
    node.key === 'option' && one(node, 'name').value === 'HuangDi_miaoshi.008.' + button);
  const deceased = { dynasty, is_alive: false, dead: {}, traits: [] };
  chooser.stem = stem;
  engine.execute([one(option, 'hidden_effect')], chooser, { root: chooser, XianDi: deceased });
  assert.equal(deceased.dead.wj_miaoshi_custom_ending, ending);
  assert.equal(deceased.nickname, 'Tianzi_miaohao');
  assert.equal(chooser.stem, undefined, 'the draft is cleared only after the first-name snapshot');
  assert.equal(chooser.proceedsToShihao, true);
  cases.push({ deceased, key, suffix, stem });
}
for (const { deceased, key, suffix, stem } of cases) {
  const scopes = { root: deceased };
  const row = names.HuangDi_miaohao.children.find(node => node.key === 'text' &&
    engine.check(one(node, 'trigger').children, deceased, scopes));
  assert.equal(one(row, 'localization_key').value, 'WJ_miaoshi_custom_' + key);
  engine.execute(one(row, 'setup_scope').children, deceased, scopes);
  const cn = read('localization/simp_chinese/custom_localization/WJ_names_l_simp_chinese.yml');
  assert(cn.includes('WJ_miaoshi_custom_' + key + ':0 "' + "[SCOPE.sC('wj_miaoshi_name_label').GetFirstNameNoTooltip]" + suffix + '"'));
  assert.equal(scopes.wj_miaoshi_name_label.firstName + suffix, stem + suffix);
  assert.equal(scopes.wj_miaoshi_name_label.is_alive, false);
}
assert.notEqual(cases[0].deceased.dead.wj_miaoshi_custom_name_label, cases[1].deceased.dead.wj_miaoshi_custom_name_label);

console.log('PASS: created throne, inheritance exclusions, same-dynasty crown routing at day 3, both custom temple endings, fief/office overlap, the 60-day memorial deadline and separate deposition/placement cleanup.');

