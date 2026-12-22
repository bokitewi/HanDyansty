'use strict';
// node tests/tingyi_attached_character.cjs
// Production entry/guard/prepare AST. Native appointment qualifications, law
// legality and completed throne transfers are covered by their existing suites;
// here those engine predicates are explicit fixtures, not invented approvals.
const assert = require('node:assert/strict');
const {read,parse,byName,one,runner} = require('./helpers/ck3_effect_harness');
const defs = f => byName(parse(read(f)));
const base = defs('common/scripted_triggers/WJ_tingyi_triggers.txt');
const official = defs('common/scripted_triggers/WJ_ty_official_matters_triggers.txt');
const triggers = {...base,...official};
for (const id of ['WJ_ty_session','WJ_ty_memorial_personnel_author',
 'WJ_ty_depose_emperor_valid','WJ_ty_abdicate_entity']) delete triggers[id];
const effects = {...defs('common/scripted_effects/WJ_tingyi_effects.txt'),...defs('common/scripted_effects/WJ_pq_effects.txt'),
 ...defs('common/scripted_effects/WJ_tingyi_appointment_effects.txt'),
 ...defs('common/scripted_effects/WJ_capital_grant_effects.txt'),
 ...defs('common/scripted_effects/WJ_ty_official_matters_effects.txt')};
const guis = {};
for(const f of ['WJ_tingyi_guis','WJ_capital_grant_guis','WJ_ty_law_matters_guis',
 'WJ_ty_official_matters_guis','WJ_ty_justice_guis','WJ_tianjia_era_guis','WJ_tingyi_removal_guis'])
 Object.assign(guis,defs('common/scripted_guis/'+f+'.txt'));
const crown = {name:'crown',is_ai:false,vars:{},dynasty:'imperial',diarch:{name:'regent'}};
const throne = {holder:crown}, chancellor = {holder:null};
crown['title:h_china']=throne;
let snapshots=0, r;
triggers.WJ_qin_gender_eligible=defs('common/scripted_triggers/WJ_qin_succession_triggers.txt').WJ_qin_gender_eligible;
triggers.WJ_ty_chancellor_player_entry=defs('common/scripted_triggers/WJ_tingyi_appointment_triggers.txt').WJ_ty_chancellor_player_entry;
const primitives = {
 WJ_qin_hegemony_male_only:(c,s,n)=>!!c.fixedMale===(n.value==='yes'),
 WJ_ty_chancellor_regent_available:()=>!!chancellor.holder,
 WJ_ty_appointment_chancellor:c=>c.offices.includes(1),
 always:(c,s,n)=>n.value==='yes',
 WJ_ty_session:c=>c.session,
 WJ_ty_memorial_personnel_author:c=>c.personnel,
 WJ_ty_capital_environment:()=>true,
 WJ_ty_appointment_check_for_office:(c,s,n,p)=>c.offices.includes(r.number(one(n,'OFFICE'),c,s,p)),
 WJ_ty_chancellor_vacant:c=>c.vacant,
 WJ_ty_depose_emperor_valid:c=>c.deposeAllowed,
 WJ_ty_abdicate_entity:c=>c.canAbdicate,
 WJ_ty_memorial_in_realm:c=>c.realm===crown,
 WJ_ty_memorial_can_open:()=>true,
 WJ_ty_amnesty_entry:()=>true,
 WJ_ty_roster_current:()=>true,
 has_realm_law:()=>false,
};
for(const name of Object.keys(defs('common/scripted_triggers/WJ_ty_law_matters_triggers.txt')))
 if(name.startsWith('WJ_ty_law_legal_')) primitives[name]=c=>c.legal!==false;
const cleanup = new Set(['WJ_ty_peer_land_clear','WJ_ty_removal_clear','WJ_ty_native_picker_close',
 'WJ_ty_clear_reward_hooks','WJ_ty_route_clear','WJ_ty_picker_clear',
 'WJ_ty_law_capture_before','WJ_ty_law_bind_subject','WJ_ty_prepare_chancellor_dismissal']);
r = runner({effects,triggers,values:{},primitives,onEffect(n,c,s,p){
 if(n.key==='clear_variable_list'){c.lists[n.value]=[];return true;}
 if(cleanup.has(n.key)) return true;
 if(n.key==='WJ_ty_appointment_snapshot'){assert(c.vars.wj_ty_target);snapshots++;return true;}
 if(n.key==='WJ_ty_law_prepare'){c.vars.wj_ty_topic=8;delete c.vars.wj_ty_target;return true;}
 if(n.key==='WJ_ty_amnesty_prepare'){c.vars.wj_ty_topic=19;delete c.vars.wj_ty_target;return true;}
 if(n.key==='WJ_ty_era_prepare'){c.vars.wj_ty_topic=24;delete c.vars.wj_ty_target;return true;}
 if(n.key==='WJ_ty_memorial_open'){
  c.vars={wj_ty_proposer:c,wj_ty_emperor:crown,wj_ty_target:c,wj_ty_memorial:1};return true;
 }
}});
function op(target){return {is_ai:false,session:true,personnel:true,vacant:true,deposeAllowed:true,
 vars:{wj_ty_emperor:crown,wj_ty_proposer:null,wj_ty_topic:0,...(target?{wj_ty_target:target}:{})},
 lists:{},'title:h_china':throne,'title:e_WJ_minister_cheng_xiang':chancellor};}
function person(offices=[]){return {offices,is_alive:true,is_imprisoned:false,realm:crown,
 dynasty:'imperial',canAbdicate:false,vars:{},lists:{},'title:h_china':throne};}
const scopes = c=>({root:c});
const valid = (id,c)=>r.check(one(guis[id],'is_valid').children,c,scopes(c));
const click = (id,c)=>r.execute(one(guis[id],'effect').children,c,scopes(c));

// Every ordinary office independently keeps this same person; parent picks none.
{
 const mem=defs('common/scripted_triggers/WJ_tingyi_memorial_triggers.txt');
 const office=defs('common/scripted_triggers/WJ_ty_personnel_ai_triggers.txt').WJ_ty_ordinary_office;
 const env=runner({triggers:{...triggers,WJ_ty_session:base.WJ_ty_session,WJ_ty_memorial_session:mem.WJ_ty_memorial_session,WJ_ty_ordinary_office:office},primitives});
 const actor=op();Object.assign(actor.vars,{wj_ty_memorial:1,wj_ty_open:1,wj_ty_topic:3,wj_ty_proposer:actor,wj_ty_office:0,wj_ty_tier:1});
 const allowed=id=>env.check(one(guis['WJ_ty_gui_'+id],'is_valid').children,actor,scopes(actor));
 for(const action of ['appointment_public','capital','office_6']){
  assert(allowed(action),action+' while choosing an office');
  actor.personnel=false;assert(!allowed(action),'local official');actor.personnel=true;
  actor.vars.wj_gs_resolving=1;assert(!allowed(action),'cannot resolve with office 0');delete actor.vars.wj_gs_resolving;
 }
 for(const post of [1,5,11,12,17]){actor.vars.wj_ty_office=post;assert(!allowed('appointment_public'),'not a memorial appointment '+post);}
 for(const post of [2,6,10,13,16,18]){actor.vars.wj_ty_office=post;assert(allowed('appointment_public'));}
 const filing=mem.WJ_ty_memorial_can_submit.children.find(x=>x.key==='trigger_else');
 assert(JSON.stringify(filing).includes('WJ_ty_ordinary_office'));
}

const offices=[2,3,4,6,7,8,9,10,13,14,15,16];
for(const office of offices){
 const target=person([office]),c=op(target);
 assert(valid('WJ_ty_gui_appointment',c));
 click('WJ_ty_gui_appointment',c);
 assert.equal(c.vars.wj_ty_target,target);assert.equal(c.vars.wj_ty_office,0);
 assert(valid('WJ_ty_gui_appointment_public',c));click('WJ_ty_gui_appointment_public',c);
 assert.equal(c.vars.wj_ty_target,target);assert.equal(c.vars.wj_ty_office,0);
 for(const other of offices) assert.equal(valid('WJ_ty_gui_office_'+other,c),other===office);
 click('WJ_ty_gui_office_'+office,c);assert.equal(c.vars.wj_ty_target,target);
 assert.equal(c.vars.wj_ty_office,office);
}
assert.equal(snapshots,12);
let target=person([18]),c=op(target);
assert(valid('WJ_ty_gui_appointment',c));assert(!valid('WJ_ty_gui_appointment_public',c));
click('WJ_ty_gui_appointment_public',c);assert.equal(c.vars.wj_ty_topic,0);
assert(valid('WJ_ty_gui_capital',c));click('WJ_ty_gui_capital',c);
assert.equal(c.vars.wj_ty_target,target);assert.equal(c.vars.wj_ty_office,18);
c=op(person());for(const id of ['WJ_ty_gui_appointment','WJ_ty_gui_appointment_public','WJ_ty_gui_capital']){
 assert(!valid(id,c));const before={...c.vars};click(id,c);assert.deepEqual(c.vars,before);
}
// Chancellor remains its own office, never a hidden ordinary default.
target=person([1]);c=op(target);assert(!valid('WJ_ty_gui_appointment',c));
assert(valid('WJ_ty_gui_office_1',c));click('WJ_ty_gui_office_1',c);
assert.equal(c.vars.wj_ty_target,target);assert.equal(c.vars.wj_ty_office,1);
chancellor.holder=target;
assert(valid('WJ_ty_gui_dismiss_preview_3',c));c.vars.wj_ty_target=person();
assert(!valid('WJ_ty_gui_dismiss_preview_3',c));

// All three law groups and all thirteen visible levels guard both UI and effect.
const protectedLaws=Object.keys(guis).filter(id=>id.startsWith('WJ_ty_gui_law_') &&
 read('common/scripted_guis/WJ_ty_law_matters_guis.txt').slice(guis[id].start,guis[id].end)
 .includes('WJ_ty_no_selected_target = yes') &&
 /KIND = (1|2|3)\b/.test(read('common/scripted_guis/WJ_ty_law_matters_guis.txt').slice(guis[id].start,guis[id].end)));
assert.equal(protectedLaws.length,17);
assert(protectedLaws.includes('WJ_ty_gui_law_WJ_grand_chengxiang_law'));
for(const id of [...protectedLaws,'WJ_ty_gui_amnesty','WJ_ty_gui_era']){
 target=person();c=op(target);assert(!valid(id,c),id);
 const before={...c.vars};click(id,c);assert.deepEqual(c.vars,before,id+' rejects direct Execute');
 delete c.vars.wj_ty_target;assert(valid(id,c),id+' available after removal');
}
for(const id of protectedLaws.filter(id=>!id.includes('_kind_'))){
 crown.legal=false;c=op();assert(!valid(id,c));click(id,c);assert.equal(c.vars.wj_ty_topic,0);
}crown.legal=true;

// Candidate topic comes from the clicked entry, not the current/previous case.
for(const previous of [0,3,17,18]){
 target=person();c=op(target);c.vars.wj_ty_topic=previous;
 assert(valid('WJ_ty_gui_succession_17',c));assert(!valid('WJ_ty_gui_succession_18',c));
 target.dynasty='other';target.canAbdicate=true;
 assert(!valid('WJ_ty_gui_succession_17',c));assert(valid('WJ_ty_gui_succession_18',c));
 click('WJ_ty_gui_succession_17',c);assert.equal(c.vars.wj_ty_topic,previous);
 click('WJ_ty_gui_succession_18',c);assert.equal(c.vars.wj_ty_topic,18);assert.equal(c.vars.wj_ty_target,target);
 target.is_alive=false;assert(!valid('WJ_ty_gui_succession_18',c));
}

// Public right-click really carries the recipient; emperor is still an empty entry.
const entry=defs('common/character_interactions/WJ_tingyi_character_entry_interactions.txt').WJ_ty_character_memorial_interaction;
const deliberationEntry=defs('common/character_interactions/WJ_tingyi_interactions.txt').WJ_tingyi_interaction;
assert.equal(one(entry,'category').value,one(deliberationEntry,'category').value);
assert.equal(one(entry,'category').value,'interaction_category_diplomacy');
assert.equal(one(entry,'common_interaction').value,'yes');
assert.equal(one(one(entry,'needs_confirmation'),'always').value,'no');
assert.match(read('localization/simp_chinese/WJ_ty_official_matters_l_simp_chinese.yml'),/WJ_ty_character_memorial_interaction:0 "表奏"/);
const menuCheck=runner({effects:{},triggers:{},values:{},primitives:{
 WJ_ty_memorial_can_open:x=>x.memorial,WJ_ty_can_open:x=>x.deliberation,WJ_ty_memorial_in_realm:()=>true,
}});
for(const [memorial,deliberation,shown] of [[true,false,true],[true,true,false],[false,true,false],[false,false,false]]) {
 const actor={is_ai:false,memorial,deliberation},recipient={is_alive:true};
 assert.equal(menuCheck.check(one(entry,'is_shown').children,actor,{actor,recipient}),shown,'Only the appropriate entry is offered, including an eligible puppet controller');
}
target=person();c=op();r.execute(one(entry,'on_accept').children,c,{root:c,actor:c,recipient:target});
assert.equal(c.vars.wj_ty_target,target);assert.equal(c.vars.wj_ty_topic,0);
crown.is_alive=true;crown.realm=crown;c=op();
r.execute(one(entry,'on_accept').children,c,{root:c,actor:c,recipient:crown});
assert(!Object.hasOwn(c.vars,'wj_ty_target'));
target=person([3]);c=op(target);r.run('WJ_ty_remove_target',c,scopes(c));
assert(!Object.hasOwn(c.vars,'wj_ty_target'),'explicit removal releases the person');

const gui=read('gui/WJ_tingyi.gui');
for(const line of gui.split('\n').filter(x=>x.includes('text = WJ_ty_catalog_TY23'))){
 assert(!line.includes("'WJ_ty_gui_office_2'"));
 assert(line.includes("GetScriptedGui('WJ_ty_gui_appointment').IsValid"));
}
assert(read('localization/simp_chinese/WJ_tingyi_l_simp_chinese.yml')
 .includes('WJ_ty_remove_selected_character_first:0 "请先移除选择的角色"'));
console.log('PASS attached character: 12 ordinary offices + capital, independent chancellor, 3 law parents/13 levels, amnesty/era, both succession entries, rejected direct Execute and public recipient retention. Native rendering NOT_RUN.');

// Second authorized batch: real parameterized eligibility and GUI effects.
// Fixtures model only native employment, crime reasons, treaties and trait queries.
{
 const tr={...defs('common/scripted_triggers/WJ_tingyi_triggers.txt'),
  ...defs('common/scripted_triggers/WJ_ty_official_matters_triggers.txt'),
  ...defs('common/scripted_triggers/WJ_ty_justice_triggers.txt'),
  ...defs('common/scripted_triggers/WJ_ty_route_triggers.txt'),...defs('common/scripted_triggers/WJ_ty_peerage_triggers.txt'),
  ...defs('common/scripted_triggers/WJ_regency_manual_triggers.txt'),
  WJ_ty_no_attached_self:defs('common/scripted_triggers/WJ_ty_military_matters_triggers.txt').WJ_ty_no_attached_self,
  ...Object.fromEntries(['WJ_ty_pinned_memorial_gold_allowed','WJ_ty_pinned_memorial_local_allowed'].map(k=>[k,defs('common/scripted_triggers/WJ_tingyi_memorial_triggers.txt')[k]]))};
 delete tr.WJ_ty_peer_advance_actor;delete tr.WJ_ty_can_open;
 for(const id of ['WJ_ty_session','WJ_ty_memorial_in_realm','WJ_ty_memorial_recipient',
  'WJ_ty_pardon_minor_traits','WJ_ty_pardon_heavy_traits','WJ_ty_amnesty_check_authorities',
  'WJ_ty_route_subject']) delete tr[id];
 const ef={...effects,...defs('common/scripted_effects/WJ_ty_justice_effects.txt'),
  ...defs('common/scripted_effects/WJ_ty_route_effects.txt'),...defs('common/scripted_effects/WJ_ty_peerage_effects.txt')};
 const memorial=defs('common/scripted_effects/WJ_tingyi_memorial_effects.txt');
 for(const id of ['WJ_ty_memorial_prepare_merit','WJ_ty_memorial_prepare_reward','WJ_ty_memorial_prepare_local'])ef[id]=memorial[id];
 const sg={...guis,...defs('common/scripted_guis/WJ_ty_memorial_guis.txt'),
  ...defs('common/scripted_guis/WJ_ty_route_guis.txt'),...defs('common/scripted_guis/WJ_ty_peerage_guis.txt')};
 const emperor={vars:{},is_ai:false,tgp_is_ceremonial_liege_trigger:false,charges:new Map(),reasons:new Set(),
  diarchy:'grand_secretariat',has_active_diarchy:true,diarchy_swing:90,highest_held_title_tier:6,governmentFlags:['government_is_celestial']};
 const court={holder:emperor},justice={holder:{reasons:new Set()}};
 const chancellorSeat={};
 const engineTypes={'title:h_china':court,'title:e_minister_of_justice':justice,'title:e_WJ_minister_cheng_xiang':chancellorSeat};
 emperor.dynasty={};emperor.children=[];emperor.consorts=[];
 Object.assign(emperor,engineTypes);
 let e,shots=0;
 tr.WJ_royal_heir_vacant=defs('common/scripted_triggers/WJ_tianjia_royal_triggers.txt').WJ_royal_heir_vacant;
tr.WJ_harem_empress_vacant=defs('common/scripted_triggers/WJ_harem_triggers.txt').WJ_harem_empress_vacant;
const native={
 is_councillor_of:(c,s,n,p)=>c.councilEmployer===e.resolve(n.value,c,s,p),
 WJ_has_crown_heir_trait:c=>c.royalAction===2,
 WJ_fief_powerless:(c,s,n)=>!!c.powerless===(n.value==='yes'),
 has_council_position:(c,s,n)=>c.job===n.value,
  always:(c,s,n)=>n.value==='yes',WJ_ty_session:c=>c.session,
  WJ_ty_memorial_session:c=>c.session,
  WJ_ty_memorial_in_realm:c=>c.top_liege===emperor,
  WJ_ty_memorial_recipient:c=>c.is_alive&&c.top_liege===emperor&&c!==emperor,
  WJ_ty_pardon_minor_traits:c=>!!c.minorTraits,WJ_ty_pardon_heavy_traits:c=>!!c.heavyTraits,
  WJ_ty_amnesty_check_authorities:()=>false, // Concrete charge variables used below; native reason catalogue covered by justice suite.
  has_imprisonment_reason:(c,s,n,p)=>c.reasons.has(e.resolve(n.value,c,s,p)),
  has_banish_reason:(c,s,n,p)=>c.reasons.has(e.resolve(n.value,c,s,p)),
  has_opinion_modifier:(c,s,n,p)=>c.charges.get(e.resolve(one(n,'target').value,c,s,p))?.has(one(n,'modifier').value)??false,
  WJ_ty_removal_realm_target_valid:c=>c.top_liege===emperor&&c!==emperor,
  WJ_ty_removal_central_member:c=>!!c.outer,WJ_ty_removal_inner_member:c=>!!c.inner,
  WJ_chancellor_council_change_allowed:c=>!c.protectedChancellor,
  WJ_ty_route_subject:c=>!!c.routeSubject,
  is_at_war_with:()=>false,
  has_realm_law:()=>false,
  is_diarch_of_target:(c,s,n)=>e.resolve(n.value,c,s)?.diarch===c,
  has_diarchy_type:(c,_,n)=>c.diarchy===n.value,
  WJ_ty_peer_advance_actor:c=>!!c.canAdvance,WJ_ty_peer_advanced_available:c=>!!c.canAdvance,
  WJ_ty_duke_candidate:c=>!!c.canAdvance,WJ_ty_peer_expand_candidate:c=>!!c.canAdvance,WJ_ty_peer_king_candidate:c=>!!c.canAdvance,
  WJ_peer_base_candidate:c=>!c.titled&&!c.realFief,WJ_peer_valid:c=>!!c.titled,
  WJ_royal_prince_candidate:c=>c.royalAction===1,WJ_royal_crown_prince:c=>c.royalAction===2,
  WJ_harem_candidate:c=>c.royalAction===3,not_involved_activity_trigger:()=>true,
  any_child:(c,s,n,p)=>c.children.some(x=>e.check(n.children,x,s,p)),any_consort:(c,s,n,p)=>c.consorts.some(x=>e.check(n.children,x,s,p)),
  has_trait:(c,s,n)=>c.traits.includes(n.value),is_spouse_of:(c,s,n,p)=>c.primary_spouse===e.resolve(n.value,c,s,p),
  NAND:(c,s,n,p)=>!n.children.every(x=>e.check([x],c,s,p)),
  WJ_ty_memorial_can_request_local:c=>!!c.canLocal,WJ_ty_memorial_local_eligible:c=>!!c.localAllowed,
  WJ_kaoke_eligible_trigger:c=>!!c.localAllowed,WJ_ty_local_no_real_fief:c=>!!c.localAllowed,
  is_vassal_or_below_of:(c,s,n,p)=>c.top_liege===e.resolve(n.value,c,s,p),WJ_ty_can_open:()=>true,

 };
 const lawTriggers=defs('common/scripted_triggers/WJ_ty_law_matters_triggers.txt');
 for(const id of Object.keys(lawTriggers))if(id.startsWith('WJ_ty_law_legal_'))native[id]=c=>c.legal!==false;
 e=runner({effects:ef,triggers:tr,values:{},primitives:native,onEffect(n,c,s,p){
  if(n.key==='clear_variable_list'){c.lists[n.value]=[];return true;}
  if(['WJ_ty_peer_land_clear','WJ_ty_removal_clear','WJ_ty_native_picker_close',
   'WJ_ty_clear_reward_hooks','WJ_ty_picker_clear','WJ_ty_law_bind_subject','WJ_ty_law_capture_before'].includes(n.key))return true;
  if(n.key==='WJ_ty_removal_snapshot'){shots++;return true;}
  if(n.key==='WJ_ty_law_prepare'){delete c.vars.wj_ty_target;c.vars.wj_ty_topic=8;return true;}
  if(n.key==='WJ_ty_memorial_open'||n.key==='WJ_ty_reward_ai_open'){
   c.vars={wj_ty_memorial:1,wj_ty_emperor:emperor,wj_ty_proposer:c,wj_ty_target:c};return true;
  }
 }});
 function who(){return {...engineTypes,is_alive:true,is_adult:true,is_ai:false,is_imprisoned:false,
  top_liege:emperor,liege:emperor,governmentFlags:['government_is_celestial'],
  vars:{},lists:{},modifiers:[],merit:1000,titles:[],traits:[],is_male:true,dynasty:{},primary_spouse:null,
  vassal_contract_has_modifiable_obligations:true,subject_contract_is_blocked_from_modification:false,
  'vassal_contract_obligation_level:celestial_provinces':3,
  'vassal_contract_obligation_level:celestial_salary':2,
  'vassal_contract_obligation_level:celestial_treasury':1,
  'vassal_contract_obligation_level:WJ_kaifu':0};}
 function operator(t){const o=who();o.session=true;o.vars={wj_ty_emperor:emperor,wj_ty_proposer:o,wj_ty_target:t,wj_ty_topic:0,wj_ty_tier:0,wj_ty_confirmed:1};return o;}
 const sc=o=>({root:o}),is=(id,o)=>e.check(one(sg[id],'is_valid').children,o,sc(o));
 const go=(id,o)=>e.execute(one(sg[id],'effect').children,o,sc(o));
 const blocked=(id,o)=>{assert(!is(id,o),id);const before={...o.vars};go(id,o);assert.deepEqual(o.vars,before,id+' direct Execute');};
 let t=who(),o=operator(t);
 blocked('WJ_ty_gui_sentence_family',o); // Innocent, unbanned: neither child applies.
 t.modifiers=['WJ_ty_disbarred_modifier'];assert(is('WJ_ty_gui_sentence_family',o));
 assert(is('WJ_ty_gui_official_1',o));blocked('WJ_ty_gui_penalty_14',o);
 go('WJ_ty_gui_sentence_family',o);assert.equal(o.vars.wj_ty_target,t);assert.equal(o.vars.wj_ty_tier,0);
 go('WJ_ty_gui_official_1',o);assert.equal(o.vars.wj_ty_target,t);assert.equal(o.vars.wj_ty_tier,1);
 t=who();emperor.reasons.add(t);o=operator(t);
 assert(is('WJ_ty_gui_sentence_family',o));blocked('WJ_ty_gui_official_1',o);
 assert(is('WJ_ty_gui_penalty_14',o));go('WJ_ty_gui_penalty_14',o);assert.equal(o.vars.wj_ty_target,t);
 o.vars.wj_ty_memorial=1;blocked('WJ_ty_gui_penalty_14',o);

 t=who();t.vars.wj_ty_merit_cooldown=1;t.merit=0;t.modifiers=['WJ_maocai_modifier'];o=operator(t);
 blocked('WJ_ty_gui_merit_family',o);
 t.modifiers=[];assert(is('WJ_ty_gui_merit_family',o));assert(is('WJ_ty_gui_official_2',o));
 blocked('WJ_ty_gui_censure',o);blocked('WJ_ty_gui_merit_child',o);
 go('WJ_ty_gui_merit_family',o);assert.equal(o.vars.wj_ty_tier,0);assert.equal(o.vars.wj_ty_target,t);
 o.vars.wj_ty_topic=1;for(const i of [1,2,3])blocked('WJ_ty_gui_tier_'+i,o);
 delete t.vars.wj_ty_merit_cooldown;for(const i of [1,2,3])assert(is('WJ_ty_gui_tier_'+i,o));
 t.merit=2000;for(const i of [1,2,3])assert(is('WJ_ty_gui_censure_'+i,o));
 t.vars.wj_ty_censure_cooldown=1;for(const i of [1,2,3])blocked('WJ_ty_gui_censure_'+i,o);
 o.vars.wj_ty_memorial=1;assert(is('WJ_ty_gui_memorial_merit',o));go('WJ_ty_gui_memorial_merit',o);
 assert.equal(o.vars.wj_ty_target,t,'public merit reopen restores this actual third party');
 assert(!is('WJ_ty_gui_tier_2',o),'public higher reward tiers remain closed');

 t=who();o=operator(t);blocked('WJ_ty_gui_pardon',o);
 assert.equal(o.vars.wj_ty_target,t,'innocent is not discarded on rejected pardon');
 t.vars.wj_ty_charge_6=1;assert(is('WJ_ty_gui_pardon',o));go('WJ_ty_gui_pardon',o);
 blocked('WJ_ty_gui_pardon_1',o);blocked('WJ_ty_gui_pardon_2',o);
 assert(is('WJ_ty_gui_pardon_3',o));go('WJ_ty_gui_pardon_3',o);assert.equal(o.vars.wj_ty_target,t);
 delete t.vars.wj_ty_charge_6;t.minorTraits=true;
 assert(!is('WJ_ty_gui_pardon_1',o));assert(is('WJ_ty_gui_pardon_2',o));assert(is('WJ_ty_gui_pardon_3',o));

 // All nine individual charges, all three grade unions and native charge history.
 for(let missing=1;missing<=9;missing++){
  t=who();for(let i=1;i<=9;i++)if(i!==missing)t.vars['wj_ty_charge_'+i]=1;
  o=operator(t);o.vars.wj_ty_topic=10;o.vars.wj_ty_tier=missing<4?1:missing<6?2:3;o.vars.wj_ty_crime=0;
  const before={...o.vars};assert(is('WJ_ty_gui_crime',o));
  for(let grade=1;grade<=3;grade++)assert.equal(is('WJ_ty_gui_crime_grade_'+grade,o),grade===o.vars.wj_ty_tier);
  for(let i=1;i<=9;i++)assert.equal(is('WJ_ty_gui_crime_'+i,o),i===missing);
  assert.deepEqual(o.vars,before,'eligibility never writes a temporary crime/target into the draft');
  const duplicate=missing===1?2:1;blocked('WJ_ty_gui_crime_'+duplicate,o);
  go('WJ_ty_gui_crime_'+missing,o);assert.equal(o.vars.wj_ty_target,t);assert.equal(o.vars.wj_ty_crime,missing);
  assert(e.check(tr.WJ_ty_candidate_for_draft.children,t,sc(o),{OPERATOR:o}));
  emperor.charges.set(t,new Set(['WJ_ty_charge_'+missing]));
  blocked('WJ_ty_gui_crime_'+missing,o);blocked('WJ_ty_gui_crime',o);
  assert(!e.check(tr.WJ_ty_candidate_for_draft.children,t,sc(o),{OPERATOR:o}),'picker filters the same native duplicate');
 }
 const different=who(),pinned=o.vars.wj_ty_target;
 assert(e.check(tr.WJ_ty_candidate_for_draft.children,different,sc(o),{OPERATOR:o}),'candidate pool checks this candidate, not the previous selected person');
 assert.equal(o.vars.wj_ty_target,pinned);
 t=who();o=operator(t);o.vars.wj_ty_proposer=t;blocked('WJ_ty_gui_crime',o);
 t=who();t.is_adult=false;o=operator(t);blocked('WJ_ty_gui_crime',o);

 // Pure inner holder can enter the parent but cannot be switched to outer mode.
 t=who();t.inner=true;o=operator(t);assert(is('WJ_ty_gui_dismiss_preview_1',o));
 go('WJ_ty_gui_dismiss_preview_1',o);assert.equal(o.vars.wj_ty_target,t);
 blocked('WJ_ty_gui_removal_mode_1',o);assert(is('WJ_ty_gui_removal_mode_2',o));
 go('WJ_ty_gui_removal_mode_2',o);assert.equal(shots,1);assert.equal(o.vars.wj_ty_target,t);
 t.inner=false;t.outer=true;assert(is('WJ_ty_gui_removal_mode_1',o));blocked('WJ_ty_gui_removal_mode_2',o);

 t=who();o=operator(t);blocked('WJ_ty_gui_route',o);
 t.routeSubject=true;t.vars.admin_contract_cooldown=1;
 assert(is('WJ_ty_gui_route',o));go('WJ_ty_gui_route',o);
 assert.equal(o.vars.wj_ty_target,t);assert.equal(o.vars.wj_ty_route_target,t);
 assert.equal(o.vars.wj_ty_route_old_province,3);assert.equal(o.vars.wj_ty_route_new_province,3);
 assert(!e.check(tr.WJ_ty_route_cooldown_ready.children,t,sc(o)),'cooldown belongs to confirmation, not entry');
 t=who();o=operator(t);o.vars.wj_ty_tier=3;
 go('WJ_ty_gui_topic_1',o);assert.equal(o.vars.wj_ty_target,t);assert.equal(o.vars.wj_ty_tier,0);assert.equal(o.vars.wj_ty_role,2);


 // Final7 parents: exact recipient/cooldown and action-driven identity, without default selection.
 for(const publicCase of [false,true]){t=who();o=operator(t);if(publicCase)o.vars.wj_ty_memorial=1;
  const id=publicCase?'WJ_ty_gui_memorial_gold':'WJ_ty_gui_topic_2';t.vars.wj_ty_gold_cooldown=1;assert(is(id,o),'retired recipient cooldown cannot block a new proposal');o.vars.wj_ty_topic=2;assert(is('WJ_ty_gui_tier_1',o));
  delete t.vars.wj_ty_gold_cooldown;assert(is(id,o));go(id,o);assert.equal(o.vars.wj_ty_target,t);assert.equal(o.vars.wj_ty_tier,0);
 }
 t=who();t.localAllowed=true;o=operator(t);o.vars.wj_ty_memorial=1;o.canLocal=true;assert(is('WJ_ty_gui_memorial_local',o));go('WJ_ty_gui_memorial_local',o);assert.equal(o.vars.wj_ty_target,t);assert.equal(o.vars.wj_ty_topic,4);
 t.localAllowed=false;blocked('WJ_ty_gui_memorial_local',o);delete o.vars.wj_ty_memorial;blocked('WJ_ty_gui_dismiss_preview_2',o);
 for(let action=1;action<=4;action++){t=who();t.royalAction=action;t.vars.WJ_royal_patron=emperor;
  if(action>=3){t.primary_spouse=emperor;t.traits=[action===3?'WJ_harem_guiren':'SanGong_GongWei_1'];}emperor.reasons.add(t);o=operator(t);
  assert(is('WJ_ty_gui_royal_0',o));go('WJ_ty_gui_royal_0',o);assert.equal(o.vars.wj_ty_target,t);assert.equal(o.vars.wj_ty_tier,0);
  for(let i=1;i<=4;i++)assert.equal(is('WJ_ty_gui_royal_'+i,o),i===action);
  go('WJ_ty_gui_royal_'+action,o);assert.equal(o.vars.wj_ty_target,t);assert.equal(o.vars.wj_ty_tier,action);
  const other=action===1?2:1;blocked('WJ_ty_gui_royal_'+other,o);
 }
 t=who();o=operator(t);blocked('WJ_ty_gui_royal_0',o);blocked('WJ_ty_gui_nine_gifts',o);
 o.titles=[chancellorSeat];emperor.diarch=o;
 blocked('WJ_ty_gui_nine_gifts',o);
 delete o.vars.wj_ty_target;
 assert(is('WJ_ty_gui_nine_gifts',o));go('WJ_ty_gui_nine_gifts',o);assert.equal(o.vars.wj_ty_target,o);
 o.flags=['wj_ty_nine_received'];blocked('WJ_ty_gui_nine_gifts',o);o.flags=[];o.vars.wj_ty_nine_offer=emperor;blocked('WJ_ty_gui_nine_gifts',o);
 t=who();o=operator(t);o.vars.wj_ty_attached_entry=1;assert(is('WJ_ty_gui_peer_family',o));go('WJ_ty_gui_peer_family',o);assert.equal(o.vars.wj_ty_target,t);assert.equal(o.vars.wj_ty_tier,0);
 for(const id of ['WJ_ty_gui_peer_1','WJ_ty_gui_peer_2','WJ_ty_gui_peer_tab_0'])assert(is(id,o));blocked('WJ_ty_gui_peer_3',o);
 o.canAdvance=true;for(const id of ['WJ_ty_gui_peer_4','WJ_ty_gui_peer_5','WJ_ty_gui_peer_6','WJ_ty_gui_peer_tab_2'])blocked(id,o);
 t.titled=true;t.vars.wj_peer_rank=1;blocked('WJ_ty_gui_peer_1',o);blocked('WJ_ty_gui_peer_2',o);assert(is('WJ_ty_gui_peer_3',o));assert(is('WJ_ty_gui_peer_family',o));
 o.vars.wj_ty_memorial=1;blocked('WJ_ty_gui_peer_3',o);blocked('WJ_ty_gui_peer_family',o);
 // Parent and children have separate gates: a normal self-advancement stays accessible even when marquis/revoke both fail.
 o=operator(undefined);o.vars.wj_ty_target=o;o.canAdvance=true;o.realFief=true;assert(is('WJ_ty_gui_peer_family',o));blocked('WJ_ty_gui_peer_1',o);blocked('WJ_ty_gui_peer_3',o);assert(is('WJ_ty_gui_peer_tab_2',o));o.vars.wj_ty_attached_entry=1;blocked('WJ_ty_gui_peer_family',o);
 tr.WJ_ty_peer_draft_picker=defs('common/scripted_triggers/WJ_ty_peerage_land_triggers.txt').WJ_ty_peer_draft_picker;
 t=who();o=operator(t);Object.assign(o.vars,{wj_ty_topic:5,wj_ty_tier:1,wj_ty_peer_drafting:1,wj_peer_target:t,wj_peer_crown:emperor,wj_peer_pending_rank:1});assert(e.check(tr.WJ_ty_peer_draft_picker.children,o,{root:o}));o.vars.wj_ty_target=who();assert(!e.check(tr.WJ_ty_peer_draft_picker.children,o,{root:o}),'old picker cannot write after target changes');o.vars.wj_ty_target=t;o.vars.wj_ty_tier=2;assert(!e.check(tr.WJ_ty_peer_draft_picker.children,o,{root:o}),'old picker cannot write after rank changes');
 // Dynamically dispatched budget levels must be protected too, not just literal GUI callers.
 const budgetTax=Object.keys(sg).filter(id=>id.startsWith('WJ_ty_gui_budget_')||(id.startsWith('WJ_ty_gui_law_')&&/KIND = (10|12)\b/.test(read('common/scripted_guis/WJ_ty_law_matters_guis.txt').slice(sg[id].start,sg[id].end))));assert.equal(budgetTax.length,73);
 for(const id of budgetTax){o=operator(who());blocked(id,o);delete o.vars.wj_ty_target;Object.assign(o.vars,{wj_ty_topic:8,wj_ty_law_kind:10,wj_ty_budget_editing:1,wj_ty_budget_work_salary:'flag:budget_allocation_salary_0',wj_ty_budget_work_ministry:'flag:budget_allocation_ministry_0',wj_ty_budget_work_military:'flag:budget_allocation_military_0'});assert(e.check(one(sg[id],'is_valid').children,o,{root:o,budget_owner:emperor}),id+' after explicit removal');}
 const budgetGui=read('gui/window_treasury_budget_change.gui');assert(budgetGui.includes("GetScriptedGui(Concatenate('WJ_ty_gui_budget_',"));assert.equal(Object.keys(sg).filter(id=>id.startsWith('WJ_ty_gui_budget_budget_allocation_')).length,63);
 const publicTriggers=defs('common/scripted_triggers/WJ_tingyi_memorial_triggers.txt');
 const publicEngine=runner({triggers:{WJ_ty_memorial_session:publicTriggers.WJ_ty_memorial_session},values:{},primitives:{WJ_ty_memorial_can_open:()=>true}});
 for(const topic of [1,2]){o=operator(who());o.vars.wj_ty_memorial=1;o.vars.wj_ty_open=1;o.vars.wj_ty_topic=topic;o.vars.wj_ty_tier=0;assert(publicEngine.check(publicTriggers.WJ_ty_memorial_session.children,o,{root:o}),'public idle tier0 keeps the real session');assert(!publicEngine.check(publicTriggers.WJ_ty_memorial_can_submit.children,o,{root:o}),'no default rank means cannot submit');}
 console.log('PASS final7: gold/public recipient cooldown and no default, local-removal retention, four royal action identities, nine-gift recipient, marquis/revocation union vs carried self advancement,73 budget/tax guards including63 dynamic levels. Native execution NOT_RUN.');
 const lawSource=read('common/scripted_guis/WJ_ty_law_matters_guis.txt');
 const laws=Object.keys(sg).filter(id=>id.startsWith('WJ_ty_gui_law_')&&
  /KIND = (8|9|11|13)\b/.test(lawSource.slice(sg[id].start,sg[id].end)));
 assert.equal(laws.length,17);
 for(const id of laws){t=who();o=operator(t);blocked(id,o);delete o.vars.wj_ty_target;assert(is(id,o),id+' after removal');}
 emperor.legal=false;
 for(const id of laws.filter(id=>!id.includes('_kind_'))){o=operator(who());delete o.vars.wj_ty_target;blocked(id,o);assert.equal(o.vars.wj_ty_topic,0);}
 emperor.legal=true;
 // Isolate real button blocks, then use the existing CK3 parser for their fields.
 // This also covers multiline catalogue buttons with an extra close-window click.
 const main=read('gui/WJ_tingyi.gui');let checkedButtons=0;
 const militaryLaws=Object.keys(sg).filter(id=>id.startsWith('WJ_ty_gui_law_')&&/KIND = (4|5|6)\b/.test(lawSource.slice(sg[id].start,sg[id].end)));
 assert.equal(militaryLaws.length,12);
 const commandLaws=Object.keys(sg).filter(id=>id.startsWith('WJ_ty_gui_law_')&&/KIND = 7\b/.test(lawSource.slice(sg[id].start,sg[id].end)));assert.equal(commandLaws.length,5);
 const militaryWatched=new Set([...commandLaws,'WJ_ty_gui_district','WJ_ty_gui_middle_command',...[1,2,3].flatMap(i=>['WJ_ty_gui_new_6_'+i,'WJ_ty_gui_jie_'+i]),'WJ_ty_gui_new_7_1','WJ_ty_gui_new_7_2',...militaryLaws,'WJ_ty_gui_war','WJ_ty_gui_justice_family','WJ_ty_gui_arrest_1','WJ_ty_gui_arrest_2','WJ_ty_gui_penalty_15','WJ_ty_gui_penalty_16']);
 const checkedMilitary=new Set();
 const finalWatched=['WJ_ty_gui_peer_family','WJ_ty_gui_peer_tab_0','WJ_ty_gui_peer_tab_1','WJ_ty_gui_peer_tab_2','WJ_ty_gui_peer_land','WJ_ty_gui_nine_gifts','WJ_ty_gui_law_kind_10','WJ_ty_gui_law_kind_12','WJ_ty_gui_budget_open',...[1,2,3,4,5,6].map(i=>'WJ_ty_gui_peer_'+i),...[0,1,2,3,4].map(i=>'WJ_ty_gui_royal_'+i)];
 const watched=new Set([...finalWatched,...militaryWatched,...laws,'WJ_ty_gui_dismiss_preview_1','WJ_ty_gui_removal_mode_1','WJ_ty_gui_removal_mode_2',
  'WJ_ty_gui_sentence_family','WJ_ty_gui_merit_family','WJ_ty_gui_merit_child','WJ_ty_gui_memorial_merit',
  'WJ_ty_gui_official_1','WJ_ty_gui_official_2','WJ_ty_gui_penalty_14','WJ_ty_gui_censure','WJ_ty_gui_pardon','WJ_ty_gui_crime',
  ...[1,2,3].flatMap(i=>['WJ_ty_gui_tier_'+i,'WJ_ty_gui_censure_'+i,'WJ_ty_gui_pardon_'+i,'WJ_ty_gui_crime_grade_'+i]),
  ...[1,2,3,4,5,6,7,8,9].map(i=>'WJ_ty_gui_crime_'+i)]);
 for(const opening of main.matchAll(/WJ_ty_button\s*=\s*\{/g)){
  const tokens=/"(?:\\.|[^"\\])*"|#[^\r\n]*|[{}]/g;tokens.lastIndex=opening.index+opening[0].length;
  let depth=1,end=0;for(let token;(token=tokens.exec(main));){if(token[0]==='{')depth++;if(token[0]==='}'&&!--depth){end=tokens.lastIndex;break;}}
  assert(end);const button=parse(main.slice(opening.index,end)).children[0];
  for(const click of button.children.filter(n=>n.key==='onclick')){
   const id=/GetScriptedGui\('([^']+)'\)/.exec(click.value)?.[1];if(!watched.has(id))continue;
   assert.equal(one(button,'enabled').value,`"[GetScriptedGui('${id}').IsValid(GuiScope.SetRoot(GetPlayer.MakeScope).End)]"`,id+' actual UI guard');
   assert(one(button,'tooltip').value.includes(`GetScriptedGui('${id}').IsValidTooltip`),id+' actual failure tooltip');checkedButtons++;if(militaryWatched.has(id))checkedMilitary.add(id);
  }
 }
 assert(checkedButtons>40);assert.deepEqual(checkedMilitary,militaryWatched);
 console.log('PASS attached role 2/6: family unions, restore/disbar, merit/censure/recommendation, three pardon tiers, nine charges/three grade unions/native duplicate picker filtering, pure-inner removal, route target snapshot/cooldown, four law groups/thirteen levels. Native rendering NOT_RUN.');
}

// Third authorized batch: general-in-chief portfolio, using actual character predicates.
{
 const tr={...defs('common/scripted_triggers/WJ_ty_justice_triggers.txt'),WJ_ty_no_selected_target:base.WJ_ty_no_selected_target};
 tr.WJ_gs_can_round_up=defs('common/scripted_triggers/WJ_gs_triggers.txt').WJ_gs_can_round_up;
 const ministry=defs('common/scripted_triggers/zz_hd_minister_gate_triggers.txt');
 for(const key of ['hd_holds_any_ministry_title_trigger','hd_is_any_ministry_title_trigger'])tr[key]=ministry[key];
 for(const id of ['WJ_ty_heavy_crime','WJ_ty_penalty_artifact'])delete tr[id];
 const ef=defs('common/scripted_effects/WJ_ty_justice_effects.txt');
 const sg={...defs('common/scripted_guis/WJ_ty_justice_guis.txt'),...defs('common/scripted_guis/WJ_ty_war_guis.txt'),...defs('common/scripted_guis/WJ_ty_law_matters_guis.txt')};
 const emperor={is_alive:true,vars:{},dynasty:{},governmentFlags:['government_is_celestial'],is_tributary:false},throne={holder:emperor},justiceTitle={};
 const titles={'title:h_china':throne,'title:e_minister_of_justice':justiceTitle};Object.assign(emperor,titles);
 let e,opens=0;
 const native={always:(c,s,n)=>n.value==='yes',WJ_ty_session:(c,s,n)=>c.session===(n.value==='yes'),WJ_ty_roster_current:(c,s,n)=>c.current===(n.value==='yes'),
  WJ_ty_memorial_in_realm:c=>c.top_liege===emperor,WJ_ty_heavy_crime:c=>!!c.heavy,WJ_gs_heavy:c=>!!c.heavy,
  is_imprisoned_by:(c,s,n,p)=>c.prisonerOf===e.resolve(n.value,c,s,p),
  any_house_member:(c,s,n,p)=>c.members.some(x=>e.check(n.children,x,s,p)),
  any_character_artifact:(c,s,n,p)=>c.artifacts.some(x=>e.check(n.children,x,s,p)),
  WJ_ty_penalty_artifact:c=>c.transferable,WJ_fief_powerless:c=>!!c.powerless,
  is_councillor_of:(c,s,n,p)=>c.councilEmployer===e.resolve(n.value,c,s,p),
  any_held_title:(c,s,n,p)=>c.titles.some(t=>e.check(n.children,t,{...s,prev:c},p)),
  any_court_position_type:(c,s,n,p)=>c.posts.some(t=>e.check(n.children,t,{...s,prev:c},p)),
  WJ_ty_court_position_employed:(c,s,n,p)=>c.posts.includes(e.resolve(one(n,'TYPE').value,c,s,p)),
  any_court_position_employer:(c,s,n,p)=>c.employers.some(x=>e.check(n.children,x,s,p)),
  WJ_ty_war_player:c=>c.warAuthor,has_realm_law:(c,s,n)=>c.laws.includes(n.value),
 };
 for(const id of Object.keys(defs('common/scripted_triggers/WJ_ty_law_matters_triggers.txt')))if(id.startsWith('WJ_ty_law_legal_'))native[id]=c=>c.legal;
 e=runner({effects:ef,triggers:tr,values:{'court_position_type:WJ_dasima_court_position':'dasima',WJ_ty_crime_grade:(c,s)=>s.wj_ty_subject?.severity||0},primitives:native,
  onEffect(n,c){
   if(['WJ_ty_leave_law','WJ_ty_peer_land_clear','WJ_ty_appointment_clear','WJ_ty_removal_clear','WJ_ty_clear_reward_hooks','WJ_ty_invalidate','WJ_ty_law_bind_subject','WJ_ty_law_capture_before'].includes(n.key))return true;
   if(n.key==='WJ_ty_open'){opens++;delete c.vars.wj_ty_target;c.session=true;c.current=true;return true;}
   if(n.key==='WJ_ty_war_prepare'){delete c.vars.wj_ty_target;c.vars.wj_ty_topic=22;return true;}
   if(n.key==='WJ_ty_law_prepare'){delete c.vars.wj_ty_target;c.vars.wj_ty_topic=8;return true;}
  }});
 function who(){return {...titles,is_alive:true,is_adult:true,is_imprisoned:false,is_landless_adventurer:false,top_liege:emperor,
  governmentFlags:['government_is_celestial'],vars:{},titles:[],artifacts:[],employers:[],gold:0,dynasty:{}};}
 function operator(t){const o=who();o.session=true;o.current=true;o.warAuthor=true;o.vars={wj_ty_emperor:emperor,wj_ty_proposer:o,wj_ty_topic:9,wj_ty_tier:2,wj_ty_target:t,wj_ty_confirmed:1};return o;}
 const justice=who();justiceTitle.holder=justice;
 const sc=o=>({root:o}),is=(id,o)=>e.check(one(sg[id],'is_valid').children,o,sc(o)),go=(id,o)=>e.execute(one(sg[id],'effect').children,o,sc(o));
 const blocked=(id,o)=>{const before={...o.vars};assert(!is(id,o),id);go(id,o);assert.deepEqual(o.vars,before,id+' direct Execute retained draft');};
 let t=who(),o=operator(t);const family={...titles,vars:{},members:[]};t.house=family;family.members=[t];
 assert(is('WJ_ty_gui_arrest',o));go('WJ_ty_gui_arrest',o);assert.equal(o.vars.wj_ty_target,t);assert.equal(o.vars.wj_ty_tier,0);
 assert(is('WJ_ty_gui_arrest_1',o));blocked('WJ_ty_gui_arrest_2',o);
 t.heavy=true;delete t.house;blocked('WJ_ty_gui_arrest_2',o);t.house=family;t.heavy=false;
 go('WJ_ty_gui_arrest_1',o);assert.equal(o.vars.wj_ty_tier,1);assert.equal(o.vars.wj_ty_target,t);
 assert(e.check(tr.WJ_ty_arrest_candidate.children,t,sc(o),{OPERATOR:o}));
 t.heavy=true;const sibling=who();sibling.house=family;family.members.push(sibling);
 for(const jailer of [justice,{}]){
  t.is_imprisoned=true;t.prisonerOf=jailer;
  blocked('WJ_ty_gui_arrest_1',o);
  assert(is('WJ_ty_gui_arrest',o)&&is('WJ_ty_gui_arrest_2',o));
  sibling.is_imprisoned=true;blocked('WJ_ty_gui_arrest_2',o);blocked('WJ_ty_gui_arrest',o);sibling.is_imprisoned=false;
 }
 t.is_imprisoned=false;delete t.prisonerOf;
 o.vars.wj_ty_tier=1;const before={...o.vars};assert(is('WJ_ty_gui_arrest_2',o));assert.deepEqual(o.vars,before,'read-only guard ignores previous single mode');
 go('WJ_ty_gui_arrest_2',o);assert.equal(o.vars.wj_ty_target,t);assert.equal(o.vars.wj_ty_tier,2);
 t.vars.wj_gs_family_arrest_done=1;blocked('WJ_ty_gui_arrest_2',o);delete t.vars.wj_gs_family_arrest_done;
 sibling.is_imprisoned=true;assert(is('WJ_ty_gui_arrest_2',o),'free defendant remains eligible when a relative is in custody');
 sibling.is_imprisoned=false;
 justice.house=family;blocked('WJ_ty_gui_arrest_2',o);delete t.prisonerOf;assert(is('WJ_ty_gui_arrest_1',o));delete justice.house;
 for(const bad of [justice,emperor,{...who(),is_alive:false},{...who(),top_liege:{}}])blocked('WJ_ty_gui_arrest',operator(bad));
 o=operator(t);o.vars.wj_ty_memorial=1;for(const id of ['WJ_ty_gui_arrest','WJ_ty_gui_arrest_1','WJ_ty_gui_arrest_2','WJ_ty_gui_penalty_15','WJ_ty_gui_penalty_16'])blocked(id,o);
 o=operator(t);justiceTitle.holder=undefined;assert(is('WJ_ty_gui_arrest',o));assert(is('WJ_ty_gui_arrest_1',o));go('WJ_ty_gui_arrest_1',o);
 assert(!e.check(tr.WJ_ty_arrest_ready.children,o,sc(o)),'missing justice blocked at confirmation, not character eligibility');
 justiceTitle.holder=justice;justice.is_imprisoned=true;assert(is('WJ_ty_gui_arrest_1',o));assert(!e.check(tr.WJ_ty_arrest_ready.children,o,sc(o)));justice.is_imprisoned=false;
 delete o.vars.wj_ty_target;assert(is('WJ_ty_gui_arrest',o));go('WJ_ty_gui_arrest',o);assert.equal(o.vars.wj_ty_tier,0);assert(!Object.hasOwn(o.vars,'wj_ty_target'));
 t=who();o=operator(t);blocked('WJ_ty_gui_penalty_15',o);t.prisonerOf=justice;blocked('WJ_ty_gui_penalty_15',o);t.gold=10;
 t.flags=['wj_ty_recent_seize'];blocked('WJ_ty_gui_penalty_15',o);t.flags=[];
 assert(is('WJ_ty_gui_penalty_15',o));go('WJ_ty_gui_penalty_15',o);assert.equal(o.vars.wj_ty_topic,15);assert.equal(o.vars.wj_ty_target,t);
 t.gold=0;t.artifacts=[{transferable:false}];blocked('WJ_ty_gui_penalty_15',o);t.artifacts[0].transferable=true;assert(is('WJ_ty_gui_penalty_15',o));
 t=who();o=operator(t);t.prisonerOf=justice;t.severity=2;t.posts=['favored'];
 assert(is('WJ_ty_gui_penalty_16',o));go('WJ_ty_gui_penalty_16',o);assert.equal(o.vars.wj_ty_topic,16);assert.equal(o.vars.wj_ty_target,t);
 const cases=[['prisonerOf',{}],['is_adult',false],['severity',0],['dynasty',emperor.dynasty],['is_landless_adventurer',true],['councilEmployer',emperor],['employers',[emperor]],['titles',[{tgp_is_minister_title:true}]],['governmentFlags',[]]];
 for(const [key,bad]of cases){const old=t[key];t[key]=bad;blocked('WJ_ty_gui_penalty_16',o);t[key]=old;}
 // Empty drafts still enter; no character is fabricated from the proposer.
 o=operator(undefined);delete o.vars.wj_ty_target;assert(is('WJ_ty_gui_penalty_15',o));assert(is('WJ_ty_gui_penalty_16',o));
 // War and law parents/levels reject carried people before a stale-session reopen can clear them.
 o=operator(who());o.current=false;o.session=false;blocked('WJ_ty_gui_war',o);assert.equal(opens,0);
 delete o.vars.wj_ty_target;assert(is('WJ_ty_gui_war',o));go('WJ_ty_gui_war',o);assert.equal(opens,1);assert.equal(o.vars.wj_ty_topic,22);
 const lawSource=read('common/scripted_guis/WJ_ty_law_matters_guis.txt');const laws=Object.keys(sg).filter(id=>id.startsWith('WJ_ty_gui_law_')&&/KIND = (4|5|6)\b/.test(lawSource.slice(sg[id].start,sg[id].end)));assert.equal(laws.length,12);
 emperor.legal=true;emperor.laws=[];
 for(const id of laws){o=operator(who());blocked(id,o);delete o.vars.wj_ty_target;assert(is(id,o),id+' after removal');}
 for(const id of laws.filter(id=>!id.includes('_kind_'))){o=operator(undefined);delete o.vars.wj_ty_target;emperor.legal=false;blocked(id,o);emperor.legal=true;
  const level=id.slice('WJ_ty_gui_law_'.length);emperor.laws=[level];blocked(id,o);emperor.laws=[];}
 console.log('PASS attached role4: arrest family/single/house and custody transfer, heavy crime/house cooldown/current justice, missing justice only blocks confirmation, confiscation/exile exact qualifications, three laws/nine levels, target-preserving direct Execute guards. Native execution NOT_RUN.');
}

// Fourth authorized batch: military entities, forced-self isolation and bounded member callbacks.
{
 const tr={...defs('common/scripted_triggers/WJ_ty_military_matters_triggers.txt'),WJ_ty_no_selected_target:base.WJ_ty_no_selected_target};
 const ef=defs('common/scripted_effects/WJ_ty_military_matters_effects.txt'),shared=defs('common/scripted_effects/WJ_tingyi_effects.txt'),mem=defs('common/scripted_effects/WJ_tingyi_memorial_effects.txt');
 for(const id of ['WJ_ty_open','WJ_ty_close','WJ_ty_clear_draft','WJ_ty_remove_target','WJ_ty_finish_case','WJ_ty_return_idle'])ef[id]=shared[id];
 for(const id of ['WJ_ty_memorial_open','WJ_ty_memorial_prepare_reward','WJ_ty_memorial_prepare_merit'])ef[id]=mem[id];
 const sg={...defs('common/scripted_guis/WJ_ty_military_matters_guis.txt'),...defs('common/scripted_guis/WJ_ty_law_matters_guis.txt'),WJ_ty_gui_remove_target:defs('common/scripted_guis/WJ_tingyi_guis.txt').WJ_ty_gui_remove_target};
 const normal=defs('common/character_interactions/WJ_tingyi_interactions.txt').WJ_tingyi_interaction,publicEntry=defs('common/character_interactions/WJ_tingyi_character_entry_interactions.txt').WJ_ty_character_memorial_interaction;
 const manage=defs('common/character_interactions/WJ_district_interactions.txt').wj_dd_manage_interaction;
 const emperor={vars:{},vassals:[],laws:[],legal:true},titles={'title:h_china':{holder:emperor}};
 for(const x of ['e_minister_chancellor','e_minister_censor','e_minister_of_war','e_minister_grand_marshal','e_WJ_minister_cheng_xiang'])titles['title:'+x]={};Object.assign(emperor,titles);
 let e,nativeAdds=0;
 const natives={always:(c,s,n)=>n.value==='yes',WJ_ty_session:(c,s,n)=>c.session===(n.value==='yes'),
  WJ_ty_can_open:c=>!!c.canOpen,WJ_ty_memorial_can_open:c=>!!c.canPublic,WJ_ty_memorial_can_request_local:()=>false,
  WJ_ty_inner:c=>!!c.inner,WJ_ty_target:c=>c.is_alive&&c.top_liege===emperor&&c!==emperor,
  WJ_ty_memorial_in_realm:c=>c.top_liege===emperor,WJ_ty_memorial_recipient:c=>c.is_alive&&c.top_liege===emperor&&c!==emperor,
  WJ_ty_memorial_session:c=>c.session,WJ_dd_head_candidate_trigger:c=>c.headCandidate,WJ_dd_room_for_new_trigger:c=>!c.full,
 any_in_list:(c,s,n,p)=>(c.lists?.[one(n,'variable').value]||[]).some(item=>e.check(n.children.filter(x=>x.key!=='variable'),item,{...s,prev:c},p)),WJ_dd_head_trigger:c=>c.head,
  is_vassal_of:(c,s,n,p)=>c.liege===e.resolve(n.value,c,s,p),has_subject_contract_group:(c,s,n)=>c.contracts.includes(n.value),
  has_trait:(c,s,n)=>c.traits.includes(n.value),WJ_dd_king_official_trigger:c=>c.localOfficial,
  WJ_dd_touches_core_trigger:(c,s,n,p)=>c.touches.includes(e.resolve(one(n,'CORE').value,c,s,p)),
  any_vassal_or_below:(c,s,n,p)=>c.vassals.some(x=>e.check(n.children,x,s,p)),
  is_target_in_variable_list:(c,s,n,p)=>(c.lists[one(n,'name').value]||[]).includes(e.resolve(one(n,'target').value,c,s,p)),
  WJ_dd_add_trigger:()=>true,WJ_dd_manage_trigger:()=>true, // Native foreign authority is deliberately permissive to test stale-Han isolation.
  has_realm_law:(c,s,n)=>c.laws.includes(n.value),
 };
 for(const id of Object.keys(defs('common/scripted_triggers/WJ_ty_law_matters_triggers.txt')))if(id.startsWith('WJ_ty_law_legal_'))natives[id]=c=>c.legal;
 e=runner({effects:ef,triggers:tr,values:{},primitives:natives,onEffect(n,c,sc,p){
  if(['WJ_ty_peer_land_clear','WJ_ty_appointment_clear','WJ_ty_removal_clear','WJ_ty_appointment_clear_snapshot','WJ_ty_picker_clear','WJ_ty_route_clear','WJ_ty_law_draft_clear','WJ_ty_clear_lobby_choices','WJ_ty_refresh_seats','WJ_ty_clear_reward_hooks','WJ_dd_refresh_view_effect','WJ_ty_law_bind_subject','WJ_ty_law_capture_before'].includes(n.key))return true;
  if(n.key==='WJ_ty_invalidate'){delete c.vars.wj_ty_confirmed;return true;}
  if(n.key==='clear_variable_list'){delete c.lists[n.value];return true;}
  if(n.key==='remove_list_variable'){const k=one(n,'name').value,t=e.resolve(one(n,'target').value,c,sc,p);c.lists[k]=c.lists[k].filter(x=>x!==t);return true;}
  if(n.key==='add_to_variable_list'){const k=one(n,'name').value,t=e.resolve(one(n,'target').value,c,sc,p);(c.lists[k]||=[]).push(t);return true;}
  if(n.key==='WJ_ty_prepare_reward_500'){Object.assign(c.vars,{wj_ty_emperor:emperor,wj_ty_proposer:c,wj_ty_target:c,wj_ty_topic:2});return true;}
  if(n.key==='random_vassal_or_below'){const t=c.vassals.find(t=>e.check(one(n,'limit').children,t,sc,p));if(t){const before=sc.prev;sc.prev=c;e.execute(n.children.filter(x=>x.key!=='limit'),t,sc,p);sc.prev=before;}return true;}
  if(n.key==='WJ_ty_law_prepare'){delete c.vars.wj_ty_target;c.vars.wj_ty_topic=8;return true;}
  if(n.key==='WJ_dd_add_effect'){nativeAdds++;return true;}
 }});
 function who(){const person={...titles,vars:{},lists:{},titles:[],traits:[],contracts:['celestial_vassal'],governmentFlags:['government_is_celestial'],
  is_ai:false,is_alive:true,top_liege:emperor,liege:emperor,headCandidate:false,head:false,localOfficial:false,
  primary_title:{vars:{},touches:[]},canOpen:true,canPublic:true,inner:true,session:true};person.primary_title.holder=person;return person;}
 function op(t){const c=who();Object.assign(c.vars,{wj_ty_open:1,wj_ty_emperor:emperor,wj_ty_proposer:c,wj_ty_topic:0,wj_ty_tier:0,wj_ty_target:t,wj_ty_attached_entry:1});return c;}
 const sc=c=>({root:c}),is=(id,c,s={})=>e.check(one(sg[id],'is_valid').children,c,{...sc(c),...s}),go=(id,c,s={})=>e.execute(one(sg[id],'effect').children,c,{...sc(c),...s});
 const blocked=(id,c)=>{const before={...c.vars};assert(!is(id,c),id);go(id,c);assert.deepEqual(c.vars,before,id+' no mutation');};
 let t=who(),c=op(t);blocked('WJ_ty_gui_district',c);blocked('WJ_ty_gui_middle_command',c);
 t.headCandidate=true;assert(is('WJ_ty_gui_district',c));emperor.full=true;blocked('WJ_ty_gui_district',c);emperor.full=false;go('WJ_ty_gui_district',c);assert.equal(c.vars.wj_ty_target,t);assert.equal(c.vars.wj_ty_tier,0);
 assert(is('WJ_ty_gui_new_6_1',c));blocked('WJ_ty_gui_new_6_2',c);blocked('WJ_ty_gui_new_6_3',c);
 go('WJ_ty_gui_new_6_1',c);assert.equal(c.vars.wj_ty_dd_head_title,t.primary_title);assert(!Object.hasOwn(c.vars,'wj_ty_jie'));
 for(let i=1;i<=3;i++){assert(is('WJ_ty_gui_jie_'+i,c));go('WJ_ty_gui_jie_'+i,c);assert.equal(c.vars.wj_ty_jie,i);assert.equal(c.vars.wj_ty_target,t);}
 t.headCandidate=false;blocked('WJ_ty_gui_jie_1',c);t.head=true;t.primary_title.vars.wj_dd_core=t.primary_title;
 blocked('WJ_ty_gui_new_6_1',c);assert(is('WJ_ty_gui_new_6_2',c));assert(is('WJ_ty_gui_new_6_3',c));go('WJ_ty_gui_new_6_2',c);assert.equal(c.vars.wj_ty_target,t);
 const member=who();member.localOfficial=true;member.primary_title.touches=[t.primary_title];let call={root:c,actor:c,recipient:t,secondary_recipient:member};
 assert(e.check(one(manage,'can_send').children,c,call));e.execute(one(manage,'on_accept').children,c,call);assert.deepEqual(c.lists.wj_ty_dd_members,[member]);assert.equal(c.vars.wj_ty_target,t);
 assert(!e.check(one(manage,'can_send').children,c,call),'no duplicate member');
 go('WJ_ty_gui_dd_unselect',c,{member});assert.deepEqual(c.lists.wj_ty_dd_members,[]);assert.equal(c.vars.wj_ty_target,t);
 const newTarget=who();c.vars.wj_ty_target=newTarget;const before={...c.vars};assert(!e.check(one(manage,'can_send').children,c,call));e.execute(one(manage,'on_accept').children,c,call);assert.deepEqual(c.vars,before,'stale member callback cannot reopen/replace current case');assert.equal(nativeAdds,0);
 const foreign=who();foreign.top_liege={};call={root:foreign,actor:foreign,recipient:t,secondary_recipient:member};assert(e.check(one(manage,'can_send').children,foreign,call));e.execute(one(manage,'on_accept').children,foreign,call);assert.equal(nativeAdds,1,'foreign native flow retained');
 t=who();t.titles=[titles['title:e_minister_chancellor']];c=op(t);emperor.vassals=[];
 assert(is('WJ_ty_gui_middle_command',c));go('WJ_ty_gui_middle_command',c);assert.equal(c.vars.wj_ty_tier,0);assert.equal(c.vars.wj_ty_target,t);
 assert(is('WJ_ty_gui_new_7_1',c));blocked('WJ_ty_gui_new_7_2',c);go('WJ_ty_gui_new_7_1',c);assert.equal(c.vars.wj_ty_target,t);
 for(const title of Object.keys(titles).filter(x=>x!=='title:h_china')){t.titles=[titles[title]];assert(is('WJ_ty_gui_new_7_1',c));}t.titles=[titles['title:e_minister_chancellor']];
 for(const [key,bad]of [['is_alive',false],['top_liege',{}],['liege',{}],['governmentFlags',[]],['contracts',[]],['titles',[]]]){const old=t[key];t[key]=bad;blocked('WJ_ty_gui_new_7_1',c);t[key]=old;}
 const incumbent=who();incumbent.traits=['WJ_zhongwai'];emperor.vassals=[incumbent];blocked('WJ_ty_gui_new_7_2',c);assert.equal(c.vars.wj_ty_target,t,'another incumbent must not be captured');
 c.vars.wj_ty_target=incumbent;assert(is('WJ_ty_gui_middle_command',c));assert(is('WJ_ty_gui_new_7_2',c));blocked('WJ_ty_gui_new_7_1',c);go('WJ_ty_gui_new_7_2',c);assert.equal(c.vars.wj_ty_target,incumbent);
 assert(is('WJ_ty_gui_remove_target',c));go('WJ_ty_gui_remove_target',c);assert(!Object.hasOwn(c.vars,'wj_ty_target'));assert(!Object.hasOwn(c.vars,'wj_ty_attached_entry'));
 // Empty revoke and AI retain their old incumbent lookup; stale saved scope never reused.
 c=op(undefined);delete c.vars.wj_ty_target;delete c.vars.wj_ty_attached_entry;go('WJ_ty_gui_new_7_2',c);assert.equal(c.vars.wj_ty_target,incumbent);
 c.is_ai=true;c.vars.wj_ty_target=t;emperor.vassals=[];e.run('WJ_ty_military_prepare',c,{root:c,wj_ty_zw_current:incumbent},{TOPIC:7,ACTION:2});assert(!Object.hasOwn(c.vars,'wj_ty_target'));
 c=op(t);c.vars.wj_ty_memorial=1;blocked('WJ_ty_gui_district',c);blocked('WJ_ty_gui_new_6_1',c);blocked('WJ_ty_gui_new_6_2',c);blocked('WJ_ty_gui_new_6_3',c);blocked('WJ_ty_gui_middle_command',c);
 c.headCandidate=true;blocked('WJ_ty_gui_dd_self_create',c);c.head=true;blocked('WJ_ty_gui_dd_self_expand',c);
 // Explicit remove restores ordinary self petitions, without allowing public dissolution.
 e.run('WJ_ty_remove_target',c,sc(c));assert(is('WJ_ty_gui_new_6_1',c));go('WJ_ty_gui_new_6_1',c);assert.equal(c.vars.wj_ty_target,c);blocked('WJ_ty_gui_new_6_3',c);
 c.primary_title.vars.wj_dd_core=c.primary_title;assert(is('WJ_ty_gui_dd_self_expand',c));
 // Real right-click entry and all existing cleanup exits own the sole origin marker.
 for(const publicMode of [false,true]){c=op(t);const scopes={root:c,actor:c,recipient:t};e.execute(one(publicMode?publicEntry:normal,'on_accept').children,c,scopes);assert.equal(c.vars.wj_ty_target,t);assert.equal(c.vars.wj_ty_attached_entry,1);
  if(publicMode){e.run('WJ_ty_memorial_prepare_merit',c,sc(c));assert.equal(c.vars.wj_ty_target,t);assert.equal(c.vars.wj_ty_attached_entry,1,'reward reopen preserves origin');}
  e.run('WJ_ty_finish_case',c,sc(c));assert(!Object.hasOwn(c.vars,'wj_ty_attached_entry'));assert(!Object.hasOwn(c.vars,'wj_ty_target'));
  c.vars.wj_ty_attached_entry=1;e.run('WJ_ty_close',c,sc(c));assert(!Object.hasOwn(c.vars,'wj_ty_attached_entry'));
 }
 c=op(t);const invalidHead=who(),beforePage={...c.vars};assert(!is('WJ_ty_gui_dd_page_expand',c,{head:invalidHead}));go('WJ_ty_gui_dd_page_expand',c,{head:invalidHead});assert.deepEqual(c.vars,beforePage);
 c=op(undefined);delete c.vars.wj_ty_attached_entry;delete c.vars.wj_ty_target;c.headCandidate=true;assert(is('WJ_ty_gui_dd_self_create',c));go('WJ_ty_gui_dd_self_create',c);assert.equal(c.vars.wj_ty_target,c);assert(!Object.hasOwn(c.vars,'wj_ty_attached_entry'));
 c=op(t);e.execute(one(normal,'on_accept').children,c,{root:c,actor:c,recipient:emperor});assert(!Object.hasOwn(c.vars,'wj_ty_attached_entry'),'emperor right-click stays empty');
 const lawSource=read('common/scripted_guis/WJ_ty_law_matters_guis.txt'),laws=Object.keys(sg).filter(id=>id.startsWith('WJ_ty_gui_law_')&&/KIND = 7\b/.test(lawSource.slice(sg[id].start,sg[id].end)));assert.equal(laws.length,5);
 for(const id of laws){c=op(t);blocked(id,c);delete c.vars.wj_ty_target;assert(is(id,c));}
 console.log('PASS attached role3: district create/expand/dissolve and jie, actual commander grant/revoke without substitution, self-petition origin lifecycle, stale member callbacks/foreign flow, AI incumbent fallback and command-law guard. Native execution NOT_RUN.');
}
