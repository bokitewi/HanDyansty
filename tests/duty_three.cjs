'use strict';
// Real production events, immediates, guards and shared settlements. Creation,
// availability, court/pool movement, payments, wounds, native dice/opinions/toasts
// are explicit engine fixtures; no game rendering or timing is certified.
const assert=require('node:assert/strict');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=p=>byName(parse(read(p))),walk=n=>[n,...(n.children||[]).flatMap(walk)];
const events={...defs('events/WJ_kaoke_military_events.txt'),...defs('events/WJ_kaoke_duties_events.txt'),...defs('events/zz_hd_hanfl_kaoke_events.txt'),...defs('events/WJ_yinshi_local_events.txt'),...defs('events/WJ_yinshi_learning_events.txt'),...defs('events/WJ_yinshi_friend_events.txt'),...defs('events/WJ_yinshi_inquiry_events.txt')};
const effects={...defs('common/scripted_effects/zz_hd_hanfl_effects.txt'),...defs('common/scripted_effects/WJ_kaoke_effects.txt'),...defs('common/scripted_effects/WJ_yinshi_effects.txt')};
const triggers={...defs('common/scripted_triggers/zz_hd_hanfl_triggers.txt'),...defs('common/scripted_triggers/WJ_yinshi_triggers.txt')};
for(const k of ['WJ_governance_civil_contract_trigger','WJ_governance_military_contract_trigger'])triggers[k]=defs('common/scripted_triggers/WJ_kaoke_triggers.txt')[k];
triggers.hd_dc_phase_is_trigger=defs('common/scripted_triggers/hd_dc_kit_triggers.txt').hd_dc_phase_is_trigger;
const nativeRelationTriggers=defs('E:/SteamLibrary/steamapps/common/Crusader Kings III/game/common/scripted_triggers/00_relation_triggers.txt');
for(const key of ['can_set_relation_rival_trigger','can_set_relation_rival_if_adult_trigger'])triggers[key]=nativeRelationTriggers[key];
const movementDefs=defs('common/scripted_effects/10_dlc_tgp_scripted_effects.txt');
for(const k of ['event_change_movement_power_effect','update_modified_movement_power_effect'])effects[k]=movementDefs[k];
effects.set_relation_rival_effect=defs('E:/SteamLibrary/steamapps/common/Crusader Kings III/game/common/scripted_effects/00_relation_effects.txt').set_relation_rival_effect;
const values={...defs('common/script_values/WJ_yinshi_values.txt'),WJ_kaoke_days_value:c=>c.days,medium_gold_value:180,medium_prestige_gain:150,medium_prestige_loss:-150,minor_prestige_gain:75,minor_prestige_loss:-75,minor_dread_gain:10,minor_stress_impact_gain:15,minor_stress_impact_loss:-15,medium_stress_impact_gain:30};
const opinionDefs=defs('common/opinion_modifiers/WJ_yinshi_opinions.txt');
let engine,die=0,rollSequence=[],notices=[],created=[],createdArtifacts=[],initializing=false;
engine=runner({effects,triggers,values,primitives:{
 has_treasury:(c,s,n)=>(c.treasury!==undefined)===(n.value==='yes'),
 vassal_contract_has_flag:(c,s,n)=>(c.contractFlags||[]).includes(n.value),
 always:(c,s,n,p)=>engine.resolve(n.value,c,s,p),
 has_artifact_modifier:(c,s,n)=>c.modifiers.includes(n.value),
 artifact_owner:(c,s,n,p)=>c.owner===engine.resolve(n.value,c,s,p),
 has_relation_disciple:(c,s,n,p)=>(c.disciples||[]).includes(engine.resolve(n.value,c,s,p)),
 has_relation_friend:(c,s,n,p)=>(c.friends||[]).includes(engine.resolve(n.value,c,s,p)),
 has_relation_rival:(c,s,n,p)=>(c.rivals||[]).includes(engine.resolve(n.value,c,s,p)),
 any_relation:(c,s,n,p)=>(one(n,'type').value==='disciple'?c.disciples||[]:c.friends||[]).some(x=>engine.check(n.children.filter(q=>q.key!=='type'),x,s,p)),
 any_courtier:(c,s,n,p)=>{const count=n.children.find(q=>q.key==='count'),found=(c.courtiers||[]).filter(x=>engine.check(n.children.filter(q=>q.key!=='count'),x,s,p)).length;return count?found>=Number(count.value):found>0;},
 any_vassal:(c,s,n,p)=>(c.vassals||[]).some(x=>engine.check(n.children,x,s,p)),
 WJ_kaoke_eligible_trigger:(c,s,n)=>c.eligible===(n.value==='yes'),
 WJ_has_entry_road_trigger:(c,s,n)=>n.value==='yes',
 has_trait:(c,s,n)=>(c.traits||[]).includes(n.value),
 is_alive:(c,s,n)=>Boolean(c.is_alive)===(n.value==='yes'),
 is_tributary_of:(c,s,n,p)=>c.tributary===engine.resolve(n.value,c,s,p),
 can_set_relation_friend_trigger:(c,s,n,p)=>Boolean(c.canBefriend)&&!(c.friends||[]).includes(engine.resolve(one(n,'CHARACTER').value,c,s,p)),
 is_available_adult:(c,s,n)=>Boolean(c.is_alive&&c.is_adult&&!c.is_imprisoned&&!c.is_incapable&&!c.unavailable)===(n.value==='yes'),
 rite:(c,s,n)=>c.rite==null&&n.op==='?='?true:c.rite===n.value,
 duchy:(c,s,n)=>c.duchy==null&&n.op==='?='?true:c.duchy===n.value,
 is_imprisoned_by:(c,s,n,p)=>c.is_imprisoned&&c.imprisoner===engine.resolve(n.value,c,s,p),
 has_county_modifier:(c,s,n)=>(c.modifiers||[]).some(m=>m.id===n.value),
 situation_current_phase:(c,s,n,p)=>c.phase===n.value.replace(/\$([A-Z_]+)\$/g,(_,k)=>p[k]),
},onEffect(n,c,s,p){
 if(n.key==='update_character_movement_power_effect'){c.vars.movement_power_individual=100+(c.vars.movement_power_increased_event||0)+(c.vars.movement_power_decreased_event||0);c.vars.movement_power=c.vars.movement_power_individual;return true;}
 if(n.key==='hidden_effect_new_object'){engine.execute(n.children,c,s,p);return true;}
 if(n.key==='create_character'){
  const person={is_alive:true,is_adult:true,is_ai:true,is_ruler:false,is_imprisoned:false,vars:{},flags:[],gold:0,traits:n.children.filter(x=>x.key==='trait').map(x=>x.value)};
  assert.equal(one(n,'random_traits').value,'no');
  assert(!n.children.some(x=>x.key==='template'||x.key==='name'));
   for(const list of n.children.filter(x=>x.key==='random_traits_list'))person.traits.push(...list.children.filter(x=>x.key!=='count').slice(0,Number(one(list,'count').value)).map(x=>x.key));
  for(const key of ['age','gender','dynasty','diplomacy','martial','stewardship','intrigue','learning','prowess','location','culture','faith','rite']){const item=n.children.find(q=>q.key===key);person[key]=item?(item.children?Number(item.children[0].key):engine.resolve(item.value,c,s,p)??item.value):12;}
  s[one(n,'save_scope_as').value]=person;created.push(person);engine.execute(one(n,'after_creation').children,person,s,p);return true;
 }
 if(n.key==='random_relation'||n.key==='random_close_family_member'){const target=(n.key==='random_relation'?(one(n,'type').value==='disciple'?c.disciples||[]:c.friends||[]):c.family||[]).find(x=>engine.check(one(n,'limit').children,x,s,p));if(target)engine.execute(n.children.filter(x=>!['type','limit'].includes(x.key)),target,s,p);return true;}
 if(n.key==='random_held_title'||n.key==='random_courtier'||n.key==='random_vassal'){
  const target=(n.key==='random_held_title'?c.titles:n.key==='random_vassal'?c.vassals||[]:c.courtiers||[]).find(x=>engine.check(one(n,'limit').children,x,s,p));
  if(target)engine.execute(n.children.filter(x=>x.key!=='limit'),target,s,p);return true;
 }
 if(n.key==='add_character_flag'){(c.flags||=[]).push(n.children?one(n,'flag').value:n.value);return true;}
 if(n.key==='pay_short_term_gold'){
  const target=engine.resolve(one(n,'target').value,c,s,p),amount=engine.number(one(n,'gold'),c,s,p);assert(target);assert(c.gold>=amount,'actual payer cannot overdraw');
  c.gold-=amount;target.gold+=amount;return true;
 }
 if(n.key==='remove_short_term_gold'){const amount=engine.number(n,c,s,p);assert(c.gold>=amount);c.gold-=amount;return true;}
 if(n.key==='move_to_pool_at'){assert(c.is_alive&&!c.is_ruler&&!c.is_imprisoned);assert(!c.employer||c.employer===s.root,'do not take another courtier');c.pool=true;c.location=engine.resolve(n.value,c,s,p);assert(c.location);delete c.employer;return true;}
 if(n.key==='add_courtier'){const person=engine.resolve(n.value,c,s,p);assert(person.is_alive&&!person.is_ruler&&!person.is_imprisoned);assert(!person.flags.includes('WJ_duty_subject'),'consume marker before recruitment');person.employer=c;person.location=c.location;person.pool=false;return true;}
 if(n.key==='imprison'){const person=engine.resolve(one(n,'target').value,c,s,p);assert(person.is_alive&&!person.is_ruler);assert(!person.flags.includes('WJ_duty_subject')||(initializing&&s.wj_duty_prison_case===1),'consume marker before option custody');person.imprisoner=c;person.prisonType=one(n,'type').value;person.is_imprisoned=true;person.pool=false;person.location=c.location;return true;}
 if(n.key==='set_mother'){const mother=engine.resolve(n.value,c,s,p);assert.equal(mother.gender,'female');assert(mother.age-c.age>=16);c.mother=mother;return true;}
 if(n.key==='consume_imprisonment_reasons'||n.key==='consume_execute_reasons'){assert.equal(engine.resolve(n.value,c,s,p),s.wj_duty_person);(c.consumedReasons||=[]).push(n.key);return true;}
 if(n.key==='release_from_prison'){assert(c.is_alive&&c.is_imprisoned&&c.imprisoner===s.root);c.is_imprisoned=false;delete c.imprisoner;delete c.prisonType;return true;}
 if(n.key==='change_prison_type'){assert(c.is_imprisoned&&c.imprisoner===s.root);c.prisonType=n.value;return true;}
 if(n.key==='death'){assert(c.is_alive&&!c.is_ruler&&c.is_imprisoned&&c.imprisoner===s.root,'execution requires this actual captive');assert(!c.flags.includes('WJ_duty_subject'),'consume case before execution');assert.equal(one(n,'death_reason').value,'death_execution');assert.equal(engine.resolve(one(n,'killer').value,c,s,p),s.root);c.is_alive=false;c.deathReason='death_execution';c.killer=s.root;c.is_imprisoned=false;delete c.imprisoner;delete c.prisonType;return true;}
 if(n.key==='change_trait_rank'){assert.equal(one(n,'trait').value,'wounded');assert(c.is_alive);c.wounds=Math.min((c.wounds||0)+Number(one(n,'rank').value),Number(one(n,'max').value));return true;}
 if(n.key==='increase_wounds_no_death_effect'){assert(c.is_alive);assert.equal(one(n,'REASON').value,'accident','native wound helper requires a real reason');c.wounds=(c.wounds||0)+1;return true;}
 if(n.key==='clear_saved_scope'){delete s[n.value];return true;}
 if(n.key==='add_trait'){assert(!(c.traits||[]).includes(n.value),'no duplicate trait');(c.traits||=[]).push(n.value);return true;}
 if(n.key==='add_character_modifier'){const key=one(n,'modifier').value;(c.modifiers||=[]).push(key);const term=n.children.find(x=>x.key==='months'||x.key==='years');(c.modifierDurations||={})[key]={unit:term.key,value:Number(term.value)};return true;}
 if(n.key==='create_artifact'){const a={owner:c,creator:engine.resolve(one(n,'creator').value,c,s,p),name:one(n,'name').value,description:one(n,'description').value,type:one(n,'type').value,visuals:one(n,'visuals').value,rarity:n.children.find(q=>q.key==='rarity')?.value,modifiers:n.children.filter(q=>q.key==='modifier').map(q=>q.value),quality:Number(one(n,'quality').value),wealth:Number(one(n,'wealth').value),durability:Number(one(n,'max_durability').value)};(c.artifacts||=[]).push(a);s[one(n,'save_scope_as').value]=a;createdArtifacts.push(a);return true;}
 if(n.key==='destroy_artifact'){const a=engine.resolve(n.value,c,s,p);assert(a&&a.owner);a.owner.artifacts=a.owner.artifacts.filter(q=>q!==a);a.owner=null;a.destroyed=true;for(const k of Object.keys(s))if(s[k]===a)delete s[k];return true;}
 if(n.key==='remove_artifact_modifier'){c.modifiers=c.modifiers.filter(q=>q!==n.value);return true;}
 if(n.key==='add_artifact_modifier'){assert(!c.modifiers.includes(n.value));c.modifiers.push(n.value);return true;}
 if(n.key==='set_artifact_rarity'){c.rarity=n.value;return true;}
 if(n.key==='set_artifact_description'){c.description=n.value;return true;}
 if(n.key==='set_owner'){const owner=engine.resolve(n.value,c,s,p);assert(owner);c.owner.artifacts=c.owner.artifacts.filter(a=>a!==c);(owner.artifacts||=[]).push(c);c.owner=owner;return true;}
 if(n.key==='set_relation_rival'){const target=engine.resolve(one(n,'target').value,c,s,p);assert(target&&target!==c);assert(!(c.rivals||[]).includes(target));assert(!(c.friends||[]).includes(target));(c.rivals||=[]).push(target);(target.rivals||=[]).push(c);(c.rivalReasons||=[]).push(engine.resolve(one(n,'reason').value,c,s,p)??one(n,'reason').value);return true;}
 if(n.key==='set_relation_friend'){const target=engine.resolve(one(n,'target').value,c,s,p);assert(target&&target!==c);assert(!(c.friends||[]).includes(target));(c.friends||=[]).push(target);(target.friends||=[]).push(c);return true;}
 if(n.key==='add_opinion'){const target=engine.resolve(one(n,'target').value,c,s,p),explicit=n.children.find(x=>x.key==='opinion');(c.opinions||=[]).push({target,value:explicit?engine.number(explicit,c,s,p):Number(one(opinionDefs[one(n,'modifier').value],'opinion').value)});return true;}
 if(n.key==='add_county_modifier'){const duration=n.children.find(x=>x.key==='years');(c.modifiers||=[]).push({id:one(n,'modifier').value,...(duration?{years:Number(duration.value)}:{})});return true;}
 if(n.key==='remove_county_modifier'){c.modifiers=(c.modifiers||[]).filter(x=>x.id!==n.value);return true;}
 if(n.key==='stress_impact'){for(const x of n.children)if(c.traits.includes(x.key))c.stress=(c.stress||0)+engine.number(x,c,s,p);return true;}
 if(['add_intrigue_lifestyle_xp','add_gold','add_prestige','add_stress','add_dread','change_merit','change_county_control','add_martial_lifestyle_xp','add_diplomacy_lifestyle_xp','add_stewardship_lifestyle_xp','add_learning_lifestyle_xp'].includes(n.key)){
  const field={add_gold:'gold',add_prestige:'prestige',add_stress:'stress',add_dread:'dread',change_merit:'merit',change_county_control:'control'}[n.key]||n.key;c[field]=(c[field]||0)+engine.number(n,c,s,p);return true;
 }
 if(n.key==='duel'){const branches=n.children.filter(x=>/^\d+$/.test(x.key));engine.execute(branches[die].children.filter(x=>!['desc','compare_modifier'].includes(x.key)),c,s,p);return true;}
 if(n.key==='random_list'){const branches=n.children.filter(x=>/^\d+$/.test(x.key)).filter(x=>!x.children.some(q=>q.key==='trigger')||engine.check(one(x,'trigger').children,c,s,p));if(!branches.length)return true;const branch=branches[rollSequence.length?rollSequence.shift():die];assert(branch,'fixture selected an unavailable random branch');engine.execute(branch.children.filter(x=>!['desc','modifier','trigger'].includes(x.key)),c,s,p);return true;}
 if(n.key==='add_learning_skill'){c.learning+=Number(n.value);return true;}
 if(n.key==='send_interface_toast'){assert(!walk(n).some(x=>x.key==='duel'),'resolve roll before report');notices.push(one(n,'title').value);(s.receipts||=[]).push({recipient:c,title:one(n,'title').value});engine.execute(n.children.filter(x=>!['type','title','desc','left_icon','right_icon'].includes(x.key)),c,s,p);return true;}
 return false;
}});
const ids=[1001,1002,1003].map(n=>'wj_kaoke_duties.'+n),metadata=new Set(['name','trigger','show_as_unavailable','show_unlock_reason','ai_chance','trait','flavor']);
assert.deepEqual(Object.keys(events).filter(k=>k.startsWith('wj_kaoke_duties.')),ids,'exactly three existing events');
function prepare(id){
 created=[];notices=[];const realm={},emperor={is_alive:true,vars:{},primary_title:realm};
 const c={is_alive:true,is_adult:true,is_ruler:true,is_ai:false,is_imprisoned:false,is_incapable:false,eligible:true,days:100,gold:1000,prestige:1000,stress:0,traits:[],flags:[],courtiers:[],vars:{wj_kaoke_start:0,wj_kaoke_window_epoch:4,wj_kaoke_realm:realm,wj_kaoke_schema_version:2,wj_kaoke_choice_count:0,wj_kaoke_choice_points:0},top_liege:emperor};
 c.governmentFlags=['government_is_celestial'];c.contractFlags=[(['hd_hanfl.1022',...Array.from({length:5},(_,i)=>'hd_hanfl.'+(1025+i))].includes(id))?'celestial_military_appointment':'celestial_civil_appointment'];
 if(id==='hd_hanfl.1027')c.courtiers=Array.from({length:2},()=>({is_alive:true,is_adult:true,is_ruler:false,is_imprisoned:false,vars:{},flags:[],traits:[],martial:12,employer:c,gold:0}));
 c.location={culture:{},faith:{},rite:'rite:other'};const county={tier:2,holder:c,duchy:'title:d_hepu',vars:{},title_province:{culture:{},faith:{},rite:'rite:other'}};c.titles=[county];
 if(['hd_hanfl.1011','hd_hanfl.1021'].includes(id))c['situation:dynastic_cycle']={phase:id==='hd_hanfl.1021'?'situation_dynastic_cycle_phase_hd_collapse':'situation_dynastic_cycle_phase_instability'};
 if(['hd_hanfl.1022','hd_hanfl.1023'].includes(id)){c.top_liege.vars.hd_party_court=c.top_liege;Object.assign(c.vars,{hd_party_my_court:c.top_liege,hd_party_my_group:'flag:hanmen',hd_party_my_stance:'flag:jinqu'});const sponsor={is_alive:true,is_adult:true,is_imprisoned:false,vars:{hd_party_my_court:c.top_liege,hd_party_my_group:'flag:hanmen',hd_party_my_stance:'flag:jinqu'},top_liege:c.top_liege};c.top_liege.vars.hd_party_hanmen_leader=sponsor;}
 for(const p of c.courtiers)p.location=c.location;
 const ev=events[id],x={ev,c,county,emperor,s:{root:c}};assert(engine.check(one(ev,'trigger').children,c,x.s));initializing=true;try{engine.execute(one(ev,'immediate').children,c,x.s);}finally{initializing=false;}
 x.person=x.s.wj_duty_person;x.other=x.s.wj_duty_other;x.people=[...created];assert.equal(created.length,['hd_hanfl.1004','hd_hanfl.1022','hd_hanfl.1025','hd_hanfl.1027','hd_hanfl.1028','hd_hanfl.1029'].includes(id)?0:id.endsWith('1002')||['hd_hanfl.1005','hd_hanfl.1007','hd_hanfl.1009','hd_hanfl.1010','hd_hanfl.1022'].includes(id)?2:1);assert.equal(c.gold,1000);assert.equal(c.vars.wj_kaoke_choice_count,0);assert.equal(notices.length,0);
 for(const person of x.people){assert.equal(person.vars.wj_duty_official,c);assert.equal(person.culture,county.title_province.culture);assert.equal(person.location,c.location);}
 return x;
}
function choose(x,i,roll=0){die=Array.isArray(roll)?roll[0]:roll;rollSequence=Array.isArray(roll)?[...roll]:[];notices=[];x.s.receipts=[];const opts=x.ev.children.filter(n=>n.key==='option');engine.execute(opts[i].children.filter(n=>!metadata.has(n.key)),x.c,x.s);engine.execute(one(x.ev,'after').children,x.c,x.s);}
const traits=defs('common/traits/00_traits.txt');
for(const id of ids){const x=prepare(id);for(const person of x.people){const personalities=person.traits.filter(t=>traits[t].children.some(n=>n.key==='category'&&n.value==='personality'));assert.equal(personalities.length,3);assert.equal(new Set(personalities).size,3);for(const t of person.traits)assert(traits[t],t);}if(id.endsWith('1003'))assert(x.person.traits.includes('loyal'));}
for(const[n,expected]of [[0,100],[5000,250]]){values.medium_gold_value=n;const x=prepare(ids[1]);assert.equal(x.s.wj_duty_land_offer,expected);assert.equal(x.other.gold,expected);}values.medium_gold_value=180;
// Independent expected ledgers: scene, choice, branch, score, player money,
// prestige, county control, actual modifier/duration, XP type/amount, public merit.
const cases=[
 [0,0,0,20,880,1150,10,'WJ_duty_rebuilt_dike_modifier',5,'stewardship',250,0],
 [0,1,0,0,1000,1000,5,'WJ_duty_unrepaired_dike_modifier',2,'martial',100,0],
 [0,2,0,-20,1060,1000,-10,'wj_kaoke_duties_exactions_modifier',3,null,0,0],
 [0,3,0,10,970,1075,5,'WJ_duty_rebuilt_dike_modifier',3,'stewardship',300,0],
 [0,3,1,-10,970,1000,-5,'WJ_duty_unrepaired_dike_modifier',2,'stewardship',100,0],
 [0,4,0,10,820,1000,0,'wj_kaoke_duties_dike_modifier',3,'stewardship',150,0],
 [1,0,0,20,920,1150,10,'wj_kaoke_duties_boundaries_modifier',5,'stewardship',200,0],
 [1,1,0,0,1000,1000,0,'WJ_duty_land_compromise_modifier',2,'diplomacy',100,0],
 [1,2,0,-20,1180,1000,-10,'wj_kaoke_duties_exactions_modifier',3,null,0,0],
 [1,3,0,10,980,1000,5,'wj_kaoke_duties_boundaries_modifier',3,'diplomacy',300,100],
 [1,3,1,-10,980,925,-5,null,0,'diplomacy',100,0],
 [2,0,0,20,900,1075,10,'WJ_duty_post_relay_modifier',3,'martial',250,0],
 [2,1,0,0,1000,1000,0,'WJ_duty_post_trimmed_modifier',1,'stewardship',100,0],
 [2,2,0,-20,1075,1000,-10,'wj_kaoke_duties_exactions_modifier',3,null,0,0],
 [2,3,0,10,960,1000,5,'WJ_duty_post_relay_modifier',5,'martial',300,75],
 [2,3,1,-10,960,1000,-5,null,0,'martial',100,0],
 [2,4,0,0,940,925,0,null,0,null,0,0],
];
function ledger(x){return JSON.stringify({gold:x.c.gold,prestige:x.c.prestige,stress:x.c.stress,merit:x.c.merit,xp:[x.c.add_martial_lifestyle_xp,x.c.add_stewardship_lifestyle_xp,x.c.add_diplomacy_lifestyle_xp,x.c.add_learning_lifestyle_xp],points:x.c.vars.wj_kaoke_choice_points,count:x.c.vars.wj_kaoke_choice_count,mods:x.county.modifiers,control:x.county.control,people:x.people.map(p=>({gold:p.gold,prestige:p.prestige,alive:p.is_alive,wounds:p.wounds,stress:p.stress,kept:p.employer===x.c,prison:p.is_imprisoned,prisonType:p.prisonType,opinions:p.opinions?.map(o=>o.value)}))});}
for(const[k,i,roll,points,gold,prestige,control,modifier,years,skill,xp,merit]of cases){
 const id=ids[k],x=prepare(id);const option=x.ev.children.filter(n=>n.key==='option')[i];assert(engine.check(one(option,'trigger').children,x.c,x.s));choose(x,i,roll);
 assert.deepEqual(notices,[id+'.'+(i===3?'d.'+(roll?'failure':'success'):'abce'[i===4?3:i]+'.result')]);
 assert.equal(x.c.vars.wj_kaoke_choice_points,points);assert.equal(x.c.vars.wj_kaoke_choice_count,1);assert.equal(x.c.gold,gold,id+' money');assert.equal(x.c.prestige,prestige);assert.equal(x.county.control||0,control);assert.equal(x.c.merit||0,merit);
 assert.deepEqual(x.county.modifiers||[],modifier?[{id:modifier,years}]:[]);for(const key of ['martial','stewardship','diplomacy'])assert.equal(x.c['add_'+key+'_lifestyle_xp']||0,key===skill?xp:0);
 for(const person of x.people){assert(person.is_alive,'no cleanup death');assert(!person.flags.includes('WJ_duty_subject'));assert(!Object.hasOwn(person.vars,'wj_duty_official'));if(i===4&&person===x.person){assert.equal(person.employer,x.c);assert(!person.pool);}else{assert(person.pool);assert.equal(person.location,x.county.title_province);assert.equal(person.employer,undefined);}}
 if(k===1){assert.equal(x.person.gold,i===0?60:i===3&&roll===0?30:0);assert.equal(x.other.gold,i===0?120:i===2?0:i===3&&roll===0?150:180);assert.equal(x.c.gold+x.person.gold+x.other.gold,1180-(i===0?80:i===3?20:0),'restitution/bribe transfers conserve real money');}
 if(k===0&&i===0)assert.equal(x.person.gold,120);if(k===0&&i===4)assert.equal(x.person.gold,180);if(k===2&&i===0)assert.equal(x.person.gold,100);if(k===2&&i===4)assert.equal(x.person.gold,60);
 if(k===2&&i===3&&roll===1)assert.equal(x.person.wounds,1);else assert.equal(x.person.wounds,undefined);
 if(k===2&&i===2){assert.equal(x.person.stress,30);assert.equal(x.c.dread,10);}
 const before=ledger(x);choose(x,i,roll);assert.deepEqual(notices,['wj_kaoke_duties.withdrawn']);assert.equal(ledger(x),before,'replay cannot change rewards, fate or payer');
}
let stale=0;
const staleCases=[x=>x.c.eligible=false,x=>x.c.days=1825,x=>x.c.vars.wj_kaoke_start++,x=>x.c.vars.wj_kaoke_window_epoch++,x=>x.c.top_liege={primary_title:{}},x=>x.county.holder={},x=>delete x.s.wj_kaoke_choice_epoch,x=>x.c.is_imprisoned=true,x=>x.person.is_alive=false,x=>x.person.is_ruler=true,x=>x.person.is_imprisoned=true,x=>x.person.employer={},x=>x.person.location={},x=>x.person.vars.wj_duty_official={},x=>delete x.s.wj_duty_person,x=>delete x.s.wj_duty_official];
for(const id of ids)for(let i=0;i<(id.endsWith('1002')?4:5);i++)for(const mutate of staleCases){
 const x=prepare(id);mutate(x);const money=x.people.map(p=>p.gold),owners=x.people.map(p=>p.employer),alive=x.people.map(p=>p.is_alive);choose(x,i);
 assert.deepEqual(notices,['wj_kaoke_duties.withdrawn']);assert.equal(x.c.gold,1000);assert.equal(x.c.vars.wj_kaoke_choice_count,0);assert.equal(x.c.prestige,1000);assert.equal(x.county.modifiers,undefined);assert.equal(x.county.control,undefined);assert.deepEqual(x.people.map(p=>p.gold),money);assert.deepEqual(x.people.map(p=>p.is_alive),alive);assert.deepEqual(x.people.map(p=>p.employer),owners);assert(!x.person.wounds);stale++;
}
// The second litigant is REQUIRED, rather than conditionally ignored if missing.
for(const mutate of [x=>delete x.s.wj_duty_other,x=>x.other.employer={},x=>x.other.is_alive=false,x=>x.other.vars.wj_duty_official={}])for(let i=0;i<4;i++){
 const x=prepare(ids[1]);mutate(x);choose(x,i);assert.deepEqual(notices,['wj_kaoke_duties.withdrawn']);assert.equal(x.c.vars.wj_kaoke_choice_count,0);assert.equal(x.c.gold,1000);assert.equal(x.other.gold,180);stale++;
}
// Revalidate both the player's balance and the actual rich party's funds.
for(const[k,i,mutate]of [[0,0,x=>x.c.gold=119],[0,3,x=>x.c.gold=29],[0,4,x=>x.c.gold=179],[1,0,x=>x.c.gold=79],[1,0,x=>x.other.gold=59],[1,2,x=>x.other.gold=179],[1,3,x=>x.c.gold=19],[1,3,x=>x.other.gold=29],[2,0,x=>x.c.gold=99],[2,3,x=>x.c.gold=39],[2,4,x=>x.c.gold=59]]){
 const x=prepare(ids[k]);mutate(x);const gold=x.c.gold,other=x.other?.gold;assert(!engine.check(one(x.ev.children.filter(n=>n.key==='option')[i],'trigger').children,x.c,x.s));choose(x,i);assert.equal(x.c.gold,gold);assert.equal(x.other?.gold,other);assert.equal(x.c.vars.wj_kaoke_choice_count,0);assert.deepEqual(notices,['wj_kaoke_duties.withdrawn']);
}
// All three retain a lawful zero-cost choice for an empty purse.
for(const id of ids){const x=prepare(id);x.c.gold=0;assert(engine.check(one(x.ev.children.filter(n=>n.key==='option')[1],'trigger').children,x.c,x.s));choose(x,1);assert.equal(x.c.gold,0);assert.equal(x.c.vars.wj_kaoke_choice_points,0);}
for(const phase of ['instability','hd_collapse','chaos','stability_advancement',null]){const x=prepare(ids[0]);if(phase)x.c['situation:dynastic_cycle']={phase:'situation_dynastic_cycle_phase_'+phase};choose(x,1);assert.equal(x.c.stress,['instability','hd_collapse','chaos'].includes(phase)?15:0);}
for(const[k,i,trait,stress]of [[0,0,'greedy',15],[0,0,'generous',-15],[0,2,'just',30],[1,0,'just',-15],[1,2,'honest',30],[1,2,'greedy',-15],[2,1,'compassionate',-15],[2,2,'just',30]]){const x=prepare(ids[k]);x.c.traits=[trait];choose(x,i);assert.equal(x.c.stress,stress,'actual personality cost: '+trait);}
for(const id of ids){const x=prepare(id);x.c.vars.wj_kaoke_window_epoch++;const opts=x.ev.children.filter(n=>n.key==='option');assert(engine.check(one(opts.at(-1),'trigger').children,x.c,x.s));choose(x,opts.length-1);assert.deepEqual(notices,['wj_kaoke_duties.withdrawn']);assert.equal(x.c.vars.wj_kaoke_choice_count,0);}
for(const id of ids)for(const mutate of [x=>x.c.is_ai=true,x=>x.c.titles=[],x=>x.c.unavailable=true]){const x=prepare(id);mutate(x);assert(!engine.check(one(x.ev,'trigger').children,x.c,x.s));}
const loc=read('localization/simp_chinese/event/WJ_events_l_simp_chinese.yml')+'\n'+read('localization/simp_chinese/mechanisms/WJ_office_and_assessment_l_simp_chinese.yml');assert.equal(loc.charCodeAt(0),0xfeff);for(const id of ids)for(const n of walk(events[id]))if(['name','title','desc'].includes(n.key)&&n.value?.startsWith('wj_kaoke_duties.'))assert.equal(loc.split(/\r?\n/).filter(l=>l.startsWith(' '+n.value+':')).length,1,n.value);
const mods=defs('common/modifiers/WJ_kaoke_duties_modifiers.txt');assert.equal(one(mods.WJ_duty_rebuilt_dike_modifier,'development_growth_factor').value,'0.1');assert.equal(one(mods.WJ_duty_post_relay_modifier,'monthly_county_control_growth_add').value,'0.3');assert(!mods.WJ_duty_land_compromise_modifier.children.some(n=>n.key==='tax_mult'),'private land compromise does not reduce whole-county taxes');
console.log('PASS: three existing duties / '+cases.length+' real production results, '+stale+' stale paths; actual restitution/bribe/wages, three bounded personalities, live pool/recruitment/wounds, fees on both risks, empty-purse lawful choice and replay guards. Native primitives are fixtures; ENGINE/UI: NOT RUN.');

// Batch two reuses the same explicit native fixtures, not a parallel runner.
// No-person ritual governance still needs a per-window consumption guard.
const secondIds=['hd_hanfl.1001','hd_hanfl.1002','hd_hanfl.1004'];
const secondCases=[
 // scene, option, die, score, gold, prestige, control, modifier(s), XP, public merit
 [0,0,0,20,900,1150,10,[['WJ_duty_accounts_verified_modifier',5]],'stewardship',250,0],
 [0,1,0,0,1000,1000,-5,[['WJ_duty_accounts_deficit_modifier',2]],'stewardship',100,0],
 [0,2,0,-20,1180,1000,-10,[['WJ_duty_accounts_deficit_modifier',3]],null,0,0],
 [0,3,0,10,970,1000,5,[['WJ_duty_accounts_verified_modifier',3]],'stewardship',300,75],
 [0,3,1,-10,970,925,-5,[['WJ_duty_accounts_deficit_modifier',2]],'stewardship',100,0],
 [0,4,0,0,925,925,0,[['hd_hanfl_kaoke_clean_modifier',3]],'stewardship',100,0],
 [1,0,0,20,1000,1150,10,[['WJ_duty_gate_law_modifier',5]],'martial',250,0],
 [1,1,0,0,1000,1000,5,[],'learning',100,0],
 [1,2,0,-20,1180,1000,-10,[['hd_hanfl_region_haoyou_modifier',3]],null,0,0],
 [1,3,0,10,970,1075,5,[['WJ_duty_gate_law_modifier',3]],'diplomacy',300,75],
 [1,3,1,-10,970,925,-5,[],'diplomacy',100,0],
 [2,0,0,20,900,1150,0,[['WJ_duty_cattle_preserved_modifier',5]],'learning',200,0],
 [2,1,0,0,1000,1000,0,[['hd_hanfl_yinsi_modifier']], 'learning',100,0],
 [2,2,0,-20,1080,1000,-5,[['hd_hanfl_yinsi_modifier']],null,0,0],
 [2,3,0,10,970,1000,5,[['hd_hanfl_kaoke_custom_modifier',5]],'learning',300,100],
 [2,3,1,-10,970,1000,0,[['hd_hanfl_yinsi_modifier'],['WJ_duty_ritual_dispute_modifier',2]],'learning',100,0],
 [2,4,0,10,1000,1075,10,[['WJ_duty_sacrifice_banned_modifier',3]],'stewardship',200,0],
];
for(const id of secondIds){const x=prepare(id);for(const person of x.people){assert.equal(person.traits.filter(t=>traits[t].children.some(n=>n.key==='category'&&n.value==='personality')).length,3);assert(person.traits.every(t=>traits[t]));}if(id===secondIds[2])assert.equal(x.people.length,0);}
for(const[k,i,roll,score,gold,prestige,control,modifiers,skill,xp,merit]of secondCases){
 const id=secondIds[k],x=prepare(id),opts=x.ev.children.filter(n=>n.key==='option');assert(engine.check(one(opts[i],'trigger').children,x.c,x.s));choose(x,i,roll);
 assert.deepEqual(notices,[id+'.'+(i===3?'d.'+(roll?'failure':'success'):'abce'[i===4?3:i]+'.result')]);assert.equal(x.c.vars.wj_kaoke_choice_points,score);assert.equal(x.c.vars.wj_kaoke_choice_count,1);assert.equal(x.c.gold,gold,id+' actual money');assert.equal(x.c.prestige,prestige);assert.equal(x.county.control||0,control);assert.equal(x.c.merit||0,merit);
 assert.deepEqual(x.county.modifiers||[],modifiers.map(([id,years])=>({id,...(years?{years}:{})})));
 for(const key of ['martial','stewardship','diplomacy','learning'])assert.equal(x.c['add_'+key+'_lifestyle_xp']||0,key===skill?xp:0);
 if(k===0){assert.equal(x.person.gold,i===0?30:i===2?0:i===3&&roll===0?90:i===4?155:180);if(i===4){assert.equal(x.person.employer,x.c);assert(!x.person.pool);}else assert(x.person.pool);}
 if(k===1){const held=i!==2;assert.equal(x.person.is_imprisoned,held);assert.equal(x.person.imprisoner,held?x.c:undefined);assert.equal(x.person.prisonType,held?(i===1||i===3&&roll===1?'house_arrest':'dungeon'):undefined);assert.equal(x.other.gold,i===2?0:i===3&&roll===0?100:180);assert.equal(x.other.prestige||0,i===3&&roll===0?-150:0);assert(x.other.pool);}
 if(k===2){assert.equal(x.s.wj_duty_ritual_open,0);if(i===4)assert.equal(x.c.dread,10);}
 for(const person of x.people){assert(person.is_alive);assert(!person.flags.includes('WJ_duty_subject'));assert(!Object.hasOwn(person.vars,'wj_duty_official'));}
 const settled=ledger(x);choose(x,i,roll);assert.deepEqual(notices,['wj_kaoke_duties.withdrawn']);assert.equal(ledger(x),settled,'second-batch replay cannot pay, detain or recruit twice');
}
let secondStale=0;
function unchanged(x,i,mutate){mutate(x);const before=ledger(x),owners=x.people.map(p=>p.employer),prisons=x.people.map(p=>p.imprisoner);choose(x,i);assert.deepEqual(notices,['wj_kaoke_duties.withdrawn']);assert.equal(ledger(x),before,'stale choice changes no resources/people/county');assert.deepEqual(x.people.map(p=>p.employer),owners);assert.deepEqual(x.people.map(p=>p.imprisoner),prisons);secondStale++;}
const commonStale=[x=>x.c.eligible=false,x=>x.c.days=1825,x=>x.c.vars.wj_kaoke_start++,x=>x.c.vars.wj_kaoke_window_epoch++,x=>x.c.top_liege={primary_title:{}},x=>x.county.holder={},x=>delete x.s.wj_kaoke_choice_epoch,x=>x.c.is_imprisoned=true,x=>delete x.s.wj_kaoke_duty_county,x=>delete x.s.wj_duty_official,x=>x.c.unavailable=true];
for(const id of secondIds)for(let i=0;i<(id===secondIds[1]?4:5);i++)for(const mutate of commonStale)unchanged(prepare(id),i,mutate);
for(const id of secondIds.slice(0,2))for(let i=0;i<(id===secondIds[1]?4:5);i++)for(const mutate of [x=>x.person.is_alive=false,x=>x.person.is_ruler=true,x=>x.person.is_imprisoned=true,x=>x.person.employer={},x=>x.person.location={},x=>x.person.vars.wj_duty_official={},x=>delete x.s.wj_duty_person,x=>x.person.flags=[],x=>delete x.person.vars.wj_duty_official])unchanged(prepare(id),i,mutate);
for(let i=0;i<4;i++)for(const mutate of [x=>delete x.s.wj_duty_other,x=>x.other.is_alive=false,x=>x.other.is_ruler=true,x=>x.other.is_imprisoned=true,x=>x.other.employer={},x=>x.other.vars.wj_duty_official={}])unchanged(prepare(secondIds[1]),i,mutate);
for(let i=0;i<5;i++)for(const mutate of [x=>x.county.title_province.rite='rite:chuwu',x=>delete x.s.wj_duty_ritual_open,x=>x.s.wj_duty_ritual_open=0])unchanged(prepare(secondIds[2]),i,mutate);
for(const[k,i,mutate]of [[0,0,x=>x.c.gold=99],[0,0,x=>x.person.gold=149],[0,2,x=>x.person.gold=179],[0,3,x=>x.c.gold=29],[0,3,x=>x.person.gold=89],[0,4,x=>x.c.gold=74],[0,4,x=>x.person.gold=99],[1,2,x=>x.other.gold=179],[1,3,x=>x.c.gold=29],[1,3,x=>x.other.gold=79],[2,0,x=>x.c.gold=99],[2,3,x=>x.c.gold=29]]){const x=prepare(secondIds[k]);mutate(x);assert(!engine.check(one(x.ev.children.filter(n=>n.key==='option')[i],'trigger').children,x.c,x.s));const before=ledger(x);choose(x,i);assert.equal(ledger(x),before);assert.deepEqual(notices,['wj_kaoke_duties.withdrawn']);}
for(const id of secondIds){const x=prepare(id);x.c.gold=0;assert(engine.check(one(x.ev.children.filter(n=>n.key==='option')[1],'trigger').children,x.c,x.s));choose(x,1);assert.equal(x.c.gold,0);assert.equal(x.c.vars.wj_kaoke_choice_points,0);}
for(const[n,low,high]of [[0,180,150],[9999,350,300]]){values.medium_gold_value=n;let x=prepare(secondIds[0]);assert.equal(x.person.gold,low);x=prepare(secondIds[1]);assert.equal(x.other.gold,high);}values.medium_gold_value=180;
for(const[i,roll]of [[0,0],[3,0],[4,0]]){const x=prepare(secondIds[2]);x.county.modifiers=[{id:'hd_hanfl_yinsi_modifier'}];choose(x,i,roll);assert(!x.county.modifiers.some(m=>m.id==='hd_hanfl_yinsi_modifier'));}
// The local rule does not change faith/rite or demolish actual temple holdings.
const ritual=events[secondIds[2]];assert(!walk(ritual).some(n=>['set_county_faith','set_county_rite','destroy_title','create_character'].includes(n.key)));assert.equal(one(one(ritual,'override_background'),'reference').value,'temple');
for(const id of secondIds)for(const mutate of [x=>x.c.is_ai=true,x=>x.c.titles=[],x=>x.c.unavailable=true]){const x=prepare(id);mutate(x);assert(!engine.check(one(x.ev,'trigger').children,x.c,x.s));}
const hanLoc=read('localization/simp_chinese/zz_hd_hanfl_l_simp_chinese.yml');for(const id of secondIds)for(const n of walk(events[id]))if(['name','title','desc'].includes(n.key)&&n.value?.startsWith('hd_hanfl.'))assert.equal(hanLoc.split(/\r?\n/).filter(l=>l.startsWith(' '+n.value+':')).length,1,n.value);
console.log('PASS: next three duties / '+secondCases.length+' production results, '+secondStale+' stale paths; real deficit spending/bribes, corrupt-talent recruitment, both prison types, paired patron custody guard, no-person ritual one-use token and Chu-Wu exemption. Native primitives are fixtures; ENGINE/UI: NOT RUN.');

// Batch three: actual mother/son, an existing own captive, and a paired coastal case.
const thirdIds=['hd_hanfl.1005','hd_hanfl.1006','hd_hanfl.1007'];
const thirdCases=[
 // scene, option, die, points, player gold/prestige/stress, county control/mod/years, XP/amount, merit, subject/other gold
 [0,0,0,20,970,1150,0,0,'WJ_duty_filial_grounded_modifier',3,'learning',250,0,180,30],
 [0,1,0,0,1000,1000,0,0,null,0,'learning',100,0,180,0],
 [0,2,0,10,1000,1000,0,0,'WJ_duty_filial_grounded_modifier',2,'stewardship',150,0,100,80],
 [0,3,0,10,980,1000,0,0,'WJ_duty_filial_grounded_modifier',3,'learning',300,100,120,60],
 [0,3,1,-10,980,925,20,0,null,0,'learning',100,0,180,0],
 [0,4,0,0,900,925,0,0,null,0,'learning',100,0,220,60],
 [1,0,0,20,940,1150,20,5,'wj_kaoke_duties_review_modifier',4,'learning',250,0,40,null],
 [1,1,0,0,1000,1000,0,5,'wj_kaoke_duties_review_modifier',2,'learning',100,0,0,null],
 [1,2,0,-20,1000,1000,0,-5,'hd_hanfl_kaoke_harsh_modifier',3,null,0,0,0,null],
 [1,3,0,10,970,1000,0,5,'wj_kaoke_duties_review_modifier',3,'learning',300,100,0,null],
 [1,3,1,-10,970,925,25,-5,null,0,'learning',100,0,0,null],
 [1,4,0,0,920,925,0,0,null,0,'learning',150,0,80,null],
 [2,0,0,20,900,1150,0,10,'hd_hanfl_kaoke_pearl_modifier',5,'stewardship',250,0,140,140],
 [2,1,0,0,1000,1000,0,0,'WJ_duty_pearl_rest_modifier',2,'stewardship',100,0,0,180],
 [2,2,0,-20,1180,1000,0,-10,'WJ_duty_pearl_depleted_modifier',3,null,0,0,0,0],
 [2,3,0,10,970,1000,0,5,'hd_hanfl_kaoke_pearl_modifier',3,'stewardship',300,100,60,120],
 [2,3,1,-10,970,925,25,0,'WJ_duty_pearl_stalled_modifier',2,'stewardship',100,0,0,180],
 [2,4,0,0,920,925,0,0,null,0,'stewardship',100,0,80,180],
];
for(const id of thirdIds){const x=prepare(id);for(const person of x.people){assert.equal(person.traits.filter(t=>traits[t].children.some(n=>n.key==='category'&&n.value==='personality')).length,3);assert(person.traits.every(t=>traits[t]));}if(id===thirdIds[0])assert.equal(x.person.mother,x.other);if(id===thirdIds[1]){assert(x.person.is_imprisoned&&x.person.imprisoner===x.c);assert(!engine.check([{key:'is_available_adult',op:'=',value:'yes'}],x.person,x.s),'native free availability rejects a prisoner');assert(engine.check([{key:'WJ_duty_prisoner_valid_trigger',op:'=',value:'yes'}],x.c,x.s));}}
for(const[k,i,roll,score,gold,prestige,stress,control,modifier,years,skill,xp,merit,personGold,otherGold]of thirdCases){
 const id=thirdIds[k],x=prepare(id),opt=x.ev.children.filter(n=>n.key==='option')[i];assert(engine.check(one(opt,'trigger').children,x.c,x.s));choose(x,i,roll);
 assert.deepEqual(notices,[id+'.'+(i===3?'d.'+(roll?'failure':'success'):'abce'[i===4?3:i]+'.result')]);assert.equal(x.c.vars.wj_kaoke_choice_points,score);assert.equal(x.c.vars.wj_kaoke_choice_count,1);assert.equal(x.c.gold,gold,id+' money');assert.equal(x.c.prestige,prestige);assert.equal(x.c.stress,stress);assert.equal(x.county.control||0,control);assert.equal(x.c.merit||0,merit);assert.equal(x.person.gold,personGold);if(x.other)assert.equal(x.other.gold,otherGold);
 assert.deepEqual(x.county.modifiers||[],modifier?[{id:modifier,years}]:[]);for(const key of ['martial','stewardship','diplomacy','learning'])assert.equal(x.c['add_'+key+'_lifestyle_xp']||0,key===skill?xp:0);
 for(const person of x.people){assert(person.is_alive);assert(!person.flags.includes('WJ_duty_subject'));assert(!Object.hasOwn(person.vars,'wj_duty_official'));if(i===4&&(k===0||person===x.person)){assert.equal(person.employer,x.c);assert(!person.pool);}else if(!person.is_imprisoned){assert(person.pool);assert.equal(person.location,x.county.title_province);}}
 if(k===0){assert.equal(x.person.mother,x.other);assert.equal(x.person.prestige||0,i===1?75:i===4||i===3&&roll?0:-75);}
 if(k===1){const held=i===1||i===2||i===3&&roll===1;assert.equal(x.person.is_imprisoned,Boolean(held));assert.equal(x.person.prisonType,held?(i===2?'dungeon':'house_arrest'):undefined);assert.equal(x.person.wounds||0,i===2?1:0);assert.equal(x.person.stress||0,i===1?10:i===2?40:i===3&&roll?20:0);if(!held)assert.deepEqual(x.c.consumedReasons,['consume_imprisonment_reasons','consume_execute_reasons']);}
 const settled=ledger(x);choose(x,i,roll);assert.deepEqual(notices,['wj_kaoke_duties.withdrawn']);assert.equal(ledger(x),settled,'third-batch replay cannot change money, custody, family or employment');
}
let thirdStale=0;
function thirdUnchanged(x,i,mutate){
 mutate(x);const captive=x.ev.key===thirdIds[1],mayRelease=captive&&x.s.wj_duty_person===x.person&&x.person.is_alive&&!x.person.is_ruler&&x.person.is_imprisoned&&x.person.imprisoner===x.c&&x.person.flags.includes('WJ_duty_subject')&&x.person.vars.wj_duty_official===x.c&&!engine.check([{key:'WJ_duty_prisoner_valid_trigger',op:'=',value:'yes'}],x.c,x.s);
 const before=JSON.parse(ledger(x)),owners=x.people.map(p=>p.employer),prisons=x.people.map(p=>p.imprisoner);choose(x,i);const after=JSON.parse(ledger(x));assert.deepEqual(notices,['wj_kaoke_duties.withdrawn']);
 if(mayRelease){assert(!x.person.is_imprisoned);for(const row of [before,after]){delete row.people[0].prison;delete row.people[0].prisonType;}}else assert.deepEqual(x.people.map(p=>p.imprisoner),prisons,'foreign custody/rulers/current valid captive must remain');
 assert.deepEqual(after,before,'stale case pays no money, grants no score, wound or county effect');assert.deepEqual(x.people.map(p=>p.employer),owners);thirdStale++;
}
for(const id of thirdIds)for(let i=0;i<5;i++)for(const mutate of commonStale)thirdUnchanged(prepare(id),i,mutate);
for(const id of thirdIds)for(let i=0;i<5;i++)for(const mutate of [x=>x.person.is_alive=false,x=>x.person.is_ruler=true,x=>x.person.vars.wj_duty_official={},x=>delete x.s.wj_duty_person,x=>x.person.flags=[]])thirdUnchanged(prepare(id),i,mutate);
for(const id of [thirdIds[0],thirdIds[2]])for(let i=0;i<5;i++)for(const mutate of [x=>delete x.s.wj_duty_other,x=>x.other.is_alive=false,x=>x.other.is_ruler=true,x=>x.other.is_imprisoned=true,x=>x.other.employer={},x=>x.other.location={},x=>x.other.vars.wj_duty_official={}])thirdUnchanged(prepare(id),i,mutate);
for(let i=0;i<5;i++)for(const mutate of [x=>x.person.imprisoner={},x=>{x.person.is_imprisoned=false;delete x.person.imprisoner;},x=>delete x.s.wj_duty_prison_case])thirdUnchanged(prepare(thirdIds[1]),i,mutate);
for(const[k,i,mutate]of [[0,0,x=>x.c.gold=29],[0,2,x=>x.person.gold=79],[0,3,x=>x.c.gold=19],[0,3,x=>x.person.gold=59],[0,4,x=>x.c.gold=99],[1,0,x=>x.c.gold=59],[1,3,x=>x.c.gold=29],[1,4,x=>x.c.gold=79],[2,0,x=>x.c.gold=99],[2,0,x=>x.other.gold=39],[2,2,x=>x.other.gold=179],[2,3,x=>x.c.gold=29],[2,3,x=>x.other.gold=59],[2,4,x=>x.c.gold=79]]){const x=prepare(thirdIds[k]);mutate(x);assert(!engine.check(one(x.ev.children.filter(n=>n.key==='option')[i],'trigger').children,x.c,x.s));thirdUnchanged(x,i,()=>{});}
for(const id of thirdIds){const x=prepare(id);x.c.gold=0;assert(engine.check(one(x.ev.children.filter(n=>n.key==='option')[1],'trigger').children,x.c,x.s));choose(x,1);assert.equal(x.c.gold,0);assert.equal(x.c.vars.wj_kaoke_choice_points,0);}
for(const duchy of ['d_hepu','d_hepu_jiaozhou','d_zhuya','d_jiaozhi','d_nanhai']){const x=prepare(thirdIds[2]);x.county.duchy='title:'+duchy;assert(engine.check(one(x.ev,'trigger').children,x.c,x.s));choose(x,1);assert.equal(x.c.vars.wj_kaoke_choice_count,1);}
for(let i=0;i<5;i++)for(const duchy of ['title:d_other',null]){const x=prepare(thirdIds[2]);x.county.duchy=duchy;assert(!engine.check(one(x.ev,'trigger').children,x.c,x.s));thirdUnchanged(x,i,()=>{});}
for(const[n,filial,pearl]of [[0,120,100],[9999,240,250]]){values.medium_gold_value=n;assert.equal(prepare(thirdIds[0]).person.gold,filial);assert.equal(prepare(thirdIds[2]).other.gold,pearl);}values.medium_gold_value=180;
for(const[k,i,trait,stress]of [[0,0,'compassionate',-15],[0,0,'greedy',15],[0,1,'compassionate',15],[0,2,'just',-15],[1,1,'compassionate',15],[1,2,'just',30],[1,2,'sadistic',-15],[2,2,'compassionate',30],[2,2,'greedy',-15]]){const x=prepare(thirdIds[k]);x.c.traits=[trait];choose(x,i);assert.equal(x.c.stress,stress);}
for(const i of [0,1,3]){const x=prepare(thirdIds[2]);x.county.modifiers=[{id:'WJ_duty_pearl_depleted_modifier',years:3}];choose(x,i);assert(!x.county.modifiers.some(m=>m.id==='WJ_duty_pearl_depleted_modifier'));}
for(const id of thirdIds){for(const mutate of [x=>x.c.is_ai=true,x=>x.c.titles=[],x=>x.c.unavailable=true]){const x=prepare(id);mutate(x);assert(!engine.check(one(x.ev,'trigger').children,x.c,x.s));}for(const n of walk(events[id]))if(['name','title','desc'].includes(n.key)&&n.value?.startsWith('hd_hanfl.'))assert.equal(hanLoc.split(/\r?\n/).filter(l=>l.startsWith(' '+n.value+':')).length,1,n.value);}
console.log('PASS: third three duties / '+thirdCases.length+' production outcomes, '+thirdStale+' stale/cost paths; actual mother relation and both recruitment, prisoner-specific validity/release/dungeon/wounds, five coastal regions, real transfers and replay guards. Native primitives are fixtures; ENGINE/UI: NOT RUN.');

// Fourth batch: scribe employment, distinct sentences, and the victim's actual payment.
const fourthIds=['hd_hanfl.1008','hd_hanfl.1009','hd_hanfl.1010'];
const fourthCases=[
 // scene, choice, die, points, gold/prestige/stress, control/mod/years, skill/XP/merit, primary/other gold
 [0,0,0,20,900,1150,15,10,'WJ_duty_clerk_ready_modifier',5,'stewardship',250,0,260,null],
 [0,1,0,0,1000,1000,0,-5,'WJ_duty_clerk_backlog_modifier',2,'learning',100,0,180,null],
 [0,2,0,-20,1180,1000,0,-5,'WJ_duty_private_favor_modifier',3,null,0,0,0,null],
 [0,3,0,10,970,1000,0,5,'WJ_duty_clerk_ready_modifier',3,'diplomacy',300,100,180,null],
 [0,3,1,-10,970,925,25,-5,'WJ_duty_clerk_backlog_modifier',2,'diplomacy',100,0,180,null],
 [0,4,0,0,940,925,0,0,null,0,'stewardship',100,0,240,null],
 [1,0,0,20,940,1150,20,10,'WJ_duty_measured_justice_modifier',5,'learning',250,0,0,0],
 [1,1,0,0,1000,1000,15,5,null,0,'learning',100,0,0,0],
 [1,2,0,-20,1000,1000,0,15,'hd_hanfl_kaoke_harsh_modifier',3,null,0,0,0,0],
 [1,3,0,10,970,1000,0,5,'WJ_duty_measured_justice_modifier',3,'learning',300,100,0,0],
 [1,3,1,-10,970,925,25,-5,null,0,'learning',100,0,0,0],
 [2,0,0,20,940,1150,0,10,'WJ_duty_measured_justice_modifier',5,'learning',250,0,180,60],
 [2,1,0,0,1000,1000,0,0,'WJ_duty_case_settlement_modifier',2,'diplomacy',100,0,80,100],
 [2,2,0,-20,1180,1000,0,-10,'WJ_duty_private_favor_modifier',3,null,0,0,0,0],
 [2,3,0,10,970,1000,0,5,'WJ_duty_measured_justice_modifier',3,'learning',300,100,100,80],
 [2,3,1,-10,970,925,25,-5,null,0,'learning',100,0,180,0],
 [2,4,0,0,1000,1000,0,5,null,0,'learning',100,0,180,0],
];
for(const id of fourthIds){const x=prepare(id);for(const p of x.people){assert.equal(p.traits.filter(t=>traits[t].children.some(n=>n.key==='category'&&n.value==='personality')).length,3);assert(p.traits.every(t=>traits[t]));}if(id===fourthIds[1]){assert(x.people.every(p=>p.is_imprisoned&&p.imprisoner===x.c));assert(!x.person.traits.includes('murderer'));assert(x.other.traits.includes('murderer'));}if(id===fourthIds[2])assert(x.person.is_imprisoned&&!x.other.is_imprisoned);}
for(const[k,i,roll,points,gold,prestige,stress,control,modifier,years,skill,xp,merit,personGold,otherGold]of fourthCases){
 const id=fourthIds[k],x=prepare(id),opt=x.ev.children.filter(n=>n.key==='option')[i];assert(engine.check(one(opt,'trigger').children,x.c,x.s));choose(x,i,roll);
 assert.deepEqual(notices,[id+'.'+(i===3?'d.'+(roll?'failure':'success'):'abce'[i===4?3:i]+'.result')]);assert.equal(x.c.vars.wj_kaoke_choice_count,1);assert.equal(x.c.vars.wj_kaoke_choice_points,points);assert.equal(x.c.gold,gold);assert.equal(x.c.prestige,prestige);assert.equal(x.c.stress,stress);assert.equal(x.county.control||0,control);assert.equal(x.c.merit||0,merit);assert.equal(x.person.gold,personGold);if(x.other)assert.equal(x.other.gold,otherGold);
 assert.deepEqual(x.county.modifiers||[],modifier?[{id:modifier,years}]:[]);for(const key of ['martial','stewardship','diplomacy','learning'])assert.equal(x.c['add_'+key+'_lifestyle_xp']||0,key===skill?xp:0);
 for(const p of x.people){assert(!p.flags.includes('WJ_duty_subject'));assert(!Object.hasOwn(p.vars,'wj_duty_official'));}
 if(k===0){const kept=i===0||i===2||i===4||i===3&&!roll;assert.equal(x.person.employer===x.c,Boolean(kept));assert.equal(Boolean(x.person.pool),!kept);assert(x.person.is_alive);assert(x.person.traits.includes('greedy'),'hire does not wash away the real flaw');}
 if(k===1){const released=i===0||i===3&&!roll,dead=i===2;for(const p of x.people){assert.equal(p.is_alive,!dead);if(dead){assert.equal(p.deathReason,'death_execution');assert.equal(p.killer,x.c);assert(!p.pool);}}assert.equal(x.person.is_imprisoned,!released&&!dead);assert.equal(x.other.is_imprisoned,!dead);if(!dead){assert.equal(x.person.prisonType,released?undefined:'house_arrest');assert.equal(x.other.prisonType,released?'dungeon':'house_arrest');}assert.equal(x.c.dread||0,dead?20:0);if(released)assert(x.person.pool);}
 if(k===2){const released=i===1||i===2;assert.equal(x.person.is_imprisoned,!released);assert.equal(x.person.prisonType,released?undefined:i===0||i===3&&!roll?'dungeon':'house_arrest');assert(x.other.pool&&x.other.is_alive);assert.equal(x.c.gold+x.person.gold+x.other.gold,1180-(i===3?30:0),'compensation and bribes use real source money');assert.equal(x.other.stress||0,i===2?35:i===3&&roll?25:i===4?15:0);}
 const settled=ledger(x);choose(x,i,roll);assert.deepEqual(notices,['wj_kaoke_duties.withdrawn']);assert.equal(ledger(x),settled,'no second payment, execution, recruitment or verdict');
}
let fourthStale=0;
function fourthUnchanged(x,i,mutate){
 mutate(x);const judicial=x.ev.key!==fourthIds[0],valid=judicial&&engine.check([{key:x.ev.key===fourthIds[1]?'WJ_duty_sentence_valid_trigger':'WJ_duty_plea_valid_trigger',op:'=',value:'yes'}],x.c,x.s);
 const cleanup=x.people.map(p=>judicial&&!valid&&[x.s.wj_duty_person,x.s.wj_duty_other].includes(p)&&p.is_alive&&p.is_adult&&!p.is_ruler&&p.is_imprisoned&&p.imprisoner===x.c&&p.flags.includes('WJ_duty_subject')&&p.vars.wj_duty_official===x.c);
 const before=JSON.parse(ledger(x)),owners=x.people.map(p=>p.employer),prisons=x.people.map(p=>p.imprisoner),dread=x.c.dread;choose(x,i);const after=JSON.parse(ledger(x));assert.deepEqual(notices,['wj_kaoke_duties.withdrawn']);
 for(let j=0;j<x.people.length;j++){if(cleanup[j]){assert(!x.people[j].is_imprisoned);for(const snapshot of [before,after]){delete snapshot.people[j].prison;delete snapshot.people[j].prisonType;}}else assert.equal(x.people[j].imprisoner,prisons[j],'no foreign prisoner or new ruler is released');}
 assert.deepEqual(after,before,'invalid judicial case changes no money, life, wounds, score or county');assert.deepEqual(x.people.map(p=>p.employer),owners);assert.equal(x.c.dread,dread);fourthStale++;
}
for(const id of fourthIds)for(let i=0;i<(id===fourthIds[1]?4:5);i++)for(const mutate of commonStale)fourthUnchanged(prepare(id),i,mutate);
for(const id of fourthIds)for(let i=0;i<(id===fourthIds[1]?4:5);i++)for(const mutate of [x=>x.person.is_alive=false,x=>x.person.is_ruler=true,x=>x.person.vars.wj_duty_official={},x=>delete x.s.wj_duty_person,x=>x.person.flags=[]])fourthUnchanged(prepare(id),i,mutate);
for(const id of fourthIds.slice(1))for(let i=0;i<(id===fourthIds[1]?4:5);i++)for(const mutate of [x=>delete x.s.wj_duty_other,x=>x.other.is_alive=false,x=>x.other.is_ruler=true,x=>x.other.vars.wj_duty_official={},x=>x.other.flags=[],x=>x.person.imprisoner={},x=>{x.person.is_imprisoned=false;delete x.person.imprisoner;},x=>delete x.s.wj_duty_prison_case])fourthUnchanged(prepare(id),i,mutate);
for(let i=0;i<4;i++)for(const mutate of [x=>x.other.imprisoner={},x=>{x.other.is_imprisoned=false;delete x.other.imprisoner;},x=>delete x.s.wj_duty_sentence_case])fourthUnchanged(prepare(fourthIds[1]),i,mutate);
for(let i=0;i<5;i++)for(const mutate of [x=>x.other.is_imprisoned=true,x=>x.other.employer={},x=>x.other.location={},x=>delete x.s.wj_duty_plea_case])fourthUnchanged(prepare(fourthIds[2]),i,mutate);
for(let i=0;i<5;i++)for(const mutate of [x=>x.person.is_imprisoned=true,x=>x.person.employer={},x=>x.person.location={}])fourthUnchanged(prepare(fourthIds[0]),i,mutate);
for(const[k,i,mutate]of [[0,0,x=>x.c.gold=99],[0,2,x=>x.person.gold=179],[0,3,x=>x.c.gold=29],[0,4,x=>x.c.gold=59],[1,0,x=>x.c.gold=59],[1,3,x=>x.c.gold=29],[2,0,x=>x.c.gold=59],[2,1,x=>x.person.gold=99],[2,2,x=>x.person.gold=179],[2,3,x=>x.c.gold=29],[2,3,x=>x.person.gold=79]]){const x=prepare(fourthIds[k]);mutate(x);assert(!engine.check(one(x.ev.children.filter(n=>n.key==='option')[i],'trigger').children,x.c,x.s));fourthUnchanged(x,i,()=>{});}
for(const[k,i]of [[0,1],[1,1],[2,4]]){const x=prepare(fourthIds[k]);x.c.gold=0;x.person.gold=0;assert(engine.check(one(x.ev.children.filter(n=>n.key==='option')[i],'trigger').children,x.c,x.s));choose(x,i);assert.equal(x.c.gold,0);assert.equal(x.c.vars.wj_kaoke_choice_points,0);}
for(const[n,clerk,plea]of [[0,80,120],[9999,180,300]]){values.medium_gold_value=n;assert.equal(prepare(fourthIds[0]).person.gold,clerk);assert.equal(prepare(fourthIds[2]).person.gold,plea);}values.medium_gold_value=180;
for(const[k,i,trait,stress]of [[0,1,'diligent',15],[0,2,'honest',30],[0,2,'greedy',-15],[1,2,'compassionate',60],[1,2,'just',45],[1,2,'sadistic',-20],[2,0,'compassionate',30],[2,0,'just',-15],[2,1,'just',15],[2,2,'greedy',-15]]){const x=prepare(fourthIds[k]);x.c.traits=[trait];choose(x,i);assert.equal(x.c.stress,stress);}
for(const id of fourthIds){for(const mutate of [x=>x.c.is_ai=true,x=>x.c.titles=[],x=>x.c.unavailable=true]){const x=prepare(id);mutate(x);assert(!engine.check(one(x.ev,'trigger').children,x.c,x.s));}for(const n of walk(events[id]))if(['name','title','desc'].includes(n.key)&&n.value?.startsWith('hd_hanfl.'))assert.equal(hanLoc.split(/\r?\n/).filter(l=>l.startsWith(' '+n.value+':')).length,1,n.value);}
console.log('PASS: fourth three duties / '+fourthCases.length+' production outcomes, '+fourthStale+' stale/cost paths; actual ordinary employment, two-prisoner sentences/executions, victim compensation, both custody kinds, foreign-custody protection and repeat guards. Native primitives are fixtures; ENGINE/UI: NOT RUN.');

// Last annual duty: current crisis, actual household expenditure and private surcharge.
const lastId='hd_hanfl.1011',lastCases=[
 [0,0,20,800,300,1150,20,10,'hd_hanfl_juanmian_modifier',3,'stewardship',250,0],
 [1,0,0,1000,100,1000,0,-10,'wj_kaoke_duties_exactions_modifier',3,'stewardship',100,0],
 [2,0,-20,1060,40,1000,0,-15,'wj_kaoke_duties_exactions_modifier',5,null,0,0],
 [3,0,10,870,200,1075,0,5,'hd_hanfl_juanmian_modifier',2,'learning',300,100],
 [3,1,-10,970,100,1000,25,-10,'wj_kaoke_duties_exactions_modifier',3,'learning',100,0],
 [4,0,0,1000,300,850,30,-5,'hd_hanfl_juanmian_modifier',1,'learning',100,75],
];
for(const[i,roll,points,gold,personGold,prestige,stress,control,modifier,years,skill,xp,merit]of lastCases){const x=prepare(lastId);assert(engine.check(one(x.ev.children.filter(n=>n.key==='option')[i],'trigger').children,x.c,x.s));choose(x,i,roll);assert.equal(x.c.gold,gold);assert.equal(x.person.gold,personGold);assert.equal(x.c.prestige,prestige);assert.equal(x.c.stress,stress);assert.equal(x.c.vars.wj_kaoke_choice_points,points);assert.equal(x.c.vars.wj_kaoke_choice_count,1);assert.equal(x.county.control,control);assert.deepEqual(x.county.modifiers,[{id:modifier,years}]);assert.equal(x.c.merit||0,merit);for(const s of ['learning','stewardship','diplomacy','martial'])assert.equal(x.c['add_'+s+'_lifestyle_xp']||0,s===skill?xp:0);assert(x.person.is_alive&&x.person.pool&&!x.person.is_imprisoned);assert.deepEqual(notices,[lastId+'.'+(i===3?'d.'+(roll?'failure':'success'):'abce'[i===4?3:i]+'.result')]);const settled=ledger(x);choose(x,i,roll);assert.equal(ledger(x),settled);assert.deepEqual(notices,['wj_kaoke_duties.withdrawn']);}
let lastStale=0;
for(let i=0;i<5;i++)for(const mutate of [...commonStale,x=>x.person.is_alive=false,x=>x.person.is_ruler=true,x=>x.person.is_imprisoned=true,x=>x.person.employer={},x=>x.person.location={},x=>x.person.vars.wj_duty_official={},x=>delete x.s.wj_duty_person,x=>x.person.flags=[],x=>x.c['situation:dynastic_cycle'].phase='situation_dynastic_cycle_phase_stability_advancement']){const x=prepare(lastId);mutate(x);const before=ledger(x);choose(x,i);assert.equal(ledger(x),before);assert.deepEqual(notices,['wj_kaoke_duties.withdrawn']);lastStale++;}
for(const[i,mutate]of [[0,x=>x.c.gold=199],[1,x=>x.person.gold=199],[2,x=>x.person.gold=259],[3,x=>x.c.gold=129],[3,x=>x.person.gold=199]]){const x=prepare(lastId);mutate(x);assert(!engine.check(one(x.ev.children.filter(n=>n.key==='option')[i],'trigger').children,x.c,x.s));const before=ledger(x);choose(x,i);assert.equal(ledger(x),before);lastStale++;}
for(const phase of ['instability','hd_collapse','chaos','stability_advancement']){const x=prepare(lastId);x.c['situation:dynastic_cycle'].phase='situation_dynastic_cycle_phase_'+phase;assert.equal(engine.check(one(x.ev,'trigger').children,x.c,x.s),['instability','hd_collapse'].includes(phase));}
{const x=prepare(lastId);x.c.gold=0;x.person.gold=0;choose(x,4);assert.equal(x.c.gold,0);assert.equal(x.person.gold,0);assert.equal(x.c.vars.wj_kaoke_choice_count,1);assert.equal(x.c.prestige,850);}
for(const[n,expected]of [[0,300],[9999,450]]){values.medium_gold_value=n;assert.equal(prepare(lastId).person.gold,expected);}values.medium_gold_value=180;
{const x=prepare(lastId);assert.equal(x.person.traits.filter(t=>traits[t].children.some(n=>n.key==='category'&&n.value==='personality')).length,3);for(const n of walk(events[lastId]))if(['name','title','desc'].includes(n.key)&&n.value?.startsWith('hd_hanfl.'))assert.equal(hanLoc.split(/\r?\n/).filter(l=>l.startsWith(' '+n.value+':')).length,1);}
const annual=one(defs('common/on_action/WJ_kaoke_duties_on_actions.txt').WJ_kaoke_duties_yearly_dispatch,'random_events').children.map(n=>n.value).sort();assert.deepEqual(annual,[...ids,...secondIds,...thirdIds,...fourthIds,'hd_hanfl.1003',lastId,'hd_hanfl.1021','hd_hanfl.1022','hd_hanfl.1023','hd_hanfl.1024',...Array.from({length:5},(_,i)=>'hd_hanfl.'+(1025+i))].sort(),'actual annual pool includes the new party-conflict sample');
console.log('PASS: final duty / 6 production outcomes, '+lastStale+' stale/cost paths; current crisis, household levy/surcharge, genuine private cost, no-purse refusal, pool and replay. Original 14 annual IDs covered; ENGINE/UI: NOT RUN.');

// One hermit sample; real production immediate and actor lifecycle, same native fixtures.
function school(){created=[];notices=[];const c={is_alive:true,is_adult:true,is_ruler:true,is_ai:false,is_imprisoned:false,is_incapable:false,traits:['WJ_yangwang_trait'],vars:{},flags:[],gold:1000,prestige:1000,stress:0,learning:15};const county={title_province:{culture:{},faith:{},rite:'rite:other'}};c.location={county};const x={c,county,s:{root:c},ev:events['WJ_yinshi.3007']};assert(engine.check(one(x.ev,'trigger').children,c,x.s));engine.execute(one(x.ev,'immediate').children,c,x.s);x.person=x.s.wj_duty_person;x.people=[...created];assert.equal(created.length,1);assert.equal(c.gold,1000);assert(c.flags.includes('wj_yinshi_ev_3007'));assert.equal(x.person.traits.filter(t=>traits[t].children.some(n=>n.key==='category'&&n.value==='personality')).length,3);assert.equal(one(one(one(x.ev,'immediate'),'add_character_flag'),'years').value,'10');return x;}
const schoolCases=[[0,0,1000,50,150,13,'WJ_yinshi_local_accord_modifier',2,0],[1,0,920,150,300,14,'WJ_yinshi_local_modifier',5,20],[1,1,920,0,100,12,null,0,20],[2,0,980,0,200,13,null,0,20],[3,0,940,100,150,13,'WJ_yinshi_local_modifier',3,60],[4,0,1000,0,0,12,null,0,0]];
for(const[i,roll,gold,merit,xp,learning,mod,years,wages]of schoolCases){const x=school();assert(engine.check(one(x.ev.children.filter(n=>n.key==='option')[i],'trigger').children,x.c,x.s));choose(x,i,roll);assert.equal(x.c.gold,gold);assert.equal(x.c.merit||0,merit);assert.equal(x.c.add_learning_lifestyle_xp||0,xp);assert.equal(x.person.learning,learning);assert.equal(x.person.gold,wages);assert(x.person.is_alive);assert.equal(Boolean(x.person.pool),i!==2&&i!==3);assert.equal(x.person.employer===x.c,i===2||i===3);assert.deepEqual(x.county.modifiers||[],mod?[{id:mod,years}]:[]);assert.equal(notices.length,1);const settled=JSON.stringify([ledger(x),x.person.learning]);choose(x,i,roll);assert.equal(JSON.stringify([ledger(x),x.person.learning]),settled);assert.deepEqual(notices,['WJ_yinshi_scene_lapsed']);}
let schoolStale=0;for(let i=0;i<5;i++)for(const mutate of [x=>x.c.traits=[],x=>x.c.location={county:{}},x=>x.person.is_alive=false,x=>x.person.is_ruler=true,x=>x.person.is_imprisoned=true,x=>x.person.location={},x=>x.person.employer={},x=>delete x.s.wj_duty_person,x=>x.person.vars.wj_duty_official={},x=>x.person.flags=[]]){const x=school();mutate(x);const before=ledger(x);choose(x,i);assert.equal(ledger(x),before);assert.deepEqual(notices,['WJ_yinshi_scene_lapsed']);schoolStale++;}
for(const[i,gold]of [[1,79],[2,19],[3,59]]){const x=school();x.c.gold=gold;const before=ledger(x);choose(x,i);assert.equal(ledger(x),before);} {const x=school();x.c.learning=11;choose(x,3);assert.equal(x.c.gold,1000);}for(const n of [0,10,30]){const x=school();x.c.learning=n;assert.equal(engine.number(values.WJ_yinshi_chance_learning_value,x.c,x.s),Math.min(85,40+n*3));}console.log('PASS: school sample / 6 outcomes, '+schoolStale+' stale paths, fees on both risk branches, actual learner skill/wages, native pool and replay. ENGINE/UI: NOT RUN.');

// Revised three examples: explicit people, public/private stakes and an actual remote sponsor.
const extraIds=['hd_hanfl.1021','hd_hanfl.1022','hd_hanfl.1023'];
function wuxun(x){x.c.top_liege.vars.hd_party_court=x.c.top_liege;Object.assign(x.c.vars,{hd_party_my_court:x.c.top_liege,hd_party_my_group:'flag:wuxun',hd_party_my_stance:'flag:jinqu'});}
function prepareExtra(k,i){const x=prepare(extraIds[k]);if(k===0&&i===0)x.c['situation:dynastic_cycle'].phase='situation_dynastic_cycle_phase_hd_recovery';if(k===0&&i===2)wuxun(x);if(k===1&&i===2)x.c['situation:dynastic_cycle']={phase:'situation_dynastic_cycle_phase_stability_advancement'};if(k===2&&i===0){x.c.vars.hd_party_my_group='flag:shizu';x.s.wj_duty_sponsor.vars.hd_party_my_group='flag:shizu';x.c.top_liege.vars.hd_party_shizu_leader=x.s.wj_duty_sponsor;}return x;}
const newCases=[
 [0,0,0,900,20,1150,100,null],[0,1,0,970,0,1000,30,null],[0,2,0,970,10,1000,0,null],[0,2,1,970,-10,925,0,null],[0,3,0,1000,0,1000,0,null],[0,4,0,920,0,925,80,null],
 [2,0,0,960,0,1000,160,null],[2,1,0,970,20,1150,60,null],[2,1,1,970,-10,900,180,null],[2,2,0,1000,10,1000,80,null],[2,3,0,1000,0,925,180,null]];
for(const[k,i,roll,gold,points,prestige,ownGold,otherGold]of newCases){const x=prepareExtra(k,i);assert(engine.check(one(x.ev.children.filter(n=>n.key==='option')[i],'trigger').children,x.c,x.s));choose(x,i,roll);assert.equal(x.c.gold,gold);assert.equal(x.c.vars.wj_kaoke_choice_points,points);assert.equal(x.c.vars.wj_kaoke_choice_count,1);assert.equal(x.c.prestige,prestige);assert.equal(x.person.gold,ownGold);if(x.other)assert.equal(x.other.gold,otherGold);assert(x.people.every(p=>p.is_alive));assert.equal(notices.length,1);if(k===0&&i===4)assert.equal(x.person.employer,x.c);if(k===1&&i===0)assert.equal(x.other.employer,x.c);if(k===2&&i===0)assert.equal(x.person.employer,x.c);if(k===0&&i===2&&roll)assert.equal(x.person.wounds,1);for(const p of x.people)assert(!p.flags.includes('WJ_duty_subject'));const settled=ledger(x),social=x.s.wj_duty_sponsor?.opinions?.length;choose(x,i,roll);assert.equal(ledger(x),settled);assert.equal(x.s.wj_duty_sponsor?.opinions?.length,social);assert.deepEqual(notices,['wj_kaoke_duties.withdrawn']);}
let revisedStale=0;for(const id of extraIds.filter(id=>id!=='hd_hanfl.1022'))for(let i=0;i<(id===extraIds[2]?4:5);i++)for(const mutate of [...commonStale,x=>x.person.is_alive=false,x=>x.person.is_ruler=true,x=>x.person.is_imprisoned=true,x=>x.person.location={},x=>x.person.employer={},x=>delete x.s.wj_duty_person]){const x=prepare(id);mutate(x);const before=ledger(x);choose(x,i);assert.equal(ledger(x),before);assert.equal(x.c.vars.wj_kaoke_choice_count,0);assert.deepEqual(notices,['wj_kaoke_duties.withdrawn']);revisedStale++;}
for(const stance of ['jinqu','shoujiu','zunwang']){let x=prepare(extraIds[2]);x.c.vars.hd_party_my_stance='flag:'+stance;choose(x,1,0);assert.equal(x.s.wj_duty_sponsor.opinions[0].value,stance==='jinqu'?20:stance==='shoujiu'?-35:-10);x=prepare(extraIds[2]);x.c.vars.hd_party_my_stance='flag:'+stance;choose(x,2);assert.equal(x.s.wj_duty_sponsor.opinions[0].value,stance==='jinqu'?-10:stance==='shoujiu'?25:10);}
for(const mutate of [x=>x.s.wj_duty_sponsor.is_alive=false,x=>x.c.top_liege.vars.hd_party_shizu_leader={},x=>delete x.c.vars.hd_party_my_court,x=>x.c.vars.hd_party_my_group='flag:wuxun']){const x=prepareExtra(2,0);mutate(x);choose(x,0);assert.equal(x.c.gold,1000);assert.equal(x.c.vars.wj_kaoke_choice_count,0);revisedStale++;}
for(const[k,i,gold]of [[0,0,99],[0,1,29],[0,2,29],[0,4,79],[2,0,39],[2,1,29]]){const x=prepareExtra(k,i);x.c.gold=gold;choose(x,i);assert.equal(x.c.gold,gold);assert.equal(x.c.vars.wj_kaoke_choice_count,0);}
for(const[k,i]of [[0,3],[2,3]]){const x=prepare(extraIds[k]);x.c.gold=0;choose(x,i);assert.equal(x.c.gold,0);assert.equal(x.c.vars.wj_kaoke_choice_count,1);}
for(const id of ['hd_hanfl.1011']){const x=prepare(id);delete x.c['situation:dynastic_cycle'];assert(!engine.check(one(x.ev,'trigger').children,x.c,x.s));}
console.log('PASS: revised examples / '+newCases.length+' production outcomes, '+revisedStale+' stale cases, actual participants/payments/injury/recruitment, real remote sponsor and stance-dependent opinions, no identity-as-stance, no replay. ENGINE/UI NOT RUN.');

const detail=[['WJ_duty_restored_well_modifier',5,'stewardship',250],['WJ_duty_water_relay_modifier',2,'martial',150],['WJ_duty_restored_well_modifier',3,'stewardship',300],['WJ_duty_failed_well_modifier',2,'stewardship',100],[null,0,'learning',100],[null,0,'stewardship',100],['hd_hanfl_kaoke_clean_modifier',3,'stewardship',200],['WJ_duty_records_preserved_modifier',5,'stewardship',300],[null,0,'stewardship',100],['hd_hanfl_kaoke_clean_modifier',3,null,0],[null,0,null,0]];
for(let j=0;j<newCases.length;j++){const[k,i,roll]=newCases[j],x=prepareExtra(k,i);for(const person of x.people){assert.equal(person.traits.filter(t=>traits[t].children.some(n=>n.key==='category'&&n.value==='personality')).length,3);assert(person.traits.every(t=>traits[t]));}choose(x,i,roll);const[m,y,skill,xp]=detail[j];assert.deepEqual(x.county.modifiers||[],m?[{id:m,years:y}]:[]);for(const key of ['martial','stewardship','intrigue','learning'])assert.equal(x.c['add_'+key+'_lifestyle_xp']||0,key===skill?xp:0);}

// One event mixes per-option phases and party membership. The common entry is not phase-gated.
for(const phase of ['hd_recovery','hd_collapse','stability_advancement',null])for(const member of [false,true])for(let i=0;i<5;i++){
 const x=prepare(extraIds[0]);if(phase)x.c['situation:dynastic_cycle'].phase='situation_dynastic_cycle_phase_'+phase;else delete x.c['situation:dynastic_cycle'];if(member)wuxun(x);
 assert(engine.check(one(x.ev,'trigger').children,x.c,x.s),'1021 entry remains open');
 const expected=i===0?phase==='hd_recovery':i===1?phase==='hd_collapse':i===2?member:true;
 assert.equal(engine.check(one(x.ev.children.filter(n=>n.key==='option')[i],'trigger').children,x.c,x.s),expected,JSON.stringify({phase,member,i}));
 const before=ledger(x);choose(x,i);if(expected)assert.equal(x.c.vars.wj_kaoke_choice_count,1);else{assert.equal(ledger(x),before);assert.deepEqual(notices,['wj_kaoke_duties.withdrawn']);}
}
for(const mutate of [x=>delete x.c.vars.hd_party_my_court,x=>delete x.c.vars.hd_party_my_stance,x=>x.c.vars.hd_party_my_group='flag:hanmen',x=>x.c.top_liege={primary_title:x.emperor.primary_title},x=>x.c.top_liege.is_alive=false,x=>delete x.c.top_liege.vars.hd_party_court]){
 const x=prepareExtra(0,2);mutate(x);assert(!engine.check(one(x.ev.children.filter(n=>n.key==='option')[2],'trigger').children,x.c,x.s));const before=ledger(x);choose(x,2);assert.equal(ledger(x),before);
}
for(const [i,phase]of [[0,'hd_recovery'],[1,'hd_collapse']]){const x=prepareExtra(0,i);assert.equal(x.c['situation:dynastic_cycle'].phase,'situation_dynastic_cycle_phase_'+phase);x.c['situation:dynastic_cycle'].phase='situation_dynastic_cycle_phase_stability_advancement';const before=ledger(x);choose(x,i);assert.equal(ledger(x),before,'execution rechecks changed phase');}
for(const k of [2]){const i=k===1?3:0,x=prepareExtra(k,i);delete x.s.wj_duty_sponsor;assert(!engine.check(one(x.ev.children.filter(n=>n.key==='option')[i],'trigger').children,x.c,x.s));const before=ledger(x);choose(x,i);assert.equal(ledger(x),before,'no missing-sponsor reward or payment');}
for(const sponsor of [false,true]){const x=prepare(extraIds[2]);if(!sponsor)delete x.s.wj_duty_sponsor;const visible=one(x.ev,'desc').children.filter(n=>n.key==='triggered_desc'&&engine.check(one(n,'trigger').children,x.c,x.s));assert.equal(visible.length,1);assert.equal(one(visible[0],'desc').value,sponsor?'hd_hanfl.1023.desc':'hd_hanfl.1023.no_sponsor_desc');}
console.log('PASS: 1021 mixed phase/party choice matrix, universal fallback, stale membership/phase and missing sponsor guards. Tooltip rendering: NOT RUN.');

// Political links have different gates; losing a sponsor cannot prevent ordinary accounting/refusal.
for(const group of [null,'shizu','hanmen','wuxun'])for(const sponsor of [false,true])for(let i=0;i<4;i++){
 const x=prepare(extraIds[2]),person=x.s.wj_duty_sponsor;
 if(group){x.c.vars.hd_party_my_group='flag:'+group;person.vars.hd_party_my_group='flag:'+group;x.c.top_liege.vars['hd_party_'+group+'_leader']=person;}else{delete x.c.vars.hd_party_my_group;delete x.c.vars.hd_party_my_court;}
 if(!sponsor)delete x.s.wj_duty_sponsor;
 assert(engine.check(one(x.ev,'trigger').children,x.c,x.s),'1023 ordinary accounting entry does not need membership');
 const allowed=i===0?group==='shizu'&&sponsor:i===2?group==='hanmen':true;
 assert.equal(engine.check(one(x.ev.children.filter(n=>n.key==='option')[i],'trigger').children,x.c,x.s),allowed,JSON.stringify({group,sponsor,i}));
 const before=ledger(x);choose(x,i);if(allowed)assert.equal(x.c.vars.wj_kaoke_choice_count,1);else{assert.equal(ledger(x),before);assert.deepEqual(notices,['wj_kaoke_duties.withdrawn']);}
 if(!sponsor||!['shizu','hanmen'].includes(group))assert.equal(person.opinions,undefined,'no relationship effect to an unavailable or unrelated leader');
}
for(const i of [1,3])for(const mutate of [x=>delete x.s.wj_duty_sponsor,x=>x.s.wj_duty_sponsor.is_alive=false,x=>delete x.c.vars.hd_party_my_court]){const x=prepare(extraIds[2]),sponsor=x.s.wj_duty_sponsor;mutate(x);choose(x,i,i===1?1:0);assert.equal(x.c.vars.wj_kaoke_choice_count,1);assert.equal(sponsor.opinions,undefined);}
for(const i of [0,2]){const x=prepareExtra(2,i);delete x.c.vars.hd_party_my_stance;const before=ledger(x);choose(x,i);assert.equal(ledger(x),before,'identity-specific actions still need a current membership');}
console.log('PASS: distinct Shizu/Hanmen choices, no-party/no-sponsor accounting and refusal, valid-only relationship effects, retired 1022 record checks replaced by drill checks below. ENGINE/UI: NOT RUN.');

// Three hermit scenes use this same creation/payment/receipt fixture, not a parallel runner.
const hermitIds=['WJ_yinshi.1001','WJ_yinshi.3003','WJ_yinshi.4004'];
function hermit(k,i,opts={}){
 created=[];notices=[];
 const court={is_alive:true,vars:{},courtiers:[]};court.vars.hd_party_court=court;
 const c={is_alive:true,is_adult:true,is_ai:false,is_ruler:true,is_imprisoned:false,is_incapable:false,traits:['WJ_yangwang_trait','diligent'],flags:[],vars:{},gold:1000,prestige:1000,stress:0,learning:15,diplomacy:15,martial:15,stewardship:15,top_liege:court,liege:court,friends:[],family:[],courtiers:[]};
 const county={holder:{},title_province:{culture:{},faith:{},rite:'rite:other'}};c.location={county};
 const friend={is_alive:true,is_adult:true,is_ai:false,is_ruler:true,is_imprisoned:false,is_incapable:false,location:{},top_liege:court,traits:[],flags:[],vars:{},gold:200,friends:[]};
 const s={root:c,...(k===2&&!opts.noScope?{wj_yinshi_friend:friend}:{})},ev=events[hermitIds[k]],x={c,county,s,ev,friend,people:[],court};
 if(k===1&&i===2)wuxun(x);if(k===1&&i===3)c['situation:dynastic_cycle']={phase:'situation_dynastic_cycle_phase_hd_collapse'};
 if(opts.findFriend)c.friends=[friend];
 if(!opts.noScope)assert(engine.check(one(ev,'trigger').children,c,s));
 engine.execute(one(ev,'immediate').children,c,s);x.person=s.wj_duty_person;x.other=s.wj_duty_other;x.people=[...created];
 assert.equal(created.length,k===0?1:k===1?2:0);assert.equal(c.gold,1000);assert.equal(c.prestige,1000);assert.equal(c.merit,undefined);
 assert.equal(one(one(one(ev,'immediate'),'add_character_flag'),'years').value,'10');
 for(const p of x.people){assert.equal(p.location,c.location);assert.equal(p.culture,county.title_province.culture);assert.equal(p.traits.filter(t=>traits[t].children.some(n=>n.key==='category'&&n.value==='personality')).length,3);assert(p.traits.every(t=>traits[t]));}
 return x;
}
function hermitLedger(x){return JSON.stringify({base:JSON.parse(ledger(x)),learning:x.people.map(p=>p.learning),friendGold:x.friend.gold,friendXP:x.friend.add_learning_lifestyle_xp,friendOpinion:x.friend.opinions?.map(o=>o.value),ownOpinion:x.c.opinions?.map(o=>o.value),friendship:(x.c.friends||[]).includes(x.friend)});}
const hermitCases=[
 // Scene, choice, dice, gold, merit, prestige, stress, XP type/amount, actor gold, actor learning, counterpart opinion, hire.
 [0,0,0,1000,0,1000,-5,'learning',200,0,16,10,false],
 [0,1,0,960,150,1000,0,'learning',350,20,17,35,false],
 [0,1,1,960,0,925,20,'learning',150,20,15,-15,false],
 [0,2,0,920,75,1000,20,'learning',400,80,16,40,true],
 [1,0,0,1000,25,1000,0,'diplomacy',100,0,null,10,false],
 [1,1,0,960,100,1000,0,'diplomacy',200,40,null,25,false],
 [1,2,0,980,125,1000,0,'martial',250,20,null,30,false],
 [1,2,1,980,0,925,25,'martial',100,20,null,-25,false],
 [1,3,0,940,150,1000,20,'stewardship',150,40,null,20,true],
 [1,4,0,1000,75,1000,15,'diplomacy',100,0,null,-10,false],
 [2,0,0,1000,0,1000,-15,null,0,200,null,20,false],
 [2,1,0,980,0,1000,0,'learning',350,200,null,35,false],
 [2,1,[0,0],980,0,1000,0,'learning',350,200,null,35,false],
 [2,1,[0,1],980,0,1000,0,'learning',350,200,null,35,false],
 [2,1,1,980,0,1000,20,'diplomacy',100,200,null,-20,false],
 [2,2,0,970,0,1000,0,'learning',250,220,null,30,false],
 [2,3,0,1000,0,1050,15,'learning',100,200,null,-25,false]
];
for(const[k,i,roll,gold,merit,prestige,stress,skill,xp,personGold,learning,opinion,kept]of hermitCases){
 const x=hermit(k,i);if(Array.isArray(roll))x.c.canBefriend=true;
 assert(engine.check(one(x.ev.children.filter(n=>n.key==='option')[i],'trigger').children,x.c,x.s));choose(x,i,roll);
 assert.equal(x.c.gold,gold);assert.equal(x.c.merit||0,merit);assert.equal(x.c.prestige,prestige);assert.equal(x.c.stress,stress);
 for(const key of ['learning','stewardship','diplomacy','martial'])assert.equal(x.c['add_'+key+'_lifestyle_xp']||0,key===skill?xp:0);
 assert.equal(x.county.modifiers,undefined,'private scholarship or one crossing cannot develop a county');
 assert.equal(x.s.receipts.filter(n=>n.recipient===x.c).length,1);
 if(k===2){assert.equal(x.friend.gold,personGold);assert.equal(x.friend.opinions.length,1);assert.equal(x.friend.opinions[0].value,opinion);assert.equal(x.friend.opinions[0].target,x.c);assert.equal(x.c.opinions.length,1);assert.equal(x.c.opinions[0].target,x.friend);assert.equal(x.c.opinions[0].value,i===3||i===1&&roll===1?-10:15);assert.equal(x.friend.add_learning_lifestyle_xp||0,i===0?100:i===1&&roll!==1?200:i===2?150:0);assert.equal(x.s.receipts.filter(n=>n.recipient===x.friend).length,1,'one display-only counterpart receipt');assert.equal((x.c.friends||[]).includes(x.friend),Array.isArray(roll)&&roll[1]===0);assert.equal((x.friend.friends||[]).includes(x.c),Array.isArray(roll)&&roll[1]===0);}
 else{assert.equal(x.person.gold,personGold);assert.equal(x.person.opinions[0].value,opinion);if(learning)assert.equal(x.person.learning,learning-3,"native-random base is 12 in this fixture; preserve the same study gain");for(const p of x.people){assert(p.is_alive);assert(!p.flags.includes('WJ_duty_subject'));assert(!Object.hasOwn(p.vars,'wj_duty_official'));}assert.equal(x.person.employer===x.c,k===0&&kept);if(k===1){assert.equal(x.other.employer===x.c,kept);assert(x.other.traits.includes('ill'),'crossing or refuge does not cure an illness');assert.equal(x.person.wounds||0,i===2&&roll===1?1:0);assert.equal(x.other.gold,i===3?20:0);assert.equal(x.other.stress||0,i===2&&roll===1?20:0);if(i!==2||roll!==1)assert.equal(x.other.opinions[0].value,[ -15,30,30,50,35 ][i]);}for(const p of x.people)assert.equal(Boolean(p.pool),p.employer!==x.c);}
 const before=hermitLedger(x);choose(x,i,roll);assert.equal(hermitLedger(x),before,'no second payment, growth, opinion, injury or recruitment');assert.deepEqual(notices,['WJ_yinshi_scene_lapsed']);
}
let hermitStale=0;
const hermitCommon=[x=>x.c.traits=[],x=>x.c.is_alive=false,x=>x.c.is_imprisoned=true,x=>x.c.is_incapable=true,x=>x.c.unavailable=true,x=>delete x.s.wj_yinshi_subject,x=>delete x.s.wj_yinshi_episode_open,x=>x.s.wj_yinshi_episode_open=0];
function hermitUnchanged(x,i,mutate){mutate(x);const before=hermitLedger(x);choose(x,i);assert.equal(hermitLedger(x),before);assert.deepEqual(notices,['WJ_yinshi_scene_lapsed']);hermitStale++;}
for(let k=0;k<3;k++)for(let i=0;i<(k===0?3:k===1?5:4);i++)for(const mutate of hermitCommon)hermitUnchanged(hermit(k,i),i,mutate);
for(const k of [0,1])for(let i=0;i<(k===0?3:k===1?5:4);i++)for(const mutate of [x=>x.c.location={county:{}},x=>delete x.s.wj_yinshi_scene_county,x=>delete x.s.wj_duty_person,x=>x.person.is_alive=false,x=>x.person.is_ruler=true,x=>x.person.is_imprisoned=true,x=>x.person.employer={},x=>x.person.location={},x=>x.person.flags=[],x=>x.person.vars.wj_duty_official={}])hermitUnchanged(hermit(k,i),i,mutate);
for(let i=0;i<4;i++)for(const mutate of [x=>delete x.s.wj_yinshi_friend,x=>x.friend.is_alive=false,x=>x.friend.is_adult=false,x=>x.friend.is_imprisoned=true,x=>x.friend.is_incapable=true,x=>x.s.wj_yinshi_friend=x.c])hermitUnchanged(hermit(2,i),i,mutate);
for(const[k,i,amount]of [[0,1,39],[0,2,79],[1,1,39],[1,2,19],[1,3,59],[2,1,19],[2,2,29]]){const x=hermit(k,i);x.c.gold=amount;assert(!engine.check(one(x.ev.children.filter(n=>n.key==='option')[i],'trigger').children,x.c,x.s));hermitUnchanged(x,i,()=>{});}
for(const[k,i,mutate]of [[0,2,x=>x.c.is_ruler=false],[1,2,x=>delete x.c.vars.hd_party_my_court],[1,2,x=>x.c.vars.hd_party_my_group='flag:hanmen'],[1,3,x=>delete x.c['situation:dynastic_cycle']],[1,3,x=>x.c['situation:dynastic_cycle'].phase='situation_dynastic_cycle_phase_stability_advancement'],[1,3,x=>x.c.is_ruler=false]])hermitUnchanged(hermit(k,i),i,mutate);
for(const[k,i]of [[0,0],[1,0],[2,0],[2,3]]){const x=hermit(k,i);x.c.gold=0;choose(x,i);assert.equal(x.c.gold,0);assert.equal(x.s.wj_yinshi_episode_open,0,'a real no-purse action, not just closing');}
{const x=hermit(2,0,{noScope:true});assert.equal(x.s.wj_yinshi_friend,undefined);assert(engine.check(one(x.ev.children.filter(n=>n.key==='option').at(-1),'trigger').children,x.c,x.s));choose(x,4);assert.deepEqual(notices,['WJ_yinshi_scene_lapsed']);}
{const x=hermit(2,0,{noScope:true,findFriend:true});assert.equal(x.s.wj_yinshi_friend,x.friend,'console opening reuses real relation finder');choose(x,0);assert.equal(x.friend.opinions[0].value,20);}
{const x=hermit(2,0),p={is_alive:true,is_ruler:false,is_adult:true,is_imprisoned:false,flags:['WJ_duty_subject'],vars:{wj_duty_official:x.c},location:x.c.location};x.s.wj_duty_person=p;x.s.wj_kaoke_duty_county=x.county;choose(x,0);assert.deepEqual(p.flags,['WJ_duty_subject'],'a letter must not clean a different local scene');assert.equal(p.vars.wj_duty_official,x.c);}
for(const samePlace of [false,true]){const x=hermit(2,0);if(samePlace)x.friend.location=x.c.location;assert.equal(engine.check(one(one(x.ev,'right_portrait'),'trigger').children,x.c,x.s),samePlace);assert.equal(engine.check(one(one(x.ev,'lower_center_portrait'),'trigger').children,x.c,x.s),!samePlace);}
for(const [skill,value]of [['learning',5],['learning',15],['diplomacy',5],['diplomacy',15]]){const x=hermit(0,0);x.c[skill]=value;const rate=engine.number(values['WJ_yinshi_chance_'+skill+'_value'],x.c,x.s);assert.equal(rate,Math.min(85,40+value*3));assert.equal(rate+engine.number(values['WJ_yinshi_fail_'+skill+'_value'],x.c,x.s),100);}
assert.equal(walk(events['WJ_yinshi.4004']).filter(n=>n.key==='random_list'&&n.children.map(x=>x.key).join(',')==='25,75').length,1,'eligible successful correspondence retains the 25% friendship chance');
console.log('PASS: hermit batch / '+hermitCases.length+' outcomes, '+hermitStale+' stale/cost/identity paths; actual talents, wages, refuge/illness, live pool, correspondence, 25% friendship eligibility, display-only multiplayer receipts, no replay and no county-development packet. Native timing/rendering: NOT RUN.');

// Variety batch: no character creation. Native book creation/ownership and relation storage
// are fixtures; the real selectors, entry gates, preserved lotteries and rival wrapper run.
const varietyIds=['WJ_yinshi.1004','WJ_yinshi.2007','WJ_yinshi.2003'];
function variety(k,role='courtier',force=false){
 created=[];createdArtifacts=[];notices=[];
 const c={is_alive:true,is_adult:true,is_ai:false,is_ruler:true,is_imprisoned:false,is_incapable:false,traits:['WJ_yangwang_trait','diligent','WJ_mingshi_trait'],flags:[],vars:{},modifiers:[],gold:1000,prestige:1000,stress:0,learning:15,diplomacy:15,stewardship:15,courtiers:[],vassals:[],disciples:[],friends:[],rivals:[],artifacts:[]};c.location={};
 const peer={is_alive:true,is_adult:true,is_ai:false,is_ruler:false,is_imprisoned:false,is_incapable:false,traits:[],flags:[],vars:{},modifiers:[],gold:200,prestige:500,stress:0,learning:12,location:c.location,employer:null,liege:null,friends:[],disciples:[],rivals:[],artifacts:[]};
 if(role==='disciple')c.disciples=[peer];if(role==='friend'){c.friends=[peer];peer.friends=[c];}if(role==='courtier'){c.courtiers=[peer];peer.employer=c;}if(role==='vassal'){c.vassals=[peer];peer.liege=c;peer.is_ruler=true;}
 const ev=events[varietyIds[k]],x={c,peer,ev,s:{root:c},people:[],county:{}};
 if(!force)assert(engine.check(one(ev,'trigger').children,c,x.s));engine.execute(one(ev,'immediate').children,c,x.s);
 assert.equal(created.length,0,'variety scenes never generate a person');assert.equal(createdArtifacts.length,k===2?1:0,'one already-discovered book exists before its name is rendered');assert.equal(c.gold,1000);assert.equal(c.merit,undefined);
 if(k===1&&!force)assert.equal(x.s.wj_yinshi_debater,peer);if(k===2&&['courtier','disciple','friend'].includes(role))assert.equal(x.s.wj_yinshi_book_recipient,peer);
 return x;
}
function varietyLedger(x){const state=c=>({gold:c.gold,prestige:c.prestige,stress:c.stress,learning:c.learning,merit:c.merit,traits:c.traits,mods:c.modifiers,terms:c.modifierDurations,xp:['learning','stewardship','diplomacy'].map(k=>c['add_'+k+'_lifestyle_xp']),op:c.opinions?.map(o=>o.value),rivals:(c.rivals||[]).map(q=>q===x.c?'speaker':'peer'),reasons:c.rivalReasons,books:c.artifacts?.map(a=>({name:a.name,type:a.type,modifiers:a.modifiers,description:a.description,creator:a.creator===x.c,quality:a.quality,wealth:a.wealth,durability:a.durability,owner:a.owner===c}))});return JSON.stringify([state(x.c),state(x.peer)]);}
const varietyCases=[
 // scene, choice, rolls, role, gold, merit, prestige, stress, learningXP, stewardshipXP, diplomacyXP, peerXP, peerMerit, peerPrestige, peerOpinion
 [0,0,0,'none',1000,0,1000,5,250,0,0,0,0,500,null],
 [0,1,0,'none',1000,0,1000,10,150,200,0,0,0,500,null],
 [0,2,0,'none',1000,0,1000,30,600,0,0,0,0,500,null],
 [0,3,0,'none',1000,0,1000,-25,75,0,0,0,0,500,null],
 [1,0,0,'friend',1000,0,1000,0,200,0,0,150,0,500,20],
 [1,1,[0,1],'courtier',1000,150,1000,0,0,0,0,100,0,500,10],
 [1,1,[0,1],'vassal',1000,150,1000,0,0,0,0,100,0,500,10],
 [1,1,[1],'courtier',1000,0,925,20,0,0,0,0,0,575,10],
 [1,2,0,'disciple',1000,25,975,0,0,0,150,300,100,500,35],
 [1,4,0,'courtier',1000,0,1000,-15,75,0,0,0,0,500,-5],
 [2,0,0,'courtier',1000,0,1000,0,0,0,150,150,0,500,35],
 [2,1,[0,1],'none',1000,150,1000,0,0,0,0,0,0,500,null],
 [2,1,[1],'none',1000,0,1000,15,0,0,0,0,0,500,null],
 [2,2,0,'none',1050,0,1000,0,0,0,0,0,0,500,null],
];
for(const[k,i,roll,role,gold,merit,prestige,stress,learn,stew,dip,peerXP,peerMerit,peerPrestige,op]of varietyCases){
 const x=variety(k,role);assert(engine.check(one(x.ev.children.filter(n=>n.key==='option')[i],'trigger').children,x.c,x.s));choose(x,i,roll);
 assert.equal(x.c.gold,gold);assert.equal(x.c.merit||0,merit);assert.equal(x.c.prestige,prestige);assert.equal(x.c.stress,stress);assert.equal(x.c.add_learning_lifestyle_xp||0,learn);assert.equal(x.c.add_stewardship_lifestyle_xp||0,stew);assert.equal(x.c.add_diplomacy_lifestyle_xp||0,dip);assert.equal(x.peer.add_learning_lifestyle_xp||0,peerXP);assert.equal(x.peer.merit||0,peerMerit);assert.equal(x.peer.prestige,peerPrestige);assert.equal(x.peer.opinions?.[0].value??null,op);assert.equal(created.length,0);
 assert.equal(x.s.receipts.filter(q=>q.recipient===x.c).length,1);assert.equal(x.s.receipts.filter(q=>q.recipient===x.peer).length,k===1||k===2&&i===0?1:0);
 if(k===0){assert.deepEqual(x.c.modifierDurations||{},i===0?{focused_student:{unit:'months',value:12}}:i===1?{WJ_yinshi_practical_notes_modifier:{unit:'years',value:3}}:i===2?{WJ_yinshi_deep_reading_modifier:{unit:'years',value:3},sleep_deprived_modifier:{unit:'months',value:6}}:{});assert.equal(x.s.wj_yinshi_debater,undefined);assert.equal(x.s.wj_yinshi_book_recipient,undefined);}
 if(k===1&&i===0){for(const who of [x.c,x.peer])assert.deepEqual(who.modifierDurations,{WJ_yinshi_joint_inquiry_modifier:{unit:'years',value:2}});}
 if(k===1&&i===2)assert.deepEqual(x.peer.modifierDurations,{WJ_yinshi_disciple_debut_modifier:{unit:'years',value:3}});
 if(k===1&&i===1&&roll[0]===0||k===2&&i===1&&roll[0]===0)assert.equal(x.c.learning,16);
 const hasBook=k===2;assert.equal(createdArtifacts.length,hasBook?1:0);
 if(hasBook){const book=createdArtifacts[0];assert.equal(book.creator,x.c);assert.equal(book.type,'journal');assert.equal(book.visuals,'book');assert.deepEqual(book.modifiers,['artifact_monthly_learning_lifestyle_xp_3_modifier','WJ_yinshi_book_merit_modifier']);assert.equal(book.quality,20);assert.equal(book.wealth,20);assert.equal(book.durability,40);assert.equal(book.owner,i===0?x.peer:i===2?null:x.c);assert.equal(Boolean(book.destroyed),i===2);assert.equal(x.c.artifacts.length,i===1?1:0);assert.equal(x.peer.artifacts.length,i===0?1:0);}

 const settled=varietyLedger(x),numBooks=createdArtifacts.length;choose(x,i,roll);assert.equal(varietyLedger(x),settled,'replaying cannot mint, learn, gift, modify a person or consume a second fee');assert.equal(createdArtifacts.length,numBooks);assert.deepEqual(notices,['WJ_yinshi_scene_lapsed']);
}
// Severe, voluntary public insult uses the original rival trigger/effect, including direction of reason.
for(const already of [false,true]){const x=variety(1);x.peer.traits=['arrogant'];if(already){x.c.rivals=[x.peer];x.peer.rivals=[x.c];}assert(engine.check(one(x.ev.children.filter(n=>n.key==='option')[3],'trigger').children,x.c,x.s));choose(x,3);assert.equal(x.c.prestige,1075);assert.equal(x.c.stress,15);assert.equal(x.c.opinions[0].value,-40);assert.equal(x.peer.opinions[0].value,-60);assert(x.c.rivals.includes(x.peer)&&x.peer.rivals.includes(x.c));assert.deepEqual(x.peer.rivalReasons||[],already?[]:['rival_humiliated_in_debate']);assert.equal(x.s.receipts.filter(q=>q.recipient===x.peer).length,1);const ledger=varietyLedger(x);choose(x,3);assert.equal(varietyLedger(x),ledger);}
{const x=variety(1,'friend');x.peer.traits=['arrogant'];assert(!engine.check(one(x.ev.children.filter(n=>n.key==='option')[3],'trigger').children,x.c,x.s));const before=varietyLedger(x);choose(x,3);assert.equal(varietyLedger(x),before,'never bypass the native friend/rival exclusion');}
// Preserved reward tree: both 15% variants, the 85% stat leaf, mingshi 10%, and existing-trait fallbacks.
let rareLeaves=0;
for(const[k,owned,roll,gained,ming]of [[2,[],[0,0,0],'lifestyle_scholar',true],[2,[],[0,0,1],'lifestyle_scholar',false],[2,[],[0,1,0],null,true],[2,['lifestyle_scholar','WJ_mingshi_trait'],[0],null,true],[1,[],[0,0,0,0],'theologian',true],[1,[],[0,0,1,1],'lifestyle_mystic',false],[1,[],[0,1,1],null,false],[1,['theologian'],[0,0,0,1],'lifestyle_mystic',false],[1,['theologian','lifestyle_mystic','WJ_mingshi_trait'],[0,0],null,true]]){
 const x=variety(k,k===1?'courtier':'none');x.c.traits=['WJ_yangwang_trait',...owned];choose(x,1,roll);assert.equal(x.c.merit,150);if(gained)assert(x.c.traits.includes(gained));else assert.equal(x.c.learning,16);assert.equal(x.c.traits.includes('WJ_mingshi_trait'),ming);assert.equal(x.s.receipts.filter(n=>n.recipient===x.c).length,1);assert.equal(created.length,0);rareLeaves++;
}
for(const id of ['WJ_yinshi.2003','WJ_yinshi.2007'])assert(walk(events[id]).some(n=>n.key==='random_list'&&n.children.map(x=>x.key).join(',')==='15,85'));
// Real participant priority and all exclusions, tested with a STORY root rather than a character root too.
for(const role of ['disciple','friend','courtier','vassal']){const x=variety(1,role);assert.equal(x.s.wj_yinshi_debater,x.peer);const s={root:{story_owner:x.c}};assert(engine.check([{key:'WJ_yinshi_has_debater_trigger',op:'=',value:'yes'}],x.c,s));assert.equal(s.wj_yinshi_subject,x.c);engine.run('WJ_yinshi_debater_prepare_effect',x.c,s);assert.equal(s.wj_yinshi_debater,x.peer);}
{const x=variety(1,'disciple'),other={...x.peer};x.c.friends=[other];x.c.courtiers=[other];x.c.vassals=[other];delete x.s.wj_yinshi_debater;engine.run('WJ_yinshi_debater_prepare_effect',x.c,x.s);assert.equal(x.s.wj_yinshi_debater,x.peer);}
for(const mutate of [p=>p.learning=7,p=>p.location={},p=>p.is_adult=false,p=>p.is_alive=false,p=>p.is_imprisoned=true,p=>p.unavailable=true]){const x=variety(1,'courtier');mutate(x.peer);delete x.s.wj_yinshi_debater;engine.run('WJ_yinshi_debater_prepare_effect',x.c,x.s);assert.equal(x.s.wj_yinshi_debater,undefined);assert(!engine.check([{key:'WJ_yinshi_has_debater_trigger',op:'=',value:'yes'}],x.c,x.s));}
{const x=variety(1,'none',true);assert.equal(x.s.wj_yinshi_debater,undefined);x.c.flags=[2001,2002,2003,2004,2005,2006,2008].map(n=>'wj_yinshi_ev_'+n);assert(!engine.check([{key:'WJ_yinshi_inquiry_open_trigger',op:'=',value:'yes'}],x.c,x.s));const entry=one(effects.WJ_yinshi_pick_inquiry_effect,'random_list').children.find(n=>n.children.some(q=>q.key==='trigger_event'&&q.value==='WJ_yinshi.2007'));assert(!engine.check(one(entry,'trigger').children,x.c,x.s));choose(x,5);assert.deepEqual(notices,['WJ_yinshi_scene_lapsed']);assert.equal(created.length,0);}
let varietyStale=0;
function varietyUnchanged(x,i,mutate){mutate(x);const before=varietyLedger(x),books=createdArtifacts.length;choose(x,i);assert.equal(varietyLedger(x),before);assert.equal(createdArtifacts.length,books);assert.deepEqual(notices,['WJ_yinshi_scene_lapsed']);varietyStale++;}
const commonVariety=[x=>x.c.traits=[],x=>x.c.is_alive=false,x=>x.c.is_imprisoned=true,x=>x.c.unavailable=true,x=>delete x.s.wj_yinshi_subject,x=>delete x.s.wj_yinshi_episode_open,x=>x.s.wj_yinshi_episode_open=0];
for(let k=0;k<3;k++)for(let i=0;i<(k===1?5:k===2?3:4);i++)for(const mutate of commonVariety){const x=variety(k,k===1?'disciple':'courtier');if(k===1&&i===3)x.peer.traits=['arrogant'];varietyUnchanged(x,i,mutate);}
for(let i=0;i<5;i++)for(const mutate of [x=>delete x.s.wj_yinshi_debater,x=>x.peer.learning=7,x=>x.peer.location={},x=>x.peer.is_alive=false,x=>x.peer.is_imprisoned=true,x=>{x.c.disciples=[];x.c.friends=[];x.peer.employer=null;x.peer.liege=null;}]){const x=variety(1,'disciple');if(i===3)x.peer.traits=['arrogant'];varietyUnchanged(x,i,mutate);}
for(const mutate of [x=>delete x.s.wj_yinshi_book_recipient,x=>x.peer.location={},x=>x.peer.learning=7,x=>x.peer.is_alive=false,x=>x.peer.employer={},x=>x.peer.is_imprisoned=true,x=>x.s.wj_yinshi_book_recipient=x.c])varietyUnchanged(variety(2,'courtier'),0,mutate);
{const x=variety(2,'courtier');x.c.gold=0;choose(x,0);assert.equal(x.c.gold,0);assert.equal(x.peer.artifacts.length,1,'a gift does not require an extra restoration fee');}
varietyUnchanged(variety(0,'none'),2,x=>x.c.traits=['WJ_yangwang_trait']);
varietyUnchanged(variety(1,'disciple'),2,x=>{x.c.disciples=[];x.peer.employer=x.c;});
for(const modifier of ['focused_student','sleep_deprived_modifier']){const x=variety(0,'none');x.c.modifiers=[modifier];x.c.modifierDurations={[modifier]:{unit:'months',value:24}};choose(x,modifier==='focused_student'?0:2);assert.deepEqual(x.c.modifierDurations[modifier],{unit:'months',value:24},'do not shorten an existing native modifier');}
{const x=variety(2,'none');choose(x,1,[1]);assert.equal(x.c.artifacts.length,1,'independent research retains the book without a recipient');}
for(const[k,key,helper]of [[1,'wj_yinshi_debater','WJ_yinshi_debater_prepare_effect'],[2,'wj_yinshi_book_recipient','WJ_yinshi_book_recipient_prepare_effect']]){const x=variety(k,'courtier');x.s[key]={...x.peer,employer:null};engine.run(helper,x.c,x.s);assert.equal(x.s[key],x.peer,'stale inherited actor cannot suppress a fresh valid candidate');x.c.courtiers=[];engine.run(helper,x.c,x.s);assert.equal(x.s[key],undefined,'no candidate leaves no inherited actor');}
console.log('PASS: variety batch / '+(varietyCases.length+2)+' main outcomes, '+rareLeaves+' preserved rare leaves, '+varietyStale+' invalid paths; solo choices, current-role selection with story root, source-side no-cast exclusion, real artifact ownership, native rivalry, display-only receipts and replay. Native inventory/UI: NOT RUN.');

// The linked object is prepared once, then conserved through every outcome and preview.
for(const i of [0,1,2]){const x=variety(2,'courtier'),book=x.s.wj_yinshi_fragment_book;assert.equal(book,x.c.artifacts[0]);assert.equal(book.owner,x.c);const before=varietyLedger(x);engine.execute([{key:'show_as_tooltip',children:[{key:'scope:wj_yinshi_fragment_book',children:[{key:'set_owner',value:'scope:wj_yinshi_book_recipient'}]}]}],x.c,x.s);assert.equal(varietyLedger(x),before,'hover cannot give the book away');choose(x,i,i===1?[1]:0);assert.equal(createdArtifacts.length,1,'restoration and gift use the original object');assert.equal(x.s.wj_yinshi_fragment_book,i===2?undefined:book);assert.equal(book.owner,i===0?x.peer:i===2?null:x.c);}
for(let i=0;i<3;i++)for(const mutate of [x=>delete x.s.wj_yinshi_fragment_book,x=>{const a=x.s.wj_yinshi_fragment_book;engine.execute([{key:'set_owner',value:'scope:wj_yinshi_book_recipient'}],a,x.s);}])varietyUnchanged(variety(2,'courtier'),i,mutate);
for(const [k,i,key]of [[0,1,'WJ_yinshi_practical_notes_modifier'],[0,2,'WJ_yinshi_deep_reading_modifier'],[1,0,'WJ_yinshi_joint_inquiry_modifier'],[1,2,'WJ_yinshi_disciple_debut_modifier']]){const x=variety(k,k===1?'disciple':'none'),who=i===2&&k===1?x.peer:x.c;who.modifiers=[key];who.modifierDurations={[key]:{unit:'years',value:5}};choose(x,i);assert.deepEqual(who.modifierDurations[key],{unit:'years',value:5});assert.equal(who.modifiers.filter(q=>q===key).length,1,'same effect cannot stack or shorten a longer existing result');}
const studyMods=defs('common/modifiers/WJ_yinshi_modifiers.txt');
for(const [key,fields]of Object.entries({WJ_yinshi_practical_notes_modifier:{stewardship:'2',monthly_stewardship_lifestyle_xp_gain_mult:'0.15'},WJ_yinshi_deep_reading_modifier:{learning:'2',monthly_learning_lifestyle_xp_gain_mult:'0.15'},WJ_yinshi_joint_inquiry_modifier:{learning:'1',diplomacy:'1',monthly_learning_lifestyle_xp_gain_mult:'0.10'},WJ_yinshi_disciple_debut_modifier:{learning:'1',diplomacy:'1',monthly_prestige:'0.15'}}))for(const [field,value]of Object.entries(fields))assert.equal(one(studyMods[key],field).value,value);
console.log('PASS: real pre-choice book scope, exact-object sale/transfer and display-only preview; 6 missing/changed-owner cases, 4 nonstacking terms, actual modifier definitions. In-game artifact hover: NOT RUN.');


// Party sample uses only real cached members of this court, plus the actual assessment snapshot.
function partyCase(){const x=prepare('hd_hanfl.1004');x.ev=events['hd_hanfl.1024'];x.c.vars.hd_party_my_court=x.emperor;x.c.vars.hd_party_my_group='flag:shizu';x.c.vars.hd_party_my_stance='flag:shoujiu';x.emperor.vars.hd_party_court=x.emperor;
 const person=(group,ruler)=>({is_alive:true,is_adult:true,is_ai:true,is_ruler:ruler,is_imprisoned:false,is_incapable:false,vars:{hd_party_my_court:x.emperor,hd_party_my_group:group,hd_party_my_stance:'flag:jinqu'},top_liege:x.emperor,flags:[],traits:[],gold:0});
 x.opponent=person('flag:hanmen',true);x.ally=person('flag:shizu',false);x.emperor.vassals=[x.c,x.opponent];x.emperor.courtiers=[x.ally];
 assert(engine.check(one(x.ev,'trigger').children,x.c,x.s));engine.execute(one(x.ev,'immediate').children,x.c,x.s);assert.equal(x.s.wj_duty_party_opponent,x.opponent);assert.equal(x.s.wj_duty_party_ally,x.ally);return x;}
function partyLedger(x){return JSON.stringify([x.c.gold,x.c.prestige,x.c.vars.wj_kaoke_choice_count,x.c.vars.wj_kaoke_choice_points,x.county.control,x.county.modifiers,x.opponent.opinions?.map(o=>o.value),x.ally.opinions?.map(o=>o.value),x.c.add_stewardship_lifestyle_xp,x.c.add_diplomacy_lifestyle_xp,x.c.vars.movement_power_increased_event,x.c.vars.movement_power]);}
for(const [i,gold,points,prestige,op,ally,control]of [[0,975,20,1075,-30,15,5],[1,950,10,1000,35,-25,10],[2,1000,10,950,15,10,5],[3,1000,-10,1075,-35,25,-5]]){const x=partyCase();choose(x,i);assert.equal(x.c.gold,gold);assert.equal(x.c.vars.wj_kaoke_choice_points,points);assert.equal(x.c.vars.wj_kaoke_choice_count,1);assert.equal(x.c.prestige,prestige);assert.equal(x.opponent.opinions[0].value,op);assert.equal(x.ally.opinions[0].value,ally);assert.equal(x.county.control,control);assert.equal(notices.length,1);assert.equal(created.length,0);const settled=partyLedger(x);choose(x,i);assert.equal(partyLedger(x),settled,'one assessment and one actual relationship settlement');}
let partyInvalid=0;
for(let i=0;i<4;i++)for(const mutate of [x=>x.opponent.is_alive=false,x=>x.ally.is_imprisoned=true,x=>x.opponent.vars.hd_party_my_group='flag:shizu',x=>x.ally.vars.hd_party_my_group='flag:hanmen',x=>x.c.vars.hd_party_my_group='flag:wuxun',x=>x.opponent.top_liege={},x=>x.county.holder={},x=>x.c.vars.wj_kaoke_window_epoch++,x=>delete x.s.wj_duty_party_opponent,x=>x.c.is_ai=true]){const x=partyCase();mutate(x);const state=partyLedger(x);choose(x,i);assert.equal(partyLedger(x),state);assert.deepEqual(notices,['wj_kaoke_duties.withdrawn']);partyInvalid++;}
for(const i of [0,1]){const x=partyCase();x.c.gold=0;const state=partyLedger(x);choose(x,i);assert.equal(partyLedger(x),state);}
{const x=partyCase();x.c.gold=0;for(const i of [2,3])assert(engine.check(one(x.ev.children.filter(q=>q.key==='option')[i],'trigger').children,x.c,x.s));x.emperor.vassals=[];assert(!engine.check(one(x.ev,'trigger').children,x.c,x.s),'normal pool excludes missing opponent');}
for(const [key,field,value]of [['WJ_yinshi_book_merit_modifier','monthly_merit_mult','0.25'],['WJ_yinshi_book_learning_modifier','monthly_learning_lifestyle_xp_gain_mult','0.15'],['WJ_yinshi_book_governance_modifier','stewardship','1']])assert.equal(one(studyMods[key],field).value,value);
{const x=variety(2);const book=x.s.wj_yinshi_fragment_book;assert.equal(book.rarity,'masterwork');book.modifiers=['artifact_monthly_learning_lifestyle_xp_1_modifier'];choose(x,0);assert.equal(x.peer.artifacts[0],book);assert.deepEqual(book.modifiers,['artifact_monthly_learning_lifestyle_xp_1_modifier'],'gifting cannot covertly upgrade the book');}
console.log('PASS: party duty 1024 / 4 actual results, '+partyInvalid+' identity/realm/custody/epoch failures, empty purse, missing-cast entry and replay; old-book exact-instance transfer and 25%/15% definitions. ENGINE/UI: NOT RUN.');

for(const [i,g]of ['huanguan','waiqi','wuxun','shizu','hanmen'].entries()){const x=partyCase();x.c.vars.hd_party_my_group='flag:'+g;x.ally.vars.hd_party_my_group='flag:'+g;x.opponent.vars.hd_party_my_group=g==='hanmen'?'flag:shizu':'flag:hanmen';engine.execute(one(x.ev,'immediate').children,x.c,x.s);assert.equal(x.s.wj_duty_party_group,i+1,'party snapshot is a numeric event value');assert(engine.check(one(x.ev.children.filter(q=>q.key==='option')[2],'trigger').children,x.c,x.s));}
const bookImmediate=one(events['WJ_yinshi.2003'],'immediate');assert(!walk(bookImmediate).some(n=>n.key==='WJ_yinshi_solo_valid_trigger'),'preparation must not depend on option lifecycle state');assert(bookImmediate.children.some(n=>n.key==='create_artifact'),'native creation must be a direct immediate effect');
console.log('PASS: all five numeric party snapshots and pre-choice book preparation independent of the option lifecycle; native behavior still pending.');

for(const [i,gain]of [[0,40],[1,0],[2,0],[3,20]]){const x=partyCase();choose(x,i);assert.equal(x.c.vars.movement_power_increased_event||0,gain);if(gain)assert.equal(x.c.vars.movement_power,100+gain);const before=partyLedger(x);choose(x,i);assert.equal(partyLedger(x),before,'old window cannot grant party power twice');}
values.movement_power_increased_event_decay_value=-5;
{const x=partyCase();choose(x,0);engine.run('update_modified_movement_power_effect',x.c,x.s);assert.equal(x.c.vars.movement_power_increased_event,35,'native event-power annual decay');}
console.log('PASS: original native event-power effect 40/20, no power on other choices, one-use reward and original yearly -5 decay; direct native book creation. Native storage/GUI: NOT RUN.');

assert.deepEqual(events['WJ_yinshi.2003'].children.filter(n=>n.key==='option').map(n=>one(n,'name').value),['WJ_yinshi.2003.d','WJ_yinshi.2003.b','WJ_yinshi.2003.a','WJ_yinshi_scene_close']);
{const x=variety(2,'none');choose(x,2);assert.equal(x.c.gold,1050);assert.equal(x.c.artifacts.length,0);choose(x,2);assert.equal(x.c.gold,1050,'the sold book cannot be cashed twice');}
console.log('PASS: exactly three ordinary book choices, original rare research tree, free original-item gift, one sale for 50 gold and no hidden restoration.');

// Replacement 1022: real branch effects, concise receipts and no generated actors.
for(const [i,roll,money,points,mod] of [[0,0,960,20,'WJ_duty_drill_harvest_modifier'],[1,0,980,20,'WJ_duty_drill_ready_modifier'],[1,1,980,-10,null],[2,0,1000,10,'WJ_duty_drill_ready_modifier'],[3,0,1000,0,'WJ_duty_drill_disrupted_modifier']]){
 const x=prepare('hd_hanfl.1022');if(i===2)wuxun(x);assert.equal(created.length,0);choose(x,i,roll);assert.equal(x.c.gold,money);assert.equal(x.c.vars.wj_kaoke_choice_points,points);assert.equal(x.c.vars.wj_kaoke_choice_count,1);assert.equal(x.county.modifiers?.[0]?.id||null,mod);assert.equal(notices.length,1);const state=ledger(x);choose(x,i,roll);assert.equal(ledger(x),state);assert.deepEqual(notices,['wj_kaoke_duties.withdrawn']);
}
for(const i of [0,1]){const x=prepare('hd_hanfl.1022');x.c.gold=0;choose(x,i);assert.equal(x.c.gold,0);assert.equal(x.c.vars.wj_kaoke_choice_count,0);}
for(const mutate of [x=>x.county.holder={},x=>x.c.vars.wj_kaoke_window_epoch++,x=>x.c.eligible=false])for(const i of [0,1,2,3]){const x=prepare('hd_hanfl.1022');wuxun(x);mutate(x);const state=ledger(x);choose(x,i);assert.equal(ledger(x),state);}
{const x=prepare('hd_hanfl.1022');assert(!engine.check(one(x.ev.children.filter(n=>n.key==='option')[2],'trigger').children,x.c,x.s));x.c.gold=0;choose(x,3);assert.equal(x.c.vars.wj_kaoke_choice_count,1);}
for(const id of ['hd_hanfl.1022','hd_hanfl.1024'])for(const t of walk(events[id]).filter(n=>n.key==='send_interface_toast'))assert(t.children.every(n=>['type','title','custom_tooltip','left_icon','right_icon'].includes(n.key)),'receipt must print concise body without a second effect ledger');
console.log('PASS: new drill duty / 5 outcomes, replay, stale tenure/county, empty purse, party gate, zero generated actors; two-event receipts contain no settlement effects. ENGINE: NOT RUN.');

// Native creation contracts: random base skills/name, bounded age, exactly three compatible personalities.
for(const [id,definition] of Object.entries(effects).filter(([k])=>k.startsWith('WJ_duty_')||k.startsWith('WJ_yinshi_')||k==='hd_hanfl_revenge_prepare_effect'))for(const n of walk(definition).filter(n=>n.key==='create_character')){
 assert(!n.children.some(q=>['name','diplomacy','martial','stewardship','intrigue','learning','prowess'].includes(q.key)),id+' must use native random names/base skills');
 const age=one(n,'age');assert(age.children?.length===2);assert(Number(age.children[0].key)>=18);assert(Number(age.children[1].key)>Number(age.children[0].key));
 const fixed=n.children.filter(q=>q.key==='trait'&&traits[q.value]?.children.some(t=>t.key==='category'&&t.value==='personality')).map(q=>q.value);assert.equal(fixed.length,1);
 const list=one(n,'random_traits_list');assert.equal(one(list,'count').value,'2');const pool=list.children.filter(q=>q.key!=='count').map(q=>q.key);assert(pool.length>2);assert(!pool.includes(fixed[0]));
 const all=[...fixed,...pool];for(const t of all){const opposite=traits[t].children.find(q=>q.key==='opposites');assert(!opposite?.children.some(q=>all.includes(q.key)),id+' incompatible personality pool');}
}
console.log('PASS: ordinary creation uses native random names/base skills and age ranges, three non-opposing personalities, no fixed clone template. Native RNG distribution: NOT RUN.');

{const x=partyCase();delete x.c.vars.hd_party_my_group;delete x.c.vars.hd_party_my_court;engine.execute(one(x.ev,'immediate').children,x.c,x.s);assert.equal(x.s.wj_duty_party_opponent,undefined);assert.equal(x.s.wj_duty_party_ally,undefined);for(const option of x.ev.children.filter(n=>n.key==='option').slice(0,4)){assert(!engine.check(one(option,'trigger').children,x.c,x.s));assert(!engine.check(one(option,'show_as_unavailable').children,x.c,x.s));}choose(x,4);assert.equal(x.c.vars.wj_kaoke_choice_count,0);}
console.log('PASS: forced1024 without party caches clears stale cast and offers only safe close, no fake reward.');

// Five new military dilemmas: actual settlements, not just event counts.
const militaryOutcomes=[[1025,0,0,955,20],[1025,1,0,1000,10],[1025,2,0,1000,0],[1026,0,0,950,10],[1026,1,0,975,10],[1026,2,0,1000,-10],[1027,0,0,1000,10],[1027,1,0,1000,10],[1027,2,0,1000,20],[1027,3,0,1000,0],[1028,0,0,940,20],[1028,1,0,980,20],[1028,1,1,980,-10],[1028,2,0,1000,10],[1028,3,0,1000,0],[1029,0,0,945,20],[1029,1,0,1000,10],[1029,2,0,1000,0]];
for(const [id,i,roll,gold,points]of militaryOutcomes){const x=prepare('hd_hanfl.'+id);if(id===1028&&i===2)wuxun(x);const o=x.ev.children.filter(n=>n.key==='option')[i];assert(engine.check(one(o,'trigger').children,x.c,x.s));choose(x,i,roll);assert.equal(x.c.gold,gold);assert.equal(x.c.vars.wj_kaoke_choice_points,points);assert.equal(x.c.vars.wj_kaoke_choice_count,1);assert.equal(notices.length,1);if(id===1026){assert.equal(x.person.employer===x.c,i===0);assert(x.person.traits.includes('ill'),'admission does not magically cure illness');assert.equal(x.person.gold,i===0?50:i===1?25:0);}const state=ledger(x);choose(x,i,roll);assert.equal(ledger(x),state);assert.deepEqual(notices,['wj_kaoke_duties.withdrawn']);}
for(const [id,i,roll]of militaryOutcomes)for(const mutate of [x=>x.c.contractFlags=['celestial_civil_appointment'],x=>x.county.holder={},x=>x.c.vars.wj_kaoke_window_epoch++]){const x=prepare('hd_hanfl.'+id);wuxun(x);mutate(x);const state=ledger(x);choose(x,i,roll);assert.equal(ledger(x),state);assert.equal(x.c.vars.wj_kaoke_choice_count,0);}
for(const [id,i]of [[1025,0],[1026,0],[1026,1],[1028,0],[1028,1],[1029,0]]){const x=prepare('hd_hanfl.'+id);x.c.gold=0;choose(x,i);assert.equal(x.c.gold,0);assert.equal(x.c.vars.wj_kaoke_choice_count,0);}
for(const id of [1025,1026,1028,1029]){const x=prepare('hd_hanfl.'+id);x.c.courtiers=[];engine.execute(one(x.ev,'immediate').children,x.c,x.s);assert(!x.s.wj_duty_drill_adviser);assert(engine.check(one(x.ev,'trigger').children,x.c,x.s));}
{const x=prepare('hd_hanfl.1027');x.s.wj_military_second.employer={};choose(x,2);assert.equal(x.c.vars.wj_kaoke_choice_count,0);}
console.log('PASS: five military duties / 18 results, role/term/county changes, empty purse, illness/recruitment, real two-colleague cast, absent adviser and one settlement. ENGINE: NOT RUN.');

// Mutually exclusive annual class inventory. The common pool is counted only once.
const dutyIds=[...ids,...Array.from({length:11},(_,i)=>'hd_hanfl.'+(1001+i)),...Array.from({length:9},(_,i)=>'hd_hanfl.'+(1021+i))];
const classCounts={civil:0,military:0,general:0};
for(const id of dutyIds){const tr=one(events[id],'trigger');const role=walk(tr).some(n=>n.key==='WJ_governance_civil_contract_trigger')?'civil':walk(tr).some(n=>n.key==='WJ_governance_military_contract_trigger')?'military':'general';classCounts[role]++;const x=prepare('hd_hanfl.1027');for(const flag of ['celestial_civil_appointment','celestial_military_appointment']){x.c.contractFlags=[flag];const allowed=engine.check(tr.children,x.c,x.s);if(role!=='general')assert.equal(allowed,flag==='celestial_'+role+'_appointment',id);}}
assert.deepEqual(classCounts,{civil:10,military:6,general:7});
for(const id of ['wj_kaoke_duties.1001','hd_hanfl.1022']){const x=prepare(id);x.c.contractFlags=[id==='hd_hanfl.1022'?'celestial_civil_appointment':'celestial_military_appointment'];const state=ledger(x);choose(x,0);assert.equal(ledger(x),state,'already-open classified duties recheck current contract role');}
console.log('PASS: civil10 / military6 / general7, exact annual IDs with no double counting; civil/military eligibility and post-open role changes.');

// A toast desc metadata field was ignored in game: the reward body must be an effect tooltip.
for(const id of ['hd_hanfl.1022','hd_hanfl.1024',...Array.from({length:5},(_,i)=>'hd_hanfl.'+(1025+i))])for(const toast of walk(events[id]).filter(n=>n.key==='send_interface_toast')){
 assert(!toast.children.some(n=>n.key==='desc'),id+' must not rely on ignored desc');
 const body=one(toast,'custom_tooltip').value;assert(body.startsWith(id+'.')&&body.endsWith('.short'));
 assert.equal(hanLoc.split(/\r?\n/).filter(l=>l.startsWith(' '+body+':')).length,1);
}
for(const missing of ['wj_military_second','wj_duty_drill_adviser']){
 const x=prepare('hd_hanfl.1027');delete x.s[missing];const desc=one(one(x.ev,'desc'),'first_valid'),conditional=desc.children.find(n=>n.key==='triggered_desc');
 assert(!engine.check(one(conditional,'trigger').children,x.c,x.s));assert.equal(desc.children.find(n=>n.key==='desc').value,'hd_hanfl.1027.missing');
 const state=ledger(x);choose(x,4);assert.equal(ledger(x),state);assert.equal(x.c.vars.wj_kaoke_choice_count,0);
}
{const x=prepare('hd_hanfl.1027');x.s.wj_military_second=x.s.wj_duty_drill_adviser;assert(!engine.check(triggers.WJ_duty_military_pair_valid_trigger.children,x.c,x.s));}
console.log('PASS: 27 actual toast bodies use custom_tooltip, no display-time settlement; missing/duplicate military pair uses safe narrative and no reward. Native rendering: NOT RUN.');

for(const i of [2,3]){const x=school();x.c.is_ruler=false;const before=ledger(x);choose(x,i);assert.equal(ledger(x),before);assert.deepEqual(notices,['WJ_yinshi_scene_lapsed']);}
