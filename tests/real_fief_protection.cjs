'use strict';
// Executes production eligibility/cleanup filters. Native appointment transactions
// and war/title persistence still require an engine test.
const assert = require('node:assert/strict');
const {read, parse, byName, one, runner} = require('./helpers/ck3_effect_harness');
const defs = file => byName(parse(read(file)));
function walk(node, key) {
  return (node.children || []).flatMap(n => [...(n.key === key ? [n] : []), ...walk(n, key)]);
}
const triggers = defs('common/scripted_triggers/WJ_real_fief_triggers.txt');
const engine = runner({effects:{}, values:{}, triggers, primitives:{
  // Fixtures otherwise satisfy the native revocation eligibility rules.
  custom_description:() => true, recent_history:() => false,
  this:(c,s,n) => c.id === n.value,
}});
const revoke = Object.values(defs('common/character_interactions/00_revoke_title_interaction.txt'))[0];
const cleanup = one(defs('common/scripted_effects/hd_court_regent_effects.txt').hd_court_strip_office_effect, 'every_held_title');
const wars = ['common/casus_belli_types/00_claim.txt', 'common/casus_belli_types/hd_adv_wars.txt'].map(file => {
  const cb = Object.values(defs(file))[0];
  const targetGuard = one(one(cb,'is_allowed_claim_title'),'custom_tooltip');
  const expansion = walk(cb,'every_held_title').find(n => n.children.some(x => x.key === 'add_to_list' && x.value === 'target_titles'));
  assert(expansion, file);
  return {targetGuard, expansion:one(expansion,'limit')};
});
const ordinary = {vars:{},tier:5,is_landless_type_title:true,is_noble_family_title:false,is_nomad_title:false,is_contested:false};
for (const rank of [1,2]) {
  const fief = {...ordinary,vars:{wj_rf_rank:rank}};
  assert(!engine.check(triggers.title_revocation_standard_can_pick_title_trigger.children,fief));
  assert(!engine.check(one(revoke,'has_valid_target').children,{}, {target:fief}));
  assert(!engine.check(one(cleanup,'limit').children,fief));
  for (const war of wars) {
    assert(!engine.check([war.targetGuard],fief));
    assert(!engine.check(war.expansion.children,fief));
  }
}
assert(engine.check(triggers.title_revocation_standard_can_pick_title_trigger.children,ordinary));
assert(engine.check(one(revoke,'has_valid_target').children,{}, {target:ordinary}));
assert(engine.check(one(cleanup,'limit').children,ordinary),'an actual imperial office is still removed');
for (const war of wars) {
  assert(engine.check([war.targetGuard],ordinary));
  assert(engine.check(war.expansion.children,ordinary));
}
const county = {...ordinary,tier:2,is_landless_type_title:false};
for (const war of wars) assert(engine.check(war.expansion.children,county),'actual land remains transferable');
const confiscation = defs('common/scripted_effects/WJ_tingyi_removal_effects.txt').WJ_ty_removal_revoke_peerage;
for (const rank of [1,2]) {
  const layer = walk(confiscation,'every_in_list').find(n => one(n,'limit').children.some(x => x.key === 'var:wj_rf_rank' && x.value === String(rank)));
  assert(engine.check(one(layer,'limit').children,{vars:{wj_rf_rank:rank}}),'dedicated confiscation still handles both peerage layers');
  assert.equal(walk(layer,'destroy_title').length,1);
}
const government = defs('common/governments/00_government_types.txt').celestial_government;
assert.equal(walk(government,'admin_allows_holding_multiple_primary_tier_titles')[0].value,'yes');
assert.equal(read('common/governments/zz_WJ_celestial_government.txt'),'','obsolete government override must not return');
assert.match(read('localization/simp_chinese/WJ_tingyi_l_simp_chinese.yml'),/WJ_ty_chip_treasury:0 "@treasury_icon! 国库 200"/);
console.log('PASS fief titles excluded from ordinary revocation, office cleanup and claim-war transfers; land and dedicated confiscation unchanged. Native succession NOT_RUN.');
