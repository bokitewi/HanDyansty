'use strict';
const assert=require('node:assert/strict');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=file=>byName(parse(read(file)));
const engine=runner({triggers:defs('common/scripted_triggers/00_faction_triggers.txt'),primitives:{always:(ctx,scopes,node)=>node.value==='yes'}});
let checked=0;
for(const file of ['common/decisions/dlc_decisions/tgp/tgp_dynastic_cycle_decisions.txt','common/decisions/zz_WJ_province_petition_decisions.txt']){
 const decisions=defs(file);
 for(const key of ['movement_petition_decision','movement_petition_change_laws_decision']){
  const entry=decisions[key];if(!entry)continue;
  checked++;
  for(const is_ai of [false,true]){
   for(const phase of ['is_shown','is_valid','is_valid_showing_failures_only'])
    assert(!engine.check(one(entry,phase).children,{is_ai}),key+' '+phase);
  }
  assert.equal(Number(one(entry,'ai_check_interval').value),0);
  assert.equal(Number(one(one(entry,'ai_will_do'),'base').value),0);
 }
}
assert.equal(checked,3,'both definitions of the second-step decision stay disabled');
const name=defs('common/customizable_localization/WJ_duty_party_names.txt').WJClaimantFactionName;
const names=name.children.filter(n=>n.key==='text');
const pick=character=>one(names.find(n=>!n.children.some(x=>x.key==='trigger')||engine.check(one(n,'trigger').children,character)),'localization_key').value;
const emperor={governmentFlags:['government_is_celestial']};emperor.top_liege=emperor;
const feudal={governmentFlags:[]};feudal.top_liege=feudal;
assert.equal(pick(emperor),'WJ_claimant_faction_install_ruler');
assert.equal(pick({governmentFlags:[],top_liege:emperor}),'WJ_claimant_faction_install_ruler');
assert.equal(pick(feudal),'WJ_claimant_faction_vanilla');
const loc=read('localization/simp_chinese/replace/WJ_native_overrides_l_simp_chinese.yml');
assert.match(loc,/claimant_faction:0 "\[SelectLocalization\(GetPlayer.IsValid, 'WJ_claimant_faction_player_name', 'WJ_claimant_faction_vanilla'\)\]"/);
assert.match(loc,/WJ_claimant_faction_player_name:0 "\[GetPlayer.Custom\('WJClaimantFactionName'\)\]"/);
assert.match(loc,/game_concept_claimant_faction:0 "\$WJ_claimant_faction_vanilla\$"/);
assert.match(loc,/WJ_claimant_faction_vanilla:0 "宣称者派系"/);
assert.match(loc,/WJ_claimant_faction_install_ruler:0 "拥立新主"/);
assert.match(loc,/create_claimant_faction_against_interaction:0 "发起\[SCOPE.sC\('actor'\).Custom\('WJClaimantFactionName'\)\]"/);
console.log('PASS hidden/unusable movement petitions for players and AI, both secondary definitions, and celestial-only faction display names. Native menu rendering NOT_RUN.');
