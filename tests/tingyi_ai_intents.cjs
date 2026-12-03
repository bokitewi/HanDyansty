'use strict';
// node tests/tingyi_ai_intents.cjs — native qualification/random draws are explicit boundaries;
// actual preparation, motive branches, selected flags and handoff to the common vote are executed.
const assert=require('node:assert/strict');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=p=>byName(parse(read(p)));
const effects=Object.assign({},...['WJ_ty_new_matters_ai_effects','WJ_ty_law_matters_effects','WJ_ty_military_matters_effects','WJ_ty_peerage_effects','WJ_real_fief_effects'].map(n=>defs('common/scripted_effects/'+n+'.txt')));
const triggers={};let r;
const groups={1:['celestial_bureaucracy_0','celestial_bureaucracy_1','celestial_bureaucracy_2','celestial_bureaucracy_3'],2:['male_only_law','male_preference_law','equal_law','female_preference_law','female_only_law'],3:['grand_chancellor_law','grand_marshal_law','grand_censor_law','WJ_grand_taiwei_law'],4:['top_liege_redirected_to_border_wars_law','top_liege_not_redirected_to_border_wars_law'],5:[0,1,2,3].map(i=>'province_war_law_'+i),6:[0,1,2].map(i=>'province_border_law_'+i),7:[0,1,2,3].map(i=>'celestial_army_liege_law_'+i),8:['candidate_score_merit_law','candidate_score_prestige_law'],9:[0,1,2,3,4,5].map(i=>'celestial_retirement_law_'+i)};
const primitives={
 has_trait:(c,s,n)=>c.traits.includes(n.value),
 has_realm_law:(c,s,n)=>c.laws.has(n.value),
 opinion:(c,s,n)=>c.opinion<=Number(one(n,'value').value),
 has_relation_rival:(c,s,n,p)=>c.rivals.includes(r.resolve(n.value,c,s,p)),
 WJ_ty_zw_candidate:c=>!!c.middleEligible,
 WJ_ty_dd_candidate:c=>!!c.districtHead,
 WJ_ty_close_relation:(c,s,n,p)=>c.friends.includes(r.resolve(one(n,'OTHER').value,c,s,p)),
 WJ_ty_peer_king_candidate:c=>!!c.kingEligible,
 WJ_ty_peer_expand_candidate:c=>!!c.expandEligible,
 WJ_ty_duke_candidate:()=>false,
 WJ_ty_peer_advance_actor:c=>!!c.chancellor,
 WJ_ty_king_fief_valid:c=>c.duchies>=6,
 WJ_ty_reward_ai_gold_actor:c=>c.seat,
 WJ_ty_memorial_can_open:c=>c.publicEligible,
 WJ_ty_peer_candidate:()=>false,
 WJ_ty_amnesty_cooldown_ready:c=>!!c.amnestyReady,
 hd_dc_phase_is_trigger:c=>!!c.recovery,
 WJ_ty_new_ai_portfolio:(c,s,n,p)=>c.portfolio===r.number(one(n,'SEAT'),c,s,p),
 WJ_ty_nine_funds:c=>!!c.nineFunds,
 WJ_ty_nine_candidate:c=>!!c.chancellor,
 WJ_rf_needs_reseat:c=>!!c.needsReseat,
 tier:(c,s,n,p)=>c.tier===r.number(n,c,s,p),
};
for(const law of Object.values(groups).flat())primitives['WJ_ty_law_legal_'+law]=c=>c.permitted.has(law);
r=runner({effects,triggers,values:{WJ_ty_manager_index:0},primitives,onEffect(n,c,s,p){
 if(n.key==='clear_variable_list'){delete c.lists[n.value];return true;}
 if(['WJ_ty_peer_land_clear','WJ_ty_appointment_clear','WJ_ty_removal_clear','WJ_ty_clear_reward_hooks','WJ_ty_invalidate','WJ_mt_clear_draft','WJ_ty_leave_law'].includes(n.key))return true;
 if(n.key==='WJ_rf_build_choices'){c.choiceContext={...c.vars};return true;}
 if(n.key==='WJ_rf_collect_pool'){c.collected=true;return true;}
 if(n.key==='WJ_ty_peer_show_fief'){c.openedFief=true;return true;}
 if(n.key==='trigger_event'){c.event=n.children?one(n,'id').value:n.value;return true;}
 if(n.key==='WJ_ty_new_ai_finish'){c.filed={...c.vars};return true;}
 if(n.key==='WJ_ty_open'){c.vars.wj_ty_emperor=c.top_liege;c.vars.wj_ty_proposer=c;return true;}
 if(n.key==='WJ_ty_ai_lobby_begin'||n.key==='WJ_ty_ai_lobby_commit')return true;
 if(n.key==='WJ_ty_peer_ai_lobby')return true;
 if(n.key==='WJ_ty_peer_submit'){c.filed={...c.vars};return true;}
 if(n.key==='WJ_ty_close'){c.closed=true;return true;}
 if(n.key==='random_list'){
  const candidates=n.children.filter(b=>Number.isFinite(Number(b.key))).filter(b=>{
   let weight=Number(b.key);for(const m of b.children.filter(x=>x.key==='modifier'))if(r.check(m.children.filter(x=>x.key!=='factor'),c,s,p))weight*=r.number(one(m,'factor'),c,s,p);
   return weight>0;
  });
  const pick=candidates.find(b=>!c.drawLaw||b.children.some(x=>x.key==='set_variable'&&one(x,'value').value==='flag:'+c.drawLaw));
  if(pick)r.execute(pick.children.filter(x=>x.key!=='modifier'),c,s,p);return true;
 }
 if(['random_vassal','random_vassal_or_below','random_held_title'].includes(n.key)){
  const xs=n.key==='random_held_title'?c.titles:c.vassals;
  const found=(xs||[]).find(x=>r.check(one(n,'limit').children,x,{...s,prev:c},p));
  if(found){const prev=s.prev;s.prev=c;r.execute(n.children.filter(x=>x.key!=='limit'),found,s,p);s.prev=prev;}return true;
 }
 return false;
}});
const person=()=>({vars:{},lists:{},titles:[],traits:[],laws:new Set(),permitted:new Set(),vassals:[],friends:[],rivals:[],is_alive:true,is_ai:true,is_male:true,is_female:false,is_imprisoned:false,opinion:0});
function world(){const emperor=person(),actor=person();emperor.top_liege=emperor;actor.top_liege=emperor;actor.vars={wj_ty_emperor:emperor,wj_ty_proposer:actor,wj_ty_new_ai:1};const title={holder:emperor};for(const c of [emperor,actor])c['title:h_china']=title;return{emperor,actor,s:{root:actor}};}
let count=0;
for(const [kind,laws] of Object.entries(groups))for(const [i,law] of laws.entries()){
 const w=world();w.actor.drawLaw=law;w.emperor.permitted.add(law);w.emperor.laws.add(laws[i===0?1:i-1]);
 r.run('WJ_ty_new_ai_law',w.actor,w.s,{KIND:kind});
 assert.equal(w.actor.filed.wj_ty_law_selected,'flag:'+law);assert(w.actor.filed.wj_ty_law_before);assert(!w.actor.filed.wj_ty_target);
 if(kind==='2')assert.equal(w.actor.filed.wj_ty_law_subtab,1);count++;
}
for(const kind of Object.keys(groups)){const w=world();w.actor.vars.wj_ty_law_selected='flag:single_heir_succession_law';r.run('WJ_ty_new_ai_law',w.actor,w.s,{KIND:kind});assert(!w.actor.filed,'no legal change means no proposal or stale inheritance law');}
for(const [from,to] of [[0,2],[0,3],[3,0],[3,1]]){const w=world(),law='celestial_bureaucracy_'+to;w.emperor.laws.add('celestial_bureaucracy_'+from);w.emperor.permitted.add(law);w.actor.drawLaw=law;r.run('WJ_ty_new_ai_law',w.actor,w.s,{KIND:1});assert(!w.actor.filed,'AI authority changes are adjacent '+from+' -> '+to+' got '+w.actor.filed?.wj_ty_law_selected);}
for(const mode of ['self','friend','unqualified','unrelated']){
 const w=world(),target=person();target.middleEligible=mode!=='unqualified';target.friends=mode==='friend'?[w.actor]:[];w.emperor.vassals=[target];
 if(mode==='self'){w.actor.middleEligible=true;w.actor.traits=['ambitious'];}
 r.run('WJ_ty_new_ai_grant_middle',w.actor,w.s);
 assert.equal(w.actor.filed?.wj_ty_target,mode==='self'?w.actor:mode==='friend'?target:undefined);
 if(w.actor.filed){assert.equal(w.actor.filed.wj_ty_topic,7);assert.equal(w.actor.filed.wj_ty_tier,1);}
}
for(const mode of ['rival','hostile','prisoner','neutral','not-head']){
 const w=world(),target=person();target.districtHead=mode!=='not-head';target.primary_title={};w.emperor.vassals=[target];
 if(mode==='rival')target.rivals=[w.actor];if(mode==='hostile')w.actor.opinion=-60;if(mode==='prisoner')target.is_imprisoned=true;
 r.run('WJ_ty_new_ai_dissolve_district',w.actor,w.s);assert.equal(!!w.actor.filed,['rival','hostile','prisoner'].includes(mode));
 if(w.actor.filed){assert.equal(w.actor.filed.wj_ty_dd_head_title,target.primary_title);assert.equal(w.actor.filed.wj_ty_tier,3);}
}
for(const action of [5,6]){const w=world(),fief={tier:4,duchies:6,vars:{wj_rf_rank:1}};w.actor.seat=true;w.actor.chancellor=true;w.actor.traits=['ambitious'];w.actor.titles=[fief];w.actor[action===5?'expandEligible':'kingEligible']=true;
 r.run('WJ_ty_peer_ai_consider',w.actor,w.s);assert.equal(w.actor.filed.wj_ty_tier,action);assert.equal(w.actor.filed.wj_ty_target,w.actor);assert.equal(w.actor.filed.wj_ty_peer_fief,fief);assert(w.actor.closed);
}
console.log('PASS '+count+' legal AI law choices, no stale primogeniture, adjacent authority, self/friend middle nominations, justified district withdrawal, self-only expansion/king cases. Native votes, title transfers and random timing remain integration/engine checks.');

for(const action of [5,6])for(const reseat of [false,true]){
 const w=world(),fief={holder:w.actor};w.emperor.needsReseat=reseat;
 Object.assign(w.emperor.vars,{wj_ty_award_author:w.actor,wj_ty_award_target:w.actor,wj_ty_award_action:action,wj_ty_award_form:0,wj_ty_award_fief:fief});
 r.run('WJ_ty_peer_start_ai_award',w.emperor,{...w.s,root:w.emperor});
 assert.equal(w.emperor.vars.wj_ty_award_fief,fief);assert.equal(w.emperor.vars.wj_ty_award_action,action);assert.equal(w.emperor.vars.wj_peer_pending_rank,undefined);
 if(action===5){assert.equal(w.emperor.choiceContext.wj_rf_target,w.actor);assert.equal(w.emperor.choiceContext.wj_rf_fief,fief);assert.equal(w.emperor.choiceContext.wj_rf_stage,reseat?0:2);assert(w.emperor.openedFief);assert.equal(!!w.emperor.collected,reseat);}
 else assert.equal(w.actor.event,'WJ_ty_peerage.2','king approval dispatches the existing native promotion event');
}
console.log('PASS approved advanced AI awards keep the chosen fief, enter the existing expansion picker or king-promotion event, and never treat actions 5/6 as marquis ranks.');

{
 const list=one(effects.WJ_ty_new_ai_consider,'if').children.find(n=>n.key==='random_list');
 const amnesty=list.children.find(n=>n.children?.some(c=>c.key==='WJ_ty_amnesty_prepare'));
 const nine=list.children.find(n=>n.children?.some(c=>c.key==='WJ_ty_nine_ai_consider'));
 const blocked=(entry,c,s)=>r.check(one(entry,'modifier').children.filter(n=>n.key!=='factor'),c,s);
 const w=world();Object.assign(w.emperor,{amnestyReady:true,recovery:true,is_at_war:false});w.emperor.traits=['forgiving'];
 assert(!blocked(amnesty,w.emperor,{root:w.emperor}));
 assert(blocked(amnesty,w.actor,w.s),'non-emperor cannot enter the emperor-only amnesty preset');
 w.emperor.is_at_war=true;assert(blocked(amnesty,w.emperor,{root:w.emperor}));
 w.actor.portfolio=5;w.emperor.nineFunds=true;
 assert(blocked(nine,w.actor,w.s),'a vacant chancellery suppresses the bestowments preset');
 w.actor['title:e_WJ_minister_cheng_xiang']={holder:w.actor};
 w.actor.chancellor=true;
 for(const portfolio of [2,5])for(const funds of [false,true]){w.actor.portfolio=portfolio;w.emperor.nineFunds=funds;assert.equal(blocked(nine,w.actor,w.s),!(portfolio===5&&funds));}
 assert.equal(nine.key,'3');
 assert.equal(list.children.find(n=>n.children?.some(c=>c.key==='WJ_ty_succession_ai_consider')).key,'3');
}
console.log('PASS combined amnesty and nine-gifts motives require every intended condition.');
