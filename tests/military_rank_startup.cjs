'use strict';
// Execute the real startup, vacancy pools and grant. Native iterators/RNG are fixtures.
const assert=require('node:assert/strict');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=p=>byName(parse(read(p))),walk=n=>[n,...(n.children||[]).flatMap(walk)];
const triggers={...defs('common/scripted_triggers/WJ_han_jin_office_triggers.txt'),...defs('common/scripted_triggers/WJ_contract_privilege_triggers.txt'),...defs('common/scripted_triggers/WJ_military_rank_names.txt'),...defs('common/scripted_triggers/WJ_military_rank_starting.txt'),...defs('common/scripted_triggers/WJ_military_rank_workflow.txt')};
const effects={...defs('common/scripted_effects/WJ_military_rank_names.txt'),...defs('common/scripted_effects/WJ_military_rank_workflow.txt')};
const actions=defs('common/on_action/WJ_military_rank_on_actions.txt');
const values=defs('common/script_values/WJ_military_rank_values.txt');
const body=n=>n.children.filter(x=>!['limit','trigger','modifier'].includes(x.key));
let engine;
engine=runner({effects,triggers,values,primitives:{
 has_trait:(c,s,n)=>c.traits.includes(n.value),
 vassal_contract_has_flag:(c,s,n)=>c.contracts.includes(n.value),
 custom_description:(c,s,n,p)=>engine.check(n.children.filter(x=>x.key!=='text'),c,s,p),
 target_is_de_jure_liege_or_above:(c,s,n)=>{assert.equal(n.value,'title:h_china');return c.han;},
 save_temporary_scope_as:(c,s,n)=>{s[n.value]=c;return true;},
 geographical_region:(c,s,n)=>c.regions.includes(n.value),
 any_vassal_or_below:(c,s,n,p)=>c.descendants.some(v=>engine.check(n.children,v,{...s,prev:c},p)),
 any_tributary:(c,s,n,p)=>(c.tributaries||[]).some(v=>engine.check(n.children,v,{...s,prev:c},p)),
 has_variable_list:(c,s,n)=>(c.lists?.[n.value]||[]).length>0,
},onEffect(n,c,s,p){
 if(n.key==='save_temporary_scope_as'){s[n.value]=c;return true;}
 if(n.key==='trigger_event'){
  if(n.children){(s.queue||=[]).push({character:c,action:one(n,'on_action').value,days:Number(one(n,'days').value)});}
  else (c.notifications||=[]).push(n.value);
  return true;
 }
 if(n.key==='random_list'){
  const available=n.children.filter(e=>engine.check(e.children.find(x=>x.key==='trigger')?.children||[],c,s,p));
  if(available.length)engine.execute(body(s.chooseLast?available.at(-1):available[0]),c,s,p);
  return true;
 }
 if(['every_ruler','every_vassal_or_below'].includes(n.key)){
  const candidates=n.key==='every_ruler'?s.rulers:c.descendants;
  for(const v of candidates){const prev=s.prev;s.prev=c;if(engine.check(n.children.find(x=>x.key==='limit')?.children||[],v,s,p))engine.execute(body(n),v,s,p);s.prev=prev;}
  return true;
 }
 if(n.key==='add_trait'){if(!c.traits.includes(n.value))c.traits.push(n.value);return true;}
 if(n.key==='remove_trait'){c.traits=c.traits.filter(x=>x!==n.value);return true;}
 // Contract privilege reconciliation has its own production test; no eligibility is mocked here.
 // Career grant executes in mingshi_career_combat.cjs; record this new shared exit here.
 if(n.key==='WJ_mingshi_on_formal_office'){c.careerGrantCallbacks=(c.careerGrantCallbacks||0)+1;return true;}
 if(n.key==='WJ_reconcile_contract_privileges_effect')return true;
 return false;
}});
function person(tier=2,{han=true,celestial=true,military=true,independent=false}={}){
 const title={tier,han,is_noble_family_title:false,tgp_is_minister_title:false};
 const c={is_alive:true,is_landed:true,is_independent_ruler:independent,tgp_has_minister_title:false,
  governmentFlags:celestial?['government_is_celestial']:[],contracts:military?['celestial_province_military']:[],flags:[],traits:[],vars:{},
  primary_title:title,titles:[title],counties:[title],descendants:[],capital_county:{title_province:{regions:['wj_jh_east_region']}}};
 c.top_liege=c;return c;
}
function realm(members,{celestial=true,han=true}={}){
 const r=person(6,{celestial,han,military:false,independent:true});r.descendants=members;
 r.counties=members.flatMap(c=>c.titles);for(const c of members)c.top_liege=r;return r;
}
const eligible=person(),civilian=person(2,{military:false}),foreign=person(2,{han:false}),wrongGovernment=person(2,{celestial:false});
const specialContract=person();specialContract.contracts=['celestial_province_industrial','celestial_civil_appointment'];
const already=person();already.traits=['WJ_mr_zhonglang_bei'];
const pending=person();pending.vars.WJ_mr_asker={id:'request'};
const dead=person();dead.is_alive=false;
const secondTitle=person(2,{han:false});secondTitle.titles.push({tier:2,han:true,is_noble_family_title:false,tgp_is_minister_title:false});
const belowNonCelestial=person(),overlord=realm([belowNonCelestial],{celestial:false});
const province=person(3),below=person();province.descendants=[below];
const hanRealm=realm([eligible,civilian,foreign,wrongGovernment,specialContract,already,pending,dead,secondTitle,province,below]);
const outsideRealm=realm([person(2,{han:false})],{han:false});
const state={root:hanRealm,rulers:[hanRealm,overlord,outsideRealm]};
engine.execute(one(actions.WJ_mr_new_game,'effect').children,hanRealm,state);
assert.deepEqual(state.queue.map(q=>q.character),[hanRealm,overlord],'Han de-jure land under a non-celestial overlord is still included; outside realms are not scheduled');
assert(state.queue.every(q=>q.days===1&&q.action==='WJ_mr_initial_ranks'));
// Realm allegiance can settle between lobby and the deferred callback.
overlord.is_independent_ruler=false;
for(const q of state.queue){assert(engine.check(one(actions[q.action],'trigger').children,q.character,state));engine.execute(one(actions[q.action],'effect').children,q.character,state);}
for(const c of [eligible,belowNonCelestial,secondTitle,province,below]){
 assert.equal(c.traits.filter(t=>t.startsWith('WJ_mr_')).length,1);
 assert.equal(c.careerGrantCallbacks,1);assert.equal(c.notifications.length,1);assert(!('WJ_mr_start_band'in c.vars)&&!('WJ_mr_choice'in c.vars));
}
for(const c of [civilian,foreign,wrongGovernment,specialContract,dead])assert.deepEqual(c.traits,[]);
assert.deepEqual(already.traits,['WJ_mr_zhonglang_bei']);assert(!already.notifications);
assert.deepEqual(pending.traits,[]);assert(pending.vars.WJ_mr_asker);
const before=eligible.traits.slice();engine.run('WJ_mr_initialize_rank',eligible,{root:hanRealm});assert.deepEqual(eligible.traits,before);assert.equal(eligible.notifications.length,1);
// Supported title tiers keep their existing weighted bands, not a new grading formula.
const init=effects.WJ_mr_initialize_rank;
const tierBranches=init.children[0].children.filter(n=>['if','else_if'].includes(n.key)).slice(0,2);
assert.deepEqual(tierBranches.map(n=>one(n,'random_list').children.map(e=>Number(e.key))),[[20,80],[10,90]]);
for(const tier of [2,3,4])for(const chooseLast of [false,true]){
 const c=person(tier);realm([c]);engine.run('WJ_mr_initialize_rank',c,{root:c.top_liege,chooseLast});
 assert.equal(c.traits.length,1);const rank=engine.number(values.WJ_mr_current_rank,c,{root:c.top_liege});
 assert(tier===2?[1,2].includes(rank):tier===3?[3,4].includes(rank):rank===5);
}
// The existing regular pool is unique; its original reserved pool is repeatable.
const assigned=[eligible,secondTitle,below].map(c=>c.traits[0]);assert.equal(new Set(assigned).size,assigned.length);
const allNames=Object.keys(defs('common/traits/WJ_military_rank_traits.txt'));
for(const tier of [2,3,4]){
 const occupied=allNames.map(t=>{const c=person();c.traits=[t];return c;});
 const noVacancy=person(tier);realm([...occupied,noVacancy]);engine.run('WJ_mr_initialize_rank',noVacancy,{root:noVacancy.top_liege});
 assert.equal(noVacancy.traits.length,1,'original reserved fallback still gives a supported military official a rank');
 const availability=triggers[noVacancy.traits[0]+'_available'];
 assert(!walk(availability).some(n=>n.key==='any_vassal_or_below'),'do not silently make regular unique names repeatable');
 assert.equal(noVacancy.notifications.length,1);assert(!('WJ_mr_choice'in noVacancy.vars));
}
assert(!walk(actions).some(n=>['on_game_load','monthly_playable_pulse','quarterly_playable_pulse'].includes(n.key)),'no recurrent global grant scan');
// A fixed historical military post is only present from the configured bookmark date.
const history=defs('history/characters/east_asian_liangzhou_180_200.txt').dong_min;
assert(!history.children.some(n=>n.key==='trait'&&n.value.startsWith('WJ_mr_')));
assert(one(history,'190.1.1').children.some(n=>n.key==='trait'&&n.value==='WJ_mr_jiangjun_zuo'));
console.log('PASS: full startup scheduling, Han de-jure secondary titles, military/celestial filtering, non-celestial overlord, indirect vassals, fixed/pending rank preservation, original tier bands and one grant notification.');
console.log('PASS: exhausted regular pools retain the original repeatable reserved fallback at all three supported title tiers; no recurrent grant scan. Native engine NOT_RUN.');
