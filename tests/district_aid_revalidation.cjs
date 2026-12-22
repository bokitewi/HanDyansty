'use strict';
// Execute production guards; engine relationships and native governor eligibility
// are fixtures, not a claim of in-game AI performance acceptance.
const assert=require('node:assert/strict');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=p=>byName(parse(read(p)));
const triggers=defs('common/scripted_triggers/WJ_zhongwai_triggers.txt');
delete triggers.WJ_zw_aid_reply_valid;
let engine;
engine=runner({effects:{},triggers,values:{},primitives:{
 WJ_zw_aid_reply_valid:(c,s,n)=>c.authorized===(n.value==='yes'),
 WJ_dd_central_candidate_trigger:()=>true, // District range is executed separately below.
 hd_warlord_trigger:(c,s,n)=>c.warlord===(n.value==='yes'),
 is_vassal_or_below_of:(c,s,n,p)=>c.top_liege===engine.resolve(n.value,c,s,p),
 tgp_celestial_military_governor_can_join_war_trigger:(c,s,n)=>{
  assert.equal(one(n,'TARGET_GOVERNOR').value,'scope:actor');
  assert.equal(one(n,'MINISTER_OF_WAR').value,'scope:recipient');
  return c.nativeEligible;
 }
}});
const event=defs('events/zzzz_WJ_zhongwai_native_aid_events.txt')['tgp_interaction_event.0010'];
const option=k=>event.children.find(n=>n.key==='option'&&one(n,'name').value===k);
const send=option('tgp_interaction_event.0010.b'),lapsed=option('WJ_zw_aid_lapsed_option');
for(const authorized of [false,true])for(const alive of [false,true])for(const sameRealm of [false,true])for(const warlord of [false,true])for(const eligible of [false,true]){
 const realm={},recipient={authorized,top_liege:realm},governor={is_alive:alive,top_liege:sameRealm?realm:{},warlord,nativeEligible:eligible};
 const s={recipient,actor:{},joining_governor:governor};
 const expected=authorized&&alive&&sameRealm&&!warlord&&eligible;
 assert.equal(engine.check(one(send,'trigger').children,recipient,s),expected);
 assert.equal(engine.check(one(one(send,'if'),'limit').children,recipient,s),expected,'click-time guard matches visibility');
 assert.equal(engine.check(one(lapsed,'trigger').children,recipient,s),!expected);
}
assert.equal(engine.check(one(send,'trigger').children,{authorized:true},{recipient:{top_liege:{}},actor:{}}),false);
const oldPetition=defs('events/WJ_district_expansion_events.txt')['WJ_district_expansion.10'];
const [expired]=one(one(oldPetition,'desc'),'first_valid').children;
assert.equal(expired.key,'triggered_desc');
assert.equal(one(one(expired,'trigger'),'WJ_dd_petition_reply_valid').value,'no');
assert.equal(one(expired,'desc').value,'WJ_dd_petition_expired_desc');
const expiredAck=oldPetition.children.find(n=>n.key==='option'&&one(n,'name').value==='WJ_dd_petition_expired_ack');
assert.equal(one(one(expiredAck,'trigger'),'WJ_dd_petition_reply_valid').value,'no');
assert.equal(one(expiredAck,'WJ_dd_petition_clear').value,'yes');
const aid=defs('common/character_interactions/WJ_district_aid_interactions.txt').wj_dd_request_aid_interaction;
assert.equal(one(one(aid,'can_send'),'WJ_dd_request_available_trigger').value,'yes');
assert.equal(one(aid,'ai_frequency').value,'3');
assert.equal(one(one(aid,'ai_targets'),'ai_recipients').value,'self');
assert(JSON.stringify(one(aid,'is_shown')).includes('WJ_dd_member_of_core_trigger'));
assert(JSON.stringify(one(aid,'ai_potential')).includes('WJ_dd_member_trigger'));
// Preview keeps old-member cleanup; each current member is cleared once before
// its individual removal trial. Existing production flood-fill checks live in public_release.cjs.
const preview=defs('common/scripted_effects/WJ_district_ui_effects.txt').WJ_dd_refresh_removal_preview_effect;
const loops=preview.children.filter(n=>n.key==='every_in_list');
assert.equal(loops.length,2);
assert.equal(one(loops[0],'variable').value,'wj_dd_ui_members');
assert.equal(one(loops[1],'variable').value,'wj_dd_members');
assert.deepEqual(loops[1].children.filter(n=>n.key==='remove_variable').map(n=>n.value),['wj_dd_ui_can_remove','wj_dd_name_next']);
const nameCleanup=defs('common/scripted_effects/WJ_district_name_effects.txt').WJ_dd_refresh_name_effect;
assert(!nameCleanup.children.some(n=>n.key==='every_in_list'),'obsolete name cleanup shares the current-member loop');
const graph=defs('common/scripted_effects/WJ_district_effects.txt').WJ_dd_check_connectivity_effect;
const disconnected=graph.children.find(n=>n.key==='if');
assert.equal(one(one(one(disconnected,'limit'),'any_in_list'),'variable').value,'wj_dd_unreachable');
assert(JSON.stringify(one(loops[1],'if')).includes('WJ_dd_check_connectivity_effect'));
// Only dispatching aid gains the actual central regent; district administration,
// title transfer and the old AI dispatch cadence keep their prior role gates.
const allTriggers={...defs('common/scripted_triggers/WJ_zhongwai_triggers.txt'),
 ...defs('common/scripted_triggers/zzzz_WJ_central_aid_officer_triggers.txt')};
let command;
command=runner({effects:{},triggers:allTriggers,values:{},primitives:{
 is_diarch_of_target:(c,s,n)=>command.resolve(n.value,c,s)?.diarch===c,
 has_diarchy_type:(c,s,n)=>c.diarchy===n.value,
 has_trait:(c,s,n)=>(c.traits||[]).includes(n.value),
 has_title:(c,s,n)=>(c.titles||[]).includes(n.value)||(n.value==='title:e_minister_grand_marshal'&&!!c.grandMarshal),
 has_realm_law:(c,s,n)=>(c.laws||[]).includes(n.value),
 government_has_mechanic:(c,s,n)=>(c.mechanics||[]).includes(n.value),
 government_allows:(c,s,n)=>(c.allows||[]).includes(n.value),
 WJ_inner_emperor_trigger:(c,s,n)=>!!c.emperor===(n.value==='yes'),
 WJ_dd_central_candidate_trigger:()=>true, // Existing district restriction covered separately.
 vassal_contract_has_flag:(c,s,n)=>(c.contracts||[]).includes(n.value),
 any_war_ally:(c,s,n,p)=>(c.allies||[]).some(x=>command.check(n.children,x,s,p)),
 any_war_enemy:(c,s,n,p)=>(c.enemies||[]).some(x=>command.check(n.children,x,s,p)),
 is_at_war_with:(c,s,n,p)=>(c.enemies||[]).includes(command.resolve(n.value,c,s,p)),
 hd_warlord_trigger:(c,s,n)=>!!c.warlord===(n.value==='yes'),
 is_leader_in_war:(c,s,n,p)=>{const war=command.resolve(n.value,c,s,p);return war.primary_defender===c||war.primary_attacker===c;},
 is_attacker:(c,s,n,p)=>c.primary_attacker===command.resolve(n.value,c,s,p),
 is_defender:(c,s,n,p)=>c.primary_defender===command.resolve(n.value,c,s,p),
},onEffect(n,c,s,p){
 if(n.key==='every_character_war'){
  for(const war of c.wars||[]){
   const prev=s.prev;s.prev=c;
   if(command.check(one(n,'limit').children,war,s,p))command.execute(n.children.filter(x=>x.key!=='limit'),war,s,p);
   s.prev=prev;
  }return true;
 }
 if(n.key==='add_defender'||n.key==='add_attacker'){(c[n.key]||=[]).push(command.resolve(n.value,c,s,p));return true;}
 if(n.key==='trigger_event'){(c.events||=[]).push(n.value||one(n,'id').value);return true;}
 if(n.key==='send_interface_toast'){(c.toasts||=[]).push(one(n,'title').value);return true;}
}});
const manual=defs('common/character_interactions/zzzz_WJ_district_native_aid_interactions.txt').celestial_send_military_aid_interaction;
for(const role of ['taiwei','regent','zhongwai','emperor-low','emperor-high'])for(const ai of [false,true])for(const stale of [false,true]){
 const sovereign={emperor:true,is_alive:true,is_imprisoned:false,is_ai:ai,mechanics:['administrative'],allows:['merit'],laws:role==='emperor-low'?['celestial_bureaucracy_1']:['celestial_bureaucracy_2']};sovereign.top_liege=sovereign;
 const office={is_alive:true,is_imprisoned:false,is_ai:ai,top_liege:sovereign,liege:sovereign,titles:role==='taiwei'?['title:e_minister_of_war']:[],traits:role==='zhongwai'?['WJ_zhongwai']:[]};sovereign.diarch=office;
 const actor=role.startsWith('emperor')?sovereign:office;
 const beneficiary={is_alive:true,is_imprisoned:false,is_ai:false,is_landed:true,top_liege:sovereign};
 const officer={is_alive:true,is_imprisoned:false,highest_held_title_tier:5,grandMarshal:true,top_liege:sovereign,allies:[]};
 const s={root:actor,actor,recipient:beneficiary,secondary_recipient:officer};
 if(stale)actor.is_imprisoned=true;
 const allowed=!stale&&(role==='taiwei'||role==='emperor-high');
 assert.equal(command.check(one(manual,'can_send').children,actor,s),allowed,role+'/'+ai+'/'+stale);
 assert.equal(command.check(one(one(one(manual,'on_accept'),'if'),'limit').children,actor,s),allowed,'final/'+role);
 assert.equal(command.check(one(manual,'ai_potential').children,actor,s),allowed,'native AI role/crown gate/'+role);
 if(allowed){
  beneficiary.wars=[{primary_defender:beneficiary,primary_attacker:{}}];
  command.execute(one(manual,'on_accept').children,actor,s);
  assert.deepEqual(beneficiary.wars[0].add_defender,[officer]);assert.deepEqual(actor.toasts,['celestial_send_military_aid_confirmation']);
 }
}
// Current recipient must be the native minister, not a former regent or Zhongwai.
for(const held of [false,true]){
 const realm={top_liege:null};realm.top_liege=realm;
 const c={is_alive:true,is_imprisoned:false,top_liege:realm,titles:held?['title:e_minister_of_war']:[]};
 assert.equal(command.check(allTriggers.WJ_zw_aid_reply_valid.children,c,{actor:{top_liege:realm}}),held);
}
const fs=require('node:fs');const native=fs.readFileSync('E:/SteamLibrary/steamapps/common/Crusader Kings III/game/common/character_interactions/10_tgp_interactions.txt','utf8');
const live=read('common/character_interactions/zzzz_WJ_district_native_aid_interactions.txt');
const redirect=one(defs('common/character_interactions/zzzz_WJ_district_native_aid_interactions.txt').celestial_request_military_aid_interaction,'redirect');
const nativeRedirect=one(byName(parse(native)).celestial_request_military_aid_interaction,'redirect');
assert.equal(live.slice(redirect.start,redirect.end).replace(/\r/g,''),native.slice(nativeRedirect.start,nativeRedirect.end).replace(/\r/g,''));
const rangeTrigger=defs('common/scripted_triggers/WJ_district_war_triggers.txt').WJ_dd_central_candidate_trigger;
let range;range=runner({effects:{},triggers:{},values:{},primitives:{
 WJ_dd_head_trigger:(c,s,n)=>!!c.head===(n.value==='yes'),
 WJ_dd_member_trigger:(c,s,n)=>!!c.member===(n.value==='yes'),
 WJ_dd_member_of_core_trigger:(c,s,n,p)=>c.core===range.resolve(one(n,'CORE').value,c,s,p),
}});
for(const beneficiaryHead of [false,true])for(const member of [false,true])for(const head of [false,true]){
 const beneficiary={head:beneficiaryHead},officer={member,head};
 assert.equal(range.check(rangeTrigger.children,officer,{},{BENEFICIARY:beneficiary}),!member||head,'central aid excludes every district member, with the head exception, for every beneficiary');
}
const realm={},core={tier:4,vars:{wj_dd_core:1}},otherCore={tier:4,vars:{wj_dd_core:1}};
const head={is_landed:true,head:true,primary_title:core,top_liege:realm};
for(const kind of ['member','outside','wrong-head','head']){
 const actor={is_landed:true,member:kind!=='outside',head:kind==='head',core:kind==='outside'?otherCore:core,top_liege:realm};
 const recipient=kind==='wrong-head'?{...head,primary_title:otherCore}:head;
 assert.equal(range.check(one(aid,'is_shown').children,actor,{actor,recipient}),kind==='member','internal request goes only to the actual district head/'+kind);
}
const centralRequest=defs('common/character_interactions/zzzz_WJ_district_native_aid_interactions.txt').celestial_request_military_aid_interaction;
const districtGate=one(centralRequest,'is_shown').children[0];
for(const [member,head,expected]of [[true,false,false],[true,true,true],[false,false,true]]){
 const actor={member,head};assert.equal(range.check([districtGate],actor,{actor}),expected,'central request membership boundary');
}
{
 const militaryOrders=defs('common/character_interactions/WJ_district_command_interactions.txt');
 assert(!militaryOrders.wj_dd_command_interaction);
 const combined=defs('common/scripted_effects/WJ_district_order_effects.txt');
 const expectedEffects={force:'WJ_dd_force_conviction_effect',justice:'WJ_dd_send_to_justice_effect',self:'WJ_dd_self_imprison_effect',execute:'WJ_dd_execute_effect'};
 for(const [name,effect] of Object.entries(expectedEffects)){
  const item=militaryOrders['wj_dd_order_'+name+'_interaction'],guard='WJ_dd_order_'+name+'_trigger';
  assert.equal(one(item,'category').value,'interaction_category_wj_district');
  assert(!item.children.some(n=>n.key==='send_option'));
  assert.equal(one(one(item,'needs_confirmation'),'always').value,name==='execute'?'yes':'no');
  assert.equal(one(one(item,'is_valid'),guard).value,'yes');
  assert(!item.children.some(n=>n.key==='can_send'));
for(const [section,rule] of [['use_diplomatic_range','hd_gx_range_use_engine_trigger'],['is_valid_showing_failures_only','hd_gx_range_valid_trigger']]){
 const range=one(item,section);
 assert.deepEqual(range.children.map(x=>x.key),[rule]);
 assert.deepEqual(one(range,rule).children.map(x=>[x.key,x.value]),[['ACTOR','scope:actor'],['RECIPIENT','scope:recipient']]);
}

  const engine=runner({effects:{WJ_dd_resolve_order_effect:combined.WJ_dd_resolve_order_effect},
   primitives:{[guard]:(c,s)=>s.recipient.eligible},onEffect(n,c,s){
    if(n.key===effect){assert.equal(s.wj_dd_commander,s.actor);assert.equal(s.wj_dd_beneficiary,s.actor);assert.equal(s.wj_dd_target,s.recipient);s.outcome='executed';return true;}
    if(n.key==='send_interface_message'){s.outcome='blocked';return true;}
    return false;
   }});
  for(const eligible of [false,true]){
   const scopes={actor:{},recipient:{eligible}};
   engine.execute(one(item,'on_accept').children,{},scopes);
   assert.equal(scopes.outcome,eligible?'executed':'blocked');
  }
 }
}
{
 const petitionFile='events/WJ_district_expansion_events.txt';
 const petition=defs(petitionFile)['WJ_district_expansion.10'];
 const district=defs('events/WJ_district_events.txt');
 const replies=defs('events/dlc/tgp/tgp_interaction_events.txt');
 const local=read('localization/simp_chinese/mechanisms/WJ_military_and_districts_l_simp_chinese.yml');
 const ward=runner({effects:{},triggers:{},values:{},primitives:{
  WJ_inner_emperor_trigger:(c)=>!!c.emperor,
  WJ_zw_valid:(c)=>!!c.zhongwai,
  WJ_central_military_handler:(c)=>!!c.taiwei,
 }});
 const opening=(letter,receiver)=>{
  const node=one(letter,'opening');
  if(node.value)return node.value;
  const hit=one(node,'first_valid').children.find(n=>n.key==='desc'||ward.check(one(n,'trigger').children,receiver,{}));
  return hit.key==='desc'?hit.value:one(hit,'desc').value;
 };
 const hanCourt={governmentFlags:['government_is_celestial']};
 const otherCourt={governmentFlags:[]};
 const phrase=(key)=>local.match(new RegExp('^ '+key+':0 "([^"\\r\\n]*)"','m'))?.[1];
 for(const [letter,receiver,wanted] of [
  [petition,{emperor:true},'陛下：'],
  [petition,{zhongwai:true},'谨呈都督中外：'],
  [event,{emperor:true,top_liege:hanCourt},'陛下：'],
  [event,{taiwei:true,top_liege:hanCourt},'谨呈太尉：'],
  [district['WJ_district.200'],{},'谨呈都督：'],
  [district['WJ_district.201'],{},'军援回书：'],
  [replies['tgp_interaction_event.0016'],{top_liege:hanCourt},'调兵令：'],
 ]) assert.equal(phrase(opening(letter,receiver)),wanted);
 assert.equal(opening(event,{taiwei:true,top_liege:otherCourt}),'tgp_interaction_event.0010.opening');
 const requests=defs('common/character_interactions/WJ_district_expansion_interactions.txt');
 for(const kind of ['create','expand']){
  const menu=one(requests['wj_dd_petition_'+kind+'_ai'],'is_shown');
  const oldCourtGate=one(menu,'NOT');
  const emperor={},other={};
  const owner={'title:h_china':{holder:emperor}};
  assert(!ward.check([oldCourtGate],owner,{actor:{top_liege:emperor}}));
  assert(ward.check([oldCourtGate],owner,{actor:{top_liege:other}}));
 }
 const wars=defs('common/scripted_triggers/WJ_district_war_triggers.txt').WJ_dd_aid_wars_trigger;
 const failure=one(wars,'custom_description');
 assert.equal(one(failure,'text').value,'target_is_not_war_leader');
 assert.equal(one(failure,'object').value,'scope:wj_dd_checked_beneficiary');
 assert.equal(one(one(one(failure,'any_character_war'),'scope:wj_dd_checked_beneficiary'),'is_leader_in_war').value,'prev');
 assert(!phrase('WJ_zw_request_aid_desc').includes('军事总督'));
 assert(!phrase('WJ_zw_request_aid_desc').includes('$celestial_request_military_aid_interaction_desc$'));
}
console.log('PASS: role-specific letter openings, war leader warning, standing Han petition gates, and aid tooltip copy.');
console.log('PASS: reply revalidation, restored internal request, original ministry redirect, Taiwei-only office authority, player/AI crown levels and final native war joining and global district-member filtering. Engine timing remains untested.');
