'use strict';
// Production entry/guard/dispatch tests. Native votes, clocks and best-war choice are boundaries.
const assert=require('node:assert/strict');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=f=>byName(parse(read(f)));
const triggers=defs('common/scripted_triggers/WJ_ty_war_triggers.txt');
Object.assign(triggers,defs('common/scripted_triggers/hd_strategic_ai_triggers.txt'));
triggers.hd_court_defender_is_held_emperor_trigger=defs('common/scripted_triggers/hd_court_triggers.txt').hd_court_defender_is_held_emperor_trigger;
const effects={...defs('common/scripted_effects/WJ_ty_war_effects.txt'),...defs('common/scripted_effects/hd_strategic_ai_effects.txt')};
const warActions=defs('common/on_action/WJ_ty_war_on_actions.txt');
let r;
r=runner({effects,triggers,primitives:{
 WJ_ty_memorial_court:c=>c.courtValid,
 WJ_ty_inner:()=>false,
 hd_war_cap_ai_may_declare_trigger:(c,s,n)=>c.belowCap===(n.value==='yes'),
 any_neighboring_top_liege_realm_owner:c=>c.hasCB,
},onEffect(n,c,s,p){
 if(n.key==='clear_saved_scope'){delete s[n.value];return true;}
 if(n.key==='WJ_ty_new_ai_open'){c.opened=(c.opened||0)+1;c.vars.wj_ty_open=1;return true;}
 // Approval is tested separately by tingyi_war_permit; this fixture never grants it by itself.
 if(n.key==='WJ_ty_new_ai_finish'){
  assert.equal(c.vars.wj_ty_topic,22);c.votes=(c.votes||0)+1;
  if(c.approved)c['title:h_china'].vars.wj_ty_war_permit_holder=c;
  delete c.vars.wj_ty_open;return true;
 }
 if(['WJ_ty_leave_law','WJ_ty_peer_land_clear','WJ_ty_appointment_clear','WJ_ty_removal_clear','WJ_ty_clear_reward_hooks','WJ_ty_invalidate','hd_neg_ai_offer_cleanup_effect'].includes(n.key))return true;
 if(n.key==='hd_strat_declare_war_effect'){
  assert(r.check(triggers.WJ_ty_war_permitted.children,c,s));c.declared=(c.declared||0)+1;return true;
 }
 if(n.key==='add_character_flag'){(c.flags||=[]).push(one(n,'flag').value);return true;}
 if(n.key==='ai_start_best_war'){
  assert(r.check(one(n,'is_valid').children,c,s));c.nativeWarChoices=(c.nativeWarChoices||0)+1;return true;
 }
 return false;
}});
function world(){
 const c={vars:{},is_ai:true,is_alive:true,is_imprisoned:false,is_incapable:false,is_in_debt:false,is_at_war:false,
  courtValid:true,belowCap:true,hasCB:true,approved:true};
 const throne={vars:{},holder:c};c['title:h_china']=throne;
 Object.assign(c,{current_military_strength:2000,gold:200,has_treasury:false,war_chest_gold:0,war_chest_gold_maximum:500});
 const target={vars:{},titles:[],'title:h_china':throne,current_military_strength:1000,has_treasury:false,gold:50};
 return {c,s:{root:c,hd_strat_actor:c,hd_strat_target:target,actor:c,recipient:target}};
}
for(const state of ['approved','refused','draft','prison','incapable','debt','cooldown','invalid-court','war-cap']){
 const {c,s}=world();
 if(state==='refused')c.approved=false;
 if(state==='draft')c.vars.wj_ty_open=1;
 if(state==='prison')c.is_imprisoned=true;
 if(state==='incapable')c.is_incapable=true;
 if(state==='debt')c.is_in_debt=true;
 if(state==='cooldown')c.vars.wj_ty_war_ai_considered=1;
 if(state==='invalid-court')c.courtValid=false;
 if(state==='war-cap')c.belowCap=false;
 const target=s.hd_strat_target;
 r.run('hd_strat_try_declare_effect',c,s);
 assert.equal(c.declared||0,state==='approved'?1:0,state);
 assert.equal(c.votes||0,['approved','refused'].includes(state)?1:0,state);
 assert.equal(s.hd_strat_actor,c);assert.equal(s.hd_strat_target,target);
 assert(!s.actor&&!s.recipient,'borrowed interaction targets are cleaned');
 if(state==='draft')assert.equal(c.vars.wj_ty_open,1,'an existing case is never cleared');
 if(state==='war-cap')assert(c.flags.includes('hd_strat_actor_offer_blocked'));
 if(['approved','refused'].includes(state)){
  r.run('WJ_ty_war_ai_request',c,s);assert.equal(c.votes,1,'no repeated vote within three months');
 }
}
{
 const {c,s}=world();c.ai_has_cautious_personality=true;
 const pulse=warActions.WJ_ty_war_ai_pulse;
 assert(r.check(one(pulse,'trigger').children,c,s),'native best-war choice handles caution');
 r.execute(one(pulse,'effect').children,c,s);
 assert.equal(c.votes,1);assert.equal(c.nativeWarChoices,1);
}
{
 const {c,s}=world();c['title:h_china'].holder={};
 r.run('hd_strat_try_declare_effect',c,s);
 assert.equal(c.votes||0,0);assert.equal(c.declared,1,'other realms keep their original war route');
}
const governance=defs('common/on_action/WJ_ty_new_matters_ai_on_actions.txt');
const general=defs('common/scripted_effects/WJ_ty_new_matters_ai_effects.txt');
const pulse=governance.WJ_ty_governance_ai_pulse;
const cg=runner({triggers:defs('common/scripted_triggers/WJ_ty_justice_triggers.txt'),primitives:{WJ_ty_memorial_court:c=>c.courtValid,WJ_ty_actual_seat:c=>c.seated}});
{
 const {c,s}=world();c.seated=true;c.vars.wj_ty_governance_ai_considered=1;
 c['title:h_china'].holder['cp:minister_grand_marshal']=c;
 assert(cg.check(one(pulse,'trigger').children,c,s),'marshal may review cases during governance cooldown');
 assert(!cg.check(one(one(general.WJ_ty_new_ai_consider,'if'),'limit').children,c,s),'review does not grant another governance draw');
}
for(const state of ['ready','local','draft','cooldown','player','prison']){
 const {c,s}=world();c.seated=state!=='local';
 if(state==='draft')c.vars.wj_ty_open=1;
 if(state==='cooldown')c.vars.wj_ty_governance_ai_considered=1;
 if(state==='player')c.is_ai=false;if(state==='prison')c.is_imprisoned=true;
 assert.equal(cg.check(one(pulse,'trigger').children,c,s),state==='ready',state);
 assert.equal(cg.check(one(one(general.WJ_ty_new_ai_consider,'if'),'limit').children,c,s),state==='ready',state);
}
assert.equal(one(one(one(general.WJ_ty_new_ai_consider,'if'),'set_variable'),'months').value,'6');
const generalWar=one(general.WJ_ty_governance_pick,'random_list').children.find(n=>n.children?.some(x=>x.key==='WJ_ty_war_prepare'));
assert.equal(one(one(generalWar,'set_variable'),'months').value,'3');
assert(JSON.stringify(one(generalWar,'modifier')).includes('wj_ty_war_ai_considered'),'the general lottery cannot bypass the war retry interval');
const interactions=defs('common/character_interactions/WJ_district_expansion_interactions.txt');
for(const n of ['create','expand'])for(const side of ['player','ai']){
 const d=interactions['wj_dd_petition_'+n+'_'+side];
 assert(one(d,'is_available'));assert(!d.children.some(x=>x.key==='ai_potential'));
 if(side==='ai')assert(one(d,'ai_targets'));
}
const central=interactions.wj_dd_qinwang_interaction;
assert.equal(one(one(central,'ai_targets'),'ai_recipients').value,'realm_characters');
for(const modifier of one(central,'ai_will_do').children.filter(x=>x.key==='modifier'))assert(one(modifier,'scope:actor.top_liege'));
const districtActions=defs('common/on_action/WJ_district_expansion_on_actions.txt');
const rebellion=runner({primitives:{WJ_dd_rebellion:c=>c.rebel},onEffect(n,c){if(n.key==='WJ_dd_dissolve_core_effect'){c.dissolved=true;return true;}return false;}});
const core={};const attacker={rebel:true,vars:{wj_dd_held_core:core}},defender={rebel:false};
rebellion.execute(one(districtActions.WJ_dd_rebellion_war_started,'effect').children,attacker,{root:attacker,attacker,defender,war:{type:'CB only'}});
assert(core.dissolved,'the declaration callback acts on characters, not the CB as a war participant list');
console.log('PASS: concrete strategic war intent, guarded shared court request, refusal/no-duplicate/cap/draft protection, native best-war dispatch, governance cadence, interaction scheduler schema and CB-safe district callback. CK3 autoplay NOT_RUN.');

const scores=defs('common/script_values/WJ_tingyi_values.txt');
const score=runner({values:{WJ_ty_threshold:scores.WJ_ty_threshold}});
for(const [flag,expected] of [[undefined,650],[0,650],[1,700]]){
 const c={vars:{wj_ty_topic:3,wj_ty_office:2,wj_ty_tier:1},is_ai:false};
 if(flag!==undefined)c.vars.wj_ty_had_incumbent=flag;
 assert.equal(score.number(scores.WJ_ty_threshold,c,{root:c}),expected,'absent incumbent flag must not raise the threshold');
}
const harem=defs('common/scripted_effects/WJ_harem_effects.txt');
function walk(n){return [n,...(n.children||[]).flatMap(walk)];}
const abdication=walk(harem.WJ_harem_succession_effect).find(n=>n.key==='if'&&JSON.stringify(one(n,'limit')).includes('has_variable')&&JSON.stringify(one(n,'limit')).includes('wj_qin_abdicated_for'));
for(const state of ['ordinary','other','abdicated']){
 const emperor={},previous={vars:{}};
 if(state!=='ordinary')previous.vars.wj_qin_abdicated_for=state==='abdicated'?emperor:{};
 assert.equal(score.check(one(abdication,'limit').children,{}, {wj_harem_previous:previous,wj_harem_emperor:emperor}),state==='abdicated');
}
console.log('PASS: unset appointment and abdication flags retain the ordinary path instead of optional-scope true fallthrough.');
