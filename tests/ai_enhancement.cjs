'use strict';
// Offline execution of the actual qualification/admission AST and personality values.
// Only the small documented subset used here is modelled. This is not CK3 runtime.
const fs = require('node:fs'), p = require('node:path'), assert = require('node:assert/strict');
const cp = require('node:child_process'), root = p.resolve(__dirname,'..');
const {parse}=require('./helpers/ck3_source_parser');
const read=f=>fs.readFileSync(p.join(root,f),'utf8');
const defs=f=>Object.fromEntries(parse(read(f)).children.filter(n=>n.children).map(n=>[n.key,n]));
const values=defs('common/script_values/zz_hd_ai_enhancement_values.txt');
const triggers=defs('common/scripted_triggers/zz_hd_ai_enhancement_triggers.txt');
const effects=defs('common/scripted_effects/zz_hd_ai_enhancement_effects.txt');
const hooks=defs('common/on_action/zz_hd_ai_enhancement_on_actions.txt');
const child=(n,k)=>n.children.find(x=>x.key===k);
const state={on:true,live:true,chaos:true,members:[],rulers:[],candidates:[]};
const person=(id,attrs={})=>({id,alive:true,ai:true,eligible:true,flags:new Set(),mods:new Set(),traits:new Set(),diplomacy:0,martial:0,stewardship:0,intrigue:0,learning:0,ai_rationality:0,...attrs});
const cmp=(a,b,op)=>({'=':a===b,'!=':a!==b,'>':a>b,'<':a<b,'>=':a>=b,'<=':a<=b})[op];
function atom(s,c){if(/^[-+]?\d+(\.\d+)?$/.test(s))return +s;if(s==='scope:target.current_military_strength')return c.targetStrength;if(s==='scope:hd_strat_actor.current_military_strength')return state.stratActor.current_military_strength;if(s==='hd_refill_maa_rate_value')return state.saved.hd_refill_use_treasury?4:3;if(s==='yes')return true;if(s==='no')return false;if(c&&Object.hasOwn(c,s))return c[s];if(values[s])return evaluateValue(s,c);throw Error('Unknown numeric token '+s)}
function cond(nodes,c){
 let taken=false;
 for(const n of nodes){
  if(['trigger_if','trigger_else_if','trigger_else'].includes(n.key)){
   if(n.key==='trigger_if')taken=false;
   if(!taken&&(n.key==='trigger_else'||cond(child(n,'limit').children,c))){
    if(!cond(n.children.filter(x=>x.key!=='limit'),c))return false;
    taken=true;
   }
  }else if(!test(n,c))return false;
 }
 return true;
}
function test(n,c){
 const k=n.key,a=n.value;
 if(k==='AND'||k==='limit')return cond(n.children,c);
 if(k==='OR')return n.children.some(x=>test(x,c));
 if(k==='NOT')return !cond(n.children,c);
 if(k==='NOR')return !n.children.some(x=>test(x,c));
 if(k==='has_trait')return c.traits.has(a);
 if(k==='exists')return true;
 if(k==='scope:target')return cond(n.children,{...c,tyranny:c.targetTyranny||0});
 if(k==='opinion')return cmp(c.targetOpinion||0,+child(n,'value').value,child(n,'value').op);
 if(k==='house.house_confederation')return false;
 if(k.startsWith('has_relation_'))return !!c.loyalRelation;
 if(k==='current_military_strength'&&n.children)return cmp(c.current_military_strength,evalList(n.children,c),n.op);
 if(k==='hd_ae_free_action_trigger')return state.on&&state.live&&c.flags.has('hd_ae_admitted')&&c.ai&&c.eligible&&!c.historical;
 if(k==='always')return a==='yes';
 if(k==='has_treasury')return !!c.hasTreasury===(a==='yes');
 if(k==='is_at_war')return !!c.atWar===(a==='yes');
 if(k==='scope:hd_strat_actor')return cond(n.children,state.stratActor);
 if(k==='owns_story_of_type')return !!c.genericStory&&a==='hd_strategic_ai_story';
 if(k==='hd_strat_eligible_trigger')return (!!c.genericStory&&!c.historical)===(a==='yes');
 if(k==='has_variable')return a==='hd_strat_mode'&&!!c.mode;
 if((k==='gold'||k==='treasury')&&n.children)return cmp(c[k],evalList(n.children,c),n.op);
 if(k==='has_character_flag')return c.flags.has(a);
 if(k==='has_game_rule')return state.on&&a==='hd_ai_enhancement_on';
 if(k==='has_global_variable')return state.live&&a==='hd_gx_live';
 if(k==='hd_cycle_is_luanshi_trigger')return state.chaos===(a==='yes');
 if(k==='hd_court_independent_or_regent_trigger')return !!c.independent===(a==='yes');
 if(k==='hd_ae_eligible_trigger')return (c.alive&&c.ai&&c.eligible)===(a==='yes');
 if(k==='is_alive')return !!c.alive===(a==='yes');
 if(k==='any_in_global_list'){
  assert.equal(child(n,'variable').value,'hd_ae_members');
  const count=child(n,'count'), remaining=n.children.filter(x=>!['variable','count'].includes(x.key));
  return cmp(state.members.filter(x=>cond(remaining,x)).length,+count.value,count.op);
 }
 if(k in triggers)return cond(triggers[k].children,c)===(a==='yes');
 if(k in values||c&&Object.hasOwn(c,k))return cmp(atom(k,c),atom(a,c),n.op);
 throw Error('Unhandled condition '+k);
}
function evalList(nodes,c,start=0){
 let total=start,taken=false;
 for(const n of nodes){
  if(n.key==='if'||n.key==='else_if'||n.key==='else'){
   if(n.key==='if')taken=false;
   if(!taken&&(n.key==='else'||cond(child(n,'limit').children,c))){total=evalList(n.children.filter(x=>x.key!=='limit'),c,total);taken=true}
   continue;
  }
  const x=n.children?evalList(n.children,c):atom(n.value,c);
  if(n.key==='value')total=x;
  else if(n.key==='add')total+=x;
  else if(n.key==='subtract')total-=x;
  else if(n.key==='multiply')total*=x;
  else if(n.key==='divide')total/=x;
  else if(n.key==='min')total=Math.max(total,x);
  else if(n.key==='max')total=Math.min(total,x);
  else throw Error('Unknown numeric operation '+n.key);
 }
 return total;
}
function evaluateValue(name,c){
 if(name==='hd_ae_raw_score_value'&&c.raw!==undefined)return Math.max(0,Math.min(100,c.raw));
 return evalList(values[name].children,c);
}
function run(nodes,c=null){
 let taken=false;
 for(const n of nodes){
  if(['if','else_if','else'].includes(n.key)){
   if(n.key==='if')taken=false;
   if(!taken&&(n.key==='else'||cond(child(n,'limit').children,c))){run(n.children.filter(x=>x.key!=='limit'),c);taken=true}
   continue;
  }
  if(n.key==='every_in_global_list'||n.key==='every_ruler'){
   let list=n.key==='every_ruler'?state.rulers:state.members;
   let gate=child(n,'limit');for(const x of [...list])if(!gate||cond(gate.children,x))run(n.children.filter(y=>!['variable','limit'].includes(y.key)),x);
  }else if(n.key==='add_to_temporary_list'){assert.equal(n.value,'hd_ae_candidates');state.candidates.push(c)}
  else if(n.key==='ordered_in_list'){
   assert.equal(child(n,'list').value,'hd_ae_candidates');
   const expr=child(n,'order_by').value,max=+child(n,'max').value;
   for(const x of [...state.candidates].sort((a,b)=>evaluateValue(expr,b)-evaluateValue(expr,a)).slice(0,max))
    run(n.children.filter(y=>!['list','order_by','max','check_range_bounds'].includes(y.key)),x);
  }else if(n.key==='add_character_flag')c.flags.add(n.value);
  else if(n.key==='add_character_modifier')c.mods.add(n.value);
  else if(n.key==='remove_character_modifier')c.mods.delete(n.value);
  else if(n.key==='add_to_global_variable_list'){
   assert.equal(child(n,'name').value,'hd_ae_members');
   assert(!state.members.includes(c));state.members.push(c);
  }else if(n.key==='remove_list_global_variable'){state.members=state.members.filter(x=>x!==c)}
  else if(n.key==='hd_ae_refresh_strategy_effect')run(effects.hd_ae_refresh_strategy_effect.children,c);
  else if(n.key==='hd_strat_assign_mode_effect')c.modeReviewCount=(c.modeReviewCount||0)+1;
  else if(n.key==='save_scope_as'){assert.equal(n.value,'hd_refill_payer');state.saved.hd_refill_payer=c}
  else if(n.key==='save_scope_value_as'){state.saved[child(n,'name').value]=atom(child(n,'value').value,c)}
  else throw Error('Unhandled effect '+n.key);
 }
}
function admit(){state.candidates=[];run(effects.hd_ae_admit_effect.children)}
const a=person('a',{independent:true,martial:18,stewardship:12,diplomacy:12,traits:new Set(['ambitious'])});
assert.equal(evaluateValue('hd_ae_raw_score_value',a),70);
state.chaos=false;
assert.equal(evaluateValue('hd_ae_score_value',person('89',{raw:89})),59);
assert.equal(evaluateValue('hd_ae_score_value',person('90',{raw:90})),60);
assert.equal(evaluateValue('hd_ae_score_value',person('105',{raw:105})),70);
state.chaos=true;
state.rulers=Array.from({length:11},(_,i)=>person(i,{raw:i<2?80:79-i}));
admit();assert.equal(state.members.length,10);assert(state.members.includes(state.rulers[0])&&state.members.includes(state.rulers[1]));
assert(!state.members.includes(state.rulers[10]));
const reserved=state.members[0];reserved.ai=false;state.members[1].eligible=false;state.rulers[10].raw=100;admit();assert.equal(state.members.length,10);assert(!state.members.includes(state.rulers[10]));
const up=state.members[2];up.raw=90;admit();assert(up.flags.has('hd_ae_level_two'));assert.equal(state.members.length,10);
reserved.alive=false;run(child(hooks.hd_ae_release_dead_slot,'effect').children,reserved);admit();assert.equal(state.members.length,10);assert(state.members.includes(state.rulers[10]));
state.chaos=false;up.raw=0;admit();assert(up.flags.has('hd_ae_level_two'));assert.equal(state.members.length,10);
state.on=false;state.rulers.push(person('new',{raw:100}));state.members[0].alive=false;admit();assert(!state.rulers.at(-1).flags.has('hd_ae_admitted'));
state.on=true;state.chaos=true;
const persona=traits=>person('weights',{traits:new Set(traits)});
const nearly=(a,b)=>assert(Math.abs(a-b)<0.0001,a+' != '+b);
nearly(evaluateValue('hd_ae_war_weight',persona(['ambitious','brave'])),5);
nearly(evaluateValue('hd_ae_independence_weight',persona(['ambitious','craven'])),0.9);
nearly(evaluateValue('hd_ae_hostile_weight',persona(['deceitful','paranoid'])),5);
nearly(evaluateValue('hd_ae_govern_weight',persona(['diligent'])),2);
nearly(evaluateValue('hd_ae_hostile_weight',persona(['forgiving','honest'])),0.1);
nearly(evaluateValue('hd_ae_war_weight',persona(['education_martial_5'])),1.5);
// Evaluate the actual new independence modifier AST, including signed baseline and close loyalty.
const indep=defs('common/factions/00_factions.txt').independence_faction;
const create=child(indep,'ai_create_score'),extra=create.children.find(x=>x.key==='modifier'&&x.children.some(y=>y.key==='hd_ae_free_action_trigger'));
assert(extra);
const factionActor=persona(['ambitious','brave']);
Object.assign(factionActor,{targetStrength:150,current_military_strength:100,targetOpinion:-60,loyalRelation:false});
factionActor.flags.add('hd_ae_admitted');
assert(cond(extra.children.filter(x=>x.key!=='add'),factionActor));
const delta=evalList(child(extra,'add').children,factionActor);assert.equal(delta,100);
assert(-1000+delta<0);
factionActor.loyalRelation=true;assert(evalList(child(extra,'add').children,factionActor)<=0);
state.on=false;assert(!cond(extra.children.filter(x=>x.key!=='add'),factionActor));state.on=true;
// The historic directors still read the exact HEAD shared ceiling.
const strategyFile='common/script_values/hd_cycle_values.txt';
const baseline=cp.execFileSync('git',['-C',root,'show','HEAD:'+strategyFile],{encoding:'utf8'});
const oldCeiling=parse(baseline).children.find(x=>x.key==='hd_strat_strength_ceiling_value');
const liveCeiling=parse(read(strategyFile)).children.find(x=>x.key===oldCeiling.key);
const canon=s=>s.replace(/\s+/g,'');
assert.equal(canon(read(strategyFile).slice(liveCeiling.start,liveCeiling.end)),canon(baseline.slice(oldCeiling.start,oldCeiling.end)));
const genericModeDefs=defs('common/scripted_effects/hd_strategic_ai_effects.txt');
assert(genericModeDefs.hd_strat_init_effect.children.some(n=>n.key==='if'&&n.children.some(x=>x.key==='add_character_flag'&&x.value==='hd_ae_strategy_reviewed')));
assert(genericModeDefs.hd_strat_cleanup_effect.children.some(n=>n.key==='remove_character_flag'&&n.value==='hd_ae_strategy_reviewed'));
const governor=person('generic',{genericStory:true,mode:'hold',current_military_strength:120});
governor.flags.add('hd_ae_admitted');
run(effects.hd_ae_refresh_strategy_effect.children,governor);assert.equal(governor.modeReviewCount,1);assert(governor.flags.has('hd_ae_strategy_reviewed'));
governor.historical=true;run(effects.hd_ae_refresh_strategy_effect.children,governor);assert.equal(governor.modeReviewCount,1);
governor.historical=false;state.on=false;run(effects.hd_ae_refresh_strategy_effect.children,governor);assert.equal(governor.modeReviewCount,1);state.on=true;
state.stratActor=governor;
const target=person('target',{current_military_strength:100});
assert(cond(triggers.hd_ae_normal_war_strength_trigger.children,target));target.current_military_strength=101;assert(!cond(triggers.hd_ae_normal_war_strength_trigger.children,target));
governor.flags.add('hd_ae_level_two');target.atWar=true;target.current_military_strength=120;assert(cond(triggers.hd_ae_normal_war_strength_trigger.children,target));target.current_military_strength=121;assert(!cond(triggers.hd_ae_normal_war_strength_trigger.children,target));
const payer=person('payer',{hasTreasury:true,monthly_character_expenses:10,monthly_character_treasury_income:220,monthly_character_treasury_balance:120,gold:155,treasury:904});
payer.flags.add('hd_ae_level_two');
assert.equal(evaluateValue('hd_ae_gold_reserve_value',payer),150);
assert.equal(evaluateValue('hd_ae_treasury_reserve_value',payer),900);
assert(cond(triggers.hd_ae_refill_can_pay_trigger.children,payer));state.saved={};run(effects.hd_ae_refill_setup_effect.children,payer);assert.equal(state.saved.hd_refill_use_treasury,false);assert.equal(state.saved.hd_refill_reserve,150);assert.equal(state.saved.hd_refill_rate,3);
payer.gold=154;assert(!cond(triggers.hd_ae_refill_can_pay_trigger.children,payer));
payer.treasury=905;assert(cond(triggers.hd_ae_refill_can_pay_trigger.children,payer));state.saved={};run(effects.hd_ae_refill_setup_effect.children,payer);assert.equal(state.saved.hd_refill_use_treasury,true);assert.equal(state.saved.hd_refill_reserve,900);assert.equal(state.saved.hd_refill_rate,4);
// Actual AI-only routes, not a player-only decision or disabled interaction.
const aiRoutes=read('common/character_interactions/WJ_ai_routes_interactions.txt');
assert(aiRoutes.includes('scope:actor.hd_ae_career_weight'));
assert(!read('common/character_interactions/WJ_bizhao_request_interaction.txt').includes('hd_ae_'));
assert(!read('common/decisions/hd_fb_action_decisions.txt').includes('hd_ae_'));
const family=read('common/scripted_effects/hd_fb_action_effects.txt');
assert.equal((family.match(/hd_ae_free_action_trigger = yes factor = hd_ae_/g)||[]).length,5);
const scheme=read('common/scripted_effects/zz_hd_ai_enhancement_effects.txt'),schemeGate=read('common/scripted_triggers/zz_hd_ai_enhancement_triggers.txt');
for(const guard of ['is_pool_character = no','is_physically_able_ai_adult = yes','ai_honor < high_positive_ai_value','NOT = { any_scheme = { is_hostile = yes } }'])assert(scheme.includes(guard));
for(const guard of ['is_child_of = scope:hd_ae_actor','is_grandchild_of = scope:hd_ae_actor','is_great_grandchild_of = scope:hd_ae_actor','has_dread_level_towards = { target = scope:hd_ae_hostile_cand level = 2 }'])assert(schemeGate.includes(guard));
for(const [file,key,guard] of [
 ['common/character_interactions/00_prison_interactions.txt','execute_prisoner_interaction','WJ_prison_needs_vote = { ORDER = 4 }'],
 ['common/character_interactions/zzzz_WJ_district_acceptance_00_prison_interactions.txt','release_from_prison_interaction','WJ_prison_needs_vote = { ORDER = 5 }'],
 ['common/decisions/hd_dc_kit_rec_decisions.txt','hd_dc_rec_light_taxes_decision','treasury_or_gold >= 200']
]){
 const src=read(file),doc=defs(file)[key],ai=child(doc,'ai_will_do'),m=ai.children.find(n=>n.key==='modifier'&&src.slice(n.start,n.end).includes('hd_ae_')),zero=ai.children.find(n=>n.key==='modifier'&&n.children.some(z=>z.key==='factor'&&z.value==='0'));
 assert(m&&zero&&m.start<zero.start);assert(src.slice(m.start,m.end).includes(guard));
}
// Verify every native personality key appears in a decision weight (not just qualifying score).
const all=['lustful','chaste','gluttonous','temperate','greedy','generous','lazy','diligent','wrathful','calm','patient','impatient','arrogant','humble','deceitful','honest','craven','brave','shy','gregarious','ambitious','content','arbitrary','just','cynical','zealous','paranoid','trusting','compassionate','callous','sadistic','stubborn','fickle','eccentric','vengeful','forgiving'];
const source=read('common/script_values/zz_hd_ai_enhancement_values.txt');
const weightSrc=source.slice(source.indexOf('hd_ae_govern_weight ='));
for(const t of all)assert(new RegExp('has_trait = '+t+'\\b').test(weightSrc),'missing weight '+t);
assert(read('common/scripted_effects/hd_gx_effects.txt').includes('hd_ae_admit_effect = yes'));
assert(read('common/on_action/zz_hd_ai_enhancement_on_actions.txt').includes('yearly_global_pulse ='));
assert(!read('common/on_action/zz_hd_ai_enhancement_on_actions.txt').includes('on_war_ended ='));
assert(read('common/factions/00_factions.txt').includes('value = hd_ae_independence_weight'));
assert(read('common/character_interactions/00_scheme_interactions.txt').includes('value = scope:actor.hd_ae_friendly_weight'));
assert(read('common/scripted_effects/zz_hd_ai_enhancement_effects.txt').includes('begin_scheme_basic_effect = { SCHEME_TYPE = sway'));
assert(!read('common/script_values/zz_hd_ai_enhancement_maa_values.txt').includes('counter_synergy_ai_weight_crossbowmen ='));
// Parse every real changed CK3 source and all newly added subsystem sources.
const git=(...args)=>cp.execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim();
const modified=git('diff','--name-only','--','common','events').split('\n').filter(Boolean);
const fresh=git('ls-files','--others','--exclude-standard','common','events').split('\n').filter(x=>x.includes('ai_enhancement'));
for(const file of new Set([...modified,...fresh]))if(file.endsWith('.txt'))parse(read(file));
for(const lang of ['english','simp_chinese']){
 const f='localization/'+lang+'/zz_hd_ai_enhancement_l_'+lang+'.yml',bytes=fs.readFileSync(p.join(root,f));
 assert(bytes.subarray(0,3).equals(Buffer.from([0xef,0xbb,0xbf])),'BOM '+f);
 assert(read(f).includes('hd_ae_level_two_marker:'));
}
console.log('PASS: director baseline ceiling, generic strategy refresh, separate treasury/gold payer and boundary, live recruitment/bloc routes, native murder and veto guards; actual qualification AST; 89/90/105 outside chaos; 11 candidates/tie; permanent reservation/player/landless; full-roster upgrade; death replacement; disabled; trait caps; 36 personality weights; real action wiring; all changed script structure and bilingual BOM. CK3 runtime NOT_RUN.');