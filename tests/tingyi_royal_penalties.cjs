'use strict';
// Production orchestration and real source guards; native marriage/title/custody writes are explicit fixtures.
const assert=require('node:assert/strict');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=f=>byName(parse(read(f))),effects=defs('common/scripted_effects/WJ_pq_effects.txt'),triggers={};
for(const f of ['WJ_ty_official_matters','WJ_ty_justice','WJ_tianjia_royal','WJ_harem']){
 Object.assign(effects,defs('common/scripted_effects/'+f+'_effects.txt'));
 if(f!=='WJ_harem')Object.assign(triggers,defs('common/scripted_triggers/'+f+'_triggers.txt'));
}
triggers.WJ_gs_ai_can_seize=defs('common/scripted_triggers/WJ_gs_triggers.txt').WJ_gs_ai_can_seize;
Object.assign(triggers,defs('common/scripted_triggers/WJ_harem_triggers.txt'),defs('common/scripted_triggers/WJ_qin_succession_triggers.txt'));
for(const key of ['WJ_has_official_position_trigger','WJ_has_substantive_office_trigger'])triggers[key]=defs('common/scripted_triggers/WJ_han_jin_office_triggers.txt')[key];
triggers.WJ_ty_manager_seat_filled=defs('common/scripted_triggers/WJ_tingyi_triggers.txt').WJ_ty_manager_seat_filled;
triggers.WJ_dd_crime_current_trigger=defs('common/scripted_triggers/WJ_district_military_triggers.txt').WJ_dd_crime_current_trigger;
Object.assign(triggers,defs('common/scripted_triggers/WJ_regency_manual_triggers.txt'));
const ministry=defs('common/scripted_triggers/zz_hd_minister_gate_triggers.txt');
for(const key of ['hd_holds_any_ministry_title_trigger','hd_is_any_ministry_title_trigger'])triggers[key]=ministry[key];
effects.governor_resignation_title_transfer_effect=defs('common/scripted_effects/07_dlc_ep3_scripted_effects.txt').governor_resignation_title_transfer_effect;
for(const key of ['WJ_laamp_eviction_send_effect','WJ_laamp_eviction_accept_effect'])effects[key]=defs('common/scripted_effects/hd_adv_scripted_effects.txt')[key];
effects.WJ_ty_grant_gratitude=byName(parse(read('common/scripted_effects/WJ_tingyi_effects.txt'))).WJ_ty_grant_gratitude;
effects.WJ_ty_note_recent=defs('common/scripted_effects/WJ_tingyi_effects.txt').WJ_ty_note_recent;
effects.WJ_ty_grant_grievance=byName(parse(read('common/scripted_effects/WJ_tingyi_effects.txt'))).WJ_ty_grant_grievance;
const values={WJ_ty_threshold:defs('common/script_values/WJ_tingyi_values.txt').WJ_ty_threshold};
values.WJ_ty_crime_grade=defs('common/script_values/WJ_tingyi_attitude_values.txt').WJ_ty_crime_grade;
values.WJ_ty_max=1100; // Native seven-seat weights are covered by tingyi_attitude.cjs.
Object.assign(values,defs('common/script_values/WJ_ty_new_matters_values.txt'),defs('common/script_values/WJ_qin_succession_values.txt'));
Object.assign(effects,defs('common/scripted_effects/WJ_ty_new_matters_ai_effects.txt'));
Object.assign(effects,defs('common/scripted_effects/WJ_abdication_effects.txt'),defs('common/scripted_effects/WJ_qin_succession_effects.txt'));
Object.assign(triggers,defs('common/scripted_triggers/WJ_abdication_triggers.txt'));
effects.WJ_capture_regency_office=defs('common/scripted_effects/WJ_fief_power_succession_effects.txt').WJ_capture_regency_office;
const abdicationEvents=defs('events/WJ_abdication_events.txt');
const fiefEffects=defs('common/scripted_effects/WJ_real_fief_effects.txt');
for(const key of ['WJ_rf_dissolve_title','WJ_rf_restore_destroyed_fief','WJ_fief_qin_clear_capital'])effects[key]=fiefEffects[key];
// Activity execution is an engine boundary, not part of these case orchestration checks.
delete triggers.not_involved_activity_trigger;
delete triggers.WJ_ty_heavy_crime; // Concrete native charges are covered by tingyi_justice.cjs.
let r;
const list=(c,k)=>k==='any_owned_story'?c.stories||[]:k.includes('consort')?c.consorts||[]:k.includes('child')?c.children||[]:k.includes('artifact')?c.artifacts||[]:k.includes('held_title')?c.titles||[]:k==='every_character_task_contract'?c.taskContracts||[]:k==='every_character_active_contract'?c.activeContracts||[]:c.players||[];
const iter=(c,s,n,p)=>list(c,n.key).some(x=>r.check(n.children,x,{...s,prev:c},p));
Object.assign(effects,{WJ_gs_revoke_proxy:defs('common/scripted_effects/WJ_gs_effects.txt').WJ_gs_revoke_proxy});
r=runner({effects,triggers,values,primitives:{
 has_variable_list:()=>false,
 is_independent_ruler:(c,_s,n)=>(c.top_liege===c)===(n.value==='yes'),
 game_start_date:(_c,s,n)=>(s.bookmark??'218.1.1')===n.value, // This succession matrix exercises legacy fief dissolution; former_fief_return covers the 190 handover.
 WJ_fief_powerless:c=>Boolean(c.isPowerlessFief),
 WJ_ci_target_powerless:()=>false,
 WJ_appointment_protected_holder:c=>!!c.protectedHolder, // Protected real fiefs have their dedicated succession/appointment suite.

 this:(c,s,n,p)=>{const target=r.resolve(n.value,c,s,p)??(typeof c==='string'?r.resolve(n.value,s.root,s,p):undefined);return n.op==='!='?c!==target:c===target;},
 has_realm_law:(c,s,n)=>(c.laws||[]).includes(n.value),
 succession_appointment_score_invested:(c,s,n)=> {
  assert.equal(c,s.wj_ab_old_emperor);
  assert.equal(r.resolve(one(n,'title').value,c,s),s.wj_ab_throne);
  assert.equal(r.resolve(one(n,'candidate').value,c,s),s.wj_ab_successor);
  return (s.wj_ab_throne.nomineeInvestment || 0)>=Number(one(n,'value').value);
 },
 diarch:(c,s,n,p)=>n.children ? !!c.diarch&&r.check(n.children,c.diarch,s,p) : c.diarch===r.resolve(n.value,c,s,p),
 has_active_diarchy:(c,s,n)=>Boolean(c.has_active_diarchy)===(n.value==='yes'),
 can_be_councillor_basics_trigger:c=>!c.is_imprisoned,
 WJ_yinshi_not_hermit_trigger:()=>true,
 WJ_chengxiang_court_active:()=>false,
 hd_dong_historical_regent_active_trigger:(c,s,n)=>n.value==='no',
 is_diarch_of_target:(c,s,n,p)=>r.resolve(n.value,c,s,p)?.diarch===c,
 has_diarchy_type:(c,s,n)=>c.diarchy===n.value,
 has_ach_dlc_trigger:c=>c.dlc!==false,has_game_rule:()=>false,
 has_government:(c,s,n)=>c.government===n.value,
 always:(c,s,n)=>n.value==='yes',WJ_ty_session:c=>c.session,WJ_ty_roster_current:c=>c.current,
 custom_description:(c,s,n,p)=>r.check(n.children.filter(x=>x.key!=='text'),c,s,p),
 WJ_ty_memorial_in_realm:(c,s)=>c.top_liege===s.root['title:h_china'].holder,
 WJ_inner_emperor_trigger:c=>c.emperor,not_involved_activity_trigger:c=>!c.busy&&!c.is_imprisoned,
 WJ_cr_emperor:c=>c.emperor===true,
 tgp_is_any_minister:c=>Boolean(c.minister), WJ_name_office_councillor:c=>Boolean(c.councillor),
 WJ_ty_actual_seat:c=>c.seat===true,
 WJ_ty_new_ai_portfolio:(c,s,n,p)=>c.portfolio===r.resolve(one(n,'SEAT').value,c,s,p),
 hd_gx_range_valid_trigger:()=>true,
 WJ_ty_heavy_crime:()=>false,
 WJ_prison_unreserved:c=>!c.reserved,
 WJ_court_prison_officer_present:c=>!!c['title:e_minister_of_justice']?.holder,
 WJ_gs_heavy:c=>c.traits.includes('WJ_ty_infamy_6'),
 WJ_gs_convicted:c=>c.traits.includes('WJ_ty_infamy_6'),
 opinion:(c,s,n)=>c.rivals?.includes(r.resolve(one(n,'target').value,c,s))||false,
 WJ_ty_close_relation:(c,s,n,p)=>(c.friends||[]).includes(r.resolve(one(n,'OTHER').value,c,s,p)),
 has_relation_rival:(c,s,n,p)=>(c.rivals||[]).includes(r.resolve(n.value,c,s,p)),
 has_trait:(c,s,n)=>c.traits.includes(n.value),
 is_child_of:(c,s,n,p)=>c.father===r.resolve(n.value,c,s,p)||c.mother===r.resolve(n.value,c,s,p),
 is_consort_of:(c,s,n,p)=>c.spouses.includes(r.resolve(n.value,c,s,p)),
 is_spouse_of:(c,s,n,p)=>c.spouses.includes(r.resolve(n.value,c,s,p)),
 is_imprisoned_by:(c,s,n,p)=>c.jailer===r.resolve(n.value,c,s,p),
 is_councillor_of:(c,s,n,p)=>c.councilOwner===r.resolve(n.value,c,s,p),
 has_council_position:(c,s,n)=>c.positions.includes(n.value),
 has_imprisonment_reason:(c,s,n,p)=>c.reasons.includes(r.resolve(n.value,c,s,p)),
 has_banish_reason:(c,s,n,p)=>c.banishReasons.includes(r.resolve(n.value,c,s,p)),
 has_relation_hd_adv_zhugong:(c,s,n,p)=>c.kejiangLord===r.resolve(n.value,c,s,p),
 target_is_same_character_or_above:(c,s,n,p)=>{const lord=r.resolve(n.value,c,s,p);return c===lord||c.top_liege===lord;},
 has_revoke_title_reason:(c,s,n,p)=>(c.revokeReasons||[]).includes(r.resolve(n.value,c,s,p)),
 has_execute_reason:(c,s,n,p)=>(c.executeReasons||[]).includes(r.resolve(n.value,c,s,p)),
 has_opinion_modifier:(c,s,n,p)=>(c.opinionModifiers?.get(r.resolve(one(n,'target').value,c,s,p))||[]).includes(one(n,'modifier').value),
 any_court_position_employer:(c,s,n,p)=>(c.courtEmployers||[]).some(x=>r.check(n.children,x,{...s,prev:c},p)),
 any_court_position_type:(c,s,n,p)=>c.posts.some(post=>r.check(n.children,post,{...s,prev:c},p)),
 WJ_rf_has_fief:(c,s,n)=>c.titles.some(t=>Object.hasOwn(t.vars||{},'wj_rf_rank'))===(n.value==='yes'),
 WJ_ty_justice_available:c=>c.justiceAvailable,
 WJ_has_entry_road_trigger:(c,s,n)=>c.modifiers.some(x=>['WJ_bizhao_modifier','WJ_xiaolian_modifier','WJ_maocai_modifier'].includes(x))===(n.value==='yes'),
 WJ_ty_court_position_employed:(c,s,n,p)=>c.posts.includes(r.resolve(one(n,'TYPE').value,c,s,p)),
 tgp_is_minister_title:(c,s,n)=>Boolean(c.tgp_is_minister_title)===(n.value==='yes'),
 any_child:iter,any_consort:iter,any_character_artifact:iter,any_owned_story:iter,
},onEffect(n,c,s,p){
 if(n.key.startsWith('WJ_life_'))return true; // Separate life-record module boundary.

 // Health timers belong to the handoff subsystem. Keep the placement and its emperor/successor bindings live.
 if(n.key==='WJ_health_new_case'){s.wj_health_case=(s.wj_health_case||0)+1;return true;}
 if(['WJ_health_begin','WJ_health_end'].includes(n.key))return true;
 if(n.key==='add_opinion'){const target=r.resolve(one(n,'target').value,c,s,p),modifier=one(n,'modifier').value;(c.gratitude||=new Map()).set(target,modifier);const mods=(c.opinionModifiers||=new Map()).get(target)||[];if(!mods.includes(modifier))mods.push(modifier);c.opinionModifiers.set(target,mods);return true;}
 const val=()=>r.number(n,c,s,p);
 if(['WJ_ty_leave_law','WJ_ty_peer_land_clear','WJ_ty_appointment_clear','WJ_ty_removal_clear','WJ_ty_clear_reward_hooks','WJ_ty_invalidate','WJ_harem_register_effect','create_character_memory'].includes(n.key))return true;
 if(n.key==='WJ_ty_reward_capture_votes'){s.wj_ty_manager_allowed=c.manager?1:0;s.wj_ty_final_score=c.score;s.wj_ty_final_threshold=r.number(values.WJ_ty_threshold,c,s,p);return true;}
 if(n.key==='WJ_ty_open'){assert(c.seat && c.is_ai);return true;}
 if(n.key==='WJ_ty_finish_case'){c.finished=(c.finished||0)+1;delete c.vars.wj_ty_topic;delete c.vars.wj_ty_target;return true;}
 if(n.key==='WJ_ty_close'){c.closed=true;delete c.vars.wj_ty_new_ai;return true;}
 if(['WJ_ty_ai_lobby_begin','WJ_ty_ai_lobby_commit'].includes(n.key)){if(n.key==='WJ_ty_ai_lobby_begin')c.lobbyAttempts=(c.lobbyAttempts||0)+1;return true;}
 if(n.key==='WJ_miaoshi_record_founder'){c.recordedAsFounder=true;return true;}
 if(n.key==='clear_puppet_status'){delete c.puppeteer;return true;}
 if(n.key==='hd_court_refresh_puppet_effect'){s.wj_ab_successor.puppeteer=c;return true;}
 if(n.key==='try_start_diarchy'){c.diarchy=n.value;c.has_active_diarchy=true;return true;}
 if(n.key==='set_diarch'){c.diarch=r.resolve(n.value,c,s,p);return true;}
 if(n.key==='set_diarchy_swing'){c.diarchy_swing=val();return true;}
 if(['WJ_era_capture_throne_handoff','WJ_era_finish_throne_handoff'].includes(n.key))return true; // The era chronicle suite covers the transfer.
 if(n.key==='WJ_sync_grand_secretariat_effect')return true; // Its separate law and diarch suite covers the native calls.
 if(n.key==='assign_councillor_type'){
  const holder=r.resolve(one(n,'target').value,c,s,p);
  const position=one(n,'type').value;
  assert.equal(holder.liege,c);
  assert.equal(one(n,'fire_on_actions').value,'no');
  c['cp:'+position]=holder;
  return true;
 }
 if(n.key==='WJ_gs_file'){
  // Simulate the subsequent docket dispatch here. Live vote aggregation is tested in tingyi_guoshi.
  assert.equal(c.vars.wj_ty_proposer,c);
  r.run(c.vars.wj_ty_topic>=17?'WJ_ty_succession_submit':c.vars.wj_ty_topic===13?'WJ_ty_royal_submit':'WJ_ty_penalty_submit',c,s);
  return true;
 }
 if(n.key==='WJ_ty_new_ai_lobby'){c.lobbyAttempts=(c.lobbyAttempts||0)+1;return true;}
 if(n.key==='clear_variable_list'){delete c.lists?.[n.value];return true;}
 if(/^WJ_ty_(royal|penalty)_notice$/.test(n.key)){(c.notices||=[]).push(one(n,'RESULT').value);return true;}
 if(n.key==='WJ_ty_succession_notice'){const result=one(n,'RESULT').value;(s.caseNotices||=[]).push({result,author:s.wj_ty_proposer,target:s.wj_ty_target,emperor:s.wj_ty_emperor});if(['deposed','abdicated'].includes(result))assert.equal(s.wj_ty_emperor.top_liege,c,'retired player rejoins the court before the result');return true;}
 if(n.key==='add_to_variable_list'){const key=one(n,'name').value;(c.lists[key]||=[]).push(r.resolve(one(n,'target').value,c,s,p));return true;}
 if(n.key==='every_in_list'&&n.children.some(x=>x.key==='variable')){const previous=s.prev;try{for(const item of [...(c.lists?.[one(n,'variable').value]||[])]){s.prev=c;r.execute(n.children.filter(x=>x.key!=='variable'),item,s,p);}}finally{s.prev=previous;}return true;}
 if(n.key==='random_in_list')return true;
 const advisers={random_vassal:c.vassals,random_councillor:c.councillors,random_courtier:c.courtiers};
 if(Object.hasOwn(advisers,n.key)){
  const limit=one(n,'limit');
  const adviser=(advisers[n.key]||[]).find(v=>r.check(limit.children,v,s,p));
  if(adviser)r.execute(n.children.filter(x=>x.key!=='limit'),adviser,s,p);
  return true;
 }
 if(n.key==='clear_appointment_timeout'){c.appointment_timeout_days=0;return true;}
 if(n.key==='set_appointment_timeout'){
  const days=one(n,'days');
  assert.equal(days.value,'WJ_qin_saved_appointment_timeout','the native date reader expects a named script value');
  c.appointment_timeout_days=r.number(days,c,s,p);return true;
 }
 if(n.key==='add_character_flag'){c.flags.push(one(n,'flag').value);return true;}
 if(n.key==='change_appointment_investment'){
  assert.equal(c,s.wj_ab_throne);
  assert.equal(r.resolve(one(n,'target').value,c,s,p),s.wj_ab_successor);
  assert.equal(r.resolve(one(n,'investor').value,c,s,p),s.wj_ab_old_emperor);
  const delta=Number(one(n,'value').value);
  assert([9999,-9999].includes(delta));
  c.nomineeInvestment=(c.nomineeInvestment||0)+delta;
  return true;
 }
 if(n.key==='enable_and_run_succession_calculation'){
  const throne=s.wj_ab_throne, old=s.wj_ab_old_emperor, nominee=throne.vars.wj_qin_nominee;
  if(nominee&&throne.nomineeInvestment===9999&&!throne.rejectNominee){assert(nominee.flags.includes('wj_qin_enthronement_nominee'));throne.current_heir=old.primary_heir=nominee;}
  return true;
 }
 if(n.key==='depose'){
  const throne=s.wj_ab_throne, next=throne.current_heir;
  assert.equal(c,throne.holder);assert.equal(next,s.wj_ab_successor);
  assert.equal(next,throne.vars.wj_qin_nominee);
  if(c['title:e_minister_chancellor']?.holder)assert.equal(s.wj_qin_councillor_chancellor,c['title:e_minister_chancellor'].holder,'capture the incumbent before depose');
  c.titles=c.titles.filter(x=>x!==throne);
  throne.holder=next;next.titles.push(throne);next.top_liege=next;
  // Fixture states the native county outcomes for these cases.
  for(const title of c.titles.filter(t=>t.tier===2&&t.current_heir)){
   c.titles=c.titles.filter(t=>t!==title);
   title.holder=title.current_heir;
   title.holder.titles.push(title);
  }
  for(const v of c.vassals)if(v!==next)v.liege=v.top_liege=next;
  delete next.liege;
  return true;
 }
 if(n.key==='WJ_harem_honor_mother')return true; // Native kin and court affiliation are fixture boundaries.
 if(['WJ_ab_capture_families','WJ_ab_settle_families'].includes(n.key))return true; // The native house transaction is covered by tingyi_kinship_handoff.
 if(n.key==='add_trait'){if(!c.traits.includes(n.value))c.traits.push(n.value);return true;}
 if(n.key==='remove_trait'){c.traits=c.traits.filter(x=>x!==n.value);return true;}
 if(n.key==='add_character_modifier'){c.modifiers.push(one(n,'modifier').value);return true;}
 if(n.key==='remove_character_modifier'){(c.removed||=[]).push(n.value);c.modifiers=c.modifiers.filter(x=>x!==n.value);return true;}
 if(n.key==='every_held_title'){
  const previous=s.prev;s.prev=c;
  try{for(const title of [...c.titles])if(r.check(one(n,'limit').children,title,s,p))r.execute(n.children.filter(x=>x.key!=='limit'),title,s,p);}
  finally{s.prev=previous;}
  return true;
 }
 if(n.key==='WJ_harem_remove_ranks_effect'||n.key==='WJ_harem_clear_effect'){c.traits=c.traits.filter(x=>!['SanGong_GongWei_1','WJ_harem_guiren'].includes(x));return true;}
 if(n.key==='divorce_effect'){let a=r.resolve(one(n,'DIVORCER').value,c,s,p),b=r.resolve(one(n,'DIVORCEE').value,c,s,p);a.spouses=a.spouses.filter(x=>x!==b);b.spouses=b.spouses.filter(x=>x!==a);if(a.primary_spouse===b)delete a.primary_spouse;return true;}
 if(n.key==='marry'){let b=r.resolve(n.value,c,s,p);c.primary_spouse=b;b.primary_spouse=c;c.spouses.push(b);b.spouses.push(c);return true;}
 if(n.key==='make_concubine'){c.demoted=r.resolve(n.value,c,s,p);return true;}
 if(n.key==='trigger_event'){
  if(n.children?.some(x=>x.key==='on_action'&&x.value==='WJ_qin_check_retained_cabinet')){
   assert.equal(c,s.wj_ab_successor);assert.equal(c,s.wj_ab_throne.holder);assert.equal(one(n,'days').value,'1');
   c.cabinetChecks=(c.cabinetChecks||0)+1;return true;
  }
  const id=n.value||one(n,'id').value;
  (c.events||=[]).push(id);
  if(['WJ_ty_peerage.7','WJ_ty_peerage.11'].includes(id)){
   c.proclamationScopes={successor:s.wj_ty_target,predecessor:s.wj_ty_emperor,kind:s.wj_ty_succ_kind};
  }
  (c.scheduled||=[]).push({id,days:n.children?.find(x=>x.key==='days')?.value,months:n.children?.find(x=>x.key==='months')?.value,actor:s.actor,puppet:s.puppet_or_actor,recipient:s.recipient});
  // The fixture executes the queued offer only after the event has actually opened.
  if(id==='WJ_ab.1'&&!n.children)recordOffer(c,s);
  return true;
 }
 if(n.key==='debug_log'||n.key==='add_opinion'||n.key==='add_truce_both_ways')return true;
 if(n.key==='remove_short_term_gold'){c.gold-=val();return true;}
 if(['add_gold','add_treasury','add_legitimacy','add_stress','add_tyranny','add_prestige','change_influence','add_prestige_level'].includes(n.key)){const key={add_gold:'gold',add_treasury:'treasury',add_legitimacy:'legitimacy',add_stress:'stress',add_tyranny:'tyranny',add_prestige:'prestige',change_influence:'influence',add_prestige_level:'prestigeLevel'}[n.key];c[key]=(c[key]||0)+val();return true;}
 if(n.key.startsWith('every_')){const previous=s.prev;try{for(const x of [...list(c,n.key)]){s.prev=c;if(r.check(n.children.find(x=>x.key==='limit')?.children||[],x,s,p))r.execute(n.children.filter(x=>x.key!=='limit'),x,s,p);}}finally{s.prev=previous;}return true;}
 if(n.key==='ordered_child'||n.key==='random_child'||n.key==='random_consort'||n.key==='random_prisoner'||n.key==='random_vassal_or_below'||n.key==='random_courtier'){
  const pool=n.key==='random_prisoner'?c.prisoners||[]:n.key.includes('vassal')?c.vassals||[]:n.key==='random_courtier'?c.courtiers||[]:list(c,n.key);
  const previous=s.prev;try{for(const x of pool){s.prev=c;if(r.check(n.children.find(x=>x.key==='limit')?.children||[],x,s,p)){r.execute(n.children.filter(x=>!['limit','order_by','max'].includes(x.key)),x,s,p);break;}}}finally{s.prev=previous;}return true;
 }
 if(n.key==='WJ_ty_removal_release_outer'||n.key==='WJ_cx_abolish'){c.nativeRetirement=(c.nativeRetirement||0)+1;s.wj_ty_target.positions=[];delete s.wj_ty_target.councilOwner;s.wj_ty_target.titles=s.wj_ty_target.titles.filter(x=>!x.minister);return true;}
 if(n.key==='WJ_rf_forfeit'){
  (s.exileOrder||=[]).push('forfeit');
  if(!s.failForfeit)c.titles=c.titles.filter(t=>!Object.hasOwn(t.vars||{},'wj_rf_rank'));
  return true;
 }
 if(n.key==='WJ_trial_retire_local_offices_effect'){assert.equal(one(n,'TAKE_BARONIES').value,'no');c.localRetired=true;return true;}
 if(n.key==='revoke_court_position'){let who=r.resolve(one(n,'recipient').value,c,s,p),type=r.resolve(one(n,'court_position').value,c,s,p);who.posts=who.posts.filter(x=>x!==type);return true;}
 if(n.key==='set_owner'){c.artifact_owner=r.resolve(one(n,'target').value,c,s,p);return true;}
 if(n.key==='release_from_prison'){c.is_imprisoned=false;delete c.jailer;return true;}
 if(n.key==='force_step_down_landed_titles'){
  (s.exileOrder||=[]).push('retire');if(s.failStepDown)return true;
  for(const t of [...c.titles])if(t.tier>=2&&!t.is_noble_family_title&&!t.is_landless_type_title){const heir=t.current_heir||c.top_liege;assert.notEqual(heir,c);t.holder=heir;(heir.titles||=[]).push(t);c.titles=c.titles.filter(x=>x!==t);}
  c.is_landed=false;c.is_landless_ruler=true;return true;
 }
 if(n.key==='create_title_and_vassal_change'){s[one(n,'save_scope_as').value]={};return true;}
 if(n.key==='change_title_holder'){
  const change=r.resolve(one(n,'change').value,c,s,p);
  assert.equal(c,s.wj_ab_imperial_capital,'only the captured imperial county can be transferred explicitly');
  assert(!n.children.some(x=>x.key==='take_baronies'),'the capital grant must not take baron titles');
  assert.equal(r.resolve(one(n,'holder').value,c,s,p),s.wj_ab_successor);
  change.capital=c;
  return true;
 }
 if(n.key==='change_title_holder_include_vassals'){const recipient=r.resolve(one(n,'holder').value,c,s,p),old=c.holder;old.titles=old.titles.filter(t=>t!==c);c.holder=recipient;recipient.titles.push(c);recipient.top_liege=recipient;for(const v of old.vassals||[])if(v!==recipient)v.top_liege=recipient;return true;}
 if(n.key==='change_liege'){c.top_liege=r.resolve(one(n,'liege').value,c,s,p);return true;}
 if(n.key==='end_diarchy'){c.has_active_diarchy=false;return true;}
 if(n.key==='hd_court_release_effect'){c.controllerReleased=true;return true;}
 if(n.key==='destroy_title'){
  const title=r.resolve(n.value,c,s,p);assert.equal(title.holder,c);
  c.titles=c.titles.filter(t=>t!==title);delete title.holder;title.destroyed=true;return true;
 }
 if(n.key==='WJ_rf_refresh_holder')return true;
 if(n.key==='remove_title_law'){c.laws=c.laws.filter(law=>law!==n.value);return true;}
 if(n.key==='change_government'){c.government=n.value;return true;}
 if(n.key==='set_primary_title_to'){c.primary_title=r.resolve(n.value,c,s,p);return true;}
 if(n.key==='set_realm_capital'){c.capital_county=r.resolve(n.value,c,s,p);return true;}
 if(n.key==='set_title_name_dynamic'){c.renamed=true;return true;}
 if(n.key==='set_definitive_form')return true;
 if(n.key==='add_realm_law'){(c.laws||=[]).push(n.value);return true;}
 if(['WJ_mr_end_request','WJ_mr_clear_rank','WJ_title_style_reconcile_realm'].includes(n.key))return true;
 if(n.key==='WJ_peer_end_workflow'){c.peerEnd=(c.peerEnd||0)+1;return true;}
 if(n.key==='becomes_independent'){c.top_liege=c;return true;}
 if(n.key==='resolve_title_and_vassal_change'){
  const change=r.resolve(n.value,c,s,p);
  if(change?.capital){
   const title=change.capital;
   title.holder.titles=title.holder.titles.filter(t=>t!==title);
   title.holder=s.wj_ab_successor;
   title.holder.titles.push(title);
   s.capitalGrants=(s.capitalGrants||0)+1;
  }
  return true;
 }
 if(n.key==='create_landless_adventurer_title_effect'){assert(!c.is_landed,'landed offices must leave before camp creation');(s.exileOrder||=[]).push('camp');if(!s.failCamp)c.is_landless_adventurer=true;return true;}
 if(n.key==='send_interface_toast'){c.toasts=(c.toasts||0)+1;for(const item of n.children||[])if(item.key==='custom_tooltip'&&item.children)r.execute(item.children.filter(x=>x.key!=='text'),c,s,p);return true;}
 if(n.key==='custom_description_no_bullet')return true;
 if(n.key==='invalidate_contract'){c.invalidated=true;return true;}
 if(n.key==='hd_adv_kejiang_end_effect'){delete c.kejiangLord;return true;}
}});
function world(topic=13,action=1){
 const make=name=>({name,vars:{},lists:{},titles:[],positions:[],posts:[],modifiers:[],flags:[],traits:[],spouses:[],reasons:[],banishReasons:[],artifacts:[],governmentFlags:['government_is_celestial'],is_alive:true,is_ai:false,is_adult:true,is_male:true,is_female:false,is_imprisoned:false,is_tributary:false,is_landed:false,gold:100,treasury:0,prestige:1000,influence:1000,merit:3000,legitimacy:500,stress:0,tyranny:0,highest_held_title_tier:3,is_landless_ruler:true,is_landless_adventurer:false});
 const king=make('天子'),author=make('议臣'),target=make('人选'),justice=make('廷尉'),h={holder:king},j={holder:justice};king.emperor=true;king.titles=[h];king.top_liege=king;
 for(const c of [king,author,target,justice]){c['title:h_china']=h;c['title:e_minister_of_justice']=j;c['title:e_WJ_minister_cheng_xiang']={};c.top_liege=king;c.dynasty={};c['court_position_type:favored_minister_court_position']='favored';c['court_position_type:WJ_dasima_court_position']='dasima';c['court_position_type:chief_eunuch_court_position']='eunuch';}
 Object.assign(author,{session:true,current:true,justiceAvailable:true,manager:true,score:2000});
 author.vars={wj_ty_topic:topic,wj_ty_tier:action,wj_ty_target:target,wj_ty_emperor:king,wj_ty_proposer:author};
 king.children=[target];target.father=king;target.mother=make('母');king.consorts=[target];target.primary_spouse=king;target.spouses=[king];king.spouses=[target];king.primary_spouse=target;
 if(action>=3){target.is_female=true;target.is_male=false;}else target.is_female=false;
 if(action===2){target.traits=['SanGong_Taizi'];target.vars.WJ_royal_patron=king;king.vars.WJ_royal_heir=target;king.reasons=[target];}
 if(action===4){target.traits=['SanGong_GongWei_1','adulterer'];king.reasons=[target];}
 if(topic===14){king.reasons=[target];target.modifiers=['WJ_xiaolian_modifier'];target.councilOwner=king;target.positions=['councillor_chancellor'];}
 if(topic>=15){target.is_imprisoned=true;target.jailer=justice;}
 if(topic===16){king.reasons=[target];target.modifiers=['WJ_xiaolian_modifier'];}
 const s={root:author,wj_ty_operator:author,wj_ty_target:target,wj_ty_emperor:king,current_date:0};
 return {king,author,target,justice,s,make};
}
const ready=w=>r.check(triggers[w.author.vars.wj_ty_topic===13?'WJ_ty_royal_ready':'WJ_ty_penalty_ready'].children,w.author,w.s);
const run=w=>r.run(w.author.vars.wj_ty_topic===13?'WJ_ty_royal_submit':'WJ_ty_penalty_submit',w.author,w.s);
// Reuse this native-boundary fixture for targeted checks without running unrelated legacy assertions.
module.exports={r,effects,triggers,values,world,ready,run};
if(require.main!==module)return;
for(const action of [1,2,3,4]){
 const w=world(13,action);
 const courtier=w.make('本朝廷臣'), outsider=w.make('外朝君主');
 courtier.top_liege=courtier;courtier.court_owner=w.author;
 outsider.top_liege=outsider;
 w.king.players=[w.king,w.author,courtier,outsider];
 assert(ready(w),'royal action '+action);run(w);assert.deepEqual(w.author.notices,['granted']);assert.equal(w.author.finished,1);assert(!w.king.vars.wj_ty_royal_authorized_target);
 const event=['SanGong_DianZhang.017','SanGong_DianZhang.018','WJ_harem.002','WJ_harem.004'][action-1];
 for(const player of [w.king,w.author,courtier])assert.deepEqual(player.events,[event],'each player in the court receives exactly one event');
 assert.equal(outsider.events,undefined,'the proclamation stays within the issuing court');
 assert.equal(w.target.traits.includes(action<=2?'SanGong_Taizi':'SanGong_GongWei_1'),action%2===1);
 assert.equal(w.target.gratitude?.get(w.author)==='WJ_ty_recommended_gratitude',action%2===1,'only actual investiture creates gratitude');
 assert.equal(w.target.gratitude?.get(w.author)==='WJ_ty_proposal_grievance',action%2===0,'actual royal deposition resents its named proposer');
 if(action===1){assert.equal(w.king.vars.WJ_royal_heir,w.target);assert.equal(w.king.legitimacy,700);}
 if(action===2){assert.equal(w.king.prestige,1000);assert.equal(w.king.influence,1000);assert.equal(w.king.stress,50);assert.equal(w.king.tyranny,20);assert.equal(w.target.prestige,700);}
 if(action===3)assert.equal(w.king.primary_spouse,w.target);
 if(action===4)assert(!w.target.spouses.includes(w.king));
 const done=w.author.finished;run(w);assert.equal(w.author.finished,done,'repeat submit is inert');
}
for(const action of [2,4]){const w=world(13,action);w.king.reasons=[];assert(!ready(w),'deposition needs a real crime');run(w);assert(!w.author.notices);}
for(const mutate of [w=>{w.author.current=false;},w=>{w.target.top_liege=w.target;},w=>{w.target.is_alive=false;},w=>{w.author.vars.wj_ty_memorial=1;}]){const w=world();mutate(w);assert(!ready(w));}
for(const kind of ['manager','score']){const w=world();w.author[kind]=kind==='manager'?false:0;run(w);assert(!w.target.traits.includes('SanGong_Taizi'));assert.equal(w.author.notices[0],kind==='manager'?'manager_refused':'refused');}
for(const modifiers of [[],['WJ_maocai_modifier'],['WJ_bizhao_modifier','WJ_xiaolian_modifier']]){
 const w=world(14);w.target.modifiers=[...modifiers];run(w);assert.deepEqual(w.target.removed||[],modifiers);
}
{const w=world(14);run(w);assert.equal(w.target.merit,3000);assert(w.target.modifiers.includes('WJ_ty_disbarred_modifier'));assert(!w.target.modifiers.includes('WJ_xiaolian_modifier'));assert(w.target.localRetired);assert(!w.target.councilOwner);assert.deepEqual(w.author.notices,['granted']);}
{const w=world(14);w.author.is_ai=true;w.target.positions=['WJ_minister_cheng_xiang'];assert(!ready(w),'AI cannot dismiss a chancellor through disbarment');w.author.is_ai=false;assert(ready(w));}
{const w=world(14);w.king.reasons=[];assert(!ready(w),'disbarment keeps its crime gate');}
for(const amount of [100,-20]){const w=world(15);w.target.gold=amount;const a={vars:{},artifact_owner:w.target},protectedA={vars:{artifact_prevent_transfer:1},artifact_owner:w.target},seal={vars:{han_artifact_imperial_seal:1},artifact_owner:w.target};w.target.artifacts=[a,protectedA,seal];run(w);assert(Object.hasOwn(w.target.vars,'wj_gs_confiscation_done'));assert.equal(w.king.treasury||0,Math.max(0,amount));assert.equal(w.king.gold,100);assert.equal(w.target.gold,Math.min(0,amount));assert.equal(a.artifact_owner,w.king);assert.equal(protectedA.artifact_owner,w.target);assert.equal(seal.artifact_owner,w.target);assert.deepEqual(w.author.notices,['granted']);}
for(const topic of [15,16]){const w=world(topic);delete w.target.jailer;assert(!ready(w),'public custody required');}
{const w=world(16);run(w);assert(w.target.is_landless_adventurer);assert.equal(w.target.top_liege,w.target);assert(!w.target.is_imprisoned);assert.equal(w.target.gold,100);assert.deepEqual(w.author.notices,['granted']);}
{const w=world(16);w.target.dynasty=w.king.dynasty;assert(!ready(w),'royal family exile protection');}
for(const fails of [false,true]){
 const w=world(16);w.target.titles=[{tier:4,is_noble_family_title:false,vars:{wj_rf_rank:2}}];w.target.is_landed=true;w.target.posts=['dasima'];w.target.courtEmployers=[w.king];w.s.failForfeit=fails;
 assert(ready(w));run(w);
 assert.deepEqual(w.s.exileOrder,fails?['forfeit']:['forfeit','retire','camp']);
 assert.equal(w.target.posts.includes('dasima'),fails);
 assert.equal(w.target.is_imprisoned,fails);
}
{const w=world(16),office=w.target['title:e_WJ_minister_cheng_xiang'];Object.assign(office,{tier:5,is_noble_family_title:false});office['title:e_WJ_minister_cheng_xiang']=office;w.target.titles=[office];assert(!ready(w),'an actual chancellor title bars exile before dismissal even when its council seat is empty');}
// Old Han writes are inert without a matching case; foreign courts retain their source effects.
for(const action of [1,2,3,4]){const w=world(13,action),id=action===1?'WJ_royal_install_prince_effect':action===2?'WJ_royal_depose_prince_effect':action===3?'WJ_harem_crown_effect':'WJ_harem_depose_effect';w.s.taizi=w.s.huanghou=w.target;r.run(id,w.king,w.s);assert(!w.king.events);}
// Real numeric and portfolio definitions, not a second table in the implementation.
for(const [topic,action,threshold]of [[13,1,650],[13,2,750],[13,3,650],[13,4,750],[14,1,750],[15,1,750],[16,1,750]]){const w=world(topic,action);assert.equal(r.number(values.WJ_ty_threshold,w.author,w.s),threshold);assert.equal(r.number(values.WJ_ty_manager_index,w.author,w.s),topic===14?2:topic>=15?4:5);}
for(const action of [1,2,3,4]){const w=world(13,action);w.author.is_ai=true;w.author.seat=true;w.author.portfolio=5;w.author.vars.wj_ty_new_ai=1;w.author.rivals=[w.target];r.run('WJ_ty_royal_ai_consider',w.author,w.s);assert.deepEqual(w.author.notices,['granted'],'AI selects and dispatches royal action '+action);assert(w.author.lobbyAttempts>0);assert(w.author.closed);}
for(const [action,choose] of [[1,'WJ_ty_royal_ai_choose_heir'],[3,'WJ_ty_royal_ai_choose_empress']]){
 const w=world(13,action);Object.assign(w.author,{is_ai:true,seat:true,portfolio:5,score:250});
 r.run('WJ_ty_royal_ai_fill',w.author,w.s,{CHOOSE:choose});
 const grantedTrait=action===1?'SanGong_Taizi':'SanGong_GongWei_1';
 assert.deepEqual(w.author.notices,['granted']);assert(w.target.traits.includes(grantedTrait));
 for(const [score,manager] of [[249,true],[250,false]]){
  const refused=world(13,action);Object.assign(refused.author,{is_ai:true,seat:true,portfolio:5,score,manager});
  r.run('WJ_ty_royal_ai_fill',refused.author,refused.s,{CHOOSE:choose});
  assert(!refused.target.traits.includes(grantedTrait));assert(refused.author.closed);
 }
}
for(const topic of [14,15,16]){const w=world(topic);w.author.is_ai=true;w.author.seat=true;w.author.portfolio=topic===14?2:4;w.author.vars.wj_ty_new_ai=1;w.target.rivals=[w.author];w.target.traits.push('WJ_ty_infamy_6');w.author.rivals=[w.target];w.king.banishReasons=[w.target];w.king.vassals=topic===14?[w.target]:[];w.justice.prisoners=topic===14?[]:[w.target];r.run('WJ_ty_penalty_ai_consider',w.author,w.s,{TOPIC:topic,SEAT:w.author.portfolio});assert.deepEqual(w.author.notices,['granted'],'AI selects and dispatches penalty '+topic);assert(w.author.closed);}
{const w=world();w.author.is_ai=true;w.author.seat=true;w.author.portfolio=4;w.author.vars.wj_ty_new_ai=1;r.run('WJ_ty_royal_ai_consider',w.author,w.s);assert(!w.author.notices,'a non-supervising ordinary seat does not consider royal matters');}
for(const f of ['common/scripted_effects/WJ_ty_official_matters_effects.txt','common/scripted_effects/WJ_ty_justice_effects.txt','common/scripted_triggers/WJ_ty_official_matters_triggers.txt','common/scripted_triggers/WJ_ty_justice_triggers.txt'])parse(read(f));
console.log('PASS royal four actions, actual emperor/family, source authorization, true-start exception, actual consequences/no duplicate fee, disbar/native office exits, confiscation/debt/protected artifacts, custody/exile, refusal/revalidation and thresholds. Native engine rendering, title creation and natural AI timing NOT_RUN.');

for(const action of [1,3]){
 const w=world(13,action);w.king.flags.push(action===1?'wj_ty_prince_initializing':'wj_ty_royal_initializing');
 w.s.taizi=w.s.huanghou=w.target;r.run(action===1?'WJ_royal_install_prince_effect':'WJ_harem_crown_effect',w.king,w.s);
 assert(w.target.traits.includes(action===1?'SanGong_Taizi':'SanGong_GongWei_1'),'true start initialization stays supported');
}
for(const f of ['gui/WJ_baiguan_people.gui','gui/WJ_royal_pages.gui','gui/hd_royal_secondary.gui']){
 const s=read(f);for(const id of ['CeLi_taizi_interaction','FeiChu_taizi_interaction','SanGong_CeliHuanghou_interaction','SanGong_divorce_character_interaction'])
 assert(!s.includes("OpenPlayerInteraction('"+id+"')"),'Han UI must use the deliberate route: '+f);
}
const royal=defs('common/character_interactions/WJ_tianjia_royal_interactions.txt'),harem=defs('common/character_interactions/WJ_harem_interactions.txt');
const legacy=[royal.CeLi_taizi_interaction,royal.FeiChu_taizi_interaction,harem.SanGong_CeliHuanghou_interaction,harem.SanGong_divorce_character_interaction];
for(const [index,interaction] of legacy.entries()){
 const action=index+1,w=world(13,action), s={...w.s,actor:w.king,recipient:w.target};
 const isShown=one(interaction,'is_shown').children;
 assert(!interaction.children.some(node=>node.key==='hidden'),'legacy interaction must be visible outside Han');
 assert(!r.check(isShown,w.king,s),'Han cannot use a direct royal interaction');
 w.king.titles=[];if(action===2)w.target.traits=['WJ_independent_crown_heir'];
 assert(r.check(isShown,w.king,s),'an independent emperor sees the real character action');
 w.king.emperor=false;
 assert(!r.check(isShown,w.king,s),'non-emperors cannot use the action');
 w.king.emperor=true;
 if(action===2||action===4){
  assert(r.check(one(interaction,'is_valid_showing_failures_only').children,w.king,s));
  w.king.reasons=[];
  assert(!r.check(one(interaction,'is_valid_showing_failures_only').children,w.king,s));
 }
}
const royalGui=defs('common/scripted_guis/WJ_ty_official_matters_guis.txt');
const directIds=['CeLi_taizi_interaction','FeiChu_taizi_interaction','SanGong_CeliHuanghou_interaction','SanGong_divorce_character_interaction'];
for(const [index,id] of directIds.entries()){
 const action=index+1,w=world(13,action),s={...w.s,root:w.king,actor:w.king,recipient:w.target};
 w.king.titles=[];if(action===2)w.target.traits=['WJ_independent_crown_heir'];
 w.king.players=[w.king,w.author];
 const gui=royalGui['WJ_ty_royal_ui_'+action];
 for(const branch of ['is_valid','effect'])assert(JSON.stringify(one(gui,branch)).includes(id),'native court has a matching validated GUI route');
 r.execute(one(legacy[index],'on_accept').children,w.king,s);
 if(action===1){
  assert.deepEqual(w.king.events,['SanGong_DianZhang.016']);
  const investiture=defs('events/WJ_tianjia_prince_events.txt')['SanGong_DianZhang.016'];
  const confirm=investiture.children.find(n=>n.key==='option');
  r.execute(confirm.children.filter(n=>n.key!=='name'),w.king,s);
  assert.equal(w.king.vars.WJ_royal_heir,w.target);
 }
 assert.equal(w.target.traits.includes(action<=2?'WJ_independent_crown_heir':'SanGong_GongWei_1'),action%2===1);
 assert(!w.author.notices,'independent source action does not submit a Han case');
 assert.equal(w.author.events.length,1,'the resulting ceremony still reaches court players');
}
console.log('PASS independent direct investiture and deposition, matching GUI route, and Han court-wide proclamations without duplicates.');

// Ordinary Han succession is a vote followed by the existing live native handover, never a second political petition.
function succession(topic=17){
 const w=world(topic),h=w.king['title:h_china'];
 Object.assign(h,{vars:{},tier:6,is_noble_family_title:false,is_landless_type_title:true,tgp_is_minister_title:false});
 w.king.primary_title=h;w.king.highest_held_title_tier=6;w.king.diarchy='grand_secretariat';w.king.diarch=w.author;w.king.diarchy_swing=75;w.king.age=8;w.king.has_active_diarchy=true;w.king.laws=['celestial_bureaucracy_3','WJ_qin_succession_law'];w.king.capital_county={tier:2,holder:w.king};w.king.titles.push(w.king.capital_county);w.king.vassals=[w.author,w.target,w.justice];
 if(topic===17)w.king.puppeteer=w.author;
 w.king.house={house_head:w.king};w.target.house={house_head:w.target};
 w.target.dynasty=w.king.dynasty;w.king.dynasty.vars={};w.target.emperor=false;w.target.is_imprisoned=false;delete w.target.jailer;w.target.capital_county={name:'封国'};w.target.titles=[];
 w.fief={name:'旧封国',vars:{wj_rf_rank:2},tier:5,is_noble_family_title:false,is_landless_type_title:false,tgp_is_minister_title:false,holder:w.target};
 w.chancellery={holder:topic===18?w.target:undefined};
 for(const who of [w.king,w.author,w.target])who['title:e_WJ_minister_cheng_xiang']=w.chancellery;
 {
  const situ={holder:w.author};
  for(const person of [w.target,w.author,w.king])person['title:e_minister_chancellor']=situ;
  w.author.titles.push(situ);
  w.author.liege=w.king;
  w.king['cp:councillor_chancellor']=w.author;
 }
 if(topic===18){
  // Native finishes the transfer with the same office holder but an empty new seat.
  w.target.titles=[w.fief,w.chancellery];
  w.target.flags=['wj_ty_nine_received'];
 }
 return w;
}
{
 const trigger=one(defs('events/diarchy_events/diarchy_events.txt')['diarchy.0021'],'trigger');
 const w=succession(18);
 const shows=c=>r.check(trigger.children,c,{root:c});
 w.king.diarch=w.author;
 w.target.liege=w.king;
 assert(shows(w.author),'the serving director gets his usual appointment event');
 assert(!shows(w.target),'a queued appointment for a character who lost the position is stale');
 w.king.diarch=w.target;
 w.target.flags.push('wj_qin_enthronement_nominee');
 assert(!shows(w.target),'native callbacks during accession must not notify the incoming Han emperor');
 w.target.flags.pop();
 w.target.titles.push(w.king['title:h_china']);
 assert(!shows(w.target),'a queued appointment must not notify the reigning Han emperor');
}
function recordOffer(character,scopes){
 const offer=abdicationEvents['WJ_ab.1'];
 assert(r.check(one(offer,'trigger').children,character,scopes));
 r.execute(one(offer,'immediate').children,character,scopes);
}
function beginSucc(w){const event=defs('events/WJ_ty_peerage_events.txt')['WJ_ty_peerage.4'];w.successorScopes={root:w.target,current_date:0};r.execute(one(event,'immediate').children,w.target,w.successorScopes);}
{
 const {fief,target,author}=succession(18);
 const otherFief={};
 const capital={vars:{wj_rf_capital_of:otherFief},laws:['noble_family_succession_law']};
 fief.title_capital_county=capital;
 r.run('WJ_rf_dissolve_title',fief,{root:author,expected:author},{HOLDER:'scope:expected'});
 assert.equal(fief.holder,target,'a stale holder cannot dissolve a fief');
 r.run('WJ_rf_dissolve_title',fief,{root:target,expected:target},{HOLDER:'scope:expected'});
 assert.equal(fief.holder,undefined);
 assert.equal(capital.vars.wj_rf_capital_of,otherFief,'a different fief keeps its capital marker');
 assert.deepEqual(capital.laws,['noble_family_succession_law']);
}
const history218=defs('common/scripted_effects/zz_hd_218_history_effects.txt');
const historicalHandoff=one(history218.hd_sg218_shouchan_effect_after_ritual,'if');
const historicalFief=one(historicalHandoff,'title:e_hd218_wei');
assert.equal(one(one(historicalFief,'WJ_rf_dissolve_title'),'HOLDER').value,'scope:hd_sg218_wei_last_holder');
const historyHooks=defs('common/on_action/zz_hd_218_history_on_actions.txt');
assert.ok(one(historyHooks.on_title_destroyed,'on_actions').children.some(n=>n.key==='hd_sg218_track_wei_title_loss'));
assert.equal(one(one(historyHooks.hd_sg218_track_wei_title_loss,'trigger'),'scope:landed_title').value,'title:e_hd218_wei');
assert.equal(one(one(historyHooks.hd_sg218_track_wei_title_loss,'effect'),'set_global_variable').value,'hd_sg218_wei_destroyed');
const successionReady=w=>r.check(triggers.WJ_ty_succession_ready.children,w.author,w.s);
const fileSucc=w=>r.run('WJ_ty_succession_submit',w.author,w.s);
for(const [topic,priorFief,otherCapitalHeir] of [[17,'none'],[17,'none',true],[18,'regular'],[18,'none'],[18,'wei'],[18,'regular',true]]){
 const w=succession(topic);
 const capitalHeir=otherCapitalHeir?w.justice:w.target;
 const imperialCapital=w.king.capital_county;
 imperialCapital.current_heir=capitalHeir;
 const outsideCounty={tier:2,holder:w.king,current_heir:w.justice,is_landless_type_title:false,is_noble_family_title:false};
 w.king.titles.push(outsideCounty);
 const wei=priorFief==='wei'?w.fief:{holder:w.author};
 w.target['title:e_hd218_wei']=wei;
 if(topic===18&&priorFief==='none')w.target.titles=[w.chancellery];
 const capital={vars:{wj_rf_capital_of:w.fief},laws:['noble_family_succession_law','other_law']};
 w.fief.title_capital_county=capital;
 const outsideCapital={vars:{wj_rf_capital_of:wei},laws:['noble_family_succession_law']};
 if(wei!==w.fief)wei.title_capital_county=outsideCapital;
 w.target.protectedHolder=true;
 w.target.appointment_timeout_days=237;
 assert(successionReady(w),'succession topic '+topic);fileSucc(w);
 assert.equal(w.king['title:h_china'].holder,w.king,'a vote only queues the proper successor-rooted entry');
 assert.equal(w.target.vars.wj_ty_succ_author,w.author);beginSucc(w);
 if(topic===17){
  assert.equal(w.king['title:h_china'].holder,w.target);assert.equal(w.target.government,'celestial_government');assert.equal(w.target.legitimacy,500,'deposing is not a ceremonial abdication reward');assert(!w.king['title:h_china'].renamed);assert(w.author.scheduled.some(event=>event.id==='WJ_ty_peerage.8'&&event.days==='1'));assert.equal(w.successorScopes.wj_ty_depose_restored_swing,95);assert.equal(w.successorScopes.wj_restore_control,true); // The next-day appointment and seal are exercised in fief_qin_succession.
  assert(!w.successorScopes.caseNotices,'imperial succession is announced after the former emperor is placed');
  assert(w.target.events.includes('WJ_ab.4'));assert(!w.target.events.includes('WJ_ab.1'));
 }else{
  assert.equal(w.king['title:h_china'].holder,w.king);
  assert(!w.successorScopes.caseNotices, 'the first offer waits for the scripted GUI to return');
  recordOffer(w.target,w.successorScopes);
  assert.deepEqual(w.successorScopes.caseNotices.map(x=>x.result),['ritual_started']);
  assert(w.target.events.includes('WJ_ab.1'));assert(!w.target.prestigeChanged);assert.equal(w.target.legitimacy,500);
  for(let i=0;i<3;i++)r.run('WJ_ab_decline',w.target,w.successorScopes);
  const accept=abdicationEvents['WJ_ab.3'].children.find(x=>x.key==='option');
  r.execute(accept.children.filter(x=>x.key!=='name'),w.target,w.successorScopes);
  assert.equal(w.king['title:h_china'].holder,w.target);assert.equal(w.target.legitimacy,4500);assert(w.king['title:h_china'].renamed);
  assert.equal(w.author.liege,w.target,'the sitting Situ remains a direct subject of the new emperor'); // Native council reassignment is outside this title-transfer fixture.
  assert(w.target['title:e_minister_chancellor'].holder===w.author,'restoring the seat does not transfer the office title');
  assert(w.target['cp:WJ_minister_cheng_xiang']!==w.target,'the new emperor cannot sit as his own chancellor');
  assert.equal(!!w.fief.destroyed,priorFief!=='none');
  assert.equal(!!wei.destroyed,priorFief==='wei');
  if(priorFief!=='none'){
   assert.deepEqual(capital.laws,['other_law'],'clear only the former fief capital law');
   assert(!Object.hasOwn(capital.vars,'wj_rf_capital_of'));
   assert(!Object.hasOwn(w.fief.vars,'wj_rf_rank'));
  }
  if(wei!==w.fief)assert.deepEqual(outsideCapital.laws,['noble_family_succession_law']);
  assert.deepEqual(w.successorScopes.caseNotices.map(x=>x.result),['ritual_started']);
 }
 assert.equal(w.target.cabinetChecks,1,'one next-day check for the new ruler');
 assert.equal(outsideCounty.holder,w.justice,'the county follows its own native inheritance');
 assert.equal(imperialCapital.holder===w.target,true,'the new emperor must hold the old imperial county');
 assert.equal(w.target.capital_county===imperialCapital,true,'set the capital after the county transfer');
 assert.equal(w.successorScopes.capitalGrants||0,otherCapitalHeir?1:0,'grant the county once only when needed');
 assert.equal(w.target.appointment_timeout_days,237,'temporarily lifted refusal is restored exactly');
 assert.equal(w.king['title:h_china'].nomineeInvestment,0,'the temporary boost is removed after a successful handoff');
 assert.equal(w.king.top_liege,w.target);assert(w.target.vars.wj_ab_placement);
 assert.equal(w.target.vars.wj_peer_target,w.king);assert.equal(w.target.vars.wj_peer_crown,w.target);
 const before=w.target.legitimacy;r.run('WJ_ab_transfer',w.target,w.successorScopes);assert.equal(w.target.legitimacy,before,'no repeated transfer/reward');
 const outsider={top_liege:{},events:[]};
 w.target.players=[w.target,w.king,w.author,outsider];
 const finish=defs('common/scripted_effects/WJ_peerage_effects.txt').WJ_peer_finish_grant;
 const placement=finish.children.find(n=>n.children?.some(x=>x.key==='WJ_ty_succession_completed'));
 assert(placement);
 r.execute([placement],w.target,w.successorScopes);
 const proclamation=topic===17?'WJ_ty_peerage.11':'WJ_ty_peerage.7';
 if(topic===18)assert.equal(w.successorScopes.caseNotices.at(-1).result,'abdicated');
 for(const who of [w.target,w.king,w.author]){
  assert.equal(who.events.filter(id=>id===proclamation).length,1);
  assert.equal(who.proclamationScopes.successor,w.target);
  assert.equal(who.proclamationScopes.predecessor,w.king);
  assert.equal(who.proclamationScopes.kind,topic===17?1:2);
 }
 assert.deepEqual(outsider.events,[]);
 r.execute([placement],w.target,w.successorScopes);
 assert.equal(w.king.events.filter(id=>id===proclamation).length,1);
 assert(!w.target.vars.wj_ty_succ_kind);assert(!w.king.vars.wj_ab_successor);
}
// Event localization reads saved names directly, without the script-only scope prefix.
for(const file of [
 'localization/simp_chinese/WJ_ty_official_matters_l_simp_chinese.yml',
 'localization/english/zz_hd_english_completion_events_l_english.yml',
]){
 const lines=read(file).split(/\r?\n/);
 for(const kind of ['replacement','abdication']){
  const key='WJ_ty_succession_proclaimed_'+kind+'_desc';
  const line=lines.find(text=>text.trimStart().startsWith(key+':'));
  assert(line,key+' must have a translation');
  assert(line.includes(kind==='replacement'?'[wj_ab_successor.GetFirstName]':'[wj_ty_target.GetShortUIName]'),key+' must display the successor');
  assert(line.includes(kind==='replacement'?'[wj_ab_old_emperor.GetFirstName]':'[wj_ty_emperor.GetFirstName]'),key+' must display the former emperor');
  assert(!line.includes('[scope:'),key+' must use localization syntax');
 }
}
{
 const w=succession();const throne=w.king['title:h_china'];throne.rejectNominee=true;
 fileSucc(w);beginSucc(w);
 assert.equal(throne.holder,w.king,'an unconfirmed nominee cannot cause deposition');
 assert(!w.target.cabinetChecks,'failed handoff cannot schedule seat restoration');
 assert.equal(throne.nomineeInvestment,0,'a failed handoff rolls back the native investment');
 assert(!throne.vars.wj_qin_nominee);assert(!w.target.flags.includes('wj_qin_enthronement_nominee'));
 assert(!w.target.vars.wj_ab_placement);assert(w.king.has_active_diarchy);
 assert.deepEqual(w.successorScopes.caseNotices.map(n=>n.result),['incomplete']);
}
for(const tier of [0,1,2,3]){
 const w=succession();w.king.laws=['celestial_bureaucracy_'+tier];
 for(const age of [15,16,45]){
  w.king.age=age;assert(successionReady(w),'otherwise eligible emperor at age '+age+' and authority '+tier);
 }
}
for(const mutation of [w=>delete w.king.puppeteer,w=>w.king.puppeteer=w.justice,w=>w.king.diarch=w.justice]){
 const w=succession();mutation(w);assert(successionReady(w));fileSucc(w);
 assert.equal(w.target.vars.wj_ty_succ_operator,w.king.diarch,'the current supervisor handles transfer');
 assert.equal(w.target.vars.wj_ty_succ_author,w.author,'the sponsor stays distinct');
}
for(const mutation of [w=>delete w.king.diarch,w=>w.target.dynasty={},w=>w.target.top_liege=w.target,w=>w.target.is_imprisoned=true,w=>w.author.vars.wj_ty_memorial=1]){
 const w=succession();mutation(w);assert(!successionReady(w));fileSucc(w);assert(!w.target.vars.wj_ty_succ_kind);
}
{
 const w=succession();
 const gui=defs('common/scripted_guis/WJ_ty_official_matters_guis.txt').WJ_ty_gui_succession_17;
 const valid=()=>r.check(one(gui,'is_valid').children,w.author,w.s);
 w.king.age=45;assert(valid());
 w.king.puppeteer=w.justice;assert(valid());
 w.king.puppeteer=w.author;w.king.diarch=w.justice;assert(valid());
 const catalogLines=read('localization/simp_chinese/WJ_tingyi_l_simp_chinese.yml').split('\n');
 const catalog=catalogLines.find(line=>line.includes('WJ_ty_catalog_TY25_desc:'));
 assert(catalogLines.some(line=>line.includes('WJ_ty_catalog_note_TY25:0 "廷议 · 1000"')));
 assert(!catalogLines.some(line=>line.includes('WJ_ty_catalog_TY25_blocked_tt:')));
 const inForce=defs('common/scripted_triggers/WJ_ty_official_matters_triggers.txt');
 const deposeText=read('localization/simp_chinese/WJ_ty_official_matters_l_simp_chinese.yml');
 const checks = [inForce.WJ_ty_depose_emperor_valid,inForce.WJ_ty_pinned_succession_allowed];
 for(const key of ['need_crown','need_regent','wait_for_placement','need_session','need_seat','need_candidate']){
  const name='WJ_ty_depose_'+key;
  assert(checks.some(node=>JSON.stringify(node).includes(name)),name);
  assert(deposeText.split('\n').some(line=>line.includes(name+':0 ')),name);
 }
 const buttons=read('gui/WJ_tingyi.gui').split('\n').filter(line=>line.startsWith('WJ_ty_button =')&&line.includes('text = WJ_ty_catalog_TY25 '));
 assert.equal(buttons.length,2);
 for(const button of buttons){
  assert(button.includes("Localize('WJ_ty_catalog_TY25')|T][AddLine("));
  assert(button.includes("Localize('WJ_ty_hint_succession_17'), GetScriptedGui('WJ_ty_gui_succession_17').IsValidTooltip("));
  assert(!button.includes(".BuildTooltip("));
 }
 for(const key of ['WJ_ty_succ_depose_puppet','WJ_ty_succ_depose_regent','WJ_ty_succ_same_dynasty']) assert(catalog.includes('$'+key+'$'));
 assert(!catalog.includes('crown_authority'));
}
{
 const w=succession();w.king.age=15;fileSucc(w);
 assert.equal(w.target.vars.wj_ty_succ_operator,w.author);
 w.king.age=16;beginSucc(w);
 assert.equal(w.king['title:h_china'].holder,w.target,'a birthday does not invalidate an approved deposition');
}
{
 const w=succession();fileSucc(w);w.king.puppeteer=w.justice;beginSucc(w);
 assert.equal(w.king['title:h_china'].holder,w.target,'a changed puppet relationship cannot veto an approved case');
}
for(const key of ['diarch']){
 const w=succession();fileSucc(w);assert.equal(w.target.vars.wj_ty_succ_operator,w.author);
 w.king[key]=w.justice;beginSucc(w);
 assert.equal(w.king['title:h_china'].holder,w.king,'approval lapses after a change of '+key);
 assert.equal(w.successorScopes.caseNotices.at(-1).result,'incomplete');
 assert(!w.target.vars.wj_ty_succ_operator);
}
for(const [score,manager,passed] of [[999,true,false],[1000,false,false],[1000,true,true]]){
 const w=succession();Object.assign(w.author,{score,manager});fileSucc(w);
 assert.equal(!!w.target.vars.wj_ty_succ_kind,passed,'deposition score '+score+', chair '+manager);
 assert.equal(w.king['title:h_china'].holder,w.king);
}
{const w=succession(18);w.target.titles=[];assert(successionReady(w),'the Han court recognizes the completed Nine Bestowments');w.target.vars.wj_ty_nine_rite_stage=2;assert(!successionReady(w),'unfinished rites cannot enter the formal abdication');}
{
 const w=succession(18);w.target.is_ai=true;
 const ownCourtier={is_alive:true,is_adult:true,is_female:false,is_imprisoned:false};
 w.target.courtiers=[ownCourtier];
 w.king.vassals=[{is_alive:true,is_female:false,is_imprisoned:false,minister:true}];
 fileSucc(w);beginSucc(w);
 assert.equal(w.target.vars.wj_ab_advisor,ownCourtier,'the applicant’s own court takes precedence over the old court');
 recordOffer(w.target,w.successorScopes);
 for(let round=2;round<=3;round++){
  r.run('WJ_ab_decline',w.target,w.successorScopes);
  assert.equal(w.target.vars.wj_ab_round,round);
  recordOffer(w.target,w.successorScopes);
 }
 assert.deepEqual(w.successorScopes.caseNotices.map(x=>x.result),['ritual_started','ritual_second','ritual_third']);
 assert.equal(w.king['title:h_china'].holder,w.king,'three offer receipts do not transfer the throne');
}
for(const [declines, expectedReward] of [[0,-1000],[1,1000],[2,3000],[3,4000]]){
 const w=succession(18);
 w.author.titles=[{...w.fief,holder:w.author}];w.author.house={house_head:w.author};w.author.dynasty.vars={};w.author.capital_county={name:'封国'};
 w.target=w.author;w.author.vars.wj_ty_target=w.author;
 w.chancellery.holder=w.author;w.author.titles.push(w.chancellery);w.author.flags.push('wj_ty_nine_received');
 const minister={is_alive:true,is_female:false,is_imprisoned:false,minister:true};
 w.king.vassals.push(minister);
 fileSucc(w);beginSucc(w);
 const crown=w.king['title:h_china'];
 const offer=abdicationEvents['WJ_ab.1'];
 const advice=abdicationEvents['WJ_ab.2'];
 const final=abdicationEvents['WJ_ab.3'];
 const options=offer.children.filter(n=>n.key==='option');
 assert.deepEqual(options.map(n=>one(n,'name').value),['WJ_ab.accept','WJ_ab.decline']);
 const accept=options[0];
 const insist=advice.children.find(n=>n.key==='option'&&one(n,'name').value==='WJ_ab.insist');
 const portrait=one(advice,'right_portrait');
 assert.equal(w.target.vars.wj_ab_advisor,minister);
 assert(r.check(one(portrait,'trigger').children,minister,{...w.successorScopes,root:w.target}),'portrait trigger starts from the adviser');
 for(let round=0;round<declines;round++){
  recordOffer(w.target,w.successorScopes);
  assert.equal(crown.holder,w.king);
  r.run('WJ_ab_decline',w.target,w.successorScopes);
 }
 if(declines<3){
  recordOffer(w.target,w.successorScopes);
  r.execute(accept.children.filter(n=>!['name','ai_chance'].includes(n.key)),w.target,w.successorScopes);
  if(declines<2){
   assert(w.target.events.includes('WJ_ab.2'),'early acceptance opens the existing remonstration event');
   assert.equal(crown.holder,w.king,'opening remonstration does not transfer the throne');
   assert.deepEqual(advice.children.filter(n=>n.key==='option').map(n=>one(n,'name').value),['WJ_ab.insist','WJ_ab.accept_advice']);
   r.execute(insist.children.filter(n=>!['name','ai_chance'].includes(n.key)),w.target,w.successorScopes);
  }
 }else{
  assert(r.check(one(final,'trigger').children,w.target,w.successorScopes));
  const finalOption=one(final,'option');
  assert.equal(one(finalOption,'custom_tooltip').value,'WJ_ab.final_accept_tt');
  r.execute(finalOption.children.filter(n=>n.key!=='name'),w.target,w.successorScopes);
 }
 assert.equal(crown.holder,w.author);
 assert.equal(w.target.legitimacy,500+expectedReward,'the original award depends on actual refusals and early acceptance');
 assert.equal(crown.nomineeInvestment,0,'native investment does not remain after handover');
 const awarded=w.target.legitimacy;
 r.run('WJ_ab_transfer',w.target,w.successorScopes);
 assert.equal(w.target.legitimacy,awarded,'replaying the final effect cannot award twice');
}
{
 const w=succession(18);fileSucc(w);beginSucc(w);
 const accept=abdicationEvents['WJ_ab.1'].children.find(n=>n.key==='option'&&one(n,'name').value==='WJ_ab.accept');
 const declineAdvice=abdicationEvents['WJ_ab.2'].children.find(n=>n.key==='option'&&one(n,'name').value==='WJ_ab.accept_advice');
 r.execute(accept.children.filter(n=>!['name','ai_chance'].includes(n.key)),w.target,w.successorScopes);
 assert.equal(w.target.vars.wj_ab_declines,0);
 r.execute(declineAdvice.children.filter(n=>!['name','ai_chance'].includes(n.key)),w.target,w.successorScopes);
 assert.equal(w.target.vars.wj_ab_declines,1,'accepting counsel counts one real refusal');
 assert.equal(w.target.vars.wj_ab_round,2);
 assert.equal(w.king['title:h_china'].holder,w.king);
}
{const w=succession(18);fileSucc(w);beginSucc(w);w.target.flags=w.target.flags.filter(flag=>flag!=='wj_ty_nine_received');r.run('WJ_ab_transfer',w.target,w.successorScopes);assert.equal(w.king['title:h_china'].holder,w.king,'losing the Han qualification during the ritual aborts');assert(!w.target.vars.wj_ty_succ_kind);}
{const w=succession(18);r.run('WJ_ab_begin',w.target,{root:w.target});assert(!w.target.vars.wj_ab_emperor,'an old Han political/puppet callback cannot skip deliberation');}
for(const [topic,expected]of [[17,1000],[18,1050]]){const w=succession(topic);values.WJ_ty_max=1100;assert.equal(r.number(values.WJ_ty_threshold,w.author,w.s),expected);}
values.WJ_ty_max=1250;{const w=succession(18);assert.equal(r.number(values.WJ_ty_threshold,w.author,w.s),1200,'threshold follows the actual court maximum');}
console.log('PASS successor-rooted live deposition/abdication, nominee distinct from proposer, deposition across ages and crown authority tiers, no public/legacy bypass, refusal, stale rite qualification, original three declines and actual retirement/reward, dynamic threshold. Engine title/court/regency transactions NOT_RUN.');

for(const mode of ['self','nominate','depose','wrong-portfolio']){
 const w=succession(mode==='depose'?17:18);w.author.is_ai=true;w.author.seat=true;w.author.portfolio=mode==='wrong-portfolio'?5:1;w.author.traits.push('ambitious');w.author.vars.wj_ty_new_ai=1;w.author.vars.wj_ty_seat_1=w.author;w.target.friends=[w.author];
 if(mode==='self'){
  w.chancellery.holder=w.author;
  w.author.titles=[w.chancellery];
  w.author.flags=['wj_ty_nine_received'];
  w.author.traits=[];
 }
 if(mode==='depose')w.king.age=45;
 r.run('WJ_ty_succession_ai_consider',w.author,w.s);
 if(mode==='wrong-portfolio')assert(!w.target.vars.wj_ty_succ_kind);
 else {const who=mode==='self'?w.author:w.target;assert.equal(who.vars.wj_ty_succ_kind,mode==='depose'?1:2);assert.equal(who.vars.wj_ty_succ_author,w.author);assert(who.events.includes('WJ_ty_peerage.4'));assert(w.author.closed);}
}
console.log('PASS bounded succession AI self/nomination/deposition and off-portfolio rejection use the same vote and cached successor.');
