'use strict';
// Production AI effects, matter bonus, capacity, vote bands, weights and manager gate.
// Native office membership, unmodified social/issue raw scores and RNG are explicit fixtures.
const assert=require('node:assert/strict');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=p=>byName(parse(read(p)));
const effects=Object.assign({},...['WJ_ty_support_effects','WJ_ty_reward_ai_effects','WJ_ty_personnel_ai_effects'].map(n=>defs('common/scripted_effects/'+n+'.txt')));
const triggers=Object.assign({},...['WJ_tingyi_triggers','WJ_ty_support_triggers'].map(n=>defs('common/scripted_triggers/'+n+'.txt')));
for(const n of ['WJ_ty_session','WJ_ty_inner','WJ_ty_actual_seat'])delete triggers[n];
const values=Object.assign({},...['WJ_tingyi_values','WJ_ty_new_matters_values','WJ_tingyi_attitude_values'].map(n=>defs('common/script_values/'+n+'.txt')));
for(const n of ['WJ_ty_emperor_age_weight','WJ_ty_emperor_diplomacy_weight','WJ_ty_emperor_stewardship_weight','WJ_ty_emperor_intrigue_weight','WJ_ty_military_score','WJ_ty_military_weight'])values[n]=0;
let r,draws=[];
for(let i=0;i<7;i++)values['WJ_ty_agreement_'+i]=(c,s)=>{const m=c.vars['wj_ty_seat_'+i];if(!m)return 100;const observer=m.puppeteer||m;return (observer===c.vars.wj_ty_proposer?100:observer.raw)+r.number(values.WJ_ty_ai_persuasion_score,c,{...s,wj_ty_observer:observer});};
r=runner({effects,triggers,values,primitives:{
 always:(c,s,n)=>n.value==='yes', has_trait:()=>false,
 WJ_ty_actual_seat:c=>!!c.seated,
 WJ_ty_session:()=>true,WJ_ty_inner:()=>true,
 has_realm_law:()=>false, any_court_position_holder:()=>false,
 WJ_ty_capital_environment:c=>!!c.capitalEnvironment,
 is_target_in_variable_list:(c,s,n,p)=>(c.lists[one(n,'name').value]||[]).includes(r.resolve(one(n,'target').value,c,s,p)),
},onEffect(n,c,s,p){
 if(n.key==='clear_variable_list'){delete c.lists[n.value];return true;}
 if(n.key==='add_to_variable_list'){const list=c.lists[one(n,'name').value]||=[];const t=r.resolve(one(n,'target').value,c,s,p);if(!list.includes(t))list.push(t);return true;}
 if(n.key==='random_list'){
  draws=n.children.filter(b=>/^\d+$/.test(b.key)).map(b=>{let w=Number(b.key);if(!r.check(b.children.find(x=>x.key==='trigger')?.children||[],c,s,p))w=0;for(const m of b.children.filter(x=>x.key==='modifier'))if(r.check(m.children.filter(x=>x.key!=='factor'),c,s,p))w*=r.number(one(m,'factor'),c,s,p);return{b,w};});
  const picked=draws.toSorted((a,b)=>b.w-a.w)[0];if(picked?.w>0)r.execute(picked.b.children.filter(x=>!['trigger','modifier'].includes(x.key)),c,s,p);return true;
 }
 if(n.key==='WJ_ty_appointment_snapshot'){c.snapshotted=true;return true;}
 if(['add_gold','remove_short_term_gold','remove_treasury','add_prestige','change_influence','add_hook','use_hook','run_interaction'].includes(n.key))throw Error('NPC political calculation attempted resource/interaction effect '+n.key);
}});
function world(topic=2){
 const people=Array.from({length:7},()=>({is_ai:true,is_alive:true,is_imprisoned:false,seated:true,raw:7,prestige_level:0,influence:0,gold:0,prestige:0,treasury:0,diarchy_swing:0,vars:{},lists:{}}));
 const actor=people[5],king=people[0];Object.assign(actor.vars,{wj_ty_proposer:actor,wj_ty_emperor:king,wj_ty_topic:topic,wj_ty_tier:1,wj_ty_reward_ai:1});people.forEach((c,i)=>actor.vars['wj_ty_seat_'+i]=c);return{actor,king,people,s:{root:actor,current_date:1000}};
}
let w=world();let base=r.resolve('WJ_ty_total',w.actor,w.s);assert.equal(base,310,'Self seat260 plus reduced bonus50, not the old150');r.run('WJ_ty_ai_lobby_begin',w.actor,w.s);assert(r.resolve('WJ_ty_total',w.actor,w.s)<r.resolve('WJ_ty_threshold',w.actor,w.s),'Low political standing can still fail');
w=world();w.actor.prestige_level=5;r.run('WJ_ty_ai_lobby_begin',w.actor,w.s);assert.equal(r.resolve('WJ_ty_ai_persuasion_gain',w.actor,w.s),18);assert(r.resolve('WJ_ty_total',w.actor,w.s)>=r.resolve('WJ_ty_threshold',w.actor,w.s),'Stronger proposer can pass the identical ordinary issue');assert.equal(new Set(w.actor.lists.wj_ty_ai_persuaded).size,6);r.run('WJ_ty_ai_lobby_commit',w.actor,w.s);assert(w.actor.vars.wj_ty_ai_lobby_active,'Submission sees the same political score');assert(w.people.every(c=>c.gold===0&&c.prestige===0&&c.treasury===0),'No support economy needed');r.run('WJ_ty_ai_lobby_clear',w.actor,w.s);assert.equal(r.resolve('WJ_ty_total',w.actor,w.s),310,'Political persuasion does not become a year of free paid support');
for(const [topic,extras,expected]of [[3,{wj_ty_office:2,wj_ty_had_incumbent:0},100],[3,{wj_ty_office:2,wj_ty_had_incumbent:1},25],[3,{wj_ty_office:18},25],[3,{wj_ty_office:1},0],[7,{},0],[8,{wj_ty_law_kind:1},0],[8,{wj_ty_law_kind:10},25],[17,{},0],[18,{},0],[20,{},0],[21,{wj_ty_tier:1},50],[21,{wj_ty_tier:2},25],[21,{wj_ty_tier:3},0]]){w=world(topic);Object.assign(w.actor.vars,extras);assert.equal(r.resolve('WJ_ty_ai_case_bonus',w.actor,w.s),expected,'specific matter/subtype bonus '+topic);}
w=world(18);w.actor.vars.wj_ty_new_ai=1;w.actor.vars.wj_ty_seat_1=w.actor;w.actor.prestige_level=5;w.actor.influence=1000;w.people.forEach(c=>c.raw=-100);r.run('WJ_ty_ai_lobby_begin',w.actor,w.s);assert.equal(r.resolve('WJ_ty_ai_persuasion_gain',w.actor,w.s),0);assert(r.resolve('WJ_ty_total',w.actor,w.s)<r.resolve('WJ_ty_threshold',w.actor,w.s),'Great authority does not erase dynastic opposition');w.people.forEach(c=>c.raw=100);assert(r.resolve('WJ_ty_total',w.actor,w.s)>=r.resolve('WJ_ty_threshold',w.actor,w.s),'A genuinely united coalition can still approve a major matter');
// Raw actor, controller and zero/bounded capacity remain separate from vote points.
w=world();w.actor.prestige_level=5;w.actor.influence=1000;assert.equal(r.resolve('WJ_ty_ai_political_capacity',w.actor,w.s),28);w.actor.vars.wj_ty_proposer=w.king;w.king.prestige_level=5;w.king.influence=1000;assert.equal(r.resolve('WJ_ty_ai_political_capacity',w.actor,w.s),30);w.king.puppeteer=w.actor;assert(r.resolve('WJ_ty_ai_political_capacity',w.actor,w.s)<30,'Puppet does not get independent emperor authority');
// Strongly weighted capital appointment is available only for the existing paired-title gap.
w=world(3);w.actor.capitalEnvironment=true;w.king.capital_county={kingdom:{holder:w.king},duchy:{holder:w.king}};r.run('WJ_ty_personnel_ai_choose_office',w.actor,w.s,{DISMISS:'no'});assert.equal(w.actor.vars.wj_ty_office,18);assert.equal(Math.max(...draws.map(x=>x.w)),72);assert(w.actor.snapshotted);
const established=w.people[2];w.king.capital_county.kingdom.holder=established;w.king.capital_county.duchy.holder=established;delete w.actor.vars.wj_ty_office;r.run('WJ_ty_personnel_ai_choose_office',w.actor,w.s,{DISMISS:'no'});assert.notEqual(w.actor.vars.wj_ty_office,18,'High desire does not repeatedly replace an established paired capital governor');
// The manager requirement is its original stance band, never the total-score bonus.
w=world(9);w.actor.vars.wj_ty_proposer={};w.people[2].raw=24;assert(!r.check(triggers.WJ_ty_manager_ready.children,w.actor,w.s));w.people[2].raw=25;assert(r.check(triggers.WJ_ty_manager_ready.children,w.actor,w.s));
console.log('PASS production simplified AI: distinct matter bonuses, political capacity, ordinary fail/pass, major opposition/coalition, zero support transactions, temporary score lifetime, manager bands and capital weight72. Native RNG/clock/MP remain to test.');
