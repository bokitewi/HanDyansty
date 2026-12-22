'use strict';
// Execute production definitions (or a prepared candidate) through the existing runner.
// Native relationship, opinion and reason records below are explicit engine fixtures.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),{createRequire}=require('node:module');
const base=path.join(__dirname,'tingyi_attitude.cjs'),source=fs.readFileSync(base,'utf8');
const bootstrap=source.slice(0,source.indexOf('let checks=0;'))+'\n'+source.slice(source.indexOf('Object.assign(triggers,{'),source.indexOf('const core=key=>'));
const context=vm.createContext({require:createRequire(base),process,console,module:{exports:{}}});
vm.runInContext(bootstrap+'\nmodule.exports={r,values,triggers,primitives,operator,world,get scopes(){return scopes;},trace(){activeRowTrace=[];const total=r.number(values.WJ_ty_member_agreement,operator,scopes);const rows=activeRowTrace;activeRowTrace=undefined;return{total,rows};}};',context);
const h=context.module.exports,{parse,byName}=require('./helpers/ck3_effect_harness');
const candidate=process.env.TY_ATTITUDE_CANDIDATE?JSON.parse(fs.readFileSync(process.env.TY_ATTITUDE_CANDIDATE,'utf8')):null;
if(candidate)Object.assign(h.values,byName(parse(candidate.core)),byName(parse(candidate.social)));
for(const kind of ['banish','execute'])h.primitives['has_'+kind+'_reason']=(c,s,n)=>(c[kind+'Reasons']||[]).includes(h.r.resolve(n.value,c,s));
h.primitives.has_opinion_modifier=(c,s,n)=>{const who=h.r.resolve(n.children.find(x=>x.key==='target').value,c,s);return (c.crimeOpinions?.get(who)||[]).includes(n.children.find(x=>x.key==='modifier').value);};
h.primitives.is_female=(c,s,n)=>Boolean(c.female)===(n.value==='yes');
h.primitives.is_at_war=(c,s,n)=>Boolean(c.wars?.length)===(n.value==='yes');
h.primitives.has_variable_list=(c,s,n)=>Boolean(c.lists?.[n.value]?.length);
let w,observer,checks=0;
function setup(topic,tier=1){
 w=h.world();observer=w.observer;
 for(const c of [w.emperor,w.proposer,w.observer,w.target,w.incumbent]){c.name=c.name||'test';c.treasury=3000;c.gold=500;c.learning=10;c.intrigue=10;c.martial=10;c.female=false;c.crimeOpinions=new Map();}
 Object.assign(h.operator.vars,{wj_ty_topic:topic,wj_ty_tier:tier,wj_ty_jie:1});
 Object.assign(h.scopes,{wj_ty_observer:observer});
 return w;
}
function value(name){return h.r.number(h.values[name],h.operator,{...h.scopes});}
function equal(actual,want,label){assert.equal(actual,want,label);checks++;}
function projected(label){
 let result;try{result=h.trace();}catch(error){error.message=label+': '+error.message;throw error;}assert(Number.isFinite(result.total),label+' finite');
 const sum=result.rows.reduce((n,r)=>n+r.value,0);assert(Math.abs(sum-result.total)<1e-8,label+' tagged summands reconcile');checks++;
 const mode=value('WJ_ty_row_mode');if(mode!==0)return result.total;
 let sections=0;
 for(const section of [1,2])sections+=h.r.number(h.values.WJ_ty_row_value,h.operator,{...h.scopes,wj_ty_row_section:section});
 assert(Math.abs(sections-result.total)<1e-8,label+' both sections reconcile');checks++;
 const keys=new Set(result.rows.map(r=>r.group+'|'+r.source));
 let rows=0;
 for(const key of keys){const [group,source]=key.split('|');rows+=h.r.number(h.values.WJ_ty_row_value,h.operator,{...h.scopes,wj_ty_row_group:Number(group),wj_ty_row_source:'flag:'+source});}
 assert(Math.abs(rows-result.total)<1e-8,label+' hover projections reconcile');checks++;
 return result.total;
}
// Every live topic participates in the same source/seat model; no GUI-only formula.
for(let topic=1;topic<=24;topic++){
 setup(topic);
 if(topic===3){h.operator.vars.wj_ty_office=2;h.operator.vars.wj_ty_appointment_destination_task={name:'civil'};}
 if(topic===8){h.operator.vars.wj_ty_law_kind=3;delete h.operator.vars.wj_ty_target;h.operator.vars.wj_ty_law_candidate=w.target;h.operator.vars.wj_ty_law_regent=w.incumbent;}
 if(topic===23)Object.assign(h.operator.vars,{wj_ty_route_old_province:0,wj_ty_route_new_province:3,wj_ty_route_old_salary:2,wj_ty_route_new_salary:3,wj_ty_route_old_treasury:2,wj_ty_route_new_treasury:2,wj_ty_route_old_kaifu:0,wj_ty_route_new_kaifu:1});
 projected('topic '+topic);
}
// Public guilt grades, secrets/moral traits ignored, highest evidence wins.
for(const [topic,tiers] of [[1,3],[2,3],[5,6],[6,3],[7,2],[9,2],[10,3],[11,2],[12,3],[13,4],[21,3]])for(let tier=1;tier<=tiers;tier++){setup(topic,tier);projected('child '+topic+'/'+tier);}
for(let kind=1;kind<=13;kind++){
 setup(8);delete h.operator.vars.wj_ty_target;h.operator.vars.wj_ty_law_kind=kind;
 if(kind===3){h.operator.vars.wj_ty_law_candidate=w.target;h.operator.vars.wj_ty_law_regent=w.incumbent;}
 const flags=h.values.WJ_ty_law_before_level.children.filter(n=>n.key==='if'&&n.children.find(x=>x.key==='limit')?.children.some(x=>x.key==='var:wj_ty_law_kind'&&Number(x.value)===kind)).map(n=>n.children.find(x=>x.key==='limit').children.find(x=>x.key==='var:wj_ty_law_before')?.value).filter(Boolean);
 if(flags.length)Object.assign(h.operator.vars,{wj_ty_law_before:flags[0],wj_ty_law_selected:flags.at(-1)});
 projected('law group '+kind);
}
setup(11);h.scopes.wj_ty_subject=w.target;
equal(value('WJ_ty_crime_grade'),0,'no evidence');w.target.traits=['deceitful','sadistic'];equal(value('WJ_ty_crime_grade'),0,'moral personality is not crime');
w.emperor.prisonReasons=[w.target];equal(value('WJ_ty_crime_grade'),1,'real unknown reason falls back to light');
w.target.vars.wj_ty_charge_4=1;equal(value('WJ_ty_crime_grade'),2,'public medium charge');w.target.vars.wj_ty_charge_7=1;equal(value('WJ_ty_crime_grade'),3,'highest charge wins');
delete w.target.vars.wj_ty_charge_4;delete w.target.vars.wj_ty_charge_7;w.emperor.crimeOpinions.set(w.target,['murderer_crime']);equal(value('WJ_ty_crime_grade'),3,'public native crime record');
// Guilt changes others' judgement, never grants execution permission or self-approval.
setup(11);const none=projected('innocent imprisonment');w.target.vars.wj_ty_charge_7=1;const grave=projected('grave imprisonment');assert(grave>none);checks++;
observer=w.target;h.scopes.wj_ty_observer=observer;const self=projected('guilty self');delete w.target.vars.wj_ty_charge_7;equal(projected('innocent self'),self,'self-preservation does not disappear with guilt');
setup(11,2);w.target.vars.wj_ty_charge_7=1;const family=projected('family grave');h.operator.vars.wj_ty_tier=1;assert(family<projected('single grave'));checks++;
setup(4);h.operator.vars.wj_ty_dismiss_kind=2;equal(value('WJ_ty_penalty_justification'),0,'normal retirement does not invent lack-of-crime punishment');
// Source strengths, actual loss direction and distinct fixed branches.
setup(3);observer.relations.disciple=[w.target];h.scopes.wj_ty_subject=w.target;equal(value('WJ_ty_social_relation_disciple'),60,'real disciple tie');
h.operator.vars.wj_ty_proposer=observer;equal(projected('self proposer'),100,'self proposer remains fixed');
setup(8);h.operator.vars.wj_ty_law_kind=3;delete h.operator.vars.wj_ty_target;h.operator.vars.wj_ty_law_candidate=w.target;h.operator.vars.wj_ty_law_regent=observer;w.emperor.laws=['WJ_grand_chengxiang_law'];assert(projected('chancellor actual loss')< -75);checks++;
observer.is_imprisoned=true;equal(projected('jailed chancellor'),100,'existing absent priority');
// District member displacement must affect that person; growth responds to real selection.
setup(6,2);const member=w.make('selected governor');Object.assign(member,{treasury:0,gold:0,learning:10,intrigue:10,martial:10,crimeOpinions:new Map()});h.operator.lists.wj_ty_dd_members=[member];const singleMember=projected('one member');h.operator.lists.wj_ty_dd_members.push(w.make('other governor'));assert(projected('two members')<singleMember);checks++;
h.scopes.wj_ty_observer=member;assert(projected('member sees subordination')<0);checks++;
setup(6,3);h.scopes.wj_ty_observer=w.target;const dissolved=projected('district dissolved');h.operator.vars.wj_ty_tier=1;assert(projected('district established')>dissolved);checks++;
// Actual legal direction, magnitude, valid court policy cache and displayed member partitions.
function law(kind,before,selected){setup(8);delete h.operator.vars.wj_ty_target;Object.assign(h.operator.vars,{wj_ty_law_kind:kind,wj_ty_law_before:'flag:'+before,wj_ty_law_selected:'flag:'+selected});}
law(1,'celestial_bureaucracy_0','celestial_bureaucracy_1');observer.localOfficial=true;equal(value('WJ_ty_political_law'),-10,'real local official loses autonomy');
law(4,'top_liege_redirected_to_border_wars_law','top_liege_not_redirected_to_border_wars_law');observer.localOfficial=true;equal(value('WJ_ty_political_law'),-10,'local protection changes with border-war law');
law(5,'province_war_law_0','province_war_law_3');observer.localOfficial=true;equal(value('WJ_ty_political_law'),-30,'three steps limit local warfare');
law(6,'province_border_law_2','province_border_law_0');observer.localOfficial=true;equal(value('WJ_ty_political_law'),20,'relaxing boundaries reverses local interests');
law(7,'celestial_army_liege_law_0','celestial_army_liege_law_3');observer.localOfficial=true;equal(value('WJ_ty_political_law'),-30,'actual army law rather than permanent military-seat ideology');
law(2,'male_only_law','equal_law');const male=value('WJ_ty_political_law');observer.female=true;equal(value('WJ_ty_political_law'),-male,'actual gender interest reverses');
law(8,'candidate_score_prestige_law','candidate_score_merit_law');observer.merit_level=6;equal(value('WJ_ty_political_law'),15,'merit focus benefits actual merit standing');
law(9,'celestial_retirement_law_0','celestial_retirement_law_2');observer.age=60;equal(value('WJ_ty_political_law'),16,'older officeholder benefits from later retirement');
law(11,'hd_yizu_policy_0','hd_yizu_policy_2');observer.culture={};w.emperor.culture={};equal(value('WJ_ty_political_law'),30,'foreign-culture minister benefits from access');observer.culture=w.emperor.culture;equal(value('WJ_ty_political_law'),0,'no invented foreign status');
law(12,'hd_tax_law_3','hd_tax_law_4');observer.traits=['compassionate'];w.emperor.treasury=500;equal(value('WJ_ty_political_law'),-8,'actual higher tax burdens concern compassionate minister');equal(value('WJ_ty_political_treasury'),8,'low real treasury is a separate reason');
law(13,'hd_guanshang_0','hd_guanshang_1');Object.assign(observer,{traits:['greedy'],governmentFlags:['government_is_celestial'],is_independent_ruler:false,highest_held_title_tier:3,top_liege:w.emperor});w.emperor.governmentFlags=['government_is_celestial'];equal(value('WJ_ty_political_law'),20,'native qualified greedy official benefits from trade');observer.traits=['honest'];equal(value('WJ_ty_political_law'),-20,'upright qualified official follows the existing trade policy effect');
setup(22);observer.vars={hd_party_my_court:w.emperor,hd_party_my_stance:'flag:kaituo'};equal(value('WJ_ty_political_policy'),20,'valid actual expansion stance');observer.vars.hd_party_my_court={};equal(value('WJ_ty_political_policy'),0,'foreign cached stance excluded');
setup(6);delete h.operator.vars.wj_ty_jie;
equal(value('WJ_ty_political_power'),0,'an unchosen district rank supplies no power');
h.operator.vars.wj_ty_jie=3;
equal(value('WJ_ty_political_power'),-30,'chosen rank uses the former coefficient');
setup(23);
for (const key of ['old','new']){
 delete h.operator.vars['wj_ty_route_'+key+'_province'];
 equal(value('WJ_ty_route_old_power'),0,'no old power on an incomplete draft');
 equal(value('WJ_ty_route_new_power'),0,'no new power on an incomplete draft');
 h.operator.vars['wj_ty_route_'+key+'_province']=3;
}
equal(value('WJ_ty_route_old_power'),3,'complete old route');
equal(value('WJ_ty_route_new_power'),3,'complete new route');
setup(23);Object.assign(h.operator.vars,{wj_ty_route_old_province:0,wj_ty_route_new_province:0,wj_ty_route_old_salary:1,wj_ty_route_new_salary:2,wj_ty_route_old_treasury:1,wj_ty_route_new_treasury:1,wj_ty_route_old_kaifu:0,wj_ty_route_new_kaifu:0});equal(value('WJ_ty_personal_gain'),10,'one actual salary step');h.operator.vars.wj_ty_route_new_salary=4;equal(value('WJ_ty_personal_gain'),30,'three salary steps have a greater self interest');h.operator.vars.wj_ty_route_new_salary=0;equal(value('WJ_ty_personal_loss'),-10,'actual allowance decrease reverses net direction');
setup(6,2);h.operator.lists.wj_ty_dd_members=[w.target,w.incumbent];observer.relations.friend=[w.incumbent];equal(value('WJ_ty_dd_added_count'),1,'head is not a new subordinate');const allMembers=h.r.number(h.values.WJ_ty_row_value,h.operator,{...h.scopes,wj_ty_row_group:11});const parts=h.operator.lists.wj_ty_dd_members.reduce((n,c)=>n+h.r.number(h.values.WJ_ty_row_value,h.operator,{...h.scopes,wj_ty_row_group:11,wj_ty_row_object:c}),0);equal(parts,allMembers,'each displayed official partitions the actual list calculation');
// Execute actual success handlers. Time expiration and opinion application are explicit engine fixtures.
const {read,one,runner}=require('./helpers/ck3_effect_harness'),effects=byName(parse(read('common/scripted_effects/WJ_tingyi_effects.txt')));
h.triggers.hd_dc_phase_is_trigger=byName(parse(read('common/scripted_triggers/hd_dc_kit_triggers.txt'))).hd_dc_phase_is_trigger;
h.primitives.situation_current_phase=(c,s,n)=>c.phase===n.value;
for(const [phase,topic,office,war,want] of [['hd_recovery',3,2,false,10],['stability_expansion',3,4,false,10],['hd_collapse',3,4,true,15],['instability_conquest',19,0,false,10]]){
 setup(topic);h.operator.vars.wj_ty_office=office;w.emperor.governmentFlags=['government_is_celestial'];if(war)w.emperor.wars=[{}];h.operator['situation:dynastic_cycle']={phase:'situation_dynastic_cycle_phase_'+phase};equal(value('WJ_ty_political_times'),want,'real current phase '+phase);delete h.operator['situation:dynastic_cycle'];equal(value('WJ_ty_political_times'),0,'absent situation contributes nothing');
}
const fx=runner({effects,values:h.values,triggers:h.triggers,primitives:h.primitives,onEffect(n,c,s){if(n.key==='add_opinion'){const target=fx.resolve(one(n,'target').value,c,s);(c.received||=new Map()).set(target,{modifier:one(n,'modifier').value,years:Number(one(n,'years').value)});return true;}return false;}});
setup(8);h.scopes.wj_ty_emperor=w.emperor;h.scopes.current_date=0;
for(const kind of [1,2,3,4,5,6,7,8,9,11,12,13]){
 Object.assign(h.operator.vars,{wj_ty_law_kind:kind,wj_ty_law_before:'flag:before',wj_ty_law_selected:'flag:before'});
 fx.run('WJ_ty_law_record_success',h.operator,h.scopes);
 equal(value('WJ_ty_recent_penalty'),0,'no actual law change or cross-group penalty');
 h.operator.vars.wj_ty_law_selected='flag:after';fx.run('WJ_ty_law_record_success',h.operator,h.scopes);
 equal(value('WJ_ty_recent_penalty'),-150,'same law group');
 equal(w.emperor.expiry['wj_ty_recent_law_'+kind],1095,'three years');
}
Object.assign(h.operator.vars,{wj_ty_law_kind:10,wj_ty_budget_current_salary:'flag:budget_allocation_salary_30',wj_ty_budget_salary:'flag:budget_allocation_salary_30',wj_ty_budget_current_ministry:'flag:b',wj_ty_budget_ministry:'flag:b',wj_ty_budget_current_military:'flag:c',wj_ty_budget_military:'flag:c'});
fx.run('WJ_ty_law_record_success',h.operator,h.scopes);equal(value('WJ_ty_recent_penalty'),0,'unchanged budget');
h.operator.vars.wj_ty_budget_salary='flag:budget_allocation_salary_35';fx.run('WJ_ty_law_record_success',h.operator,h.scopes);
equal(value('WJ_ty_recent_penalty'),-150,'budget once irrespective of size');
h.operator.vars.wj_ty_emperor=w.observer;equal(value('WJ_ty_recent_penalty'),0,'new reign');
setup(3);h.scopes.wj_ty_result_topic=3;fx.run('WJ_ty_political_after_personnel',h.operator,h.scopes);equal(w.target.received.get(w.proposer).modifier,'WJ_ty_recommended_gratitude','actual beneficiary thanks actual proposer');fx.run('WJ_ty_political_after_personnel',h.operator,h.scopes);equal(w.target.received.size,1,'native same-pair nonstacking opinion fixture');h.operator.vars.wj_ty_target=w.proposer;fx.run('WJ_ty_political_after_personnel',h.operator,h.scopes);equal(w.proposer.received,undefined,'self recommendation gets no self opinion');
setup(3);Object.assign(h.operator.vars,{wj_ty_office:7,wj_ty_proposer:w.emperor});h.scopes.wj_ty_result_topic=3;fx.run('WJ_ty_political_after_personnel',h.operator,h.scopes);equal(w.target.received,undefined,'direct emperor Dasima grant already has native gratitude');
setup(3);w.titles.h_china.vars={};h.scopes.wj_ty_result_topic=3;h.scopes.wj_ty_regency_law_before=0;w.emperor.laws=['WJ_grand_chengxiang_law'];fx.run('WJ_ty_political_after_personnel',h.operator,h.scopes);equal(w.emperor.flags.includes('wj_ty_recent_law_3'),true,'successful chancellor installation records actual regency law change');
setup(4);w.titles.h_china.vars={};h.scopes.wj_ty_result_topic=4;h.scopes.wj_ty_regency_law_before=1;fx.run('WJ_ty_political_after_personnel',h.operator,h.scopes);equal(w.emperor.flags.includes('wj_ty_recent_law_3'),true,'successful chancellor removal records actual regency law change');equal(w.target.received.get(w.proposer).modifier,'WJ_ty_proposal_grievance','actual dismissal creates grievance, not recommendation gratitude');
setup(8);delete h.operator.vars.wj_ty_target;Object.assign(h.operator.vars,{wj_ty_law_kind:3,wj_ty_law_candidate:w.target,wj_ty_law_regent:observer});w.emperor.diarch=observer;observer.relations.best_friend=[w.proposer];observer.opinions.set(w.proposer,160);observer.lists.WJ_ty_lobby_weak=[w.proposer];const ordinaryTransfer=projected('ordinary regent with strong ties and accepted favor');w.emperor.laws=['WJ_grand_chengxiang_law'];const chancellorTransfer=projected('chancellor with the same strong ties and accepted favor');assert(ordinaryTransfer>=25&&chancellorTransfer< -75,'real institutional power loss survives very good ties and a normal deal');checks++;
// Validate the actual identifiers and same-source GUI/loc bindings; no guessed native names.
const native=process.env.CK3_NATIVE||'E:/SteamLibrary/steamapps/common/Crusader Kings III/game',root=path.resolve(__dirname,'..');
const definitions=folder=>{const names=new Set();for(const base of [native,root])for(const file of fs.readdirSync(path.join(base,folder)).filter(f=>f.endsWith('.txt')))for(const n of parse(fs.readFileSync(path.join(base,folder,file),'utf8')).children)names.add(n.key);return names;};
const traits=definitions('common/traits'),opinions=definitions('common/opinion_modifiers'),coreTree=parse(read('common/script_values/WJ_tingyi_attitude_values.txt'));
function walk(n,fn){fn(n);for(const c of n.children||[])walk(c,fn);}
for(const node of coreTree.children.filter(n=>n.start>=h.values.WJ_ty_crime_grade.start))walk(node,n=>{if(n.key==='has_trait'){assert(traits.has(n.value),'defined native/Beta trait '+n.value);checks++;}if(n.key==='has_opinion_modifier'){const name=one(n,'modifier').value;assert(opinions.has(name),'defined native/Beta crime opinion '+name);checks++;}});
const phases=new Set();walk(parse(read('common/situation/situations/z_kuzhu_modified_dynastic_cycle.txt')),n=>{if(n.key==='phases')for(const c of n.children)phases.add(c.key);});walk(coreTree,n=>{if(n.key==='hd_dc_phase_is_trigger'){assert(phases.has('situation_dynastic_cycle_phase_'+one(n,'PHASE').value),'real situation phase short name');checks++;}});
const gui=read('gui/shared/WJ_tingyi_attitude.gui'),loc=read('localization/simp_chinese/WJ_tingyi_l_simp_chinese.yml'),concepts=byName(parse(read('common/game_concepts/WJ_tingyi_concepts.txt')));
for(const source of new Set([...read('common/script_values/WJ_tingyi_attitude_values.txt').matchAll(/desc = (WJ_ty_bd_political_\w+)/g)].map(m=>m[1]))){const suffix=source.replace('WJ_ty_bd_',''),concept='wj_ty_'+suffix;assert(gui.includes("MakeScopeFlag('"+source+"')"));assert(concepts[concept]);for(const key of ['WJ_ty_row_'+suffix,'game_concept_'+concept,'game_concept_'+concept+'_desc'])assert.equal([...loc.matchAll(new RegExp('^ '+key+':','gm'))].length,1,'one real localized row/concept '+key);checks++;}
const gratitude=byName(parse(read('common/opinion_modifiers/WJ_tingyi_opinions.txt'))).WJ_ty_recommended_gratitude;equal(one(gratitude,'years').value,'5','decay duration is defined');equal(one(gratitude,'decaying').value,'yes','native decay');assert(!gratitude.children.some(n=>n.key==='stacking'&&n.value==='yes'));
console.log('PASS: '+checks+' production depth checks: 24 topics, real legal interests, grades, source projections, size changes, successful-law history, directed gratitude and native/GUI identifiers. Engine timing remains unverified.');
