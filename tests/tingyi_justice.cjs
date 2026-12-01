'use strict';
// node tests/tingyi_justice.cjs — production branches; native prison/UI execution is a separate game check.
const assert=require('node:assert/strict');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=p=>byName(parse(read(p)));
const effects={...defs('common/scripted_effects/WJ_ty_justice_effects.txt')};
effects.WJ_ty_send_case_result=defs('common/scripted_effects/WJ_tingyi_memorial_effects.txt').WJ_ty_send_case_result;
effects.consume_all_criminal_reasons_effect=defs('common/scripted_effects/00_prison_effects.txt').consume_all_criminal_reasons_effect;
for(const [file,names] of [
 ['WJ_tingyi_effects',['WJ_ty_commit','WJ_ty_leave_law']],
 ['WJ_tingyi_memorial_effects',['WJ_ty_reward_capture_votes']],
 ['WJ_ty_new_matters_ai_effects',['WJ_ty_new_ai_finish']],
 ['WJ_ty_reward_ai_effects',['WJ_ty_ai_lobby_begin','WJ_ty_ai_lobby_clear','WJ_ty_ai_lobby_commit','WJ_ty_ai_lobby_pay']],
 ['WJ_ty_support_effects',['WJ_ty_support_ai_manager']]
])for(const n of names)effects[n]=defs('common/scripted_effects/'+file+'.txt')[n];
const triggers={...defs('common/scripted_triggers/WJ_ty_justice_triggers.txt')};
for(const n of ['WJ_ty_draft_valid','WJ_ty_execute_valid','WJ_ty_topic_selected'])triggers[n]=defs('common/scripted_triggers/WJ_tingyi_triggers.txt')[n];
const values={WJ_ty_threshold:defs('common/script_values/WJ_tingyi_values.txt').WJ_ty_threshold,WJ_ty_total:c=>c.score,
 WJ_ty_charge_days_left_value:defs('common/script_values/WJ_tingyi_values.txt').WJ_ty_charge_days_left_value,
 WJ_ty_manager_index:defs('common/script_values/WJ_ty_new_matters_values.txt').WJ_ty_manager_index,
 liege_diarchy_surcharge_interaction_imprison_interaction_value:20};
const native=defs('common/character_interactions/00_prison_interactions.txt').imprison_interaction;
let r;
r=runner({effects,triggers,values,primitives:{
 this:(c,s,n,p)=>c===r.resolve(n.value,c,s,p),
 WJ_ty_session:c=>c.session,WJ_ty_actual_seat:c=>c.seat,
 WJ_ty_roster_current:c=>c.current,WJ_ty_manager_ready:c=>c.manager,
 WJ_ty_memorial_recipient:(c,s)=>c.is_alive&&c.top_liege===s.root['title:h_china'].holder&&c!==c.top_liege,
 has_doctrine_parameter:()=>true,
 WJ_ty_memorial_in_realm:(c,s)=>c.top_liege===s.root['title:h_china'].holder,
 WJ_ty_new_ai_portfolio:(c,s,n,p)=>c.portfolio===r.number(one(n,'SEAT'),c,s,p)||c.universal,
 always:(c,s,n)=>n.value==='yes',
 custom_description:(c,s,n,p)=>r.check(n.children.filter(x=>!['text','subject','object'].includes(x.key)),c,s,p),
 government_allows:()=>false,any_character_situation:()=>false,
 character_is_valid_for_harrying_of_the_north_trigger:()=>false,
 imprison_neutral_is_valid_showing_failures_only_triggers_trigger:()=>true,
 is_imprisoned_by:(c,s,n,p)=>c.prisonerOf===r.resolve(n.value,c,s,p),
 is_courtier_of:(c,s,n,p)=>c.court_owner===r.resolve(n.value,c,s,p),
 any_house_member:(c,s,n,p)=>c.members.some(x=>r.check(n.children,x,s,p)),
 has_imprisonment_reason:(c,s,n,p)=>c.opinions.some(o=>o.target===r.resolve(n.value,c,s,p)&&/^(WJ_ty_charge_|murderer_crime|attempted_murder_opinion|fixture_unclassified)/.test(o.modifier)),
 has_execute_reason:()=>false,has_banish_reason:()=>false,has_revoke_title_reason:()=>false,
 is_decision_on_cooldown:c=>!!c.oldAmnestyCooldown,
 is_valid_for_legitimacy_change:()=>true,
 is_diarch_of_target:(c,s,n,p)=>r.resolve(n.value,c,s,p).diarch===c,
 any_liege_or_above:(c,s,n,p)=>(c.fixtureLieges||[]).some(lord=>r.check(n.children,lord,s,p)),
 has_trait:(c,s,n)=>c.traits.includes(n.value),
 has_relation_rival:(c,s,n,p)=>c.rivals.includes(r.resolve(n.value,c,s,p)),
 has_opinion_modifier:(c,s,n,p)=>!!c.opinions.find(o=>o.target===r.resolve(one(n,'target').value,c,s,p)&&o.modifier===one(n,'modifier').value&&(!o.until||o.until>s.current_date)),
},onEffect(n,c,s,p){
 const item=k=>r.resolve(one(n,k).value,c,s,p);
 if(['WJ_ty_peer_land_clear','WJ_ty_appointment_clear','WJ_ty_removal_clear','WJ_ty_clear_reward_hooks','WJ_ty_new_matters_clear'].includes(n.key))return true;
 if(n.key==='WJ_ty_invalidate'){delete c.vars.wj_ty_confirmed;return true;}
 if(n.key==='WJ_ty_finish_case'||n.key==='WJ_ty_close'){c.finished=true;for(const k of ['wj_ty_topic','wj_ty_target','wj_ty_confirmed','wj_ty_new_ai'])delete c.vars[k];return true;}
 if(n.key==='add_gold'){c.gold+=r.number(n,c,s,p);return true;}
 if(n.key==='WJ_ty_mem_payment_toast')return true;
 if(n.key==='WJ_ty_new_ai_lobby'){c.lobbied=(c.lobbied||0)+1;return true;}
 if(n.key==='clear_variable_list'){c.lists[n.value]=[];return true;}
 if(n.key==='add_to_variable_list'){const a=c.lists[one(n,'name').value]||=[];if(!a.includes(item('target')))a.push(item('target'));return true;}
 if(n.key==='add_opinion'){
  const modifier=one(n,'modifier').value,target=item('target'),days=n.children.find(x=>x.key==='days'),years=n.children.find(x=>x.key==='years');
  c.opinions=c.opinions.filter(o=>o.modifier!==modifier||o.target!==target);
  c.opinions.push({modifier,target,value:n.children.some(x=>x.key==='opinion')?r.number(one(n,'opinion'),c,s,p):0,
   until:days?s.current_date+r.number(days,c,s,p):years?s.current_date+365*r.number(years,c,s,p):null});return true;
 }
 if(n.key==='add_to_list'){const list=(s.lists||={})[n.value]||=[];if(!list.includes(c))list.push(c);return true;}
 if(n.key==='every_in_list'&&n.children.some(x=>x.key==='list')){
  for(const person of s.lists?.[one(n,'list').value]||[]){
   if(r.check(one(n,'limit').children,person,s,p))r.execute(n.children.filter(x=>!['limit','list'].includes(x.key)),person,s,p);
  }return true;
 }
 if(['every_courtier','every_prisoner','every_vassal_or_below','every_liege_or_above'].includes(n.key)){
  for(const person of ({every_courtier:c.fixtureCourtiers,every_prisoner:c.fixturePrisoners,every_vassal_or_below:c.vassals,every_liege_or_above:c.fixtureLieges})[n.key]||[]){
   if(r.check(n.children.find(x=>x.key==='limit')?.children||[],person,s,p))r.execute(n.children.filter(x=>x.key!=='limit'),person,s,p);
  }return true;
 }
 if(n.key==='while'){assert(!r.check(one(n,'limit').children,c,s,p),'fixture has no residual title-revocation reasons');return true;}
 if(n.key==='release_from_prison'){c.is_imprisoned=false;c.imprisoner=undefined;return true;}
 if(n.key==='remove_trait'){c.traits=c.traits.filter(x=>x!==n.value);return true;}
 if(n.key==='remove_opinion'){const t=item('target'),m=one(n,'modifier').value;c.opinions=c.opinions.filter(o=>o.target!==t||o.modifier!==m);return true;}
 if(n.key==='remove_list_variable'){const t=item('target'),list=one(n,'name').value;c.lists[list]=(c.lists[list]||[]).filter(x=>x!==t);return true;}
 if(n.key==='add_character_modifier'||n.key==='add_county_modifier'){(c.modifiers||=[]).push(one(n,'modifier').value);return true;}
 if(n.key==='add_prestige'||n.key==='add_stress'){c[n.key.slice(4)]=(c[n.key.slice(4)]||0)+Number(n.value);return true;}
 if(n.key==='hd_dc_kit_fire_effect'){(s.eraEffects||=[]).push(one(n,'CATALYST').value);return true;}
 if(n.key==='every_house_member'||n.key==='every_player'||n.key==='every_in_list'||n.key==='random_vassal_or_below'){
  let a=n.key==='every_house_member'?c.members:n.key==='every_player'?s.wj_ty_emperor.players:n.key==='every_in_list'?c.lists[one(n,'variable').value]||[]:c.vassals;
  const limit=n.children.find(x=>x.key==='limit'),old=s.prev;s.prev=c;
  try{a=a.filter(x=>r.check(limit?.children||[],x,s,p));if(n.key==='random_vassal_or_below')a=a.slice(0,1);
   for(const x of a)r.execute(n.children.filter(x=>!['limit','variable'].includes(x.key)),x,s,p);
  }finally{s.prev=old;}return true;
 }
 if(n.key==='send_interface_message'){(c.messages||=[]).push({result:p.RESULT,crime:s.wj_ty_crime_number,author:s.wj_ty_proposer,target:s.wj_ty_target});return true;}
 if(n.key==='add_legitimacy'||n.key==='add_tyranny'){c[n.key.slice(4)]+=r.number(n,c,s,p);return true;}
 if(n.key==='set_relation_rival_effect'){c.rivals.push(item('TARGET'));return true;}
 if(n.key==='run_interaction'){
  assert.equal(one(n,'interaction').value,'imprison_interaction');assert.equal(one(n,'execute_threshold').value,'accept');
  assert.equal(one(n,'redirect').value,'no');
  const actor=item('actor'),recipient=item('recipient'),ns={...s,actor,puppet_or_actor:actor,recipient,is_puppet_action:!!actor.fixturePuppetAction,hook:false};
  for(const key of ['is_shown','is_valid_showing_failures_only','can_send','auto_accept'])assert(r.check(one(native,key).children,actor,ns),'native warrant gate '+key);
  for(const entry of one(native,'cost').children)assert.equal(r.number(entry,actor,ns),0,'only approved case waives native cost');
  r.execute(one(native,'on_accept').children,actor,ns);return true;
 }
 if(n.key==='imprison_character_effect'||n.key==='rightfully_imprison_character_effect'){
  // Engine boundary, with real production caller/arguments tested above.
  const target=item('TARGET'),jailer=item('IMPRISONER');assert(target!==jailer);
  if(target.failCustody)return true;
  target.prisonerOf=jailer;target.is_imprisoned=true;(target.custodyCalls||=[]).push({helper:n.key,jailer});
  return true;
 }
 if(n.key==='imprison'){const target=item('target');if(target.failCustody)return true;target.prisonerOf=c;target.is_imprisoned=true;(target.custodyCalls||=[]).push({helper:n.key,jailer:c});return true;}
 if(n.key==='consume_imprisonment_reasons'){const target=r.resolve(n.value,c,s,p);c.opinions=c.opinions.filter(o=>o.target!==target);return true;}
 if(['illegal_imprisonment_dread_effect','imprison_court_chaplain_consequences_effect','imprison_HoF_consequences_effect','imprison_attempt_escalates_rivalry_effect','stress_and_fulfillment_impact','add_clan_unity_interaction_effect','trigger_event'].includes(n.key)){(c.nativeCalls||=[]).push(n.key);return true;}
}});
const person=()=>({vars:{},lists:{},is_alive:true,is_adult:true,is_ai:false,is_imprisoned:false,session:true,current:true,manager:true,seat:true,portfolio:6,traits:[],rivals:[],opinions:[],gold:100,prestige:100,legitimacy:100,tyranny:0,score:2000,titles:[],governmentFlags:[],major_treasury_value:10,is_a_faction_member:false,is_landed_or_landless_administrative_or_theocratic:false});
function world(crime=1){
 const emperor=person(),justice=person(),author=person(),target=person(),sibling=person(),outsider=person();
 const title={vars:{},lists:{},holder:emperor},justiceTitle={holder:justice},house={vars:{},members:[target,sibling]};
 for(const c of [emperor,justice,author,target,sibling,outsider]){c['title:h_china']=title;c['title:e_minister_of_justice']=justiceTitle;c.top_liege=emperor;c.liege=emperor;}
 justice.titles=[justiceTitle];
 outsider.top_liege=outsider;emperor.players=[author,sibling,outsider];emperor.vassals=[target];target.house=sibling.house=house;
 author.vars={wj_ty_topic:10,wj_ty_tier:crime<=3?1:crime<=5?2:3,wj_ty_crime:crime,wj_ty_emperor:emperor,wj_ty_proposer:author,wj_ty_target:target,wj_ty_confirmed:1,wj_ty_new_ai:1};
 return {emperor,justice,author,target,sibling,outsider,title,scopes:{root:author,current_date:1000}};
}
const check=w=>r.check(triggers.WJ_ty_draft_valid.children,w.author,w.scopes),run=(n,w)=>r.run(n,w.author,w.scopes);
for(let i=1;i<=9;i++){
 const w=world(i);assert(check(w));assert.equal(r.resolve('WJ_ty_threshold',w.author,w.scopes),i<=3?650:i<=5?700:750);
 run('WJ_ty_commit',w);
 for(const c of [w.emperor,w.justice])assert(c.opinions.some(o=>o.target===w.target&&o.modifier==='WJ_ty_charge_'+i));
 assert.equal(w.emperor.legitimacy,100-(i<=3?15:i<=5?30:50));assert.equal(w.emperor.tyranny,i<=3?15:i<=5?25:35);
 assert.equal(w.target.rivals.includes(w.emperor),i>=6);assert.equal(w.target.traits.length,0);assert.equal(w.author.gold,100);
 assert.equal(w.sibling.messages[0].result,'granted');assert.equal(w.sibling.messages[0].crime,i);assert(!w.outsider.messages);
 run('WJ_ty_commit',w);assert.equal(w.sibling.messages.length,1,'no second settlement after finish');
}
for(const mutate of [w=>w.author.vars.wj_ty_memorial=1,w=>w.target.top_liege=w.outsider,w=>w.author.vars.wj_ty_target=w.author,w=>w.target.is_alive=false,w=>w.author.current=false,w=>w.author.vars.wj_ty_tier=3]){
 const w=world();mutate(w);assert(!check(w));run('WJ_ty_commit',w);assert.equal(w.emperor.tyranny,0);assert(!w.sibling.messages);
}
for(const reason of ['manager','score']){
 const w=world();if(reason==='manager')w.author.manager=false;else w.author.score=649;
 run('WJ_ty_crime_submit',w);assert.equal(w.emperor.tyranny,0);assert.equal(w.sibling.messages[0].result,reason==='manager'?'manager_refused':'refused');
}
// Remaining-duration inheritance, real consumption and other-realm exclusions.
for(const crime of [1,6]){
 const w=world(crime);run('WJ_ty_commit',w);const next=person();next['title:h_china']=w.title;
 w.scopes.current_date=1100;w.scopes.wj_ty_charge_source=w.emperor;w.scopes.wj_ty_charge_receiver=next;
 r.run('WJ_ty_charge_succeed',next,w.scopes,{CRIME:crime});assert.equal(next.opinions[0].until,crime===1?4650:null);
 next.opinions=[];w.emperor.opinions=[];r.run('WJ_ty_charge_succeed',next,w.scopes,{CRIME:crime});assert.equal(next.opinions.length,0,'consumed native reason stays consumed');
}
{const w=world(3);w.author.is_ai=true;w.author.traits=['deceitful'];w.target.rivals=[w.author];run('WJ_ty_crime_ai_consider',w);assert.equal(w.sibling.messages[0].result,'granted');assert(w.author.lobbied>0);}
{const w=world(1);run('WJ_ty_commit',w);w.author.vars={wj_ty_topic:10,wj_ty_tier:1,wj_ty_crime:1,wj_ty_emperor:w.emperor,wj_ty_proposer:w.author,wj_ty_target:w.target};assert(!check(w),'a live charge cannot be fabricated twice');w.emperor.opinions=[];assert(!check(w),'consuming a reason does not permit the same fabrication again');}
// Execute the actual office succession hook, not only its underlying helper.
{const w=world(1);run('WJ_ty_commit',w);const next=person();next['title:h_china']=w.title;next['title:e_minister_of_justice']=w.justice['title:e_minister_of_justice'];w.title.holder=next;
 for(const c of [w.target,w.author,w.justice])c.top_liege=next;
 const oa=defs('common/on_action/WJ_ty_justice_on_actions.txt').WJ_ty_charge_title_gain,s={root:next,title:w.title,previous_holder:w.emperor,current_date:1100};
 assert(r.check(one(oa,'trigger').children,next,s));r.execute(one(oa,'effect').children,next,s);assert.equal(next.opinions[0].until,4650);
}
const nativeOpinions=defs('common/opinion_modifiers/WJ_tingyi_opinions.txt');
for(let i=1;i<=9;i++)assert.equal(one(nativeOpinions['WJ_ty_charge_'+i],'imprisonment_reason').value,'yes');

// Public badges read the accused's existing charge records, even in saves made before the badges existed.
const chargeBlock=read('gui/window_character.gui').match(/hbox = \{\s*name = "WJ_ty_recorded_charges"[\s\S]*?^\t{4}\}/m);
assert(chargeBlock,'the character window must show recorded charges');
const chargeRow=parse(chargeBlock[0].replace(/\bblockoverride\s+"charge"\s*\{/g,'charge = {')).children[0];
const badges=chargeRow.children.filter(child=>child.key==='WJ_ty_charge_badge');
const chargeLoc=read('localization/simp_chinese/WJ_ty_justice_l_simp_chinese.yml');
const gradeConcepts=defs('common/game_concepts/WJ_tingyi_concepts.txt');
assert.equal(badges.length,9);
for(let i=1;i<=9;i++){
 const props=one(badges[i-1],'charge');
 assert.equal(one(props,'visible').value,`"[Character.MakeScope.Var('wj_ty_charge_${i}').IsSet]"`);
 assert.equal(one(props,'tooltip').value,'WJ_ty_charge_icon_'+i);
 const grade=i<=3?'minor':i<=5?'medium':'heavy';
 const id='wj_ty_crime_'+grade;
 assert(gradeConcepts[id],id);
 const tooltip=chargeLoc.split(/\r?\n/).find(line=>line.startsWith(' WJ_ty_charge_icon_'+i+':'));
 assert(tooltip?.includes('$WJ_ty_charge_'+i+'$')&&tooltip.includes('['+id+'|E]'),`wrong crime badge tooltip ${i}`);
 const detail='wj_ty_charge_concept_'+i;
 assert(gradeConcepts[detail],detail);
 assert(chargeLoc.includes(' WJ_ty_charge_'+i+':0 "['+detail+'|E]"'),'the native crime row must link to the specific charge');
 assert(chargeLoc.split(/\r?\n/).find(line=>line.startsWith(' game_concept_'+detail+'_desc:'))?.includes('['+id+'|E]'));
}

function arrest(action=1){
 const w=world();w.author.vars.wj_ty_topic=11;w.author.vars.wj_ty_tier=action;w.author.portfolio=4;
 w.emperor.opinions=[{target:w.target,modifier:action===2?'WJ_ty_charge_6':'WJ_ty_charge_1'}];return w;
}
for(const alreadyPrivate of [false,true])for(const puppetAction of [false,true]){
 const w=arrest();w.justice.fixturePuppetAction=puppetAction;if(alreadyPrivate){w.target.prisonerOf=w.author;w.target.is_imprisoned=true;}
 assert(check(w));run('WJ_ty_commit',w);assert.equal(w.target.prisonerOf,w.justice);
 assert.equal(w.target.custodyCalls[0].helper,alreadyPrivate?'imprison':'imprison_character_effect');
 assert(!w.justice.vars.wj_ty_warrant_target);assert(!w.justice.vars.wj_ty_warrant_court);
 assert.equal(w.sibling.messages[0].result,'granted');assert.equal(w.author.gold,100);
 if(!alreadyPrivate)assert(w.author.nativeCalls===undefined,'native consequences belong to the actual justice');
}
// Same HOUSE only: dead, foreign-realm and cadet-house people are outside the execution list.
{const w=arrest(2),child=person(),cadet=person(),dead=person(),foreign=person();
 for(const c of [child,dead,foreign]){c['title:h_china']=w.title;c.top_liege=w.emperor;c.house=w.target.house;}
 dead.is_alive=false;foreign.top_liege=w.outsider;cadet.top_liege=w.emperor;cadet.house={members:[cadet]};child.is_adult=false;
 w.target.house.members.push(child,dead,foreign);w.sibling.prisonerOf=w.author;w.sibling.is_imprisoned=true;
 assert(check(w));run('WJ_ty_commit',w);
 for(const c of [w.target,w.sibling,child])assert.equal(c.prisonerOf,w.justice);
 for(const c of [dead,foreign,cadet])assert(!c.prisonerOf);assert.equal(w.target.house.vars.wj_ty_house_arrest_cooldown,1);
 assert.equal(w.emperor.tyranny,0);assert.equal(w.emperor.legitimacy,100);assert.equal(w.author.gold,100);
 assert.equal(w.sibling.messages[0].result,'granted');assert(!w.justice.nativeCalls);
}
for(const mutate of [w=>w.justice.is_imprisoned=true,w=>w.justice.top_liege=w.outsider,w=>w.justice.house=w.target.house,w=>w.target.house.vars={wj_ty_house_arrest_cooldown:1},w=>w.emperor.opinions=[],w=>{w.emperor.opinions[0].modifier='WJ_ty_charge_1';w.target.traits=['murderer'];}]){
 const w=arrest(2);w.target.house.vars={};mutate(w);assert(!check(w));run('WJ_ty_commit',w);assert(!w.target.prisonerOf);
}
for(const mutate of [w=>w.justice['title:e_minister_of_justice'].holder=undefined,w=>w.justice.is_alive=false,w=>w.author.vars.wj_ty_target=w.justice]){
 const w=arrest();mutate(w);assert(!check(w));run('WJ_ty_commit',w);assert(!w.target.prisonerOf);
}
// No per-person reason gate: the family member needs no crime of their own.
{const w=arrest(2);w.target.house.vars={};w.sibling.opinions=[];run('WJ_ty_commit',w);assert.equal(w.sibling.prisonerOf,w.justice);}
for(const action of [1,2]){const w=arrest(action);w.target.failCustody=true;run('WJ_ty_commit',w);assert.equal(w.sibling.messages[0].result,'incomplete');assert(!w.target.house.vars.wj_ty_house_arrest_cooldown);
 if(action===2)assert(w.emperor.opinions.length,'family case consumes its main reason only after verified execution');
 // The native single-arrest acceptance consumes reasons before its imprisonment primitive; retain that native ordering.
}
{const w=arrest();w.author.is_ai=true;run('WJ_ty_arrest_ai_consider',w);assert.equal(w.target.prisonerOf,w.justice);assert(w.author.lobbied>0);}
// Native/private emperor restriction is independent of AI status; other AI and players remain eligible.
for(const ai of [false,true]){
 const w=arrest();w.emperor.is_ai=ai;
 for(const actor of [w.emperor,w.author,w.justice]){
  actor.is_ai=ai;assert.equal(r.check(triggers.WJ_ty_private_imprison_allowed.children,actor,{...w.scopes,actor,puppet_or_actor:actor}),actor!==w.emperor);
 }
 assert(!r.check(triggers.WJ_ty_private_imprison_allowed.children,w.author,{...w.scopes,actor:w.author,puppet_or_actor:w.emperor}));
 const s={...w.scopes,actor:w.emperor,puppet_or_actor:w.emperor,recipient:w.target};
 for(const key of ['is_shown','is_valid_showing_failures_only','can_send'])assert(!r.check(one(native,key).children,w.emperor,s));
 r.execute(one(native,'on_accept').children,w.emperor,s);assert(!w.target.prisonerOf,'old emperor acceptance cannot bypass the guard');
}
{const w=arrest(),s={...w.scopes,actor:w.justice,puppet_or_actor:w.justice,recipient:w.target,is_puppet_action:false};
 const cost=one(native,'cost');assert.equal(r.number(one(cost,'prestige'),w.justice,s),20);assert.equal(r.number(one(cost,'treasury'),w.justice,s),10,'ordinary justice costs are unchanged');
 w.title.holder=undefined;assert(r.check(triggers.WJ_ty_private_imprison_allowed.children,w.author,{...w.scopes,actor:w.author,puppet_or_actor:w.author}),'other courts remain valid when Han is absent');
}
// The separate regent interaction cannot send or complete an old request in Han.
{
 const regent=defs('common/character_interactions/00_diarch_interactions.txt').diarch_imprison_interaction;
 const guard='WJ_ty_diarch_imprison_allowed';
 const aiBlock=one(regent,'ai_will_do').children.find(node=>node.children?.some(member=>member.key===guard));
 assert.equal(one(aiBlock,'factor').value,'0');
 for(const isAI of [false,true]){
  const w=world(),foreign=person();
  w.outsider.is_ai=w.author.is_ai=isAI;
  foreign.top_liege=w.outsider;
  for(const [actor,recipient,allowed] of [[w.author,foreign,false],[w.outsider,w.target,false],[w.outsider,foreign,true]]){
   const s={...w.scopes,actor,recipient};
   assert.equal(r.check(triggers[guard].children,actor,s),allowed);
   const aiGate=one(aiBlock,guard);
   assert.equal(r.check([aiGate],actor,s),!allowed);
   for(const stage of ['is_shown','is_valid','can_send']){
    assert.equal(one(regent,stage).children[0].key,guard);
    if(!allowed)assert(!r.check(one(regent,stage).children,actor,s));
   }
   if(!allowed)for(const stage of ['on_auto_accept','on_accept','on_intermediary_decline','on_decline']){
    const flow=one(regent,stage).children;
    assert.equal(one(one(flow[0],'limit'),guard).value,'yes');
    r.execute(flow,actor,s);
    assert(!recipient.prisonerOf&&!actor.nativeCalls);
   }
  }
  w.title.holder=undefined;
  assert(r.check(triggers[guard].children,w.author,{...w.scopes,actor:w.author,recipient:w.target}));
 }
}
// Runtime vote, jurisdiction, offense scope and actual release control the amnesty.
for(const [score,held,legacyCooldown] of [[799,true,false],[800,false,false],[800,true,false],[800,true,true]]){
 const w=world(),s=w.scopes;
 w.legal='fixture_unclassified';
 const local=[w.target,w.sibling,w.author].map(c=>Object.assign(c,{is_imprisoned:held,imprisoner:held?w.justice:undefined}));
 const [unknown,heavy,war]=local;
 const foreign=person(),external=person(),charged=person();
 for(const c of [foreign,external,charged]){
  c['title:h_china']=w.title;c['title:e_minister_of_justice']=w.justice['title:e_minister_of_justice'];c.top_liege=w.outsider;
 }
 foreign.is_imprisoned=held;foreign.imprisoner=held?w.justice:undefined;
 foreign.traits=['adulterer'];
 external.is_imprisoned=held;external.imprisoner=held?w.outsider:undefined;
 w.emperor.faith={};charged.is_female=false;
 charged.top_liege=w.emperor;charged.traits=['adulterer'];charged.vars={wj_ty_charge_5:1000,wj_ty_charge_timed_5:1};
 w.justice.fixturePrisoners=held?[unknown,heavy,war,foreign]:[];
 w.emperor.vassals=[w.justice,unknown,heavy,war,charged];
 w.justice.opinions=[{target:unknown,modifier:w.legal},{target:foreign,modifier:w.legal},{target:heavy,modifier:'WJ_ty_charge_5'},
  {target:heavy,modifier:'attempted_murder_opinion'},{target:charged,modifier:'WJ_ty_charge_5'}];
 w.outsider.opinions=[{target:foreign,modifier:w.legal},{target:external,modifier:w.legal}];
 w.emperor.diarch=w.justice;w.emperor.oldAmnestyCooldown=legacyCooldown;
 w.author.vars.wj_ty_topic=19;w.author.vars.wj_ty_tier=1;delete w.author.vars.wj_ty_target;
 w.author.score=score;
 run('WJ_ty_commit',w);
 const passed=score>=800&&!legacyCooldown;
 assert.equal(w.emperor.legitimacy,100+(passed?100:0));
 assert.equal(w.justice.prestige,100+(passed?500:0));
 assert.equal(w.title.vars.wj_ty_amnesty_cooldown,passed?1:undefined);
 assert.equal(heavy.is_imprisoned,held);assert.equal(war.is_imprisoned,held);
 assert.equal(w.justice.opinions.filter(o=>o.target===heavy).length,2,'known attempted murder protects the whole case');
 assert.equal(external.is_imprisoned,held);assert.equal(w.outsider.opinions.length,2);
 assert(foreign.traits.includes('adulterer'),'Han custody does not erase a foreign subject’s public trait');
 assert.equal(unknown.is_imprisoned,held&&!passed);
 assert.equal(foreign.is_imprisoned,held&&!passed);
 assert.equal(charged.traits.includes('adulterer'),!passed);
 assert.equal(Object.hasOwn(charged.vars,'wj_ty_charge_5'),!passed);
 assert.deepEqual(s.eraEffects||[],passed&&held?['catalyst_hd_grand_amnesty_full']:[]);
}
// One-use warrant rejects a different recipient, new court/justice and stale callbacks.
{const w=arrest(),s={...w.scopes,actor:w.justice,recipient:w.target};assert(!r.check(triggers.WJ_ty_justice_warrant.children,w.justice,s));
 w.justice.vars.wj_ty_warrant_target=w.target;w.justice.vars.wj_ty_warrant_court=w.title;assert(r.check(triggers.WJ_ty_justice_warrant.children,w.justice,s));
 s.recipient=w.sibling;assert(!r.check(triggers.WJ_ty_justice_warrant.children,w.justice,s));
}
console.log('PASS concrete charges and public custody: offence/grade/reasons, penalties/refusal, expiry/succession/consumption, native single-arrest gates/cost/accept, same-house transfer, foreign/dead/cadet exclusions, absent or implicated justice, 5-year CD, narrow player/AI emperor guard and one-use warrant. Engine rendering, real prisoner transfer and natural AI timing NOT_RUN.');

for(const tier of [1,2,3]){
 const w=world(), s=w.scopes;
 w.emperor.faith={};
 w.target.is_female=false;
 w.author.vars.wj_ty_topic=21;w.author.vars.wj_ty_tier=tier;
 w.target.is_imprisoned=true;w.target.imprisoner=w.justice;
 w.target.vars.wj_ty_charge_1=1000;w.target.vars.wj_ty_charge_7=1000;
 w.target.traits=['adulterer','murderer'];
 w.justice.opinions=[{target:w.target,modifier:'WJ_ty_charge_1'},{target:w.target,modifier:'WJ_ty_charge_7'},
  {target:w.target,modifier:'attempted_murder_opinion'},{target:w.target,modifier:'fixture_unclassified'}];
 w.outsider.opinions=[{target:w.target,modifier:'WJ_ty_charge_1'}];
 run('WJ_ty_commit',w);
 assert.equal(s.wj_ty_pardon_changed,true);
 assert.equal(Object.hasOwn(w.target.vars,'wj_ty_charge_1'),false);
 assert.equal(Object.hasOwn(w.target.vars,'wj_ty_charge_7'),tier<3);
 assert.equal(w.target.traits.includes('adulterer'),tier===1);
 assert.equal(w.target.traits.includes('murderer'),tier<3);
 assert.equal(w.justice.opinions.some(o=>o.modifier==='attempted_murder_opinion'),tier<3);
 assert.equal(w.outsider.opinions.length,1);
 assert.equal(w.target.imprisoner,w.justice,'individual pardon never releases');
}
{
 const tr=defs('common/scripted_triggers/WJ_ty_military_matters_triggers.txt').WJ_ty_new_ai_session;
 const w=world(),a=w.author;
 a.seat=true;a.is_ai=true;a.vars.wj_ty_proposer=a;a.vars.wj_ty_emperor=w.emperor;
 for(const topic of [19,20,21,22]){
  a.vars.wj_ty_topic=topic;
  assert.equal(r.check(tr.children,a,w.scopes),topic<=21,'seasonal AI session reaches the actual new matters');
 }
}

{
 const text=read('gui/WJ_tingyi.gui');
 const ruler=text.slice(text.indexOf('text = WJ_ty_role_0 autoresize = no'),text.indexOf('text = WJ_ty_role_1 autoresize = no'));
 assert.match(ruler,/scrollbox = \{ position = \{ 0 34 \} size = \{ 185 310 \}[\s\S]+?position = \{ 0 282 \} size = \{ 160 51 \} text = WJ_ty_amnesty[^\n]+\n[^\n]*text = WJ_ty_era_title[^\n]+\n\} \} \}/);
 assert(282+51<=334,'amnesty is fully reachable within the imperial portfolio content');
 const routes=defs('common/character_interactions/WJ_tingyi_interactions.txt');
 const legacy=defs('common/character_interactions/00_vassal_interactions.txt');
 Object.assign(legacy,defs('common/character_interactions/zzzz_WJ_district_acceptance_00_vassal_interactions.txt'));
 for(const [oldName,newName,guard] of [
  ['pardon_interaction','WJ_ty_route_pardon_interaction','WJ_ty_native_public_pardon'],
  ['ask_for_pardon_interaction','WJ_ty_route_request_pardon_interaction','WJ_ty_native_public_pardon_request']
 ]){
  assert(one(legacy[oldName],'is_shown').children.some(n=>n.key===guard&&n.value==='no'));
  const branch=one(one(legacy[oldName],'on_accept'),'if');
  assert(one(branch,'limit').children.some(n=>n.key===guard&&n.value==='no'));
  assert.equal(one(one(routes[newName],'ai_will_do'),'base').value,'0');
 }
}
console.log('PASS amnesty hitbox and AI session; three individual pardon tiers preserve mixed heavy crimes, foreign reasons and custody.');

for(const score of [649,650]){
 const w=world(),a=w.author;
 Object.assign(a,{score,gold:30,prestige:50});
 Object.assign(a.vars,{wj_ty_memorial:1,wj_ty_topic:21,wj_ty_tier:1});
 w.target.vars.wj_ty_charge_1=1000;
 run('WJ_ty_pardon_submit',w);
 assert.equal(a.gold,20);assert.equal(a.prestige,30);
 assert.equal(a.vars.wj_ty_memorial_cooldown,1);
 assert.equal(Object.hasOwn(w.target.vars,'wj_ty_charge_1'),score<650);
 run('WJ_ty_pardon_submit',w);assert.equal(a.gold,20);
}
