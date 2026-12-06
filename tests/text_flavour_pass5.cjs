'use strict';
// Production branches with fixed native RNG/collection primitives; CK3 rendering remains untested.
const assert=require('node:assert/strict');
const cp=require('node:child_process');
const {parse,byName,one,read,runner}=require('./helpers/ck3_effect_harness');
const defs=f=>byName(parse(read(f)));
const walk=n=>[n,...(n.children||[]).flatMap(walk)];
const effectFile='common/scripted_effects/zzzzzz_hd_negotiation_effects.txt';
const negEffects=defs(effectFile),negTriggers=defs('common/scripted_triggers/zzzzzz_hd_negotiation_triggers.txt');
const gov=['government_is_celestial','government_has_influence'];
function negotiation(reason,ai=false){
 const lord={vars:{},gold:1000,prestige:1000,influence:1000,is_alive:true,is_ai:ai,governmentFlags:[...gov]};
 const vassal={vars:{hd_neg_liege:lord},is_alive:true,is_ai:false,governmentFlags:[...gov],flags:[],is_landed:true,primary_title:{tier:2,is_noble_family_title:false}};
 if(reason==='gold'){vassal.vars.hd_neg_gold=1500;vassal.vars.hd_neg_gold_tier=1;}
 if(reason==='prestige'){vassal.vars.hd_neg_prestige=1500;vassal.vars.hd_neg_prestige_tier=1;}
 if(reason.startsWith('influence')){vassal.vars.hd_neg_influence=1500;vassal.vars.hd_neg_influence_tier=1;}
 if(reason==='influence_government')lord.governmentFlags=['government_is_celestial'];
 if(reason==='warlord'){vassal.vars.hd_neg_warlord=true;vassal.flags=['hd_warlord_revoked_cooldown'];}
 const toasts=[];
 const e=runner({effects:negEffects,triggers:negTriggers,values:{},onEffect(n,c){
  if(n.key!=='send_interface_toast')return false;
  toasts.push({receiver:c,desc:one(n,'desc').value});return true;
 }});
 const scopes={hd_neg_l:lord,hd_neg_v:vassal};
 if(reason!=='fallback')assert(!e.check(negTriggers.hd_neg_liege_can_pay_trigger.children,{},scopes,{L:lord,V:vassal}),reason+' must fail the existing final check');
 const before=JSON.stringify([lord.gold,lord.prestige,lord.influence,vassal.vars]);
 e.run('hd_neg_void_toast_effect',{},scopes);
 assert.equal(JSON.stringify([lord.gold,lord.prestige,lord.influence,vassal.vars]),before,'notification must not pay or change terms');
 assert.equal(toasts.length,ai?1:2);
 for(const toast of toasts){
  const side=toast.receiver===lord?'l':'v';
  assert.equal(toast.desc,reason==='fallback'?'hd_neg_void_desc':'hd_neg_void_'+reason+'_'+side+'_desc');
  for(const f of ['localization/simp_chinese/zzzzzz_hd_negotiation_l_simp_chinese.yml','localization/english/zz_tr_hd_negotiation_l_english.yml'])
   assert(read(f).includes(' '+toast.desc+':0 '),'missing reason '+toast.desc);
 }
}
for(const reason of ['gold','prestige','influence_government','influence','warlord','fallback'])negotiation(reason);
negotiation('gold',true);
// The common notifier is used by both actor/recipient orientations; payment/cooldown bodies are untouched.
for(const [f,name] of [[effectFile,'hd_neg_offer_finalize_effect'],[effectFile,'hd_neg_offer_finalize_by_event_effect'],[effectFile,'hd_neg_petition_finalize_by_event_effect'],['common/scripted_effects/zzzzzz_hd_petition_effects.txt','hd_petition_request_accepted_effect']])
 assert(walk(defs(f)[name]).some(n=>n.key==='hd_neg_void_toast_effect'),name);

const events=defs('events/hd_maa_training_events.txt');
const training=defs('common/scripted_effects/hd_maa_effects.txt');
const unitDefs={...defs('common/men_at_arms_types/hd_regional_maa_types.txt'),...defs('common/men_at_arms_types/hd_accolade_maa_types.txt')};
// Only native integer_range inputs are fixed. All production tier branches execute unchanged.
function fixedRanges(node,edge){
 const n=structuredClone(node);
 const replace=x=>{
  if(x.key==='integer_range'){
   const min=one(x,'min').value,max=one(x,'max').value;
   x.key='value';x.value=min==='0'&&max==='40'?'0':(edge==='min'?min:max);delete x.children;
  }else for(const child of x.children||[])replace(child);
 };
 replace(n);return n;
}
let trainingCases=0;
for(let input=1000;input<=1900;input+=100){
 const options=events['hd_maa_training.'+input].children.filter(n=>n.key==='option');assert.equal(options.length,3);
 options.forEach((option,index)=>{
  assert.equal(Number(one(option,'remove_short_term_gold').value),[100,250,500][index]);
  assert.equal(Number(one(option,'add_prestige').value),[-150,-300,-500][index]);
  const invocation=one(option,'hidden_effect').children[0];
  const args=Object.fromEntries(invocation.children.map(n=>[n.key,/^-?\d+$/.test(n.value)?Number(n.value):n.value]));
  const type=args.MAA_TYPE||'hd_xianzhenying';
  const unitSize=Number(one(unitDefs[type],'stack').value);assert(unitSize>0,type);
  for(const [tier,total] of [[1,49],[2,50],[3,70],[4,90]])for(const edge of ['min','max']){
   const effects=Object.fromEntries(Object.entries(training).map(([k,n])=>[k,fixedRanges(n,edge)]));
   const owner={vars:{},capital_province:{id:'capital'}},trainer={martial:total-index*10,prowess:0};
   const scopes={root:owner,hd_maa_trainer:trainer};let e;const spawns=[],queued=[];
   e=runner({effects,triggers:{},values:{},onEffect(n,c,sc){
    if(n.key==='spawn_army'){
     spawns.push({stacks:e.resolve(one(one(n,'men_at_arms'),'stacks').value,c,sc),type:one(one(n,'men_at_arms'),'type').value,location:e.resolve(one(n,'location').value,c,sc)});return true;
    }
    if(n.key==='trigger_event'){queued.push(one(n,'id').value);return true;}
    return false;
   }});
   e.run(invocation.key,owner,scopes,args);
   const expected=type==='hd_xianzhenying'?({1:[8,10],2:[9,12],3:[11,14],4:[13,15]}[tier][edge==='min'?0:1]):args['T'+tier+'_'+edge.toUpperCase()];
   assert.equal(owner.vars.hd_training_tier,tier);assert.equal(spawns.length,1);assert.equal(spawns[0].stacks,expected);
   assert.equal(spawns[0].type,type);assert.equal(spawns[0].location,owner.capital_province);
   assert.equal(scopes.hd_training_stacks,expected);assert(!Object.hasOwn(owner.vars,'hd_training_stacks'));
   assert.deepEqual(queued,['hd_maa_training.'+(input+1)]);
   const summary='hd_maa_training_result_'+(input+1);
   assert.equal(one(one(events['hd_maa_training.'+(input+1)],'desc'),'desc').value,summary);
   for(const lang of ['simp_chinese','english','japanese','korean']){
    const text=read('localization/'+lang+'/hd_maa_l_'+lang+'.yml').split('\n').find(l=>l.startsWith(' '+summary+':'));
    assert(text&&text.includes("GetMaA('"+type+"').GetStackSize")&&text.includes('hd_training_stacks.GetValue')&&text.includes('hd_training_location.GetTitle.GetNameNoTier'),summary+' '+lang);
    assert(Number.isInteger(expected*unitSize)&&expected*unitSize>0);
   }
   trainingCases++;
  }
 });
}

const regional=defs('common/culture/traditions/00_regional_traditions.txt').tradition_lords_of_the_elephant;
const criterion=walk(one(one(regional,'cost'),'prestige')).find(n=>n.key==='if'&&walk(n).some(v=>v.value==='military_elephant_compound_2'));
assert(criterion,'elephant cost must use the current native building');
const t=one(criterion,'limit');let engine;
engine=runner({effects:{},triggers:{},values:{},primitives:{
 any_culture_county:(c,sc,n)=>c.counties.filter(county=>engine.check(n.children.filter(v=>v.key!=='count'),county,sc)).length>=Number(n.children.find(v=>v.key==='count')?.value||1),
 any_county_province:(c,sc,n)=>c.provinces.filter(province=>engine.check(n.children.filter(v=>v.key!=='count'),province,sc)).length>=Number(n.children.find(v=>v.key==='count')?.value||1),
 has_building_or_higher:(c,sc,n)=>c.level>=2&&c.type===n.value
}});
const province=level=>({level,type:'military_elephant_compound_2'});
const county=level=>({provinces:[province(level)]});
assert(engine.check(t.children,{counties:[county(2),county(2)]}));
assert(!engine.check(t.children,{counties:[county(2),county(2),county(2)]}),'three eligible counties must remove the penalty');
assert(!engine.check(t.children,{counties:[county(3),county(3),county(3)]}));
assert(engine.check(t.children,{counties:[{provinces:[province(2),province(2),province(2)]}]}),'one county cannot count as three counties');
assert(engine.check(t.children,{counties:[county(1),county(1),county(1)]}));
assert.equal(one(one(criterion,'add'),'value').value,'tradition_unfulfilled_criteria_penalty');
const cultureLoc=read('localization/replace/simp_chinese/culture/traditions/DM_cultural_traditions_l_simp_chinese.yml');
assert(!/\[(county_opinion|duchy_buildings?|special_building|levy_longbowmen_decision)\|E\]/.test(cultureLoc));
assert(!read('localization/simp_chinese/hd_cycle_l_simp_chinese.yml').includes('[county_opinion|E]'));
assert(!read('localization/simp_chinese/culture/cultural_innovations_l_simp_chinese.yml').includes('[special_building|E]'));
const elephantText=cultureLoc.split('\n').find(l=>l.startsWith(' elephant_pens_percentage_desc:'));
assert(elephantText.includes('military_elephant_compound_2')&&elephantText.includes('[counties|E]')&&elephantText.includes('3'));
assert(!walk(defs('common/culture/traditions/zgrc_han_traditions.txt').tradition_zgrc_jingchu_watermanship).some(n=>n.key==='watermills_forestries_unlock'));
for(const f of ['common/culture/traditions/00_regional_traditions.txt','common/culture/traditions/zgrc_han_traditions.txt','events/hd_maa_training_events.txt']){
 const original=byName(parse(cp.execFileSync('git',['show','HEAD:'+f],{encoding:'utf8'})));
 if(f.includes('regional'))assert.deepEqual(one(regional,'character_modifier').children.map(n=>[n.key,n.value]),one(original.tradition_lords_of_the_elephant,'character_modifier').children.map(n=>[n.key,n.value]));
 if(f.includes('zgrc')){
  const current=defs(f).tradition_zgrc_jingchu_watermanship;
  assert.deepEqual(one(current,'character_modifier').children.map(n=>[n.key,n.value]),one(original.tradition_zgrc_jingchu_watermanship,'character_modifier').children.map(n=>[n.key,n.value]));
 }
 if(f.includes('events'))for(let id=1000;id<=1900;id+=100){
  const current=events['hd_maa_training.'+id];
  assert.deepEqual(walk(current).map(n=>[n.key,n.op,n.value]),walk(original[current.key]).map(n=>[n.key,n.op,n.value]),current.key+' inputs/costs/AI unchanged');
 }
}
console.log('PASS: 7 negotiation reason/perspective cases, '+trainingCases+' production training branches, 5 elephant-cost cases, localisation references and original costs/attributes. CK3 UI/runtime validation pending.');
