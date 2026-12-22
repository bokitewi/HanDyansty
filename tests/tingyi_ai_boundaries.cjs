'use strict';
// Production entry/guard/selection regressions. Native office membership, ordering,
// title transfers and interaction delivery remain explicit engine boundaries.
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=p=>byName(parse(read(p)));
const merge=(dir,names)=>Object.assign({},...names.map(n=>defs('common/'+dir+'/'+n+'.txt')));
const triggers=merge('scripted_triggers',['WJ_ty_peerage_triggers','WJ_ty_peerage_land_triggers','WJ_ty_justice_triggers','WJ_ty_military_matters_triggers','WJ_ty_support_triggers','WJ_regency_manual_triggers']);
for(const name of ['WJ_ty_era_ai_can_propose','WJ_ty_era_emperor_reluctant'])triggers[name]=defs('common/scripted_triggers/WJ_tianjia_era_triggers.txt')[name];
const native=defs('common/scripted_triggers/10_tgp_triggers.txt');
for(const key of ['tgp_is_any_minister','tgp_has_minister_title','tgp_has_access_to_ministry_trigger'])triggers[key]=native[key];
triggers.WJ_pr_can_petition=defs('common/scripted_triggers/WJ_regent_petition_triggers.txt').WJ_pr_can_petition;
const effects=merge('scripted_effects',['WJ_regent_petition_effects','WJ_ty_justice_effects','WJ_ty_official_matters_effects','WJ_tianjia_era_effects']);
const petition=defs('events/WJ_regent_petition_events.txt')['WJ_regent_petition.100'];
const eraPulse=defs('common/on_action/WJ_tianjia_era_on_actions.txt').WJ_ty_era_ai_pulse;
const decisions=defs('common/decisions/WJ_real_fief_decisions.txt');
const purge=defs('common/character_interactions/10_tgp_interactions.txt').celestial_extinguish_noble_family_interaction;
const release=defs('common/character_interactions/zzzz_WJ_district_acceptance_00_prison_interactions.txt').release_from_prison_interaction;
let r,trace=[];
const person=()=>({vars:{},titles:[],traits:[],governmentFlags:['government_is_celestial'],
 is_alive:true,is_adult:true,is_ai:true,is_imprisoned:false,is_independent_ruler:false,
 highest_held_title_tier:5,positions:[],opinions:[],members:[],children:[],vassals:[]});
function world(){
 const crown=person(),actor=person(),h={holder:crown};
 crown.is_independent_ruler=true;crown.highest_held_title_tier=6;crown.top_liege=crown;crown.titles=[h];
 actor.top_liege=actor.liege=crown;actor.vars={wj_ty_proposer:actor,wj_ty_emperor:crown};
 const titles={'title:h_china':h};for(const key of ['e_WJ_minister_cheng_xiang','e_minister_of_personnel','e_minister_grand_marshal','e_minister_chancellor','e_minister_censor','e_minister_of_war'])titles['title:'+key]={};
 for(const c of [crown,actor])Object.assign(c,titles);
 return{crown,actor,h,titles,s:{root:actor,current_date:0}};
}
function office(w,kind){
 w.actor.titles.push(w.titles['title:'+kind]);w.actor.councilOwner=w.crown;
 w.actor.positions.push(kind==='e_WJ_minister_cheng_xiang'?'WJ_minister_cheng_xiang':'minister_personnel');
}
r=runner({effects,triggers,values:{},primitives:{
 WJ_prison_needs_vote:()=>false, // Private prison. The court prison is exercised in tingyi_guoshi_policy.
 hd_gx_range_valid_trigger:()=>true,
 always:(c,s,n)=>n.value==='yes',
 is_councillor_of:(c,s,n,p)=>c.councilOwner===r.resolve(n.value,c,s,p),
 has_council_position:(c,s,n)=>c.positions.includes(n.value),
 is_diarch_of_target:(c,s,n)=>r.resolve(n.value,c,s)?.diarch===c,
 has_diarchy_type:(c,_,n)=>c.diarchy===n.value,
 has_realm_law:(c,_,n)=>c.law===n.value,
 WJ_ty_session:()=>true,WJ_ty_roster_current:()=>true,
 WJ_ty_actual_seat:(c,s,n)=>!!c.seat===(n.value==='yes'),
 WJ_ty_inner:c=>!!c.seat,
 WJ_ty_memorial_court:()=>true,WJ_ty_memorial_can_open:c=>!!c.central&&!c.seat,
 WJ_ty_memorial_personnel_author:c=>!!c.central&&!c.seat,
 WJ_era_proclamation_ready:c=>c.eraReady!==false,
 WJ_pr_can_petition:()=>true,WJ_pr_live:()=>true,WJ_pr_political_qualification:()=>true,WJ_pr_item_requirements:()=>true,
 WJ_rf_duke_qualification:c=>!!c.qualified,WJ_rf_can_promote:c=>!!c.qualified,
 WJ_cx_hereditary_requirements:c=>!!c.hereditaryReady,
 WJ_ty_new_ai_portfolio:()=>true,
 has_trait:(c,s,n)=>c.traits.includes(n.value),
 WJ_ty_memorial_in_realm:c=>c.top_liege===c['title:h_china'].holder,
 has_relation_rival:(c,s,n,p)=>c.rival===r.resolve(n.value,c,s,p),
 has_opinion_modifier:(c,s,n,p)=>c.opinions.some(o=>o.target===r.resolve(one(n,'target').value,c,s,p)&&o.modifier===one(n,'modifier').value),
 WJ_ty_royal_candidate:c=>!!c.royalEligible,
},onEffect(n,c,s,p){
 if(['WJ_ty_leave_law','WJ_ty_peer_land_clear','WJ_ty_appointment_clear','WJ_ty_removal_clear','WJ_ty_clear_reward_hooks','WJ_ty_invalidate','WJ_ty_era_clear'].includes(n.key))return true;
 if(n.key==='WJ_rf_begin'||n.key==='WJ_rf_promote'){trace.push(n.key);return true;}
 if(n.key==='WJ_ty_memorial_open'||n.key==='WJ_ty_new_ai_open'){
  c.vars.wj_ty_topic=0;if(n.key==='WJ_ty_memorial_open')c.vars.wj_ty_memorial=1;else delete c.vars.wj_ty_memorial;
  c.vars.wj_ty_new_ai=1;return true;
 }
 if(n.key==='WJ_ty_era_ai_slate'){for(let i=1;i<=3;i++)c.vars['wj_ty_era_draft_'+i]='flag:fixture_era_'+i;return true;}
 if(n.key==='WJ_ty_new_ai_finish'){c.filed={...c.vars};return true;}
 if(n.key==='trigger_event'){trace.push(n.value||one(n,'id').value);return true;}
 if(n.key==='send_interface_toast')return true;
 if(n.key==='random_list'){
  const entries=n.children.filter(x=>Number.isFinite(Number(x.key)));
  const chosen=c.drawCrime?entries.find(x=>x.children.some(v=>v.key==='set_variable'&&one(v,'value').value===String(c.drawCrime))):entries[0];
  r.execute(chosen.children,c,s,p);return true;
 }
 if(['random_vassal_or_below','ordered_child','ordered_house_member','random_consort','random_courtier'].includes(n.key)){
  const xs=n.key==='random_vassal_or_below'?c.vassals:n.key==='ordered_child'?c.children:n.key==='ordered_house_member'?c.members:n.key==='random_courtier'?(c.courtiers||[]):[];
  const selected=xs.filter(x=>r.check(one(n,'limit').children,x,{...s,prev:c},p)).sort((a,b)=>(b.heirScore||0)-(a.heirScore||0))[0];
  if(selected){const prev=s.prev;s.prev=c;r.execute(n.children.filter(x=>!['limit','order_by','max','check_range_bounds','weight'].includes(x.key)),selected,s,p);s.prev=prev;}
  return true;
 }
 return false;
}});

// Actual office title plus council appointment; displayed peer rank does not matter.
for(const ai of [false,true])for(const kind of ['none','honor','minister','chancellor','title-only']){
 const w=world();w.actor.is_ai=ai;
 if(kind==='minister')office(w,'e_minister_of_personnel');
 if(kind==='chancellor'||kind==='title-only')office(w,'e_WJ_minister_cheng_xiang');
 if(kind==='title-only'){w.actor.positions=[];delete w.actor.councilOwner;}
 if(kind==='honor')w.actor.positions=['WJ_dasima_court_position'];
 w.actor.titles.push({tier:4,vars:{wj_rf_rank:1}});
 if(kind!=='title-only')Object.assign(w.crown,{diarch:w.actor,has_active_diarchy:true,diarchy:'grand_secretariat',law:'WJ_grand_chengxiang_law',diarchy_swing:80});
 assert.equal(r.check(triggers.WJ_ty_peer_advance_actor.children,w.actor,w.s),kind==='chancellor',ai+' '+kind);
}
for(const [title,law] of [
 ['e_WJ_minister_cheng_xiang','WJ_grand_chengxiang_law'],
 ['e_minister_grand_marshal','grand_marshal_law'],
 ['e_minister_chancellor','grand_chancellor_law'],
 ['e_minister_censor','grand_censor_law'],
 ['e_minister_of_war','WJ_grand_taiwei_law'],
]){
 const w=world();office(w,title);
 Object.assign(w.crown,{diarch:w.actor,has_active_diarchy:true,diarchy:'grand_secretariat',law,diarchy_swing:79});
 assert(!r.check(triggers.WJ_ty_peer_advance_actor.children,w.actor,w.s),title+' below 80 swing');
 w.crown.diarchy_swing=80;
 w.actor.is_ai=false;
 assert(r.check(triggers.WJ_ty_peer_advance_actor.children,w.actor,w.s),title+' player at 80 swing');
 w.actor.is_ai=true;
 assert.equal(r.check(triggers.WJ_ty_peer_advance_actor.children,w.actor,w.s),title==='e_WJ_minister_cheng_xiang',title+' AI at 80 swing');
}
for(const action of [4,5,6]){
 const w=world();office(w,'e_WJ_minister_cheng_xiang');w.actor.vars.wj_ty_topic=5;w.actor.vars.wj_ty_tier=action;
 Object.assign(w.crown,{diarch:w.actor,has_active_diarchy:true,diarchy:'grand_secretariat',law:'WJ_grand_chengxiang_law',diarchy_swing:80});
 assert(r.check(triggers.WJ_ty_peer_advance_allowed.children,w.actor,w.s));
 w.actor.vars.wj_ty_memorial=1;assert(!r.check(triggers.WJ_ty_peer_advance_allowed.children,w.actor,w.s));delete w.actor.vars.wj_ty_memorial;
 w.crown.diarchy_swing=79;assert(!r.check(triggers.WJ_ty_peer_ai_session.children,w.actor,w.s),'loss of regency power blocks an already prepared advanced case');
 Object.assign(w.crown.vars,{wj_ty_award_author:w.actor,wj_ty_award_target:w.actor,wj_ty_award_action:action,wj_ty_award_form:0});
 const final=action===4?'WJ_ty_duke_workflow_authorized':action===5?'WJ_ty_expand_workflow_authorized':'WJ_ty_king_workflow_authorized';
 assert(!r.check(triggers[final].children,action===6?w.actor:w.crown,{root:action===6?w.actor:w.crown}),'role loss blocks final native authorization '+action);

}

// The retired quarterly petition and its old direct grant have no active definitions.
assert.equal(triggers.WJ_pr_can_petition,undefined);
assert.equal(petition,undefined);
assert.equal(effects.WJ_pr_begin,undefined);
assert.equal(effects.WJ_pr_grant,undefined);
// The retired standalone decisions have no entry points.
assert.equal(decisions.WJ_rf_request_decision,undefined);
assert.equal(decisions.WJ_rf_promote_decision,undefined);

// Both AI and player hegemonic celestial rulers are blocked even at the callback.
for(const ai of [false,true]){
 const w=world();w.crown.is_ai=ai;
 const s={root:w.crown,actor:w.crown,recipient:w.actor,puppet_or_actor:w.crown};
 assert(!r.check(one(purge,'is_shown').children,w.crown,s));
 assert(!r.check(one(purge,'is_valid_showing_failures_only').children,w.crown,s));
 r.execute(one(purge,'on_accept').children,w.crown,s); // No native death/asset effect may be reached.
 for(const banish of [false,true]){
  s.banish=banish;assert.equal(r.check(one(release,'can_send').children,w.crown,s),!banish);
  if(banish)r.execute(one(release,'on_accept').children,w.crown,s);
 }
 w.crown.highest_held_title_tier=5;assert(r.check(triggers.WJ_ty_private_extinguish_allowed.children,w.crown,s),'independent empire exemption retained');
 w.crown.highest_held_title_tier=6;w.crown.governmentFlags=[];assert(r.check(triggers.WJ_ty_private_extinguish_allowed.children,w.crown,s),'other governments unaffected');
}
// The native result bodies, including ordinary release, remain byte-for-byte equivalent ASTs.
const shape=n=>n.children?{key:n.key,op:n.op,children:n.children.map(shape)}:{key:n.key,op:n.op,value:n.value};
for(const [file,key,current] of [
 ['common/character_interactions/10_tgp_interactions.txt','celestial_extinguish_noble_family_interaction',purge],
 ['common/character_interactions/zzzz_WJ_district_acceptance_00_prison_interactions.txt','release_from_prison_interaction',release],
]){
 const original=byName(parse(execFileSync('git',['show','HEAD:'+file],{encoding:'utf8',maxBuffer:8e6})))[key];
 const accept=one(current,'on_accept'),prior=one(original,'on_accept');
 if(current===release){
  for(const a of [accept,prior]){
   const vote=one(a,'if');
   assert.equal(one(one(one(vote,'limit'),'WJ_prison_needs_vote'),'ORDER').value,'5');
   assert.equal(one(one(vote,'WJ_prison_native_request'),'ORDER').value,'5');
  }
 }
 const ordinary=a=>shape(current===release?one(a,'else'):a);
 assert.deepEqual(ordinary(accept),ordinary(prior),'tracked settlement retained '+key);
}

// Same native pulse, court-vs-memorial split, then common deliberation for topic 24.
for(const seat of [false,true]){
 const w=world();w.actor.seat=seat;w.actor.central=true;w.crown.eraReady=true;
 assert(r.check(one(eraPulse,'trigger').children,w.actor,w.s));
 r.execute(one(eraPulse,'effect').children,w.actor,w.s);
 assert.equal(w.actor.filed.wj_ty_topic,24);assert.equal(!!w.actor.filed.wj_ty_memorial,!seat);
 assert(w.actor.filed.wj_ty_era_draft_3);assert(r.check(triggers.WJ_ty_new_ai_session.children,w.actor,w.s));
 if(!seat){w.actor.vars.wj_ty_memorial_cooldown=1;assert(!r.check(one(eraPulse,'trigger').children,w.actor,w.s));}
 w.crown.eraReady=false;assert(!r.check(one(eraPulse,'trigger').children,w.actor,w.s));
}

// One typed accusation per opportunity; all nine use the same real candidate/new-charge guards.
for(let crime=1;crime<=9;crime++){
 const w=world(),target=person();Object.assign(target,w.titles);target.top_liege=w.crown;target.rival=w.actor;
 w.crown.vassals=[target];w.actor.seat=true;w.actor.vars.wj_ty_new_ai=1;w.actor.vars.wj_ty_seat_6=w.actor;w.actor.traits=['deceitful'];w.actor.drawCrime=crime;
 r.run('WJ_ty_crime_ai_consider',w.actor,w.s);
 assert.equal(w.actor.filed.wj_ty_target,target);assert.equal(w.actor.filed.wj_ty_crime,crime);
 assert.equal(w.actor.filed.wj_ty_tier,crime<=3?1:crime<=5?2:3);
 assert(r.check(triggers.WJ_ty_crime_ready.children,w.actor,w.s));
 target.vars['wj_ty_charge_'+crime]=1;r.run('WJ_ty_crime_ai_consider',w.actor,w.s);assert(!w.actor.filed.wj_ty_target,'existing marker excluded');
 delete target.vars['wj_ty_charge_'+crime];w.crown.opinions=[{target,modifier:'WJ_ty_charge_'+crime}];
 r.run('WJ_ty_crime_ai_consider',w.actor,w.s);assert(!w.actor.filed.wj_ty_target,'existing native reason excluded');
}

for(const childEligible of [false,true]){
 const w=world(),child=person(),brother=person();child.royalEligible=childEligible;brother.royalEligible=true;
 w.actor.seat=true;w.actor.vars.wj_ty_new_ai=1;w.actor.vars.wj_ty_seat_5=w.actor;w.crown.children=[child];w.crown.house={members:[brother]};
 r.run('WJ_ty_royal_ai_consider',w.actor,w.s);
 assert.equal(w.actor.filed.wj_ty_tier,1);assert.equal(w.actor.filed.wj_ty_target,childEligible?child:brother);
}
console.log('PASS actual advanced-office gates, old-petition closure, independent-court routing, native purge/banish closure and preserved settlements, non-emperor era AI, nine charge presets and royal-house fallback. Engine UI/transactions remain to test.');
