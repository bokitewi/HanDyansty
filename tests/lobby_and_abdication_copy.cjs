'use strict';
// Production tooltip paths; native rendering and the real throne transfer are not emulated.
const assert = require('node:assert/strict');
const {read, parse, byName, one, runner} = require('./helpers/ck3_effect_harness');
const defs = f => byName(parse(read(f)));
const all = n => [n, ...(n.children || []).flatMap(all)];
const texts = f => Object.fromEntries([...read(f).matchAll(/^\s*([^\s:]+):\d*\s+(".*")\s*$/gm)].map(m => [m[1], JSON.parse(m[2])]));
const zh = texts('localization/simp_chinese/WJ_tingyi_l_simp_chinese.yml');
const en = texts('localization/english/WJ_tingyi_support_l_english.yml');
const lobby = defs('common/scripted_triggers/WJ_tingyi_triggers.txt');
const support = defs('common/scripted_triggers/WJ_ty_support_triggers.txt');
for (const n of [lobby.WJ_ty_lobby_gold_valid, lobby.WJ_ty_lobby_treasury_valid, support.WJ_ty_support_coin_not_paid]) {
 const notes = all(n).filter(n => n.key === 'text').map(n => n.value);
 assert(notes.includes('WJ_ty_lobby_coin_not_repeated'));
 assert(!notes.includes('WJ_ty_lobby_not_repeated'));
}
for (const key of ['prestige', 'influence', 'weak', 'hook']) {
 const notes = all(lobby['WJ_ty_lobby_' + key + '_valid']).filter(n => n.key === 'text').map(n => n.value);
 assert(notes.includes('WJ_ty_lobby_not_repeated'));
 assert(!notes.includes('WJ_ty_lobby_coin_not_repeated'), 'non-monetary offers must not claim gold/treasury sharing');
}
assert.match(zh.WJ_ty_lobby_coin_not_repeated, /金币与国库共用本项支持，不能叠加/);
assert(!zh.WJ_ty_lobby_coin_not_repeated.includes('同人兼任'));
assert(!zh.WJ_ty_lobby_not_repeated.includes('同人兼任'));
assert.match(zh.WJ_ty_lobby_note, /应允后付款/);
assert.match(zh.WJ_ty_support_gold_desc, /金币与国库共用本项支持/);
assert(en.WJ_ty_lobby_coin_not_repeated.includes('Gold and treasury share'));
const payer = {}, other = {};
let money;
money = runner({effects: {}, triggers: {}, values: {}, primitives: {
 is_target_in_variable_list: (c, s, n, p) => (c.lists[one(n, 'name').value] || []).includes(money.resolve(one(n, 'target').value, c, s, p))
}});
for (const paidByGold of [false, true]) for (const paidByTreasury of [false, true]) {
 const member = {lists: {WJ_ty_lobby_gold: paidByGold ? [payer] : [other], WJ_ty_lobby_treasury: paidByTreasury ? [payer] : [other]}};
 assert.equal(money.check(support.WJ_ty_support_coin_not_paid.children, {}, {wj_ty_member: member, wj_ty_payer: payer}), !paidByGold && !paidByTreasury);
}
const events = defs('events/WJ_abdication_events.txt');
const values = defs('common/script_values/WJ_ty_new_matters_values.txt');
const effects = defs('common/scripted_effects/WJ_abdication_effects.txt');
const option = (event, name) => events[event].children.find(n => n.key === 'option' && one(n, 'name').value === name);
const viewNodes = n => n.children.filter(n => !['name', 'ai_chance', 'trigger'].includes(n.key));
function preview(event, name, person) {
 const seen = [], before = JSON.stringify(person);
 let view;
 view = runner({effects: {}, triggers: {}, values, readOnly: true, onEffect(n, c, s, p) {
  if (n.key === 'add_legitimacy') { seen.push(view.number(n, c, s, p)); return true; }
 }});
 view.execute(viewNodes(option(event, name)), person, {});
 assert.equal(JSON.stringify(person), before, 'hovering must not change refusal count, penalty or legitimacy');
 assert.equal(seen.length, 1, 'one native legitimacy line per option');
 return seen[0];
}
let actualReward, settlement;
settlement = runner({effects, triggers: {}, values, onEffect(n, c, s, p) {
 if (n.key === 'add_legitimacy') { actualReward = settlement.number(n, c, s, p); return true; }
 if (n.key === 'send_interface_toast') return true;
}});
for (const [declines, round, early, expected] of [[0, 1, true, -1000], [1, 2, true, 1000], [2, 3, false, 3000], [3, 3, false, 4000]]) {
 const person = {vars: {wj_ab_declines: declines, wj_ab_round: round, wj_ab_penalty: 0}};
 const amount = early ? preview('WJ_ab.2', 'WJ_ab.insist', person) :
  preview(declines === 3 ? 'WJ_ab.3' : 'WJ_ab.1', declines === 3 ? 'WJ_ab.final_accept' : 'WJ_ab.accept', person);
 assert.equal(amount, expected);
 if (early) person.vars.wj_ab_penalty = settlement.resolve('WJ_ab_early_penalty', person, {});
 settlement.run('WJ_ab_reward', person, {});
 assert.equal(actualReward, amount, 'native display and the actual production reward use the same amount');
}
for (const [event, name] of [['WJ_ab.1', 'WJ_ab.decline'], ['WJ_ab.2', 'WJ_ab.accept_advice']]) {
 assert.equal(preview(event, name, {vars: {wj_ab_round: 1, wj_ab_declines: 0, wj_ab_penalty: 0}}), 1000);
}
const native = defs('E:/SteamLibrary/steamapps/common/Crusader Kings III/game/common/effect_localization/00_character_effects.txt').add_legitimacy;
const nativeText = texts('E:/SteamLibrary/steamapps/common/Crusader Kings III/game/localization/simp_chinese/effects_l_simp_chinese.yml');
assert(nativeText[one(native, 'first_neg').value].includes('失去'));
assert(nativeText[one(native, 'first').value].includes('获得'));
for (const file of ['localization/simp_chinese/events/WJ_abdication_l_simp_chinese.yml', 'localization/english/zz_hd_english_completion_events_l_english.yml']) {
 const loc = texts(file);
 for (const key of ['WJ_ab.early_accept_tt', 'WJ_ab.decline_tt', 'WJ_ab.final_accept_tt']) {
  assert(loc[key].includes('[legitimacy|E]'));
  assert(!loc[key].includes('ScriptValue'), 'the prose must remain complete without evaluating a nested numeric getter');
 }
}
const prose = texts('localization/simp_chinese/events/WJ_abdication_l_simp_chinese.yml');
assert.match(prose['WJ_ab.early_accept_tt'], /提前受禅会折减/);
assert(!prose['WJ_ab.final_accept_tt'].includes('降低'));
console.log('PASS: money-only shared-support explanations, four gold/treasury duplicate states, six read-only legitimacy previews and matching actual settlement (-1000/+1000/+3000/+4000); native gain/loss localization and complete CN/EN prose. CK3 rendering pending.');
