'use strict';

const assert = require('node:assert/strict');
const { byName, one, parse, read, runner } = require('./helpers/ck3_effect_harness');
const definitions = (path) => byName(parse(read(path)));
const decision = definitions('common/decisions/zz_hd_regional_decisions.txt').hd_consume_wushisan_decision;
const resultEvent = definitions('events/zz_hd_regional_decision_events.txt')['hd_regional_decisions.10'];
const footing = definitions('common/traits/WJ_mingshi_traits.txt');
assert.equal(one(footing.WJ_qingtan_trait, 'diplomacy').value, '1');
const established = one(one(footing.WJ_mingshi_trait, 'tracks'), 'qingtan').children;
const trackEffects = (levels) => levels.map(({ key, children }) => [
  key, children.map((effect) => [effect.key, effect.value]),
]);
assert.deepEqual(trackEffects(one(footing.WJ_qingtan_trait, 'track').children), trackEffects(established));
assert.deepEqual(established.map((level) => level.key), ['25', '50', '75', '100']);

const trait = definitions('common/traits/hd_wushisan_traits.txt').hd_wushisan;
const stages = one(trait, 'track').children;
const base = {
  learning: Number(one(trait, 'learning').value),
  diplomacy: Number(one(trait, 'diplomacy').value),
};
assert.deepEqual(base, { learning: 1, diplomacy: 1 });
const modifiers = definitions('common/modifiers/zz_hd_regional_decision_modifiers.txt');
assert.equal(one(one(decision, 'cooldown'), 'years').value, '2');
assert.deepEqual(one(resultEvent, 'option').children.map((node) => node.key), ['name']);

const char = (stress, overrides = {}) => ({
  stress, xp: 0, traits: [], modifiers: [], events: [], is_ai: false, governmentFlags: [], ...overrides,
});
const celestial = ['government_is_celestial'];
const engine = runner({
  effects: {},
  triggers: {},
  values: {},
  primitives: {
    has_trait: (ctx, _scope, node) => ctx.traits.includes(node.value),
    has_trait_xp: (ctx, scope, node) => ctx.traits.includes(one(node, 'trait').value) &&
      engine.check([one(node, 'value')], { value: ctx.xp }, scope),
    is_available_adult: (ctx) => ctx.adult !== false,
    WJ_duty_people_valid_trigger: (ctx) => ctx.sceneValid,
    WJ_duty_prisoner_valid_trigger: (ctx) => ctx.sceneValid,
    WJ_yinshi_scene_valid_trigger: (ctx) => ctx.sceneValid,
    WJ_yinshi_solo_valid_trigger: (ctx) => ctx.sceneValid,
  },
  onEffect(node, ctx) {
    if (node.key === 'add_stress') ctx.stress = Math.max(0, ctx.stress + Number(node.value));
    else if (node.key === 'add_trait') ctx.traits.push(node.value);
    else if (node.key === 'add_trait_xp') {
      assert(ctx.traits.includes(one(node, 'trait').value));
      ctx.xp = Math.min(100, ctx.xp + Number(one(node, 'value').value));
    } else if (node.key === 'add_character_modifier') {
      ctx.modifiers.push(one(node, 'modifier').value);
      assert.equal(one(node, 'months').value, '9');
    } else if (node.key === 'trigger_event') ctx.events.push(node.value);
    else return false;
    return true;
  },
});

const effect = one(decision, 'effect').children;
const player = char(90, { governmentFlags: celestial });
const benefit = [];
for (let dose = 1; dose <= 5; dose++) {
  const stress = dose === 1 ? 90 : 100;
  player.stress = stress;
  engine.execute(effect, player, { root: player });
  assert.equal(player.stress, stress - (stress >= 100 ? 55 : 35));
  assert.deepEqual(player.traits, ['hd_wushisan']);
  assert.equal(player.xp, Math.min(100, 25 * dose));
  assert.equal(player.modifiers.length, dose);
  assert.equal(player.events.length, dose);
  const modifier = player.modifiers.at(-1);
  assert.equal(modifier, dose >= 4 ? 'hd_wushisan_costly_relief_modifier' : 'hd_wushisan_relief_modifier');
  assert.equal(one(modifiers[modifier], 'stress_gain_mult').value, '-0.30');
  assert.equal(modifiers[modifier].children.some((node) => node.key === 'health'), dose >= 4);

  const total = { ...base };
  stages.filter((stage) => Number(stage.key) <= player.xp).forEach((stage) => {
    for (const { key, value } of stage.children) total[key] = (total[key] || 0) + Number(value);
  });
  benefit.push(total);
}
assert.deepEqual(benefit.map((total) => [
  total.learning, total.diplomacy, total.stewardship ?? 0, total.prowess ?? 0,
  Math.round((total.health ?? 0) * 100), Math.round((total.stress_gain_mult ?? 0) * 100),
  Math.round((total.monthly_lifestyle_xp_gain_mult ?? 0) * 100),
]), [
  [2, 2, 0, 0, 0, -5, 5],
  [-1, 2, 0, -1, -25, -10, 10],
  [-3, -2, -1, -3, -65, 15, 0],
  [-5, -3, -3, -5, -115, 30, 0],
  [-5, -3, -3, -5, -115, 30, 0],
]);

const visible = one(decision, 'is_shown').children;
const available = one(decision, 'is_valid_showing_failures_only').children;
const aiPotential = one(decision, 'ai_potential').children;
const outsider = char(180, { han: true, traits: ['hd_wushisan'], xp: 50 });
const young = char(100, { governmentFlags: celestial, adult: false });
const ai = char(180, { governmentFlags: celestial, is_ai: true, traits: ['hd_wushisan'], xp: 50 });
const start = { current_year: 190 };
assert.equal(engine.check(visible, outsider, start), false);
assert.equal(engine.check(visible, player, start), true);
assert.equal(engine.check(visible, young, start), true);
assert.equal(engine.check(available, young, start), false);
assert.equal(engine.check(available, player, start), true);
assert.equal(engine.check(aiPotential, outsider, start), false);
assert.equal(engine.check(aiPotential, ai, start), true);
engine.execute(effect, ai, { root: ai });
assert.equal(ai.xp, 75);
assert.equal(ai.stress, 125);
assert.equal(ai.events.length, 0);
assert.equal(one(decision, 'ai_will_do').children.filter((node) => node.key === 'modifier').some((node) => {
  return engine.check(node.children.filter((entry) => entry.key !== 'add'), ai, {});
}), false);
console.log('PASS: four identical Qingyi thresholds, two-year cooldown setting, permanent harm, acute relief, capped use, player/AI result separation');

const linkedOptions = [
  ['events/zz_hd_hanfl_kaoke_events.txt', [['hd_hanfl.1001.a', 6, 'WJ_kaoke_choice_effect', 20, -15, 0], ['hd_hanfl.1006.a', 8, 'WJ_kaoke_choice_effect', 20, -20, 0]]],
  ['events/WJ_kaoke_duties_events.txt', [['wj_kaoke_duties.1003.a', 6, 'WJ_kaoke_choice_effect', 20, -15, 0]]],
  ['events/WJ_yinshi_learning_events.txt', [['WJ_yinshi.1002.a', 6, 'change_merit', 275, -10, 15], ['WJ_yinshi.1004.b', 7, 'add_stewardship_lifestyle_xp', 300, -15, 0], ['WJ_yinshi.1008.a', 8, 'change_merit', 275, -10, 0]]],
];
function nodesIn(root) {
  return [root, ...(root.children ?? []).flatMap(nodesIn)];
}
for (const [file, choices] of linkedOptions) {
  const pool = definitions(file);
  for (const [key, points, reward, amount, relief, gift] of choices) {
    const event = pool[key.slice(0, key.lastIndexOf('.'))];
    const options = event.children.filter((node) => node.key === 'option');
    const selected = options.find((option) => option.children.some((node) => node.key === 'name' && node.value === key));
    assert(selected, key);
    assert.equal(one(selected, 'trait').value, 'hd_wushisan');
    assert.equal(one(selected, 'flavor').value, key + '.flavor');
    assert.equal(one(one(selected, 'show_as_unavailable'), 'always').value, 'yes');
    assert.equal(options.filter((option) => option.children.some((entry) => entry.key === 'trait' && entry.value === 'hd_wushisan')).length, 1);
    assert(options.some((option) => !option.children.some((entry) => entry.key === 'trait')), key + ' has a regular alternative');

    const trigger = one(selected, 'trigger').children;
    const outcome = one(selected, 'if');
    assert(!nodesIn(outcome).some((node) => ['duel', 'random', 'random_list'].includes(node.key)), key);
    assert(!nodesIn(outcome).some((node) => /^(pay_|remove_(short_term_|long_term_)?gold)/.test(node.key)), key);
    const preview = one(outcome, 'show_as_tooltip');
    const toast = nodesIn(outcome).find((node) => node.key === 'send_interface_toast');
    assert(toast, key);
    for (const branch of [preview, one(toast, 'hidden_effect')]) {
      const entry = one(branch, reward);
      const value = entry.children ? one(entry, 'POINTS').value : entry.value;
      assert.equal(value, String(amount), key + ' ' + reward);
      assert.equal(one(branch, 'add_stress').value, String(relief), key);
      assert.deepEqual(branch.children.filter((node) => node.key === 'add_gold').map((node) => node.value), gift ? [String(gift)] : [], key);
    }
    const limit = one(outcome, 'limit');
    const gain = outcome.children.at(-1);
    assert.equal(gain.key, 'if');
    assert.equal(one(one(gain, 'add_trait_xp'), 'value').value, String(points));

    // Run the real execution guard and XP tail, with the original material rewards omitted in this fixture.
    const xpOnly = { ...outcome, children: [limit, gain] };
    for (const [hasTrait, sceneValid, gold, start, clickable, finish] of [
      [true, true, 0, 25, true, 25 + points],
      [true, true, 1000, 98, true, 100],
      [true, true, 1000, 100, true, 100],
      [false, true, 1000, 0, false, 0],
      [true, false, 1000, 25, false, 25],
    ]) {
      const who = char(0, { sceneValid, gold, xp: start, traits: hasTrait ? ['hd_wushisan'] : [] });
      const scope = { root: who, wj_duty_person: { gold: 0 } };
      assert.equal(engine.check(trigger, who, scope), clickable, key);
      engine.execute([xpOnly], who, scope);
      assert.equal(who.xp, finish, key);
    }
  }
}
console.log('PASS: six deterministic event options selectable with no gold, matching preview and settlement relief and rewards, and one capped XP award');
