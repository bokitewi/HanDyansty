'use strict';
// Run the filing, offer and grant checks with the same definitions the court uses.
const assert = require('node:assert/strict');
const {read,parse,byName,runner}=require('./helpers/ck3_effect_harness');
const load=(from,names)=>Object.assign({},...names.map(n=>byName(parse(read('common/'+from+'/WJ_'+n+'.txt')))));
const effects=load('scripted_effects',['gs_effects','ty_peerage_effects','ty_peerage_land_effects']);
const triggers=load('scripted_triggers',['gs_triggers','ty_peerage_land_triggers','ty_military_matters_triggers','court_prison_triggers']);
const values={WJ_ty_recent_penalty:load('script_values',['tingyi_values']).WJ_ty_recent_penalty,WJ_ty_sponsor_interest:c=>c.interest,WJ_ty_threshold:c=>c.goal,WJ_ty_total:c=>c.score};
const issued=[],offers=[];
const r=runner({effects,triggers,values,primitives:{
 WJ_ty_support_ai_refused:(c,s,n)=>n.value==='no',WJ_ty_support_ai_contacted:(c,s,n)=>n.value==='no',
 WJ_peer_name_free:p=>p.free,WJ_peer_food_source_allowed:()=>true,WJ_peer_barony_free:()=>true,WJ_peer_county_free:()=>true,
 WJ_ty_ai_reconsider_seat:()=>true,
 WJ_gs_prosecution_valid:()=>true,
 is_imprisoned_by:(c,s,n)=>c.gaoler===r.resolve(n.value,c,s),
 has_trait:(c,s,n)=>c.heavy&&n.value==='WJ_ty_infamy_6',
 has_execute_reason:(c,s,n)=>c.reason===r.resolve(n.value,c,s)
},onEffect(n,c,s){
 if(['WJ_ty_support_clear_choices','WJ_peer_end_workflow'].includes(n.key))return true;
 if(n.key==='WJ_ty_support_choose_20'||n.key==='WJ_ty_support_choose_50'){c.vars.wj_ty_auto_package=1;return true;}
 if(n.key==='WJ_gs_send'){offers.push([c.vars.wj_gs_dir,!!s.wj_gs_case.vars.wj_gs_partial_offer]);return true;}
 if(n.key==='WJ_peer_commit'){
  issued.push([c.vars.wj_peer_pending_name,c.vars.wj_peer_pending_food,c.vars.wj_peer_pending_rank]);
  delete c.vars.wj_ty_award_author;return true;
 }
}});
const ok=(name,c,s={},p={})=>r.check(triggers['WJ_'+name].children,c,s,p);
const ai={vars:{wj_ty_topic:5},interest:0,is_ai:true};
ai.vars.wj_ty_proposer=ai;
for(const goal of [500,650,750,800]){
 ai.goal=goal;ai.score=goal*0.3-1;
 assert(!ok('gs_ai_can_file',ai));ai.score++;
 assert(ok('gs_ai_can_file',ai));
 ai.interest=-25;assert(!ok('gs_ai_can_file',ai));ai.interest=0;
}
Object.assign(ai.vars,{wj_ty_topic:8,wj_ty_law_kind:3,wj_ty_law_regent:ai,wj_ty_law_candidate:{}});
assert(!ok('gs_ai_can_file',ai),'self-removal cannot be made attractive by a self-vote');
const other={is_ai:false,is_imprisoned:false};
Object.assign(ai.vars,{wj_ty_seat_1:ai,wj_ty_seat_4:other});
for(const pool of [0,1])for(const seat of [1,2,4])
 assert.equal(ok('ty_new_ai_portfolio',ai,{wj_ty_own_pool:pool},{SEAT:seat}),pool===1?seat===1:seat===4);
for(const [score,allowed,expect] of [[300,false,[1,true]],[450,false,[2,false]],[600,false,[1,false]],[750,false,[1,false]],[750,true,null],[300,true,null]]){
 const vars={wj_gs_score:score,wj_gs_threshold:750,wj_gs_manager:4,wj_gs_voter_4:other,wj_ty_seat_4:other,wj_gs_stance_4:0,wj_gs_weight_4:300};
 if(allowed)vars.wj_gs_permitted=true;
 r.run('WJ_gs_invite',ai,{wj_gs_case:{vars}});
 assert.deepEqual(offers.pop()||null,expect);
}
const crown={vars:{wj_ty_award_naming_office:'flag:situ',wj_ty_award_ai:true}};
const realm={holder:crown};crown['title:h_china']=realm;
for(const rank of [1,2]){
 const food={free:true,"title:h_china":realm,tier:rank,holder:{top_liege:crown},is_noble_family_title:false};
 const author={vars:{wj_ty_tier:rank,wj_ty_emperor:crown},'title:h_china':realm};
 const s={root:author};
 assert(!ok('ty_peer_land_ready',author,s),'missing land must not be submitted');
 Object.assign(author.vars,{wj_ty_peer_food:food,wj_ty_peer_name:food});
 assert(ok('ty_peer_land_ready',author,s));food.free=false;
 assert(!ok('ty_peer_land_ready',author,s),'a lost food source cannot be replaced');
 food.free=true;
 assert(ok('gs_grant_conflict',author,{wj_gs_author:{vars:{wj_ty_peer_food:food}}}));
 r.run('WJ_ty_peer_award_metadata',crown,{wj_ty_proposer:ai,wj_ty_target:other,wj_ty_peer_action:rank,wj_ty_peer_form:1,wj_ty_peer_food:food,wj_ty_peer_name:food});
 assert.equal(crown.vars.wj_ty_award_naming_office,undefined);
 assert.equal(crown.vars.wj_ty_award_ai,undefined);
 r.run('WJ_ty_peer_start_award',crown,{root:crown});
 assert.deepEqual(issued.pop(),[food,food,rank]);
}
const justice={vars:{}},jail={holder:justice};
const captive={vars:{},is_alive:true,gaoler:justice,'title:e_minister_of_justice':jail};
assert(ok('prison_needs_vote',captive, {recipient:captive,actor:justice},{ORDER:4}));
captive.vars.wj_prison_warrant=4;
assert(!ok('prison_needs_vote',captive, {recipient:captive,actor:justice},{ORDER:4}));
assert(ok('prison_needs_vote',captive, {recipient:captive,actor:justice},{ORDER:5}));
assert(ok('prison_needs_vote',captive, {recipient:captive,actor:other},{ORDER:4}));
for(const heavy of [false,true])for(const reason of [false,true]){
 captive.heavy=heavy;justice.reason=reason?captive:other;
 assert.equal(ok('prison_ai_interest',captive,{order:4}),heavy,'only the current grave conviction controls AI interest, independently of native grounds');
}
captive.gaoler=other;
assert(!ok('prison_needs_vote',captive, {recipient:captive,actor:other},{ORDER:4}));
const tv=load('script_values',['tingyi_values','ty_new_matters_values']);
const v=runner({values:tv,triggers:{}});
for(const [tier,want] of [[2,750],[3,750],[4,800],[5,650]]){
 const subject={vars:{wj_ty_topic:25,wj_ty_tier:tier}};
 assert.equal(v.resolve('WJ_ty_threshold',subject),want);
 assert.equal(v.resolve('WJ_ty_manager_index',subject),4);
}
const appoint=load('scripted_triggers',['tingyi_appointment_triggers']);
const candidate={vars:{},'title:h_china':realm};
const eligibility=runner({triggers:{WJ_ty_chancellor_approved:appoint.WJ_ty_chancellor_approved},values:{}});
const ready=()=>eligibility.check(appoint.WJ_ty_chancellor_approved.children,candidate);
assert(!ready());
const live={vars:{wj_gs_result:1,wj_ty_topic:3,wj_ty_office:1,wj_ty_appointment_ty38:1,wj_ty_proposer:candidate,wj_ty_target:candidate,wj_ty_emperor:crown},'title:h_china':realm};
candidate.vars.wj_gs_resolving=live;
assert(!ready(), "a docket alone is not the appointment writ");
candidate.vars.wj_pq_appointment_writ=live;
assert(ready());
for(const [key,wrong] of [['wj_gs_result',2],['wj_ty_topic',5],['wj_ty_office',2],['wj_ty_appointment_ty38',0],['wj_ty_target',other],['wj_ty_emperor',other]]){
 const before=live.vars[key];live.vars[key]=wrong;assert(!ready(),key);live.vars[key]=before;
}
live.vars.wj_ty_proposer=other;assert(ready(), "the holder of the writ may be nominated by another official");
delete candidate.vars.wj_pq_appointment_writ;assert(!ready());
// The actual regent still needs the basic qualifications of the office.
const roles=load('scripted_triggers',['tingyi_appointment_triggers','regency_manual_triggers','chancellor_triggers']);
Object.assign(candidate,{is_alive:true,is_adult:true,is_imprisoned:false,is_incapable:false,top_liege:crown,governmentFlags:['government_is_celestial']});
const entry=runner({triggers:roles,values:{},primitives:{
 hd_cycle_phase_is_struggle_trigger:c=>c.phase==='struggle',hd_cycle_phase_is_standoff_trigger:c=>c.phase==='standoff',
 is_diarch_of_target:(c,s,n)=>entry.resolve(n.value,c,s).diarch===c,
 has_diarchy_type:(c,s,n)=>c.type===n.value
}});
Object.assign(crown,{has_active_diarchy:true,type:'grand_secretariat',governmentFlags:['government_is_celestial'],highest_held_title_tier:6,diarch:candidate,diarchy_swing:60});
const office={is_title_created:false};
Object.assign(candidate,{'title:e_WJ_minister_cheng_xiang':office,'situation:dynastic_cycle':{}});
for(const phase of ['struggle','standoff','recovery'])for(const swing of [59,60,80]){
 candidate.phase=phase;crown.diarchy_swing=swing;
 assert.equal(entry.check(roles.WJ_ty_appointment_chancellor.children,candidate),phase!=='recovery'&&swing>=60);
}
candidate.phase='standoff';office.is_title_created=true;
assert(!entry.check(roles.WJ_ty_appointment_chancellor.children,candidate));
office.is_title_created=false;crown.diarch=other;
assert(!entry.check(roles.WJ_ty_appointment_chancellor.children,candidate));
console.log('PASS proposal threshold, own and other portfolios, partial and sufficient offers, fixed grants, custody and order authorization.');

// Execute both quarterly search orders and the old-save clock against the production scripts.
{
 const {one}=require('./helpers/ck3_effect_harness');
 const acts=load('on_action',['ty_new_matters_ai_on_actions']);
 const e=load('scripted_effects',['ty_justice_effects','ty_new_matters_ai_effects','gs_effects','sili_effects']);
 const t=load('scripted_triggers',['ty_justice_triggers','gs_triggers','court_prison_triggers']);
 const pulse=acts.WJ_ty_governance_ai_pulse;
 const crown={},han={holder:crown},gaoler={},minister={is_ai:true,is_alive:true,is_incapable:false,is_imprisoned:false,
  'title:h_china':han,'title:e_minister_of_justice':{holder:gaoler},vars:{wj_ty_governance_ai_considered:1}};
 const convict={'title:e_minister_of_justice':{holder:gaoler},is_alive:true,is_imprisoned:false,vars:{wj_ty_charge_6:1},'title:h_china':han};
 const select=Object.fromEntries(['WJ_ty_arrest_candidate_for','WJ_ty_arrest_subject','WJ_ty_arrest_target','WJ_ty_arrest_house_member','WJ_ty_justice_not_in_house','WJ_gs_can_round_up','WJ_ty_marshal_review_due','WJ_ty_ai_arrest_interest','WJ_ty_ai_house_arrest','WJ_gs_heavy','WJ_gs_convicted','WJ_prison_ai_interest'].map(k=>[k,t[k]]));
 let order=0,issued=[],fallback=0,months=[],charges=0,chargeToasts=0;
 const h=runner({effects:e,triggers:select,values:{WJ_ci_grade:3},primitives:{
  WJ_ty_memorial_court:()=>true,WJ_ty_actual_seat:()=>true,WJ_ty_memorial_in_realm:c=>!c.gone,
  WJ_court_prison_officer_present:()=>true,WJ_ty_justice_available:()=>true,
  any_house_member:(c,s,n,p)=>c.members.some(x=>h.check(n.children,x,s,p)),
  WJ_ty_ai_penalty_interest:(c,s)=>c.penalty===s.wj_ty_operator.vars.wj_ty_topic,
  WJ_prison_proposer:()=>true,WJ_prison_unreserved:()=>true,WJ_court_prison_action_allowed:()=>true,
  has_execute_reason:(c,s)=>!!s.prev.reason,has_imprisonment_reason:()=>false,
  has_trait:(c,s,n)=>n.value==='WJ_ty_infamy_6'&&!!c.vars.wj_ty_charge_6||n.value==='WJ_ty_infamy_4'&&!!c.vars.wj_ty_charge_4,
  time_in_prison:(c,s,n)=>c.years>Number(one(n,'years').value),opinion:()=>false,
  is_in_list:(c,s,n)=>s.lists?.[n.value]?.includes(c),
  WJ_fief_powerless:c=>c.powerless,WJ_fief_in_han_court:()=>true,
  WJ_fief_impeachment_accuser:()=>true,WJ_has_substantive_office_trigger:()=>true,has_relation_rival:()=>true,
  WJ_ci_charge_new:()=>false
 },onEffect(n,c,s){
  if(n.key==='random_list'){
   const timer=n.children.length===3;
   const chosen=n.children[timer?months.length%3:order];
   if(timer)months.push(+one(one(chosen,'set_variable'),'months').value);
   h.execute(chosen.children,c,s);return true;
  }
  if(['random_in_list','every_in_list','random_prisoner','random_vassal_or_below','random_courtier'].includes(n.key)){
   const arr=n.key==='every_in_list'?c[one(n,'variable').value]:n.key==='random_in_list'?s.lists?.[one(n,'list').value]:c[n.key];
   for(const person of arr||[]){
    const old=s.prev;s.prev=c;
    const ok=h.check(n.children.find(x=>x.key==='limit')?.children||[],person,s);
    if(ok)h.execute(n.children.filter(x=>!['variable','list','limit'].includes(x.key)),person,s);
    s.prev=old;if(ok&&n.key!=='every_in_list')break;
   }return true;
  }
  if(n.key==='WJ_ty_new_ai_open'){c.vars.wj_ty_seat_2={};return true;}
  if(n.key==='WJ_ty_new_ai_finish'||n.key==='WJ_prison_file'){
   issued.push(n.key==='WJ_prison_file'?[25,s.order,s.wj_prison_native_subject]:[c.vars.wj_ty_topic,c.vars.wj_ty_tier,c.vars.wj_ty_target]);
   delete c.vars.wj_ty_target;s.wj_gs_case={};return true;
  }
  if(n.key==='WJ_ty_new_ai_consider'){fallback++;return true;}
  if(n.key==='send_interface_toast'){
   assert.equal(one(n,'title').value,'WJ_gs_charge_repeat_title');
   chargeToasts++;return true;
  }
  if(n.key==='trigger_event'&&n.value==='WJ_guoshi.0004'){
   assert.equal(c,s.wj_ci_subject);assert.equal(s.wj_ci_officer,minister);
   assert.equal(s.wj_gs_offence,'flag:WJ_ty_crime_6');assert(s.wj_gs_repeated);charges++;return true;
  }
  return ['WJ_ty_leave_law','WJ_ty_peer_land_clear','WJ_ty_appointment_clear','WJ_ty_removal_clear','WJ_ty_clear_reward_hooks','WJ_ty_invalidate','WJ_ty_close','WJ_life_record_charge','add_character_flag','trigger_event'].includes(n.key);
 }});
 const eligible=()=>h.check(one(pulse,'trigger').children,minister);
 assert(!eligible());crown['cp:minister_grand_marshal']=minister;assert(eligible());
 for(const key of ['is_imprisoned','is_ai']){minister[key]=!minister[key];assert(!eligible());minister[key]=!minister[key];}
 minister.vars.wj_ty_open=1;assert(!eligible());delete minister.vars.wj_ty_open;
 const review=()=>{issued=[];fallback=0;h.execute(one(pulse,'effect').children,minister,{});assert.equal(issued.length+fallback,1);return issued[0]};
 han.wj_ty_charged_6=[convict];gaoler.random_prisoner=[];
 for(order of [0,1]){
  delete convict.house;assert.deepEqual(review(),[11,1,convict]);
  convict.house={vars:{},members:[convict]};assert.deepEqual(review(),[11,2,convict]);
  convict.vars.wj_gs_family_arrest_done=1;assert.deepEqual(review(),[11,1,convict]);delete convict.vars.wj_gs_family_arrest_done;
  convict.house.vars.wj_gs_family_arrest_recent=1;assert.deepEqual(review(),[11,1,convict]);delete convict.house.vars.wj_gs_family_arrest_recent;
  h.run('WJ_gs_record_rejection',{vars:{wj_ty_topic:11,wj_ty_tier:2,wj_ty_target:convict}});
  assert.deepEqual(review(),[11,1,convict],'a rejected family order does not bar a personal arrest');
  h.run('WJ_gs_record_rejection',{vars:{wj_ty_topic:11,wj_ty_tier:1,wj_ty_target:convict}});
  assert.equal(review(),undefined);
  delete convict.vars.wj_gs_reject_house;delete convict.vars.wj_gs_reject_arrest;
 }
 order=0;
 convict.gone=true;assert.equal(review(),undefined);convict.gone=false;
 convict.vars.wj_gs_pending={};assert.equal(review(),undefined);delete convict.vars.wj_gs_pending;
 convict.is_imprisoned=true;convict.imprisoner={};
 for(order of [0,1])assert.equal(review(),undefined,'nobody remains to be taken');
 const relative={...convict,vars:{},is_imprisoned:false};convict.house.members.push(relative);
 convict.flags=['wj_ty_recent_arrest'];
 for(order of [0,1])assert.deepEqual(review(),[11,2,convict],'prior single custody is not a family order');
 convict.vars.wj_gs_family_arrest_done=1;
 for(order of [0,1])assert.equal(review(),undefined,'an accomplished family order cannot recur');
 delete convict.vars.wj_gs_family_arrest_done;convict.flags=[];relative.is_imprisoned=true;
 order=0;convict.imprisoner=gaoler;gaoler.random_prisoner=[convict];
 for(const topic of [15,16,14]){convict.penalty=topic;assert.deepEqual(review(),[topic,1,convict]);}
 convict.penalty=0;convict.reason=true;assert.deepEqual(review(),[25,4,convict]);
 convict.vars.wj_gs_reject_prison_4=1;assert.equal(review(),undefined);
 delete convict.vars.wj_gs_reject_prison_4;
 convict.reason=false;
 for(order of [0,1])assert.deepEqual(review(),[25,4,convict],'a grave conviction is enough to propose execution without separate native grounds');
 order=0;
 delete convict.vars.wj_ty_charge_6;
 convict.vars.wj_ty_charge_4=1;convict.years=0;assert.equal(review(),undefined);
 convict.reason=true;assert.equal(review(),undefined,'native grounds alone cannot turn a medium charge into a grave one');convict.reason=false;
 convict.years=2;assert.deepEqual(review(),[25,5,convict],'a long-held medium offender can be released');
 convict.gone=true;assert.equal(review(),undefined);convict.gone=false;
 delete convict.vars.wj_ty_charge_4;
 assert.deepEqual(review(),[25,5,convict],'the quarterly review can propose release');
 convict.vars.wj_gs_reject_prison_5=1;assert.equal(review(),undefined);
 delete convict.vars.wj_gs_reject_prison_5;convict.vars.wj_ty_charge_6=1;
 convict.vars.wj_gs_released=1;convict.is_imprisoned=false;delete convict.imprisoner;gaoler.random_prisoner=[];
 assert.equal(review(),undefined,'no immediate new arrest after release');delete convict.vars.wj_gs_released;
 const former={...convict,is_ai:false,vars:{wj_gs_stage:1,wj_gs_charges_left:0,wj_ty_charge_6:1,wj_gs_reject_house:1},powerless:true};
 crown.random_vassal_or_below=[minister];order=1;
 const sync=()=>h.run('WJ_fief_sync_powerless_case',former);
 sync();assert.equal(former.vars.wj_gs_stage,0);assert(!('wj_gs_charges_left' in former.vars));
 for(let i=1;i<=6;i++){
  sync();h.run('WJ_gs_month',former);assert.equal(charges,i-1);
  delete former.vars.wj_gs_wait;h.run('WJ_gs_month',former);assert.equal(charges,i);assert.equal(chargeToasts,i);assert.equal(former.vars.wj_gs_stage,0);
 }
 assert.deepEqual(months,[2,4,6,2,4,6,2]);
 assert.equal(former.vars.wj_gs_reject_house,1,'a repeated memorial cannot invent new grounds');
 former.powerless=false;sync();
 assert(!('wj_gs_stage' in former.vars));assert(!('wj_gs_wait' in former.vars));
 former.powerless=true;former.vars={wj_gs_stage:2,wj_gs_pending:{}};sync();assert.equal(former.vars.wj_gs_stage,2);
 h.run('WJ_gs_after_prosecution',former,{wj_gs_case:former.vars.wj_gs_pending});
 sync();assert.equal(former.vars.wj_gs_stage,0);assert.equal(former.vars.wj_gs_wait,1);
 console.log('PASS quarterly marshal, both priority orders, six recurrent impeachments, old dockets and exit.');
}

{
 const {one}=require('./helpers/ck3_effect_harness');
 const target={vars:{},house:{vars:{}},flags:[],is_imprisoned:false},other={vars:{}},realm={cases:[]};
 const draft={interest:20,score:999,goal:800,vars:{wj_ty_target:target,wj_ty_proposer:other,wj_ty_topic:15,wj_ty_tier:1}};
 const file=()=>ok('gs_ai_can_file',draft);
 assert(file());target.flags=['wj_ty_recent_seize'];assert(!file());target.flags=[];
 target.vars.wj_gs_confiscation_done=1;assert(!file());draft.vars.wj_ty_proposer={};assert(!file());
 draft.vars.wj_ty_topic=16;assert(file());target.flags=['wj_ty_recent_exile'];assert(!file());
 Object.assign(draft.vars,{wj_ty_topic:11,wj_ty_tier:2});assert(file());
 target.is_imprisoned=true;assert(file());target.is_imprisoned=false;
 target.house.vars.wj_gs_family_arrest_recent=1;assert(!file());target.house.vars={};
 target.vars.wj_gs_family_arrest_done=1;assert(!file());draft.vars.wj_ty_tier=1;assert(file());
 target.is_imprisoned=true;assert(!file());target.is_imprisoned=false;
 target.flags=['wj_ty_recent_arrest'];assert(!file());draft.vars.wj_ty_topic=1;
 target.flags=['wj_ty_recent_merit'];assert(!file());draft.vars.wj_ty_target=other;assert(file());
 const check=runner({triggers,primitives:{
  any_in_list:(c,s,n)=>c.cases.some(v=>check.check(n.children.filter(x=>x.key!=='variable'),v,s)),
  is_target_in_variable_list:(c,s,n)=>c.list.includes(check.resolve(one(n,'target').value,c,s)),
 }});
 target['title:h_china']=realm;other['title:h_china']=realm;
 const house={};
 const arrest=(tier,t)=>({vars:{wj_ty_emperor:realm.holder,wj_ty_topic:11,wj_ty_tier:tier,wj_ty_target:t},'title:h_china':realm});
 const who=()=>({vars:{},house,is_alive:true,is_imprisoned:false,'title:h_china':realm});
 const a=who(),b=who();realm.holder={};
 for(const [first,second] of [[1,2],[2,1],[2,2],[1,1]]){
  realm.cases=[arrest(first,a)];
  const unique=t=>check.check(triggers.WJ_gs_unique.children,arrest(second,t),{});
  assert.equal(unique(a),first!==second);
  assert.equal(unique(b),first!==2||second!==2);
  assert(unique({...b,house:{}}));
 }
 const free=c=>check.check(triggers.WJ_prison_unreserved.children,c);
 for(const action of [4,5]){
  const doc={'title:h_china':realm,vars:{wj_ty_emperor:realm.holder,wj_ty_topic:25,wj_ty_tier:action,wj_ty_target:target},list:[]};
  realm.cases=[doc];assert(!free(target));assert(free(other));
  delete doc.vars.wj_ty_target;doc.list=[target,other];assert(!free(target));assert(!free(other));
  realm.cases=[];assert(free(target));
 }
}

// Use the real district checks, including the kingdom tier and the active docket.
{
 const {one}=require('./helpers/ck3_effect_harness');
 const emperor={},han={holder:emperor,cases:[]};
 const core={tier:4,vars:{},is_noble_family_title:false},province={tier:4,vars:{},is_noble_family_title:false};
 core.vars={wj_dd_core:core,wj_dd_realm:han};emperor.primary_title=han;
 const officer=title=>title.holder={is_alive:true,local:true,top_liege:emperor,primary_title:title,'title:h_china':han};
 const head=officer(core),member=officer(province);emperor.vassals=[head,member];
 const d=runner({triggers:{...triggers,...load('scripted_triggers',['district_triggers'])},primitives:{
  WJ_contract_local_official_trigger:c=>c.local,WJ_contract_sanjie_visible_trigger:()=>true,
  any_de_jure_county:(c,s,n,p)=>d.check(n.children,c,s,p),
  any_neighboring_county:(c,s,n,p)=>!!c.neighbor&&d.check(n.children,{kingdom:c.neighbor},s,p),
  any_vassal_or_below:(c,s,n,p)=>c.vassals.some(v=>d.check(n.children,v,{...s,prev:c},p)),
  any_in_list:(c,s,n,p)=>c.cases.some(v=>d.check(n.children.filter(x=>x.key!=='variable'),v,{...s,prev:c},p)),
  is_target_in_variable_list:(c,s,n,p)=>c.list.includes(d.resolve(one(n,'target').value,c,s,p))
 }});
 const can=()=>d.check(triggers.WJ_ty_new_ai_district_expandable.children,head);
 assert(!can());province.neighbor=core;assert(can());
 province.tier=3;assert(!can());province.tier=4;member.local=false;assert(!can());member.local=true;
 province.vars.wj_dd_core=core;assert(!can());delete province.vars.wj_dd_core;
 const draft={'title:h_china':han,vars:{wj_ty_emperor:emperor,wj_ty_topic:6,wj_ty_tier:2,wj_ty_dd_member:member},list:[]};
 han.cases=[draft];assert(!can());delete draft.vars.wj_ty_dd_member;draft.list=[member];assert(!can());
 han.cases=[];assert(can());
}
console.log('PASS AI repeat rules, overlapping prisoner orders and eligible district neighbours.');
