'use strict';
const assert=require('node:assert/strict');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=p=>byName(parse(read(p)));
const declarations=defs('common/decisions/WJ_ministry_refusal_decisions.txt');
const native=defs('common/decisions/dlc_decisions/tgp/tgp_china_decisions.txt');
const gates={WJ_rf_has_fief:defs('common/scripted_triggers/WJ_real_fief_triggers.txt').WJ_rf_has_fief,...defs('common/scripted_triggers/WJ_ministry_refusal_triggers.txt'),...defs('common/scripted_triggers/WJ_qin_succession_triggers.txt')};
const effects=defs('common/scripted_effects/WJ_ministry_refusal_effects.txt');
const r=runner({effects,triggers:gates,values:{},primitives:{
 WJ_tenure_free:c=>!c.tenure,
 has_tgp_dlc_trigger:()=>true,
 has_trait:(c,s,n)=>c.traits.includes(n.value),
 tgp_has_access_to_ministry_trigger:()=>true,
 has_title_law:(c,s,n)=>(c.laws||[]).includes(n.value),
},onEffect(n,c,s,p){
 if(n.key==='custom_tooltip'){
  r.execute((n.children||[]).filter(field=>field.key!=='text'),c,s,p);
  return true;
 }
 if(n.key==='set_appointment_timeout'){c.appointment_timeout_days=Math.max(c.appointment_timeout_days,r.number(one(n,'years'),c,s,p)*365);return true;}
 if(n.key==='clear_appointment_timeout'){c.appointment_timeout_days=0;return true;}
}});
function character(ai=false,timeout=0,legacy=false){
 return {is_ai:ai,is_female:false,is_alive:true,is_adult:true,is_available:true,is_imprisoned:false,is_incapable:false,appointment_timeout_days:timeout,
  vars:{},titles:[],traits:[],flags:legacy?['wj_refuses_ministry_appointments']:[],top_liege:{},governmentFlags:['government_is_celestial','government_has_merit']};
}
function accepts(c){return r.check(gates.WJ_accepts_new_ministry_appointment_trigger.children,c,{root:c});}
for(const legacy of [false,true]){
 const player=character(false,0,legacy);
 assert(accepts(player),'old private declaration must not strand a player');
 for(const d of Object.values(declarations))assert(!r.check(one(d,'is_shown').children,player,{root:player}),'hide both duplicate player decisions');
 assert(r.check(one(native.tgp_refuse_appointments_decision,'is_shown').children,player,{root:player}),'native refusal remains visible without a family-title exclusion');
 player.appointment_timeout_days=54750;
 assert(!accepts(player),'native refusal must stop new central appointments');
 assert(r.check(one(native.tgp_resume_appointments_decision,'is_shown').children,player,{root:player}));
 player.appointment_timeout_days=0;assert(accepts(player),'native resumption restores eligibility');
}
{
 const decision=native.tgp_refuse_appointments_decision;
 assert.equal(one(decision,'ai_check_interval').value,'0');
 assert.equal(one(one(decision,'ai_potential'),'always').value,'no');
 const player=character();
 const scopes={root:player};
 assert.equal(r.number(one(one(decision,'cost'),'influence'),player,scopes),50);
 r.execute(one(decision,'effect').children,player,scopes);
 assert.equal(player.appointment_timeout_days,54750);
}
assert(accepts(character(true,0,false)));
assert(!accepts(character(true,0,true)),'retain existing AI local-authority policy');
assert(!accepts(character(true,30,false)),'AI also respects real native timeout');
const hermit=character();hermit.traits.push('WJ_yangwang_trait');
assert(!r.check(one(native.tgp_refuse_appointments_decision,'is_shown').children,hermit,{root:hermit}),'hermits keep their existing lifecycle');
for(const ai of [false,true])for(const kind of ['duke','king','hereditary-chancellor']){
 const c=character(ai),t={vars:{},laws:[]};
 if(kind==='hereditary-chancellor'){t.laws=['noble_family_succession_law'];c['title:e_WJ_minister_cheng_xiang']=t;}
 else t.vars.wj_rf_rank=kind==='duke'?1:2;
 c.titles.push(t);assert(!accepts(c),'protection works before any old-save timer migration');
 c.flags.push('wj_refuses_ministry_appointments');
 for(const field of ['is_shown','is_valid'])assert(!r.check(one(declarations.WJ_ministry_resume_decision,field).children,c,{root:c}),'AI private resume also stays closed: '+field);
 r.run('WJ_protect_hereditary_appointments',c);assert.equal(c.appointment_timeout_days,54750);
 for(const field of ['is_shown','is_valid_showing_failures_only'])assert(!r.check(one(native.tgp_resume_appointments_decision,field).children,c,{root:c}),field);
 r.run('WJ_clear_appointment_timeout',c);assert.equal(c.appointment_timeout_days,54750,'ordinary clear paths cannot reopen the pool');
 c.appointment_timeout_days=70000;r.run('WJ_protect_hereditary_appointments',c);assert.equal(c.appointment_timeout_days,70000,'retain longer native cooldown');
 c.titles=[];r.run('WJ_clear_appointment_timeout',c);assert.equal(c.appointment_timeout_days,0,'once the actual protected title is lost, resumption is normal');
}
const nonhereditary=character();const ordinaryOffice={vars:{},laws:[]};nonhereditary['title:e_WJ_minister_cheng_xiang']=ordinaryOffice;nonhereditary.titles.push(ordinaryOffice);assert(accepts(nonhereditary),'ordinary nonhereditary office does not invent a permanent refusal');
assert(JSON.stringify(defs('common/scripted_effects/WJ_real_fief_effects.txt').WJ_rf_refresh_holder).includes('WJ_protect_hereditary_appointments'));
const startup=defs('common/on_action/WJ_real_fief_on_actions.txt');assert(one(startup.on_game_start_after_lobby,'on_actions').children.some(n=>n.key==='WJ_protect_existing_hereditary_holders'),'existing saves get the same native timer');
for(const path of ['common/decisions/WJ_chengxiang_decision.txt','common/scripted_effects/WJ_regent_petition_effects.txt'])assert(read(path).includes('WJ_protect_hereditary_appointments = yes'),'both hereditary grants apply refusal');
for(const path of ['common/scripted_effects/hd_special_military_contract_effects.txt','common/scripted_effects/WJ_office_roads_effects.txt','common/scripted_effects/WJ_tenure_effects.txt','common/scripted_effects/WJ_yangwang_effects.txt','common/scripted_effects/zz_hd_lbxz_effects.txt','common/scripted_effects/tgp_imperial_examination_scripted_effects.txt','common/activities/activity_types/imperial_examination.txt','common/activities/activity_types/local_examination.txt'])assert(!/(?<![A-Za-z_])clear_appointment_timeout\s*=/.test(read(path)),'no unprotected timer clear: '+path);
// Execute the real approved-accession orchestration. Native score recalculation,
// estates and the actual throne transfer remain explicit engine boundaries.
{
 let q;
 q=runner({effects:defs('common/scripted_effects/WJ_qin_succession_effects.txt'),triggers:gates,values:defs('common/script_values/WJ_qin_succession_values.txt'),primitives:{
  has_realm_law:(c,s,n)=>(c.laws||[]).includes(n.value),
  has_title_law:(c,s,n)=>(c.laws||[]).includes(n.value),
  WJ_ab_family_handoff_possible:()=>true,
  succession_appointment_score_invested:(c,s,n)=>(s.wj_ab_throne.invested||0)>=Number(one(n,'value').value),
 },onEffect(n,c,s,p){
  if(n.key==='clear_appointment_timeout'){c.appointment_timeout_days=0;c.clears=(c.clears||0)+1;return true;}
  if(n.key==='set_appointment_timeout'){c.appointment_timeout_days=Math.max(c.appointment_timeout_days,q.number(one(n,'days'),c,s,p));return true;}
  if(n.key==='add_character_flag'){c.flags.push(one(n,'flag').value);return true;}
  if(n.key==='change_appointment_investment'){c.invested=(c.invested||0)+q.number(one(n,'value'),c,s,p);return true;}
  if(n.key==='enable_and_run_succession_calculation'){
   const t=s.wj_ab_throne,nominee=t.vars.wj_qin_nominee;
   if(nominee){assert.equal(nominee.appointment_timeout_days,0,'approved nominee must be available during native recalculation');if(!s.reject)t.current_heir=s.wj_ab_old_emperor.primary_heir=nominee;}
   return true;
  }
  if(n.key==='trigger_event'){assert.equal(one(n,'on_action').value,'WJ_qin_check_retained_cabinet');assert.equal(c,s.wj_ab_successor);s.checks=(s.checks||0)+1;return true;}
  if(n.key==='depose'){s.wj_ab_throne.holder=s.wj_ab_successor;s.deposed=(s.deposed||0)+1;return true;}
  if(n.key==='WJ_ab_capture_families'||n.key==='hd_court_release_effect'||n.key==='every_consort')return true;
 }});
 for(const reject of [false,true]){
  const old=character(),next=character();old.house={};next.house={};old.laws=['WJ_qin_succession_law'];
  const throne={vars:{},tier:6,holder:old},fief={vars:{wj_rf_rank:2}};old.primary_title=throne;old.titles=[throne];next.titles=[fief];next.appointment_timeout_days=54750;
  old['title:h_china']=throne;const s={root:old,wj_ab_throne:throne,wj_ab_old_emperor:old,wj_ab_successor:next,reject};
  q.run('WJ_qin_try_abdication',old,s);assert.equal(next.clears,1);assert.equal(next.appointment_timeout_days,54750,'success and refusal both restore ordinary appointment protection');assert.equal(!!s.deposed,!reject);assert.equal(s.checks||0,reject?0:1);assert.equal(throne.invested,0);assert(!throne.vars.wj_qin_nominee);
 }
}
console.log('PASS: actual duke/king/hereditary-chancellor protection for player and AI; native refusal; both resume decisions hidden/invalid; protected clearing and longer timers; approved accession temporarily unlocks and restores protection on success/failure. LIVE ENGINE: NOT RUN');
