'use strict';
// Actual event branches and existing military pool; native money, iterators and RNG are fixtures.
const assert=require('node:assert/strict');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=p=>byName(parse(read(p))),walk=n=>[n,...(n.children||[]).flatMap(walk)];
const effects={...defs('common/scripted_effects/WJ_military_rank_names.txt'),...defs('common/scripted_effects/WJ_military_rank_workflow.txt')};
const triggers=Object.assign({},...['WJ_contract_privilege_triggers','WJ_military_rank_names','WJ_military_rank_starting','WJ_military_rank_workflow','zz_hd_hanfl_triggers'].map(p=>defs('common/scripted_triggers/'+p+'.txt')));
const events=defs('events/zz_hd_hanfl_activity_events.txt');
const values={...defs('common/script_values/WJ_military_rank_values.txt'),medium_prestige_gain:150,miniscule_prestige_gain:25};
const body=n=>n.children.filter(c=>!['name','trigger','show_as_unavailable','ai_chance'].includes(c.key));
let engine;engine=runner({effects,triggers,values,primitives:{
 has_trait:(c,s,n)=>c.traits.includes(n.value),
 vassal_contract_has_flag:(c,s,n)=>c.contracts.includes(n.value),
 custom_description:(c,s,n,p)=>engine.check(n.children.filter(c=>c.key!=='text'),c,s,p),
 target_is_de_jure_liege_or_above:(c,s,n)=>{assert.equal(n.value,'title:h_china');return c.han;},
 geographical_region:(c,s,n)=>c.regions.includes(n.value),
 any_vassal_or_below:(c,s,n,p)=>c.descendants.some(x=>engine.check(n.children,x,{...s,prev:c},p)),
 any_attending_character:(c,s,n,p)=>c.attendees.some(x=>engine.check(n.children,x,{...s,prev:c},p)),
},onEffect(n,c,s,p){
 if(n.key==='save_temporary_scope_as'){s[n.value]=c;return true;}
 if(n.key==='remove_treasury_or_gold'){c[c.has_treasury?'treasury':'gold']-=engine.number(n,c,s,p);return true;}
 if(['add_gold','add_prestige','add_learning_lifestyle_xp','add_stress'].includes(n.key)){
  const field={add_gold:'gold',add_prestige:'prestige'}[n.key]||n.key;c[field]=(c[field]||0)+engine.number(n,c,s,p);return true;
 }
 if(n.key==='add_opinion'){(c.opinions||=[]).push({target:engine.resolve(one(n,'target').value,c,s,p),amount:Number(one(n,'opinion').value)});return true;}
 if(n.key==='random_list'){
  const valid=n.children.filter(x=>engine.check(x.children.find(c=>c.key==='trigger')?.children||[],c,s,p));
  if(valid.length)engine.execute((s.last?valid.at(-1):valid[0]).children.filter(c=>c.key!=='trigger'),c,s,p);return true;
 }
 if(n.key==='random_attending_character'){
  const chosen=c.attendees.find(x=>engine.check(one(n,'limit').children,x,s,p));
  if(chosen)engine.execute(n.children.filter(x=>x.key!=='limit'),chosen,s,p);return true;
 }
 if(n.key==='add_trait'){if(!c.traits.includes(n.value))c.traits.push(n.value);return true;}
 if(n.key==='remove_trait'){c.traits=c.traits.filter(t=>t!==n.value);return true;}
 if(n.key==='WJ_reconcile_contract_privileges_effect'){c.reconciled=(c.reconciled||0)+1;return true;}
 if(n.key==='trigger_event'){(s.letters||=[]).push({to:c,id:n.value});return true;}
 if(n.key==='send_interface_toast'){(s.notices||=[]).push({to:c,id:one(n,'title').value});engine.execute(n.children.filter(x=>!['title','type','left_icon','right_icon'].includes(x.key)),c,s,p);return true;}
}});
function person(tier=2){const title={tier,han:true,is_noble_family_title:false,tgp_is_minister_title:false};return {is_alive:true,is_adult:true,is_imprisoned:false,is_landed:true,is_independent_ruler:false,tgp_has_minister_title:false,age:20,prowess:12,vars:{},flags:[],traits:[],contracts:['celestial_province_military'],governmentFlags:['government_is_celestial'],gold:100,treasury:100,has_treasury:false,prestige:0,primary_title:title,titles:[title],counties:[title],descendants:[],capital_county:{title_province:{regions:['wj_jh_east_region']}}};}
function scene(){let c=person(6),target=person();c.top_liege=c;c.descendants=[target];target.top_liege=c;return {c,target,s:{root:c,hd_hanfl_kong:target,hd_hanfl_yulin:target,activity:{attendees:[c,target]}}};}
function opt(id,suffix){return events[id].children.find(n=>n.key==='option'&&one(n,'name').value===id+'.'+suffix);}
function choose(o,x){engine.execute(body(o),x.c,x.s);}
for(const treasury of [false,true]){const x=scene();x.c.has_treasury=treasury;const o=opt('hd_hanfl.3002','a');assert(engine.check(one(o,'trigger').children,x.c,x.s));choose(o,x);assert.equal(x.c[treasury?'treasury':'gold'],50);assert.equal(x.c[treasury?'gold':'treasury'],100);assert.equal(x.target.gold,150);assert.equal(x.target.prestige,150);assert.equal(x.c.prestige,0);assert.deepEqual(x.target.opinions,[{target:x.c,amount:25}]);assert.equal(x.s.notices.length,1);choose(o,x);assert.equal(x.target.gold,150);assert.equal(x.s.notices.length,1);}
for(const change of [x=>x.c.gold=49,x=>{x.c.has_treasury=true;x.c.treasury=49;},x=>x.target.is_alive=false,x=>delete x.s.hd_hanfl_kong]){const x=scene();change(x);const o=opt('hd_hanfl.3002','a');assert(!engine.check(one(o,'trigger').children,x.c,x.s));choose(o,x);assert.equal(x.target.gold,100);assert(!x.s.notices);}
const granted=[];
for(const last of [false,true]){const x=scene();x.s.last=last;const o=opt('hd_hanfl.3102','a');assert(engine.check(one(o,'trigger').children,x.c,x.s));choose(o,x);assert.equal(x.target.traits.length,1);assert(x.target.traits[0].startsWith('WJ_mr_xiaowei_'));granted.push(x.target.traits[0]);assert.equal(x.target.reconciled,1);assert.deepEqual(x.target.opinions,[{target:x.c,amount:20}]);assert.deepEqual(x.s.letters,[{to:x.target,id:'WJ_mr.4'}]);assert.equal(x.s.notices.length,1);assert.equal(x.s.notices[0].to,x.c);assert(!('WJ_mr_choice'in x.target.vars));assert(!('WJ_mr_start_band'in x.target.vars));assert(!x.target.add_martial_skill);choose(o,x);assert.equal(x.target.reconciled,1);assert.equal(x.s.notices.length,1);}
assert.notEqual(granted[0],granted[1],'Reuse native random pool, not a fixed rank');
for(const change of [x=>x.target.traits.push('WJ_mr_jiangjun_zhengdong'),x=>x.target.vars.WJ_mr_asker=x.c,x=>x.target.vars.WJ_mr_choice=100,x=>x.target.primary_title.tier=3,x=>x.target.top_liege=person(6),x=>x.target.is_alive=false,x=>x.target.is_imprisoned=true,x=>x.s.activity.attendees=[x.c],x=>delete x.s.activity]){const x=scene();change(x);const o=opt('hd_hanfl.3102','a');assert(!engine.check(one(o,'trigger').children,x.c,x.s));const traits=[...x.target.traits];choose(o,x);assert.deepEqual(x.target.traits,traits);assert(!x.target.opinions);assert(!x.s.notices);}
{const x=scene(),ev=events['hd_hanfl.3102'];x.s.hd_hanfl_yulin=person(4);assert(engine.check(one(ev,'trigger').children,x.c,x.s));engine.execute(one(ev,'immediate').children,x.c,x.s);assert.equal(x.s.hd_hanfl_yulin,x.target);x.s.activity.attendees=[x.c];assert(!engine.check(one(ev,'trigger').children,x.c,x.s));engine.execute(one(ev,'immediate').children,x.c,x.s);assert(!x.s.hd_hanfl_yulin,'No stale portrait when the actual pool is empty');}
// Regional gameplay unchanged: learning versus rest, no recruitment or character creation.
const regional=defs('events/zz_hd_hanfl_regional_events.txt')['hd_hanfl.2009'];for(const suffix of ['a','b']){const x=scene(),o=regional.children.find(n=>n.key==='option'&&one(n,'name').value===regional.key+'.'+suffix);values.medium_lifestyle_xp=200;values.minor_stress_loss=-10;choose(o,x);assert.equal(x.c[suffix==='a'?'add_learning_lifestyle_xp':'add_stress'],suffix==='a'?200:-10);assert(!walk(o).some(n=>/^(create_character|add_courtier|add_trait)$/.test(n.key)));}
console.log('PASS: Kong 50 from gold/treasury once, recipient prestige/opinion, insufficient/dead/missing guards; hunting reuses real colonel RNG/apply/letter, blocks rank/pending/foreign/departed targets and replay; regional learning/rest unchanged. Native engine/rendering NOT RUN.');
