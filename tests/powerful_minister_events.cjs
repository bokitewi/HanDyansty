'use strict';

const assert = require('node:assert/strict');
const { read, parse, byName, one, runner } = require('./helpers/ck3_effect_harness');
const defs = path => byName(parse(read(path)));
const includes = (node, key, value) => (node.children || []).some(child =>
  (child.key === key && child.value === value) || includes(child, key, value));

const regency = defs('common/scripted_triggers/WJ_regency_manual_triggers.txt');
const court = defs('common/scripted_triggers/hd_court_triggers.txt');
const native = defs('common/scripted_triggers/00_councillor_triggers.txt');
const values = defs('common/script_values/hd_court_values.txt');
const throne = { vars: {} };
const emperor = { is_ai: false, is_imprisoned: false, hasRegent: true, intrigue: 12, vars: {} };
throne.holder = emperor;
emperor['title:h_china'] = throne;
const office = {};
const officer = { is_alive: true, titles: [], 'title:h_china': throne, 'title:e_WJ_minister_cheng_xiang': office };
const runtime = runner({
  triggers: {
    WJ_powerful_minister: regency.WJ_powerful_minister,
    hd_court_coup_has_support: court.hd_court_coup_has_support,
    hd_court_coup_contact_valid: court.hd_court_coup_contact_valid,
  },
  values,
  primitives: {
    WJ_regency_recorded_at_swing: (person, _, node) => person.regent && person.swing >= Number(one(node, 'SWING').value),
    WJ_zw_valid: (person, _, node) => Boolean(person.commander) === (node.value === 'yes'),
    vassal_contract_has_flag: (person, _, node) => person.flags?.includes(node.value),
    WJ_ty_actual_seat: (person, _, node) => Boolean(person.seat) === (node.value === 'yes'),
    is_councillor_of: person => Boolean(person.councillor),
    hd_court_privileges_active_trigger: () => true,
    hd_court_defender_is_held_emperor_trigger: person => person.hasRegent,
    any_in_list: (person, _, node) => person.supporters.filter(a => a.is_alive && !a.is_imprisoned).length >= Number(one(node, 'count').value),
    is_target_in_variable_list: (person, scopes) => person.supporters.includes(scopes.hd_court_coup_contact),
  },
});
const protectedByOffice = changes => runtime.check(regency.WJ_powerful_minister.children, { ...officer, ...changes });
assert(!protectedByOffice({}));
assert(protectedByOffice({ titles: [office] }));
const general = { regent: true, swing: 60, commander: true, flags: ['WJ_huangyue_granted'] };
assert(protectedByOffice(general));
for (const missing of [{ swing: 59 }, { regent: false }, { commander: false }, { flags: [] }]) {
  assert(!protectedByOffice({ ...general, ...missing }));
}
emperor.puppeteer = officer;
officer.councillor = true;
assert(runtime.check(regency.WJ_powerful_minister.children, officer));
officer.councillor = false;
assert(!runtime.check(regency.WJ_powerful_minister.children, officer));
officer.seat = true;
assert(runtime.check(regency.WJ_powerful_minister.children, officer));

const tianren = read('events/zz_hd_hanfl_tianren_events.txt');
assert(!byName(parse(tianren))['hd_hanfl.1101']);
const disaster = byName(parse(tianren.replace(/^# POL_OFF /gm,'')))['hd_hanfl.1101'];
const disasterSetup = one(disaster, 'immediate');
for (const pool of [one(disasterSetup, 'ordered_vassal'), one(one(disasterSetup, 'if'), 'ordered_courtier')]) {
  assert(includes(one(pool, 'limit'), 'WJ_powerful_minister', 'no'));
}
const blame = disaster.children.find(n => n.key === 'option' && one(n, 'name').value === 'hd_hanfl.1101.b');
assert(includes(one(blame, 'trigger'), 'WJ_powerful_minister', 'no'));
const referral = one(one(one(blame,'if'),'hidden_effect'),'hd_hm_dismiss_effect');
assert.equal(one(referral,'WHO').value, 'scope:hd_hanfl_sangong');
assert(includes(one(one(blame, 'else'), 'send_interface_toast'), 'WJ_powerful_minister', 'no'));
assert(includes(native.can_be_fired_from_council_trigger, 'WJ_powerful_minister', 'no'));
const retirement = defs('events/dlc/ep3/ep3_decisions_events.txt')['ep3_decisions_event.4090'];
assert.equal(one(one(retirement, 'trigger'), 'WJ_powerful_minister').value, 'no');
const exam = defs('events/travel_events/travel_start_events.txt')['travel_start_event.1100'];
const retireForExam = exam.children.find(n => n.key === 'option' && one(n, 'name').value === 'travel_start_event.1000.take_test');
assert.equal(one(one(retireForExam, 'trigger'), 'WJ_powerful_minister').value, 'no');
assert(includes(retireForExam, 'trigger_event', 'ep3_decisions_event.4090'));
assert(includes(retirement, 'WJ_powerful_minister', 'yes'));

const slot = one(defs('common/council_positions/WJ_ministry_positions.txt').WJ_minister_cheng_xiang, 'valid_position');
assert(includes(slot, 'exists', 'title:e_WJ_minister_cheng_xiang.holder'));
assert(!includes(slot, 'has_council_position', 'WJ_minister_cheng_xiang'));
assert(read('gui/window_title.gui').includes("GetScriptedGui('WJ_cx_gui_lifetime_law')"));
assert(includes(defs('common/scripted_guis/WJ_qin_succession_guis.txt').WJ_cx_gui_lifetime_law,
  'has_title_law', 'WJ_chancellor_life_law'));

const decisions = defs('common/decisions/hd_court_decisions.txt');
const counterInteractions = defs('common/character_interactions/hd_court_counter_interactions.txt');
assert.equal(decisions.hd_court_raise_guards_decision, undefined, 'legacy guard recruitment is commented out');
assert.equal(counterInteractions.hd_court_suborn_interaction, undefined, 'legacy subornation is commented out');
assert(counterInteractions.hd_court_secret_edict_interaction, 'the separate girdle-edict scheme keeps its entry');
const decision = decisions.hd_court_palace_coup_decision;
assert(includes(decision, 'wj_plot_find_target', 'yes'));
assert(includes(decision, 'wj_plot_can_start', 'yes'));
assert(includes(decision, 'is_adult', 'yes'));
for (const old of ['hd_court_coup_has_support', 'hd_court_privileges_active_trigger', 'hd_court_defender_is_held_emperor_trigger'])
  assert(!includes(decision, old, 'yes'));
// Old saves can still finish a pending council.
for (const supporters of [[], [{ is_alive: true }, { is_alive: true }],
  [{ is_alive: true }, { is_alive: true }, { is_alive: true }],
  [{ is_alive: true }, { is_alive: true }, { is_alive: true, is_imprisoned: true }]]) {
  emperor.supporters = supporters;
  assert.equal(runtime.check(court.hd_court_coup_has_support.children, emperor), supporters.filter(person => person.is_alive && !person.is_imprisoned).length >= 3);
}
const events = defs('events/hd_court_events.txt');
const open = one(decision, 'effect');
assert(includes(open, 'trigger_event', 'wj_plot.0001'));
assert(!includes(open, 'hd_court_coup_success_effect', 'yes'));
assert(!includes(events['hd_court.0013'], 'hd_court_coup_failure_effect', 'yes'));
assert(includes(events['hd_court.0014'], 'hd_court_coup_success_effect', 'yes'));
assert(includes(events['hd_court.0014'], 'hd_court_coup_failure_effect', 'yes'));

const original = { is_alive: true, intrigue: 15 };
throne.vars.hd_court_regent = original;
emperor.vars.hd_court_coup_case_started = 190;
const contact = { is_alive: true, is_imprisoned: false, intrigue: 20 };
emperor.supporters = [contact, { is_alive: true }, { is_alive: true }];
const scopes = { hd_court_coup_started: 190, hd_court_coup_target: original, hd_court_coup_contact: contact };
const valid = () => runtime.check(court.hd_court_coup_case_valid.children, emperor, scopes);
assert(valid());
throne.vars.hd_court_regent = { is_alive: true };
assert(!valid());
throne.vars.hd_court_regent = original;
emperor.vars.hd_court_coup_case_started = 191;
assert(!valid());
emperor.vars.hd_court_coup_case_started = 190;
contact.is_imprisoned = true;
assert(!valid());
contact.is_imprisoned = false;
const chance = values.hd_court_coup_success_chance_value;
const delegation = { children: [one(chance, 'if')] };
assert.equal(runtime.number(delegation, emperor, scopes), 0);
assert.equal(runtime.number(delegation, emperor, { ...scopes, hd_court_coup_delegated: true }), 8);
console.log('PASS powerful-minister eligibility, disaster and retirement gates, chancellor vacancy and law, staged coup and stale-case checks.');
