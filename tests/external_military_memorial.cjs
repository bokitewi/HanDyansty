'use strict';
// Real preparation/serial/validation/quota/submission/grant/cleanup AST.
// Native tributary iterators, original contract eligibility, hooks, memory side effects and calendar expiry are fixtures.
const assert=require('node:assert/strict');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=f=>byName(parse(read(f))),walk=n=>[n,...(n.children||[]).flatMap(walk)];
const triggers={...defs('common/scripted_triggers/WJ_military_rank_names.txt'),...defs('common/scripted_triggers/WJ_military_rank_workflow.txt')};
Object.assign(triggers,defs('common/scripted_triggers/WJ_military_rank_starting.txt'));
Object.assign(triggers,defs('common/scripted_triggers/hd_baiguan_triggers.txt'));
const nativeZW=defs('common/scripted_triggers/WJ_zhongwai_triggers.txt');triggers.WJ_zw_valid=nativeZW.WJ_zw_valid;triggers.WJ_zw_retention=nativeZW.WJ_zw_retention;triggers.WJ_dasima_retention_trigger=defs('common/scripted_triggers/WJ_inner_court_triggers.txt').WJ_dasima_retention_trigger;
const effects={...defs('common/scripted_effects/WJ_military_rank_names.txt'),...defs('common/scripted_effects/WJ_military_rank_workflow.txt')};
Object.assign(effects,defs('common/scripted_effects/hd_court_stance_effects.txt'));
effects.WJ_save_military_handler=defs('common/scripted_effects/WJ_zhongwai_effects.txt').WJ_save_military_handler;
const interactions=defs('common/character_interactions/WJ_military_rank_interactions.txt');
const values={...defs('common/script_values/WJ_military_rank_values.txt')};
const allianceRule=defs('common/scripted_rules/00_rules.txt').is_alliance_valid;
const globalVars={}; values['global_var:hd_mr_active_request_count']=()=>globalVars.count;
let e,hanTitle;
values['"opinion(scope:actor)"']=(c,s)=>c.requesterOpinion??80;
values['"opinion(scope:WJ_mr_target)"']=(c,s)=>c.candidateOpinion??0;
e=runner({triggers,effects,values,primitives:{
 ...Object.fromEntries(['wj_mr_offer_gold','wj_mr_offer_prestige','wj_mr_offer_influence','wj_mr_offer_hook'].map(name=>['scope:'+name,(c,s)=>{assert(Object.hasOwn(s,name),'native unset option scope: '+name);return s[name]===true;}])),
 always:(c,s,n)=>n.value==='yes',
 is_diarch_of_target:(c,s,n,p)=>e.resolve(n.value,c,s,p)?.diarch===c,
 has_variable_list:(c,s,n)=>(c.lists?.[n.value]||[]).length>0,
 any_spouse:(c,s,n,p)=>!!c.spouse&&e.check(n.children,c.spouse,{...s,prev:c},p),
 betrothed:(c,s,n,p)=>c.betrothed===e.resolve(n.value,c,s,p),
 any_memory:()=>false,
 has_character_flag:(c,s,n)=>c.flags.includes(n.value),
 has_opinion_modifier:(c,s,n,p)=>c.opinions.some(o=>o.modifier===one(n,'modifier').value&&o.target===e.resolve(one(n,'target').value,c,s,p)),
 ...Object.fromEntries(['is_parent_of','is_child_of','is_sibling_of','is_grandparent_of','is_great_grandparent_of','is_grandchild_of','is_great_grandchild_of','is_uncle_or_aunt_of','is_nibling_of'].map(k=>[k,(c,s,n,p)=>(c.kin?.[k]||[]).includes(e.resolve(n.value,c,s,p))])),
 is_close_family_of:(c,s,n,p)=>(c.closeFamily||[]).includes(e.resolve(n.value,c,s,p)),
 is_extended_family_of:(c,s,n,p)=>(c.extendedFamily||[]).includes(e.resolve(n.value,c,s,p)),
 is_spouse_of:(c,s,n,p)=>c.spouse===e.resolve(n.value,c,s,p),
 WJ_mufu_member_valid:c=>c.mufuValid===true,
 ...Object.fromEntries(['disciple','student','elder','mentor','best_friend','friend','nemesis','rival','blood_brother'].map(kind=>['has_relation_'+kind,(c,s,n,p)=>(c.relations?.[kind]||[]).includes(e.resolve(n.value,c,s,p))])),
 is_target_in_variable_list:(c,s,n,p)=>{const name=one(n,'name').value,target=e.resolve(one(n,'target').value,c,s,p),expiry=c.listExpiry?.[name]?.get(target);return (c.lists?.[name]||[]).includes(target)&&(expiry===undefined||(s.current_date||0)<expiry);},
 custom_description:(c,s,n,p)=>e.check(n.children.filter(x=>x.key!=='text'),c,s,p),
 WJ_contract_sanjie_visible_trigger:c=>c.contracts.includes('celestial_province_military'),
 WJ_mr_starting_eligible:()=>false,
 WJ_inner_emperor_trigger:c=>c.highest_held_title_tier>=5&&c.is_independent_ruler&&c.governmentFlags.includes('government_is_celestial'),
 any_de_jure_county:c=>!!c.counties,
 target_is_de_jure_liege_or_above:(c,s,n,p)=>c.deJure===e.resolve(n.value,c,s,p),
 is_vassal_or_below_of:(c,s,n,p)=>{const lord=e.resolve(n.value,c,s,p);for(let v=c.liege;v;v=v.liege)if(v===lord)return true;return c.top_liege===lord&&c!==lord;},
 WJ_zw_not_superseded:c=>!c.top_liege.vars.wj_zw_holder||c===c.top_liege.vars.wj_zw_holder,
 has_trait:(c,s,n)=>c.traits.includes(n.value),
 has_trait_xp:()=>false,
 hd_cycle_is_divided_trigger:(c,s)=>s.divided!==false,
 hd_dc_in_china_trigger:c=>c.inChina!==false,
 has_hook:(c,s,n,p)=>c.hooks.some(h=>h.target===e.resolve(n.value,c,s,p)),
 has_usable_hook:(c,s,n,p)=>(c.usableHooks||[]).includes(e.resolve(n.value,c,s,p)),
 is_at_war_with:(c,s,n,p)=>(c.enemies||[]).includes(e.resolve(n.value,c,s,p)),
 is_allied_to:(c,s,n,p)=>(c.allies||[]).includes(e.resolve(n.value,c,s,p)),
 vassal_contract_has_flag:(c,s,n)=>c.contracts.includes(n.value),
 is_tributary_of:(c,s,n,p)=>c.suzerain===e.resolve(n.value,c,s,p),
 geographical_region:(c,s,n)=>c.regions.includes(n.value),
 any_vassal_or_below:(c,s,n,p)=>c.descendants.some(v=>e.check(n.children,v,{...s,prev:c},p)),
 any_tributary:(c,s,n,p)=>c.tributaries.some(v=>e.check(n.children,v,{...s,prev:c},p)),
 },onEffect(n,c,s,p){
 if(n.key==='add_character_flag'){const flag=n.children?one(n,'flag').value:n.value;if(!c.flags.includes(flag))c.flags.push(flag);return true;}
 if(n.key==='random_list'){const pool=n.children.filter(b=>e.check(b.children.find(x=>x.key==='trigger')?.children||[],c,s,p));if(pool.length)e.execute((s.chooseLast?pool.at(-1):pool[0]).children.filter(x=>!['trigger','modifier'].includes(x.key)),c,s,p);return true;}
 if(n.key==='add_to_variable_list'||n.key==='remove_list_variable'){const name=one(n,'name').value,target=e.resolve(one(n,'target').value,c,s,p);c.lists||={};let list=c.lists[name]||=[];if(n.key==='add_to_variable_list'){if(!list.includes(target))list.push(target);const years=n.children.find(v=>v.key==='years');if(years){c.listExpiry||={};c.listExpiry[name]||=new Map();c.listExpiry[name].set(target,(s.current_date||0)+Number(years.value)*365);}}else c.lists[name]=list.filter(x=>x!==target);return true;}
 if(n.key==='every_in_list'||n.key==='every_vassal_or_below'){const list=n.key==='every_in_list'?(c.lists?.[one(n,'variable').value]||[]):c.descendants;for(const x of [...list]){const ss={...s,prev:c};if(e.check(n.children.find(x=>x.key==='limit')?.children||[],x,ss,p))e.execute(n.children.filter(x=>!['limit','variable'].includes(x.key)),x,ss,p);}return true;}
 if(n.key==='set_global_variable'){globalVars.count=e.number(one(n,'value'),c,s,p);return true;}
 if(n.key==='change_global_variable'){globalVars.count+=e.number(one(n,'add'),c,s,p);return true;}
 if(n.key==='remove_global_variable'){delete globalVars.count;return true;}
 if(n.key==='trigger_event'){c.events.push({id:n.value,scopes:{...s}});return true;}
 if(n.key==='open_interaction_window'||n.key==='run_interaction'){c.submissions.push({kind:n.key,scopes:{...s}});return true;}
 if(n.key==='add_trait'){if(!c.traits.includes(n.value))c.traits.push(n.value);return true;}
 if(n.key==='remove_trait'){c.traits=c.traits.filter(t=>t!==n.value);return true;}
 if(n.key==='add_opinion'){c.opinions.push({target:e.resolve(one(n,'target').value,c,s,p),modifier:one(n,'modifier').value});return true;}
 if(n.key==='pay_treasury_to_gold'){const amount=e.number(one(n,'value'),c,s,p),target=e.resolve(one(n,'target').value,c,s,p);assert(c.treasury>=amount);c.treasury-=amount;target.gold+=amount;return true;}
 if(n.key==='pay_short_term_gold'){const amount=e.number(one(n,'gold'),c,s,p),target=e.resolve(one(n,'target').value,c,s,p);assert(amount>=0);c.gold-=amount;target.gold+=amount;return true;}
 if(n.key==='add_gold')assert(Number(n.value)>=0,'native add_gold forbids negative amounts');
 if(['add_gold','add_prestige','change_influence'].includes(n.key)){const key={add_gold:'gold',add_prestige:'prestige',change_influence:'influence'}[n.key];c[key]+=e.number(n,c,s,p);return true;}
 if(n.key==='use_hook'){const target=e.resolve(n.value,c,s,p);c.usableHooks=c.usableHooks.filter(x=>x!==target);return true;}
 if(n.key==='create_alliance'){const target=e.resolve(one(n,'target').value,c,s,p);assert.notEqual(c,target);const throughOwner=e.resolve(one(n,'allied_through_owner').value,c,s,p),throughTarget=e.resolve(one(n,'allied_through_target').value,c,s,p);assert(e.check(allianceRule.children,throughOwner,{...s,root:throughOwner,second:throughTarget}),'the production alliance reason must survive native validity checking, not merely enter allies[]');if(!c.allies.includes(target))c.allies.push(target);if(!target.allies.includes(c))target.allies.push(c);return true;}
 if(n.key==='add_hook'){c.hooks.push({target:e.resolve(one(n,'target').value,c,s,p),type:one(n,'type').value});return true;}
 if(n.key==='send_interface_toast'){c.toasts.push(n);return true;}
 if(n.key==='WJ_mingshi_on_formal_office'){c.officeCalls++;return true;}
 if(n.key==='WJ_life_record_military_rank')return true; // Independent memory feature; grant result is checked above.
 if(n.key==='WJ_reconcile_contract_privileges_effect'){const actual=one(defs('common/scripted_effects/WJ_contract_privilege_effects.txt').WJ_reconcile_contract_privileges_effect,'WJ_mr_reconcile');e.execute([actual],c,s,p);return true;} // Unrelated contract cleanup is a fixture; real military re-entry is executed.
 return false;
 }});
function person(tier=4,independent=true){
 const c={is_alive:true,is_landed:true,is_ruler:true,is_ai:false,is_independent_ruler:independent,highest_held_title_tier:tier,
  governmentFlags:['government_is_celestial'],contracts:[],flags:[],traits:[],vars:{},descendants:[],tributaries:[],events:[],submissions:[],opinions:[],hooks:[],toasts:[],officeCalls:0,gold:100,treasury:0,prestige:100,influence:100,allies:[],usableHooks:[],enemies:[]};
 Object.defineProperty(c,'title:h_china',{get:()=>hanTitle});
 c.tgp_has_minister_title=false;c.primary_title={tier,holder:c,is_noble_family_title:false,tgp_is_minister_title:false,is_landless_type_title:false,vars:{},counties:true};c.titles=[c.primary_title];c.top_liege=c;c.capital_county={title_province:{regions:['wj_jh_east_region']}};return c;
}
function setup(){delete globalVars.count;const crown=person(6),a=person(3),b=person(4);hanTitle=crown.primary_title;b.is_ai=true;a.suzerain=b.suzerain=crown;crown.tributaries=[a,b];const s={actor:a,recipient:b,root:a,current_date:0};for(const f of ['offer_gold','offer_prestige','offer_influence','offer_hook','ask_gold','ask_prestige','ask_influence','use_hook'])s['wj_mr_'+f]=false;return{crown,a,b,s};}
const run=(key,c,s,p)=>e.run(key,c,s,p),valid=(key,c,s)=>e.check(triggers[key].children,c,s);
// Tooltip evaluation visits sibling conditions even if a preceding existence check fails.
{
 const subject=triggers.WJ_mr_external_subject_valid;
 assert.deepEqual(subject.children.map(n=>n.key),['trigger_if','trigger_else']);
 const guard=one(one(subject,'trigger_if'),'limit').children;
 assert(guard.some(n=>n.key==='has_variable'&&n.value==='WJ_mr_external_kind'));
 assert(guard.some(n=>n.key==='exists'&&n.value==='var:WJ_mr_realm.holder'));
 const {b,crown,s}=setup();
 for(const vars of [{},{WJ_mr_realm:crown.primary_title},{WJ_mr_external_kind:2},{WJ_mr_external_kind:3,WJ_mr_realm:{}}]){
  b.vars=vars;
  assert.equal(valid('WJ_mr_external_subject_valid',b,s),false);
 }
}
function prepare(x,kind=2){
 x.s.recipient=kind===1?x.crown:x.b;delete x.s.secondary_recipient;delete x.s.wj_mr_external_final;
 const c=kind===1?x.a:x.b,def=interactions['WJ_mr_external_'+(kind===1?'self':'other')];
 assert(e.check(one(def,'is_shown').children,x.a,x.s),'native menu before redirect');
 assert(e.check(one(def,'is_valid').children,x.a,x.s),'shown entry is clickable');
 e.execute(one(def,'redirect').children,x.a,x.s);
 assert(e.check(one(def,'is_shown').children,x.a,x.s),'confirmation after redirect');
 assert(e.check(one(def,'can_send').children,x.a,x.s));
 e.execute(one(def,'on_accept').children,x.a,x.s);return c;
}
function choose(x,c,choice=1){c.vars.WJ_mr_choice=choice;run('WJ_mr_finish_choice',c,x.s);}
function approvalScopes(x,c){const reviewer=c.vars.WJ_mr_reviewer,event=reviewer.events.findLast(v=>v.id==='WJ_mr.2'&&v.scopes.WJ_mr_target===c&&v.scopes.WJ_mr_serial===c.vars.WJ_mr_serial);assert(event,'choice must automatically deliver the approval letter');assert.equal(c.vars.WJ_mr_phase,2);assert.equal(x.a.submissions.length,0,'no second interaction window or run_interaction');return event.scopes;}


function acceptExistingSelfOffer(target){const offer=target.events.findLast(v=>v.id==='WJ_mr.6');assert(offer,'self petitioner must receive the same native offer scroll');assert.equal(target.vars.WJ_mr_phase,4);const option=defs('events/WJ_military_rank_events.txt')['WJ_mr.6'].children.find(n=>n.key==='option'&&one(n,'name').value==='WJ_mr_offer_accept');assert(e.check(one(option,'trigger').children,target,offer.scopes));e.execute(option.children.filter(n=>!['name','trigger','ai_chance'].includes(n.key)),target,offer.scopes);}
// Recommendations settle and start the pair cooldown only after actual approval/grant.
let x=setup(),b=prepare(x);assert.equal(b.vars.WJ_mr_realm,x.crown.primary_title);assert.equal(globalVars.count,1);assert.equal(x.a.vars.WJ_mr_external_other_cooldown,undefined);assert.equal(b.traits.length,0);
choose(x,b);assert.equal(b.traits.length,0);assert.equal(b.opinions.length,0);assert.equal(x.a.hooks.length,0);assert.equal(b.allies.length,0);assert.equal(x.a.vars.WJ_mr_external_other_cooldown,undefined);
let submitted=approvalScopes(x,b);assert.equal(x.a.vars.WJ_mr_external_other_cooldown,undefined);assert.equal(x.a.listExpiry?.WJ_mr_external_other_recent?.get(b),undefined);assert.equal(x.a.vars.WJ_mr_external_self_cooldown,undefined);assert.equal(b.vars.WJ_mr_phase,2);
run('WJ_mr_commit',b,submitted);assert(b.traits.includes('WJ_mr_jiangjun_zhengdong'));assert.equal(b.vars.WJ_mr_award_realm,x.crown.primary_title);assert.equal(b.vars.WJ_mr_asker,undefined);assert.equal(globalVars.count,undefined);assert.equal(b.officeCalls,1);
assert(!x.a.events.some(v=>v.id==='WJ_mr.5'),'successful award must not emit a failure reply during contract reconciliation');assert.equal(b.events.find(v=>v.id==='WJ_mr.4').scopes.WJ_mr_grant_sender,x.crown);
assert(b.opinions.some(o=>o.target===x.a&&o.modifier==='WJ_mr_external_recommended_opinion'));assert(b.opinions.some(o=>o.target===x.crown&&o.modifier==='hd_court_honored_by_court_opinion'));assert.deepEqual(x.a.hooks,[{target:b,type:'favor_hook'}]);assert.equal(x.a.gold,100);assert.equal(x.a.prestige,100);assert(b.allies.includes(x.a));assert(x.a.allies.includes(b));
run('WJ_mr_commit',b,submitted);assert.equal(x.a.hooks.length,1);assert.equal(b.officeCalls,1);
// Self and other cooldowns are independent; opening and cancellation consume neither.
x=setup();x.a.primary_title.tier=4;x.a.highest_held_title_tier=4;b=prepare(x,1);run('WJ_mr_end_request',b,x.s);assert.equal(x.a.vars.WJ_mr_external_self_cooldown,undefined);b=prepare(x,1);choose(x,b);submitted=approvalScopes(x,b);run('WJ_mr_commit',b,submitted);acceptExistingSelfOffer(b);assert.equal(x.a.vars.WJ_mr_external_self_cooldown,1);assert.equal(x.a.vars.WJ_mr_external_other_cooldown,undefined);assert.equal(x.a.hooks.length,0);assert(!x.a.opinions.some(o=>o.target===x.a));
// Real occupancy is shared across internal and foreign realms; self and another court do not block.
x=setup();b=prepare(x);b.vars.WJ_mr_choice=1;const holder=person();holder.traits=['WJ_mr_jiangjun_zhengdong'];holder.suzerain=x.crown;x.crown.tributaries.push(holder);assert(!valid('WJ_mr_choice_valid',b,x.s));x.crown.tributaries.pop();holder.top_liege=x.crown;x.crown.descendants.push(holder);assert(!valid('WJ_mr_choice_valid',b,x.s));x.crown.descendants=[];b.traits=['WJ_mr_jiangjun_zhengdong'];assert(valid('WJ_mr_choice_valid',b,x.s));
const foreignCourt=person(6);holder.top_liege=foreignCourt;holder.suzerain=foreignCourt;foreignCourt.descendants=[holder];assert(valid('WJ_mr_choice_valid',b,x.s));
// A recommendation stops if a matching rank is acquired while choosing.
assert(!valid('WJ_mr_pending_valid',b,x.s));choose(x,b);assert.equal(b.vars.WJ_mr_asker,undefined);assert.deepEqual(b.traits,['WJ_mr_jiangjun_zhengdong']);assert.equal(b.officeCalls,0);assert.equal(x.a.hooks.length,0);assert(!b.opinions.some(o=>o.modifier==='WJ_mr_external_recommended_opinion'));
// Rejected or invalid recommendations send a real letter without charging resources or pair cooldown.
x=setup();b=prepare(x);choose(x,b);submitted=approvalScopes(x,b);run('WJ_mr_reply_failure',b,{...submitted,WJ_mr_serial:b.vars.WJ_mr_serial},{REASON:'rejected'});assert(x.a.events.some(v=>v.id==='WJ_mr.5'));assert.equal(b.vars.WJ_mr_asker,undefined);assert.equal(x.a.vars.WJ_mr_external_other_cooldown,undefined);assert(!x.a.lists?.WJ_mr_external_other_recent);assert.equal(x.a.hooks.length,0);
x=setup();b=prepare(x);const stale=b.vars.WJ_mr_serial;run('WJ_mr_end_request',b,x.s);b=prepare(x);run('WJ_mr_reply_failure',b,{...x.s,WJ_mr_serial:stale},{REASON:'rejected'});assert.equal(b.vars.WJ_mr_asker,x.a);x.a.suzerain=foreignCourt;assert(!valid('WJ_mr_pending_valid',b,x.s));run('WJ_mr_failure',b,x.s);assert.equal(b.vars.WJ_mr_asker,undefined);assert.equal(x.a.hooks.length,0);
// Current authority, rather than a stale nominal emperor, decides an external petition.
x=setup();const zw=person(5,false);zw.top_liege=x.crown;zw.liege=x.crown;zw.traits=['WJ_zhongwai'];x.crown.vars.wj_zw_holder=zw;b=prepare(x);assert.equal(b.vars.WJ_mr_reviewer,zw);assert(valid('WJ_mr_pending_valid',b,x.s));zw.traits=[];assert(!valid('WJ_mr_pending_valid',b,x.s));
// Below-duchy requesters and people owing no tribute cannot use either public preparation.
x=setup();x.a.highest_held_title_tier=2;assert(!valid('WJ_mr_external_requester',x.a,x.s));x.a.highest_held_title_tier=3;delete x.a.suzerain;assert(!valid('WJ_mr_external_requester',x.a,x.s));
// Reuse native change/death callbacks; only the affected parties' bounded in-flight index is traversed.
const actions=defs('common/on_action/WJ_military_rank_on_actions.txt');
x=setup();b=prepare(x);assert.deepEqual(x.a.lists.WJ_mr_external_requests,[b]);assert.deepEqual(x.crown.lists.WJ_mr_external_requests,[b]);x.a.is_alive=false;e.execute(one(actions.WJ_mr_death,'effect').children,x.a,x.s);assert.equal(b.vars.WJ_mr_asker,undefined);assert.equal(globalVars.count,undefined);assert.equal(x.a.lists.WJ_mr_external_requests.length,0);assert.equal(x.crown.lists.WJ_mr_external_requests.length,0);
x=setup();b=prepare(x);x.a.suzerain=foreignCourt;e.execute(one(actions.WJ_mr_after_change,'effect').children,x.a,x.s);assert.equal(b.vars.WJ_mr_asker,undefined);assert.equal(x.crown.lists.WJ_mr_external_requests.length,0);
// Internal direct grants preserve their previous path and never acquire foreign cooldowns or rewards.
x=setup();b=person(4,false);b.contracts=['celestial_province_military'];b.top_liege=b.liege=x.crown;x.crown.descendants=[b];const internalScopes={actor:x.crown,recipient:b,root:x.crown,current_date:0};e.execute(one(interactions.WJ_mr_propose,'on_accept').children,x.crown,internalScopes);assert(valid('WJ_mr_pending_valid',b,internalScopes));b.vars.WJ_mr_choice=1;run('WJ_mr_finish_choice',b,internalScopes);assert(b.traits.includes('WJ_mr_jiangjun_zhengdong'));assert.equal(b.events.filter(x=>x.id==='WJ_mr.4').length,1);assert.equal(x.crown.vars.WJ_mr_external_self_cooldown,undefined);assert.equal(x.crown.hooks.length,0);
const opinions=defs('common/opinion_modifiers/WJ_military_rank_opinions.txt');assert.equal(one(opinions.WJ_mr_external_recommended_opinion,'opinion').value,'50');assert.equal(one(opinions.WJ_mr_external_recommended_opinion,'years').value,'10');assert.equal(one(opinions.WJ_mr_external_recommended_opinion,'decaying').value,'yes');
for(const name of ['WJ_mr_external_self','WJ_mr_external_other'])assert(!interactions[name].children.some(n=>n.key==='cost'));
const cooldowns=walk(effects.WJ_mr_external_sent).filter(n=>n.key==='set_variable');assert.equal(cooldowns.length,1);for(const n of cooldowns)assert.equal(one(n,'years').value,'1');
assert(walk(effects.WJ_mr_finish_choice).some(n=>n.key==='NOT'&&n.children.some(c=>c.key==='has_variable'&&c.value==='WJ_mr_external_kind')),'both-AI foreign requests must still pass the formal on_send cooldown');
// Native resource fixtures execute only the shared real settlement after a successful grant.
x=setup();x.a.gold=400;x.s.wj_mr_offer_gold=true;b=prepare(x);assert.equal(x.a.gold,400);assert.equal(x.crown.gold,100);choose(x,b);submitted=approvalScopes(x,b);assert.equal(x.a.gold,400);run('WJ_mr_commit',b,submitted);assert.equal(x.a.gold,250);assert.equal(x.crown.gold,250);assert.equal(b.gold,100);run('WJ_mr_commit',b,submitted);assert.equal(x.a.gold,250);assert.equal(x.crown.gold,250);
x=setup();x.a.gold=400;x.s.wj_mr_offer_gold=true;b=prepare(x);choose(x,b);submitted=approvalScopes(x,b);x.a.gold=10;run('WJ_mr_commit',b,submitted);assert.equal(b.traits.length,0);assert.equal(x.crown.gold,100);assert.equal(x.a.gold,10);assert.equal(b.vars.WJ_mr_asker,undefined);
// Deterministic support: base -50 and no random/maybe branch, including the final current quote.
x=setup();x.s.recipient=x.crown;x.s.WJ_mr_target=x.b;x.crown.requesterOpinion=0;x.crown.is_ai=true;assert.equal(e.number(values.WJ_mr_external_score,x.a,x.s),-30);assert(!e.check(one(interactions.WJ_mr_external_other,'auto_accept').children,x.a,x.s));assert(!e.check(one(interactions.WJ_mr_external_other,'can_send').children,x.a,x.s));x.a.gold=400;x.s.wj_mr_offer_gold=true;x.s.wj_mr_offer_prestige=true;x.a.prestige=400;assert.equal(e.number(values.WJ_mr_external_score,x.a,x.s),10);assert(e.check(one(interactions.WJ_mr_external_other,'can_send').children,x.a,x.s));x.s.wj_mr_offer_influence=true;assert(!e.check(one(interactions.WJ_mr_external_other,'can_send').children,x.a,x.s)) // giving still requires the payer's balance

for(const name of ['WJ_mr_external_self','WJ_mr_external_other']){assert.equal(one(interactions[name],'ai_maybe').value,'no');assert.equal(one(interactions[name],'category').value,'interaction_category_vassal');}
// Recommending does not qualify a vassal or somebody owing tribute to another emperor.
x=setup();x.b.is_independent_ruler=false;assert(!e.check(triggers.WJ_mr_external_candidate.children,x.b,x.s,{CROWN:x.crown}));x.b.is_independent_ruler=true;x.b.suzerain=foreignCourt;assert(!e.check(triggers.WJ_mr_external_candidate.children,x.b,x.s,{CROWN:x.crown}));
// Real picker tiers, all current rank traits: no contract, geography, suzerain or draft can change the prefix.
function pickerTier(key,seen=new Set()){assert(!seen.has(key),key);seen.add(key);const def=triggers[key],direct=def?.children.find(n=>n.key==='primary_title')?.children.find(n=>n.key==='tier');if(direct)return {tier_county:2,tier_duchy:3,tier_kingdom:4}[direct.value];for(const n of def?.children||[])if(n.key.endsWith('_eligible')&&triggers[n.key])return pickerTier(n.key,seen);assert.fail('Missing actual selection tier '+key);}
const rankTraits=Object.keys(defs('common/traits/WJ_military_rank_traits.txt'));for(const trait of rankTraits){const c=person(4);c.traits=[trait];const rank=e.number(values.WJ_mr_current_rank,c,{});assert(rank>0,trait);const tier=pickerTier(trait+'_eligible');for(const t of [1,2,3,4,5,6]){c.primary_title.tier=t;assert.equal(valid('WJ_mr_tier_suitable',c,{}),t===tier,trait+' tier '+t);}delete c.primary_title;assert(!valid('WJ_mr_tier_suitable',c,{}),trait+' without a primary title');}
const loc=defs('common/customizable_localization/WJ_military_rank_loc.txt');assert(walk(loc.WJMRName).some(n=>n.key==='WJ_mr_tier_suitable'));assert(!walk(loc.WJMRName).some(n=>n.key==='WJ_mr_suitable'));
// All three resource contributions pass from proposer to handler, never from the recommended beneficiary.
for(const resource of ['gold','prestige','influence']){const direction='offer';
 x=setup();x.a[resource]=x.crown[resource]=500;x.s['wj_mr_'+direction+'_'+resource]=true;b=prepare(x);choose(x,b);submitted=approvalScopes(x,b);assert.equal(x.a[resource],500);run('WJ_mr_commit',b,submitted);assert.equal(x.a[resource],direction==='offer'?350:650);assert.equal(x.crown[resource],direction==='offer'?650:350);assert.equal(b[resource],100);
}
x=setup();x.a.primary_title.tier=x.a.highest_held_title_tier=4;x.a.gold=500;x.s.wj_mr_offer_gold=true;b=prepare(x,1);assert.equal(x.s.secondary_recipient,undefined);choose(x,b);submitted=approvalScopes(x,b);assert.equal(submitted.secondary_recipient,undefined);run('WJ_mr_commit',b,submitted);acceptExistingSelfOffer(b);assert.equal(x.a.gold,350);assert.equal(x.crown.gold,250);assert.equal(x.a.allies.length,0);
// Saved terms survive later option-scope changes; final support is also checked again.
x=setup();x.a.gold=500;x.s.wj_mr_offer_gold=true;b=prepare(x);x.s.wj_mr_offer_gold=false;choose(x,b);submitted=approvalScopes(x,b);run('WJ_mr_commit',b,submitted);assert.equal(x.a.gold,350);
x=setup();b=prepare(x);x.crown.is_ai=true;x.crown.requesterOpinion=-100;choose(x,b);assert(!x.crown.events.some(v=>v.id==='WJ_mr.2'));assert.equal(b.vars.WJ_mr_asker,undefined);assert(x.a.events.some(v=>v.id==='WJ_mr.5'));assert.equal(x.a.vars.WJ_mr_external_other_cooldown,undefined);
// A passing AI score must not trigger auto_accept: native GetAnswerReason would hide every modifier.
for(const name of ['WJ_mr_external_self','WJ_mr_external_other']){
 x=setup();x.crown.is_ai=true;x.crown.requesterOpinion=100;x.a.gold=x.a.prestige=x.a.influence=500;
 const def=interactions[name];const scope={...x.s,recipient:name.endsWith('self')?x.crown:x.b};e.execute(one(def,'redirect').children,x.a,scope);
 assert(e.number(values.WJ_mr_external_score,x.crown,scope)>0);assert(!e.check(one(def,'auto_accept').children,x.crown,scope),'AI green must use scored reasons, not a forced-accept description');
 assert(e.check(one(def,'can_send').children,x.a,scope));assert.equal(one(def,'ai_maybe').value,'no');assert.equal(one(def,'ai_min_reply_days').value,'0');assert.equal(one(def,'ai_max_reply_days').value,'0');
 assert(walk(one(def,'ai_accept')).some(n=>n.key==='WJ_mr_external_acceptance_modifier'));
 x.crown.requesterOpinion=-100;assert(e.number(values.WJ_mr_external_score,x.crown,scope)<0);assert(!e.check(one(def,'auto_accept').children,x.crown,scope));assert(!e.check(one(def,'can_send').children,x.a,scope));
 x.crown.is_ai=false;assert(e.check(one(def,'auto_accept').children,x.crown,scope),'human handler decides after rank selection, not in preparation');
 assert(!walk(one(def,'auto_accept')).some(n=>n.key==='custom_tooltip'||String(n.value).includes('WJ_mr_target')),'answer tooltip must not read an effect-only target scope');
}
// Native acceptance breakdown and the readiness value must sum the same real sources.
const acceptance=defs('common/scripted_modifiers/WJ_military_rank_modifiers.txt').WJ_mr_external_acceptance_modifier;
x=setup();x.s.recipient=x.crown;x.s.WJ_mr_target=x.b;for(const f of ['wj_mr_offer_gold','wj_mr_offer_hook'])x.s[f]=true;
for(const nativeRoot of [x.a,x.crown]){let total=0;for(const n of acceptance.children){if(e.check(n.children.filter(c=>!['add','desc'].includes(c.key)),nativeRoot,x.s))total+=e.number(one(n,'add'),nativeRoot,x.s);}assert.equal(total,e.number(values.WJ_mr_external_score,nativeRoot,x.s),'native acceptance root is recipient; the score must match preparation');}
// Retain the existing native portrait, acceptance and option components; only route this heading into 4+4.
for(const f of ['gui/interaction_confirmation.gui','gui/WJ_mufu_recruit_ui.gui']){const source=read(f);assert(source.includes("Localize('WJ_mr_external_options')"));assert(source.includes("Localize('WJ_ci_request_options')"));}
const confirmation=read('gui/interaction_confirmation.gui');assert(confirmation.includes('vbox_character_interaction_three_characters'));assert(confirmation.includes('hbox_character_interaction_acceptance'));
for(const name of ['WJ_mr_external_self','WJ_mr_external_other'])assert.equal(interactions[name].children.filter(n=>n.key==='send_option').length,4);
for(const f of ['localization/simp_chinese/mechanisms/WJ_military_and_districts_l_simp_chinese.yml','localization/english/mechanisms/zz_tr_WJ_military_and_districts_l_english.yml']){
 const source=read(f);assert(source.startsWith('\ufeff'));for(const key of ['recipient_secondary_WJ_mr_submit','recipient_secondary_WJ_mr_external_other'])assert(source.includes(' '+key+':0 '));
}
// Current native menu order: raw actor/recipient first; redirect is not an entry prerequisite.
for(const kind of [1,2]){
 x=setup();x.crown.is_ai=true;x.crown.requesterOpinion=-100;x.b.requesterOpinion=100;x.s.recipient=kind===1?x.crown:x.b;
 const def=interactions[kind===1?'WJ_mr_external_self':'WJ_mr_external_other'];assert.equal(x.s.WJ_mr_target,undefined);assert.equal(x.s.secondary_recipient,undefined);
 assert(e.check(one(def,'is_shown').children,x.a,x.s));assert(e.check(one(def,'is_valid').children,x.a,x.s));
 assert.equal(e.number(values.WJ_mr_external_score,x.a,x.s),-80,'preview uses court handler, not the clicked beneficiary');
 e.execute(one(def,'redirect').children,x.a,x.s);assert.equal(x.s.recipient,x.crown);assert(!e.check(one(def,'can_send').children,x.a,x.s));
}
function ministers(x){const dasima=person(4,false),zw=person(5,false);for(const m of [dasima,zw]){m.top_liege=m.liege=x.crown;x.crown.descendants.push(m);}dasima.vars.wj_dasima_emperor=x.crown;dasima.vars.wj_dasima_realm=x.crown.primary_title;x.crown.vars.wj_dasima_holder=dasima;zw.traits=['WJ_zhongwai'];x.crown.vars.wj_zw_holder=zw;return{dasima,zw};}
// Current court targets: Zhongwai suppresses Dasima display; the emperor remains visible.
x=setup();let ms=ministers(x);assert(!e.check(one(interactions.WJ_mr_external_self,'is_shown').children,x.a,{...x.s,recipient:ms.dasima}));for(const clicked of [x.crown,ms.zw]){
 const q={...x.s,recipient:clicked};assert(e.check(one(interactions.WJ_mr_external_self,'is_shown').children,x.a,q));assert(e.check(one(interactions.WJ_mr_external_self,'is_valid').children,x.a,q));
 e.execute(one(interactions.WJ_mr_external_self,'redirect').children,x.a,q);assert.equal(q.recipient,ms.zw);
 assert.equal(e.number(values.WJ_mr_external_opinion,x.a,q),40);
}
ms.zw.traits=[];let q={...x.s,recipient:x.crown};e.execute(one(interactions.WJ_mr_external_self,'redirect').children,x.a,q);assert.equal(q.recipient,ms.dasima);assert(e.check(triggers.WJ_mr_external_handler.children,ms.dasima,q,{CROWN:x.crown}));assert(!e.check(triggers.WJ_mr_external_handler.children,x.crown,q,{CROWN:x.crown}));
// Real dasima can receive and approve a petition; stale role changes invalidate it rather than silently changing the payee.
x=setup();ms=ministers(x);ms.zw.traits=[];b=prepare(x);assert.equal(b.vars.WJ_mr_reviewer,ms.dasima);choose(x,b);submitted=approvalScopes(x,b);run('WJ_mr_commit',b,submitted);assert(b.traits.includes('WJ_mr_jiangjun_zhengdong'));
x=setup();ms=ministers(x);ms.zw.traits=[];b=prepare(x);ms.dasima.vars.wj_dasima_emperor=person(6);assert(!valid('WJ_mr_pending_valid',b,x.s));q={...x.s,recipient:x.crown};e.execute(one(interactions.WJ_mr_external_self,'redirect').children,x.a,q);assert.equal(q.recipient,x.crown);
// Cooldown stays visible. Petitioners and candidates must serve the same court.
x=setup();x.a.vars.WJ_mr_external_self_cooldown=1;x.s.recipient=x.crown;assert(e.check(one(interactions.WJ_mr_external_self,'is_shown').children,x.a,x.s));assert(!e.check(one(interactions.WJ_mr_external_self,'is_valid').children,x.a,x.s));delete x.a.vars.WJ_mr_external_self_cooldown;x.b.suzerain=foreignCourt;assert(!e.check(one(interactions.WJ_mr_external_other,'is_shown').children,x.a,{...x.s,recipient:x.b}));assert(!e.check(one(interactions.WJ_mr_external_other,'is_valid').children,x.a,{...x.s,recipient:x.b}));
const terms=walk(effects.WJ_mr_external_terms_effect);assert(!terms.some(n=>n.key==='add_gold'&&Number(n.value)<0));assert.equal(terms.filter(n=>n.key==='pay_short_term_gold').length,1);
for(const def of ['WJ_mr_external_self','WJ_mr_external_other']){assert(!walk(interactions[def]).some(n=>n.key==='ai_potential'));assert.equal(one(one(interactions[def],'is_valid'),'WJ_mr_external_subjects_valid').value,'yes');assert(!interactions[def].children.some(n=>n.key==='is_valid_showing_failures_only'));}
for(const source of [interactions.WJ_mr_external_self,interactions.WJ_mr_external_other,...Object.values(triggers)])assert(!walk(source).some(n=>n.key==='custom_description'&&n.children?.some(c=>c.key==='text'&&c.value?.startsWith('WJ_mr_external_'))),'external conditions must use explicit tooltip keys, not generated negative perspectives');
// The superseded demand/coercion quotes may only be cleaned up, never honored after the rule change.
x=setup();b=prepare(x);b.vars.wj_mr_ask_gold=1;assert(!valid('WJ_mr_pending_valid',b,x.s));run('WJ_mr_failure',b,x.s);assert.equal(b.vars.wj_mr_ask_gold,undefined);assert.equal(x.a.gold,100);assert.equal(x.crown.gold,100);
for(const name of ['WJ_mr_external_self','WJ_mr_external_other'])assert.deepEqual(interactions[name].children.filter(n=>n.key==='send_option').map(n=>one(n,'flag').value),['wj_mr_offer_gold','wj_mr_offer_prestige','wj_mr_offer_influence','wj_mr_offer_hook']);
for(const tree of [effects.WJ_mr_external_terms_effect,values.WJ_mr_external_score,acceptance])assert(!walk(tree).some(n=>/wj_mr_(ask_|use_hook)/.test(n.value||'')));
// Preparation only previews the same reward body used at actual successful commitment.
assert(walk(effects.WJ_mr_external_prepare_preview).some(n=>n.key==='WJ_mr_external_recommendation_reward'));assert(walk(effects.WJ_mr_commit).some(n=>n.key==='WJ_mr_external_recommendation_reward'));
for(const name of ['WJ_mr_external_self','WJ_mr_external_other'])assert(walk(one(interactions[name],'on_accept')).some(n=>n.key==='show_as_tooltip'&&walk(n).some(c=>c.key==='WJ_mr_external_prepare_preview')));
const cn=read('localization/simp_chinese/mechanisms/WJ_military_and_districts_l_simp_chinese.yml');assert(cn.includes("为[WJ_mr_target.Custom('WJ_GetLinkedUIName')]拟定军职后，交给朝廷裁定"));
assert(read('gui/WJ_mufu_recruit_ui.gui').includes("Localize('WJ_mr_external_options')), '(int32)2'"));
// Redirect must not leak self-petition into an unrelated ruler's right-click menu.
x=setup();q={...x.s,recipient:x.b};assert(!e.check(one(interactions.WJ_mr_external_self,'is_shown').children,x.a,q));e.execute(one(interactions.WJ_mr_external_self,'redirect').children,x.a,q);assert(!e.check(one(interactions.WJ_mr_external_self,'is_shown').children,x.a,q));
// Active court grant: current user rule, no era/geography gate, actual emperor or regent authority.
const hd=defs('common/scripted_triggers/hd_court_triggers.txt');Object.assign(triggers,hd);
const grant=defs('common/character_interactions/hd_court_privilege_interactions.txt').hd_court_grant_rank_interaction;
function courtSetup(){const z=setup();z.b.gold=300;z.crown.prestige=500;return z;}
const rankEvents=Object.values(defs('events/WJ_military_rank_events.txt'));
function chooseCourtRank(actor,target,chooseLast=false){
 const picker=actor.events.findLast(v=>v.id==='WJ_mr.1'&&v.scopes.WJ_mr_target===target);assert(picker,'player granter must receive the existing rank picker');assert.equal(target.vars.WJ_mr_external_kind,3);assert.equal(target.vars.WJ_mr_asker,actor);assert(valid('WJ_mr_pending_valid',target,picker.scopes));
 const options=rankEvents.flatMap(event=>(event.children||[]).filter(n=>n.key==='option')).filter(option=>walk(option).some(n=>n.key==='set_variable'&&one(n,'name').value==='WJ_mr_choice')&&e.check(one(option,'trigger').children,actor,picker.scopes));assert(options.length,'original picker must offer an eligible rank');
 const option=chooseLast?options.at(-1):options[0];e.execute(option.children.filter(n=>!['name','trigger','show_as_unavailable','ai_chance','add_internal_flag'].includes(n.key)),actor,{...picker.scopes,root:actor});assert.equal(target.vars.WJ_mr_asker,undefined);assert(!actor.events.some(v=>v.id==='WJ_mr.5'),'manual court award cannot send a petition failure reply');assert.equal(actor.events.filter(v=>v.id==='WJ_mr.2').length,0);assert.equal(target.events.filter(v=>v.id==='WJ_mr.4').length,1);assert.equal(target.events.find(v=>v.id==='WJ_mr.4').scopes.WJ_mr_grant_sender,actor);assert.equal(actor.lists?.WJ_mr_external_requests?.length||0,0);
}
function executeCourtGrant(actor,target,context={actor,recipient:target}){const before=[...target.traits],gold=target.gold,treasury=target.treasury;e.execute(one(grant,'on_accept').children,actor,context);if(target.vars.WJ_mr_external_kind===3){assert.deepEqual(target.traits,before,'opening the picker cannot auto-award');assert.equal(target.gold,gold);assert.equal(target.treasury,treasury);chooseCourtRank(actor,target,context.chooseLast);}}

const grantCheck=(field,actor,recipient,extra={})=>e.check(one(grant,field).children,actor,{actor,recipient,current_date:0,...extra});
// The native sender rechecks is_valid after is_shown; there is no second display gate.
const grantCanSend=(actor,recipient,extra={})=>grantCheck('is_shown',actor,recipient,extra)&&grantCheck('is_valid',actor,recipient,extra);
assert.equal(one(grant,'common_interaction').value,'yes');assert(!grant.children.some(n=>n.key==='send_option'||n.key==='options_heading'),'court grant has fixed terms, no checkbox costs');
assert.equal(one(grant,'category').value,one(defs('common/character_interactions/00_character_interactions.txt').offer_vassalization_interaction,'category').value);
assert(!grant.children.some(n=>['cost','cooldown','cooldown_against_recipient'].includes(n.key)),'opening/cancelling cannot charge native payment or cooldown');
assert.equal(one(grant,'ai_min_reply_days').value,'0');assert.equal(one(grant,'ai_max_reply_days').value,'0');assert.equal(one(grant,'ai_maybe').value,'no');assert.equal(one(grant,'can_send_despite_rejection').value,'no');assert.equal(one(one(one(grant,'auto_accept'),'scope:recipient'),'is_ai').value,'no','human beneficiary waits for the named offer, while AI keeps scored acceptance');
x=courtSetup();const actualRegent=person(5,false);actualRegent.prestige=500;actualRegent.top_liege=actualRegent.liege=x.crown;x.crown.diarch=actualRegent;
ms=ministers(x);ms.zw.prestige=500;x.crown.primary_title.vars={hd_court_regent:ms.zw};x.b.inChina=false;
assert(!grantCheck('is_shown',ms.zw,x.b),'stale court record alone grants no authority');
x.crown.puppeteer=actualRegent;
assert(!grantCheck('is_shown',ms.zw,x.b),'another controller cannot authorize the recorded minister');
x.crown.puppeteer=ms.zw;
for(const actor of [actualRegent,ms.zw])for(const divided of [true,false]){assert(grantCheck('is_shown',actor,x.b,{divided}));assert(grantCheck('is_valid',actor,x.b,{divided}));assert(grantCanSend(actor,x.b,{divided}));}
assert(!grantCheck('is_shown',ms.dasima,x.b),'petition handler priority is not active court-grant authority');
assert(grantCheck('is_shown',x.crown,x.b),'actual Zhongwai disables but does not hide the emperor entry');assert(!grantCheck('is_valid',x.crown,x.b));assert(!grantCanSend(x.crown,x.b));ms.zw.traits=[];assert(grantCheck('is_shown',x.crown,x.b),'a stale cached Zhongwai pointer without the trait cannot block the emperor');
x.b.traits=['WJ_mr_jiangjun_zhengdong'];assert(grantCheck('is_shown',x.crown,x.b));assert(!grantCheck('is_valid',x.crown,x.b));assert(!grantCanSend(x.crown,x.b));x.b.traits=[];x.b.vars.WJ_mr_asker=x.a;assert(!grantCanSend(actualRegent,x.b));delete x.b.vars.WJ_mr_asker;
for(const change of [c=>delete c.suzerain,c=>c.suzerain=foreignCourt,c=>c.is_independent_ruler=false,c=>c.governmentFlags=[]]){x=courtSetup();change(x.b);assert.equal(grantCheck('is_shown',x.crown,x.b),x.b.is_independent_ruler&&x.b.governmentFlags.includes('government_is_celestial'));assert(!grantCheck('is_valid',x.crown,x.b));assert(!grantCanSend(x.crown,x.b));}
x=courtSetup();x.crown.is_ai=false;x.crown.prestige=50;assert(grantCheck('is_available',x.crown,x.b));x.crown.is_ai=true;assert(!grantCheck('is_available',x.crown,x.b));x.crown.prestige=300;assert(grantCheck('is_available',x.crown,x.b));
// Native is_available has ROOT=actor, with no named interaction actor/recipient scopes.
x=courtSetup();assert(e.check(one(grant,'is_available').children,x.crown,{}));const newZW=person(5,false);newZW.liege=newZW.top_liege=x.crown;newZW.traits=['WJ_zhongwai'];x.crown.descendants.push(newZW);assert.equal(x.crown.vars.wj_zw_holder,undefined);assert(e.check(one(grant,'is_available').children,x.crown,{}),'actual trait cannot hide the entry at actor-only availability');assert(grantCheck('is_shown',x.crown,x.b));assert(!grantCheck('is_valid',x.crown,x.b));assert(!grantCanSend(x.crown,x.b));
// The emperor cannot become an external requester even if a native suzerain link resolves to self.
x=courtSetup();x.crown.suzerain=x.crown;assert(!valid('WJ_mr_external_requester',x.crown,{}));for(const name of ['WJ_mr_external_self','WJ_mr_external_other']){const sc={actor:x.crown,recipient:x.b};assert(!e.check(one(interactions[name],'is_available').children,x.crown,{}));assert(!e.check(one(interactions[name],'is_shown').children,x.crown,sc));e.execute(one(interactions[name],'redirect').children,x.crown,sc);assert.equal(sc.recipient,x.b);}
// Initial awards and below-identity ranks use existing pools; matching/above ranks are blocked.
for(const tier of [2,3,4])for(const regent of [false,true])for(const ranked of (tier===2?[false]:[false,true])){
 x=courtSetup();x.b.primary_title.tier=x.b.highest_held_title_tier=tier;const official=person(5,false);official.prestige=500;official.top_liege=official.liege=x.crown;x.crown.diarch=official;const actor=regent?official:x.crown;actor.is_ai=true;
 const occupied=person(4);occupied.suzerain=x.crown;occupied.traits=['WJ_mr_jiangjun_zhengdong'];x.crown.tributaries.push(occupied);
 if(ranked)x.b.traits=['WJ_mr_xiaowei_huqiang'];
 const context={actor,recipient:x.b,current_date:0,divided:false,chooseLast:regent};assert(grantCanSend(actor,x.b));
 // Fixed prestige is settled only by the successful grant body.
 actor.prestige=500;
 executeCourtGrant(actor,x.b,context);assert.equal(actor.prestige,350);assert.equal(actor.gold,250);assert.equal(x.b.gold,150);
 assert.equal(x.b.traits.length,1);assert.notEqual(x.b.traits[0],'WJ_mr_jiangjun_zhengdong');assert.equal(x.b.vars.WJ_mr_award_realm,hanTitle);assert.equal(x.b.events.length,1);assert.equal(x.b.events[0].scopes.WJ_mr_grant_sender,actor);assert.equal(x.b.officeCalls,1);
 for(const name of ['WJ_mr_realm','WJ_mr_reviewer','WJ_mr_choice','WJ_mr_start_band','WJ_mr_asker'])assert.equal(x.b.vars[name],undefined,name);assert(!x.b.flags.includes('hd_court_rank_granting'));assert.equal(x.b.top_liege,x.b);assert.equal(x.b.opinions.length,1);assert.equal(x.b.opinions[0].target,actor);assert.equal(x.b.opinions[0].modifier,'hd_court_granted_rank_opinion');assert.equal(actor.hooks.length,0);assert.equal(x.b.allies.length,0);
 delete x.b.suzerain;e.execute(one(grant,'on_accept').children,actor,context);assert.equal(x.b.events.length,1,'a late reply after allegiance loss cannot grant or settle again');assert.equal(actor.gold,250);assert.equal(x.b.gold,150);assert.equal(x.b.opinions.length,1);
}
// An abolished Han throne hides safely; outside regional rank names still have the original generic pool.
x=courtSetup();hanTitle.holder=undefined;assert(!grantCheck('is_shown',x.crown,x.b));assert(!grantCanSend(x.crown,x.b));
x=courtSetup();x.b.inChina=false;x.b.capital_county.title_province.regions=[];executeCourtGrant(x.crown,x.b);assert.equal(x.b.traits.length,1);
// Reply-time allegiance, authority and pending requests are revalidated before touching a draft.
for(const change of [z=>z.b.gold=149,z=>{const m=person(5,false);m.traits=['WJ_zhongwai'];z.crown.descendants.push(m);},z=>z.b.suzerain=foreignCourt,z=>z.b.is_independent_ruler=false,z=>z.b.vars.WJ_mr_asker=z.a]){
 x=courtSetup();assert(grantCanSend(x.crown,x.b));change(x);e.execute(one(grant,'on_accept').children,x.crown,{actor:x.crown,recipient:x.b});assert.equal(x.b.traits.length,0);assert.equal(x.b.opinions.length,0);assert.equal(x.b.vars.WJ_mr_realm,undefined);
}
x=courtSetup();const formerRegent=person(5,false);formerRegent.prestige=500;x.crown.diarch=formerRegent;assert(grantCanSend(formerRegent,x.b));delete x.crown.diarch;e.execute(one(grant,'on_accept').children,formerRegent,{actor:formerRegent,recipient:x.b});assert.equal(x.b.traits.length,0);
// Preview is the same fixed settlement body, with no transfer until actual acceptance/grant.
x=courtSetup();const preview=one(one(grant,'on_accept'),'show_as_tooltip');assert(walk(preview).some(n=>n.key==='hd_court_rank_grant_terms_effect'));assert(walk(effects.hd_court_grant_rank_effect).some(n=>n.key==='hd_court_rank_grant_terms_effect'));
e.execute([preview],x.crown,{actor:x.crown,recipient:x.b});assert.equal(x.b.gold,300);assert.equal(x.crown.gold,100);assert.equal(x.b.opinions.length,0);assert.equal(x.b.traits.length,0);
x.b.gold=149;assert(grantCheck('is_shown',x.crown,x.b));assert(!grantCheck('is_valid',x.crown,x.b));assert(!grantCanSend(x.crown,x.b));
const courtOpinions=defs('common/opinion_modifiers/hd_court_opinions.txt');const fixedGratitude=courtOpinions.hd_court_granted_rank_opinion;assert.equal(one(fixedGratitude,'opinion').value,'30');assert.equal(one(fixedGratitude,'years').value,'10');assert.equal(one(fixedGratitude,'decaying').value,'yes');assert.equal(one(fixedGratitude,'stacking').value,'no');assert.equal(one(courtOpinions.hd_court_honored_by_court_opinion,'opinion').value,'20','other honors are unchanged');
assert.equal(walk(effects.hd_court_rank_grant_terms_effect).filter(n=>n.key==='add_prestige'&&n.value==='-150').length,1);
// Fixed compensation uses treasury first, otherwise all 150 personal gold; no split or double debit.
for(const [treasury,gold,canPay,remainingTreasury,remainingGold]of [[300,0,true,150,0],[300,300,true,150,300],[149,300,true,149,150],[0,150,true,0,0],[149,149,false,149,149]]){
 x=courtSetup();x.b.treasury=treasury;x.b.gold=gold;assert.equal(grantCanSend(x.crown,x.b),canPay);executeCourtGrant(x.crown,x.b);assert.equal(x.b.treasury,remainingTreasury);assert.equal(x.b.gold,remainingGold);assert.equal(x.crown.gold,canPay?250:100);assert.equal(x.b.traits.length,canPay?1:0);assert.equal(x.b.opinions.length,canPay?1:0);
}
// Re-evaluate the preferred source when replying; exhausted treasury can fall back to personal gold.
x=courtSetup();x.b.treasury=300;x.b.gold=200;assert(grantCanSend(x.crown,x.b));x.b.treasury=0;executeCourtGrant(x.crown,x.b);assert.equal(x.b.gold,50);assert.equal(x.crown.gold,250);
// Unrelated court menus keep the identical actor/recipient after the new petition queries.
for(const actorKind of ['emperor','regent']){
 x=setup();let courtActor=x.crown;if(actorKind==='regent'){ms=ministers(x);x.crown.primary_title.vars={hd_court_regent:ms.zw};x.crown.puppeteer=ms.zw;courtActor=ms.zw;}
 const menu={...x.s,actor:courtActor,recipient:x.b};assert(e.check(one(grant,'is_shown').children,courtActor,menu));
 const originalTarget=menu.recipient;for(const name of ['WJ_mr_external_self','WJ_mr_external_other'])e.execute(one(interactions[name],'redirect').children,courtActor,menu);
 assert.equal(menu.actor,courtActor);assert.equal(menu.recipient,originalTarget);assert.equal(menu.secondary_recipient,undefined);assert.equal(menu.WJ_mr_target,undefined);assert(e.check(one(grant,'is_shown').children,courtActor,menu));
 // Replay the former unconditional body: it changed the same clicked target to the court handler.
 courtActor.suzerain=x.crown;const unguarded={...x.s,actor:courtActor,recipient:x.b};const nativeRedirect=one(one(interactions.WJ_mr_external_self,'redirect'),'if');e.execute(nativeRedirect.children.filter(n=>n.key!=='limit'),courtActor,unguarded);assert.notEqual(unguarded.recipient,x.b);assert(!e.check(one(grant,'is_shown').children,courtActor,unguarded));
}
// Existing court stance scores stay unchanged; all reason lines now print the native signed VALUE.
const grantAcceptance=one(grant,'ai_accept');for(const [stance,expected]of [['zunhan',100],['moni',-60],['none',0]])for(const ranked of [false,true]){
 x=courtSetup();if(stance!=='none')x.b.vars.hd_court_stance='flag:'+stance;if(ranked)x.b.traits=['WJ_mr_jiangjun_zhengdong'];let score=0;for(const n of grantAcceptance.children.filter(n=>n.key==='modifier'))if(e.check(n.children.filter(c=>!['add','desc'].includes(c.key)),x.b,{actor:x.crown,recipient:x.b}))score+=e.number(one(n,'add'),x.b,{actor:x.crown,recipient:x.b});assert.equal(score,expected+(ranked?0:20)-15);
}
assert.equal(one(one(grantAcceptance,'opinion_modifier'),'desc').value,'hd_court_rank_reason_opinion');assert.equal(one(one(grantAcceptance,'opinion_modifier'),'multiplier').value,'0.5');
for(const file of ['localization/simp_chinese/hd_court_l_simp_chinese.yml','localization/english/zz_tr_hd_court_l_english.yml']){const source=read(file);assert(source.startsWith('\ufeff'));const lines=source.split(/\r?\n/);const reasonLines=lines.filter(l=>/^ hd_court_reason_/.test(l));assert(reasonLines.some(l=>l.startsWith(' hd_court_reason_moni:')));for(const line of reasonLines)assert(line.includes('$VALUE|=+0$'),line);assert.equal(lines.filter(l=>l.startsWith(' hd_court_rank_no_zhongwai_tt:')).length,1);}
assert.equal(one(one(grant,'is_valid'),'hd_court_rank_grant_valid_trigger').value,'yes');assert(!grant.children.some(n=>n.key==='can_send'));
for(const [section,rule] of [['use_diplomatic_range','hd_gx_range_use_engine_trigger'],['is_valid_showing_failures_only','hd_gx_range_valid_trigger']]){
 const range=one(grant,section);
 assert.deepEqual(range.children.map(x=>x.key),[rule]);
 assert.deepEqual(one(range,rule).children.map(x=>[x.key,x.value]),[['ACTOR','scope:actor'],['RECIPIENT','scope:recipient']]);
}
assert(walk(triggers.hd_court_rank_grant_valid_trigger).some(n=>n.key==='hd_court_rank_no_zhongwai_trigger'));assert(walk(triggers.hd_court_rank_no_zhongwai_trigger).some(n=>n.key==='text'&&n.value==='hd_court_rank_no_zhongwai_tt'));
// No eligible suzerain or cross-court target: hide. Other failures still show their reason.
for(const mode of ['no_requester_tribute','wrong_requester_suzerain','low_requester_tier','cooldown','pending'])for(const kind of ['self','other']){
 x=setup();if(mode==='no_requester_tribute')delete x.a.suzerain;if(mode==='wrong_requester_suzerain')x.a.suzerain=foreignCourt;if(mode==='low_requester_tier')x.a.primary_title.tier=x.a.highest_held_title_tier=2;
 if(mode==='cooldown'){if(kind==='self')x.a.vars.WJ_mr_external_self_cooldown=1;else{x.a.lists||={};x.a.lists.WJ_mr_external_other_recent=[x.b];}}if(mode==='pending')(kind==='self'?x.a:x.b).vars.WJ_mr_asker=person();
 const def=interactions['WJ_mr_external_'+kind],sc={...x.s,recipient:kind==='self'?x.crown:x.b};const visible=!['no_requester_tribute','wrong_requester_suzerain'].includes(mode);
 assert.equal(e.check(one(def,'is_available').children,x.a,{}),mode!=='no_requester_tribute',kind+' availability '+mode);
 assert.equal(e.check(one(def,'is_shown').children,x.a,sc),visible,kind+' visibility '+mode);
 assert(!e.check(one(def,'is_valid').children,x.a,sc),kind+' disabled '+mode);
 const original=sc.recipient;e.execute(one(def,'redirect').children,x.a,sc);assert.equal(sc.recipient,original,'disabled menu cannot redirect or set up a request');e.execute(one(def,'on_accept').children,x.a,sc);assert.equal(x.a.gold,100);assert.equal(x.b.gold,100);assert.equal(x.crown.gold,100);assert.equal(x.a.events.length,0);assert.equal(x.b.events.length,0);
}
x=setup();delete x.b.suzerain;let sc={...x.s,recipient:x.b};assert(!e.check(one(interactions.WJ_mr_external_other,'is_shown').children,x.a,sc));assert(!e.check(one(interactions.WJ_mr_external_other,'is_valid').children,x.a,sc));assert.equal(sc.recipient,x.b);
for(const tier of [1,2,3,4,5,6]){x=setup();x.a.primary_title.tier=x.a.highest_held_title_tier=tier;assert.equal(e.check(one(interactions.WJ_mr_external_self,'is_available').children,x.a,{}),tier<5);assert.equal(e.check(one(interactions.WJ_mr_external_other,'is_shown').children,x.a,{...x.s,recipient:x.b}),tier<5);}
for(const alter of [z=>z.is_independent_ruler=false,z=>z.governmentFlags=[]]){x=setup();alter(x.a);assert(!e.check(one(interactions.WJ_mr_external_self,'is_available').children,x.a,{}));assert(!e.check(one(interactions.WJ_mr_external_other,'is_available').children,x.a,{}));}
for(const tier of [5,6]){x=courtSetup();x.b.primary_title.tier=x.b.highest_held_title_tier=tier;assert(grantCheck('is_shown',x.crown,x.b),'independent celestial ruler stays visible regardless of rank');assert(!grantCheck('is_valid',x.crown,x.b));assert(!grantCanSend(x.crown,x.b));}
x=setup();ms=ministers(x);assert(!e.check(one(interactions.WJ_mr_external_self,'is_shown').children,x.a,{...x.s,recipient:ms.dasima}));ms.zw.traits=[];assert(e.check(one(interactions.WJ_mr_external_self,'is_shown').children,x.a,{...x.s,recipient:ms.dasima}));assert(e.check(one(interactions.WJ_mr_external_self,'is_valid').children,x.a,{...x.s,recipient:ms.dasima}));
// Display hints do not authorize an unrelated recipient or advance currency/cooldown state.
x=setup();assert(e.check(triggers.WJ_mr_external_subjects_valid.children,x.a,{...x.s,recipient:x.b}));assert(!valid('WJ_mr_external_prepare_valid',x.a,{...x.s,recipient:x.b}));assert(!x.a.vars.WJ_mr_external_other_cooldown);assert(!x.b.vars.WJ_mr_asker);
assert(read('localization/simp_chinese/hd_court_l_simp_chinese.yml').includes('hd_court_grant_rank_interaction: "册封军职"'));
// Real realm allegiance is mandatory even when the engine's independence flag says yes.
for(const kind of ['self','other']){
 x=setup();x.a.top_liege=x.a.liege=x.crown;const def=interactions['WJ_mr_external_'+kind],sc={...x.s,recipient:kind==='self'?x.crown:x.b};assert.equal(x.a.is_independent_ruler,true);assert(!e.check(one(def,'is_available').children,x.a,{}));assert(!e.check(one(def,'is_shown').children,x.a,sc));assert(!e.check(one(def,'is_valid').children,x.a,sc));assert(!e.check(one(def,'can_send').children,x.a,sc));e.execute(one(def,'on_accept').children,x.a,sc);assert.equal(x.a.events.length,0);assert.equal(x.b.events.length,0);assert.equal(x.a.gold,100);
}
x=courtSetup();x.b.top_liege=x.b.liege=x.crown;let badTarget={...x.s,recipient:x.b};assert.equal(x.b.is_independent_ruler,true);assert(!e.check(one(interactions.WJ_mr_external_other,'is_shown').children,x.a,badTarget));assert(!e.check(one(interactions.WJ_mr_external_other,'is_valid').children,x.a,badTarget));assert(!grantCheck('is_shown',x.crown,x.b));assert(!grantCheck('is_valid',x.crown,x.b));assert(!grantCanSend(x.crown,x.b));e.execute(one(grant,'on_accept').children,x.crown,{actor:x.crown,recipient:x.b});assert.equal(x.b.traits.length,0);assert.equal(x.b.gold,300);assert.equal(x.crown.gold,100);
// A missing suzerain must fail the raw menu, explicit native gate and send gate.
for(const kind of ['self','other']){x=setup();delete x.a.suzerain;const def=interactions['WJ_mr_external_'+kind],sc={...x.s,recipient:kind==='self'?x.crown:x.b};assert(!e.check(one(def,'is_shown').children,x.a,sc));assert(!e.check(one(def,'is_valid').children,x.a,sc));assert(!e.check(one(def,'can_send').children,x.a,sc));}
// An open external draft cannot outlive the requester government or empire-tier boundary.
for(const kind of ['self','other'])for(const change of [a=>a.governmentFlags=[],a=>{a.primary_title.tier=a.highest_held_title_tier=5;}]){
 x=setup();const def=interactions['WJ_mr_external_'+kind],sc={...x.s,recipient:kind==='self'?x.crown:x.b};e.execute(one(def,'redirect').children,x.a,sc);assert(e.check(one(def,'is_valid').children,x.a,sc));change(x.a);assert(!e.check(one(def,'is_valid').children,x.a,sc));assert(!e.check(one(def,'can_send').children,x.a,sc));e.execute(one(def,'on_accept').children,x.a,sc);assert.equal(x.a.events.length,0);assert.equal(x.b.events.length,0);assert.equal(x.a.gold,100);
}
// Already-ranked no longer adds an acceptance penalty; the base -50 and unranked +20 remain.
x=setup();x.b.traits=['WJ_mr_xiaowei_huqiang'];let raw={...x.s,recipient:x.b};assert.equal(e.number(values.WJ_mr_external_score,x.crown,raw),-10);let redirected={...raw};e.execute(one(interactions.WJ_mr_external_other,'redirect').children,x.a,redirected);assert.equal(e.number(values.WJ_mr_external_score,x.crown,redirected),-10);redirected.wj_mr_external_final=true;assert.equal(e.number(values.WJ_mr_external_score,x.crown,redirected),-10);
x=setup();x.a.traits=['WJ_mr_jiangjun_zhengdong'];raw={...x.s,recipient:x.crown};assert.equal(e.number(values.WJ_mr_external_score,x.crown,raw),-10);raw={...x.s,recipient:x.b};assert.equal(e.number(values.WJ_mr_external_score,x.crown,raw),10,'the unranked beneficiary retains the existing +20 bonus');
for(const ranked of [false,true]){x=setup();if(ranked)x.b.traits=['WJ_mr_jiangjun_zhengdong'];raw={...x.s,recipient:x.b};let sum=0;for(const n of acceptance.children)if(e.check(n.children.filter(c=>!['add','desc'].includes(c.key)),x.crown,raw))sum+=e.number(one(n,'add'),x.crown,raw);assert.equal(sum,e.number(values.WJ_mr_external_score,x.crown,raw));}
assert(!Object.keys(values).some(k=>k.includes('already_ranked')));assert(!walk(one(grant,'ai_accept')).some(n=>n.value==='WJ_mr_reason_already_ranked'));assert(!walk(acceptance).some(n=>n.value==='WJ_mr_reason_already_ranked'));
x=courtSetup();x.b.traits=['WJ_mr_xiaowei_huqiang'];assert(grantCheck('is_valid',x.crown,x.b));assert(grantCanSend(x.crown,x.b),'ranks below the current identity still allow correction');
// No successful new selection: retain the old rank without transferring the fixed compensation.
x.crown.is_ai=true;const selection=effects.WJ_mr_random_selection;effects.WJ_mr_random_selection={...selection,children:[]};
try{e.execute(one(grant,'on_accept').children,x.crown,{actor:x.crown,recipient:x.b});assert.deepEqual(x.b.traits,['WJ_mr_xiaowei_huqiang']);assert.equal(x.b.gold,300);assert.equal(x.crown.gold,100);assert.equal(x.b.opinions.length,0);assert.equal(x.b.events.length,0);}finally{effects.WJ_mr_random_selection=selection;}
// Match or exceed the identity: nomination and active grant remain visible but unusable.
const representativeRank=['','WJ_mr_xiaowei_huqiang','WJ_mr_zhonglang_zhenwei','WJ_mr_zhonglang_dong','WJ_mr_jiangjun_huwei','WJ_mr_jiangjun_zhengdong'];
for(const [tier,minimum]of [[2,1],[3,3],[4,5]])for(let rank=0;rank<=5;rank++){
 x=courtSetup();x.b.primary_title.tier=x.b.highest_held_title_tier=tier;x.b.traits=rank?[representativeRank[rank]]:[];
 assert.equal(e.number(values.WJ_mr_current_rank,x.b,{}),rank);const allowed=rank<minimum;
 assert.equal(valid('WJ_mr_external_rank_needed',x.b,{}),allowed,'identity '+tier+' rank '+rank);
 assert(grantCheck('is_shown',x.crown,x.b));assert.equal(grantCanSend(x.crown,x.b),allowed,'grant identity '+tier+' rank '+rank);
 const def=interactions.WJ_mr_external_other,menu={...x.s,recipient:x.b};assert(e.check(one(def,'is_shown').children,x.a,menu));
 assert.equal(e.check(one(def,'is_valid').children,x.a,menu),allowed);
 e.execute(one(def,'redirect').children,x.a,menu);assert.equal(e.check(one(def,'can_send').children,x.a,menu),allowed);
 if(!allowed){e.execute(one(def,'on_accept').children,x.a,menu);e.execute(one(grant,'on_accept').children,x.crown,{actor:x.crown,recipient:x.b});assert.deepEqual(x.b.traits,[representativeRank[rank]]);assert.equal(x.b.officeCalls,0);assert.equal(x.b.events.length,0);assert.equal(x.b.opinions.length,0);assert.equal(x.crown.gold,100);assert.equal(x.b.gold,300);}
 else{executeCourtGrant(x.crown,x.b);const after=e.number(values.WJ_mr_current_rank,x.b,{});assert(after>rank);assert(after>=minimum);assert.equal(x.b.traits.length,1);assert.equal(x.b.officeCalls,1);assert.equal(x.b.opinions.length,1);assert.equal(x.crown.gold,250);assert.equal(x.b.gold,150);}
}
// A matching duke is blocked; becoming a king with that same rank opens both interactions again.
x=courtSetup();x.b.primary_title.tier=x.b.highest_held_title_tier=3;x.b.traits=['WJ_mr_zhonglang_dong'];assert(!grantCanSend(x.crown,x.b));assert(!valid('WJ_mr_external_rank_needed',x.b,{}));x.b.primary_title.tier=x.b.highest_held_title_tier=4;assert(grantCanSend(x.crown,x.b));assert(e.check(one(interactions.WJ_mr_external_other,'is_valid').children,x.a,{...x.s,recipient:x.b}));
// Late matching ranks invalidate a formal petition without paying the promised contribution.
x=setup();x.a.gold=400;x.s.wj_mr_offer_gold=true;b=prepare(x);choose(x,b);submitted=approvalScopes(x,b);b.traits=['WJ_mr_jiangjun_zhengdong'];assert(!valid('WJ_mr_pending_valid',b,submitted));assert(!valid('WJ_mr_event_valid',x.crown,submitted));run('WJ_mr_commit',b,submitted);assert.deepEqual(b.traits,['WJ_mr_jiangjun_zhengdong']);assert.equal(b.vars.WJ_mr_asker,undefined);assert.equal(b.officeCalls,0);assert.equal(x.a.gold,400);assert.equal(x.crown.gold,100);assert.equal(b.opinions.length,0);assert.equal(x.a.hooks.length,0);assert.equal(b.allies.length,0);
// Self petitions retain the old matching-rank behavior, with no -50 contribution.
x=setup();x.a.primary_title.tier=x.a.highest_held_title_tier=4;x.a.traits=['WJ_mr_jiangjun_zhengdong'];b=prepare(x,1);assert.equal(e.number(values.WJ_mr_external_score,x.crown,x.s),-10);choose(x,b);submitted=approvalScopes(x,b);run('WJ_mr_commit',b,submitted);acceptExistingSelfOffer(b);assert.deepEqual(b.traits,['WJ_mr_jiangjun_zhengdong']);assert.equal(b.officeCalls,1);assert.equal(b.vars.WJ_mr_asker,undefined);assert.equal(x.a.hooks.length,0);
// No redundant hidden submit interaction; the external continuation only delivers the original letter event.
assert.equal(interactions.WJ_mr_external_submit,undefined);
const continuation=one(effects.WJ_mr_finish_choice,'if').children.find(n=>n.key==='else_if'&&walk(one(n,'limit')).some(c=>c.key==='has_variable'&&c.value==='WJ_mr_external_kind'));
assert(continuation);assert(!walk(continuation).some(n=>n.key==='open_interaction_window'||n.key==='run_interaction'));assert(walk(continuation).some(n=>n.key==='trigger_event'&&n.value==='WJ_mr.2'));
// Native menu scopes may omit all unselected checkboxes: never dereference an unset option.
x=setup();for(const name of ['wj_mr_offer_gold','wj_mr_offer_prestige','wj_mr_offer_influence','wj_mr_offer_hook'])delete x.s[name];x.s.recipient=x.b;assert.equal(e.number(values.WJ_mr_external_score,x.crown,x.s),10);
// The rank event receives only its saved target/serial; saved terms and current handler rebuild everything else.
x=setup();x.a.gold=x.a.prestige=500;x.crown.is_ai=true;x.crown.requesterOpinion=0;x.s.wj_mr_offer_gold=x.s.wj_mr_offer_prestige=true;b=prepare(x);b.vars.WJ_mr_choice=1;
const pickerContext={WJ_mr_target:b,WJ_mr_serial:b.vars.WJ_mr_serial,root:x.a,current_date:0};run('WJ_mr_finish_choice',b,pickerContext);submitted=approvalScopes(x,b);assert.equal(e.number(values.WJ_mr_external_score,x.crown,submitted),10);assert.equal(x.a.gold,500);assert.equal(x.a.prestige,500);assert.equal(x.crown.events.filter(v=>v.id==='WJ_mr.2').length,1);
pickerContext.current_date=8;run('WJ_mr_finish_choice',b,pickerContext);assert.equal(x.crown.events.filter(v=>v.id==='WJ_mr.2').length,1);assert.equal(x.a.listExpiry?.WJ_mr_external_other_recent?.get(b),undefined);run('WJ_mr_commit',b,submitted);assert.equal(x.a.gold,350);assert.equal(x.a.prestige,350);assert.equal(x.crown.gold,250);assert.equal(b.vars.WJ_mr_asker,undefined);
// An old phase-one draft left by the second window can be reopened by the same proposer and completed once.
x=setup();x.a.gold=500;x.s.wj_mr_offer_gold=true;b=prepare(x);b.vars.WJ_mr_choice=1;const oldSerial=b.vars.WJ_mr_serial;assert.equal(b.vars.WJ_mr_phase,1);assert(!grantCanSend(x.crown,b));b=prepare(x);assert.equal(b.vars.WJ_mr_serial,oldSerial);assert.equal(globalVars.count,1);choose(x,b);submitted=approvalScopes(x,b);run('WJ_mr_commit',b,submitted);assert.equal(b.vars.WJ_mr_asker,undefined);assert.equal(x.a.gold,350);assert.equal(x.crown.gold,250);assert.equal(globalVars.count,undefined);
// Execute the real approval-letter options after automatic delivery: approve, amend or decline.
const approvalLetter=defs('events/WJ_military_rank_events.txt')['WJ_mr.2'];
for(const response of ['approve','amend','decline']){
 x=setup();x.a.gold=500;x.s.wj_mr_offer_gold=true;b=prepare(x);choose(x,b);submitted={...approvalScopes(x,b),root:x.crown};
 const option=approvalLetter.children.find(n=>n.key==='option'&&one(n,'name').value==='WJ_mr_'+response);assert(option);assert(e.check(one(option,'trigger').children,x.crown,submitted));e.execute(option.children.filter(n=>!['name','trigger','ai_chance'].includes(n.key)),x.crown,submitted);
 if(response==='amend'){assert.equal(b.vars.WJ_mr_editing,true);assert(x.crown.events.some(v=>v.id==='WJ_mr.1'));b.vars.WJ_mr_choice=5;run('WJ_mr_finish_choice',b,submitted);}
 assert.equal(b.vars.WJ_mr_asker,undefined);assert.equal(x.crown.events.filter(v=>v.id==='WJ_mr.2').length,1);assert.equal(x.a.submissions.length,0);assert.equal(x.a.gold,response==='decline'?500:350);assert.equal(b.officeCalls,response==='decline'?0:1);if(response==='decline'){assert.equal(x.a.hooks.length,0);assert(!x.a.lists.WJ_mr_external_other_recent);assert(x.a.events.some(v=>v.id==='WJ_mr.5'));}
}
// Both actual player court authorities use the original picker at every supported title tier.
for(const tier of [2,3,4])for(const regent of [false,true]){
 x=courtSetup();x.b.primary_title.tier=x.b.highest_held_title_tier=tier;const officer=person(5,false);officer.prestige=500;officer.liege=officer.top_liege=x.crown;x.crown.diarch=officer;const granter=regent?officer:x.crown;granter.prestige=500;
 assert(grantCanSend(granter,x.b));e.execute(one(grant,'on_accept').children,granter,{actor:granter,recipient:x.b});assert.equal(x.b.traits.length,0);assert.equal(granter.gold,100);assert.equal(x.b.gold,300);assert.equal(granter.events.filter(v=>v.id==='WJ_mr.1').length,1);chooseCourtRank(granter,x.b,regent);assert.equal(granter.prestige,350);assert.equal(granter.gold,250);assert.equal(x.b.gold,150);assert.deepEqual(x.b.opinions.map(v=>v.modifier),['hd_court_granted_rank_opinion']);assert.equal(granter.hooks.length,0);assert.equal(x.b.allies.length,0);assert.equal(x.b.vars.WJ_mr_phase,undefined);assert.equal(globalVars.count,undefined);
}
// Cancel uses the real existing picker option: no military title, compensation or stranded pending request.
x=courtSetup();e.execute(one(grant,'on_accept').children,x.crown,{actor:x.crown,recipient:x.b});let courtPicker=x.crown.events.find(v=>v.id==='WJ_mr.1'),cancel=defs('events/WJ_military_rank_events.txt')['WJ_mr.1'].children.find(n=>n.key==='option'&&one(n,'name').value==='WJ_mr_cancel');assert(e.check(one(cancel,'trigger').children,x.crown,courtPicker.scopes));e.execute(cancel.children.filter(n=>!['name','trigger','ai_chance','add_internal_flag','is_cancel_option'].includes(n.key)),x.crown,courtPicker.scopes);assert.equal(x.b.traits.length,0);assert.equal(x.b.vars.WJ_mr_asker,undefined);assert.equal(x.crown.gold,100);assert.equal(x.b.gold,300);assert.equal(x.crown.lists.WJ_mr_external_requests.length,0);assert.equal(globalVars.count,undefined);
// Actual loss of payment/authority while the picker is open still fails; it cannot be mistaken for success.
for(const change of [z=>{z.b.gold=149;z.b.treasury=149;},z=>{delete z.crown.diarch;}]){
 x=courtSetup();const officer=person(5,false);officer.prestige=500;officer.liege=officer.top_liege=x.crown;x.crown.diarch=officer;e.execute(one(grant,'on_accept').children,officer,{actor:officer,recipient:x.b});courtPicker=officer.events.find(v=>v.id==='WJ_mr.1');change(x);assert(!valid('WJ_mr_event_valid',officer,courtPicker.scopes));run('WJ_mr_failure',x.b,courtPicker.scopes);assert.equal(x.b.traits.length,0);assert.equal(officer.gold,100);assert.equal(x.b.vars.WJ_mr_asker,undefined);assert(!officer.events.some(v=>v.id==='WJ_mr.5'));assert.equal(globalVars.count,undefined);
}
// Only the in-progress commit suppresses re-entry cancellation; invalid waiting petitions still fail normally.
x=setup();x.a.gold=500;x.s.wj_mr_offer_gold=true;b=prepare(x);choose(x,b);submitted=approvalScopes(x,b);x.a.gold=149;run('WJ_mr_reconcile',b,submitted);assert.equal(b.traits.length,0);assert.equal(b.vars.WJ_mr_asker,undefined);assert.equal(x.crown.gold,100);assert.equal(x.a.events.filter(v=>v.id==='WJ_mr.5').length,1);
// Success writes only this proposer/beneficiary pair; legacy actor-global timers no longer block.
x=setup();x.a.vars.WJ_mr_external_other_cooldown=1;b=prepare(x);choose(x,b);submitted=approvalScopes(x,b);run('WJ_mr_commit',b,submitted);
assert.equal(x.a.listExpiry.WJ_mr_external_other_recent.get(b),365);assert(!e.check(triggers.WJ_mr_external_other_ready.children,b,{current_date:0},{REQUESTER:x.a}));
const otherBeneficiary=person(4),otherProposer=person(3);assert(e.check(triggers.WJ_mr_external_other_ready.children,otherBeneficiary,{current_date:0},{REQUESTER:x.a}));assert(e.check(triggers.WJ_mr_external_other_ready.children,b,{current_date:0},{REQUESTER:otherProposer}));assert(e.check(triggers.WJ_mr_external_other_ready.children,b,{current_date:365},{REQUESTER:x.a}));
// Cancel a real recommendation with all four terms: no payment, hook, pair cooldown or stranded draft.
x=setup();x.a.gold=x.a.prestige=x.a.influence=500;x.s.wj_mr_offer_gold=x.s.wj_mr_offer_prestige=x.s.wj_mr_offer_influence=x.s.wj_mr_offer_hook=true;b=prepare(x);const recommendationPicker=x.a.events.find(v=>v.id==='WJ_mr.1');
assert(e.check(one(cancel,'trigger').children,x.a,recommendationPicker.scopes));e.execute(cancel.children.filter(n=>!['name','trigger','ai_chance','add_internal_flag','is_cancel_option'].includes(n.key)),x.a,recommendationPicker.scopes);assert.deepEqual([x.a.gold,x.a.prestige,x.a.influence],[500,500,500]);assert.equal(x.crown.gold,100);assert.equal(x.crown.hooks.length,0);assert(!x.a.lists.WJ_mr_external_other_recent);assert.equal(b.vars.WJ_mr_asker,undefined);assert.equal(globalVars.count,undefined);assert(valid('WJ_mr_external_entry',b,{actor:x.a}));
// Court cancel keeps prestige and pair timer intact; authority/payment loss before choosing does too.
x=courtSetup();e.execute(one(grant,'on_accept').children,x.crown,{actor:x.crown,recipient:x.b});courtPicker=x.crown.events.find(v=>v.id==='WJ_mr.1');assert.equal(x.crown.prestige,500);assert(!x.crown.lists.hd_court_rank_recent_recipients);
e.execute(cancel.children.filter(n=>!['name','trigger','ai_chance','add_internal_flag','is_cancel_option'].includes(n.key)),x.crown,courtPicker.scopes);assert.equal(x.crown.prestige,500);assert(grantCanSend(x.crown,x.b));assert(!x.crown.lists.hd_court_rank_recent_recipients);
e.execute(one(grant,'on_accept').children,x.crown,{actor:x.crown,recipient:x.b});courtPicker=x.crown.events.findLast(v=>v.id==='WJ_mr.1');x.crown.prestige=149;run('WJ_mr_finish_choice',x.b,courtPicker.scopes);assert.equal(x.crown.prestige,149);assert.equal(x.b.gold,300);assert(!x.crown.lists.hd_court_rank_recent_recipients);assert.equal(x.b.vars.WJ_mr_asker,undefined);
x=courtSetup();executeCourtGrant(x.crown,x.b);assert.equal(x.crown.prestige,350);assert.equal(x.crown.listExpiry.hd_court_rank_recent_recipients.get(x.b),5*365);x.b.traits=[];assert(!grantCanSend(x.crown,x.b));
const courtOther=person(4);courtOther.suzerain=x.crown;courtOther.gold=300;assert(grantCanSend(x.crown,courtOther));const courtOfficer=person(5,false);courtOfficer.prestige=500;courtOfficer.liege=courtOfficer.top_liege=x.crown;x.crown.diarch=courtOfficer;assert(grantCanSend(courtOfficer,x.b));assert(grantCanSend(x.crown,x.b,{current_date:5*365}));
// Native validity must contain real triggers, not the unrecognised hidden_trigger wrapper from the game log.
for(const definition of [grant,interactions.WJ_mr_external_self,interactions.WJ_mr_external_other])assert(!walk(one(definition,'is_valid')).some(n=>n.key==='hidden_trigger'));
assert(read('common/scripted_modifiers/WJ_military_rank_modifiers.txt').startsWith('\ufeff'));
// Preview construction may visit restore before any draft exists: do not read a nonexistent serial.
x=setup();const emptyPreview={actor:x.crown,recipient:x.b};run('WJ_mr_restore',x.b,emptyPreview);assert.equal(emptyPreview.WJ_mr_serial,undefined);assert.equal(x.b.vars.WJ_mr_serial,undefined);assert(!valid('WJ_mr_event_valid',x.crown,emptyPreview));
// Evaluate the actual inline native ai_accept branches for the reported +14 opinion example.
x=courtSetup();x.b.requesterOpinion=28;const reportedScopes={actor:x.crown,recipient:x.b},reportedReasons=[];
for(const n of one(grant,'ai_accept').children){if(n.key==='modifier'&&e.check(n.children.filter(v=>!['add','desc'].includes(v.key)),x.b,reportedScopes))reportedReasons.push({key:one(n,'desc').value,value:e.number(one(n,'add'),x.b,reportedScopes)});if(n.key==='opinion_modifier')reportedReasons.push({key:one(n,'desc').value,value:x.b.requesterOpinion*Number(one(n,'multiplier').value)});}
assert(reportedReasons.some(n=>n.key==='WJ_mr_reason_grant_need'&&n.value===20));assert(reportedReasons.some(n=>n.key==='WJ_mr_reason_grant_cost'&&n.value===-15));assert.equal(reportedReasons.reduce((n,r)=>n+r.value,0),19);assert.equal(reportedReasons.length,3,'the current production grant must show opinion, appointment need and payment burden');
// Human beneficiaries decide on the named rank before any trait, fee, reward or pair timer.
const offerEvent=defs('events/WJ_military_rank_events.txt')['WJ_mr.6'];
function offerOption(key){return offerEvent.children.find(n=>n.key==='option'&&one(n,'name').value==='WJ_mr_offer_'+key);}
function respondOffer(target,event,key){const option=offerOption(key);assert(e.check(one(option,'trigger').children,target,event.scopes));e.execute(option.children.filter(n=>!['name','trigger','ai_chance'].includes(n.key)),target,event.scopes);return option;}
for(const kind of [1,2,3])for(const response of ['accept','decline']){
 x=kind===3?courtSetup():setup();if(kind===1){x.a.primary_title.tier=x.a.highest_held_title_tier=4;}x.b.is_ai=false;x.a.gold=500;x.s.wj_mr_offer_gold=true;
 let initiator,reviewer;
 if(kind===3){initiator=reviewer=x.crown;e.execute(one(grant,'on_accept').children,initiator,{actor:initiator,recipient:x.b});const picker=initiator.events.find(v=>v.id==='WJ_mr.1');x.b.vars.WJ_mr_choice=1;run('WJ_mr_finish_choice',x.b,picker.scopes);}
 else{initiator=x.a;reviewer=x.crown;b=prepare(x,kind);choose(x,b);run('WJ_mr_commit',b,approvalScopes(x,b));}
 b=kind===1?x.a:x.b;const offer=b.events.find(v=>v.id==='WJ_mr.6');assert(offer);assert.equal(offer.scopes.WJ_mr_offer_sender,reviewer);assert.equal(b.vars.WJ_mr_phase,4);assert.equal(b.traits.length,0);assert.equal(initiator.gold,kind===3?100:500);assert.equal(reviewer.prestige,kind===3?500:100);assert(!initiator.listExpiry);assert.equal(b.opinions.length,0);
 run('WJ_mr_commit',b,offer.scopes);assert.equal(b.events.filter(v=>v.id==='WJ_mr.6').length,1,'no duplicate offer while waiting');
 const picked=respondOffer(b,offer,response);assert.equal(b.vars.WJ_mr_asker,undefined);assert.equal(b.vars.WJ_mr_recipient_accepted,undefined);assert.equal(globalVars.count,undefined);
 if(response==='accept'){assert.deepEqual(b.traits,['WJ_mr_jiangjun_zhengdong']);assert.equal(b.events.filter(v=>v.id==='WJ_mr.4').length,1);assert.equal(b.events.find(v=>v.id==='WJ_mr.4').scopes.WJ_mr_grant_sender,reviewer);assert.equal(initiator.gold,kind===3?250:350);assert.equal(reviewer.prestige,kind===3?350:100);if(kind!==1)assert(initiator.listExpiry);else assert.equal(initiator.vars.WJ_mr_external_self_cooldown,1);assert(reviewer.toasts.some(n=>one(n,'title').value==='WJ_mr_granted'));}
 else{assert.equal(b.traits.length,0);assert.equal(initiator.gold,kind===3?100:500);assert.equal(reviewer.prestige,kind===3?500:100);assert(!initiator.listExpiry);assert.equal(b.opinions.length,0);if(kind!==3)assert(x.a.events.some(v=>v.id==='WJ_mr.5'&&v.scopes.WJ_mr_reply_reason==='flag:recipient_declined'));assert(reviewer.toasts.some(n=>one(n,'title').value==='WJ_mr_failure_recipient_declined'));}
 const beforeAgain=[initiator.gold,reviewer.prestige,b.traits.length];e.execute(one(picked,'hidden_effect').children,b,offer.scopes);assert.deepEqual([initiator.gold,reviewer.prestige,b.traits.length],beforeAgain);assert.equal(b.vars.WJ_mr_recipient_accepted,undefined,'a stale choice cannot contaminate the next request');
}
// Same native scroll as the original petition response, no custom UI or intermediate interaction.
assert.equal(one(offerEvent,'type').value,one(approvalLetter,'type').value);assert.equal(one(offerEvent,'type').value,'letter_event');assert(!offerEvent.children.some(n=>n.key==='window'));
// AI beneficiaries take the successful award directly in all three routes, with no consent event.
for(const kind of [1,2,3]){
 x=kind===3?courtSetup():setup();x.a.gold=500;x.s.wj_mr_offer_gold=true;
 if(kind===3){x.b.is_ai=true;executeCourtGrant(x.crown,x.b);b=x.b;}
 else{if(kind===1){x.a.primary_title.tier=x.a.highest_held_title_tier=4;x.a.is_ai=true;}else x.b.is_ai=true;b=prepare(x,kind);if(b.vars.WJ_mr_phase===1)choose(x,b);run('WJ_mr_commit',b,approvalScopes(x,b));}
 assert.equal(b.events.filter(v=>v.id==='WJ_mr.6').length,0,'AI recipient must not wait for a consent scroll');assert.equal(b.traits.length,1);assert.equal(b.vars.WJ_mr_asker,undefined);assert.equal(globalVars.count,undefined);
}
// Self refusal has no settlement; its already-submitted self-petition timer retains the original rule.
x=setup();x.a.primary_title.tier=x.a.highest_held_title_tier=4;x.a.gold=500;x.s.wj_mr_offer_gold=true;b=prepare(x,1);choose(x,b);run('WJ_mr_commit',b,approvalScopes(x,b));let selfOffer=b.events.find(v=>v.id==='WJ_mr.6');assert.equal(x.a.gold,500);assert.equal(x.crown.gold,100);respondOffer(b,selfOffer,'decline');assert.equal(x.a.gold,500);assert.equal(x.crown.gold,100);assert.equal(x.a.vars.WJ_mr_external_self_cooldown,1);assert.equal(x.a.hooks.length,0);assert.equal(x.a.allies.length,0);assert.equal(x.a.opinions.length,0);
// AI court/proposer must also await A when A is human; no original AI weight is replaced.
for(const role of ['court','proposer']){
 x=role==='court'?courtSetup():setup();x.b.is_ai=false;x.a.gold=500;
 if(role==='court'){x.crown.is_ai=true;e.execute(one(grant,'on_accept').children,x.crown,{actor:x.crown,recipient:x.b});}
 else{x.a.is_ai=true;x.s.wj_mr_offer_gold=true;b=prepare(x);run('WJ_mr_commit',b,approvalScopes(x,b));}
 b=x.b;const scroll=b.events.find(v=>v.id==='WJ_mr.6');assert(scroll);assert.equal(b.vars.WJ_mr_phase,4);assert.equal(b.traits.length,0);assert.equal(x.crown.prestige,role==='court'?500:100);assert.equal(x.a.gold,500);respondOffer(b,scroll,'accept');assert.equal(b.traits.length,1);assert.equal(b.vars.WJ_mr_asker,undefined);assert.equal(globalVars.count,undefined);
}
for(const tier of [2,3,4])for(const chooseLast of [false,true]){
 x=courtSetup();x.b.primary_title.tier=x.b.highest_held_title_tier=tier;x.b.is_ai=false;x.crown.is_ai=true;
 e.execute(one(grant,'on_accept').children,x.crown,{actor:x.crown,recipient:x.b,chooseLast});const offer=x.b.events.find(v=>v.id==='WJ_mr.6');assert(offer);const selectedBand=e.number(values.WJ_mr_selected_rank,x.b,offer.scopes);assert.equal(selectedBand,tier===2?(chooseLast?1:2):tier===3?(chooseLast?3:4):5,'original AI rank-band distribution survives the human consent path');assert.equal(x.crown.prestige,500);respondOffer(x.b,offer,'accept');assert.equal(e.number(values.WJ_mr_current_rank,x.b,offer.scopes),selectedBand);assert.equal(x.crown.prestige,350);
}
console.log('PASS all three human-A routes wait for the original-style scroll, all three AI-A routes skip it, including AI court/proposer to human A.');
// Conditions changing while a human reads the offer fail without applying or charging anything.
for(const change of [z=>{z.b.suzerain=person(6);},z=>{z.crown.prestige=149;}]){
 x=courtSetup();x.b.is_ai=false;e.execute(one(grant,'on_accept').children,x.crown,{actor:x.crown,recipient:x.b});const picker=x.crown.events.find(v=>v.id==='WJ_mr.1');x.b.vars.WJ_mr_choice=1;run('WJ_mr_finish_choice',x.b,picker.scopes);const offer=x.b.events.find(v=>v.id==='WJ_mr.6');change(x);assert(!e.check(one(offerOption('accept'),'trigger').children,x.b,offer.scopes));run('WJ_mr_reconcile',x.b,offer.scopes);assert.equal(x.b.traits.length,0);assert.equal(x.crown.gold,100);assert(!x.crown.listExpiry);assert.equal(x.b.vars.WJ_mr_asker,undefined);
}
// Relationship tiers match the established censor values; friendship and hostility remain independent.
const familyCases=[['closeFamily',30],['extendedFamily',15],['spouse',30],['house',10]];
for(const [field,points]of familyCases){x=setup();if(field==='spouse')x.crown.spouse=x.a;else if(field==='house')x.crown.house=x.a.house={};else x.crown[field]=[x.a];assert.equal(e.number(values.WJ_mr_social_asker_family,x.crown,x.s),points);}
x=setup();x.crown.closeFamily=[x.a];x.crown.extendedFamily=[x.a];x.crown.house=x.a.house={};x.crown.relations={friend:[x.a],best_friend:[x.a],rival:[x.b],nemesis:[x.b],student:[x.b]};
assert.equal(e.number(values.WJ_mr_social_asker_family,x.crown,x.s),30);assert.equal(e.number(values.WJ_mr_social_asker_friend,x.crown,x.s),30);assert.equal(e.number(values.WJ_mr_social_target_enemy,x.crown,x.s),-40);assert.equal(e.number(values.WJ_mr_social_target_disciple,x.crown,x.s),20);
let nativeTotal=0;for(const row of acceptance.children)if(e.check(row.children.filter(n=>!['add','desc'].includes(n.key)),x.crown,x.s))nativeTotal+=e.number(one(row,'add'),x.crown,x.s);assert.equal(nativeTotal,e.number(values.WJ_mr_external_score,x.crown,x.s),'every new displayed request source enters the actual gate');
x.a.mufuValid=true;x.a.vars.wj_mufu_owner=x.crown;assert.equal(e.number(values.WJ_mr_social_asker_staff,x.crown,x.s),20);x.a.mufuValid=false;assert.equal(e.number(values.WJ_mr_social_asker_staff,x.crown,x.s),0,'stale staff pointers do not give points');
x=setup();x.s.recipient=x.crown;x.crown.relations={friend:[x.a]};assert.equal(e.number(values.WJ_mr_social_target_friend,x.crown,x.s),0,'self petition does not count the beneficiary relation twice');
x=courtSetup();const courtContext={actor:x.crown,recipient:x.b};x.b.closeFamily=[x.crown];x.b.relations={best_friend:[x.crown],rival:[x.crown]};assert.equal(e.number(values.WJ_mr_social_grant_family,x.b,courtContext),30);assert.equal(e.number(values.WJ_mr_social_grant_friend,x.b,courtContext),30);assert.equal(e.number(values.WJ_mr_social_grant_enemy,x.b,courtContext),-20);assert.equal(e.number(values.WJ_mr_grant_need,x.b,courtContext),20);assert.equal(e.number(values.WJ_mr_grant_cost_burden,x.b,courtContext),-15);x.b.treasury=600;assert.equal(e.number(values.WJ_mr_grant_cost_burden,x.b,courtContext),-5);
const grantRelations={children:one(grant,'ai_accept').children.filter(n=>n.key==='modifier'&&String(one(n,'add').value).startsWith('WJ_mr_'))};let grantSources=0;for(const row of grantRelations.children)if(e.check(row.children.filter(n=>!['add','desc'].includes(n.key)),x.b,courtContext))grantSources+=e.number(one(row,'add'),x.b,courtContext);assert.equal(grantSources,55);
assert(!read('common/character_interactions/WJ_tingyi_character_entry_interactions.txt').includes('WJ_ty_character_open_interaction'));for(const path of ['localization/simp_chinese/WJ_ty_official_matters_l_simp_chinese.yml','localization/english/WJ_ty_late_boundaries_l_english.yml'])assert(!read(path).includes('WJ_ty_character_open_interaction:'));
console.log('PASS scored relationship sources and actual gate parity, named human beneficiary accept/decline/stale/changed-condition lifecycle, all participants notified, full removal of standalone open-deliberation interaction.');
// The real native validity rule, not the ally array, must survive cleanup and expire at one year.
function pactValid(first,second,date=0){return e.check(allianceRule.children,first,{root:first,second,current_date:date});}
for(const start of [0,20]){
 x=setup();x.s.current_date=start;b=prepare(x);choose(x,b);run('WJ_mr_commit',b,approvalScopes(x,b));
 assert.equal(b.vars.WJ_mr_asker,undefined);assert.equal(x.a.listExpiry.WJ_mr_external_alliance_partners.get(b),start+365);
 for(const time of [start,start+1,start+364]){assert(pactValid(b,x.a,time),'pact survives request cleanup until its expiry');assert(pactValid(x.a,b,time),'the same exact pair is valid in either orientation');}
 assert(!pactValid(b,x.a,start+365));assert(!pactValid(x.a,b,start+365));assert(b.opinions.some(o=>o.modifier==='WJ_mr_external_recommended_opinion'),'the ten-year gratitude is independent of the one-year pact');
 assert(!x.a.opinions.some(o=>/negotiated_alliance/.test(o.modifier)),'no extra native +20 opinion is added');
 const unrelated=person(3);assert(!pactValid(b,unrelated,start));assert(!pactValid(unrelated,x.a,start));
 b.spouse=x.a;assert(pactValid(b,x.a,start+365),'expiry never destroys another valid marriage reason');delete b.spouse;
 x.a.opinions.push({modifier:'event_negotiated_alliance_opinion',target:b});assert(pactValid(b,x.a,start+365),'an independent native negotiated alliance reason remains valid');
}
// Breaking an alliance clears only this pair, without reviving it or touching another partner.
x=setup();b=prepare(x);choose(x,b);run('WJ_mr_commit',b,approvalScopes(x,b));const secondPartner=person(4);x.a.lists.WJ_mr_external_alliance_partners.push(secondPartner);x.a.listExpiry.WJ_mr_external_alliance_partners.set(secondPartner,500);
const allianceEnded=actions.WJ_mr_alliance_ended,endScope={first:b,second:x.a,current_date:10};assert(e.check(one(allianceEnded,'trigger').children,b,endScope));e.execute(one(allianceEnded,'effect').children,b,endScope);
assert(!pactValid(b,x.a,10));assert(pactValid(secondPartner,x.a,10));assert.equal(x.a.listExpiry.WJ_mr_external_alliance_partners.get(secondPartner),500);e.execute(one(allianceEnded,'effect').children,b,endScope);assert(pactValid(secondPartner,x.a,10),'duplicate native end callbacks are safe');
// A reward does not replace or refresh an existing ordinary alliance.
x=setup();x.b.spouse=x.a;x.b.allies.push(x.a);x.a.allies.push(x.b);b=prepare(x);choose(x,b);run('WJ_mr_commit',b,approvalScopes(x,b));assert(!x.a.lists.WJ_mr_external_alliance_partners);assert(pactValid(b,x.a,365));
// Even a malformed external pair marker cannot bypass the native Han-emperor alliance prohibition.
x=setup();x.crown.lists={WJ_mr_external_alliance_partners:[x.a]};assert(!pactValid(x.crown,x.a));
const allianceEndNames=['on_alliance_removed','on_alliance_broken'];for(const name of allianceEndNames)assert(one(actions[name],'on_actions').children.some(n=>n.key==='WJ_mr_alliance_ended'));
assert(walk(effects.WJ_mr_external_recommendation_reward).some(n=>n.key==='add_to_variable_list'&&one(n,'name').value==='WJ_mr_external_alliance_partners'&&one(n,'years').value==='1'));
console.log('PASS actual native alliance validity after military grant/cleanup, exact one-year pact reason, separate ten-year gratitude, expiry with other valid reasons preserved, pair-only and idempotent break cleanup, unchanged existing alliances and Han prohibition.');
// Shared picker isolation: independent empire and Han hegemony, internal grant/request, player/AI.
for(const realmKind of ['independent_empire','han_hegemony'])for(const route of ['grant','request'])for(const ai of [false,true]){
 x=setup();const sovereign=realmKind==='han_hegemony'?x.crown:person(5);sovereign.is_ai=ai;sovereign.gold=sovereign.prestige=sovereign.influence=20;
 b=person(4,false);b.contracts=['celestial_province_military'];b.top_liege=b.liege=sovereign;b.is_ai=ai;sovereign.descendants=[b];
 const proposer=route==='grant'?sovereign:b,entry=interactions[route==='grant'?'WJ_mr_propose':'WJ_mr_request'];
 // Existing foreign cooldowns and an unrelated Han court must not change internal grants.
 proposer.vars.WJ_mr_external_self_cooldown=1;proposer.vars.WJ_mr_external_other_cooldown=1;proposer.lists={WJ_mr_external_other_recent:[b],hd_court_rank_recent_recipients:[b]};
 const initial={actor:proposer,recipient:route==='grant'?b:sovereign,current_date:0,root:proposer};
 assert(e.check(one(entry,'is_shown').children,proposer,initial),realmKind+' '+route+' menu');assert(e.check(one(entry,'is_valid_showing_failures_only').children,proposer,initial));
 const balances=[sovereign.gold,sovereign.prestige,sovereign.influence,b.gold,b.prestige,b.influence];e.execute(one(entry,'on_accept').children,proposer,initial);
 if(!ai){
  const picker=proposer.events.find(v=>v.id==='WJ_mr.1');assert(picker);assert.equal(b.vars.WJ_mr_external_kind,undefined);assert.equal(b.vars.WJ_mr_realm,sovereign.primary_title);assert.equal(b.vars.WJ_mr_reviewer,sovereign);
  b.vars.WJ_mr_choice=1;run('WJ_mr_finish_choice',b,picker.scopes);
  if(route==='request'){
   assert.equal(b.submissions.length,1);assert.equal(b.submissions[0].kind,'open_interaction_window','internal request keeps its original confirmation');assert.equal(b.vars.WJ_mr_phase,1);
   const originalSubmit=interactions.WJ_mr_submit,submittedScope={...b.submissions[0].scopes,actor:b,recipient:sovereign,secondary_recipient:b,root:b};
   assert(e.check(one(originalSubmit,'can_send').children,b,submittedScope),'foreign timers must not block internal confirmation');e.execute(one(originalSubmit,'on_send').children,b,submittedScope);e.execute(one(originalSubmit,'on_accept').children,b,submittedScope);
   const letter=sovereign.events.find(v=>v.id==='WJ_mr.2');assert(letter);const approve=approvalLetter.children.find(n=>n.key==='option'&&one(n,'name').value==='WJ_mr_approve');assert(e.check(one(approve,'trigger').children,sovereign,letter.scopes));e.execute(approve.children.filter(n=>!['name','trigger','ai_chance'].includes(n.key)),sovereign,letter.scopes);
  }else assert.equal(proposer.submissions.length,0,'internal direct grant remains direct');
 }
 assert.equal(b.traits.length,1);assert.equal(b.vars.WJ_mr_award_realm,sovereign.primary_title);assert.equal(b.vars.WJ_mr_asker,undefined);assert.equal(b.vars.WJ_mr_external_kind,undefined);assert.equal(globalVars.count,undefined);
 assert.deepEqual([sovereign.gold,sovereign.prestige,sovereign.influence,b.gold,b.prestige,b.influence],balances,'no foreign cost leaks into internal '+realmKind+' '+route);assert.equal(b.opinions.length,0);assert.equal(proposer.hooks.length,0);assert.equal(b.allies.length,0);assert(!proposer.listExpiry);assert.equal(b.events.filter(v=>v.id==='WJ_mr.4').length,1);assert.equal(b.events.find(v=>v.id==='WJ_mr.4').scopes.WJ_mr_grant_sender,sovereign);assert(!proposer.events.some(v=>v.id==='WJ_mr.5'));
}
// Internal cancellation through the same real picker clears only the draft, with no foreign settlement.
for(const realmKind of ['independent_empire','han_hegemony']){
 x=setup();const sovereign=realmKind==='han_hegemony'?x.crown:person(5);b=person(4,false);b.top_liege=b.liege=sovereign;b.contracts=['celestial_province_military'];sovereign.descendants=[b];const initial={actor:sovereign,recipient:b,root:sovereign};
 e.execute(one(interactions.WJ_mr_propose,'on_accept').children,sovereign,initial);const picker=sovereign.events.find(v=>v.id==='WJ_mr.1');assert(picker);e.execute(cancel.children.filter(n=>!['name','trigger','ai_chance','add_internal_flag','is_cancel_option'].includes(n.key)),sovereign,picker.scopes);assert.equal(b.vars.WJ_mr_asker,undefined);assert.equal(b.traits.length,0);assert.equal(sovereign.gold,100);assert.equal(sovereign.prestige,100);assert.equal(b.gold,100);assert(!sovereign.listExpiry);assert.equal(globalVars.count,undefined);
}
console.log('PASS independent empire / Han hegemony internal grant and request, player and AI, original confirmation/approval/cancel, realm ownership and no external cost/cooldown/reward leakage.');
// A real non-Han hegemony must supply the preview, reviewer, rank quota and final realm.
for(const kind of [1,2])for(const route of ['sovereign','dasima','zhongwai']){
 x=setup();const han=x.crown;
 x.crown=person(6);x.a.suzerain=x.b.suzerain=x.crown;x.crown.tributaries=[x.a,x.b];han.tributaries=[];
 const offices=route==='sovereign'?null:ministers(x);
 if(route==='dasima')offices.zw.traits=[];
 const reviewer=offices?(route==='dasima'?offices.dasima:offices.zw):x.crown;
 assert(!e.check(one(interactions.WJ_mr_external_self,'is_shown').children,x.a,{...x.s,recipient:han}));
 if(kind===1)hanTitle.holder=undefined;
 if(kind===2)han.descendants=[Object.assign(person(4,false),{traits:['WJ_mr_jiangjun_zhengdong']})];
 b=prepare(x,kind);assert.equal(b.vars.WJ_mr_reviewer,reviewer);assert.equal(b.vars.WJ_mr_realm,x.crown.primary_title);
 choose(x,b,kind===1?49:1);submitted=approvalScopes(x,b);run('WJ_mr_commit',b,submitted);
 if(kind===1)acceptExistingSelfOffer(b);
 assert.equal(b.traits.length,1);assert.equal(b.vars.WJ_mr_award_realm,x.crown.primary_title);
 assert.equal(han.events.length,0);assert.equal(globalVars.count,undefined);
}
for(const disqualify of [r=>r.governmentFlags=[],r=>r.is_independent_ruler=false,r=>r.top_liege=person(6),r=>r.highest_held_title_tier=r.primary_title.tier=5]){
 x=setup();disqualify(x.crown);
 for(const entry of [interactions.WJ_mr_external_self,interactions.WJ_mr_external_other]){
  const sc={...x.s,recipient:entry===interactions.WJ_mr_external_self?x.crown:x.b};
  for(const k of ['is_available','is_shown','is_valid','can_send'])assert(!e.check(one(entry,k).children,x.a,k==='is_available'?{}:sc),k);
 }
}
x=setup();x.s.wj_mr_offer_gold=true;x.a.gold=300;b=prepare(x);choose(x,b);submitted=approvalScopes(x,b);
x.a.suzerain=x.b.suzerain=person(6);run('WJ_mr_commit',b,submitted);
assert.equal(b.traits.length,0);assert.equal(x.a.gold,300);assert.equal(b.vars.WJ_mr_asker,undefined);
console.log('PASS actual suzerain, no Han holder, all three reviewers, split courts, change of allegiance before approval.');

// This block uses production government, coronation, office and contract triggers.
for(const file of ['WJ_contract_privilege_triggers','WJ_han_jin_office_triggers','WJ_inner_court_triggers','WJ_zhongwai_triggers','zz_WJ_chinese_coronation_triggers']){
 const imported=defs('common/scripted_triggers/'+file+'.txt');
 for(const [name,node] of Object.entries(imported))if(/^(WJ_contract_|WJ_has_celestial_province_contract_trigger|WJ_inner_emperor_trigger|WJ_zw_|WJ_cr_)/.test(name))triggers[name]=node;
}
function officer(liege,tier=2,contract='celestial_province_military'){
 const c=person(tier,false);c.liege=liege;c.top_liege=liege.top_liege;c.top_liege.descendants.push(c);
 c.contracts=[contract];return c;
}
const propose=interactions.WJ_mr_propose,request=interactions.WJ_mr_request;
function menu(entry,actor,recipient){
 const s={root:actor,actor,recipient,current_date:0};
 return e.check(one(entry,'is_available').children,actor,{root:actor})&&
  ['is_shown','is_valid_showing_failures_only'].every(k=>e.check(one(entry,k).children,actor,s));
}
for(const tier of [2,3,4,5,6])for(const tributary of [false,true]){
 x=setup();const lord=person(tier);if(tributary)lord.suzerain=x.crown;
 const vassal=officer(lord);
 assert.equal(menu(propose,lord,vassal),tier>=4);
 assert.equal(menu(request,vassal,lord),tier>=4);
 assert(!menu(propose,lord,officer(lord,2,'celestial_province_standard')));
 assert(!menu(propose,lord,officer(x.crown)));
 if(tier>=4)assert(menu(propose,lord,officer(officer(lord,3))));
}
for(const tier of [2,3,4,5])for(const flag of ['celestial_province_standard','celestial_province_military','celestial_province_protectorate','hd_warlord','WJ_celestial_province_sili']){
 x=setup();const gov=officer(x.crown,tier,flag),member=officer(gov),authorized=tier>=4&&flag!=='celestial_province_standard';
 if(!authorized)gov.traits=['WJ_mr_jiangjun_zhengdong'];
 assert.equal(menu(propose,gov,member),authorized,flag+' '+tier);
 assert.equal(menu(request,member,gov),authorized);
 assert(!menu(propose,gov,officer(x.crown)));
 if(authorized){
  e.execute(one(propose,'on_accept').children,gov,{root:gov,actor:gov,recipient:member});
  assert(valid('WJ_mr_pending_valid',member,{}));gov.contracts=['celestial_province_standard'];
  assert(!valid('WJ_mr_pending_valid',member,{}));
 }
}
// An independent king can grant through a duke. The duke cannot grant or review.
for(const pledged of [false,true]){
 x=setup();const lord=person(4),duke=officer(lord,3),member=officer(duke);
 if(pledged)lord.suzerain=x.crown;
 assert(menu(propose,lord,member));assert(!menu(propose,duke,member));assert(!menu(request,member,duke));
 assert(menu(request,member,lord));
 e.execute(one(propose,'on_accept').children,lord,{root:lord,actor:lord,recipient:member});
 const picker=lord.events.find(ev=>ev.id==='WJ_mr.1');member.vars.WJ_mr_choice=151;
 run('WJ_mr_finish_choice',member,picker.scopes);
 assert.equal(member.traits.length,1);assert.equal(member.vars.WJ_mr_award_realm,lord.primary_title);
 assert.equal(x.crown.events.length,0);assert.equal(globalVars.count,undefined);
}
x=setup();ms=ministers(x);b=officer(x.crown);
assert(!menu(propose,x.crown,b));assert(menu(propose,ms.zw,b));
e.execute(one(request,'on_accept').children,b,{root:b,actor:b,recipient:x.crown});
assert.equal(b.vars.WJ_mr_reviewer,ms.zw);assert(valid('WJ_mr_pending_valid',b,{}));
// AI officer submits to a player. Test the actual approval event and the direct grant separately.
for(const tier of [4,5])for(const grantDirectly of [false,true]){
 x=setup();const lord=person(tier),member=officer(lord);
 if(tier===5){lord.vars.wj_cr_independent_king=true;assert(valid('WJ_cr_crowned_king',lord,{}));assert(!valid('WJ_inner_emperor_trigger',lord,{}));}
 member.is_ai=true;assert(menu(propose,lord,member));assert(menu(request,member,lord));
 if(grantDirectly){
  e.execute(one(propose,'on_accept').children,lord,{actor:lord,recipient:member,root:lord});
  const picker=lord.events.find(ev=>ev.id==='WJ_mr.1');member.vars.WJ_mr_choice=151;run('WJ_mr_finish_choice',member,picker.scopes);
 }else{
  e.execute(one(request,'on_accept').children,member,{actor:member,recipient:lord,root:member});
  const send=member.submissions[0];assert.equal(send.kind,'run_interaction');
  const sc={...send.scopes,actor:member,recipient:lord,root:member,secondary_recipient:member},sub=interactions.WJ_mr_submit;
  for(const k of ['is_shown','is_valid_showing_failures_only','can_send'])assert(e.check(one(sub,k).children,member,sc));
  for(const k of ['on_send','on_accept'])e.execute(one(sub,k).children,member,sc);
  const letter=lord.events.find(ev=>ev.id===(tier===4?'WJ_mr.3':'WJ_mr.2'));assert(letter);
  const option=defs('events/WJ_military_rank_events.txt')[letter.id].children.find(n=>n.key==='option'&&one(n,'name').value==='WJ_mr_approve');
  assert(e.check(one(option,'trigger').children,lord,letter.scopes));
  e.execute(option.children.filter(n=>!['name','trigger','ai_chance'].includes(n.key)),lord,letter.scopes);
 }
 assert.equal(member.traits.length,1);assert.equal(member.vars.WJ_mr_award_realm,lord.primary_title);assert.equal(globalVars.count,undefined);
}
for(const tier of [3,4]){
 x=setup();x.a.highest_held_title_tier=x.a.primary_title.tier=tier;
 const member=officer(x.a),check=()=>assert.equal(menu(propose,x.a,member),tier===4);
 check();b=prepare(x,1);check();choose(x,b,tier===3?49:1);check();run('WJ_mr_commit',b,approvalScopes(x,b));check();acceptExistingSelfOffer(b);check();
}
console.log('PASS kingdom floor, imperial-tier king, direct/indirect officers, AI request letters, contract changes, no temporary authority from petitions.');
// The old active grant and new self petition still have different native IDs, localization and settlement paths.
assert.notEqual(one(grant,'desc').value,one(interactions.WJ_mr_external_self,'desc').value);assert(walk(one(grant,'on_accept')).some(n=>n.key==='hd_court_grant_rank_effect'));assert(!walk(one(grant,'on_accept')).some(n=>n.key==='WJ_mr_begin_external'));
console.log('PASS success-only proposer/beneficiary cooldowns (recommendation 1y, court 5y), no-cost real picker cancellations, other-target/other-proposer/expiry/old-global-marker checks, prestige-loss guard and same-day AI reply metadata; real military contract-reconciliation re-entry without false failure/reward loss, manual player court grants through original rank options and fixed settlement; automatic choice-to-approval without a second interaction; saved contributions survive absent native option scopes, current support/qualification recheck and no-cost failure cleanup; real top-liege independence and explicit native validity, no already-ranked acceptance penalty, unchanged base -50 and unranked +20, initial/below-identity awards only, matching-or-higher stop gate with self exemption and successful replacement-only settlement; unaffiliated petition menus hidden, cooldown still visible, original target selection, role interception and rename; actor-only native availability without named scopes, emperor entry visible/disabled with explicit actual-Zhongwai reason, existing stance scores and signed reasons, requester emperor exclusion, treasury-first fixed compensation; positive AI uses scored native reasons, no effect-only scope in automatic reasons, zero-day preparation replies; unchanged emperor/regent menu before/after petition queries, guarded redirects, distinct legacy/self IDs; raw-menu/confirmation lifecycles, ZW > real dasima > crown, direct/emperor convenience entries, native gold transfers; external military: native 2/3-party redirects, 4 giving-only terms and all contribution resources, deterministic -50 support, shared reward preview, active emperor/regent grant without era/geography gates, real Han tribute targets and fixed 150 prestige / recipient-to-granter 150 gold / 30 decaying gratitude, native once-per-reply and cooldown fixtures, actual-court quota, formal cooldown, approval-only settlement, decaying gratitude/alliance/hooks, invalid/serial cleanup, unchanged internal grants and 287 pure-tier prefix cases. Engine rendering NOT_RUN.');
