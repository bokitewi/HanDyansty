"use strict";
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {runner, one, parse, byName} = require('./helpers/ck3_effect_harness');
const read = p => fs.readFileSync(p,'utf8');
const defs = p => byName(parse(read(p)));
const life = defs('common/scripted_effects/WJ_chancellor_lifecycle_effects.txt');
const actions = defs('common/on_action/WJ_chengxiang_ministry_on_actions.txt');
const seat = defs('common/council_positions/WJ_ministry_positions.txt').WJ_minister_cheng_xiang;
const loseSeat = one(seat,'on_lose_position').children;
const petition = defs('common/scripted_effects/WJ_regent_petition_effects.txt');
const gates = defs('common/scripted_triggers/WJ_regent_petition_triggers.txt');
const chancellor = defs('common/scripted_triggers/WJ_chancellor_triggers.txt');
const regency = defs('common/scripted_triggers/WJ_regency_manual_triggers.txt');
const {WJ_cx_heir_can_serve: liveHeirRule,...chancellorGates} = chancellor;
const {WJ_court_inheriting_from_trigger} = defs('common/scripted_triggers/WJ_court_context_triggers.txt');
const {hd_dc_phase_is_luanshi_trigger} = defs('common/scripted_triggers/hd_dc_kit_triggers.txt');
const phaseIs = (ctx,scopes,node) => ctx.phase===node.value;
const cycle = 'situation:dynastic_cycle';
const phase = name => ({phase:'situation_dynastic_cycle_phase_'+name});
const values = defs('common/script_values/WJ_regent_petition_values.txt');
// Native court selection is separately covered by chancellor_zhongwai/office_boundaries.
let e;
e = runner({effects:{...life,...petition}, triggers:{...gates,...chancellorGates,...regency,hd_dc_phase_is_luanshi_trigger,WJ_court_inheriting_from_trigger}, values:{...values,WJ_pr_support_bonus:c=>c.bonus||0,WJ_ep_support_people:2}, primitives:{
 situation_current_phase:phaseIs,
 always:(_,s,n)=>n.value==='yes',
 game_start_date:(c,_,n)=>c.bookmark===n.value,
 has_trait:(c,s,n)=>(c.traits||[]).includes(n.value),
 has_title_law:(c,s,n)=>c.laws.includes(n.value), has_realm_law:(c,s,n)=>c.law===n.value,
 is_noble_family_title:(t,_,n)=>Boolean(t.is_noble_family_title)===(n.value==='yes'),
 WJ_cx_heir_can_serve:(c,s,n)=>c.eligible===(n.value==='yes'),
 WJ_name_before_death:()=>true,
 has_council_position:(c,s,n)=>c.position===n.value,
 is_councillor_of:(c,s,n,p)=>c.councilLiege===e.resolve(n.value,c,s,p),
 is_vassal_or_below_of:(c,s,n,p)=>c.liege===e.resolve(n.value,c,s,p),
 hd_holds_any_ministry_title_trigger:()=>false,
 is_diarch_of_target:(c,s,n,p)=>e.resolve(n.value,c,s,p)?.diarch===c,
 WJ_zw_valid:c=>!!c.qualified,
 has_diarchy_type:(c,_,n)=>c.diarchy===n.value,
 WJ_rf_duke_requirements:c=>!!c.dukeEligible,
 WJ_rf_has_fief:c=>c.titles.some(t=>Object.hasOwn(t.vars||{},'wj_rf_rank')),
 WJ_rf_promote_requirements:c=>!!c.kingEligible,
 WJ_ab_start_requirements:c=>!!c.abdicateEligible,
},onEffect(n,c,s,p){
 const run=nodes=>e.execute(nodes,c,s,p);
 if(n.key==='clear_saved_scope'){delete s[n.value];return true;}
 if(['remove_localized_text','set_de_jure_liege_title','set_title_name','set_definitive_form','WJ_zw_grant_chancellor'].includes(n.key))return true;
 if(n.key==='add_character_flag'){
  assert(c.is_alive,'the engine refuses flags on dead characters');
  c.flags.push(n.children?one(n,'flag').value:n.value);return true;
 }
 if(n.key==='add_trait'){if(!c.traits.includes(n.value))c.traits.push(n.value);return true;}
 if(n.key==='remove_trait'){c.traits=c.traits.filter(x=>x!==n.value);return true;}
 if(n.key==='remove_character_modifier'){c.modifiers=c.modifiers.filter(x=>x!==n.value);return true;}
 if(n.key==='WJ_name_before_death'){c.memorial=true;return true;}
 if(n.key==='got_minister_position_effect'){
  c.position=one(n,'MINISTER_POSITION').value;
  c.councilLiege=s.councillor_liege;
  c.councilLiege.diarch=c;
  c.militaryPower=true;
  return true;
 }
 if(n.key==='hd_court_refresh_puppet_effect'){c.top_liege.puppeteer=c;return true;}
 if(n.key==='WJ_yangwang_exit_effect')return true;
 if(n.key==='hd_court_release_effect'){delete c['title:h_china'].vars.hd_court_regent;return true;}
 if(n.key==='WJ_zw_clear'){c.militaryPower=false;c.militaryCleanup=(c.militaryCleanup||0)+1;return true;}
 if(['WJ_reconcile_contract_privileges_effect','WJ_protect_hereditary_appointments'].includes(n.key)){return true;}
 if(n.key==='create_title_and_vassal_change'){s[one(n,'save_scope_as').value]={changes:[]};return true;}
 if(n.key==='change_liege'){e.resolve(one(n,'change').value,c,s,p).changes.push([c,e.resolve(one(n,'liege').value,c,s,p)]);return true;}
 if(n.key==='resolve_title_and_vassal_change'){for(const[v,l]of e.resolve(n.value,c,s,p).changes)v.liege=l;return true;}
 if(n.key==='every_vassal'){for(const v of c.vassals||[])e.execute(n.children,v,{...s,prev:c},p);return true;}
 if(n.key==='while'){let count=e.number(one(n,'count'),c,s,p);while(count-->0&&e.check(one(n,'limit').children,c,s,p))run(n.children.filter(x=>!['count','limit'].includes(x.key)));return true;}
 if(n.key==='always_fire_councillor'){
  const target=e.resolve(n.value,c,s,p);
  assert(target.is_alive,'the native death flow owns removal of the seat');
  c.firings=(c.firings||0)+1;
  assert.equal(c.firings,1,'no recursive second firing');
  // Notify while the seat is still reported as occupied.
  e.execute(loseSeat,target,{...s,councillor_liege:c});
  delete target.position;
  return true;
 }
 if(n.key==='destroy_title'){
  const t=e.resolve(n.value,c,s,p);
  c.destroyed=(c.destroyed||0)+1;
  assert.equal(c.destroyed,1,'no recursive second title destruction');
  e.execute(one(actions.WJ_cx_title_destroyed,'effect').children,c,{...s,landed_title:t});
  delete t.holder;
  c.titles=c.titles.filter(x=>x!==t);
  return true;
 }
 if(n.key==='end_diarchy'){delete c.diarch;return true;}
 if(n.key==='add_realm_law_skip_effects'){c.law=n.value;return true;}
 if(n.key==='WJ_sync_grand_secretariat_effect'){c.sync=(c.sync||0)+1;return true;}
 if(n.key==='send_interface_toast'){(c.toasts||=[]).push(one(n,'title').value);return true;}
 if(n.key==='trigger_event'){(c.events||=[]).push({id:n.children?one(n,'id').value:n.value,scopes:{...s}});return true;}
 if(n.key==='switch'){const branch=n.children.find(x=>x.key===e.resolve(one(n,'trigger').value,c,s,p));if(branch)run(branch.children);return true;}
 if(n.key==='change_diarchy_swing'){c.diarchy_swing+=Number(n.value);return true;}
 if(n.key==='set_diarchy_swing'){c.diarchy_swing=Number(n.value);return true;}
 if(n.key==='random_list'){
  const branches=n.children;
  const weights=branches.map(x=>Number(x.key)+e.number(one(one(x,'modifier'),'add'),c,s,p));
  assert.equal(weights.reduce((a,b)=>a+b),100); assert.equal(weights[0],c.vars.wj_pr_chance);
  run(branches[c.success?0:1].children.filter(x=>x.key!=='modifier')); return true;
 }
 if(['WJ_rf_begin','WJ_rf_promote','WJ_ab_begin'].includes(n.key)){
  const kind={WJ_rf_begin:'duke',WJ_rf_promote:'king',WJ_ab_begin:'abdicate'}[n.key];
  assert(e.check(gates.WJ_pr_authorized.children,c,s,{KIND:kind}));
  c.awards=(c.awards||0)+1;return true;
 }
 if(n.key==='add_title_law'){c.laws=[n.value];c.awards=(c.awards||0)+1;return true;}
}});
function setup(){
 const emperor={traits:[],vars:{},is_alive:true,is_adult:true,is_incapable:false,is_ai:false,highest_held_title_tier:6,law:'WJ_grand_chengxiang_law',diarchy_swing:80,diarchy:'grand_secretariat',has_active_diarchy:true,governmentFlags:['government_is_celestial']};
 emperor.top_liege=emperor;
 const han={holder:emperor,vars:{}},title={vars:{},laws:['WJ_chancellor_life_law']};
 const c={vars:{wj_cx_court:han},flags:[],titles:[title],is_alive:true,is_adult:true,is_imprisoned:false,is_incapable:false,prestige_level:4,governmentFlags:["government_is_celestial"],highest_held_title_tier:5,top_liege:emperor,liege:emperor,position:'WJ_minister_cheng_xiang',councilLiege:emperor,modifiers:[],vassals:[],militaryPower:true};
 title.holder=c; emperor.diarch=c; emperor.titles=[han];
 c[cycle]=phase('chaos');
 Object.assign(c.vars,{hd_party_my_court:emperor,hd_party_my_group:'flag:wuxun',movement_power:300});
 Object.assign(emperor.vars,{hd_party_wuxun_leader:c,hd_party_wuxun_power:2000});
 for(const x of [emperor,c,han,title])Object.assign(x,{'title:h_china':han,'title:e_WJ_minister_cheng_xiang':title,'title:e_minister_chancellor':{}});
 return {c,emperor,han,title,s:{root:c,current_date:1}};
}
// The decision spells out the same requirements used when a petition settles.
{
 const decision=defs('common/decisions/WJ_chengxiang_decision.txt').WJ_cx_hereditary_decision;
 const shown=one(decision,'is_shown'),valid=one(decision,'is_valid');
 for(const key of ['has_council_position','is_councillor_of','is_diarch_of_target']){
  assert(one(shown,key),key+' controls visibility');
  assert(!valid.children.some(n=>n.key===key),key+' is omitted from the checklist');
 }
 assert(one(valid,'has_title'));
 assert(!valid.children.some(n=>n.key==='OR'),'a fief is no longer required to make the chancellery hereditary');
 const heirRow=valid.children.find(n=>n.key==='custom_description'&&one(n,'text').value==='WJ_cx_legal_heir_tt');
 assert.equal(one(heirRow,'WJ_cx_has_eligible_heir').value,'yes');
 const player=one(valid,'trigger_if');
 assert.equal(one(player,'prestige_level').value,'4');
 assert.equal(one(player,'OR').children.length,3);
 for(const gate of [valid,player,one(valid,'trigger_else')]){
  assert(!gate.children.some(n=>['WJ_cx_hereditary_requirements','WJ_pr_can_petition','custom_tooltip'].includes(n.key)));
 }
 assert.deepEqual(one(valid,'AND').children.map(n=>one(n,'text').value),['WJ_cx_party_leader_tt','WJ_cx_personal_party_power_tt','WJ_cx_party_power_tt']);
 const eraRow=valid.children.find(n=>n.key==='custom_description'&&one(n,'text').value==='WJ_cx_chaotic_era_tt');
 assert.equal(one(eraRow,'hd_dc_phase_is_luanshi_trigger').value,'yes');
 const eraNames=one(one(hd_dc_phase_is_luanshi_trigger,cycle),'OR').children.map(n=>n.value);
 for(const locale of ['localization/simp_chinese/council/WJ_chancellor_l_simp_chinese.yml','localization/english/zz_hd_english_recovery_approved15_l_english.yml']){
  const loc=read(locale).split(/\r?\n/);
  assert.match(loc.find(line=>line.includes('WJ_cx_personal_party_power_tt:'))||'',/\b300\b/);
  assert.match(loc.find(line=>line.includes('WJ_cx_party_power_tt:'))||'',/\b2000\b/);
  const eraDesc=loc.find(line=>line.includes('game_concept_wj_cx_chaotic_era_desc:'));
  const links=[...eraDesc.matchAll(/\[GetSituationType\('dynastic_cycle'\)\.GetPhaseType\('(situation_dynastic_cycle_phase_\w+)'\)\.GetName\]/g)];
  assert.deepEqual(links.map(link=>link[1]).sort(),[...eraNames].sort(),locale);
 }
 const callbackGate=one(parse('callback = { WJ_cx_hereditary_requirements = yes trigger_if = { limit = { top_liege = { is_ai = no } } WJ_pr_can_petition = { KIND = hereditary } } trigger_else = { exists = top_liege.puppeteer top_liege.puppeteer = this } }'),'callback');
 const rules=runner({effects:{},triggers:{...gates,...chancellorGates,...regency,WJ_cx_heir_can_serve:liveHeirRule,hd_dc_phase_is_luanshi_trigger},values:{...values,WJ_ep_support_people:c=>c.supporters},primitives:{
  situation_current_phase:phaseIs,
 game_start_date:(c,_,n)=>c.bookmark===n.value,
  custom_description:(c,s,n,p)=>rules.check(n.children.filter(x=>x.key!=='text'),c,s,p),
  has_title_law:(c,s,n)=>c.laws.includes(n.value),
  has_realm_law:(c,_,n)=>c.law===n.value,
  has_council_position:(c,s,n)=>c.position===n.value,
  is_councillor_of:(c,s,n,p)=>c.councilLiege===rules.resolve(n.value,c,s,p),
  is_diarch_of_target:(c,s,n,p)=>rules.resolve(n.value,c,s,p)?.diarch===c,
  has_diarchy_type:(c,s,n)=>c.diarchy===n.value,
  is_noble_family_title:(c,_,n)=>Boolean(c.is_noble_family_title)===(n.value==='yes'),
  WJ_rf_has_fief:c=>c.titles.some(t=>Object.hasOwn(t.vars,'wj_rf_rank')),
  WJ_yinshi_not_hermit_trigger:c=>!c.hermit,
  tgp_can_be_a_minister_trigger:c=>!c.barredFromCabinet,
  is_diarch_valid_trigger:c=>!c.barredFromRegency,
  WJ_zw_valid:c=>c.qualified,
 }});
 const familyLaw='noble_family_succession_law';
 const scenarios=[
  ['qualified player at exactly 300 and 2000',true,()=>{}],
  ['personal power 299 with a qualifying party',false,({c})=>c.vars.movement_power=299],
  ['personal power missing',false,({c})=>delete c.vars.movement_power],
  ['personal power 301 and party power 2001',true,({c,emperor})=>{c.vars.movement_power=301;emperor.vars.hd_party_wuxun_power=2001;}],
  ['party member but not leader',false,({emperor})=>delete emperor.vars.hd_party_wuxun_leader],
  ['missing party affiliation',false,({c})=>delete c.vars.hd_party_my_group],
  ['personal power sufficient but party power 1999',false,({emperor})=>emperor.vars.hd_party_wuxun_power=1999],
  ['party power missing',false,({emperor})=>delete emperor.vars.hd_party_wuxun_power],
  ['another party over 2000',false,({emperor})=>Object.assign(emperor.vars,{hd_party_wuxun_power:1999,hd_party_shizu_power:4000})],
  ['leader of a different party',false,({c,emperor})=>{delete emperor.vars.hd_party_wuxun_leader;emperor.vars.hd_party_shizu_leader=c;}],
  ['foreign court membership',false,({c})=>c.vars.hd_party_my_court={}],
  ...['huanguan','waiqi','shizu','hanmen'].map(group=>[group+' leader',true,({c,emperor})=>{
   c.vars.hd_party_my_group='flag:'+group;
   emperor.vars['hd_party_'+group+'_leader']=c;
   emperor.vars['hd_party_'+group+'_power']=2000;
  }]),
  ...['instability','hd_collapse','hd_standoff','instability_conquest'].map(era=>[era,true,({c})=>c[cycle]=phase(era)]),
  ...['hd_recovery','stability_expansion','stability_advancement'].map(era=>[era,false,({c})=>c[cycle]=phase(era)]),
  ['dynastic cycle absent',false,({c})=>delete c[cycle]],
  ['office title',false,({c})=>c.titles.shift()],
  ['office seat',false,({c})=>delete c.position],
  ['emperor\'s council',false,({c})=>c.councilLiege={}],
  ['acting regent',false,({emperor})=>delete emperor.diarch],
  ['office law already hereditary',false,({title})=>title.laws=[familyLaw]],
  ['no fief with a player heir',true,({c,fief})=>{c.titles.pop();c.player_heir=fief.current_heir;}],
  ['no fief with a family-title heir',true,({c,fief})=>{c.titles.pop();c.titles.push({is_noble_family_title:true,current_heir:fief.current_heir,vars:{}});}],
  ['no fief and no heir',false,({c})=>c.titles.pop()],
  ['king with a fief',true,({fief})=>fief.vars.wj_rf_rank=2],
  ['unsupported fief rank',false,({fief})=>fief.vars.wj_rf_rank=3],
  ['no heir',false,({fief})=>delete fief.current_heir],
  ['underage heir',false,({fief})=>fief.current_heir.is_adult=false],
  ['hermit heir',true,({fief})=>fief.current_heir.hermit=true],
  ['heir barred from regular cabinet or regency',true,({fief})=>Object.assign(fief.current_heir,{barredFromCabinet:true,barredFromRegency:true})],
  ['no family law at the qualifying fief',false,({c,fief})=>{
   fief.laws=[];
   c.titles.push({vars:{wj_rf_rank:1},laws:[familyLaw]});
  }],
  ['applicant alive',false,({c})=>c.is_alive=false],
  ['applicant government',false,({c})=>c.governmentFlags=[]],
  ['applicant adult',false,({c})=>c.is_adult=false],
  ['applicant is imprisoned',false,({c})=>c.is_imprisoned=true],
  ['applicant is incapable',false,({c})=>c.is_incapable=true],
  ['emperor alive',false,({emperor})=>emperor.is_alive=false],
  ['emperor title',false,({emperor})=>emperor.titles=[]],
  ['recording secretariat',false,({emperor})=>emperor.diarchy='regency'],
  ['level 4 with swing 79',false,({emperor})=>emperor.diarchy_swing=79],
  ['acting under another office’s law',false,({emperor})=>emperor.law='grand_chancellor_law'],
  ['prestige level 3',false,({c})=>c.prestige_level=3],
  ['military office',false,({c})=>c.qualified=false],
  ['one supporter',false,({c})=>c.supporters=1],
  ['young emperor',true,({c,emperor})=>{c.supporters=0;emperor.is_adult=false;}],
  ['incapable emperor',true,({c,emperor})=>{c.supporters=0;emperor.is_incapable=true;}],
  ['applicant has pending petition',false,({c,emperor})=>c.vars.wj_pr_emperor=emperor],
  ['emperor has pending petition',false,({c,emperor})=>emperor.vars.wj_pr_petitioner=c],
  ['general cooldown',false,({c,emperor})=>c.vars.wj_pr_recent_emperor=emperor],
  ['hereditary cooldown',false,({c,emperor})=>c.vars.wj_pr_hereditary_cooldown=emperor],
  ['cooldown with a different emperor',true,({c})=>{
   c.vars.wj_pr_recent_emperor={};
   c.vars.wj_pr_hereditary_cooldown={};
  }],
  ['AI emperor controlled',true,({c,emperor})=>{
   emperor.is_ai=true;emperor.puppeteer=c;c.prestige_level=1;c.qualified=false;
  }],
  ['AI emperor uncontrolled',false,({emperor})=>emperor.is_ai=true],
  ['AI emperor controlled by someone else',false,({emperor})=>{emperor.is_ai=true;emperor.puppeteer={};}],
 ];
 for(const [label,expected,mutate] of scenarios){
  const f=setup();
  f.emperor.diarchy='grand_secretariat';
  Object.assign(f.c,{qualified:true,supporters:2});
  const heir={is_alive:true,is_adult:true,is_incapable:false,is_imprisoned:false,top_liege:f.emperor,
   governmentFlags:['government_is_celestial'],'title:h_china':f.han};
  f.fief={vars:{wj_rf_rank:1},laws:[familyLaw],current_heir:heir};
  f.c.titles.push(f.fief);
  mutate(f);
  assert.equal(rules.check(callbackGate.children,f.c,f.s),expected,label+' in the petition and grant rules');
  assert.equal(rules.check(shown.children,f.c,f.s)&&rules.check(valid.children,f.c,f.s),expected,label+' in the decision');
 }
 const f=setup();
 f.c.titles.push({vars:{wj_rf_rank:1}},{vars:{wj_rf_rank:2}});
 const seat=one(defs('common/council_positions/WJ_ministry_positions.txt').WJ_minister_cheng_xiang,'valid_character');
 Object.assign(f.c,{liege_or_court_owner:f.emperor,hermit:true,barredFromCabinet:true});
 f.title.laws=[familyLaw];
 f.title.vars.wj_cx_successor=f.c;
 delete f.c.position;
 assert(rules.check(seat.children,f.c,f.s),'only the named heir can enter the seat during the handoff');
 delete f.title.vars.wj_cx_successor;
 assert(!rules.check(seat.children,f.c,f.s),'ordinary candidates still need the original appointment qualifications');
 f.c.position='WJ_minister_cheng_xiang';
 assert(rules.check(seat.children,f.c,f.s),'the inherited incumbent stays eligible after the handoff ticket is consumed');
 const handoff=life.WJ_cx_install_inherited_office;
 const exitRetirement=handoff.children.find(node=>node.key==='if'&&node.children.some(n=>n.key==='WJ_yangwang_exit_effect'));
 assert(one(one(exitRetirement,'limit'),'has_council_position'),'retirement ends only after the heir takes the seat');
 console.log('PASS: '+scenarios.length+' hereditary cases before and after a fief, seat handoff and normal appointment boundaries.');
}

{
 const appointmentRules=defs('common/scripted_triggers/WJ_tingyi_appointment_triggers.txt');
 const appointment=appointmentRules.WJ_ty_appointment_chancellor;
 const rankGate=defs('common/scripted_triggers/WJ_ty_peerage_triggers.txt').WJ_ty_peer_advance_actor;
 const promotionRules=runner({
  effects:{},triggers:{...chancellor,...regency,WJ_ty_chancellor_vacant:appointmentRules.WJ_ty_chancellor_vacant},values:{},
  primitives:{
   has_tgp_dlc_trigger:()=>true,
   hd_cycle_phase_is_struggle_trigger:c=>c.phase==='chaos',
   hd_cycle_phase_is_standoff_trigger:c=>c.phase==='standoff',
   has_realm_law:(c,_,n)=>c.law===n.value,
   has_diarchy_type:(c,_,n)=>c.diarchy===n.value,
   is_diarch_of_target:(c,s,n)=>promotionRules.resolve(n.value,c,s)?.diarch===c,
   has_council_position:(c,_,n)=>c.position===n.value,
   is_councillor_of:(c,s,n)=>c.councilLiege===promotionRules.resolve(n.value,c,s),
   has_title_law:(t,_,n)=>t.laws.includes(n.value),
  },
 });
 const {c,emperor,title,s}=setup();
 const check=()=>promotionRules.check(appointment.children,c,s);
 c.phase='chaos';c.merit_level=0;title.is_title_created=false;
 c.weakHook=emperor;
 for(const ai of [true,false]){
  emperor.is_ai=ai;
  delete emperor.puppeteer;
  assert(!check(),'a hook cannot substitute for actual control');
  emperor.puppeteer=c;
  assert(check(),'a puppeteer with neither merit nor a marquisate qualifies');
 }
 for(const phase of ['recovery','collapse']){c.phase=phase;assert(!check(),phase);}
 c.phase='standoff';assert(check());
 title.is_title_created=true;assert(!check());title.is_title_created=false;
 emperor['council_task:WJ_minister_cheng_xiang']={councillor:{}};
 assert(!check());delete emperor['council_task:WJ_minister_cheng_xiang'];
 for(const key of ['is_imprisoned','is_incapable']){c[key]=true;assert(!check(),key);c[key]=false;}
 c.is_adult=false;assert(!check());c.is_adult=true;
 c.governmentFlags=[];assert(!check());c.governmentFlags=['government_is_celestial'];
 c.top_liege={};assert(!check());c.top_liege=emperor;
 emperor.diarchy_swing=59;
 assert(!promotionRules.check(rankGate.children,c,s));
 emperor.diarchy_swing=60;
 for(const isAi of [true,false]){
  c.is_ai=isAi;
  assert(promotionRules.check(rankGate.children,c,s),'appointed regents qualify even without hereditary chancellery');
 }
 emperor.law='grand_marshal_law';
 assert(!promotionRules.check(rankGate.children,c,s),'a regent substituting for the appointed office cannot promote a fief');

 const appoint=defs('common/scripted_effects/WJ_tingyi_appointment_effects.txt').WJ_ty_appointment_commit_ordinary;
 const appointIf=appoint.children.find(n=>n.key==='if'&&one(n,'limit').children.some(k=>k.key==='WJ_ty_execute_valid'));
 const commit=appointIf.children.find(n=>n.key==='else_if'&&one(n,'limit').children.some(k=>k.key==='var:wj_ty_office'&&k.value==='1'));
 const caseRunner=runner({
  effects:{},triggers:{},values:{},
  primitives:{WJ_ty_appointment_destination_valid:(_,scope)=>scope.wj_ty_target.assigned},
  onEffect(n,character,scope){
   if(n.key==='got_minister_position_effect'){character.assigned=scope.canAppoint;return true;}
  },
 });
 for(const [ai,canAppoint] of [[false,false],[false,true],[true,true]]){
  const crown={is_ai:ai};
  const nominee={strongHook:crown};
  const operator={vars:{}};
  const scope={root:operator,wj_ty_emperor:crown,wj_ty_target:nominee,canAppoint};
  caseRunner.execute(commit.children.filter(n=>n.key!=='limit'),operator,scope);
  assert.equal(nominee.strongHook,crown);
 }
 console.log('PASS: TY38 requires the actual puppeteer in the two permitted phases and leaves hooks intact.');
}

// The five-hop scope search executes normally but never leaks a "5 times" effect.
{
 const find=(node,key)=>[...(node.key===key?[node]:[]),...(node.children||[]).flatMap(n=>find(n,key))];
 const transfer=find(life.WJ_cx_close_office,'every_vassal')[0];
 const hidden=transfer.children.find(n=>n.key==='hidden_effect');assert(hidden);
 const search=one(hidden,'while');assert.equal(one(search,'count').value,'5');
 assert(!transfer.children.some(n=>n.key==='while'),'no visible loop wrapper');
 assert(transfer.children.some(n=>n.key==='change_liege'),'real transfer stays in the effect description');
 assert.equal(find(life.WJ_cx_close_office,'destroy_title').length,1,'the actual office exit remains visible and unique');
}
// Ordinary death destroys only the office, returns vassals to nearest valid actual de-jure liege.
{
 const f=setup(),king={highest_held_title_tier:4,top_liege:f.emperor}, county={highest_held_title_tier:2,primary_title:{de_jure_liege:{de_jure_liege:{holder:king}}}},foreign={highest_held_title_tier:3,primary_title:{de_jure_liege:{holder:{highest_held_title_tier:4,top_liege:{}}}}};
 f.c.vassals=[county,foreign];e.run('WJ_cx_before_death',f.c,f.s);
 assert.equal(f.c.destroyed,1);assert.equal(f.c.memorial,true);assert.equal(county.liege,king);assert.equal(foreign.liege,f.emperor);
 assert.equal(f.emperor.law,'grand_chancellor_law');assert.equal(f.emperor.sync,undefined);assert.equal(f.c.militaryPower,false);assert.deepEqual(f.emperor.traits,[]);
 assert.equal(f.emperor.firings,undefined,'pre-death cleanup does not fire the dying councillor');
 assert.equal(f.han.vars.wj_cx_cleaning,undefined,'crown lock is released');
 f.c.is_alive=false;
 e.execute(loseSeat,f.c,{...f.s,councillor_liege:f.emperor});
 assert.equal(f.c.destroyed,1,'duplicate removal is inert');
 assert.equal(f.c.militaryCleanup,1,'late loss callbacks do not clean the same authority twice');
}
{
 const f=setup();f.title.holder={};f.c.titles=[];delete f.c.position;
 e.run('WJ_cx_abolish',f.c,f.s);
 assert.equal(f.emperor.law,'WJ_grand_chengxiang_law','late old-holder cleanup cannot change a new office holder law');
 assert.deepEqual(f.emperor.traits,[]);
}
for(const eligible of [true,false]){
 const f=setup();f.title.laws=['noble_family_succession_law'];f.title.current_heir={eligible};
 e.run('WJ_cx_before_death',f.c,f.s);
 assert.equal(f.c.destroyed,eligible?undefined:1);
 assert.deepEqual(f.emperor.traits,[]);
 assert.equal(f.title.vars.wj_cx_successor,eligible?f.title.current_heir:undefined);
 if(eligible){
  f.c.is_alive=false;
  e.execute(loseSeat,f.c,{...f.s,councillor_liege:f.emperor});
  assert.equal(f.title.holder,f.c,'seat loss leaves the chancellery to a lawful heir');
  assert.equal(f.title.vars.wj_cx_successor,f.title.current_heir);
  assert.equal(f.c.militaryCleanup,undefined,'the hereditary handoff owns the next change');
 }
}
// Native loss can fire before the engine clears the old seat.
for(const path of ['dead-seat-loss','live-seat-loss','live-dismissal','death-title-loss']){
 const f=setup();
 f.c.is_alive=path.startsWith('live');
 f.emperor.vars.hd_dong_fixed_regent=f.c;
 f.han.vars.hd_court_regent=f.c;
 f.c.flags.push('officer_cheng_xiang');
 if(path.endsWith('seat-loss')){
  e.execute(loseSeat,f.c,{...f.s,councillor_liege:f.emperor});
  delete f.c.position;
 }else if(path==='death-title-loss'){
  delete f.c.vars.wj_cx_court;
  delete f.title.holder;
  f.c.titles=[];
  e.execute(one(actions.WJ_cx_title_lost,'effect').children,f.c,{...f.s,title:f.title});
 }else{
  e.run('WJ_cx_abolish',f.c,f.s);
 }
 assert.equal(f.emperor.firings,path==='live-dismissal'?1:undefined,path);
 assert.equal(f.c.destroyed,path==='death-title-loss'?undefined:1,path);
 assert.equal(f.c.militaryCleanup,1,path);
 assert.equal(f.emperor.diarch,undefined,path);
 assert.equal(f.emperor.law,'grand_chancellor_law',path);
 assert.equal(f.emperor.vars.hd_dong_fixed_regent,undefined,path);
 assert.equal(f.han.vars.hd_court_regent,undefined,path);
 assert.equal(f.han.vars.wj_cx_cleaning,undefined,path);
 if(f.c.is_alive)assert(!f.c.flags.includes('officer_cheng_xiang'),path);
 e.execute(one(actions.WJ_cx_title_destroyed,'effect').children,f.c,{...f.s,landed_title:f.title});
 assert.equal(f.c.militaryCleanup,1,path+' duplicate title callback');
}
{
 const f=setup();
 f.c.bookmark='190.1.1';
 f.c.titles.push({vars:{wj_rf_rank:1}});
 const county={highest_held_title_tier:2,primary_title:{},liege:f.c};
 f.c.vassals=[county];
 e.run('WJ_cx_before_death',f.c,f.s);
 assert.equal(county.liege,f.c,'the next-day fief check owns its vassal transfer');
 assert.equal(f.c.destroyed,1);
}
{
 const f=setup();
 const next={...f.c,vars:{},flags:[],titles:[f.title],eligible:true,militaryPower:false};
 delete next.position;
 f.title.laws=['noble_family_succession_law'];
 f.title.current_heir=next;
 f.han.vars.hd_court_regent=f.c;
 f.emperor.vars.hd_dong_fixed_regent=f.c;
 f.emperor.diarchy_swing=20;
 e.run('WJ_cx_before_death',f.c,f.s);
 f.c.is_alive=false;
 e.execute(loseSeat,f.c,{...f.s,councillor_liege:f.emperor});
 f.title.holder=next;
 f.c.titles=[];
 const handoff={root:next,title:f.title,previous_holder:f.c,current_date:1};
 const gain=actions.WJ_cheng_xiang_title_gain;
 assert(e.check(one(gain,'trigger').children,next,handoff));
 e.execute(one(gain,'effect').children,next,handoff);
 const loss={root:f.c,title:f.title,new_holder:next};
 assert(!e.check(one(actions.WJ_cx_title_lost,'trigger').children,f.c,loss));
 assert.equal(f.title.holder,next);
 assert.equal(f.title.vars.wj_cx_successor,undefined);
 assert.equal(f.emperor.diarch,next);
 assert.equal(f.emperor.diarchy_swing,60);
 assert.equal(f.emperor.law,'WJ_grand_chengxiang_law');
 assert.equal(f.emperor.vars.hd_dong_fixed_regent,next);
 assert.equal(f.han.vars.hd_court_regent,next);
 assert.equal(f.emperor.puppeteer,next);
 assert.equal(next.militaryPower,true);
}
console.log('PASS: dead seat loss, live dismissal, re-entrant title loss, regency and military cleanup, and fief boundary.');
// The actual leave button enters on_leave_council with the emperor as root.
// No councillor_liege or old seat is needed, and a family heir must not inherit.
{
 const actions=defs('common/on_action/WJ_chengxiang_ministry_on_actions.txt');
 assert(one(one(actions.on_leave_council,'on_actions'),'WJ_cx_resigned'));
 for(const law of ['WJ_chancellor_life_law','noble_family_succession_law']){
  const f=setup(); f.title.laws=[law]; f.title.current_heir={eligible:true};
  delete f.c.position;
  const privateTitle={holder:f.c};f.c.titles.push(privateTitle);
  const vassal={primary_title:{},highest_held_title_tier:2};f.c.vassals=[vassal];
  const s={root:f.emperor,councillor:f.c};
  assert(e.check(one(actions.WJ_cx_resigned,'trigger').children,f.emperor,s));
  e.execute(one(actions.WJ_cx_resigned,'effect').children,f.emperor,s);
  assert.equal(f.title.holder,undefined);assert.equal(f.title.vars.wj_cx_successor,undefined);
  assert.equal(f.emperor.law,'grand_chancellor_law');assert.equal(f.c.militaryPower,false);
  assert.equal(vassal.liege,f.emperor);assert.deepEqual(f.c.titles,[privateTitle]);
  assert(!e.check(one(actions.WJ_cx_resigned,'trigger').children,f.emperor,s),'duplicate resignation is inert');
 }
}
// Load the historical setup after the lobby, once the real appointment can be installed.
{
 const startup=defs('common/scripted_effects/zz_hd_190_startup_effects.txt');
 const ministry=defs('common/scripted_effects/WJ_ministry_override_effects.txt');
 const f=setup();
 f.c.liege=f.emperor;
 f.emperor.diarchy_swing=5;
 delete f.emperor.diarch;
 for(const scope of [f.c,f.emperor])scope['character:dong_zhuo_2']=f.c;
 for(const id of ['e_minister_chancellor','e_minister_grand_marshal','e_minister_censor','e_minister_of_war']){
  f.emperor['title:'+id]={};
 }
 const history=runner({effects:{...startup,...ministry},primitives:{
  has_diarchy_type:(c,_,n)=>c.diarchy===n.value,
  has_dlc_feature:()=>true,
  is_diarch_valid_trigger:()=>true,
  has_realm_law:(c,_,n)=>c.law===n.value,
 },onEffect(n,c,s,p){
  if(n.key==='switch'){
   const branch=n.children.find(child=>child.key===c.law);
   history.execute(branch.children,c,s,p);return true;
  }
  if(n.key==='add_realm_law_skip_effects'){c.law=n.value;return true;}
  if(n.key==='set_diarch'){c.diarch=history.resolve(n.value,c,s,p);return true;}
  if(n.key==='set_diarchy_swing'){c.diarchy_swing=Number(n.value);return true;}
  if(n.key==='WJ_zw_grant_chancellor')return true;
  if(n.key==='hd_court_refresh_puppet_effect'){assert.equal(f.emperor.diarchy_swing,100);return true;}
  if(n.key==='trigger_event')return true;
 }});
 assert(one(startup.hd190_after_lobby_effect,'hd190_regency_effect'));
 f.c.is_ai=true;
 f.c.liege={};
 history.run('hd190_regency_effect',f.c,f.s);
 assert.equal(f.emperor.diarchy_swing,5,'a former vassal cannot re-install the historical regency');
 f.c.liege=f.emperor;
 history.run('hd190_regency_effect',f.c,f.s);
 assert.equal(f.emperor.diarchy_swing,100);
 assert.equal(f.emperor.diarch,f.c);
 assert.equal(f.emperor.vars.hd_dong_fixed_regent,f.c);
 console.log('PASS: 190 post-lobby initialization attaches the existing historical regent and restores maximum swing.');
}
// The retired petition entry cannot grant fiefs or bypass the succession workflow.
for(const kind of ['duke','king','abdicate']){
 const f=setup();
 Object.assign(f.c,{qualified:true,dukeEligible:true,hereditaryEligible:true,kingEligible:true,abdicateEligible:true});
 e.run('WJ_pr_begin',f.c,f.s,{KIND:kind});
 assert.equal(f.c.awards,undefined);
 assert.equal(f.emperor.vars.wj_pr_petitioner,undefined);
 assert.equal(f.c.vars.wj_pr_authorized_emperor,undefined);
 assert.equal(f.emperor.diarchy_swing,80,'a retired entry does not roll or change swing');
 assert.equal(f.emperor.events,undefined,'no emperor-facing window');
 assert.equal(f.c.events,undefined,'no resistance callback');
 e.run('WJ_pr_resolve',f.c,f.s);
 assert.equal(f.c.awards,undefined,'a pre-existing reply cannot award from the retired entry');
}
// The player emperor receives one mandatory approval. Both click and timeout use this option.
{
 const letter=defs('events/WJ_regent_petition_events.txt')['WJ_regent_petition.2'];
 const option=one(letter,'option');
 assert.equal(letter.children.filter(n=>n.key==='option').length,1);
 assert.equal(one(letter,'type').value,'letter_event');
 assert.equal(one(letter,'sender').value,'scope:wj_pr_actor');
 assert.equal(one(option,'name').value,'WJ_pr_agree');
 assert.equal(one(option,'timeout_option').value,'yes');
 const approve=option.children.filter(n=>!['name','timeout_option'].includes(n.key));
 for(const change of ['none','lost_qualification','superseded','regent_changed','personal_power_lost','party_weakened','peace_restored','regency_level_dropped','regency_law_changed']){
  const f=setup();
  f.c.qualified=true;
  const fief={vars:{wj_rf_rank:1},laws:['noble_family_succession_law'],current_heir:{eligible:true}};
  f.c.titles.push(fief);
  e.run('WJ_pr_begin',f.c,f.s,{KIND:'hereditary'});
  assert.equal(f.title.awards,undefined,'the law changes after approval');
  assert.equal(f.emperor.vars.wj_pr_petitioner,f.c);
  assert.equal(f.emperor.events.length,1);
  const [event]=f.emperor.events;
  assert.equal(event.id,'WJ_regent_petition.2');
  const s={...event.scopes,root:f.emperor};
  assert(e.check(one(letter,'trigger').children,f.emperor,s));
  if(change==='lost_qualification')delete fief.current_heir;
  if(change==='personal_power_lost')f.c.vars.movement_power=299;
  if(change==='party_weakened')f.emperor.vars.hd_party_wuxun_power=1999;
  if(change==='peace_restored')f.c[cycle]=phase('hd_recovery');
  if(change==='regency_level_dropped')f.emperor.diarchy_swing=79;
  if(change==='regency_law_changed')f.emperor.law='grand_chancellor_law';
  if(change==='superseded')f.c.vars.wj_pr_ticket++;
  if(change==='regent_changed')delete f.emperor.diarch;
  if(change==='superseded')e.execute(one(letter,'on_trigger_fail').children,f.emperor,s);
  e.execute(approve,f.emperor,s);
  e.execute(approve,f.emperor,s);
  assert.equal(f.title.awards,change==='none'?1:undefined,change);
  assert.equal(f.emperor.vars.wj_pr_petitioner,change==='superseded'?f.c:undefined,change);
  assert.equal(f.c.vars.wj_pr_authorized_emperor,undefined);
 }
 console.log('PASS: one player-emperor approval, one legal award, and pending-slot protection on a stale reply.');
}
for(const invalid of ['dead','item']){
 const f=setup();Object.assign(f.c,{qualified:true,dukeEligible:true});
 Object.assign(f.c.vars,{wj_pr_emperor:f.emperor,wj_pr_kind:'flag:duke',wj_pr_ticket:1});
 f.emperor.vars.wj_pr_petitioner=f.c;f.s.wj_pr_ticket=1;
 if(invalid==='dead')f.emperor.is_alive=false;else f.c.dukeEligible=false;
 e.run('WJ_pr_resolve',f.c,f.s);
 assert.equal(f.c.awards,undefined);assert.equal(f.emperor.vars.wj_pr_petitioner,undefined);
}
{
 for(const swing of [5,80]){
  const f=setup();delete f.c.vars.wj_cx_court;
  f.c.bookmark='191.1.1';f.c.is_ai=true;f.emperor.diarchy_swing=swing;f.emperor.law='grand_marshal_law';
  e.run('WJ_cx_finish_appointment',f.c,f.s);
  e.run('WJ_cx_finish_appointment',f.c,f.s);
  assert.equal(f.emperor.law,'WJ_grand_chengxiang_law');
  assert.equal(f.emperor.diarchy_swing,Math.max(swing,60));
  assert.equal(f.emperor.sync,1);
  assert.deepEqual(f.emperor.traits,[]);
 }
 console.log('PASS: formal appointment fixes the regency law and raises swing to at least 60 once.');
 const events=defs('events/WJ_regent_petition_events.txt');
 for(const id of [1,11,12,31])assert.equal(one(events['WJ_regent_petition.'+id],'hidden').value,'yes');
}
// Startup XP floors preserve existing profiles; unlanded office holders use the real court owner.
const roads=defs('common/scripted_effects/WJ_office_roads_effects.txt');
let start;
start=runner({effects:roads,triggers:defs('common/scripted_triggers/WJ_starting_career_triggers.txt'),values:{},primitives:{
 has_trait_xp:(c,s,n,p)=>(typeof c.xp==='number'?c.xp:c.xp[p.TRACK])<start.number(one(n,'value'),c,s,p),
 game_start_date:(c,s,n)=>s.startDate===n.value,
 WJ_has_entry_road_trigger:(c,s,n)=>!!c.modifiers?.length===(n.value==='yes'),
 has_council_position:(c,s,n)=>c.position===n.value,
 WJ_name_actual_emperor_trigger:(c,s,n)=>!!c.emperor===(n.value==='yes'),
 is_noble_family_title:(c,s,n)=>!!c.family===(n.value==='yes'),
},onEffect(n,c,s,p){
 if(n.key==='while'){let count=start.number(one(n,'count'),c,s,p);while(count-->0&&start.check(one(n,'limit').children,c,s,p))start.execute(n.children.filter(x=>!['count','limit'].includes(x.key)),c,s,p);return true;}
 if(n.key==='add_trait_xp'){const amount=start.number(one(n,'value'),c,s,p);if(typeof c.xp==='number')c.xp+=amount;else c.xp[p.TRACK]+=amount;return true;}
 if(n.key==='every_living_character'){for(const x of s.people)start.execute(n.children,x,s,p);return true;}
 if(n.key==='set_global_variable'){s.globalDone=true;return true;}
 if(n.key==='random_list'){start.execute(n.children[0].children,c,s,p);return true;}
 if(n.key==='add_character_modifier'){c.modifiers.push(one(n,'modifier').value);return true;}
 if(n.key==='add_character_flag'){c.flags.push(n.value);return true;}
 if(n.key==='WJ_grant_starting_mingshi_trait_effect'){c.randomAwards=(c.randomAwards||0)+1;return true;}
 if(n.key==='change_merit'){c.merit+=start.number(n,c,s,p);return true;}
}});
for(const xp of [0,25,100,150]){const c={xp};start.run('WJ_starting_track_floor',c,{}, {TRACK:'zili',FLOOR:100});assert.equal(c.xp,Math.max(100,xp));}
const court={governmentFlags:['government_is_celestial']};
const clerk={is_alive:true,emperor:false,governmentFlags:[],titles:[{tier:2,family:true}],is_councillor:true,has_any_court_position:false,liege_or_court_owner:court};
const eligible=c=>start.check(start.triggers.WJ_190_starting_career_eligible.children,c,{});
assert(eligible(clerk),'unlanded family councillor included');
assert(!eligible({...clerk,emperor:true}));
assert(!eligible({...clerk,liege_or_court_owner:{governmentFlags:[]}}),'foreign court excluded');
assert(!eligible({...clerk,is_councillor:false,has_any_court_position:true}),'missing court owner does not pass nullable scope');
assert(eligible({...clerk,is_councillor:false,has_any_court_position:true,court_owner:court}));
// Run both startup passes over the real eligibility and per-character guard.
const nativeCourt={...court,highest_held_title_tier:6};
const person=(fields={})=>({...clerk,vars:{},flags:[],modifiers:[],merit:15000,xp:{zili:150,qingtan:150,jungong:150,zhengji:150},tgp_has_minister_title:false,liege_or_court_owner:nativeCourt,'character:dong_zhuo_2':{},...fields});
const official=person({governmentFlags:court.governmentFlags,titles:[{tier:2}],is_councillor:false});
const councillor=person(), emperor=person({emperor:true}),idle=person({is_councillor:false});
const careerScope={startDate:'190.1.1',people:[official,councillor,emperor,idle]};
start.run('WJ_190_starting_career_setup',{},careerScope);
const late=person({merit:0,xp:{zili:0,qingtan:0,jungong:0,zhengji:0}});careerScope.people.push(late);
start.run('WJ_190_starting_career_setup',{},careerScope);
for(const c of [official,councillor,late]){assert.equal(c.modifiers.length,1);assert.equal(c.randomAwards,1);assert(c.flags.includes('wj190_career_initialized'));}
for(const c of [emperor,idle]){assert.equal(c.modifiers.length,0);assert.equal(c.randomAwards,undefined);}
assert.equal(councillor.merit,15000);assert.deepEqual(councillor.xp,{zili:150,qingtan:150,jungong:150,zhengji:150});
assert.equal(late.merit,12000);assert.deepEqual(late.xp,{zili:100,qingtan:100,jungong:25,zhengji:50});
const titles=defs('history/titles/zz_hd_190_titles.txt');
assert.equal(one(one(titles.e_han,'190.1.1'),'holder').value,'0');
assert(!read('common/scripted_effects/zz_hd_190_startup_effects.txt').includes('hd184r_meiguo_create_effect = yes'));
for(const[file,id,seat]of [['00_yuzhou','xun_shuang','councillor_spymaster'],['00_bingzhou','wang_yun','minister_personnel'],['00_jingzhou','huang_wan','councillor_marshal'],['00_sili','yang_biao','councillor_chancellor'],['00_yangzhou','zhou_zhong','councillor_steward'],['00_sili','henan_zhong_003','minister_justice'],['00_sili','ma_ri_di','councillor_court_chaplain'],['east_asian_han_180_200','zhao_qi','minister_works']]){
 const character=defs('history/characters/'+file+'.txt')[id];
 assert(character.children.some(x=>x.key==='190.1.1'&&x.children.some(n=>n.key==='give_council_position'&&n.value===seat)),id+' has native historical seat');
}
const startup=defs('common/scripted_effects/zz_hd_190_startup_effects.txt');
// Two heirs in succession share the same real ministry titles.
{
 const effects=defs('common/scripted_effects/zz_hd_minister_handoff_effects.txt');
 const onDeath=one(defs('common/on_action/death.txt').on_death,'effect');
 assert.equal(onDeath.children[0].key,'WJ_court_before_inheritance');
 const action=defs('common/on_action/WJ_court_ministry_on_actions.txt');
 assert(one(one(action.on_title_gain_inheritance,'on_actions'),'WJ_court_inherit_ministry'));
 const event=defs('events/zz_hd_minister_handoff_events.txt')['hd_cp_handoff.0002'];
 const court=runner({effects,triggers:{WJ_court_inheriting_from_trigger},values:{},primitives:{
  tgp_has_access_to_ministry_trigger:(c,s,n)=>(c['title:h_china'].holder===c)===(n.value==='yes'),
  has_realm_law:(c,s,n)=>c.law===n.value,
  WJ_chengxiang_court_active:(c,s,n)=>Boolean(c['cp:WJ_minister_cheng_xiang'])===(n.value==='yes'),
  hd_dong_historical_regent_active_trigger:(c,s,n)=>Boolean(c.historical)===(n.value==='yes'),
  can_be_councillor_basics_trigger:c=>!c.ineligible,
  WJ_yinshi_not_hermit_trigger:()=>true
 }, onEffect(n,c,s,p){
  if(n.key==='assign_councillor_type'){
   assert.equal(one(n,'fire_on_actions').value,'no');
   c['cp:'+one(n,'type').value]=court.resolve(one(n,'target').value,c,s,p);
   return true;
  }
  if(n.key==='add_realm_law_skip_effects'){c.law=n.value;return true;}
  if(n.key==='WJ_sync_grand_secretariat_effect'){c.regent=c['cp:WJ_minister_cheng_xiang'];return true;}
 }});
 const f=setup(),han=f.han,office=f.title,minister=f.c;
 const makeCrown=()=>({is_alive:true,law:'grand_chancellor_law','title:h_china':han,'title:e_WJ_minister_cheng_xiang':office});
 const first=makeCrown(),second=makeCrown(),third=makeCrown();
 const vacant={};
 const situ={is_alive:true},taichang={is_alive:true,ineligible:true};
 for(const crown of [first,second,third])Object.assign(crown,{
  'title:e_minister_chancellor':{holder:situ},'title:e_minister_of_rites':{holder:taichang},
  'title:e_minister_censor':vacant,'title:e_minister_grand_marshal':vacant,
  'title:e_minister_of_personnel':vacant,'title:e_minister_of_revenue':vacant,
  'title:e_minister_of_war':vacant,'title:e_minister_of_justice':vacant,'title:e_minister_of_works':vacant,
 });
 first['cp:WJ_minister_cheng_xiang']=minister;
 first.law='WJ_grand_chengxiang_law';
 Object.assign(minister,{is_alive:true,liege:first});
 han.holder=first;han.current_heir=second;
 court.run('WJ_court_before_inheritance',first,{root:first});
 assert.equal(han.vars.wj_court_inheriting_from,first);
 assert(court.check(WJ_court_inheriting_from_trigger.children,first));
 assert(!court.check(WJ_court_inheriting_from_trigger.children,second));

 first.is_alive=false;han.holder=second;han.current_heir=third;
 const firstEvent={title:han,previous_holder:first};
 assert(court.check(one(event,'trigger').children,second,firstEvent));
 // The second emperor dies before his queued handoff, with a fallback law.
 court.run('WJ_court_before_inheritance',second,{root:second});
 second.is_alive=false;han.holder=third;
 minister.liege=third;situ.liege=third;taichang.liege=third;
 assert(!court.check(one(event,'trigger').children,second,firstEvent));
 const latestEvent={title:han,previous_holder:second};
 assert(court.check(one(event,'trigger').children,third,latestEvent));
 court.execute(one(event,'immediate').children,third,latestEvent);
 assert.equal(third['cp:WJ_minister_cheng_xiang'],minister);
 assert.equal(third['cp:councillor_chancellor'],situ);
 assert.equal(third['cp:councillor_court_chaplain'],undefined);
 assert.equal(third['cp:councillor_spymaster'],undefined);
 assert.equal(third.law,'WJ_grand_chengxiang_law');
 assert.equal(third.regent,minister);
 assert.equal(office.holder,minister);
 assert.equal(han.vars.wj_court_inheriting_from,undefined);
 console.log('PASS: consecutive inheritance preserves eligible titled ministers and the same chancellor, with no appointments to true vacancies.');
}
// Fixed 190 state is loaded before character selection, not generated by a start event.
assert.equal(startup.WJ_190_dong_domain,undefined);
assert.equal(startup.hd190_ministers_effect,undefined);
assert.equal(startup.hd190_fire_extras_effect,undefined);
const amendment=defs('history/titles/zz_hd_190_titles_court.txt');
const at190=(id,key)=>one(one(amendment[id],'190.1.1'),key).value;
assert.equal(at190('e_WJ_minister_cheng_xiang','holder'),'dong_zhuo_2');
assert.equal(at190('e_WJ_minister_cheng_xiang','liege'),'h_china');
assert.equal(at190('k_uuii_sili','liege'),'h_china');
assert.equal(at190('c_uuii_p_891','holder'),'dong_huang');
assert.equal(at190('c_uuii_p_787','holder'),'dong_min');
assert.equal(at190('c_uuii_p_793','holder'),'zhang_zhong');
assert.equal(Object.entries(amendment).filter(([id,n])=>id.startsWith('c_uuii')&&one(n,'190.1.1').children.find(e=>e.key==='holder')?.value==='dong_zhuo_2').length,0);
const dongHistory=one(defs('history/characters/east_asian_liangzhou_180_200.txt').dong_zhuo_2,'190.1.1');
assert.equal(one(dongHistory,'give_council_position').value,'WJ_minister_cheng_xiang');
const fixed=JSON.stringify(one(dongHistory,'effect'));
for(const required of ['WJ_190_starting_career_character','WJ_grand_chengxiang_law','set_diarchy_swing'])assert(fixed.includes(required));
assert(!fixed.includes('set_realm_capital'),'190 chancellor no longer owns the county granted to Dong Min');
const after=JSON.stringify(startup.hd190_after_lobby_effect);
assert(!/hd190_(ministers|fire_extras|court)_effect|WJ_chancellor\.11/.test(after));
const naming=read('events/WJ_chancellor_events.txt');
assert(naming.includes('set_title_name_dynamic = WJ_cx_name_from_text'));
assert(naming.includes('set_title_name_dynamic = WJ_cx_name_from_flag'));
assert(!read('localization/simp_chinese/council/WJ_chancellor_l_simp_chinese.yml').includes('scope:wj_cx_named'));
assert(read('localization/simp_chinese/council/WJ_council_l_simp_chinese.yml').includes("[GetTitleByKey('e_WJ_minister_cheng_xiang').GetNameNoTierNoTooltip]"));
assert(!defs('common/customizable_localization/WJ_name_offices.txt').WJ_ChancellorName);
// Parse all new production files, including event wiring, with the repository parser.
for(const dir of ['common/scripted_effects','common/scripted_triggers','common/script_values','common/on_action','events'])for(const file of fs.readdirSync(dir))if(/^WJ_(chancellor|regent_petition)/.test(file))parse(read(dir+'/'+file));
console.log('PASS: ordinary/exact-heir death, nearest de-jure return, empty situ law, duplicate cleanup, four qualified automatic one-use petitions, no windows/random resistance, stale/invalid recheck and appointment without an extra authority trait. Native callback ordering still requires game acceptance.');
