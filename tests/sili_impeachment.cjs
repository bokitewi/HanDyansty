'use strict';
// node tests/sili_impeachment.cjs — production AST; native portrait rendering and
// ai_maybe's engine RNG remain game checks. Only native primitives are modeled.
const assert=require('node:assert/strict');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=f=>byName(parse(read(f)));
const interactions=defs('common/character_interactions/WJ_sili_interactions.txt');
const request=interactions.WJ_capital_impeach_request_interaction;
const direct=interactions.WJ_capital_impeach_interaction;
const effects={...defs('common/scripted_effects/WJ_sili_effects.txt'),...defs('common/scripted_effects/WJ_life_memory_effects.txt')};
effects.WJ_gs_prosecution_notice=defs('common/scripted_effects/WJ_gs_effects.txt').WJ_gs_prosecution_notice;
const justice=defs('common/scripted_effects/WJ_ty_justice_effects.txt');
for(const k of ['WJ_ty_charge_bind','WJ_ty_charge_bind_prefix','WJ_ty_charge_record'])effects[k]=justice[k];
const triggers=defs('common/scripted_triggers/WJ_sili_triggers.txt');
const mufuTriggers=defs('common/scripted_triggers/WJ_mufu_triggers.txt');
for(const key of ['WJ_mufu_member_valid','WJ_mufu_same_realm'])triggers[key]=mufuTriggers[key];
const values={...defs('common/script_values/WJ_sili_values.txt'),WJ_ty_charge_days_left_value:defs('common/script_values/WJ_tingyi_values.txt').WJ_ty_charge_days_left_value};
let r;const valueSources=[];
const field=(n,k,c,s,p)=>r.number(one(n,k),c,s,p);
r=runner({effects,triggers,values,primitives:{
 WJ_fief_powerless:c=>Boolean(c.isPowerlessFief),
 WJ_ci_target_powerless:()=>false,
 ...Object.fromEntries(['light','medium','heavy','gold','prestige','influence','offer_hook','use_hook'].map(key=>['scope:wj_ci_'+key,(c,s,n)=>{
  assert(Object.hasOwn(s,'wj_ci_'+key),'active context must define option flag before reading '+key);
  return s['wj_ci_'+key]===(n.value==='yes');
 }])),
 always:(c,s,n)=>n.value==='yes',
 custom_tooltip:(c,s,n,p)=>{const ok=r.check(n.children.filter(x=>x.key!=='text'),c,s,p);if(!ok)(s.failedConditions||=[]).push(one(n,'text').value);return ok;},
 custom_description:(c,s,n,p)=>r.check(n.children.filter(x=>x.key!=='text'),c,s,p),
 WJ_mufu_owner_eligible:c=>!!c.mufuEligible,
 ...Object.fromEntries(['close_family','extended_family','spouse'].map(key=>['is_'+key+'_of',(c,s,n,p)=>(c[key]||[]).includes(r.resolve(n.value,c,s,p))])),
 ...Object.fromEntries(['disciple','elder','mentor','student','friend','best_friend','nemesis'].map(key=>['has_relation_'+key,(c,s,n,p)=>(c.relations?.[key]||[]).includes(r.resolve(n.value,c,s,p))])),
 target_is_vassal_or_below:(c,s,n,p)=>{
  const target=r.resolve(n.value,c,s,p);if(!target||target.is_ruler===false)return false;
  const seen=new Set();for(let lord=target.liege;lord&&!seen.has(lord);lord=lord.liege){if(lord===c)return true;seen.add(lord);}return false;
 },
 WJ_has_substantive_office_trigger:c=>!!c.office,
 WJ_is_landless_shizu_without_office_trigger:c=>!!c.noble&&!c.office,
 WJ_ty_pardon_heavy_traits:c=>c.traits.includes('murderer'),
 WJ_zhoumu_active:c=>!!c.zhoumu,
 vassal_contract_has_flag:(c,s,n)=>(c.contracts||[]).includes(n.value),
 opinion:(c,s,n,p)=>(c.opinions.get(field(n,'target',c,s,p))||0)<=field(n,'value',c,s,p),
 has_relation_rival:(c,s,n,p)=>(c.rivals||[]).includes(r.resolve(n.value,c,s,p)),
 has_trait:(c,s,n)=>c.traits.includes(n.value),
 has_doctrine_parameter:()=>false,
 has_imprisonment_reason:(c,s,n,p)=>c.records.some(o=>!o.consumed&&o.target===r.resolve(n.value,c,s,p)&&(!o.until||o.until>s.current_date)),
 has_opinion_modifier:(c,s,n,p)=>c.records.some(o=>o.target===field(n,'target',c,s,p)&&o.modifier===one(n,'modifier').value&&(!o.until||o.until>s.current_date)),
 has_hook:(c,s,n,p)=>c.hooks.has(r.resolve(n.value,c,s,p)),
 has_usable_hook:(c,s,n,p)=>c.hooks.get(r.resolve(n.value,c,s,p))==='usable',
 is_target_in_variable_list:(c,s,n,p)=>(c.lists[one(n,'name').value]||[]).some(x=>x.target===field(n,'target',c,s,p)&&x.until>s.current_date),
},onValueSource:(key,value)=>valueSources.push({key,value}),onEffect(n,c,s,p){
 if(n.key==='add_trait'){if(!c.traits.includes(n.value))c.traits.push(n.value);return true;}
 if(n.key==='trigger_event'&&n.value==='WJ_guoshi.0004'){
  assert.equal(c,s.wj_ci_subject);assert.equal(s.wj_ci_officer.is_alive,true);
  (c.events||=[]).push(n.value);return true;
 }
 if(n.key==='trigger_event'&&one(n,'id')?.value==='WJ_ty_crime_infamy.1'){
  (c.crimeExpiry||=[]).push(s.current_date+r.number(one(n,'days'),c,s,p));return true;
 }
 if(n.key==='create_character_memory'){
  const memory={type:one(n,'type').value,vars:{}};
  (c.memories||=[]).push(memory);
  s.new_memory=memory;return true;
 }
 if(n.key==='custom_description_no_bullet'){
  // Effect localization asks for a perspective suffix, not the ordinary key.
  const key=one(n,'text').value+'_global';
  assert(loc.split(/\r?\n/).some(line=>line.startsWith(' '+key+':0 ')),'missing native effect localization '+key);
  (s.tooltips||=[]).push(key);return true;
 }
 if(n.key==='add_to_variable_list'){
  const k=one(n,'name').value,days=n.children.find(x=>x.key==='days');
  (c.lists[k]||=[]).push({target:field(n,'target',c,s,p),until:days?s.current_date+r.number(days,c,s,p):Infinity});return true;
 }
 if(n.key==='random_list'){
  const eligible=n.children.filter(x=>r.check(x.children.find(y=>y.key==='trigger')?.children||[],c,s,p));
  const chosen=eligible[s.draw||0];assert(chosen,'a nonduplicate crime exists');
  r.execute(chosen.children.filter(x=>x.key!=='trigger'),c,s,p);return true;
 }
 if(n.key==='random'){
  if((s.roll??0)<field(n,'chance',c,s,p))r.execute(n.children.filter(x=>x.key!=='chance'),c,s,p);return true;
 }
 if(n.key==='pay_short_term_gold'){const amount=field(n,'gold',c,s,p);c.gold-=amount;field(n,'target',c,s,p).gold+=amount;return true;}
 if(n.key==='add_prestige'){c.prestige+=r.number(n,c,s,p);return true;}
 if(n.key==='change_influence'){c.influence+=r.number(n,c,s,p);return true;}
 if(n.key==='use_hook'){c.hooks.set(r.resolve(n.value,c,s,p),'used');return true;}
 if(n.key==='add_hook'){c.hooks.set(field(n,'target',c,s,p),'usable');return true;}
 if(n.key==='add_opinion'){
  const days=n.children.find(x=>x.key==='days'),years=n.children.find(x=>x.key==='years');
  c.records.push({target:field(n,'target',c,s,p),modifier:one(n,'modifier').value,
   until:days?s.current_date+r.number(days,c,s,p):years?s.current_date+365*r.number(years,c,s,p):null});return true;
 }
 if(n.key==='send_interface_toast'){c.notices.push({title:one(n,'title').value,text:one(n,'desc').value,type:one(n,'type').value});return true;}
 if(n.key==='every_player'){
  for(const key of ['wj_ci_author','wj_ci_officer','wj_ci_subject','wj_ci_court_owner'])assert(s[key],'descriptions before on_send must not enter the result audience '+key);
  for(const player of s.players||[])if(!player.is_ai&&r.check(one(n,'limit').children,player,s,p))r.execute(n.children.filter(x=>x.key!=='limit'),player,s,p);
  return true;
 }
 if(n.key==='every_in_list'){
  const old=s.prev;s.prev=c;
  try{for(const x of c.lists[one(n,'variable').value]||[])if(x.until>s.current_date&&r.check(one(n,'limit').children,x.target,s,p))
   r.execute(n.children.filter(y=>!['variable','limit'].includes(y.key)),x.target,s,p);
  }finally{s.prev=old;}return true;
 }
}});
function setup({han=true,mode='request',grade='medium'}={}){
 const person=()=>({vars:{},lists:{},records:[],notices:[],opinions:new Map(),hooks:new Map(),traits:[],is_alive:true,is_adult:true,is_imprisoned:false,is_ai:false,is_female:false,is_ruler:true,is_independent_ruler:false,is_pool_guest:false,
  governmentFlags:['government_is_celestial'],gold:1000,prestige:1000,influence:1000,highest_held_title_tier:3,prestige_level:2,diplomacy:16,intrigue:16});
 const king={...person(),is_independent_ruler:true,highest_held_title_tier:5},author=person(),officer=person(),target=person(),yin=person();
 const title={vars:{},lists:{},holder:king},cap={kingdom:{holder:officer},duchy:{holder:yin}};
 const world={'title:h_china':han?title:{},'title:e_minister_of_justice':{},'title:k_uuii_sili':{}};
 for(const c of [king,author,officer,target,yin])Object.assign(c,world,{top_liege:king,primary_title:title,capital_county:cap,faith:{},dynasty:{},office:true});
 for(const c of [author,officer,target,yin])c.liege=king;
 target.diplomacy=10;target.intrigue=10;
 officer.opinions.set(target,40);officer.opinions.set(author,40);
 king.records.push({target,modifier:'murderer_crime'});
 const s={actor:mode==='request'?author:officer,recipient:mode==='request'?officer:target,current_date:10000,wj_ci_light:false,wj_ci_medium:false,wj_ci_heavy:false,['wj_ci_'+grade]:true};
 if(mode==='request')for(const key of ['gold','prestige','influence','offer_hook','use_hook'])s['wj_ci_'+key]=false;
 if(mode==='request')s.secondary_recipient=target;
 s.players=[king,author,officer,target,yin];
 return {king,author,officer,target,yin,title,s};
}
const plot=defs('common/character_interactions/hd_dc_kit_ten_interactions.txt').hd_dc_ten_start_impeach_interaction;
for(const entry of [request,direct,plot])assert.equal(one(entry,'category').value,'interaction_category_hostile');
const plotScheme=defs('common/schemes/scheme_types/hd_dc_kit_ten_schemes.txt').hd_dc_ten_impeach;
const plotMenu=runner({
 triggers:{...triggers,...defs('common/scripted_triggers/hd_dc_kit_ten_triggers.txt')},
 primitives:{
  is_courtier_of:()=>false,
  tgp_has_minister_title:c=>!!c.powerMinister,
  hd_party_is_any_leader_of_court_trigger:()=>false,
  is_diarch_of_target:()=>false,
 },
});
{
 const f=setup();
 f.officer.powerMinister=true;
 f.yin.powerMinister=true;
 for(const [actor,recipient,expected] of [
  [f.author,f.officer,true],[f.officer,f.yin,false],[f.yin,f.officer,false],
 ]){
  assert.equal(plotMenu.check(one(plot,'is_shown').children,actor,{actor,recipient}),expected);
  assert.equal(plotMenu.check(one(plot,'is_available').children,actor),expected);
  assert.equal(plotMenu.check(one(plotScheme,'allow').children,actor),expected);
 }
 f.king.capital_county.duchy.holder=f.author;
 assert(!plotMenu.check(one(plotScheme,'allow').children,f.author),'a new appointment prevents starting the plot');
 assert(plotMenu.check(one(plotScheme,'valid').children,f.author,{owner:f.author,target:f.officer}),'a running plot keeps its original validity');
 const foreign=setup({han:false});
 foreign.officer.powerMinister=true;
 assert(!plotMenu.check(one(plot,'is_shown').children,foreign.author,{actor:foreign.author,recipient:foreign.officer}));
 assert(!plotMenu.check(one(plotScheme,'allow').children,foreign.author),'the new office check does not extend the plot beyond Han');
}
const valid=f=>r.check(triggers.WJ_ci_ready.children,f.s.actor,f.s);
const run=(name,f)=>r.run(name,f.s.actor,f.s);
// Native boundary assumption from _character_interactions.info: the engine
// applies cooldown_against_recipient to the sending actor/recipient pair.
// It is not re-checked inside the on_accept effect of the already-sent case.
const engineCooldowns=new WeakMap();
function nativeCanSend(interaction,f){
 const until=engineCooldowns.get(f.s.actor)?.get(interaction.key)?.get(f.s.recipient)||0;
 // The base game's send check runs is_shown again, even for an open window.
 return f.s.current_date>=until
  &&r.check(one(interaction,'is_shown').children,f.s.actor,f.s)
  &&r.check(one(interaction,'can_send').children,f.s.actor,f.s);
}
function nativeSend(interaction,f){
 assert(nativeCanSend(interaction,f),'native send must reject a cooling pair');
 r.execute(one(interaction,'on_send').children,f.s.actor,f.s);
 const cooldown=interaction.children.find(x=>x.key==='cooldown_against_recipient');
 if(cooldown){
  if(!engineCooldowns.has(f.s.actor))engineCooldowns.set(f.s.actor,new Map());
  const byActor=engineCooldowns.get(f.s.actor);if(!byActor.has(interaction.key))byActor.set(interaction.key,new Map());
  byActor.get(interaction.key).set(f.s.recipient,f.s.current_date+365*r.number(one(cooldown,'years'),f.s.actor,f.s));
 }
 r.execute(one(interaction,'on_accept').children,f.s.actor,f.s);
}

function acceptance(f){
 let n=0;
 for(const x of one(request,'ai_accept').children){
  if(x.key==='base')n+=r.number(x,f.s.recipient,f.s);
  else if(x.key==='modifier'){
   if(r.check(x.children.filter(y=>!['add','desc'].includes(y.key)),f.s.recipient,f.s))n+=r.number(one(x,'add'),f.s.recipient,f.s);
  }else if(x.key==='opinion_modifier'){
   const who=field(x,'who',f.s.recipient,f.s),target=field(x,'opinion_target',f.s.recipient,f.s);
   n+=(who.opinions.get(target)||0)*field(x,'multiplier',f.s.recipient,f.s);
  }else assert.fail(x.key);
 }return n;
}
// Rebalance the approved 80-point case to 115 via base +20 and medium -30 -> -15.
let f=setup();Object.assign(f.s,{wj_ci_gold:true,wj_ci_prestige:true});
assert(valid(f));assert.equal(acceptance(f),115);
assert.equal(r.resolve('WJ_ci_officer_influence',f.author,f.s),165);
assert.equal(r.resolve('WJ_ci_officer_prestige',f.author,f.s),330);
r.execute(one(request,'on_send').children,f.author,f.s);assert.equal(f.author.gold,1000,'on_send never pays');
assert.equal(f.s.wj_ci_subject,f.target);assert.equal(f.s.wj_ci_officer,f.officer);
r.execute(one(request,'on_accept').children,f.author,f.s);
assert.deepEqual([f.author.gold,f.author.prestige,f.officer.gold,f.officer.prestige,f.officer.influence],[850,850,1150,820,835]);
assert(f.king.records.some(o=>o.modifier==='WJ_ty_charge_4'&&o.target===f.target&&o.until===13650));
assert.deepEqual(f.target.traits,['WJ_ty_infamy_4']);assert.deepEqual(f.target.crimeExpiry,[13651]);
assert.equal(f.target.vars.wj_ty_charge_4,10000);assert.equal(f.s.wj_ci_applied,1);
assert.deepEqual(f.target.memories,[{type:'wj_life_impeached',vars:{wj_life_crime:'flag:WJ_ty_crime_4'}}]);
assert(f.author.notices.some(x=>x.title==='WJ_ci_succeeded_4_title'));
run('WJ_ci_accept',f);assert.equal(f.author.gold,850,'duplicate reply cannot pay twice');
for(const amount of [0,1]){
 f=setup();f.officer.prestige=f.officer.influence=amount;assert(valid(f));
 run('WJ_ci_capture',f);run('WJ_ci_accept',f);
 assert.deepEqual([f.officer.influence,f.officer.prestige],[amount-165,amount-330]);
}
for(const resource of ['influence','prestige']){
 f=setup();run('WJ_ci_capture',f);f.officer[resource]=-1;assert(!valid(f));
 run('WJ_ci_accept',f);assert.equal(f.officer[resource],-1);assert(!f.s.wj_ci_applied);
 f=setup({mode:'direct'});f.officer[resource]=1;assert(!valid(f));
}
// Refusal and stale replies do not settle selected gifts or official costs.
for(const stale of ['refused','funds','officer','court','court-title','duplicate']){
 f=setup();f.s.wj_ci_gold=true;run('WJ_ci_capture',f);
 if(stale==='refused')r.execute(one(request,'on_decline').children,f.author,f.s);
 else{
  if(stale==='funds')f.author.gold=0;
  if(stale==='officer')f.king.capital_county.kingdom.holder=f.yin;
  if(stale==='court')f.author.top_liege=f.author;
  if(stale==='court-title')f.king.primary_title={};
  if(stale==='duplicate')f.target.vars.wj_ty_charge_4=10000;
  run('WJ_ci_accept',f);
 }
 assert.equal(f.officer.influence,1000,stale);assert.equal(f.officer.gold,1000,stale);
}
// All five payments combine without native force-accept hook semantics.
f=setup();for(const k of ['gold','prestige','influence','offer_hook','use_hook'])f.s['wj_ci_'+k]=true;
assert(!valid(f));f.author.hooks.set(f.officer,'usable');assert(valid(f));
assert.equal(acceptance(f),285);run('WJ_ci_capture',f);run('WJ_ci_accept',f);
assert.equal(f.author.influence,850);assert.equal(f.author.hooks.get(f.officer),'used');assert.equal(f.officer.hooks.get(f.author),'usable');
assert.equal(f.officer.prestige,820);assert.equal(f.officer.influence,985,'selected influence is transferred before official expenditure');
assert(!request.children.filter(x=>x.key==='send_option').some(x=>one(x,'flag').value==='hook'));
// Direct attempt uses the same factors and spends official costs even on failure.
for(const [roll,works] of [[0,true],[99,false]]){
 f=setup({mode:'direct'});assert(valid(f));f.s.roll=roll;run('WJ_ci_capture',f);run('WJ_ci_direct_accept',f);
 assert.deepEqual([f.officer.gold,f.officer.influence,f.officer.prestige],[1000,835,670]);
 assert.equal(f.s.wj_ci_applied===1,works);
}
assert.equal(one(direct,'auto_accept').value,'yes');
// Adult officials; noble-family children intentionally remain eligible.
f=setup();f.target.is_adult=false;assert(!valid(f));f.target.office=false;f.target.noble=true;assert(valid(f));
f.target.top_liege=f.target;assert(!valid(f));
// Missing/captive censor does not silently redirect past an existing officer.
f=setup();f.officer.is_imprisoned=true;assert(!valid(f));
f=setup();delete f.king.capital_county.kingdom.holder;f.s.recipient=f.yin;assert(!valid(f));
delete f.king.capital_county.duchy.holder;f.s.recipient=f.king;assert(!valid(f));
f=setup();f.king.capital_county.duchy.holder=f.officer;assert.equal(r.resolve('WJ_ci_identity',f.author,f.s),50,'dual holder gets identity once');
// Native redirect retains three distinct scopes and selects current live holder.
f=setup();f.s.recipient=f.target;delete f.s.secondary_recipient;r.execute(one(request,'redirect').children,f.author,f.s);
assert.equal(f.s.secondary_recipient,f.target);assert.equal(f.s.recipient,f.officer);
// Every existing crime is reachable; independent courts never write Han records.
for(const [grade,count,start] of [['light',3,1],['medium',2,4],['heavy',4,6]])for(let draw=0;draw<count;draw++){
 f=setup({han:false,grade});f.s.draw=draw;run('WJ_ci_capture',f);assert.equal(f.s.wj_ci_crime,start+draw);run('WJ_ci_accept',f);assert.equal(f.s.wj_gs_offence,'flag:WJ_ty_crime_'+(start+draw));
 assert.deepEqual(f.target.traits,[]);
 assert.equal(f.target.vars['wj_ci_charge_'+(start+draw)],10000);assert(!Object.keys(f.target.vars).some(k=>k.startsWith('wj_ty_charge')));
 assert(f.king.records.some(o=>o.modifier==='WJ_ty_charge_'+(start+draw)&&o.until===(grade==='heavy'?null:13650)));
}
// Remaining term, consumed reasons, and realm changes at ruler succession.
f=setup({han:false});run('WJ_ci_capture',f);run('WJ_ci_accept',f);
const old=f.king,next={...f.yin,records:[],top_liege:f.yin};next.top_liege=next;next.primary_title=f.title;
f.target.top_liege=next;f.s.wj_ci_new_ruler=next;f.s.previous_holder=old;f.s.current_date+=365;
r.run('WJ_ci_rebind_charge',next,f.s,{CRIME:4});assert.equal(next.records.find(x=>x.modifier==='WJ_ty_charge_4').until,13650);
next.records=[];old.records=old.records.filter(x=>x.modifier!=='WJ_ty_charge_4');r.run('WJ_ci_rebind_charge',next,f.s,{CRIME:4});assert.equal(next.records.length,0);
// Requests retain their actor-wide timer. Direct action uses the native pair
// cooldown: another target or another officer remains available immediately.
f=setup();run('WJ_ci_capture',f);assert(f.author.vars.wj_ci_request_used);assert(!f.officer.vars.wj_ci_direct_used);assert(!f.officer.vars.wj_ci_request_used);
const other=setup().author;other.top_liege=f.king;
const s2={...f.s,actor:other};delete s2.wj_ci_sent;assert(r.check(triggers.WJ_ci_no_cooldown.children,other,s2),'a second requester remains eligible');
const freshRequest={...f.s};delete freshRequest.wj_ci_sent;
assert(!r.check(triggers.WJ_ci_no_cooldown.children,f.author,freshRequest),'same requester is on cooldown');
freshRequest.secondary_recipient=f.yin;assert(!r.check(triggers.WJ_ci_no_cooldown.children,f.author,freshRequest),'changing target does not reset requester use');
const directContext=(actor,recipient,date=10001)=>({actor,recipient,current_date:date,wj_ci_light:true,wj_ci_medium:false,wj_ci_heavy:false});
const directCase={...f,s:directContext(f.officer,f.target)};
assert(nativeCanSend(direct,directCase),'receiving a request does not consume official direct use');
nativeSend(direct,directCase);assert(!f.officer.vars.wj_ci_direct_used);assert(!f.officer.vars.wj_ci_request_used);
assert.equal(directCase.s.wj_ci_applied,1,'starting the native pair timer does not invalidate its own immediate resolution');
assert(r.check(one(direct,'can_send').children,f.officer,directContext(f.officer,f.target)),'a fresh case otherwise meets script conditions; only native pair cooldown blocks it');
assert(!nativeCanSend(direct,{...f,s:directContext(f.officer,f.target)}),'same officer/target is cooling');
assert(nativeCanSend(direct,{...f,s:directContext(f.officer,f.yin)}),'a different target remains available');
assert(nativeCanSend(direct,{...f,s:directContext(f.yin,f.target)}),'a different eligible officer has an independent target pair');
f.officer.vars.wj_ci_direct_used=1;
assert(nativeCanSend(direct,{...f,s:directContext(f.officer,f.yin)}),'retired whole-interaction marker cannot block other targets');
assert(!nativeCanSend(direct,{...f,s:directContext(f.officer,f.target,10365)}));
assert(nativeCanSend(direct,{...f,s:directContext(f.officer,f.target,10366)}),'the pair becomes available after one native year');
delete f.author.vars.wj_ci_request_used;freshRequest.current_date=10366;assert(r.check(triggers.WJ_ci_no_cooldown.children,f.author,freshRequest));
// Acquiring the Yin office blocks new requests and leaves an already-sent reply valid.
f=setup();
assert(nativeCanSend(request,f));
const openRequest={...f,s:{...f.s}};
r.execute(one(request,'on_send').children,f.author,f.s);
f.king.capital_county.duchy.holder=f.author;
delete f.author.vars.wj_ci_request_used; // Isolate the new office gate from the annual timer.
assert(!nativeCanSend(request,openRequest));
r.execute(one(request,'on_accept').children,f.author,f.s);
assert.equal(f.s.wj_ci_applied,1);
const yinDirect={...f,s:directContext(f.author,f.target,10000)};
assert(nativeCanSend(direct,yinDirect));nativeSend(direct,yinDirect);
assert.equal(yinDirect.s.wj_ci_applied,1);
// Old officer/target lists are retired and cannot block new requests.
f=setup();f.officer.lists.wj_ci_attempted=[{target:f.target,until:Infinity}];assert(valid(f));
// If both capital titles remain with the emperor, report the absent institution
// once and skip officer maturity/capacity checks on that placeholder recipient.
for(const minorEmperor of [false,true]){
 f=setup();f.king.capital_county.kingdom.holder=f.king;f.king.capital_county.duchy.holder=f.king;f.king.is_adult=!minorEmperor;
 f.s.recipient=f.target;delete f.s.secondary_recipient;r.execute(one(request,'redirect').children,f.author,f.s);
 assert.equal(f.s.recipient,f.king);assert.equal(f.s.secondary_recipient,f.target);
 f.s.failedConditions=[];assert(!r.check(triggers.WJ_ci_base_valid.children,f.author,f.s));assert.deepEqual(f.s.failedConditions,['WJ_ci_institution_missing']);
}
// A new petition cannot route to the Yin, while the Yin retains direct enforcement.
f=setup();f.king.capital_county.kingdom.holder=f.king;f.s.recipient=f.target;delete f.s.secondary_recipient;r.execute(one(request,'redirect').children,f.author,f.s);
assert.equal(f.s.recipient,f.king);assert(!valid(f));
assert(r.check(one(direct,'is_shown').children,f.yin,directContext(f.yin,f.target)));
assert(nativeCanSend(direct,{...f,s:directContext(f.yin,f.target)}));
f.s.recipient=f.yin;f.s.wj_ci_sent=1;assert(valid(f),'an already sent legacy petition to the Yin remains valid');
// A request involving the censor on either side remains unavailable and is hidden.
f=setup();
const requestShown=one(request,'is_shown').children;
assert(r.check(requestShown,f.author,f.s));
for(const [tier,independent,celestial,expected] of [
 ['tier_kingdom',true,true,false], ['tier_empire',true,true,true], ['tier_hegemony',true,true,true],
 ['tier_empire',false,true,false], ['tier_empire',true,false,false],
]){
 const court=setup({han:false});
 court.king.highest_held_title_tier=r.resolve(tier,court.king,court.s);
 court.king.is_independent_ruler=independent;
 if(!celestial)court.king.governmentFlags=[];
 assert.equal(r.check(requestShown,court.author,court.s),expected,tier);
 assert.equal(r.check(one(request,'is_available').children,court.author,court.s),expected,tier);
 assert.equal(r.check(one(request,'can_send').children,court.author,court.s),expected,tier);
}
for(const scopes of [{...f.s,actor:f.officer},{...f.s,actor:f.yin},{...f.s,secondary_recipient:f.officer}]){
 assert(!r.check(requestShown,scopes.actor,scopes));
 assert(!nativeCanSend(request,{...f,s:scopes}));
}
assert(nativeCanSend(request,{...f,s:{...f.s,secondary_recipient:f.yin}}),'an ordinary character can petition against the Yin');
const openDirect={...f,s:directContext(f.yin,f.target)};
assert(nativeCanSend(direct,openDirect));
const protectedDirect={...f,s:directContext(f.yin,f.officer)};
assert(!r.check(one(direct,'is_shown').children,f.yin,protectedDirect.s));
assert(!nativeCanSend(direct,protectedDirect));
f.king.capital_county.kingdom.holder=f.target;
assert(!nativeCanSend(direct,openDirect),'a target who acquired the capital kingdom is protected at submission');
assert(!JSON.stringify(triggers.WJ_ci_officer_able).includes('is_adult'),'official appointment supplies maturity; no redundant age condition');
f=setup();f.s.wj_ci_light=true;assert(!valid(f));f.s.wj_ci_medium=false;assert(valid(f));
// Native UI reuse: only the existing option grid switches from 3+3 to 4+4.
const flags=request.children.filter(x=>x.key==='send_option').map(x=>one(x,'flag').value);
assert.deepEqual(flags,['wj_ci_light','wj_ci_medium','wj_ci_heavy','wj_ci_gold','wj_ci_prestige','wj_ci_influence','wj_ci_offer_hook','wj_ci_use_hook']);
const gui=read('gui/interaction_confirmation.gui'),grid=read('gui/WJ_mufu_recruit_ui.gui');
const normalize=s=>s.replace(/\btypes\s+\w+\s*\{/g,'types = {').replace(/\btype\s+(\w+)\s*=\s*\w+\s*\{/g,'$1 = {').replace(/\btemplate\s+(\w+)\s*\{/g,'template_$1 = {').replace(/\b(blockoverride|block)\s+"([^"]+)"\s*\{/g,'$1_$2 = {');
parse(normalize(gui));parse(normalize(grid));
assert(gui.includes('vbox_character_interaction_three_characters'));assert(gui.includes('vbox_interaction_options'));
const splitRules=[...grid.matchAll(/Select_int32\(([^\r\n]+), '\(int32\)4', '\(int32\)3'\)/g)];
assert.equal(splitRules.length,2);
const ciHeading="EqualTo_string(CharacterInteractionConfirmationWindow.GetOptionsHeading, Localize('WJ_ci_request_options'))";
// Other approved routes may have their own outer split; assert the actual CI
// branch rather than assuming it is the outermost Select_int32.
const ciSplit="Select_int32("+ciHeading+", '(int32)4', '(int32)3')";
assert.equal(grid.split(ciSplit).length-1,2,'both native columns retain the exact CI four-row branch');
assert(grid.includes('[OptionItem.OnClick]'));assert(grid.includes("GetOptionItemByFlag('wj_ci_light').HasOption"));
const loc=read('localization/simp_chinese/mechanisms/WJ_military_and_districts_l_simp_chinese.yml');
assert(!loc.includes('@ gold_icon!'));
assert(!/\$WJ_CI_/.test(loc),'nested tooltips cannot depend on unavailable interaction metadata');
for(const k of ['WJ_ci_execute_chance','WJ_ci_officer_influence','WJ_ci_officer_prestige'])assert(loc.includes("SCOPE.ScriptValue('"+k+"')"));
assert(loc.includes(' recipient_secondary_WJ_capital_impeach_request_interaction:0 "被弹劾者"'));
assert(!/京畿宪司|首都尹/.test(loc.slice(loc.indexOf(' WJ_capital_impeach_request_interaction:'),loc.indexOf(' WJ_sili_capital_kingdom_required_tt:'))));
assert(read('localization/simp_chinese/hd_baiguan_l_simp_chinese.yml').includes('hd_dragon_capital_short: "[CouncilWindow.GetCharacter.Custom(\'WJ_CapitalKingdomOfficeLabel\')]"'));
const capitalLabel=defs('common/customizable_localization/WJ_name_offices.txt').WJ_CapitalKingdomOfficeLabel;
const capitalLabelKey=f=>one(capitalLabel.children.find(x=>x.key==='text'&&r.check(x.children.find(y=>y.key==='trigger')?.children||[],f.king,{...f.s,root:f.king})),'localization_key').value;
f=setup();assert.equal(capitalLabelKey(f),'WJ_capital_kingdom_label_held');
f.king.capital_county.kingdom.holder=f.king;assert.equal(capitalLabelKey(f),'WJ_capital_kingdom_label_cishi');
f.king['title:k_uuii_sili']=f.king.capital_county.kingdom;assert.equal(capitalLabelKey(f),'WJ_name_sizhou_office');
delete f.king.capital_county.kingdom.holder;assert.equal(capitalLabelKey(f),'WJ_name_sili_office','vacant capital office keeps its title-based label');
f.king.capital_county.kingdom={};assert.equal(capitalLabelKey(f),'WJ_capital_kingdom_label_cishi','capital relocation is read dynamically');
const office=defs('common/customizable_localization/WJ_name_offices.txt').WJ_CapitalEnforcementOffice;
const officeKey=c=>one(office.children.find(x=>x.key==='text'&&r.check(x.children.find(y=>y.key==='trigger')?.children||[],c,{})),'localization_key').value;
f=setup();f.officer.primary_title={};assert.equal(officeKey(f.officer),'WJ_ci_office_cishi','capital office cannot borrow an unrelated primary title');
f.officer.zhoumu=true;assert.equal(officeKey(f.officer),'WJ_ci_office_zhoumu');f.officer.zhoumu=false;
f.officer.contracts=['celestial_province_protectorate'];assert.equal(officeKey(f.officer),'WJ_ci_office_duhu');
f.officer['title:k_uuii_sili']=f.king.capital_county.kingdom;assert.equal(officeKey(f.officer),'WJ_name_sizhou_office');
f.officer.contracts=['WJ_celestial_province_sili'];assert.equal(officeKey(f.officer),'WJ_name_sili_office');
assert.equal(officeKey(f.yin),'WJ_ci_office_yin');
const gradeHelp=one(request.children.find(n=>n.key==='send_option'),'current_description');
assert(gradeHelp.children.some(n=>n.key==='triggered_desc'&&one(n,'desc').value==='WJ_ci_detail_diplomacy_request'),'hide zero score contributions using native descriptions');
for(const n of request.children.filter(x=>x.key==='send_option'))assert(loc.includes(' '+one(n,'localization').value+':0'));
for(let i=1;i<=9;i++)assert(loc.includes(' WJ_ci_succeeded_'+i+'_desc:0'));
for(const x of one(request,'ai_accept').children.filter(x=>['modifier','opinion_modifier'].includes(x.key))){
 const key=one(x,'desc').value;
 assert(loc.split(/\r?\n/).find(line=>line.trimStart().startsWith(key+':')).includes('$VALUE|=+0$'),key+' must print the native signed contribution');
}
// Direct bar reads the exact execution formula with a view-only grade scope.
// No interaction option flags are available in this GUI Scope adapter.
for(const [grade,id] of [['light',1],['medium',2],['heavy',3]]){
 f=setup({mode:'direct',grade});const runtime=r.resolve('WJ_ci_success_chance',f.officer,f.s),ui={...f.s,wj_ci_ui_grade:id};
 for(const key of ['light','medium','heavy'])delete ui['wj_ci_'+key];
 assert.equal(r.resolve('WJ_ci_success_chance',f.officer,ui),runtime);
 assert.equal(r.resolve('WJ_ci_bar_progress',f.officer,ui),runtime,'native progressbar_standard expects 0..100, not fractions');
 valueSources.length=0;r.resolve('WJ_ci_success_score',f.officer,ui);
 assert.equal(new Set(valueSources.map(x=>x.key)).size,valueSources.length);
 assert(valueSources.every(x=>x.value!==0),'native breakdown omits zero sources');
}
assert(!JSON.stringify(one(direct,'on_accept')).includes('WJ_ci_direct_probability'),'probability is not an effects paragraph');
const barDefinition=ast=>one({children:ast.children.filter(n=>n.key==='types').flatMap(n=>n.children)},'hbox_character_interaction_acceptance');
const nativeBar=barDefinition(parse(normalize(read('gui/interaction_templates.gui'))));
const {execFileSync}=require('node:child_process');
const oldBar=barDefinition(parse(normalize(execFileSync('git',['show','HEAD:gui/interaction_templates.gui'],{encoding:'utf8',cwd:require('node:path').resolve(__dirname,'..')}))));
const unwrap=n=>({key:n.key,op:n.op,value:n.value,...(n.children?{children:n.children.flatMap(c=>c.key.startsWith('block_')?c.children.map(unwrap):[unwrap(c)])}:{})});
assert.deepEqual(unwrap(nativeBar),unwrap(oldBar),'all other interactions retain the original native component defaults');
const walk=n=>[n,...(n.children||[]).flatMap(walk)];
const standardProgress=walk(parse(normalize(read('E:/SteamLibrary/steamapps/common/Crusader Kings III/game/gui/shared/progressbars.gui')))).find(n=>n.key==='progressbar_standard');
assert.equal(one(standardProgress,'max').value,'100','verify actual installed native control units');
const directBar=walk(parse(normalize(gui))).find(n=>n.key==='hbox_character_interaction_acceptance'&&n.children.some(x=>x.key==='name'&&x.value==='"WJ_ci_direct_probability_bar"'));
assert(directBar);assert(!JSON.stringify(directBar).includes('TopScope'),'a standalone confirmation tooltip has no TopScope data-system function');
assert(!directBar.children.some(x=>x.key==='datacontext'),'do not rely on an implicit parent scope binding');
const directHover=one(directBar,'blockoverride_acceptance_tooltip');
assert(one(directHover,'datacontext').value.includes("AddScope('wj_ci_ui_grade', MakeScopeValue("));
assert(one(directHover,'datacontext').value.startsWith('"[GuiScope.SetRoot('),'bind the actual breakdown on the native hover widget');
assert(!walk(one(directHover,'tooltipwidget')).some(n=>n.key==='datacontext'),'native tooltip child inherits ValueBreakdown instead of rebuilding a missing scope');
assert.equal(one(one(directBar,'blockoverride_forced_answer_visible'),'visible').value,'no');
assert(one(one(directBar,'blockoverride_answer_progress_value'),'value').value.includes("WJ_ci_bar_progress"));
assert(JSON.stringify(one(directBar,'blockoverride_acceptance_tooltip')).includes('GetScriptValueBreakdown'));
assert(loc.split(/\r?\n/).find(x=>x.startsWith(' WJ_ci_bar_percent:')).includes(".ScriptValue('WJ_ci_bar_progress')|+0%/]"),'use the exact native percentage/color formatter');
assert(loc.split(/\r?\n/).find(x=>x.startsWith(' WJ_ci_bar_details:')).includes(".ScriptValue('WJ_ci_bar_progress')|0/%]"),'tooltip header uses percent points with the native /% format');
const answerLoc=read('localization/simp_chinese/replace/zz_WJ_mufu_acceptance_l_simp_chinese.yml');
assert(answerLoc.includes(' ANSWER_SUM_MAYBE:0 "#T 接受概率：$VALUE|0/%$#!"'),'VALUE must remain directly on the native key');
assert(!answerLoc.includes('SelectLocalization'),'selected localization aliases do not inherit native VALUE parameters');
assert(gui.includes("'WJ_mufu_attitude_heading', 'WJ_name_empty'), CharacterInteractionConfirmationWindow.GetAnswerReason)"),'retain the Mufu-only heading locally without replacing the native probability title');
for(const mode of ['request','direct']){f=setup({mode});run(mode==='direct'?'WJ_ci_direct_accept':'WJ_ci_accept',f);assert(f.s.players.every(p=>p.notices.length===0),'hover before capture must not emit or inspect a case result');}
// Previous screenshot summed to 23 request-light / -40 direct-heavy. The current
// +20 base and 0/-15/-35 grade schedule make the request 53. Direct excludes the target-opinion -3, so is now 8.
for(const mode of ['request','direct']){
 f=setup({mode,grade:mode==='request'?'light':'heavy'});f.king.records=[];f.officer.diplomacy=14;f.officer.intrigue=6;f.target.prestige_level=1;f.officer.opinions.set(f.target,12);f.officer.opinions.set(f.author,26);
 if(mode==='request')assert.equal(acceptance(f),53);
 else{valueSources.length=0;assert.equal(r.resolve('WJ_ci_success_score',f.officer,f.s),8);assert.equal(valueSources.length,7);assert.equal(r.resolve('WJ_ci_success_chance',f.officer,f.s),8);}
}
// Own-vassal bonus follows the initiator, counts indirect vassals, and is never
// granted just because the parties share an emperor or the officer has a vassal.
for(const mode of ['request','direct'])for(const indirect of [false,true]){
 f=setup({mode});const before=r.resolve('WJ_ci_success_score',f.s.actor,f.s);
 const middle={liege:f.s.actor};f.target.liege=indirect?middle:f.s.actor;
 valueSources.length=0;assert.equal(r.resolve('WJ_ci_success_score',f.s.actor,f.s),before+50);
 assert.equal(valueSources.filter(x=>/^WJ_ci_bd_vassal(?:_request)?$/.test(x.key)).length,1);
 if(mode==='request')assert.equal(acceptance(f),r.resolve('WJ_ci_request_score',f.author,f.s));
}
f=setup();f.target.liege=f.officer;assert.equal(r.resolve('WJ_ci_own_vassal_bonus',f.author,f.s),0,'requester must own the vassal');
f=setup();f.target.liege=f.author;f.target.office=false;f.target.noble=true;f.target.is_ruler=false;assert.equal(r.resolve('WJ_ci_own_vassal_bonus',f.author,f.s),0,'mere household membership is not vassalage');
// The three grade difficulties preserve ordering and affect native request and
// direct execution equally. Menu light preview has no gift or undefined option reads.
for(const mode of ['request','direct']){
 const scores=[];
 for(const [grade,id,penalty] of [['light',1,0],['medium',2,-15],['heavy',3,-35]]){
  f=setup({mode,grade});assert.equal(r.resolve('WJ_ci_grade_penalty',f.s.actor,f.s),penalty);
  scores.push(r.resolve('WJ_ci_success_score',f.s.actor,f.s));
  if(mode==='request')assert.equal(acceptance(f),r.resolve('WJ_ci_request_score',f.author,f.s));
  const menu={actor:f.s.actor,recipient:f.s.recipient,wj_ci_ui_grade:1};if(mode==='request')menu.secondary_recipient=f.target;
  assert(Number.isFinite(r.resolve(mode==='request'?'WJ_ci_unpriced_request_score':'WJ_ci_success_score',f.s.actor,menu)));
 }
 assert.equal(scores[0]-scores[1],15);assert.equal(scores[1]-scores[2],20);
}
// Annual native target consideration; an actor-wide annual attempt blocks fresh
// AI scoring without invalidating the already-sent request or player operations.
function willDo(interaction,f){
 let sum=0;
 for(const n of one(interaction,'ai_will_do').children){
  if(n.key==='base')sum=r.number(n,f.s.actor,f.s);
  else if(r.check(n.children.filter(x=>!['add','factor','desc'].includes(x.key)),f.s.actor,f.s)){
   if(n.children.some(x=>x.key==='add'))sum+=r.number(one(n,'add'),f.s.actor,f.s);
   if(n.children.some(x=>x.key==='factor'))sum*=r.number(one(n,'factor'),f.s.actor,f.s);
  }
 }return Math.max(0,Math.min(100,sum));
}
for(const interaction of [request,direct]){assert.equal(one(interaction,'ai_frequency').value,'12');assert(!interaction.children.some(x=>x.key==='ai_potential'));}
f=setup();f.s.wj_ci_gold=true;f.s.wj_ci_prestige=true;assert.equal(r.resolve('WJ_ci_request_score',f.author,f.s),acceptance(f));
f.author.is_ai=true;assert(willDo(request,f)>0);run('WJ_ci_capture',f);
assert(f.author.vars.wj_ci_request_used);assert.equal(willDo(request,f),0);assert(r.check(one(request,'is_available').children,f.author,f.s),'queued case stays available');
const requestInterval=walk(effects.WJ_ci_capture).find(n=>n.key==='set_variable'&&one(n,'name').value==='wj_ci_request_used');
assert(requestInterval);assert.equal(one(requestInterval,'days').value,'365');
assert(!JSON.stringify(effects.WJ_ci_capture).includes('wj_ci_direct_used'));
assert(!JSON.stringify(triggers.WJ_ci_no_cooldown).includes('wj_ci_direct_used'));
assert(!JSON.stringify(direct).includes('wj_ci_direct_used'));
assert.equal(one(one(direct,'cooldown_against_recipient'),'years').value,'1');
assert(!direct.children.some(n=>['cooldown','recipient_recieve_cooldown','category_cooldown'].includes(n.key)),'no whole-action or global-target cooldown');
assert(!JSON.stringify(effects.WJ_ci_capture).includes('wj_ci_attempted'));assert(!JSON.stringify(effects.WJ_ci_capture).includes('wj_ci_ai_used'));
run('WJ_ci_accept',f);assert.equal(f.s.wj_ci_applied,1);
f.author.is_ai=false;assert(r.check(one(request,'is_available').children,f.author,f.s),'already-sent request remains available after yearly timer starts');
f=setup({mode:'direct',grade:'light'});f.officer.is_ai=true;assert(willDo(direct,f)>0);nativeSend(direct,f);assert(!nativeCanSend(direct,{...f,s:directContext(f.officer,f.target,10000)}));assert(willDo(direct,f)>0,'AI willingness is not an actor-wide cooldown');assert.equal(f.s.wj_ci_applied,1);
{
 const marked=setup({mode:'direct',grade:'light'});
 marked.king.records=[];
 marked.target.office=false;
 marked.officer.is_ai=true;
 assert(!r.check(triggers.WJ_ci_target_in_court.children,marked.target,marked.s));
 assert.equal(willDo(direct,marked),0);
 marked.target.flags=['wj_rf_forfeited'];
 assert(r.check(triggers.WJ_ci_target_in_court.children,marked.target,marked.s));
 assert.equal(willDo(direct,marked),100);
 marked.officer.is_ai=false;
 assert(!r.check(triggers.WJ_ci_target_in_court.children,marked.target,marked.s),'the forfeiture exception is for AI');
}
// Private handling receipts and the subject's event replace the public feed.
for(const [roll,title] of [[0,'WJ_gs_charge_title'],[99,'WJ_gs_charge_failed_title']]){
 f=setup({mode:'direct'});f.s.roll=roll;run('WJ_ci_capture',f);run('WJ_ci_direct_accept',f);
 assert.deepEqual(f.target.events,['WJ_guoshi.0004']);assert.deepEqual(f.target.notices.map(x=>x.title),[title]);
 assert.equal(f.officer.notices.length,1);assert.equal(f.king.notices.length,0);
}
f=setup();run('WJ_ci_capture',f);run('WJ_ci_accept',f);
assert.deepEqual(f.target.events,['WJ_guoshi.0004']);assert.equal(f.target.notices.length,1);
assert.equal(f.author.notices.length,1);assert.equal(f.officer.notices.length,1);
f=setup({mode:'direct',grade:'light'});for(const c of [f.author,f.officer,f.target,f.yin])c.is_ai=true;
const outsider=setup({han:false}).king;f.s.players.push(outsider);run('WJ_ci_capture',f);run('WJ_ci_direct_accept',f);
assert.equal(f.king.notices.length,0);assert.equal(f.target.events,undefined);assert.equal(outsider.notices.length,0);
f=setup();run('WJ_ci_capture',f);r.execute(one(request,'on_decline').children,f.author,f.s);
assert.equal(f.king.notices.length,0,'refused private request is not announced to the court');assert.equal(f.target.notices.length,0);assert.equal(f.target.events,undefined);
// Public icon requires existing markers AND live native reasons; it is independent
// of the viewer's punishment rights and cannot grant or consume any right.
const publicGui=defs('common/scripted_guis/WJ_sili_guis.txt').WJ_ci_public_crimes;
const shown=f=>r.check(one(publicGui,'is_shown').children,f.target,f.s);
f=setup();assert(!shown(f),'no marker, no public accusation');run('WJ_ci_capture',f);run('WJ_ci_accept',f);assert(shown(f));
f.s.tooltips=[];r.execute(one(publicGui,'effect').children,f.target,f.s);assert(f.s.tooltips.includes('WJ_ci_public_charge_4'));assert(!f.s.tooltips.includes('WJ_ci_public_charge_6'));assert(f.s.tooltips.includes('WJ_ci_public_ruler'));
for(const record of f.king.records)record.consumed=true;assert(!shown(f),'consumed native reasons cannot be recreated by the display');
f=setup();run('WJ_ci_capture',f);run('WJ_ci_accept',f);f.s.current_date+=3651;assert(!shown(f),'expired opinion does not survive through a stale marker');
f=setup();run('WJ_ci_capture',f);run('WJ_ci_accept',f);f.king.records=[];assert(!shown(f),'orphan marker alone is invisible');
f.yin.records.push({target:f.target,modifier:'WJ_ty_charge_4'});f.target['title:e_minister_of_justice'].holder=f.yin;assert(shown(f),'justice-only live reason remains public');
f.s.tooltips=[];r.execute(one(publicGui,'effect').children,f.target,f.s);assert(f.s.tooltips.includes('WJ_ci_public_justice'));assert(!f.s.tooltips.includes('WJ_ci_public_ruler'));
f.yin.top_liege=f.yin;assert(!shown(f),'foreign justice cannot act for this court');
f=setup({han:false});run('WJ_ci_capture',f);run('WJ_ci_accept',f);assert(shown(f));delete f.target.vars.wj_ci_charge_4;assert(!shown(f),'pardoned directory entry disappears');
f=setup();run('WJ_ci_capture',f);run('WJ_ci_accept',f);f.target['title:e_minister_of_justice'].holder=f.king;f.s.tooltips=[];r.execute(one(publicGui,'effect').children,f.target,f.s);assert(f.s.tooltips.includes('WJ_ci_public_ruler'));assert(!f.s.tooltips.includes('WJ_ci_public_justice'),'one person holding both offices is listed once');
assert(!walk(publicGui).some(x=>/^(add_|set_variable|remove_|consume_)/.test(x.key)),'public tooltip has no persistent effects');
const charUi=read('gui/window_character.gui');parse(normalize(charUi).replace(/\btemplate\s+(\w+)\s*\{/g,'template_$1 = {'));assert(charUi.includes('name = "WJ_ci_public_crime"'));assert(!charUi.includes('onclick = "[GetScriptedGui(\'WJ_ci_public_crimes\')'));
console.log('PASS native direct probability bar/default preservation, UI/runtime grade parity, annual AI scoring, queued-case preservation, court result feed, and read-only public crime icon (consumption/expiry/orphans/justice/independent courts). Native GUI rendering and AI cadence require game verification.');
console.log('PASS capital impeachment: native 3-party UI, 8 options/4+4, rebalanced 115-point example, grades, minor nobles, live officers/fallback, payments/hooks, stale/refusal, nine crimes, independent-court isolation, remaining expiry/consumption and request-actor and direct-pair cooldowns. Engine rendering/reply RNG NOT_RUN.');

// Explain only the relevant keywords; plain names and connective text remain
// outside concept links. Native parameter VALUE stays on each original reason.
const concepts=defs('common/game_concepts/WJ_tingyi_concepts.txt');
const locLine=key=>loc.split(/\r?\n/).find(x=>x.startsWith(' '+key+':0'));
assert.equal(locLine('WJ_ci_bd_base'),' WJ_ci_bd_base:0 "查核基础"');
for(const key of ['identity','grade','vassal','real','rank','fame']){
 const line=locLine('WJ_ci_bd_'+key);const match=/Concept\('([^']+)'/.exec(line);assert(match&&concepts[match[1]]);
 assert(locLine('game_concept_'+match[1]+'_desc'));
 assert(!/^ WJ_ci_bd_\w+:0 "\[Concept/.test(line),'a whole descriptive row is not a concept link: '+key);
}
for(const mode of ['direct','request'])for(const key of ['diplomacy','intrigue']){
 const line=locLine('WJ_ci_bd_'+key+(mode==='request'?'_request':''));
 assert(line.includes(mode==='direct'?"sC('actor')":"sC('recipient')"));
 assert(line.includes(mode==='direct'?"sC('recipient')":"sC('secondary_recipient')"));
 assert(!/WJ_CI_(Officer|Subject)Name/.test(line),'never forward named event scopes through a nested Custom call');
}
assert(locLine('WJ_ci_bd_protect').includes("sC('secondary_recipient')"));
for(const key of ['protect','opinion']){
 const line=locLine('WJ_ci_reason_'+key);assert(line.includes("sC('recipient')"));assert(line.includes(key==='protect'?"sC('secondary_recipient')":"sC('actor')"));assert(line.includes('对'));assert(line.includes('[opinion|E]'));
}
for(const mode of ['request','direct']){
 const line=locLine('WJ_ci_'+mode+'_desc_preview');assert(line.includes('.GetScriptValueDesc('));
 assert(line.includes("AddScope('wj_ci_ui_grade', MakeScopeValue('(CFixedPoint)1'))"));
 assert(line.includes(mode==='request'?'按轻罪、未加请托条件估算':'按轻罪估算；最终概率'),'menu estimate declares only the options on its own path');
 const definition=mode==='request'?request:direct;
 assert(JSON.stringify(one(definition,'desc')).includes('WJ_ci_base_valid'),'invalid role or target uses native failure descriptions, not a misleading probability');
}
const publicIcon=walk(parse(normalize(charUi))).find(n=>n.key==='icon'&&n.children?.some(x=>x.key==='name'&&x.value==='"WJ_ci_public_crime"'));
assert.equal(one(publicIcon,'texture').value,'"gfx/interface/icons/portraits/punishment.dds"');
assert.equal(one(publicIcon,'color').children.map(x=>x.key).join(' '),'1.0 0.48 0.40 1.0');
assert.equal(one(publicIcon,'tooltip').value,'"WJ_ci_public_tooltip"');
assert(!locLine('WJ_ci_public_header').includes('wj_ci_public_subject'),'native root header already names the subject');
assert(!locLine('WJ_ci_public_header').includes('#T'),'one title, outside the effect list');
assert.equal(walk(publicGui).filter(x=>x.key==='custom_description_no_bullet').length,2,'section headings are not bullet items');
console.log('PASS own-vassal +50, grade rebalance, native menu source previews, linked rules and native-tinted public tooltip structure. Engine hover/colour remain pending.');

// Native public relations are evaluated between the officer and each party.
// Actual Mufu membership is the production five-slot validator; only patron
// eligibility and native relation primitives are fixture assumptions.
const relative=(officer,type,other)=>(officer[type]||=[]).push(other);
const relation=(officer,type,other)=>((officer.relations||={})[type]||=[]).push(other);
const attach=(member,owner)=>{owner.mufuEligible=true;member.vars.wj_mufu_owner=owner;member.vars.wj_mufu_slot=1;owner.vars.wj_mufu_slot_1=member;};
const samples=[
 ['family',30,(off,other)=>relative(off,'close_family',other)],
 ['family',15,(off,other)=>relative(off,'extended_family',other)],
 ['family',10,(off,other)=>{off.house=other.house={};}],
 ['family',30,(off,other)=>relative(off,'spouse',other)],
 ['disciple',20,(off,other)=>relation(off,'disciple',other)],
 ['disciple',20,(off,other)=>relation(off,'student',other)],
 ['teacher',30,(off,other)=>relation(off,'elder',other)],
 ['teacher',30,(off,other)=>relation(off,'mentor',other)],
 ['staff',20,(off,other)=>attach(other,off)],
 ['patron',30,(off,other)=>attach(off,other)],
 ['friend',20,(off,other)=>relation(off,'friend',other)],
 ['friend',30,(off,other)=>{relation(off,'friend',other);relation(off,'best_friend',other);}],
 ['enemy',-20,(off,other)=>(off.rivals||=[]).push(other)],
 ['enemy',-40,(off,other)=>{(off.rivals||=[]).push(other);relation(off,'nemesis',other);}],
];
for(const side of ['requester','target'])for(const [key,amount,apply] of samples){
 f=setup();const initial=acceptance(f),other=side==='requester'?f.author:f.target;apply(f.officer,other);
 const expected=side==='target'?-amount:amount;
 assert.equal(r.resolve('WJ_ci_'+side+'_'+key,f.author,f.s),expected,side+' '+key);
 assert.equal(acceptance(f),initial+expected,side+' native '+key);
 valueSources.length=0;assert.equal(r.resolve('WJ_ci_unpriced_request_score',f.author,f.s),acceptance(f));
 assert.equal(valueSources.filter(x=>x.key==='WJ_ci_bd_'+side+'_'+key).length,1,'one visible signed source');
 assert(locLine('WJ_ci_reason_'+side+'_'+key).includes('$VALUE|=+0$'));
}
// Same-family tiers, duplicated teacher systems and upgraded relationships do
// not double count a single category; requester and subject may offset each other.
f=setup();f.officer.house=f.author.house={};relative(f.officer,'close_family',f.author);relative(f.officer,'extended_family',f.author);assert.equal(r.resolve('WJ_ci_requester_family',f.author,f.s),30);
relation(f.officer,'disciple',f.author);relation(f.officer,'student',f.author);assert.equal(r.resolve('WJ_ci_requester_disciple',f.author,f.s),20);
f=setup();relative(f.officer,'close_family',f.author);relative(f.officer,'close_family',f.target);assert.equal(r.resolve('WJ_ci_unpriced_request_score',f.author,f.s),acceptance(setup()));
// A stale owner pointer, dead member, lost office slot or foreign staff does not count.
for(const stale of ['pointer','dead','foreign','patron']){
 f=setup();attach(f.author,f.officer);
 if(stale==='pointer')delete f.officer.vars.wj_mufu_slot_1;
 if(stale==='dead')f.author.is_alive=false;
 if(stale==='foreign')f.author.top_liege=f.author;
 if(stale==='patron')f.officer.mufuEligible=false;
 assert.equal(r.resolve('WJ_ci_requester_staff',f.author,f.s),0,stale);
}
// Direct-case outcomes and their description stay independent of all social ties.
f=setup({mode:'direct',grade:'heavy'});const chance=r.resolve('WJ_ci_success_chance',f.officer,f.s);
f.officer.opinions.set(f.target,100);relative(f.officer,'close_family',f.target);relation(f.officer,'disciple',f.target);attach(f.target,f.officer);
valueSources.length=0;assert.equal(r.resolve('WJ_ci_success_chance',f.officer,f.s),chance);
assert(!valueSources.some(x=>/protect|opinion|requester_|target_/.test(x.key)));
assert(r.resolve('WJ_ci_protect_target',f.officer,f.s)===0);
assert(!JSON.stringify(direct).includes('WJ_ci_detail_protect'));
assert(!locLine('WJ_ci_direct_desc_preview').includes('酬谢'),'direct case never describes a request offer');
assert.equal(walk(request).filter(x=>x.key==='desc'&&x.value==='WJ_ci_detail_opinion').length,3,'request grade details include the requester opinion source too');
for(const key of ['requester','target'])for(const [relationKey] of samples)assert(r.resolve('WJ_ci_'+key+'_'+relationKey,f.officer,f.s)===0);
const names=defs('common/customizable_localization/WJ_name_offices.txt');
assert(!names.WJ_CI_OfficerName&&!names.WJ_CI_SubjectName,'retire the failed cross-context name helpers');
// Resolve the actual generated source keys before on_send, when captured case
// scopes do not exist. Compact naming is an existing native-display boundary;
// this test requires the label to choose the correct actual character directly.
function sourceNames(key,scope){
 const line=locLine(key);assert(line,key);
 return [...line.matchAll(/SCOPE\.sC\('([^']+)'\)\.Custom\('([^']+)'\)/g)].map(([,who,custom])=>{
  assert.equal(custom,'WJ_GetCompactUIName',key+' contains another scope-forwarding helper');
  assert(scope[who],key+' missing '+who);return scope[who].test_name;
 });
}
for(const mode of ['direct','request']){
 f=setup({mode});f.author.test_name='请求人甲';f.officer.test_name='司隶乙';f.target.test_name='目标丙';
 assert(!f.s.wj_ci_officer&&!f.s.wj_ci_subject,'an unopened/unsent preview has no captured result scopes');
 valueSources.length=0;r.resolve(mode==='direct'?'WJ_ci_success_score':'WJ_ci_unpriced_request_score',f.s.actor,f.s);
 for(const [part,expected] of [['identity',['司隶乙']],['diplomacy',['司隶乙','目标丙']],['intrigue',['司隶乙','目标丙']],['rank',['目标丙']],['fame',['目标丙']]]){
  const key='WJ_ci_bd_'+part+(mode==='request'?'_request':'');
  assert(valueSources.some(x=>x.key===key),'actual production breakdown emits '+key);
  assert.deepEqual(sourceNames(key,f.s),expected,mode+' '+part);
 }
 const nativeOptions=(mode==='request'?request:direct).children.filter(x=>x.key==='send_option');
 for(const option of nativeOptions.slice(0,3)){
  const description=one(option,'current_description');
  for(const part of ['identity','real','diplomacy','intrigue','rank','fame','vassal']){
   const expected='WJ_ci_detail_'+part+(mode==='request'?'_request':'');
   assert(JSON.stringify(description).includes('"value":"'+expected+'"'),mode+' option uses matching name context '+part);
  }
 }
 // A different right-click target must immediately become the named subject,
 // without retaining the previous target or needing an on_send side effect.
 const old=f.target,newSubject={...old,test_name:'目标丁'};
 if(mode==='direct')f.s.recipient=newSubject;else f.s.secondary_recipient=newSubject;
 const key='WJ_ci_bd_rank'+(mode==='request'?'_request':'');
 assert.deepEqual(sourceNames(key,f.s),['目标丁']);assert.equal(old.test_name,'目标丙');
}
console.log('PASS before-send named source contexts: officer/subject/requester, both interaction routes, all grade descriptions and changed target. Compact-name engine rendering remains pending.');
console.log('PASS request-only relations (both parties/signs/tiers/live Mufu), named short-keyword source text, native AI/menu parity and social-free direct probability. Native layout/hover remains pending.');

assert(locLine('WJ_ci_institution_missing').includes('京师所在州部暂无主官'));
assert(!locLine('WJ_ci_officer_adult'));
assert(locLine('WJ_ci_request_cooldown').includes('你过去一年内尚未发起过弹劾请托'));
assert(locLine('WJ_ci_direct_cooldown').includes('同一执法者一年内只能对同一人亲自弹劾一次'));assert(locLine('WJ_ci_direct_desc').includes('其他人不受此限'));
assert(!locLine('WJ_ci_grade_footer').includes('同一承办者一年内只可对同一人'));
console.log('PASS emperor-held capital titles report institution absence only, no officer age gate, request actor timer/direct pair cooldown, queued replies, live fallback and retired-list isolation. Native timing and menu display remain pending.');

// The existing native scene contains both real participants. The presentation
// flag selects it without adding a secondary actor or redirecting the accused.
assert.equal(one(direct,'show_two_characters').value,'yes');
assert(!direct.children.some(n=>n.key==='redirect'),'direct actor/recipient identities must remain intact');
const scene=walk(parse(normalize(read('gui/interaction_templates.gui')))).find(n=>n.key==='vbox_character_interaction_three_characters');
assert(scene);
assert(JSON.stringify(scene).includes('CharacterInteractionConfirmationWindow.GetActor'));
assert(JSON.stringify(scene).includes('CharacterInteractionConfirmationWindow.GetRecipient'));
assert(JSON.stringify(scene).includes('left_background_portrait')&&JSON.stringify(scene).includes('right_background_portrait'));
const nativeInfo=read('E:/SteamLibrary/steamapps/common/Crusader Kings III/game/common/character_interactions/_character_interactions.info');
assert(nativeInfo.includes('show_two_characters = yes')&&nativeInfo.includes('cooldown_against_recipient = { years = x }'));
console.log('PASS native two-person presentation wiring and native direct actor/recipient cooldown boundary: same pair blocked, other target/officer allowed, expiry, old marker ignored, request rule retained. Native rendering/timing remain game checks.');

assert(locLine('WJ_ci_grade_footer').includes('对同一人每年可亲自弹劾一次，换目标可继续'));
assert(locLine('game_concept_wj_ci_charge_grade_desc').includes('按执法者与目标分别记一年冷却'));
assert(!locLine('WJ_ci_grade_footer').includes('执法官每年可亲自弹劾一次'));

// Full impeachment display-reference closure. This checks the two interactions,
// their options, every source/condition, result macros and the public tooltip.
// A plain translation is not enough for custom_description effect contexts.
const uiLoc=new Map([...loc.matchAll(/^ ([\w.]+):\d* \"([^\r\n]*)\"/gm)].map(m=>[m[1],m[2]]));
const ciSources=[
 'common/character_interactions/WJ_sili_interactions.txt',
 'common/script_values/WJ_sili_values.txt',
 'common/scripted_triggers/WJ_sili_triggers.txt',
 'common/scripted_effects/WJ_sili_effects.txt',
 'common/scripted_guis/WJ_sili_guis.txt',
];
const checkedLoc=new Set(),checkedEffectLoc=new Set(),checkedScriptNames=new Set();
const ciAst=ciSources.map(path=>parse(read(path)));
const ciDefinitions=new Set(ciAst.flatMap(ast=>ast.children.map(n=>n.key)));
for(const ast of ciAst)for(const node of walk(ast))if(node.key?.startsWith('WJ_ci_')){
 assert(ciDefinitions.has(node.key),'unresolved impeachment function/value '+node.key);checkedScriptNames.add(node.key);
}
// A second file overriding a key could silently undo a correct translation.
const indexedCiLines=execFileSync('rg',['--no-heading','-n','^\\s*WJ_ci_[A-Za-z0-9_.]+:[0-9]*','localization/simp_chinese'],{encoding:'utf8',cwd:require('node:path').resolve(__dirname,'..')});
const keyOwners=new Map();
for(const line of indexedCiLines.split(/\r?\n/)){
 const match=/^(.*?):(\d+):\s*(WJ_ci_[\w.]+):/.exec(line);if(!match)continue;
 assert(!keyOwners.has(match[3]),'duplicate effective key '+match[3]+' in '+keyOwners.get(match[3])+' / '+match[1]);
 keyOwners.set(match[3],match[1]+':'+match[2]);
}
function localized(key){
 assert(uiLoc.has(key),'unresolved impeachment localization '+key);checkedLoc.add(key);
 for(const [,alias] of uiLoc.get(key).matchAll(/\$(WJ_ci_[\w.]+)\$/g)){
  assert(uiLoc.has(alias),'unresolved nested alias '+key+' -> '+alias);checkedLoc.add(alias);
 }
}
function expandResultKey(key){
 return key.includes('$RESULT$')?['failed','refused','stale',...Array.from({length:9},(_,i)=>'succeeded_'+(i+1))].map(x=>key.replace('$RESULT$',x)):[key];
}
for(const path of ciSources){
 const ast=parse(read(path));
 for(const node of walk(ast)){
  if(node.key==='custom_description_no_bullet'||node.key==='custom_description'){
   const key=node.children?.find(x=>x.key==='text')?.value;
   if(key?.startsWith('WJ_ci_'))for(const perspective of ['first','third','global']){
    localized(key+'_'+perspective);checkedEffectLoc.add(key+'_'+perspective);
    assert.equal(uiLoc.get(key+'_'+perspective),'$'+key+'$','subject-neutral wording shares one base text');
   }
  }
  if(['desc','text','localization','notification_text','options_heading','title'].includes(node.key)&&node.value?.startsWith('WJ_ci_')){
   for(const key of expandResultKey(node.value))localized(key);
  }
 }
}
for(const interaction of [request,direct]){
 localized(interaction.key);
 for(const option of interaction.children.filter(x=>x.key==='send_option')){
  localized(one(option,'localization').value);
  const description=one(option,'current_description');
  if(description.value)localized(description.value);
 }
}
for(const [key,value] of uiLoc)if(key.startsWith('WJ_ci_')||key.startsWith('game_concept_wj_ci_')){
 localized(key);
 assert(!/BUG:|ERROR:|missing localization|WJ_CI_OfficerName|WJ_CI_SubjectName/.test(value),'raw diagnostic or retired name helper '+key);
 for(const [,valueKey] of value.matchAll(/\.ScriptValue\('(WJ_ci_[^']+)'\)/g))assert(values[valueKey],'missing live numeric value '+valueKey);
 for(const [,concept] of value.matchAll(/Concept\('(wj_ci_[^']+)'/g)){
  assert(concepts[concept],'unregistered concept '+concept);localized('game_concept_'+concept);localized('game_concept_'+concept+'_desc');
 }
}
assert.equal(checkedEffectLoc.size,6);
assert(!uiLoc.get('WJ_ci_public_header').includes('wj_ci_public_subject'),'description does not repeat the native subject header');
assert(!/[：:]\s*$/.test(uiLoc.get('WJ_ci_public_header')),'no extra colon at the description boundary');
console.log('PASS complete impeachment display-reference audit: '+checkedLoc.size+' keys; '+checkedEffectLoc.size+' effect perspectives; '+checkedScriptNames.size+' script names; 11 send options; 9 crime outcomes; no duplicate Chinese keys; script-value/concept links and stale-helper checks. Native punctuation/rendering remain game checks.');
