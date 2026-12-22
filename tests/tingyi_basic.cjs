'use strict';
const docket=require('./helpers/tingyi_docket');
// node tests/tingyi_basic.cjs
// Executes the production CK3 AST. Native relationships, timed markers and treasury are
// supplied as fixture primitives; GUI rendering and engine lifetime still need a game test.
const assert=require('node:assert/strict'),fs=require('node:fs');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=p=>{const text=read(p);assert(text,'Missing production definitions: '+p);return byName(parse(text));};
const merge=(...files)=>Object.assign({},...files.map(defs));
const effects=merge('common/scripted_effects/WJ_ty_reward_ai_effects.txt','common/scripted_effects/WJ_tingyi_memorial_effects.txt','common/scripted_effects/WJ_inner_court_effects.txt','common/scripted_effects/WJ_tingyi_effects.txt','common/scripted_effects/WJ_tingyi_appointment_effects.txt','common/scripted_effects/WJ_tingyi_picker_effects.txt','common/scripted_effects/WJ_tingyi_local_picker_effects.txt','common/scripted_effects/WJ_tingyi_removal_effects.txt');
Object.assign(effects,merge('common/scripted_effects/WJ_ty_peerage_land_effects.txt','common/scripted_effects/WJ_ty_military_matters_effects.txt','common/scripted_effects/WJ_ty_law_matters_effects.txt'));
effects.WJ_ty_personnel_broadcast_success=defs('common/scripted_effects/WJ_ty_personnel_ai_effects.txt').WJ_ty_personnel_broadcast_success;
Object.assign(effects,defs('common/scripted_effects/WJ_pq_effects.txt'));
const triggers=merge('common/scripted_triggers/WJ_contract_privilege_triggers.txt','common/scripted_triggers/WJ_gs_triggers.txt','common/scripted_triggers/WJ_pq_triggers.txt','common/scripted_triggers/WJ_ty_reward_ai_triggers.txt','common/scripted_triggers/WJ_tingyi_memorial_triggers.txt','common/scripted_triggers/WJ_tingyi_triggers.txt','common/scripted_triggers/WJ_kaoke_triggers.txt','common/scripted_triggers/WJ_real_fief_triggers.txt','common/scripted_triggers/WJ_tingyi_appointment_triggers.txt','common/scripted_triggers/WJ_tingyi_removal_triggers.txt','common/scripted_triggers/WJ_tingyi_court_position_triggers.txt',
 'common/scripted_triggers/WJ_inner_court_triggers.txt','common/scripted_triggers/WJ_court_context_triggers.txt',
 'common/scripted_triggers/zz_WJ_chinese_coronation_triggers.txt','common/scripted_triggers/10_tgp_triggers.txt','common/scripted_triggers/WJ_mufu_triggers.txt','common/scripted_triggers/WJ_district_military_triggers.txt','common/scripted_triggers/WJ_han_jin_office_triggers.txt');
Object.assign(triggers,merge('common/scripted_triggers/WJ_ty_military_matters_triggers.txt','common/scripted_triggers/WJ_ty_law_matters_triggers.txt'));
const values=merge('common/script_values/WJ_peerage_values.txt','common/script_values/WJ_tingyi_values.txt','common/script_values/WJ_tingyi_attitude_social_values.txt','common/script_values/WJ_tingyi_attitude_values.txt');
Object.assign(effects,defs('common/scripted_effects/WJ_ty_support_effects.txt'));
Object.assign(triggers,defs('common/scripted_triggers/WJ_ty_support_triggers.txt'));
const sg=merge('common/scripted_guis/WJ_capital_grant_guis.txt','common/scripted_guis/WJ_court_prison_guis.txt','common/scripted_guis/WJ_pq_guis.txt','common/scripted_guis/WJ_tingyi_guis.txt','common/scripted_guis/WJ_ty_memorial_guis.txt','common/scripted_guis/WJ_tingyi_picker_guis.txt','common/scripted_guis/WJ_tingyi_local_picker_guis.txt','common/scripted_guis/WJ_tingyi_removal_guis.txt','common/scripted_guis/WJ_tingyi_native_picker_guis.txt','common/scripted_guis/WJ_tingyi_native_routes.txt','common/scripted_guis/WJ_relation_display.txt'),opinions=defs('common/opinion_modifiers/WJ_tingyi_opinions.txt');
Object.assign(sg,merge('common/scripted_guis/WJ_ty_peerage_guis.txt','common/scripted_guis/WJ_ty_military_matters_guis.txt','common/scripted_guis/WJ_ty_law_matters_guis.txt'));
const entry=defs('common/character_interactions/WJ_tingyi_interactions.txt').WJ_tingyi_interaction;
Object.assign(sg,defs('common/scripted_guis/WJ_ty_peerage_guis.txt'));
Object.assign(sg,defs('common/scripted_guis/WJ_ty_official_matters_guis.txt'));
Object.assign(sg,merge('common/scripted_guis/WJ_ty_justice_guis.txt','common/scripted_guis/WJ_ty_war_guis.txt','common/scripted_guis/WJ_ty_route_guis.txt','common/scripted_guis/WJ_tianjia_era_guis.txt'));
Object.assign(triggers,defs('common/scripted_triggers/WJ_ty_peerage_triggers.txt'));
Object.assign(triggers,defs('common/scripted_triggers/WJ_ty_official_matters_triggers.txt'));
Object.assign(triggers,defs('common/scripted_triggers/WJ_ty_justice_triggers.txt'));
Object.assign(effects,defs('common/scripted_effects/WJ_ty_peerage_effects.txt'));
Object.assign(effects,defs('common/scripted_effects/WJ_ty_official_matters_effects.txt'));
Object.assign(effects,defs('common/scripted_effects/WJ_ty_justice_effects.txt'));
Object.assign(values,defs('common/script_values/WJ_ty_peerage_values.txt'));
Object.assign(values,defs('common/script_values/WJ_ty_law_matters_values.txt'));
Object.assign(values,defs('common/script_values/WJ_ty_new_matters_values.txt'));
// Validate named people at the actual notification dispatch, not only its title key.
const notificationLoc=Object.fromEntries([...['WJ_tingyi_memorial_l_simp_chinese.yml','WJ_tingyi_l_simp_chinese.yml','WJ_ty_peerage_l_simp_chinese.yml'].flatMap(file=>[...read('localization/simp_chinese/'+file).matchAll(/^\s*(WJ_\w+):\d*\s+("(?:\\.|[^"\\])*")/gm)].map(m=>[m[1],JSON.parse(m[2])]))]);
// Test only the native localization functions used by these notices. This renders
// the real localized branches from saved data; it does not simulate CK3 font/layout
// or prove that the engine serializes a named list into its message data context.
const vm=require('node:vm');
function notificationText(key,scopes,item=null,depth=0,scoped=true){
 if(!key)return '';
 assert(depth<50,'cyclic notification localization '+key);
 assert(Object.hasOwn(notificationLoc,key),'missing notification localization '+key);
 const wrap=raw=>({
  get GetShortUIName(){assert(raw,'missing saved character in '+key);return raw.uiName||raw.name;},
  Custom:id=>{assert(raw,'missing saved character in '+key);assert.equal(id,'WJ_GetLinkedUIName');return raw.linkedName||raw.uiName||raw.name;},
  get GetPositionName(){assert(raw,'missing saved council task in '+key);return raw.label||raw.position;},
  get GetName(){assert(raw,'missing title in '+key);return raw.name||raw.id;},
  get GetHolder(){assert(raw?.holder,'missing actual successor in '+key);return wrap(raw.holder);},
  CalcTriggeredNameNoTooltip:()=>{assert(raw,'missing court-position type in '+key);return raw.label||raw.name;},
 });
 const env={
   Select_CString:(condition,yes,no)=>condition?yes:no,
  TopScope:{GetValue:name=>{assert(Object.hasOwn(scopes,name),key+': missing '+name);return scopes[name];}},
  SCOPE:{GetFlagName:name=>scoped?(scopes[name]||'').slice(5):'',sC:name=>scoped?wrap(scopes[name]):{GetShortUIName:''}},
  Localize:ref=>notificationText(ref,scopes,item,depth+1,false),
  SelectLocalization:(condition,yes,no)=>notificationText(condition?yes:no,scopes,item,depth+1,false),
  EqualTo_CFixedPoint:(a,b)=>a===Number(String(b).replace('(CFixedPoint)','')),
  Not:a=>!a,
  DataModelHasItems:list=>list.length>0,
  DataModelJoinList:(list,text,separator)=>list.map(x=>notificationText(text,scopes,x,depth+1)).join(notificationText(separator,scopes,item,depth+1)),
  THIS:{Title:wrap(item),CourtPositionType:wrap(item)},
 };
 // Native effect desc registers event aliases; global localized strings do not.
 if(scoped)for(const [name,value]of Object.entries(scopes))if(name.startsWith('wj_ty_'))env[name]=wrap(value);
 return notificationLoc[key].replace(/\$([A-Za-z0-9_]+)\$/g,(_,ref)=>notificationText(ref,scopes,item,depth+1,scoped))
  .replace(/\[([^\[\]]+)\]/g,(_,raw)=>{
   const [expr]=raw.split('|');
   if(/^[a-z_]+$/.test(expr))return '<'+expr+'>'; // Native concept links, not case data.
   try{return String(vm.runInNewContext(expr,env,{timeout:1000}));}
   catch(error){throw new Error(key+': '+expr+': '+error.message);}
  });
}

function nativeNoticeDescription(node,c,s,p={}){
 const keys=[];
 const visit=nodes=>{for(const n of nodes){
  if(n.key==='first_valid'){
   for(const child of n.children){
    if(child.key==='triggered_desc'&&!r.check(one(child,'trigger').children,c,s,p))continue;
    visit(child.key==='desc'?[child]:child.children.filter(x=>x.key!=='trigger'));break;
   }
  }else if(n.key==='triggered_desc'){
   if(r.check(one(n,'trigger').children,c,s,p))visit(n.children.filter(x=>x.key!=='trigger'));
  }else if(n.key==='desc'){
   if(n.children)visit(n.children);else keys.push(n.value.replace(/\$([A-Z_]+)\$/g,(_,key)=>p[key]));
  }}
 };
 if(node.children)visit(node.children);else keys.push(node.value.replace(/\$([A-Z_]+)\$/g,(_,key)=>p[key]));
 return keys;
}
// Read the actual native key; a test-only alias hid the missing runtime key.
notificationLoc.line_break=JSON.parse(read('E:/SteamLibrary/steamapps/common/Crusader Kings III/game/localization/simp_chinese/general_tooltips_l_simp_chinese.yml').match(/^\s*line_break:\d*\s+(".*")/m)[1]);
assert.equal(notificationLoc.line_break,'\n');
const noticeBody=(message,scopes)=>message.descriptionKeys.map(key=>notificationText(key,scopes)).join('')+(message.details?'\n'+message.details:'');

// CK3's description parser is stricter than balanced braces or the offline
// rendering fixture: triggered_desc accepts only trigger and desc directly.
function assertNativeDescriptionGrammar(node,file){
 if(node.key==='triggered_desc')for(const child of node.children||[])
  assert(['trigger','desc'].includes(child.key),file+': triggered_desc cannot directly contain '+child.key);
 for(const child of node.children||[])assertNativeDescriptionGrammar(child,file);
}
for(const file of ['common/scripted_effects/WJ_tingyi_memorial_effects.txt','events/WJ_tingyi_events.txt'])assertNativeDescriptionGrammar(parse(read(file)),file);
assert.throws(()=>assertNativeDescriptionGrammar(parse('triggered_desc = { trigger = { always = yes } first_valid = { desc = bad } }'),'invalid first_valid'),/cannot directly contain first_valid/);
assert.throws(()=>assertNativeDescriptionGrammar(parse('triggered_desc = { trigger = { always = yes } triggered_desc = { trigger = { always = yes } desc = bad } }'),'invalid nested condition'),/cannot directly contain triggered_desc/);

// Native type constants exist for the whole dispatch even when nobody holds them.
// Supply the same effective type set as the route/removal suites, not four samples.
const courtTypeIds=[...new Set([...read('common/scripted_triggers/WJ_tingyi_court_position_triggers.txt').matchAll(/court_position = ([A-Za-z0-9_]+)/g)].map(m=>m[1]))];
let r;
const member=(n,k)=>n.children?.find(x=>x.key===k);
{
 const nativeRoot='E:/SteamLibrary/steamapps/common/Crusader Kings III/game/';
 const messages=defs('common/messages/WJ_tingyi_memorial_messages.txt');
 const nativeMessages=defs(nativeRoot+'common/messages/00_messages.txt');
 const nativeFilters=defs(nativeRoot+'common/message_filter_types/00_message_filter_types.txt');
 assert.equal(one(nativeFilters.event_outcome,'display').value,'toast','the shared event filter overrides a feed request');
 const groupFile='common/message_group_types/WJ_court_affairs.txt';
 const filterFile='common/message_filter_types/WJ_court_affairs.txt';
 for(const file of [groupFile,filterFile])assert(read(file).startsWith('\ufeff'));
 const settingsGui='gui/window_message_settings.gui';
 for(const file of [settingsGui,'common/message_group_types/00_message_group_types.txt','common/message_filter_types/00_message_filter_types.txt']){
  assert(read(nativeRoot+file),file+' should be loaded from the base game');
  assert(!read(file),file+' should not be shadowed by Beta');
 }
 assert(!read('descriptor.mod').includes('replace_path="common/message_'));
 assert(read(nativeRoot+settingsGui).includes('GetMessageGroupItems'));
 assert(read('gui/hud.gui').includes('[ToggleMessageSettings]'));
 assert(read(nativeRoot+'gui/hud_notification_templates.gui').includes("ToggleGameViewData('message_settings', FeedMessageItem.GetPlayerMessageItem.GetType)"));
 const groups=defs(groupFile);
 const filters=defs('common/message_filter_types/WJ_court_affairs.txt');
 assert(groups.wj_court_affairs);
 for(const [key,filter] of [['deliberation_result','deliberation'],['memorial_result','memorial'],['proclamation','proclamation']]){
  const type=messages['WJ_ty_'+key+'_message'],filterKey='wj_court_'+filter;
  assert.equal(one(type,'title').value,'event_message_title');
  assert.equal(one(type,'desc').value,'WJ_ty_notice_message_text');
  assert.equal(one(type,'message_filter_type').value,filterKey);
  assert(!member(type,'display'));
  assert.equal(one(filters[filterKey],'group').value,'wj_court_affairs');
  assert.equal(one(filters[filterKey],'display').value,'feed');
  assert.equal(one(filters[filterKey],'auto_pause').value,'no');
  assert.equal(one(filters[filterKey],'always_show').value,'no');
 }
 const hook=messages.WJ_ty_memorial_hook_notice;
 assert.equal(one(hook,'display').value,'popup');
 assert.equal(one(hook,'desc').value,'event_message_text');
 assert(!member(hook,'message_filter_type'));
 assert.equal(notificationLoc.WJ_ty_notice_message_text,'$DESCRIPTION$\n$EFFECT$','the native effect slot contains only pure metadata, never the original settlement');
 const payment=one(effects.WJ_ty_mem_payment_toast,'send_interface_toast');
 const type=nativeMessages[one(payment,'type').value];
 assert.equal(one(type,'title').value,'event_message_title');
 assert.equal(one(type,'desc').value,'event_message_text','settled payments carry text, not a second execution/effect block');
 const filter=member(type,'message_filter_type');
 assert.equal(filter?one(nativeFilters[filter.value],'display').value:one(type,'display').value,'toast');
}
console.log('PASS: message definitions bind dynamic text and preserve feed/toast/popup routing against native filters.');
// Personnel notices display the shared court name for each saved character.
{
 const emperor={name:'刘协',uiName:'汉，刘协',linkedName:'汉天子 刘协'};
 const chancellor={name:'董卓',uiName:'相国，董卓',linkedName:'相国 董卓'};
 const minister={name:'杨彪',uiName:'，杨彪',linkedName:'太尉 杨彪'};
 const local={name:'鲁肃',uiName:'太守，鲁肃',linkedName:'临淮太守 鲁肃'};
 const scopes={wj_ty_proposer:emperor,wj_ty_target:chancellor,wj_ty_notice_incumbent:minister,wj_ty_notice_office:'flag:WJ_ty_office_8',wj_ty_notice_old_office:'flag:WJ_ty_office_4'};
 for(const kind of ['fill','replace','swap','chancellor','outer','inner','local','depose']){
  const key='WJ_ty_notice_request_'+kind,text=notificationText(key,scopes);
  assert(text.startsWith(emperor.linkedName),key+': the emperor retains the full title');
  assert(text.includes(chancellor.linkedName),key+': the chancellor is named once');
  assert(!text.includes('相国相国'),key+': duplicated office rank');
  const territorial=notificationText(key,{...scopes,wj_ty_target:local});
  assert(territorial.includes(local.linkedName),key+': the local office is preserved');
  if (['replace','swap'].includes(kind)) assert(text.includes(minister.linkedName),key+': the outgoing minister retains the office');
 }
}
console.log('PASS: dynamic titles on all eight personnel notice branches. Native rendering NOT_RUN.');
{
 const native=read('E:/SteamLibrary/steamapps/common/Crusader Kings III/game/localization/simp_chinese/council_tasks_l_simp_chinese.yml');
 const revised=read('localization/simp_chinese/replace/zz_WJ_conversion_notice_names_l_simp_chinese.yml');
 const selector="[Select_CString(ObjectsEqual(councillor_liege.Self, GetTitleByKey('h_china').GetHolder.Self), councillor_liege.Custom('WJ_GetLinkedUIName'), councillor_liege.GetShortUINamePossessive)]";
 const keys=['liege_converting_county_desc','liege_stopped_converting_county_desc','liege_converted_county_desc'];
 const lines=revised.trim().split(/\r?\n/).slice(1);
 assert.equal(lines.length,keys.length);
 for(const [idx,key] of keys.entries()){
  const original=native.split(/\r?\n/).find(line=>line.trimStart().startsWith(key+':'));
  assert(lines[idx].includes(selector));
  assert.equal(lines[idx].replace(selector,'[councillor_liege.GetShortUINamePossessive]'),original);
 }
 const emperor={Self:1,GetShortUINamePossessive:'刘协',Custom:id=>id==='WJ_GetLinkedUIName'?'汉天子 刘协':''};
 const duke={Self:2,GetShortUINamePossessive:'曹操',Custom:()=>''};
 for(const [ruler,target] of [[emperor,'汉天子 刘协'],[duke,'曹操']]){
  assert.equal(vm.runInNewContext(selector.slice(1,-1),{
   councillor_liege:ruler,
   GetTitleByKey:key=>({GetHolder:key==='h_china'?emperor:undefined}),
   ObjectsEqual:(a,b)=>a===b,
   Select_CString:(cond,yes,no)=>cond?yes:no,
  }),target);
 }
}
console.log('PASS: conversion messages replace the emperor name only and preserve all three vanilla descriptions.');
const primitive={
 'vassal_contract_obligation_level:celestial_provinces':(c,s,n)=>(c.provinceContract ?? 0)===Number(n.value),
 vassal_contract_has_flag:(c,s,n)=>(c.contractFlags||[]).includes(n.value),
 is_military_candidate_trigger:(c,s,n)=>Boolean(c.militaryCandidate)===(n.value==='yes'),
 is_courtier_of:(c,s,n,p)=>(r.resolve(n.value,c,s,p)?.every_courtier||[]).includes(c),
 hd_is_any_ministry_title_trigger:(c,s,n)=>Boolean(c.ministerTitle)===(n.value==='yes'),
 WJ_celestial_is_governor_trigger:c=>!!c.is_governor,
 WJ_has_celestial_province_contract_trigger:c=>!!c.provinceContract,
tgp_has_minister_title:(c,s,n)=>(c.titles||[]).some(t=>t.ministerTitle)===(n.value==='yes'),
tgp_is_minister_title:(t,s,n)=>!!t.ministerTitle===(n.value==='yes'),
 WJ_dd_room_for_new_trigger:c=>!c.districtLimitReached,
 WJ_dd_head_candidate_trigger:c=>!!c.districtEligible,
 WJ_dd_head_trigger:c=>!!c.districtHead,
 is_vassal_or_below_of:(c,s,n,p)=>(r.resolve(n.value,c,s,p)?.every_vassal_or_below||[]).includes(c),
 is_clergy:(c,s,n)=>Boolean(c.clergy)===(n.value==='yes'),
 has_doctrine_parameter:(c,s,n)=>(c.parameters||[]).includes(n.value),
 is_child_of:(c,s,n)=>(c.parents||[]).includes(r.resolve(n.value,c,s)),
 is_parent_of:(c,s,n)=>(r.resolve(n.value,c,s)?.parents||[]).includes(c),
 is_sibling_of:(c,s,n)=>(c.siblings||[]).includes(r.resolve(n.value,c,s)),
 is_spouse_of:(c,s,n)=>(c.spouses||[]).includes(r.resolve(n.value,c,s)),
 has_imprisonment_reason:(c,s,n)=>(c.prisonReasons||[]).includes(r.resolve(n.value,c,s)),
 has_banish_reason:(c,s,n)=>(c.banishReasons||[]).includes(r.resolve(n.value,c,s)),
 has_execute_reason:(c,s,n)=>(c.executeReasons||[]).includes(r.resolve(n.value,c,s)),
 always:(c,s,n)=>n.value==='yes',
 has_trait:(c,s,n)=>c.traits.includes(n.value),
 has_realm_law:(c,s,n)=>c.laws.includes(n.value),
 is_diarch_of_target:(c,s,n)=>r.resolve(n.value,c,s)?.diarch===c,
 is_councillor_of:(c,s,n,p)=>r.resolve(n.value,c,s,p)?.council.includes(c),
 has_council_position:(c,s,n)=>c.job===n.value,
 has_court_position:(c,s,n,p)=>{const type=r.resolve(n.value,c,s,p)??n.value;return c['title:h_china'].holder.positions[type.name||type]===c;},
 is_court_position_employer:(c,s,n,p)=>{const type=r.resolve(one(n,'court_position').value,c,s,p)??one(n,'court_position').value,role=type.name||type;assert(c['title:h_china'].holder.positions[role]===c,'CK3 cannot query employer of a position this person does not hold');return r.resolve(one(n,'who').value,c,s,p)?.positions[role]===c;},
 has_trait_flag:(c,s,n)=>(c.flags||[]).includes(n.value),
 any_in_list:(c,s,n,p)=>{const selector=n.children.find(x=>['list','variable'].includes(x.key));const items=selector.key==='list'?s.lists?.[selector.value]:c.lists?.[selector.value];return (items||[]).some(x=>r.check(n.children.filter(e=>!['variable','list'].includes(e.key)),x,{...s,prev:c},p));},
 any_character_trait:(c,s,n,p)=>c.traits.some(t=>r.check(n.children,c['trait:'+t]||{name:t,flags:[]},{...s,prev:c},p)),
 any_courtier_or_guest:(c,s,n,p)=>(c.every_courtier_or_guest||[]).some(x=>r.check(n.children,x,{...s,prev:c},p)),
 any_vassal_or_below:(c,s,n,p)=>(c.every_vassal_or_below||[]).some(x=>r.check(n.children,x,{...s,prev:c},p)),
 any_vassal:(c,s,n,p)=>(c.vassals||[]).some(x=>r.check(n.children,x,{...s,prev:c},p)),
 any_court_position_type:(c,s,n,p)=>Object.entries(c).filter(([key])=>key.startsWith('court_position_type:')).some(([,type])=>r.check(n.children,type,{...s,prev:c},p)),
 any_court_position_employer:(c,s,n,p)=>Object.values(c['title:h_china'].holder.positions).includes(c)&&r.check(n.children,c['title:h_china'].holder,{...s,prev:c},p),
 has_revoke_title_reason:(c,s,n,p)=>(c.reasons||[]).includes(r.resolve(n.value,c,s,p)),
 any_court_position_holder:(c,s,n,p)=>!!c.positions[r.resolve(one(n,'type').value,c,s,p)??one(n,'type').value],
 // Same native boundary as tingyi_appointments.cjs; all TY eligibility, snapshot,
 // manager, score and commit gates above are executed from production definitions.
 can_employ_court_position_type:(c,s,n)=>!c.positions[n.value],
 would_be_valid_for_court_position:(c,s,n,p)=>{
  const employer=r.resolve(one(n,'employer').value,c,s,p),position=r.resolve(one(n,'court_position').value,c,s,p)??one(n,'court_position').value;
  assert.equal(position,'favored_minister_court_position','Other native position fixtures belong to the appointment suite');
  assert.equal(s.employee,c);assert.equal(s.employer,employer);assert.equal(s.liege,employer);
  return c.is_adult&&!c.is_imprisoned&&employer.council.includes(c);
 },
 is_close_family_of:(c,s,n)=>c.family.includes(r.resolve(n.value,c,s)),
 has_trait_with_flag:(c,s,n)=>n.value==='military_province'?Boolean(c.militaryCandidate):c.strongHookEligible,
 has_hook:(c,s,n)=>c.hooks.includes(r.resolve(n.value,c,s)),
 has_usable_hook:(c,s,n)=>c.hooks.includes(r.resolve(n.value,c,s)),
 has_opinion_modifier:(c,s,n)=>c.marks.some(m=>m.key===one(n,'modifier').value&&m.target===r.resolve(one(n,'target').value,c,s)),
 is_target_in_variable_list:(c,s,n)=>{const key=one(n,'name').value,target=r.resolve(one(n,'target').value,c,s);return (c.lists[key]||[]).includes(target)&&(c.listExpiry?.[key]?.get(target)??Infinity)>(s.current_date??0);},
};
for(const rel of ['friend','best_friend','blood_brother','rival','nemesis','lover','soulmate','disciple','elder','mentor','student','guardian','ward'])primitive['has_relation_'+rel]=(c,s,n)=>(c[rel]||[]).includes(r.resolve(n.value,c,s));
r=runner({effects,triggers,values,primitives:primitive,onEffect(n,c,s,p){
 if(['error_log','error_log_scopes'].includes(n.key)){assert(s.failCourtAppointment||s.failCourtRemoval,'unexpected failure '+n.value);(s.errors||=[]).push(n);return true;}
 if(n.key.startsWith('WJ_life_')||n.key==='create_character_memory'){(s.memoryCalls||=[]).push(n);return true;}
 if(n.key==='WJ_gs_file'){
  docket.file(r,c,s);
  const saved=s.pendingCase.vars;
  for(let i=0;i<7;i++)saved['wj_gs_stance_'+i]=r.number(values['WJ_ty_attitude_'+i],c,s);
  saved.wj_gs_score=r.number(values.WJ_ty_total,c,s);
  return true;
 }
 const k=n.key;
 if(k==='every_player'){
  for(const player of (c['title:h_china'].holder.fixtureRealm||[]).filter(person=>!person.is_ai)){
   const previous=s.prev;s.prev=c;
   if(r.check(one(n,'limit').children,player,s,p))r.execute(n.children.filter(x=>x.key!=='limit'),player,s,p);
   s.prev=previous;
  }
  return true;
 }
 if(k==='custom_tooltip'&&s.collectNoticeDetails){
  const key=n.children?one(n,'text').value:n.value;
  s.collectNoticeDetails.push(notificationText(key,s,c));return true;
 }
 if(['send_interface_message','send_interface_toast','send_interface_popup'].includes(k)){
  const field={send_interface_message:'messages',send_interface_toast:'toasts',send_interface_popup:'popups'}[k];
  const descriptionKeys=nativeNoticeDescription(one(n,'desc'),c,s,p);
  const titleKeys=nativeNoticeDescription(one(n,'title'),c,s,p);
  const heading=titleKeys.map(key=>notificationText(key,s)).join('');
  const isResult=k==='send_interface_message'&&['WJ_ty_memorial_result_message','WJ_ty_deliberation_result_message'].includes(one(n,'type').value)&&p.RESULT!==undefined;
  const description=isResult?'WJ_ty_mem_'+p.RESULT+'_desc':descriptionKeys.at(-1);
  const title=isResult?'WJ_ty_mem_'+p.RESULT+'_title':titleKeys.at(-1);
  const details=[];
  if(isResult){
   assert(heading.startsWith(s.wj_ty_notice_form==='flag:WJ_ty_notice_memorial'?'表奏':'廷议'));
   s.collectNoticeDetails=details;r.execute(n.children.filter(x=>x.key==='WJ_ty_notice_native_details'),c,s,p);delete s.collectNoticeDetails;
  }
  const message={title,heading,description,descriptionKeys,titleKeys,details:details.join('\n'),target:s.wj_ty_target,payer:s.wj_ty_payer,score:s.wj_ty_final_score,form:s.wj_ty_notice_form,office:s.wj_ty_notice_office,context:{...s,lists:Object.fromEntries(Object.entries(s.lists||{}).map(([key,items])=>[key,[...items]]))}};
  message.body=noticeBody(message,s);(c[field]||=[]).push(message);return true;
 }
 if(k==='clear_saved_scope'){delete s[n.value];return true;}
 if(k==='consume_revoke_title_reason'){const target=r.resolve(n.value,c,s,p);assert((c.reasons||[]).includes(target));c.reasons=c.reasons.filter(x=>x!==target);return true;}
 if(k==='revoke_court_position'){
  const target=r.resolve(one(n,'recipient').value,c,s,p),type=r.resolve(one(n,'court_position').value,c,s,p)??one(n,'court_position').value;
  assert.equal(c.positions[type.name||type],target);if(!s.failCourtRemoval)delete c.positions[type.name||type];return true;
 }
 if(['appoint_court_position','replace_court_position'].includes(k)){
  const target=r.resolve(one(n,'recipient').value,c,s,p),position=r.resolve(one(n,'court_position').value,c,s,p)??one(n,'court_position').value;
  assert.equal(position,'favored_minister_court_position');
  if(k==='replace_court_position')assert.equal(c.positions[position],r.resolve(one(n,'holder').value,c,s,p));
  else assert(!c.positions[position]);
  if(!s.failCourtAppointment)c.positions[position]=target;
  return true;
 }
 if(['add_gold','add_treasury','add_prestige','change_influence','change_merit'].includes(k)){
  const amount=r.number(n,c,s,p);
  if(['add_gold','add_treasury'].includes(k))assert(amount>=0,k+' rejects negative values in CK3');
  const field={add_gold:'gold',add_treasury:'treasury',add_prestige:'prestige',change_influence:'influence',change_merit:'merit'}[k];c[field]+=amount;return true;
 }
 if(['remove_short_term_gold','remove_treasury'].includes(k)){const amount=r.number(n,c,s,p);assert(amount>=0);c[k==='remove_treasury'?'treasury':'gold']-=amount;return true;}
 if(k==='add_character_modifier'){const id=one(n,'modifier').value;if(!c.modifiers.includes(id))c.modifiers.push(id);return true;}
 if(k==='remove_character_modifier'){c.modifiers=c.modifiers.filter(x=>x!==n.value);return true;}
 if(k==='add_opinion'){const key=one(n,'modifier').value;assert(Number(one(opinions[key],'opinion').value)!==0,'CK3 rejects zero-valued opinion markers');c.marks.push({key,target:r.resolve(one(n,'target').value,c,s),years:member(n,'years')?.value});return true;}
 if(k==='add_hook'){const target=r.resolve(one(n,'target').value,c,s);c.hooks.push(target);(c.hookDetails||=[]).push({type:one(n,'type').value,target});return true;}
 if(k==='use_hook'){c.hooks=c.hooks.filter(x=>x!==r.resolve(n.value,c,s));return true;}
 if(k==='clear_variable_list'){c.lists[n.value]=[];return true;}
 if(k==='remove_list_variable'){const key=one(n,'name').value,target=r.resolve(one(n,'target').value,c,s,p);c.lists[key]=(c.lists[key]||[]).filter(x=>x!==target);return true;}
 if(k==='add_to_variable_list'){const key=one(n,'name').value,target=r.resolve(one(n,'target').value,c,s);(c.lists[key]||=[]).push(target);const years=member(n,'years');if(years){assert.equal(Number(years.value),1);((c.listExpiry||={})[key]||=new Map()).set(target,(s.current_date??0)+365*Number(years.value));}return true;}
 // Native ordered_in_list sorts descending and applies max (default one).
 // Filter/sort combinations are covered independently by tingyi_picker.cjs.
 if(k==='ordered_in_list'){
  const source=c.lists[one(n,'variable').value]||[],max=member(n,'max')?r.number(one(n,'max'),c,s,p):1;
  assert(Number.isInteger(max)&&max>=0);
  const items=source.filter(item=>r.check(one(n,'limit').children,item,{...s,prev:c},p))
   .map(item=>({item,score:r.number(one(n,'order_by'),item,{...s,prev:c},p)}));
  assert(items.every(x=>Number.isFinite(x.score)));items.sort((a,b)=>b.score-a.score);
  for(const {item} of items.slice(0,max))r.execute(n.children.filter(x=>!['variable','limit','max','order_by','check_range_bounds'].includes(x.key)),item,{...s,prev:c},p);
  return true;
 }
 if(k==='trigger_event'){c.events.push({id:one(n,'id').value,amount:s.wj_ty_amount,target:s.wj_ty_target,topic:s.wj_ty_result_topic,kind:s.wj_ty_result_dismiss_kind,mode:s.wj_ty_result_removal_mode,sender:s.wj_ty_sender});return true;}
 if(k==='random_court_position_holder'){
  const person=c.positions[one(n,'type').value];if(person){const prev=s.prev;s.prev=c;r.execute(n.children.filter(x=>x.key!=='type'),person,s,p);s.prev=prev;}return true;
 }
 if(['every_courtier','every_courtier_or_guest','every_vassal_or_below'].includes(k)){
  for(const person of c[k]||[]){const prev=s.prev;s.prev=c;r.execute(n.children,person,s,p);s.prev=prev;}return true;
 }
 if(['every_held_title','every_character_trait','every_vassal','every_court_position_type','every_in_list'].includes(k)){
  const pool=k==='every_held_title'?c.titles:k==='every_character_trait'?c.traits.map(t=>c['trait:'+t]||{name:t,flags:[]}):k==='every_vassal'?c.vassals||[]:k==='every_in_list'?c.lists[one(n,'variable').value]||[]:Object.entries(c).filter(([key])=>key.startsWith('court_position_type:')).map(([,type])=>type);
  for(const target of pool){const prev=s.prev;s.prev=c;const limit=member(n,'limit');if(!limit||r.check(limit.children,target,s,p))r.execute(n.children.filter(x=>!['limit','variable'].includes(x.key)),target,s,p);s.prev=prev;}return true;
 }
}});
function world(empty=false){
 const title={tier:6},all=[];
 // High native-opinion fixture inputs isolate approval/settlement flows; balancing uses attitude suite.
 function char(name){const c={name,is_alive:true,age:40,is_adult:true,is_landed:false,is_independent_ruler:false,is_ai:true,is_imprisoned:false,governmentFlags:[],highest_held_title_tier:0,
  diplomacy:10,martial:10,stewardship:10,intrigue:10,learning:10,faith:{parameters:[]},culture:'han',prestige_level:1,piety_level:1,merit_level:0,'define:NCharacter|SKILL_MODIFIER_OFFSET':-8,'define:NCharacterOpinion|SKILL_DIPLOMACY_MULT':1,
  vars:{},lists:{},laws:[],titles:[],traits:[],positions:{},council:[],family:[],modifiers:[],marks:[],hooks:[],events:[],opinions:new Map(),gold:3000,treasury:0,prestige:2000,influence:1000,merit:0,strongHookEligible:true,'title:h_china':title};
  for(const name of ['WJ_sanjie','WJ_huangyue','WJ_kaifu','WJ_kaifu_office','WJ_zhoumu'])c['vassal_contract_obligation_level:'+name]=0;
  for(const name of courtTypeIds)c['court_position_type:'+name]=courtTypes[name];
  all.push(c);return c;}
 const courtTypes=Object.fromEntries(courtTypeIds.map(name=>[name,{name}]));
 for(const type of Object.values(courtTypes))for(const [key,value]of Object.entries(courtTypes))type['court_position_type:'+key]=value;
 const emperor=char('帝'),regent=char('录'),shangshu=char('尚书'),dasima=char('司马'),marshal=char('将军'),shizhong=char('侍中'),eunuch=char('常侍'),target=char('受益者');
 emperor.fixtureRealm=all;title.holder=emperor;emperor.titles=[title];emperor.top_liege=emperor;emperor.diarch=regent;emperor.diarchy_swing=80;emperor.puppeteer=regent;
 emperor.governmentFlags=['government_is_celestial'];emperor.highest_held_title_tier=6;emperor.is_landed=true;
 emperor['cp:minister_personnel']=shangshu;shangshu.job='minister_personnel';emperor['cp:minister_grand_marshal']=marshal;marshal.job='minister_grand_marshal';emperor.council=[shangshu,marshal];
 emperor.vars.wj_dasima_holder=dasima;emperor.positions.WJ_dasima_court_position=dasima;emperor.positions.favored_minister_court_position=shizhong;emperor.positions.chief_eunuch_court_position=eunuch;
 regent.is_ai=false;regent.traits=['WJ_zhongwai'];
 for(const c of all){c.top_liege=emperor;c.opinions.set(regent,1000);if(![regent,emperor].includes(c))c.disciple=[regent];}
 const scopes={root:regent,actor:regent,recipient:target,current_date:0};
 // Right-click is the only generic route that carries the recipient.
 r.execute(one(entry,'on_accept').children,regent,scopes);
 if(!empty){
  r.execute(one(sg.WJ_ty_gui_topic_1,'effect').children,regent,scopes);
  assert.equal(regent.vars.wj_ty_tier,0);
  r.execute(one(sg.WJ_ty_gui_tier_1,'effect').children,regent,scopes);
 }
 return{all,title,emperor,regent,shangshu,dasima,marshal,shizhong,eunuch,target,scopes,char};
}
const check=(id,w)=>r.check(triggers[id].children,w.regent,w.scopes);
const value=(id,w)=>r.number(values[id],w.regent,w.scopes);
function action(id,w){const d=sg[id];if(member(d,'is_valid')&&!r.check(one(d,'is_valid').children,w.regent,w.scopes))return false;r.execute(one(d,'effect').children,w.regent,w.scopes);
 if(w.scopes.pendingCase){
  assert(['WJ_ty_gui_execute','WJ_ty_gui_memorial_submit'].includes(id));
  docket.playerHearing(r,w.regent,w.scopes);
 }
 return true;}
let w=world();assert(check('WJ_ty_session',w));assert.equal(value('WJ_ty_total',w),1115);assert.equal(value('WJ_ty_max',w),1115);
// Production refresh computes capital command from the entire represented realm,
// including a commander's presence outside the seven meeting seats.
for(const mode of ['free','puppet','court-commander','vassal-commander','vassal-court-commander']){
 const t=world();delete t.emperor.puppeteer;t.regent.traits=[];
 const outside=t.char('席外都督');outside.traits=['WJ_zhongwai'];outside.top_liege=t.emperor;
 if(mode==='puppet')t.emperor.puppeteer=t.regent;
 if(mode==='court-commander')t.emperor.every_courtier_or_guest=[outside];
 if(mode==='vassal-commander')t.emperor.every_vassal_or_below=[outside];
 if(mode==='vassal-court-commander'){t.emperor.every_vassal_or_below=[t.target];t.target.every_courtier_or_guest=[outside];}
 r.run('WJ_ty_refresh_seats',t.regent,t.scopes);
 assert.equal(t.regent.vars.wj_ty_capital_command,mode==='free'?1:undefined,mode);
 assert.equal(value('WJ_ty_military_weight',t),mode==='free'?100:0,mode+' military share');
 if(mode==='free'){t.emperor.every_courtier_or_guest=[outside];r.run('WJ_ty_refresh_seats',t.regent,t.scopes);assert(!t.regent.vars.wj_ty_capital_command,'refresh clears stale capital authority');}
}
// 大将军 is minister_grand_marshal; 太尉 must never silently fill its seat.
const taiwei=w.char('太尉');taiwei.top_liege=w.emperor;taiwei.job='councillor_marshal';
w.emperor['cp:councillor_marshal']=taiwei;w.emperor.council.push(taiwei);
r.run('WJ_ty_refresh_seats',w.regent,w.scopes);assert.equal(w.regent.vars.wj_ty_seat_4,w.marshal);
assert(!r.check(triggers.WJ_ty_inner.children,taiwei,w.scopes));
// Exact attitude bands with neutral social sources and no affected target.
// Multi-person factors and deduction are executed independently in tingyi_attitude.cjs.
const previousTarget=w.regent.vars.wj_ty_target,previousDiplomacy=w.regent.diplomacy,previousPrestige=w.regent.prestige_level;
delete w.regent.vars.wj_ty_target;w.regent.diplomacy=0;
for(const [opinion,raw,coefficient] of [[-80,-32,-.5],[-60,-24,0],[0,0,0],[60,24,0],[80,32,.5]]){
 w.regent.prestige_level=1;w.shizhong.disciple=[];w.shizhong.opinions.set(w.regent,opinion);
 assert.equal(value('WJ_ty_agreement_5',w),raw);assert.equal(value('WJ_ty_attitude_5',w),coefficient);
}
// Probe the five bands directly without manufacturing opinions outside [-100,100].
for(const [raw,expected] of [[-75,-1],[-74,-.5],[-25,-.5],[-24,0],[0,0],[24,0],[25,.5],[74,.5],[75,1]]){
 const bands=runner({values:{WJ_ty_agreement_5:raw}});
 assert.equal(bands.number(values.WJ_ty_attitude_5,w.regent,w.scopes),expected);
}
w.regent.vars.wj_ty_target=previousTarget;w.regent.diplomacy=previousDiplomacy;w.regent.prestige_level=previousPrestige;
w.regent.vars.wj_ty_seat_2.opinions.set(w.regent,-1000);assert(value('WJ_ty_total',w)>=400);assert(check('WJ_ty_draft_valid',w),'an opposing manager does not block filing');assert(!check('WJ_ty_manager_ready',w),'score cannot bypass opposing manager at resolution');
w=world();w.regent.vars.wj_ty_topic=2;delete w.emperor.positions.favored_minister_court_position;assert(!check('WJ_ty_roster_current',w));r.run('WJ_ty_refresh_seats',w.regent,w.scopes);assert.equal(value('WJ_ty_attitude_5',w),1);assert(!check('WJ_ty_draft_valid',w),'empty manager contributes but cannot unlock topic');
// The emperor participates in deliberation, but is not a reward/personnel target.
for(const topic of [1,2,3,4]){
 const z=world();z.regent.vars.wj_ty_topic=topic;if(topic===3)z.regent.vars.wj_ty_office=8;if(topic===4)z.regent.vars.wj_ty_dismiss_kind=1;
 z.emperor.every_vassal_or_below=[z.target];r.run('WJ_ty_candidates',z.regent,z.scopes);
 assert(!(z.regent.lists.wj_ty_candidates||[]).includes(z.emperor),'emperor absent from topic '+topic);
 z.scopes.candidate=z.emperor;assert(!action('WJ_ty_gui_target',z),'emperor selection rejected for topic '+topic);
 if(topic<=2){z.regent.vars.wj_ty_target=z.emperor;z.regent.vars.wj_ty_confirmed=1;assert(!check('WJ_ty_draft_valid',z));assert(!action('WJ_ty_gui_execute',z),'legacy emperor draft cannot pay or execute');}
}
// Candidate picker and confirm never grant a position or reward.
w=world();w.emperor.every_vassal_or_below=[w.regent,w.target];w.regent.every_courtier_or_guest=[w.target];r.run('WJ_ty_candidates',w.regent,w.scopes);assert.equal(w.regent.lists.wj_ty_candidates.filter(x=>x===w.target).length,1);
assert(w.regent.lists.wj_ty_picker_candidates.includes(w.target));assert.deepEqual(w.regent.lists.wj_ty_picker_filter_options,[0,1,2]);
w.scopes.candidate=w.target;assert(action('WJ_ty_gui_target',w));assert.equal(w.target.merit,0);assert(action('WJ_ty_gui_confirm',w));assert.equal(w.target.merit,0);
assert(!w.regent.vars.wj_ty_picker);assert.deepEqual(w.regent.lists.wj_ty_picker_candidates,[]);assert.deepEqual(w.regent.lists.wj_ty_picker_filter_options,[]);
assert(action('WJ_ty_gui_execute',w));assert.equal(w.target.merit,2000);assert.deepEqual(w.target.modifiers,['WJ_ty_merit_1']);assert.equal(w.regent.events.length,1);assert(w.target.vars.wj_ty_merit_cooldown);assert(!w.regent.vars.wj_ty_cooldown);assert(!action('WJ_ty_gui_execute',w));assert.equal(w.target.merit,2000);
delete w.regent.vars.wj_ty_cooldown;r.execute(one(entry,'on_accept').children,w.regent,w.scopes);assert(!action('WJ_ty_gui_topic_1',w),'one-year target cooldown');delete w.target.vars.wj_ty_merit_cooldown;assert(action('WJ_ty_gui_topic_1',w));
action('WJ_ty_gui_tier_3',w);action('WJ_ty_gui_confirm',w);action('WJ_ty_gui_execute',w);assert.deepEqual(w.target.modifiers,['WJ_ty_merit_3']);
delete w.regent.vars.wj_ty_cooldown;delete w.target.vars.wj_ty_merit_cooldown;r.execute(one(entry,'on_accept').children,w.regent,w.scopes);action('WJ_ty_gui_topic_1',w);assert(action('WJ_ty_gui_tier_1',w));assert(action('WJ_ty_gui_confirm',w));assert(action('WJ_ty_gui_execute',w));assert.deepEqual(w.target.modifiers,['WJ_ty_merit_3'],'lower reward cannot downgrade or stack cap');
// Treasury then imperial private funds; proxy benefit belongs to the proposer, no double cost.
w=world();w.emperor.treasury=350;w.emperor.gold=150;const before=w.target.gold;action('WJ_ty_gui_topic_2',w);assert.equal(w.regent.vars.wj_ty_tier,0);action('WJ_ty_gui_tier_1',w);assert(check('WJ_ty_draft_valid',w));action('WJ_ty_gui_confirm',w);action('WJ_ty_gui_execute',w);assert.equal(w.emperor.treasury,0);assert.equal(w.emperor.gold,0);assert.equal(w.target.gold,before+500);assert(!w.regent.hooks.includes(w.target));assert(!w.emperor.hooks.includes(w.target));assert(w.target.marks.some(m=>m.target===w.regent&&m.key==='WJ_ty_reward_small_favor'));
w=world();w.emperor.treasury=300;w.emperor.gold=199;action('WJ_ty_gui_topic_2',w);assert.equal(w.regent.vars.wj_ty_tier,0);action('WJ_ty_gui_tier_1',w);assert(!check('WJ_ty_draft_valid',w));r.run('WJ_ty_commit',w.regent,w.scopes);assert.equal(w.emperor.treasury,300);
// A seat card selects its role and the same person for lobbying in one callback.
w=world();
for(let seat=0;seat<7;seat++){
 assert(action('WJ_ty_gui_role_'+seat,w));assert.equal(w.regent.vars.wj_ty_role,seat);
 assert.equal(w.regent.vars.wj_ty_lobby,w.regent.vars['wj_ty_seat_'+seat]);
}
w.emperor.positions.favored_minister_court_position=w.shangshu;r.run('WJ_ty_refresh_seats',w.regent,w.scopes);
assert(action('WJ_ty_gui_role_2',w));assert(action('WJ_ty_gui_choice_gold',w));
for(const seat of [2,5]){assert(action('WJ_ty_gui_lobby_'+seat,w));assert.equal(w.regent.vars.wj_ty_lobby,w.shangshu);assert(w.regent.vars.wj_ty_choice_gold,'support selection preserves the same person across seats without navigating portfolios');}
assert(action('WJ_ty_gui_role_4',w));assert.equal(w.regent.vars.wj_ty_lobby,w.marshal);assert(!w.regent.vars.wj_ty_choice_gold);
assert(action('WJ_ty_gui_choice_gold',w));delete w.regent.vars.wj_ty_seat_4;
assert(action('WJ_ty_gui_role_4',w));assert.equal(w.regent.vars.wj_ty_role,4);assert(!w.regent.vars.wj_ty_lobby);assert(!w.regent.vars.wj_ty_choice_gold);
assert.equal(w.regent.gold,3000,'card selection and unconfirmed lobbying do not charge');
// Paid support is directed and shared by the person across concurrent posts.
w=world();w.emperor.positions.favored_minister_court_position=w.shangshu;r.run('WJ_ty_refresh_seats',w.regent,w.scopes);w.shangshu.disciple=[];w.shangshu.opinions.set(w.regent,0);action('WJ_ty_gui_lobby_2',w);action('WJ_ty_gui_choice_gold',w);action('WJ_ty_gui_choice_influence',w);assert(action('WJ_ty_gui_lobby_confirm',w));assert.equal(w.regent.gold,2850);assert.equal(w.regent.influence,800);assert.equal(w.shangshu.gold,3150);assert.equal(value('WJ_ty_lobby_score_2',w),50);assert.equal(value('WJ_ty_lobby_score_5',w),50);assert(!action('WJ_ty_gui_choice_gold',w));
r.run('WJ_ty_close',w.regent,w.scopes);assert.equal(w.regent.gold,2850);assert.equal(Object.keys(w.shangshu.listExpiry).length,2);assert.equal(w.shangshu.marks.length,0);assert(!w.regent.vars.wj_ty_cooldown,'abandoned draft has no cooldown');
// Batch recheck prevents partial payment if selected resources became unavailable.
w=world();action('WJ_ty_gui_choice_gold',w);action('WJ_ty_gui_choice_influence',w);w.regent.influence=0;assert(!action('WJ_ty_gui_lobby_confirm',w));assert.equal(w.regent.gold,3000);assert.equal(w.shizhong.marks.length,0);
w=world();assert(!sg.WJ_ty_gui_choice_strong,'retired heavy promise is not offered');action('WJ_ty_gui_choice_weak',w);assert(action('WJ_ty_gui_lobby_confirm',w));assert(w.shizhong.hooks.includes(w.regent));assert(!w.regent.hooks.includes(w.shizhong));assert.equal(value('WJ_ty_lobby_score_5',w),50);assert(!action('WJ_ty_gui_choice_weak',w));

// Both rewards use the selected tier, no gratitude to oneself or double settlement.
for(const topic of [1,2])for(const tier of [1,2,3])for(const self of [false,true]){
 w=world();w.emperor.treasury=3000;
 action('WJ_ty_gui_topic_'+topic,w);action('WJ_ty_gui_tier_'+tier,w);
 if(self)w.regent.vars.wj_ty_target=w.regent;
 const recipient=self?w.regent:w.target;
 assert(action('WJ_ty_gui_confirm',w));assert(action('WJ_ty_gui_execute',w));
 assert.equal(recipient.marks.filter(m=>m.target===w.regent&&m.key===(tier===1?'WJ_ty_reward_small_favor':'WJ_ty_reward_favor')).length,self?0:1);
 assert.equal(w.regent.hooks.includes(recipient),!self&&tier===3);
 const paid=w.emperor.treasury;assert(!action('WJ_ty_gui_execute',w));assert.equal(w.emperor.treasury,paid);
}
// Authority changes after confirmation: do not pay, do not give rewards.
w=world();action('WJ_ty_gui_confirm',w);w.title.holder=w.target;r.run('WJ_ty_commit',w.regent,w.scopes);assert.equal(w.target.merit,0);
// Non-office controller represents emperor; office controller remains himself.
w=world();const outside=w.char('无官控制者');outside.is_ai=false;outside.top_liege=outside;w.emperor.puppeteer=outside;const os={root:outside,actor:outside,recipient:w.target};r.run('WJ_ty_open',outside,os);assert.equal(outside.vars.wj_ty_proposer,w.emperor);assert(r.check(triggers.WJ_ty_session.children,outside,os));
w=world();w.emperor.puppeteer=w.regent;w.regent.vars.wj_ty_proposer=w.dasima;w.shizhong.opinions.set(w.dasima,100);w.regent.opinions.set(w.dasima,-100);assert.equal(value('WJ_ty_agreement_0',w),value('WJ_ty_agreement_1',w),'powerless emperor follows actual regent');

// Exercise the actual menu/on_accept route before any topic choices or resources exist.
for(const actorType of ['regent','emperor','outside'])for(const recipientType of ['target','emperor']){
 w=world();r.run('WJ_ty_close',w.regent,w.scopes);
 let actor=w[actorType];
 if(actorType==='emperor'){w.emperor.puppeteer=null;actor.is_ai=false;}
 if(actorType==='outside'){actor=w.char('无官操作者');actor.is_ai=false;actor.top_liege=actor;w.emperor.puppeteer=actor;}
 const scopes={root:actor,actor,recipient:w[recipientType],current_date:0};actor.gold=0;actor.influence=0;
 assert(r.check(one(entry,'is_shown').children,actor,scopes));
 assert(r.check(one(entry,'is_valid_showing_failures_only').children,actor,scopes));
 assert(!r.check(one(entry,'needs_confirmation').children,actor,scopes),'no empty native confirmation');
 assert.equal(one(entry,'auto_accept').value,'yes');
 r.execute(one(entry,'on_accept').children,actor,scopes);
 assert.equal(actor.vars.wj_ty_open,1);assert.equal(actor.vars.wj_ty_target,recipientType==='target'?w.target:undefined,'emperor entry opens an empty card');
 assert.equal(w.target.merit,0);assert.equal(actor.gold,0);assert(!actor.vars.wj_ty_confirmed);
}
// Missing optional office is false, never an unconditional authorization.
w=world();delete w.emperor.vars.wj_dasima_holder;w.emperor.puppeteer=null;
assert(check('WJ_ty_can_open',w));assert(!r.check(triggers.WJ_ty_inner.children,w.target,w.scopes));
// Directed support neither leaks to another proposer nor survives its native one-year term.
w=world();action('WJ_ty_gui_choice_gold',w);action('WJ_ty_gui_lobby_confirm',w);
assert.equal(value('WJ_ty_lobby_score_5',w),30);
w.regent.vars.wj_ty_proposer=w.dasima;assert.equal(value('WJ_ty_lobby_score_5',w),0);
w.regent.vars.wj_ty_proposer=w.regent;w.scopes.current_date=364;assert.equal(value('WJ_ty_lobby_score_5',w),30);
w.scopes.current_date=365;assert.equal(value('WJ_ty_lobby_score_5',w),0);assert(action('WJ_ty_gui_choice_gold',w));

// Real topic-3 integration through the court-position branch. The appointment suite
// separately exercises all ministries and native transfer/rollback fixtures.
const resources=w=>w.all.map(c=>[c.name,c.gold,c.treasury,c.prestige,c.influence,c.merit]);
function selectCourtNominee(w){
 assert(action('WJ_ty_gui_remove_target',w));
 assert(action('WJ_ty_gui_office_8',w));assert(!check('WJ_ty_draft_valid',w),'no nominee cannot confirm');
 w.emperor.every_vassal_or_below=[w.target,w.shangshu];w.regent.every_courtier_or_guest=[w.shangshu];
 assert(action('WJ_ty_gui_picker',w));
 assert(w.regent.lists.wj_ty_picker_candidates.includes(w.shangshu));
 assert(!w.regent.lists.wj_ty_candidates.includes(w.target),'non-councillor fails real court eligibility');
 w.scopes.candidate=w.target;assert(!action('WJ_ty_gui_target',w));
 w.scopes.candidate=w.shangshu;assert(action('WJ_ty_gui_target',w));
 assert.equal(w.regent.vars.wj_ty_target,w.shangshu);assert(w.regent.vars.wj_ty_appointment_snapshot);
 assert(!w.regent.vars.wj_ty_picker);assert.deepEqual(w.regent.lists.wj_ty_picker_candidates,[]);
}
for(const occupied of [false,true]){
 w=world();if(!occupied)delete w.emperor.positions.favored_minister_court_position;
 r.run('WJ_ty_refresh_seats',w.regent,w.scopes);
 const before=resources(w),incumbent=w.emperor.positions.favored_minister_court_position;
 selectCourtNominee(w);assert.equal(w.emperor.positions.favored_minister_court_position,incumbent);
 assert(action('WJ_ty_gui_confirm',w));assert.equal(w.emperor.positions.favored_minister_court_position,incumbent);
 assert.deepEqual(resources(w),before);assert(check('WJ_ty_execute_valid',w));
 assert(action('WJ_ty_gui_execute',w));assert.equal(w.emperor.positions.favored_minister_court_position,w.shangshu);
 assert.deepEqual(resources(w),before,'appointment does not fall through to merit/gold rewards');
 assert(w.shangshu.flags.includes('wj_ty_recent_appointment'));assert(!w.regent.vars.wj_ty_cooldown);assert.equal(w.regent.events.length,1);assert(w.regent.vars.wj_ty_open);assert.equal(w.regent.vars.wj_ty_topic,0);assert.equal(w.regent.vars.wj_ty_target,undefined,'a completed case leaves no selected person');
 assert(!w.regent.vars.wj_ty_appointment_snapshot);assert(!action('WJ_ty_gui_execute',w));
}
// Browsing, reviewing and filing have no task fee; actual rewards and lobbying remain separate.
for(const topic of [1,2,3]){
 w=world();const before=resources(w),incumbent=w.emperor.positions.favored_minister_court_position;
 if(topic===3)selectCourtNominee(w);else assert(action('WJ_ty_gui_topic_'+topic,w));
 if(topic<=2)assert(action('WJ_ty_gui_tier_1',w));
 const target=w.regent.vars.wj_ty_target;
 assert(action('WJ_ty_gui_choice_gold',w));assert.deepEqual(resources(w),before);
 assert(action('WJ_ty_gui_confirm',w));
 assert.deepEqual(resources(w),before);assert(action('WJ_ty_gui_confirm',w));assert.deepEqual(resources(w),before);
 assert(!action('WJ_ty_gui_picker',w),'locked target must be explicitly removed first');
 // Projection/cancel helpers remain read-only even if called with a reviewed target.
 r.run('WJ_ty_candidates',w.regent,w.scopes);assert(action('WJ_ty_gui_cancel_picker',w));
 assert.equal(w.regent.vars.wj_ty_target,target);assert(w.regent.vars.wj_ty_confirmed);
 assert.deepEqual(w.regent.lists.wj_ty_candidates,[]);assert.deepEqual(w.regent.lists.wj_ty_picker_candidates,[]);assert.deepEqual(w.regent.lists.wj_ty_picker_filter_options,[]);
 assert(action('WJ_ty_gui_close',w));assert.deepEqual(resources(w),before);
 assert.equal(w.emperor.positions.favored_minister_court_position,incumbent);
 assert(!w.regent.vars.wj_ty_cooldown);assert.equal(w.regent.events.length,0);assert(!w.regent.vars.wj_ty_confirmed);assert(!w.regent.vars.wj_ty_choice_gold);
}
// A changed incumbent invalidates the reviewed snapshot; native failure cannot report success.
w=world();selectCourtNominee(w);assert(action('WJ_ty_gui_confirm',w));
w.emperor.positions.favored_minister_court_position=w.marshal;r.run('WJ_ty_refresh_seats',w.regent,w.scopes);
assert(!check('WJ_ty_appointment_snapshot_current',w));assert(!action('WJ_ty_gui_execute',w));
assert.equal(w.emperor.positions.favored_minister_court_position,w.marshal);assert.equal(w.regent.events.length,0);assert(!w.regent.vars.wj_ty_cooldown);
w=world();selectCourtNominee(w);assert(action('WJ_ty_gui_confirm',w));w.scopes.failCourtAppointment=true;
assert(action('WJ_ty_gui_execute',w));assert(w.scopes.errors?.length);assert.equal(w.emperor.positions.favored_minister_court_position,w.shizhong);
assert.equal(w.regent.events.length,0);assert(!w.regent.vars.wj_ty_cooldown);assert(w.regent.vars.wj_ty_open);assert(!w.regent.vars.wj_ty_confirmed);

// A nominee's source job changes after approval: the real parent gate must
// reject both confirmation and execution, even when court eligibility still holds.
w=world();
w.shangshu.council_task={position:'minister_personnel',owner:w.emperor};
w.shangshu.liege_or_court_owner=w.emperor;
selectCourtNominee(w);assert(action('WJ_ty_gui_confirm',w));
const sourceChangedTo={position:'minister_justice',owner:w.emperor};
w.shangshu.council_task=sourceChangedTo;
const beforeSourceChange=resources(w),reviewedCourtHolder=w.emperor.positions.favored_minister_court_position;
assert(!check('WJ_ty_appointment_snapshot_current',w));
assert(!action('WJ_ty_gui_confirm',w));assert(!action('WJ_ty_gui_execute',w));
assert.equal(w.emperor.positions.favored_minister_court_position,reviewedCourtHolder);
assert.deepEqual(resources(w),beforeSourceChange);assert.equal(w.regent.events.length,0);assert(!w.regent.vars.wj_ty_cooldown);
// Explicitly selecting the nominee again reviews the new source without firing it.
selectCourtNominee(w);assert(!w.regent.vars.wj_ty_confirmed);
assert(action('WJ_ty_gui_confirm',w));assert(action('WJ_ty_gui_execute',w));
assert.equal(w.emperor.positions.favored_minister_court_position,w.shangshu);
assert.equal(w.shangshu.council_task,sourceChangedTo,'court co-office preserves the existing council job');
assert.equal(w.regent.events.length,1);assert(w.shangshu.flags.includes('wj_ty_recent_appointment'));assert(!w.regent.vars.wj_ty_cooldown);

// GUI callbacks and localizations must exist across parent and picker definitions.
const gui=read('gui/WJ_tingyi.gui'),loc=read('localization/simp_chinese/WJ_ty_selection_windows_l_simp_chinese.yml')+'\n'+read('localization/simp_chinese/WJ_ty_justice_l_simp_chinese.yml')+'\n'+read('localization/simp_chinese/WJ_ty_official_matters_l_simp_chinese.yml')+'\n'+read('localization/simp_chinese/WJ_ty_new_matters_l_simp_chinese.yml')+'\n'+read('localization/simp_chinese/WJ_ty_peerage_l_simp_chinese.yml')+'\n'+read('localization/simp_chinese/WJ_tingyi_l_simp_chinese.yml')+'\n'+read('localization/simp_chinese/WJ_tingyi_picker_l_simp_chinese.yml')+'\n'+read('localization/simp_chinese/WJ_ty_memorial_ui_l_simp_chinese.yml');
// A standalone GUI is never instantiated without scripted_widgets registration.
const windows=['WJ_tingyi_window','WJ_tingyi_candidate_window','WJ_tingyi_catalog_window'];
const registrations=fs.readdirSync('gui/scripted_widgets').filter(f=>f.endsWith('.txt'))
 .flatMap(f=>read('gui/scripted_widgets/'+f).split(/\r?\n/))
 .map(line=>line.replace(/#.*/, '').trim()).filter(Boolean);
for(const name of windows){
 assert.equal(registrations.filter(line=>line===`gui/WJ_tingyi.gui = ${name}`).length,1,`${name}: register exactly once`);
 assert(gui.includes(`name = "${name}"`),`${name}: registered window definition must exist`);
}
// Each movable window is registered once; child visibility and Escape are independent.
assert(!gui.includes('size = { 161 1 }'),'scroll contents must have real height');
assert(!gui.includes('size = { 808 1 }'),'catalog must have real scroll extent');
// text_multi autoresize is native (window_council.gui); generic widgets are checked below.
assert(gui.includes('name = "WJ_ty_main_page"'));
assert(!/^ enabled = "\[And\(Not\(GetPlayer\.MakeScope\.Var\('wj_ty_picker'\)/m.test(gui),'root must stay closable while browsing a child page');
assert.equal((gui.match(/button_checkbox =/g)||[]).length,2,'only route checkboxes remain on drafts');
assert(gui.includes('route_child_check')&&gui.includes("Var('wj_ty_route_new_kaifu')"));
// Navigation must neither award rewards nor strand the user behind a disabled root.
w=world();const beforeNavigation=w.target.merit;assert(action('WJ_ty_gui_remove_target',w));
assert(action('WJ_ty_gui_topic_2',w));assert.equal(w.regent.vars.wj_ty_topic,2);
assert(action('WJ_ty_gui_catalog',w));assert(w.regent.vars.wj_ty_catalog);
assert(action('WJ_ty_gui_catalog',w));assert(!w.regent.vars.wj_ty_catalog);
assert(!action('WJ_ty_gui_picker',w));assert(action('WJ_ty_gui_tier_1',w));assert(action('WJ_ty_gui_picker',w));assert(w.regent.vars.wj_ty_picker);
assert(action('WJ_ty_gui_cancel_picker',w));assert(!w.regent.vars.wj_ty_picker);
for(const office of [7,8,9,10]){
 assert(action('WJ_ty_gui_office_'+office,w));assert.equal(w.regent.vars.wj_ty_office,office);
 assert.equal(w.regent.vars.wj_ty_topic,3);assert(!w.regent.vars.wj_ty_target);assert(!check('WJ_ty_draft_valid',w),'office selection requires a nominee before confirmation');
}
assert.equal(w.target.merit,beforeNavigation);
assert(action('WJ_ty_gui_close',w));assert(!w.regent.vars.wj_ty_open);assert(!w.regent.vars.wj_ty_office);
// No selected member: inspect all sibling checks, as CK3 tooltip construction does.
w=world();delete w.regent.vars.wj_ty_lobby;
for(const chip of ['gold','prestige','influence','weak','treasury','hook']){
 assert(!check('WJ_ty_lobby_'+chip+'_valid',w));
 assert(!r.check(one(sg['WJ_ty_gui_paid_'+chip],'is_shown').children,w.regent,w.scopes));
}
w=world();assert(action('WJ_ty_gui_choice_gold',w));assert(action('WJ_ty_gui_choice_prestige',w));
assert.equal(value('WJ_ty_lobby_selected',w),50,'live selection total');
assert(action('WJ_ty_gui_choice_gold',w));assert.equal(value('WJ_ty_lobby_selected',w),20);
for(const m of gui.matchAll(/(?:text|tooltip) = (WJ_ty_\w+)/g))assert(loc.includes(' '+m[1]+':'),m[1]);
for(const m of (gui+'\n'+loc).matchAll(/ScriptValue\('(WJ_ty_\w+)'\)/g))assert(values[m[1]],m[1]);
for(const m of loc.matchAll(/(?:Localize\('(WJ_ty_\w+)'\)|\$(WJ_ty_\w+)\$)/g))assert(loc.includes(' '+(m[1]||m[2])+':'),m[1]||m[2]);
for(const name of ['surface','button','shell','dialog','candidate','progress_fill','progress_empty','row','portrait']){const dds=fs.readFileSync(`gfx/interface/illustrations/WJ_tingyi/${name}.dds`);assert.equal(dds.toString('ascii',0,4),'DDS ');assert(dds.length>128);}
assert(gui.includes("AddScope('candidate', Scope.Char.MakeScope)"));
assert(!gui.includes('appoint_councillor'));assert(gui.includes('dropdown_menu_standard ='),'picker uses the native dropdown template');
assert.equal(one(one(entry,'ai_will_do'),'base').value,'0');

// Visual regression: the modal lists must not reuse the seven-seat main composition.
// The scaled main artwork and the two modal backgrounds are independent.
for(const [name,texture] of [['candidate','court_secondary_panel'],['catalog','court_secondary_panel']]){
 const section=gui.split('name = "WJ_tingyi_'+name+'_window"')[1];
 assert(section?.slice(0,2000).includes('/'+texture+'.dds'),name+' needs its own unsegmented background');
}
assert(!gui.includes('progressbar_standard ='),'do not inherit the vanilla blue/red vote bar');
assert(gui.includes("FloatToCVector2f(FixedPointToFloat(GetPlayer.MakeScope.ScriptValue('WJ_ty_threshold_x'))"));
for(const key of ['current_expense','manager_status','confirmation_status'])assert(gui.includes('WJ_ty_'+key));
w=world();
assert(r.check(one(sg.WJ_ty_gui_manager_status,'is_valid').children,w.regent,w.scopes));
w.regent.vars.wj_ty_seat_2.opinions.set(w.regent,-1000);
assert(!r.check(one(sg.WJ_ty_gui_manager_status,'is_valid').children,w.regent,w.scopes));

// Reuse the balanced source parser after normalizing GUI-only declarations. This
// checks actual nesting/visibility, not a nearby-text search or rendered screenshot.
const guiTree=parse(gui.replace(/\btypes\s+\w+\s*\{/g,'types = {')
 .replace(/\btype\s+(\w+)\s*=\s*\w+\s*\{/g,'$1 = {')
 .replace(/\b(blockoverride|block)\s+"([^"]+)"\s*\{/g,'$1_$2 = {'));
const walk=n=>[n,...(n.children||[]).flatMap(walk)];
const textTypes=new Set(['text_multi','text_single',...[...gui.matchAll(/\btype\s+(\w+)\s*=\s*text_(?:multi|single)\s*\{/g)].map(m=>m[1])]);
for(const n of walk(guiTree)) if(member(n,'autoresize')?.value==='yes') assert(textTypes.has(n.key),'autoresize belongs only to native text controls: '+n.key);
const named=(parent,name)=>{const nodes=parent.children.filter(n=>n.children?.some(x=>x.key==='name'&&x.value===`"${name}"`));assert.equal(nodes.length,1,name+' must be a direct child');return nodes[0];};
const dimensions=n=>one(n,'size').children.map(x=>Number(x.key));
// Court posts and lost titles are projected by the same scripted preview as the edict.
const dismissPane=walk(guiTree).find(n=>member(n,'name')?.value==='"WJ_ty_dismiss_pane"');
const preview=walk(dismissPane).find(n=>member(n,'text')?.value.includes("GetScriptedGui('WJ_ty_gui_removal_result').BuildTooltip"));
assert.match(one(preview,'visible').value,/Not\(And\([^\n]+wj_ty_dismiss_kind[^\n]+wj_ty_removal_mode[^\n]+\(CFixedPoint\)0/,'the native effect preview is hidden only while a central dismissal waits for a page');
const detailNodes=walk(dismissPane);
assert(!detailNodes.some(n=>n.value?.includes('GetHeir')));
assert(!detailNodes.some(n=>n.key==='button_checkbox'||n.key==='dynamicgridbox'),'no second selector in the reviewed results');
assert(detailNodes.some(n=>n.key==='WJ_ty_opinion_consequences'));
assert(detailNodes.some(n=>member(n,'text')?.value==='WJ_ty_removal_summary'));
for(const kind of [1,2,3])for(const mode of [0,1,2]){
 const fixture={regent:{vars:{wj_ty_dismiss_kind:kind,wj_ty_removal_mode:mode}}};
 assert.equal(guiValue(preview,'visible',fixture),kind!==1||mode!==0);
}

const officeChooser=walk(guiTree).find(n=>member(n,'name')?.value==='"WJ_ty_appointment_offices"'),officeGrid=named(officeChooser,'WJ_ty_appointment_office_grid');
const officeButtons=officeGrid.children.filter(n=>n.key==='WJ_ty_button');
const officeOrder=[2,3,4,6,10,13,14,15,16,8,7,9];assert.equal(officeButtons.length,officeOrder.length);
for(const [i,button] of officeButtons.entries()){
 assert.equal(one(button,'text').value,'WJ_ty_office_'+officeOrder[i]);
 const [x,y]=one(button,'position').children.map(n=>Number(n.key)),[width,height]=dimensions(button),[gridWidth,gridHeight]=dimensions(officeGrid);
 assert.equal(y,Math.floor(i/4)*40);assert.equal(x,(i%4)*136);assert(x+width<=gridWidth&&y+height<=gridHeight,'every surviving office button fits the scroll content');
 assert(one(button,'onclick').value.includes("WJ_ty_gui_office_"+officeOrder[i]));
 for(const other of officeButtons.slice(0,i)){const [ox,oy]=one(other,'position').children.map(n=>Number(n.key)),[ow,oh]=dimensions(other);assert(x>=ox+ow||x+width<=ox||y>=oy+oh||y+height<=oy);}
}

const root=guiTree.children.find(n=>member(n,'name')?.value==='"WJ_tingyi_window"');
const canvas=named(root,'WJ_ty_canvas'),layer=named(canvas,'WJ_ty_content_layer');
const main=named(layer,'WJ_ty_main_page'),shield=named(layer,'WJ_ty_child_input_shield'),footer=named(main,'WJ_ty_vote_footer');
const meter=named(footer,'WJ_ty_meter'),meterWidth=dimensions(meter)[0];
assert(Math.abs(value('WJ_ty_threshold_x',w)-meterWidth*value('WJ_ty_threshold',w)/value('WJ_ty_max',w))<0.001,'threshold marker and actual progress bar share the same width');
assert.deepEqual(dimensions(canvas),[1750,1140]);assert.deepEqual(dimensions(main),[1693,922]);
assert(one(root,'size').value.includes(one(canvas,'scale').value.slice(2,-2)));
// Native council main is windows_layer, its chooser is middle. Reversing these
// layers put the Tingyi main in front of its still-clickable child window.
assert.equal(one(root,'layer').value,'middle');
assert(!member(main,'visible'),'child pages must keep the main art visible');
assert(!member(main,'enabled'),'the input shield handles child-page input');
assert(!/wj_ty_(picker|catalog|topic)/.test(one(root,'visible').value),'root stays visible for all topics and child pages');
const surface=named(canvas,'WJ_ty_court_surface');
assert(!member(surface,'visible')&&!member(surface,'enabled'),'main art remains visible behind modal pages');
assert(canvas.children.indexOf(surface)<canvas.children.indexOf(layer),'art is painted before all live controls');
assert(one(named(surface,'WJ_ty_surface_frame'),'texture').value.includes('/TingYi2.png'));
assert.equal(walk(surface).filter(n=>n.key==='texture').length,1);
assert.deepEqual(dimensions(shield),[1220,695]);assert.deepEqual(one(shield,'position').children.map(n=>Number(n.key)),[251,190]);assert(layer.children.indexOf(main)<layer.children.indexOf(shield));
assert(!member(shield,'texture')&&!member(shield,'background'),'input shield must not paint over the main art');
for(const variable of ['picker','catalog'])assert(one(shield,'visible').value.includes(`wj_ty_${variable}`));
for(const name of ['candidate','catalog']){
 const modal=guiTree.children.find(n=>n.key==='window'&&member(n,'name')?.value===`"WJ_tingyi_${name}_window"`),[width,height]=dimensions(modal);
 assert(width>0&&width<=1120&&height>0&&height<=720,name+' modal fits the root');
 assert(guiTree.children.indexOf(root)<guiTree.children.indexOf(modal),name+' is registered after the main window');
 assert.equal(one(modal,'layer').value,'top',name+' must be above the Tingyi main');
 if(name==='candidate'){
  assert.deepEqual([width,height],[740,720]);
  const close=named(modal,'WJ_ty_picker_close');
   assert(!member(close,'shortcut'),'mouse close does not own ESC');
  assert(one(close,'onclick').value.includes("GetScriptedGui('WJ_ty_gui_cancel_picker')"));
 }
}
// The seven-office overview has one scrolling viewport, no nested scrolling.
const catalog=guiTree.children.find(n=>member(n,'name')?.value==='"WJ_tingyi_catalog_window"');
assert.equal(walk(catalog).filter(n=>n.key==='scrollbox').length,1);
assert.equal(one(catalog,'using').value,'Window_Movable');
assert.equal(one(guiTree.children.find(n=>member(n,'name')?.value==='"WJ_tingyi_candidate_window"'),'using').value,'Window_Movable');
const groups=walk(catalog).filter(n=>member(n,'name')?.value?.startsWith('"WJ_ty_catalog_group_'));
assert.equal(groups.length,7);
for(const [i,g]of groups.entries()){
 assert.deepEqual(one(g,'position').children.map(n=>Number(n.key)),[0,groups.slice(0,i).reduce((sum,n)=>sum+dimensions(n)[1]+16,0)]);
 const portfolio=named(g,'WJ_ty_portfolio_'+i), rows=portfolio.children.filter(n=>['button','WJ_ty_button'].includes(n.key));
 assert.equal(dimensions(portfolio)[1],Math.ceil(rows.length/3)*48);
 assert.equal(dimensions(g)[1],58+Math.ceil(rows.length/3)*48);
 for(const [j,row]of rows.entries()){
  assert.deepEqual(one(row,'position').children.map(n=>Number(n.key)),[(j%3)*338,Math.floor(j/3)*48]);
  assert.deepEqual(dimensions(row),[328,42]);
  assert.equal(row.key,'WJ_ty_button','all catalogue cells use the shared button art');
 }
}
// Evaluate only these GUI expressions with native boolean/variable fixtures.
// Hidden ancestors suppress shortcuts in this offline model; engine input timing
// still needs a game test. Scripted callbacks execute the real production SGs.
const uiVars=new Set(),tingyiGameViews=new Set();
function guiValue(node,key,w){
 const text=JSON.parse(one(node,key).value);
 if(!text.startsWith('['))return text;
 return require('node:vm').runInNewContext(text.slice(1,-1),{
   IsGameViewOpen:key=>tingyiGameViews.has(key),Select_CString:(condition,yes,no)=>condition?yes:no,SelectLocalization:(condition,yes,no)=>condition?yes:no,Or:(a,b)=>a||b,And:(a,b)=>a&&b,Not:a=>!a,
   EqualTo_CFixedPoint:(a,b)=>a===Number(b.replace('(CFixedPoint)','')),
   GetPlayer:{MakeScope:{Var:key=>({IsSet:Object.hasOwn(w.regent.vars,key),GetValue:w.regent.vars[key],Char:{IsValid:!!w.regent.vars[key]?.is_alive}})}},
   GuiScope:{SetRoot:()=>({End:{}})},
   GetScriptedGui:id=>{assert(sg[id],id);return {IsValid:()=>!member(sg[id],'is_valid')||r.check(one(sg[id],'is_valid').children,w.regent,w.scopes),Execute:()=>action(id,w)};},
  GetVariableSystem:{Exists:key=>uiVars.has(key),HasValue:(key,value)=>['yes','true'].includes(value)&&uiVars.has(key),Clear:key=>uiVars.delete(key)},
 });
}
// Latest user decision: Baiguan and Tingyi remain mutually exclusive.
const coexistGuard=named(layer,'WJ_ty_other_window_guard');
for(const [council,baiguan]of [[true,false],[false,true],[true,true]]){
 const z=world();uiVars.add('wj_ty_view_ready');if(council)tingyiGameViews.add('council_window');if(baiguan)uiVars.add('hd_baiguan_visibility');
 assert.equal(guiValue(coexistGuard,'visible',z),true);tingyiGameViews.clear();uiVars.clear();
}
uiVars.add('wj_ty_view_ready');tingyiGameViews.add('military');assert(guiValue(coexistGuard,'visible',world()));uiVars.clear();tingyiGameViews.clear();
assert(walk(root).some(n=>n.key==='on_start'&&n.value.includes("CloseGameView('council_window')")));
assert(walk(root).some(n=>n.key==='on_start'&&n.value.includes("Clear('hd_baiguan_visibility')")));
function clickScripted(node,w){
 const match=/^"\[GetScriptedGui\('([^']+)'\)\.Execute\(GuiScope.SetRoot\(GetPlayer.MakeScope\).End\)\]"$/.exec(one(node,'onclick').value);
 assert(match,'Expected a player-root scripted GUI click');return action(match[1],w);
}
const picker=guiTree.children.find(n=>member(n,'name')?.value==='"WJ_tingyi_candidate_window"'),pickerClose=named(picker,'WJ_ty_picker_close');
const sortShields=picker.children.filter(n=>n.key==='button'&&!member(n,'shortcut')&&member(n,'onclick')?.value===`"[GetVariableSystem.Clear('wj_ty_picker_sort_menu')]"`);
assert.equal(sortShields.length,1);const sortShield=sortShields[0],sortMenu=named(picker,'WJ_ty_picker_sort_menu');
assert.equal(one(sortShield,'visible').value,one(sortMenu,'visible').value);
assert.equal(one(sortShield,'onclick').value,`"[GetVariableSystem.Clear('wj_ty_picker_sort_menu')]"`);
assert.deepEqual(one(sortShield,'size').children.map(n=>n.key),['100%','100%']);
assert(picker.children.indexOf(pickerClose)<picker.children.indexOf(sortShield)&&picker.children.indexOf(sortShield)<picker.children.indexOf(sortMenu));
const escapes=Object.fromEntries(['catalog','sort','picker','main'].map(layer=>[layer,named(layer==='catalog'?catalog:layer==='main'?named(canvas,'WJ_ty_content_layer'):picker,'WJ_ty_escape_'+layer)]));
assert.equal(guiTree.children.flatMap(walk).filter(n=>n.children&&member(n,'shortcut')).length,5,'four draft shortcuts plus the route editor');
for(const control of Object.values(escapes)){
 assert.equal(control.key,'button');assert.deepEqual(dimensions(control),[0,0]);
 assert.equal(one(control,'shortcut').value,'"close_window"','ESC binding is static');
 assert(!member(control,'enabled')&&!member(control,'alwaystransparent'),'visible ESC owner remains actionable');
}
for(const close of walk(root).filter(n=>n.key==='button_close'))assert(!member(close,'shortcut'),'mouse closes never compete for ESC');
const activeEscape=w=>Object.values(escapes).filter(control=>guiValue(root,'visible',w)&&guiValue(control,'visible',w));
{
 const z=world(),editor=named(guiTree,'WJ_ty_route_editor_window');
 z.regent.vars.wj_ty_route_editor=1;z.regent.vars.wj_ty_topic=23;
 assert(guiValue(editor,'visible',z));assert.deepEqual(activeEscape(z),[]);
 const key=editor.children.find(x=>member(x,'shortcut'));
 assert.equal(one(key,'shortcut').value,'"close_window"');assert(one(key,'onclick').value.includes('WJ_ty_gui_route_editor_cancel'));
 delete z.regent.vars.wj_ty_route_editor;
 z.regent.vars.wj_gs_view=z.target;assert.deepEqual(activeEscape(z),[]);delete z.regent.vars.wj_gs_view;
 // A stale bargaining target or unbound hook in a legacy save owns no shortcut.
 z.regent.vars.wj_ty_dd_rank_window=z.target;assert.deepEqual(activeEscape(z),[]);delete z.regent.vars.wj_ty_dd_rank_window;
 Object.assign(z.regent.vars,{wj_ty_pq_draft:true,wj_pq_nominee:z.target,wj_pq_force_to:z.target});
 assert.deepEqual(activeEscape(z),[escapes.main]);
 delete z.regent.vars.wj_ty_pq_draft;delete z.regent.vars.wj_pq_nominee;delete z.regent.vars.wj_pq_force_to;
 for(const k of ['wj_pq_offer_to','wj_pq_force_to']){
  z.regent.vars[k]=z.target;assert.deepEqual(activeEscape(z),[escapes.main]);delete z.regent.vars[k];
 }
}
// All eight flag combinations, including stale sort state without a picker, and
// hidden-root counterparts. Exactly the highest visible layer owns each ESC.
for(const open of [false,true])for(const catalog of [false,true])for(const picking of [false,true])for(const sorting of [false,true]){
 w=world();uiVars.clear();
 for(const [key,set]of[['open',open],['catalog',catalog],['picker',picking]]){
  if(set)w.regent.vars['wj_ty_'+key]=1;else delete w.regent.vars['wj_ty_'+key];
 }
 if(sorting)uiVars.add('wj_ty_picker_sort_menu');
 const expected=catalog?'catalog':picking?(sorting?'sort':'picker'):'main';
 assert.deepEqual(activeEscape(w),open?[escapes[expected]]:[],JSON.stringify({open,catalog,picking,sorting}));
}
for(const sorting of [false,true]){
 w=world();uiVars.clear();w.emperor.every_vassal_or_below=[w.target];
 assert(action('WJ_ty_gui_confirm',w));assert(action('WJ_ty_gui_choice_gold',w));
 assert(action('WJ_ty_gui_remove_target',w));assert(action('WJ_ty_gui_picker',w));assert(action('WJ_ty_gui_catalog',w));
 if(sorting)uiVars.add('wj_ty_picker_sort_menu');
 const beforeEscape=resources(w),draft={...w.regent.vars},lists=Object.fromEntries(Object.entries(w.regent.lists).map(([key,list])=>[key,[...list]]));
 const noPayment=()=>{assert.deepEqual(resources(w),beforeEscape);assert(w.all.every(c=>c.events.length===0));assert(!w.regent.vars.wj_ty_cooldown);};
 assert.deepEqual(activeEscape(w),[escapes.catalog]);assert(clickScripted(escapes.catalog,w));
 delete draft.wj_ty_catalog;
 assert.deepEqual(w.regent.vars,draft,'catalog ESC preserves target, confirmation, pending lobby choices and picker state');
 assert.deepEqual(w.regent.lists,lists,'catalog ESC keeps candidate/filter lists');
 assert.equal(uiVars.has('wj_ty_picker_sort_menu'),sorting);noPayment();
 if(sorting){
  assert.deepEqual(activeEscape(w),[escapes.sort]);guiValue(escapes.sort,'onclick',w);
  assert(!uiVars.has('wj_ty_picker_sort_menu'));assert.deepEqual(w.regent.vars,draft);assert.deepEqual(w.regent.lists,lists);noPayment();
 }
 assert.deepEqual(activeEscape(w),[escapes.picker]);assert(clickScripted(escapes.picker,w));
 assert(!w.regent.vars.wj_ty_picker);assert(w.regent.vars.wj_ty_open);assert.equal(w.regent.vars.wj_ty_target,draft.wj_ty_target);
 assert.equal(w.regent.vars.wj_ty_confirmed,draft.wj_ty_confirmed);assert(w.regent.vars.wj_ty_choice_gold);
 for(const key of ['wj_ty_candidates','wj_ty_picker_candidates','wj_ty_picker_filter_options'])assert.deepEqual(w.regent.lists[key],[]);
 noPayment();assert.deepEqual(activeEscape(w),[escapes.main]);assert(clickScripted(escapes.main,w));
 assert(!w.regent.vars.wj_ty_open);assert.deepEqual(activeEscape(w),[]);noPayment();
}
w=world();const beforeCards=resources(w);
for(let seat=0;seat<7;seat++){
 const card=named(main,'WJ_ty_seat_card_'+seat),callback=`GetScriptedGui('WJ_ty_gui_role_${seat}')`;
 assert.equal(card.key,'widget');assert(!member(card,'onclick'),'container must not compete with portrait/plus clicks');
 const select=named(card,'WJ_ty_select_seat_'+seat);
 assert(one(select,'onclick').value.includes(callback));
 const portrait=walk(card).find(n=>n.key==='portrait_button');
 assert(portrait&&one(portrait,'using').value==='portrait_base');
 assert(!member(portrait,'onclick')&&!walk(card).some(n=>n.key==='blockoverride_portrait_button_template_onclick'),'occupied portrait keeps native character-panel click');
 const names=card.children.filter(n=>n.children?.some(x=>x.key==='text'&&x.value==='WJ_ty_name_'+seat));
 assert.equal(names.length,1);assert.equal(names[0].key,'text_single');assert.equal(one(names[0],'alwaystransparent').value,'yes');
 assert(!member(names[0],'onclick'),'name passes input to the whole card');
 for(const [label,tooltip] of [['attitude','agreement'],['contribution','contribution']]){
  const rows=card.children.filter(n=>n.children?.some(x=>x.key==='text_single'&&member(x,'text')?.value===`WJ_ty_${label}_label_${seat}`));
  assert.equal(rows.length,1);const row=rows[0],text=one(row,'text_single');
  assert.equal(row.key,'button');assert(!member(row,'texture')&&!member(row,'background')&&!member(row,'using'),'row button has no artwork');
  assert.notEqual(member(row,'alwaystransparent')?.value,'yes');assert.equal(one(text,'alwaystransparent').value,'yes');
  assert.deepEqual(one(text,'size').children.map(n=>n.key),['100%','100%']);
  const [x,y]=one(row,'position').children.map(n=>Number(n.key)),[width,height]=dimensions(row),[cardWidth,cardHeight]=dimensions(card);
  assert(x>=0&&y>=0&&width>0&&height>0&&x+width<=cardWidth&&y+height<=cardHeight,'click region fits its card');
  if(label==='attitude'){
   const widget=one(row,'tooltipwidget');assert(widget,'shared typed attitude tooltip');
   assert.equal(JSON.parse(one(one(widget,'WJ_ty_attitude_breakdown_tooltip'),'datacontext').value),`[GetPlayer.MakeScope.Var('wj_ty_seat_${seat}').Char]`);
  }else assert.equal(one(row,'tooltip').value,`WJ_ty_${tooltip}_tt_${seat}`);
  assert.equal(one(row,'onclick').value,one(select,'onclick').value,'row and whole card use the same support action');
  const priorCase={topic:w.regent.vars.wj_ty_topic,target:w.regent.vars.wj_ty_target,confirmed:w.regent.vars.wj_ty_confirmed};assert(clickScripted(row,w));assert.equal(w.regent.vars.wj_ty_role,seat,'seat selection also navigates to its portfolio');assert.equal(w.regent.vars.wj_ty_lobby,w.regent.vars['wj_ty_seat_'+seat]);assert.deepEqual({topic:w.regent.vars.wj_ty_topic,target:w.regent.vars.wj_ty_target,confirmed:w.regent.vars.wj_ty_confirmed},priorCase,'merged navigation keeps the case and review');
 }
}
assert.deepEqual(resources(w),beforeCards);
// Regression: fixed native portrait children must not be squeezed into 48/64px boxes.
for(const name of ['WJ_ty_shared_target_card']){
 const target=walk(main).find(n=>n.children&&member(n,'name')?.value===`"${name}"`);
 assert(target);const portrait=one(target,'portrait_head_small');
 assert(!member(portrait,'size')&&!member(portrait,'onclick'),'use native 85x90 portrait and character click');
 assert.deepEqual(one(portrait,'position').children.map(n=>Number(n.key)),[0,0]);
 assert.deepEqual(dimensions(target),[562,102]);
 const label=target.children.find(n=>member(n,'text')?.value==='WJ_ty_target_name');
 assert(label&&label.key==='text_single');assert(Number(one(label,'position').children[0].key)>=100,'name clears native 80px child');
 const skills=target.children.find(n=>n.children&&member(n,'hbox_skills_grid_character_model'));
 assert(skills);assert.deepEqual(dimensions(skills),[160,25]);
 const age=target.children.find(n=>member(n,'text')?.value==='WJ_ty_character_age');assert(age&&age.key==='text_single');
 assert(!walk(target).some(n=>/character_age|health/.test(n.key)),'age does not inherit a nested health/age layout');
 const health=one(target,'icon');assert.equal(one(health,'texture').value,'"gfx/interface/icons/character_status/icon_health.dds"');
 assert.equal(one(health,'tooltip').value,'"[Character.GetHealthInfo]"');
 const merit=walk(target).find(n=>n.key==='WJ_luzhi_badge');assert(merit,'Han salary rank badge');
 assert(one(one(merit,'tooltipwidget'),'WJ_ty_character_merit_tooltip'),'rich Character-based Han tooltip');
 for(const child of target.children.filter(n=>n.children&&member(n,'size')&&member(n,'position'))){
  const [x,y]=one(child,'position').children.map(n=>Number(n.key)),[width,height]=dimensions(child),[tw,th]=dimensions(target);
  assert(x>=100&&y>=0&&width>0&&height>0&&x+width<=tw&&y+height<=th,name+': '+child.key+' fits beside the portrait');
 }
 const aptitudes=target.children.filter(n=>member(n,'text')?.value.includes('GetCourtPositionAptitude'));
 assert.equal(aptitudes.length,3);
 if(aptitudes.length){
  assert(!JSON.stringify(target).includes('GetTraitIndices'),'Selected appointment card no longer has the right-hand trait bar');
  assert.equal(walk(target).filter(n=>n.key==='WJ_luzhi_badge').length,1,'One shared Han-rank badge remains in the background row');
  const backgroundRow=target.children.find(n=>n.key==='widget'&&member(n,'position')?.children.map(x=>x.key).join(',')==='100,62');
  assert(backgroundRow&&!member(backgroundRow,'visible'),'Background/faith/culture/rank remain available for all appointments');
  const rect=n=>{const [x,y]=one(n,'position').children.map(c=>Number(c.key)),[width,height]=dimensions(n);return {x,y,width,height};};
  const disjoint=(a,b)=>a.x+a.width<=b.x||b.x+b.width<=a.x||a.y+a.height<=b.y||b.y+b.height<=a.y;
  const identityBounds=rect(backgroundRow);
  for(const aptitude of aptitudes)assert(disjoint(identityBounds,rect(aptitude)),'Identity region must end before aptitude; removing traits must not leave a full-width icon row');
  assert(!backgroundRow.children.some(n=>n.key==='hbox'),'Identity slots do not redistribute when a badge is hidden');
  const identitySlots=backgroundRow.children.filter(n=>n.children&&member(n,'size'));
  assert.equal(identitySlots.length,4,'House, faith, culture and salary rank each retain a slot');
  for(const slot of identitySlots){
   const box=rect(slot);
   assert(box.x>=0&&box.y>=0&&box.width>0&&box.height>0&&box.x+box.width<=identityBounds.width&&box.y+box.height<=identityBounds.height,'Identity child stays inside its own region');
  }
  for(const hasMerit of [false,true]){
   const shown=identitySlots.filter(n=>hasMerit||n.key!=='WJ_luzhi_badge');
   for(let i=0;i<shown.length;i++)for(let j=i+1;j<shown.length;j++)assert(disjoint(rect(shown[i]),rect(shown[j])),'Visible identity slots never overlap, with or without a salary badge');
  }
  const houseSlot=identitySlots.find(n=>member(n,'coa_house_microscopic'));
  assert(houseSlot,'Use the native 24px house component instead of squeezing the 48px tiny component into a 30px slot');
  assert(dimensions(houseSlot).every(n=>n>=24));
  assert(!member(one(houseSlot,'coa_house_microscopic'),'size'),'Preserve the complete native small-house component');
  for(const aptitude of aptitudes){
   assert.deepEqual(one(aptitude,'position').children.map(n=>Number(n.key)),[254,66]);
   assert.deepEqual(dimensions(aptitude),[166,26],'Aptitude occupies the removed trait area and clears the change button');
  }
  const byOffice=new Map([[7,'WJ_dasima_court_position'],[8,'favored_minister_court_position'],[9,'chief_eunuch_court_position']].map(([office,position])=>{
   const matching=aptitudes.filter(n=>one(n,'text').value.includes(`GetCourtPositionType('${position}')`));
   assert.equal(matching.length,1);return [office,matching[0]];
  }));
  w=world();w.regent.vars.wj_ty_topic=3;for(let office=1;office<=16;office++){
   w.regent.vars.wj_ty_office=office;
   assert.deepEqual(aptitudes.filter(n=>guiValue(n,'visible',w)),byOffice.has(office)?[byOffice.get(office)]:[],'only the matching court-position aptitude is visible');
  }
 }
}
assert.match(loc,/WJ_ty_character_age:\d+\s+"\[Character\.GetAge\]岁"/);
const pickerBody=named(picker,'WJ_ty_picker_body'),pickerFlow=named(pickerBody,'WJ_ty_picker_controls');
const viewport=named(pickerFlow,'characters_scroll_area');
assert.equal(one(viewport,'scissor').value,'yes');
assert.equal(one(viewport,'layoutpolicy_vertical').value,'expanding');
assert(!member(viewport,'position'),'layout flow owns the list position');
assert.deepEqual(dimensions(pickerBody),[692,582]);
const [bodyX,bodyY]=one(pickerBody,'position').children.map(n=>Number(n.key));
assert(bodyX+692<=740&&bodyY+582<=720,'the whole picker flow stays inside the window');
const sortRow=named(pickerFlow,'WJ_ty_picker_sort_toolbar'),filterRow=named(pickerFlow,'WJ_ty_picker_filters');
assert(pickerFlow.children.indexOf(sortRow)<pickerFlow.children.indexOf(filterRow));
assert(pickerFlow.children.indexOf(filterRow)<pickerFlow.children.indexOf(viewport),'list follows both controls, never overlays them');
assert(!gui.includes('Background_Area_Characterlist'),'picker/catalog use the approved dark panel, not striped native rows');

for(const topic of [1,2,3]){
 w=world();w.regent.vars.wj_ty_topic=topic;
 assert(guiValue(footer,'visible',w),'footer stays visible on reward and appointment topics: '+topic);
 assert(!member(meter,'visible')&&!member(named(footer,'WJ_ty_footer_score'),'visible'),'score and meter are common to both identities');
assert(!guiValue(named(footer,'WJ_mem_submission'),'visible',w));
 assert(guiValue(named(footer,'WJ_ty_execute'),'visible',w));
 assert(!guiValue(named(footer,'WJ_mem_submit'),'visible',w));
}
for(const key of ['score','current_expense','manager_status','confirmation_status'])assert(walk(footer).some(n=>n.key==='text'&&n.value.includes('WJ_ty_'+key)));
for(const key of ['score','vote_status']){
 const line=loc.split(/\r?\n/).find(line=>line.trimStart().startsWith('WJ_ty_'+key+':'));
 assert(line.includes("ScriptValue('WJ_ty_total')")&&line.includes("ScriptValue('WJ_ty_threshold')"));
 assert(!line.includes('wj_ty_topic'),'appointment cannot replace the live score with a preview label');
}
for(const [name,definition] of Object.entries(sg))assert(!walk(definition).some(n=>n.key==='hidden_trigger'),name+': hidden_trigger is unsupported in scripted_gui conditions');
console.log('PASS: real parent/appointment/picker definitions; existing reward, funding, scoring, lobbying and cooldown cases; role/person cards, grand-marshal seat, picker lifecycle, appointment/replace, stale/native failure, confirm/cancel without payment.');
console.log('PASS: GUI/localization layout checks, persistent main background, modal/card bounds, four exclusive root ESC owners (16 states), catalog/sort/picker/main cancellation without losing draft or payment, skills/age/merit/aptitude, 7 transparent names and 14 clickable tooltip rows, appointment score/footer. Native UI rendering/game timing not tested.');
// New GUI callbacks must resolve real conditions too, not just SG names.
for(const m of (gui+'\n'+loc).matchAll(/GetScriptedGui\('([^']+)'\)/g))assert(sg[m[1]],'Missing production scripted GUI: '+m[1]);
for(const kind of [1,2]){
 w=world();const before=resources(w);assert(action('WJ_ty_gui_remove_target',w));
 assert(action('WJ_ty_gui_dismiss_preview_'+kind,w));
 assert.equal(w.regent.vars.wj_ty_topic,4);assert.equal(w.regent.vars.wj_ty_dismiss_kind,kind);
 assert.equal(w.regent.vars.wj_ty_target,undefined,'empty-person topic selection keeps the person empty');assert.deepEqual(resources(w),before);
}
console.log('PASS: all merged GUI/localization SG references and both dismissal preview callbacks use real definitions.');
// Shared confirmation/commit gates use the real target picker and selected posts.
for(const fail of [false,true]){
 w=world();for(const c of w.all)c.opinions.set(w.regent,2000); // Strong proposer support sustains the deliberately unjust removal.
 w.emperor.council.push(w.shizhong);w.shizhong.job='councillor_chancellor';w.shizhong.council_task={can_fire_position:true,owner:w.emperor}; // Favored minister really holds a central office.
 const before=resources(w);assert(action('WJ_ty_gui_remove_target',w));assert(action('WJ_ty_gui_dismiss_preview_1',w));
 assert(!action('WJ_ty_gui_picker',w),'the generic dismissal entry must wait for a page');
 assert(action('WJ_ty_gui_removal_mode_2',w));assert(!action('WJ_ty_gui_confirm',w),'a target must be selected first');
 w.scopes.candidate=w.shizhong;assert(action('WJ_ty_gui_target',w));
 assert.equal(w.regent.vars.wj_ty_target,w.shizhong);assert.equal(w.regent.vars.wj_ty_removal_mode,2);
 assert.deepEqual(w.regent.lists.wj_ty_selected_court_positions.map(p=>p.name),['favored_minister_court_position']);
 // Acquiring another job invalidates the old reviewed set until an explicit re-entry.
 w.emperor.positions.court_physician_court_position=w.shizhong;assert(!action('WJ_ty_gui_confirm',w));
 assert(action('WJ_ty_gui_removal_mode_2',w));
 assert.deepEqual(new Set(w.regent.lists.wj_ty_selected_court_positions.map(p=>p.name)),new Set(['favored_minister_court_position','court_physician_court_position']));
 assert(action('WJ_ty_gui_confirm',w),'a criminal reason is no longer mandatory');
 assert.deepEqual(resources(w),before);assert.equal(w.emperor.positions.favored_minister_court_position,w.shizhong);
 assert(!action('WJ_ty_gui_removal_peerage',w),'peerage belongs to its separate topic');
 w.scopes.failCourtRemoval=fail;assert(action('WJ_ty_gui_execute',w));assert.deepEqual(resources(w),before);
 assert.equal(w.regent.events.length,fail?0:1);assert.equal(!!w.shizhong.flags?.includes('wj_ty_recent_dismiss'),!fail);assert(!w.regent.vars.wj_ty_cooldown);
 assert.equal(w.emperor.positions.favored_minister_court_position,fail?w.shizhong:undefined);
 assert.equal(w.emperor.positions.court_physician_court_position,fail?w.shizhong:undefined);assert(w.emperor.council.includes(w.shizhong),'inner dismissal retains the ordinary council job');
 assert.equal(w.emperor.positions.chief_eunuch_court_position,w.eunuch);assert.equal(w.emperor.positions.WJ_dasima_court_position,w.dasima);
 const notice=w.regent.messages.at(-1);
 assert.equal(notice.description,fail?'WJ_ty_mem_personnel_incomplete_desc':'WJ_ty_mem_personnel_dismissed_desc');
 assert(notice.body.includes('favored_minister_court_position')&&notice.body.includes('court_physician_court_position'));
 assert(notice.body.includes(fail?'尚未免除':'已免宫廷职务'));
 assert.equal(w.regent.messages.filter(m=>m.description===notice.description).length,1,'one result per actual attempt');
 assert(!action('WJ_ty_gui_execute',w),'completed or refused edict requires a fresh draft');
}
for(const role of ['dasima','eunuch']){
 const z=world();assert(action('WJ_ty_gui_remove_target',z));assert(action('WJ_ty_gui_dismiss_preview_1',z));assert(action('WJ_ty_gui_removal_mode_1',z));z.scopes.candidate=z[role];assert(action('WJ_ty_gui_target',z));assert.equal(z.regent.vars.wj_ty_removal_mode,2,'the existing special posts still qualify and use the inner dismissal effect');assert.equal(z.regent.lists.wj_ty_selected_court_positions.length,1);assert(action('WJ_ty_gui_confirm',z),'actual palace-only holder needs no post-selection step');
}
w=world();assert(action('WJ_ty_gui_remove_target',w));assert(action('WJ_ty_gui_dismiss_preview_2',w));w.scopes.candidate=w.shizhong;
assert(!action('WJ_ty_gui_target',w),'landless court holder is outside the assessment roster');
for(let office=1;office<=17;office++)assert(!action('WJ_ty_gui_removal_office_'+office,w),'retired single-office controls stay unavailable');
assert(!action('WJ_ty_gui_removal_peerage',w));
for(const office of [2,3,4,6,10,13,14,15,16]){
 w=world();assert(action('WJ_ty_gui_remove_target',w));w.regent.vars.wj_ty_topic=3;w.regent.vars.wj_ty_office=office;
 assert(action('WJ_ty_gui_picker',w));assert.equal(w.regent.vars.wj_ty_picker,1,'all nine ordinary council offices open the independent picker, including empty rosters');assert(!w.regent.vars.wj_ty_native_picker);
}
console.log('PASS: all-post inner dismissal parent commit and native refusal, no repeated completion; mandatory target selection, automatic complete post set, optional criminal reason, no collateral office removal, retired peerage/office controls; nine ordinary council jobs open the independent picker without a native chooser.');

// New pinned-object lifecycle: run the real generic entries, not the reward-ready fixture.
w=world(true);
assert.equal(w.regent.vars.wj_ty_topic,0);assert.equal(w.regent.vars.wj_ty_role,0);
assert.equal(w.regent.vars.wj_ty_target,w.target,'right-click carries only its explicit recipient');
assert(!action('WJ_ty_gui_confirm',w));assert(!action('WJ_ty_gui_execute',w));
w.scopes.candidate=w.target;assert(!action('WJ_ty_gui_target',w),'an old candidate row cannot select before a matter is chosen');
assert(action('WJ_ty_gui_open_empty',w));
assert.equal(w.regent.vars.wj_ty_topic,0);assert.equal(w.regent.vars.wj_ty_role,0);
assert(!w.regent.vars.wj_ty_target,'Baiguan ignores a stale recipient scope');
assert(!action('WJ_ty_gui_picker',w),'select a matter before opening its roster');
assert(action('WJ_ty_gui_topic_2',w));assert(!action('WJ_ty_gui_picker',w));assert(action('WJ_ty_gui_tier_1',w));assert(action('WJ_ty_gui_picker',w));
assert(!w.regent.vars.wj_ty_confirmed);

w=world();w.regent.vars.wj_ty_office=8;w.regent.vars.wj_ty_tier=3;
w.regent.vars.wj_ty_appointment_mode=2;w.regent.vars.wj_ty_removal_mode=2;
w.regent.vars.wj_ty_confirmed=1;w.regent.vars.wj_ty_appointment_target=w.target;
w.regent.vars.wj_ty_rm_target=w.target;w.regent.vars.wj_ty_choice_influence=1;
const beforeRemove=resources(w),keptLobby=w.regent.vars.wj_ty_lobby;
w.shizhong.lists.WJ_ty_lobby_gold=[w.regent];
assert(action('WJ_ty_gui_remove_target',w));
for(const [key,v] of Object.entries({wj_ty_topic:1,wj_ty_office:8,wj_ty_tier:3,wj_ty_appointment_mode:2,wj_ty_removal_mode:2,wj_ty_choice_influence:1}))assert.equal(w.regent.vars[key],v,key);
for(const key of ['wj_ty_target','wj_ty_confirmed','wj_ty_appointment_target','wj_ty_rm_target'])assert(!w.regent.vars[key],key+' must not survive removal');
assert.equal(w.regent.vars.wj_ty_lobby,keptLobby);assert.deepEqual(w.shizhong.lists.WJ_ty_lobby_gold,[w.regent]);assert.deepEqual(resources(w),beforeRemove);
assert(!action('WJ_ty_gui_confirm',w));assert(!action('WJ_ty_gui_execute',w));
assert(action('WJ_ty_gui_topic_2',w));assert.equal(w.regent.vars.wj_ty_tier,0);

w=world();const locked={...w.regent.vars},lockedResources=resources(w);
for(const id of ['WJ_ty_gui_dismiss_preview_1','WJ_ty_gui_dismiss_preview_2']){
 assert(!action(id,w),'incompatible subject disables '+id);
 r.execute(one(sg[id],'effect').children,w.regent,w.scopes);
 assert.deepEqual(w.regent.vars,locked,'a direct stale callback cannot clear/replace the pinned subject');
}
assert.deepEqual(resources(w),lockedResources);
assert(action('WJ_ty_gui_topic_2',w));assert.equal(w.regent.vars.wj_ty_target,w.target);
w=world();selectCourtNominee(w);const pinnedNominee=w.regent.vars.wj_ty_target;
assert(action('WJ_ty_gui_topic_2',w));assert.equal(w.regent.vars.wj_ty_target,pinnedNominee);
assert(action('WJ_ty_gui_office_8',w));assert.equal(w.regent.vars.wj_ty_target,pinnedNominee);
assert(w.regent.vars.wj_ty_appointment_snapshot,'compatible office selection recaptures the same nominee');

// The fixed card is a sibling of every matter pane, never inside a scrolling result list.
const fixed=named(main,'WJ_ty_fixed_object');assert.deepEqual(one(fixed,'position').children.map(n=>Number(n.key)),[484,427]);
assert.equal(walk(main).filter(n=>member(n,'name')?.value==='"WJ_ty_shared_target_card"').length,1);
assert(!gui.includes('WJ_ty_reward_target_card')&&!gui.includes('WJ_ty_removal_target_card'));
assert(one(named(fixed,'WJ_ty_fixed_remove'),'onclick').value.includes('WJ_ty_gui_remove_target'));
for(const file of ['gui/hd_baiguan_window.gui','gui/hd_baiguan_dragon_window.gui'])assert(read(file).includes("GetScriptedGui('WJ_ty_gui_open_empty').Execute"),file);
console.log('PASS: generic/right-click empty entries, emperor default, stale-recipient isolation, locked qualification guards, compatible cross-topic/office retention, explicit remove preserves independent selections and paid support while invalidating reviewed target snapshots; one fixed native card and both Baiguan presentations.');

w=world(true);
const incumbentTitle={holder:w.regent};for(const c of w.all)c['title:e_WJ_minister_cheng_xiang']=incumbentTitle;
assert(!action('WJ_ty_gui_dismiss_preview_3',w),'a different locked person must not be replaced by the incumbent');
assert.equal(w.regent.vars.wj_ty_target,w.target);
assert(action('WJ_ty_gui_remove_target',w));assert(action('WJ_ty_gui_dismiss_preview_3',w));
assert.equal(w.regent.vars.wj_ty_target,w.regent);assert.equal(w.regent.vars.wj_ty_role,0);
assert(action('WJ_ty_gui_remove_target',w));r.run('WJ_ty_refresh_seats',w.regent,w.scopes);
assert(!w.regent.vars.wj_ty_target,'refresh never repopulates a removed unique target');
assert.equal(w.regent.vars.wj_ty_dismiss_kind,3);assert(action('WJ_ty_gui_dismiss_preview_3',w));
assert.equal(w.regent.vars.wj_ty_target,w.regent,'only explicitly selecting the unique matter fills it again');
console.log('PASS: chancellor unique-target selection, incompatible pinned person, manual removal stays empty through refresh, and explicit reselection.');

w=world();const originalPerson=w.regent.vars.wj_ty_target;w.scopes.candidate=w.shangshu;
assert(!action('WJ_ty_gui_target',w),'a stale candidate row cannot replace a different pinned person');
r.execute(one(sg.WJ_ty_gui_target,'effect').children,w.regent,w.scopes);assert.equal(w.regent.vars.wj_ty_target,originalPerson);
assert(action('WJ_ty_gui_remove_target',w));assert(action('WJ_ty_gui_dismiss_preview_1',w));
assert(action('WJ_ty_gui_removal_mode_2',w));w.emperor.council.push(w.shizhong);w.shizhong.job='councillor_chancellor';w.scopes.candidate=w.shizhong;
assert(action('WJ_ty_gui_target',w));assert.equal(w.regent.vars.wj_ty_removal_mode,2,'choosing a person retains the selected inner-dismissal mode');
assert(action('WJ_ty_gui_remove_target',w));assert.equal(w.regent.vars.wj_ty_removal_mode,2);
console.log('PASS: stale candidate callbacks cannot overwrite a pinned character; empty-person inner-dismissal selection survives picking and removal.');

// Empty-seat portraits are a separate native button path from the office grid.
for(const [seat,office]of [[3,7],[4,6],[5,8],[6,9]]){
 const card=named(main,'WJ_ty_seat_card_'+seat);
 const empty=named(card,'WJ_ty_vacancy_'+seat);
 assert.equal(one(empty,'visible').value,`"[And(Not(GetPlayer.MakeScope.Var('wj_ty_memorial').IsSet), Not(GetPlayer.MakeScope.Var('wj_ty_seat_${seat}').IsSet))]"`);
 assert(empty,'the actual empty-seat portrait wrapper');const plus=one(empty,'button');
 const callback=`WJ_ty_gui_office_${office}`;
 assert.equal(one(plus,'enabled').value,`"[GetScriptedGui('${callback}').IsValid(GuiScope.SetRoot(GetPlayer.MakeScope).End)]"`);
 assert.equal(one(empty,'filter_mouse').value,'all');assert.equal(one(empty,'alwaystransparent').value,'no','disabled portrait area must not pass input to the full-card role selector');
 assert(one(empty,'tooltip').value.includes(`GetScriptedGui('${callback}').IsValidTooltip`));
 assert(!member(plus,'tooltip'),'the old unconditional clickable hint is removed');
 const clicks=plus.children.filter(n=>n.key==='onclick');assert.equal(clicks.length,2);
 assert(clicks[0].value.includes(`WJ_ty_gui_role_${seat}`));assert(clicks[1].value.includes(callback));
 for(const allowed of [false,true]){
  const calls=[],ctx={Select_float:(ok,a,b)=>parseFloat((ok?a:b).replace('(float)','')),
   GetPlayer:{MakeScope:{}},GuiScope:{SetRoot:root=>({End:{root}})},
   GetScriptedGui:id=>{assert.equal(id,callback);return{IsValid:()=>allowed,Execute:()=>calls.push(id)}}};
  const evalField=(n,key)=>require('node:vm').runInNewContext(JSON.parse(one(n,key).value).slice(1,-1),ctx);
  assert.equal(evalField(plus,'enabled'),allowed);assert.equal(evalField(empty,'alpha'),allowed?1:.4);
  if(evalField(plus,'enabled'))require('node:vm').runInNewContext(JSON.parse(clicks[1].value).slice(1,-1),ctx);
  assert.equal(calls.length,allowed?1:0,'invalid portrait dispatches no appointment');
 }
}
console.log('PASS: all four actual empty-seat portrait buttons bind their matching appointment IsValid, disabled appearance and failure tooltip; disabled input does not dispatch while role-title browsing remains separate. Engine mouse hit-testing still pending.');

// A missing person is an explicit allowed branch, never an inverted conditional.
for(const id of ['WJ_ty_pinned_office_allowed','WJ_ty_pinned_reward_allowed','WJ_ty_pinned_appointment_allowed',...['1','2','3'].map(n=>'WJ_ty_pinned_dismiss_'+n+'_allowed')]){
 const def=triggers[id];assert(def);
 const blank=world(true);assert(action('WJ_ty_gui_open_empty',blank));assert(!blank.regent.vars.wj_ty_target);
 if(id==='WJ_ty_pinned_dismiss_3_allowed'){assert(!check(id,blank));blank.regent['title:e_WJ_minister_cheng_xiang']={holder:blank.regent};}
 assert(r.check(def.children,blank.regent,blank.scopes,{OFFICE:8}),id+' allows an empty card');
 for(const n of walk(def).filter(n=>n.key==='NOT'))assert(!walk(n).some(x=>x.key==='trigger_if'),id+' must not invert a conditional block');
}
for(const choose of ['WJ_ty_gui_appointment','WJ_ty_gui_topic_1','WJ_ty_gui_topic_2','WJ_ty_gui_dismiss_preview_1','WJ_ty_gui_dismiss_preview_2']){
 w=world(true);assert(action('WJ_ty_gui_open_empty',w));assert.equal(w.regent.vars.wj_ty_target,undefined);
 assert(action(choose,w),'no person must not block choosing '+choose);
 assert(w.regent.vars.wj_ty_topic>0);
 if(choose==='WJ_ty_gui_appointment'){assert(!action('WJ_ty_gui_picker',w));assert(action('WJ_ty_gui_office_8',w));}
 if(choose==='WJ_ty_gui_dismiss_preview_1'){assert(!action('WJ_ty_gui_picker',w));assert(action('WJ_ty_gui_removal_mode_1',w));}
 if(choose==='WJ_ty_gui_topic_1'||choose==='WJ_ty_gui_topic_2'){assert(!action('WJ_ty_gui_picker',w));assert(action('WJ_ty_gui_tier_1',w));}
 assert(action('WJ_ty_gui_picker',w),'the selected action unlocks its roster');
 assert(!action('WJ_ty_gui_confirm',w),'empty subject still cannot confirm');
}
w=world(true);assert(action('WJ_ty_gui_open_empty',w));assert(action('WJ_ty_gui_topic_2',w));assert(action('WJ_ty_gui_tier_1',w));
w.emperor.every_vassal_or_below=[w.target];assert(action('WJ_ty_gui_picker',w));
w.scopes.candidate=w.target;assert(action('WJ_ty_gui_target',w));assert.equal(w.regent.vars.wj_ty_target,w.target);
console.log('PASS: all six eligibility helpers explicitly admit an empty card; fresh Baiguan entry can choose each ordinary matter, then open its roster, then select a person without a circular lock.');

// Successful enactment keeps the window and clears the completed case and person.
w=world();action('WJ_ty_gui_topic_2',w);assert.equal(w.regent.vars.wj_ty_tier,0);action('WJ_ty_gui_tier_1',w);action('WJ_ty_gui_choice_gold',w);action('WJ_ty_gui_lobby_confirm',w);
const prepaid=w.regent.gold,paidUntil=w.shizhong.listExpiry.WJ_ty_lobby_gold.get(w.regent);
assert(!JSON.stringify(effects.WJ_ty_clear_draft).includes('wj_ty_open'),'draft cleanup cannot hide the window');
assert(!JSON.stringify(effects.WJ_ty_open).includes('WJ_ty_close'),'open/refresh does not pulse the open flag');
assert(action('WJ_ty_gui_confirm',w));assert(action('WJ_ty_gui_execute',w));
assert.equal(w.regent.vars.wj_ty_open,1);assert.equal(w.regent.vars.wj_ty_topic,0);assert.equal(w.regent.vars.wj_ty_role,0);assert.equal(w.regent.vars.wj_ty_target,undefined,'the next case starts without the old target');
assert(!w.regent.vars.wj_ty_confirmed);assert(!w.regent.vars.wj_ty_picker);assert(!w.regent.vars.wj_ty_catalog);assert.equal(w.regent.gold,prepaid);assert.equal(w.shizhong.listExpiry.WJ_ty_lobby_gold.get(w.regent),paidUntil);
const enactedResources=resources(w);assert(!action('WJ_ty_gui_execute',w));assert.deepEqual(resources(w),enactedResources);assert.equal(w.regent.events.length,1);
assert(action('WJ_ty_gui_topic_2',w));assert(!action('WJ_ty_gui_confirm',w),'existing target cooldown remains');
assert(action('WJ_ty_gui_topic_1',w));assert(action('WJ_ty_gui_tier_1',w));w.scopes.candidate=w.target;assert(action('WJ_ty_gui_target',w));assert(action('WJ_ty_gui_confirm',w));assert(action('WJ_ty_gui_execute',w));assert.equal(w.regent.events.length,2);assert(w.regent.vars.wj_ty_open);assert.equal(w.regent.gold,prepaid);
const denied=world();denied.target.is_ai=false;const deniedScopes={root:denied.target,actor:denied.target,recipient:denied.emperor};assert(!r.check(one(entry,'is_shown').children,denied.target,deniedScopes));r.execute(one(entry,'on_accept').children,denied.target,deniedScopes);assert(!denied.target.vars.wj_ty_open);
console.log('PASS: emperor right-click entry, Baiguan mutual-exclusion guards, persistent post-enactment window with no stale person, fresh confirmation and unchanged payment/cooldown protections. Engine stacking/dragging remains pending.');

// First public memorial. The same AST drives players, landed and landless AI.
function petitionFixture({support=true, background=false, landless=false}={}){
 const w=world(true), author=w.target;
 Object.assign(author,{is_ai:background,is_landed:!landless,court_owner:w.emperor,gold:1000,prestige:600});
 author.governmentFlags=['government_is_celestial'];
 if (landless) {
  w.emperor.council.push(author);
  author.titles.push({tier:5,is_landless_type_title:true,ministerTitle:true,vars:{}});
 }
 else {
  author.highest_held_title_tier=3;author.is_governor=true;
  author.titles.push({tier:3, is_landless_type_title:false, is_noble_family_title:false, ministerTitle:false, vars:{}});
 }
 w.emperor.treasury=350;w.emperor.gold=150;
 w.shizhong.is_ai=false;
 const local=w.char('同朝旁观者');local.is_ai=false;local.top_liege=w.emperor;
 const foreign=w.char('外廷旁观者');foreign.is_ai=false;foreign.top_liege=foreign;
 for(const seat of [w.regent,w.shangshu,w.dasima,w.marshal,w.shizhong,w.eunuch,w.emperor])
  seat.opinions.set(author,support?1000:-1000);
 const scopes={root:author,actor:author,current_date:0};
 function run(name){
  if(name==='WJ_ty_memorial_submit'){
   if(!r.check(triggers.WJ_ty_memorial_can_submit.children,author,scopes))return;
   r.execute([{key:'WJ_gs_file',value:'yes',op:'='}],author,scopes);
   if(author.is_ai)docket.hear(r,author,scopes);else docket.playerHearing(r,author,scopes);
   return;
  }
  r.run(name,author,scopes);
  if(scopes.pendingCase)docket.hear(r,author,scopes);
 }
 const valid=name=>r.check(triggers[name].children,author,scopes);
 return {...w,author,local,foreign,scopes,run,valid};
}
{
 const p=petitionFixture();
 p.run('WJ_ty_memorial_open');
 p.author.vars.wj_ty_topic=4;
 p.local.top_liege=p.local;
 const audience=one(one(effects.WJ_ty_reward_broadcast_message,'every_player'),'limit').children;
 const scopes={...p.scopes,wj_ty_operator:p.author,wj_ty_target:p.local};
 assert(r.check(audience,p.local,scopes),'former Han governor still sees the result of their own retirement');
 assert(!r.check(audience,p.foreign,scopes),'a foreign bystander is never added');
}
{
 const p=petitionFixture();
 assert(p.valid('WJ_ty_memorial_can_open'));p.run('WJ_ty_memorial_open');
 assert.equal(p.author.vars.wj_ty_target,p.author);assert.equal(p.author.vars.wj_ty_proposer,p.author);
 assert(p.valid('WJ_ty_memorial_can_submit'));assert(!p.valid('WJ_ty_execute_valid'));
 assert.equal(p.author.gold,1000);assert(!p.author.vars.wj_ty_memorial_cooldown);
 // Existing closed or forged topics cannot use the edict path for the memorial.
 p.author.vars.wj_ty_tier=2;assert(!p.valid('WJ_ty_memorial_can_submit'));assert(!p.valid('WJ_ty_execute_valid'));p.author.vars.wj_ty_tier=1;
 p.emperor.gold=149;assert(!p.valid('WJ_ty_memorial_can_submit'));p.run('WJ_ty_memorial_submit');
 assert.equal(p.author.gold,1000);assert(!p.author.vars.wj_ty_memorial_cooldown);p.emperor.gold=150;
 p.shizhong.is_imprisoned=true;assert(p.valid('WJ_ty_memorial_can_submit'),'an occupied reward portfolio remains available');
 delete p.author.vars.wj_ty_seat_5;assert(!p.valid('WJ_ty_memorial_can_submit'),'a vacant reward portfolio cannot accept a petition');
 p.author.vars.wj_ty_seat_5=p.shizhong;p.shizhong.is_imprisoned=false;
 p.run('WJ_ty_memorial_submit');p.run('WJ_ty_memorial_submit');
 assert.equal(p.author.gold,1490);assert.equal(p.author.prestige,580);assert.equal(p.author.vars.wj_ty_open,1);assert.equal(p.author.vars.wj_ty_topic,0);assert(!p.author.vars.wj_ty_target);
 assert.equal(p.emperor.treasury+p.emperor.gold,0);assert(p.author.flags?.includes('wj_ty_recent_gold')&&p.author.vars.wj_ty_memorial_cooldown);
 for(const player of [p.author,p.local,p.shizhong,p.regent])assert.deepEqual(player.messages.map(m=>m.title),['WJ_ty_mem_granted_title']);
 assert(!p.foreign.messages);assert(!p.local.toasts);assert.equal(p.author.toasts?.length||0,1);
 p.run('WJ_ty_memorial_open');assert(!p.valid('WJ_ty_memorial_can_submit'));
}
{
 const p=petitionFixture({support:false});
 p.emperor.puppeteer=p.author; // Baiguan must never turn self-petition into a proxy.
 p.run('WJ_ty_memorial_open');assert.equal(p.author.vars.wj_ty_proposer,p.author);
 p.run('WJ_ty_memorial_submit');
 assert.equal(p.author.gold,990);assert.equal(p.author.prestige,580);assert(p.author.vars.wj_ty_memorial_cooldown);
 assert(!p.author.flags?.includes('wj_ty_recent_gold'));assert.equal(p.emperor.treasury+p.emperor.gold,500);
 assert.equal(p.local.messages[0].title,'WJ_ty_mem_manager_refused_title');
}
{
 const p=petitionFixture({support:false});p.shizhong.opinions.set(p.author,1000);p.run('WJ_ty_memorial_open');
 p.run('WJ_ty_memorial_submit');assert.equal(p.local.messages[0].title,'WJ_ty_mem_votes_refused_title');assert.equal(p.author.gold,990);
}
{
 const p=petitionFixture({background:true,landless:true});
 p.author.top_liege=p.author; // The character belongs to a Han employer.
 p.author.traits=['greedy'];p.author.gold=400;
 assert(p.valid('WJ_ty_memorial_can_open'));p.run('WJ_ty_reward_ai_consider');
 assert.equal(p.author.gold,890);assert.equal(p.author.prestige,580);assert(!p.author.vars.wj_ty_open,'background AI never opens a player window');
 assert.equal(p.local.messages[0].title,'WJ_ty_mem_granted_title');assert(p.regent.vars.wj_ty_open);
 p.author.is_independent_ruler=true;assert(!p.valid('WJ_ty_memorial_can_open'));p.author.is_independent_ruler=false;
 p.author.court_owner=p.foreign;assert(!p.valid('WJ_ty_memorial_can_open'));
 p.emperor.positions.favored_minister_court_position=p.author;p.author.court_owner=p.emperor;
 assert(!p.valid('WJ_ty_memorial_can_open'));assert(p.valid('WJ_ty_reward_ai_can_open'));
}
{
 const p=petitionFixture();const member=p.regent;
 member.vars.wj_ty_topic=2;member.vars.wj_ty_tier=1;member.vars.wj_ty_target=p.author;
 assert(action('WJ_ty_gui_confirm',p));assert.equal(member.gold,3000);
 p.emperor.gold=149;assert(action('WJ_ty_gui_execute',p));assert(!action('WJ_ty_gui_execute',p));
 assert.equal(p.local.messages[0].title,'WJ_ty_mem_unfunded_title');assert.equal(p.author.gold,1000);
 assert(!p.author.flags?.includes('wj_ty_recent_gold'));assert.equal(p.emperor.treasury+p.emperor.gold,499);
}
console.log('PASS: production memorial dispatch, public base filing charge, self and proxy, refusal, shortage, actual payment, one notice per local player, landless AI.');

// The seated steward's AI intent reaches the real approval, treasury and cleanup scripts.
{
 const p=petitionFixture(), steward=p.shizhong;
 Object.assign(steward,{is_ai:true,gold:400,prestige:100,traits:['greedy']});
 for(const seat of p.all) seat.opinions.set(steward,1000);
 const s={root:steward,current_date:0};
 r.run('WJ_ty_reward_ai_consider',steward,s);
 assert.equal(steward.gold,400);docket.hear(r,steward,s);
 assert.equal(steward.gold,900);
 assert.equal(steward.prestige,100);
 assert(steward.flags?.includes('wj_ty_recent_gold'));
 assert(!steward.vars.wj_ty_memorial_cooldown);
 assert(!steward.vars.wj_ty_open);
 assert.equal(p.emperor.treasury+p.emperor.gold,0);
 assert.deepEqual(p.local.messages.map(m=>m.title),['WJ_ty_mem_granted_title']);
 assert(p.regent.vars.wj_ty_open);
}
{
 const p=petitionFixture({support:false}), player=p.shizhong;
 p.author.hooks=[player];
 p.run('WJ_ty_memorial_open');
 assert(r.number(values.WJ_ty_agreement_5,p.author,p.scopes)<25);
 p.run('WJ_ty_pay_hook');
 assert(!p.author.hooks.includes(player));
 assert.deepEqual(player.lists.WJ_ty_lobby_hook,[p.author]);
 assert.equal(player.listExpiry.WJ_ty_lobby_hook.get(p.author),365);
 assert.equal(r.number(values.WJ_ty_lobby_score_5,p.author,p.scopes),100);
 // Even an existing reusable hook must not be charged twice for the same case.
 p.author.hooks=[player];
 p.run('WJ_ty_pay_hook');
assert.equal(player.lists.WJ_ty_lobby_hook.length,1);
 assert(p.author.hooks.includes(player));
 const draft={regent:p.author,scopes:p.scopes};
 assert(action('WJ_ty_gui_remove_target',draft));
 p.emperor.every_vassal_or_below=[p.local];
 assert(action('WJ_ty_gui_picker',draft));
 p.scopes.candidate=p.local;
 assert(action('WJ_ty_gui_target',draft));
 assert(p.author.vars.wj_ty_target===p.local);
 assert(!p.author.vars.wj_ty_hook_target);
assert.equal(r.number(values.WJ_ty_lobby_score_5,p.author,p.scopes),100,'the same payer retains support after a new target is chosen');
}
{
 const p=petitionFixture(), player=p.shizhong;player.is_ai=true;
 p.author.hooks=[player];
 p.run('WJ_ty_memorial_open');
 player.opinions.set(p.author,100);
 Object.assign(p.author,{diplomacy:30,prestige_level:5,merit_level:4});
 p.run('WJ_ty_pay_prestige');
 const before=r.number(values.WJ_ty_agreement_5,p.author,p.scopes);
 assert.equal(r.number(values.WJ_ty_lobby_score_5,p.author,p.scopes),20);
 const prevGold=player.gold;
 p.author.vars.wj_ty_choice_gold=1;
 p.author.vars.wj_ty_choice_hook=1;
 assert(p.valid('WJ_ty_lobby_batch_valid'));
 r.execute(one(sg.WJ_ty_gui_lobby_confirm,'effect').children,p.author,p.scopes);
 assert.equal(player.gold,prevGold+150);
 assert(r.number(values.WJ_ty_agreement_5,p.author,p.scopes)>=before);assert.equal(r.number(values.WJ_ty_lobby_score_5,p.author,p.scopes),150);
assert(!p.author.hooks.includes(player));
 assert(!player.popups);
 assert(!p.valid('WJ_ty_lobby_hook_valid'));
}
console.log('PASS: seated AI award, one-year support for the proposer and one debit per term.');

// Public merit uses the real member award, with native career-score direction and no treasury payout.
for(const military of [false,true]){
 const p=petitionFixture(), d={regent:p.author,scopes:p.scopes};
 p.author.militaryCandidate=military;
 p.author.vars[military?'merit_military_career_score_bonus':'merit_civilian_career_score_bonus']=17;
 p.run('WJ_ty_memorial_open');assert(action('WJ_ty_gui_memorial_merit',d));
 assert.equal(p.author.vars.wj_ty_topic,1);assert.equal(p.author.vars.wj_ty_tier,0);
 assert(!p.valid('WJ_ty_memorial_can_submit'));assert(action('WJ_ty_gui_tier_1',d));assert(p.valid('WJ_ty_memorial_can_submit'));
 assert(!action('WJ_ty_gui_tier_2',d));assert(!action('WJ_ty_gui_tier_3',d));
 assert.equal(p.author.vars.wj_ty_tier,1);assert(!p.valid('WJ_ty_execute_valid'));
 const funds=p.emperor.gold+p.emperor.treasury;
 p.run('WJ_ty_memorial_submit');p.run('WJ_ty_memorial_submit');
 assert.equal(p.author.merit,2000);assert.deepEqual(p.author.modifiers,['WJ_ty_merit_1']);
 assert.equal(p.author.vars[military?'merit_military_career_score_bonus':'merit_civilian_career_score_bonus'],217);
 assert(!p.author.vars[military?'merit_civilian_career_score_bonus':'merit_military_career_score_bonus']);
 assert.equal(p.emperor.gold+p.emperor.treasury,funds);assert.equal(p.author.gold,990);assert.equal(p.author.prestige,580);
 assert(p.author.vars.wj_ty_merit_cooldown&&p.author.vars.wj_ty_memorial_cooldown);
 assert(!p.author.marks.some(m=>m.target===p.author));
 for(const player of [p.author,p.local,p.shizhong,p.regent])assert.equal(player.messages.at(-1).title,'WJ_ty_mem_merit_granted_title');
 assert.equal(p.author.toasts?.length||0,0);assert(!p.foreign.messages);
}
for(const props of [{support:false},{support:false,manager:true}]){
 const p=petitionFixture(props);
 p.run('WJ_ty_memorial_open');p.run('WJ_ty_memorial_prepare_merit');
 if(props.manager)p.author.vars.wj_ty_seat_2.opinions.set(p.author,1000);
 p.run('WJ_ty_memorial_submit');
 assert.equal(p.author.merit,0);assert(!p.author.vars.merit_civilian_career_score_bonus);
 assert.equal(p.author.gold,990);assert(p.author.vars.wj_ty_memorial_cooldown);assert(!p.author.vars.wj_ty_merit_cooldown);
 assert.equal(p.local.messages[0].title,props.manager?'WJ_ty_mem_merit_votes_refused_title':'WJ_ty_mem_merit_manager_refused_title');
}
{
 const p=petitionFixture(),d={regent:p.author,scopes:p.scopes};p.run('WJ_ty_memorial_open');p.run('WJ_ty_memorial_prepare_merit');
 p.author.vars.wj_ty_merit_cooldown=1;assert(!p.valid('WJ_ty_memorial_can_submit'));delete p.author.vars.wj_ty_merit_cooldown;
 // Merit has no task fee; original imprisonment, identity and tier requirements remain.
 p.emperor.gold=0;p.emperor.treasury=0;assert(p.valid('WJ_ty_memorial_can_submit'));
 p.author.gold=9;assert(!p.valid('WJ_ty_memorial_can_submit'),'public base filing cost is retained');p.author.gold=1000;
 const personnelMinister=p.author.vars.wj_ty_seat_2;
 personnelMinister.is_imprisoned=true;assert(p.valid('WJ_ty_memorial_can_submit'),'an occupied merit portfolio remains available');
 delete p.author.vars.wj_ty_seat_2;assert(!p.valid('WJ_ty_memorial_can_submit'),'a vacant merit portfolio cannot accept a petition');
 p.author.vars.wj_ty_seat_2=personnelMinister;personnelMinister.is_imprisoned=false;
 const snapshot={gold:p.author.gold,merit:p.author.merit};
 for(const topic of [3,6,7,8,9]){p.author.vars.wj_ty_topic=topic;assert(!p.valid('WJ_ty_memorial_can_submit'));assert(!p.valid('WJ_ty_execute_valid'));p.run('WJ_ty_memorial_submit');}
 assert.deepEqual({gold:p.author.gold,merit:p.author.merit},snapshot);assert(!p.author.vars.wj_ty_memorial_cooldown);
 p.author.vars.wj_ty_topic=1;p.author.vars.wj_ty_tier=2;assert(!p.valid('WJ_ty_memorial_can_submit'));p.author.vars.wj_ty_tier=1;
 p.author.vars.wj_ty_target=p.emperor;assert(!p.valid('WJ_ty_memorial_can_submit'));p.author.vars.wj_ty_target=p.local;
 p.local.militaryCandidate=false;assert(p.valid('WJ_ty_memorial_can_submit'));p.run('WJ_ty_memorial_submit');
 assert.equal(p.local.merit,2000);assert.equal(p.local.vars.merit_civilian_career_score_bonus,200);
 assert.equal(p.author.merit,0);assert(p.local.marks.some(m=>m.target===p.author));
}
for(const level of [2,3,4,5]){
 const p=petitionFixture();p.author.highest_held_title_tier=level;p.author.titles[0].tier=level;
 assert.equal(p.valid('WJ_ty_memorial_can_open'),level>=3,'real local office tier '+level);
 p.author.is_governor=false;assert(!p.valid('WJ_ty_memorial_can_open'),'rank without a real office is insufficient');
}
{
 const p=petitionFixture({background:true});p.author.traits=['ambitious'];
 p.run('WJ_ty_reward_ai_consider');assert.equal(p.author.merit,2000);assert.equal(p.author.gold,990);
 assert.equal(p.local.messages[0].title,'WJ_ty_mem_merit_granted_title');assert(p.regent.vars.wj_ty_open);
}
console.log('PASS: public merit self/third party, native civilian/military score, fees/refusal, repeat prevention, real offices, forbidden topics/tiers and autonomous AI.');

{
 const p=petitionFixture(),d={regent:p.author,scopes:p.scopes};p.run('WJ_ty_memorial_open');p.author.vars.wj_ty_target=p.local;
 assert(action('WJ_ty_gui_memorial_merit',d));assert.equal(p.author.vars.wj_ty_target,p.local);
 assert(action('WJ_ty_gui_memorial_gold',d));assert.equal(p.author.vars.wj_ty_target,p.local);assert.equal(p.author.vars.wj_ty_topic,2);
 p.run('WJ_ty_memorial_prepare_merit');p.author.is_imprisoned=true;p.run('WJ_ty_memorial_submit');assert.equal(p.author.merit,0);assert(!p.author.vars.wj_ty_memorial_cooldown);
}

for(const [tier,amount,career]of [[1,2000,200],[2,5000,400],[3,10000,600]]){
 const p=world();p.regent.vars.wj_ty_tier=tier;
 assert(action('WJ_ty_gui_confirm',p));assert(action('WJ_ty_gui_execute',p));
 assert.equal(p.target.merit,amount);assert.equal(p.target.vars.merit_civilian_career_score_bonus,career);
}

{
 const w=world();
 for(const source of ['WJ_ty_bd_opinion','WJ_ty_bd_relation_parent','WJ_ty_bd_diplomacy']){
  const scope={root:w.regent,wj_ty_row_source:'flag:'+source};
  assert.equal(r.number(values.WJ_ty_row_value,w.regent,scope),0,'an absent tooltip observer cannot print a false +100 source');
  assert.equal(r.number(values.WJ_ty_member_agreement,w.regent,scope),100,'vacant-seat voting remains unchanged');
 }
 const p=petitionFixture(),d={regent:p.author,scopes:p.scopes};p.run('WJ_ty_memorial_open');
 assert(r.check(one(sg.WJ_ty_gui_memorial_local,'is_shown').children,p.author,p.scopes),'the public local-retirement matter remains visible without a candidate');
 assert(!action('WJ_ty_gui_memorial_local',d));assert.equal(p.author.vars.wj_ty_topic,2);
 assert(!JSON.stringify(triggers.WJ_ty_memorial_can_request_local).includes('highest_held_title_tier'),'actual removal rights decide the candidate pool, not an extra author rank');
}

// Approved common footer: real GUI geometry, same marker axis, and distinct identity actions.
{
 const box=n=>{const [x,y]=member(n,'position')?one(n,'position').children.map(n=>+n.key):[0,0];const [width,height]=dimensions(n);return{x,y,width,height};};
 const separate=(a,b)=>a.x+a.width<=b.x||b.x+b.width<=a.x||a.y+a.height<=b.y||b.y+b.height<=a.y;
 const [fw,fh]=dimensions(footer),meterBox=box(meter),scoreBox=box(named(footer,'WJ_ty_footer_score'));
assert(separate(scoreBox,meterBox));
 const expense=box(named(footer,'WJ_ty_footer_expense'));assert(separate(expense,meterBox));assert(separate(expense,scoreBox));
for(const key of ['WJ_ty_footer_manager','WJ_ty_footer_confirmation'])assert(separate(expense,box(named(footer,key))));
 assert.equal(one(named(footer,'WJ_ty_footer_expense'),'text').value,'WJ_ty_current_expense');assert(!member(named(footer,'WJ_ty_footer_expense'),'visible'),'same cost slot serves both forms');
 assert.equal(dimensions(one(meter,'progressbar'))[0],meterWidth);
 for(const key of ['WJ_ty_footer_manager','WJ_ty_footer_confirmation','WJ_mem_submission','WJ_ty_execute','WJ_mem_submit']){
  const b=box(named(footer,key));assert(separate(b,meterBox),key+' must not touch the bar');
  assert(b.x>=0&&b.y>=0&&b.x+b.width<=fw&&b.y+b.height<=fh,key+' stays inside the inset footer');
 }
assert(separate(scoreBox,box(named(footer,'WJ_mem_submission'))));
 assert(separate(box(named(footer,'WJ_mem_submission')),box(named(footer,'WJ_mem_submit'))));
const footerBox=box(footer);assert(footerBox.y>box(named(main,'WJ_ty_fixed_object')).y+382&&footerBox.y+footerBox.height<=dimensions(main)[1]);
 const switchRoute=footer.children.find(n=>member(n,'text')?.value==='WJ_pq_switch_text');
 assert(separate(box(switchRoute),box(named(footer,'WJ_mem_submission'))));
 const p=petitionFixture(),d={regent:p.author,scopes:p.scopes};p.run('WJ_ty_memorial_open');
assert(guiValue(named(footer,'WJ_mem_submission'),'visible',d));
 assert(guiValue(named(footer,'WJ_mem_submit'),'visible',d));assert(!guiValue(named(footer,'WJ_ty_execute'),'visible',d));
 assert(!guiValue(named(footer,'WJ_mem_submit'),'enabled',d),'real submit control requires review');
 for(let role=0;role<7;role++){
  p.author.vars.wj_ty_role=role;
  const panels=main.children.filter(n=>member(n,'position')&&one(n,'position').children.map(n=>n.key).join(' ')==='269 427'&&member(n,'visible'));
  assert.equal(panels.filter(n=>guiValue(n,'visible',d)).length,1,'one shared portfolio per role');
 }
 assert(!member(named(main,'WJ_ty_catalog_entry'),'visible'),'overview entry belongs to both identities');
 const rows=groups.flatMap(g=>named(g,'WJ_ty_portfolio_'+groups.indexOf(g)).children.filter(n=>n.key==='button'||n.key==='WJ_ty_button'));
 const getRow=key=>rows.find(n=>walk(n).some(child=>child.key==='text'&&(child.value===key||child.value.includes("'"+key+"'"))));
 const goldRow=getRow('WJ_ty_catalog_TY02'),meritRow=getRow('WJ_ty_merit_family'),localRow=getRow('WJ_ty_catalog_TY18');
 assert(guiValue(goldRow,'enabled',d));assert(guiValue(meritRow,'enabled',d));assert(!guiValue(localRow,'enabled',d));
 for(const key of ['WJ_ty_catalog_TY23','WJ_ty_catalog_TY38','WJ_ty_catalog_TY17','WJ_ty_chancellor_remove','WJ_ty_catalog_TY49'])assert(!guiValue(getRow(key),'enabled',d),key+' must not grant public power');
 assert(action('WJ_ty_gui_catalog',d));
 for(const click of meritRow.children.filter(n=>n.key==='onclick'))guiValue({children:[click]},'onclick',d);
 assert.equal(p.author.vars.wj_ty_topic,9);assert.equal(p.author.vars.wj_ty_official_family,2);assert.equal(p.author.vars.wj_ty_tier,0);
 assert(!p.author.vars.wj_ty_catalog,'selecting a public family closes the overview without choosing a child');
 assert(action('WJ_ty_gui_memorial_merit',d));assert.equal(p.author.vars.wj_ty_topic,1);
 assert(!p.author.vars.wj_ty_confirmed);
}
// Public review, unlike filing, neither charges nor starts a cooldown.
for(const support of [false,true]){
 const p=petitionFixture({support}),d={regent:p.author,scopes:p.scopes};p.run('WJ_ty_memorial_open');
 const before={gold:p.author.gold,prestige:p.author.prestige,funds:p.emperor.gold+p.emperor.treasury};
 assert(!action('WJ_ty_gui_memorial_submit',d));
 r.execute(one(sg.WJ_ty_gui_memorial_submit,'effect').children,p.author,p.scopes);
 assert.equal(p.author.gold,before.gold);assert(!p.author.vars.wj_ty_memorial_cooldown);
 assert(action('WJ_ty_gui_memorial_confirm',d),'forecast opposition cannot block a legal petition');
 assert(action('WJ_ty_gui_memorial_confirm',d));
 assert.equal(p.author.gold,before.gold);assert.equal(p.author.prestige,before.prestige);assert.equal(p.emperor.gold+p.emperor.treasury,before.funds);
 assert(!p.author.vars.wj_ty_memorial_cooldown);assert(!p.author.toasts?.length);
 assert(action('WJ_ty_gui_lobby_2',d));assert(p.author.vars.wj_ty_confirmed,'support selection does not discard a reviewed case');
 assert(action('WJ_ty_gui_role_2',d));assert(p.author.vars.wj_ty_confirmed,'portfolio browsing no longer resets a reviewed case');assert.equal(p.author.vars.wj_ty_topic,2);assert.equal(p.author.vars.wj_ty_target,p.author);
 assert(action('WJ_ty_gui_tier_1',d));assert(!p.author.vars.wj_ty_confirmed);
 assert(!action('WJ_ty_gui_memorial_submit',d));assert(action('WJ_ty_gui_memorial_confirm',d));
 assert(action('WJ_ty_gui_memorial_submit',d));
 assert.equal(p.author.gold,before.gold-10+(support?500:0));assert.equal(p.author.prestige,before.prestige-20);
 assert(p.author.vars.wj_ty_memorial_cooldown);assert(!action('WJ_ty_gui_memorial_submit',d));
}
{
 const p=petitionFixture(),d={regent:p.author,scopes:p.scopes};p.run('WJ_ty_memorial_open');
 assert(action('WJ_ty_gui_memorial_confirm',d));p.author.gold=1000;p.emperor.gold=0;p.emperor.treasury=0;
 assert(!action('WJ_ty_gui_memorial_submit',d),'real award funding still matters');assert(!p.author.vars.wj_ty_memorial_cooldown);p.emperor.gold=500;
 assert(action('WJ_ty_gui_remove_target',d));assert(!p.author.vars.wj_ty_confirmed);
 assert(!action('WJ_ty_gui_memorial_confirm',d));assert(!action('WJ_ty_gui_memorial_submit',d));
 for(const id of ['WJ_ty_gui_appointment','WJ_ty_gui_office_1','WJ_ty_gui_office_2','WJ_ty_gui_dismiss_preview_1','WJ_ty_gui_dismiss_preview_2','WJ_ty_gui_dismiss_preview_3','WJ_ty_gui_topic_1','WJ_ty_gui_topic_2']){
  const before={...p.author.vars};assert(!action(id,d));
  r.execute(one(sg[id],'effect').children,p.author,p.scopes);
  assert.deepEqual(p.author.vars,before,id+' stale normal-case callbacks cannot corrupt a public draft');
 }
}
console.log('PASS: shared portfolio/overview for public petitions, actual dispatch and no reopen; two-step free review, opposition filing, changed/stale/poor cases, one public filing charge, forbidden central entries and separate inset footer/meter/actions. Native rendering still pending.');

// Real screenshots exposed font-template/auto-size assumptions not covered by outer boxes.
for(const pane of [footer,named(main,'WJ_ty_empty_footer')])for(const text of walk(pane).filter(n=>n.key==='text_single')){
 assert.equal(one(text,'autoresize').value,'no','footer text must respect its explicit width');
 assert(text.children.findIndex(n=>n.key==='using')<text.children.findIndex(n=>n.key==='size'),'declare explicit bounds after the native font template');
 assert(one(text,'align').value.includes('nobaseline'),'avoid inherited baseline spilling into ornaments');
 assert(dimensions(text)[0]>0&&dimensions(text)[1]>=18);
}
{
 const draft=named(main,'WJ_mem_draft');
 const normal=main.children.find(n=>member(n,'visible')&&walk(n).some(child=>member(child,'name')?.value==='"WJ_ty_reward_effects"'));
 const paper=named(draft,'WJ_mem_plea_paper'),effects=named(draft,'WJ_mem_reward_effects');
 for(const tier of [1,2,3]){
  const b=named(draft,'WJ_mem_tier_'+tier),reference=normal.children.find(n=>n.key==='WJ_ty_button'&&member(n,'text')?.value==='WJ_ty_tier_'+tier);
  assert.deepEqual(dimensions(b),dimensions(reference),'public two-line tier label uses the same proven button size');
  const y=+one(b,'position').children[1].key;assert(y+dimensions(b)[1]<+one(paper,'position').children[1].key);
 }
 assert(+one(paper,'position').children[1].key+dimensions(paper)[1]<+one(effects,'position').children[1].key);
 assert(+one(effects,'position').children[1].key+dimensions(effects)[1]<+one(named(draft,'WJ_mem_confirm_reward'),'position').children[1].key);
 const art=JSON.parse(one(named(surface,'WJ_ty_surface_frame'),'texture').value);
 assert.equal(JSON.parse(one(named(canvas,'WJ_mem_palace'),'texture').value),art);
 const png=fs.readFileSync(art);assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],dimensions(canvas));
}
console.log('PASS: bounded footer, matching tiers and shared live court art.');

// An NPC's pre-filing calculation cannot charge a human. Check actual settlement
// separately, including repeat protection and the direction of each favor.
for(const term of ['influence','weak']){
 const x=world();x.regent.is_ai=true;x.shizhong.is_ai=false;
 const before=x.regent.influence;
 x.regent.vars.wj_ty_ai_lobby_active=1;
 r.run('WJ_ty_reward_ai_lobby_seat',x.regent,x.scopes,{SEAT:5});
 assert.equal(x.regent.influence,before);assert(!x.shizhong.lists['WJ_ty_lobby_'+term]);
 x.regent.is_ai=false;delete x.regent.vars.wj_ty_ai_lobby_active;
 x.shizhong.is_ai=true;x.regent.vars.wj_ty_lobby=x.shizhong;
 for(let i=0;i<2;i++)r.run('WJ_ty_pay_'+term,x.regent,x.scopes);
 const list=x.shizhong.lists['WJ_ty_lobby_'+term];assert(list?.length===1&&list[0]===x.regent,term);
 assert.equal(x.shizhong.listExpiry['WJ_ty_lobby_'+term].get(x.regent),365);
 if(term==='influence')assert.equal(x.regent.influence,before-200);
 else {assert.deepEqual(x.shizhong.hookDetails,[{type:'favor_hook',target:x.regent}]);assert(!x.regent.hooks.includes(x.shizhong));}
}
assert(!sg.WJ_ty_gui_choice_strong,'retired support cannot be sold');
console.log('PASS: no automatic human payment, directed one-year benefits and repeat protection.');

// Dispatch spies alone cannot prove the engine's message text or destination.
// Check the actual message definitions + current native filter, not just the API name.

// The DLC now supplies the small shield's law/nomad decorations in one native type.
// Check source contracts only: pixel placement and native loc rendering need the game.
{
 const guiAst=text=>parse(text.replace(/\btypes\s+\w+\s*\{/g,'types = {').replace(/\btype\s+(\w+)\s*=\s*\w+\s*\{/g,'$1 = {').replace(/\b(blockoverride|block)\s+"([^"]+)"\s*\{/g,'$1_$2 = {'));
 const declaredType=(source,name)=>{const start=source.indexOf('type '+name+' =');assert(start>=0,name);const end=source.indexOf('\n\ttype ',start+5);return guiAst(source.slice(start,end<0?source.length:end));};
 const character=declaredType(read('gui/window_character.gui'),'vbox_titles_claims_box');
 const row=walk(character).find(n=>n.key==='vbox_titles_claims_box');assert(row);
 const grid=walk(row).find(n=>member(n,'datamodel')?.value==='"[CharacterWindow.GetTitles]"');
 const shield=one(one(grid,'item'),'coa_title_tiny_crown_with_status_icons');
 assert.equal(one(shield,'datacontext').value,'"[TitleItem.GetTitle]"');
 assert(!walk(shield).some(n=>n.key==='icon_title_has_laws_status'||member(n,'name')?.value==='"is_nomad"'),'do not duplicate the native decorations');
 const native=declaredType(read('E:/SteamLibrary/steamapps/common/Crusader Kings III/game/gui/shared/coat_of_arms.gui'),'coa_title_tiny_crown_with_status_icons');
 const type=walk(native).find(n=>n.key==='coa_title_tiny_crown_with_status_icons');
 for(const name of ['icon_title_has_laws_status','icon_title_is_nomad']){
  const icon=one(type,name);assert.equal(one(icon,'parentanchor').value,'bottom|right');
  assert.deepEqual(one(icon,'position').children.map(n=>+n.key),[5,0]);
 }
 const strings=Object.fromEntries([...read('localization/simp_chinese/replace/zz_uuii_oct08_repair_l_simp_chinese.yml').matchAll(/^\s*(\w+):\d*\s+(".*")/gm)].map(m=>[m[1],JSON.parse(m[2])]));
 const selector=/^\[SelectLocalization\(\s*TITLE\.IsNobleFamilyTitle,\s*'([^']+)',\s*'([^']+)'\s*\)\]$/.exec(strings.TV_PROVINCE_LABEL);assert(selector,'use the native title flag, independent of tier, government and succession law');
 const families=defs('common/landed_titles/zz_hd_184_special_titles.txt');
 for(const name of ['c_hd_nf_longxi_dong','c_hd_nf_langya_zhuge']){
  assert.equal(one(families[name],'noble_family').value,'yes');
  assert(strings[selector[1]].includes('[noble_family|E]'));assert(!strings[selector[1]].includes('[province|E]'));
 }
 assert(strings[selector[2]].includes('[province|E]'),'ordinary jurisdictions retain their original concept');
 assert(!/GetRankConcept|title_tier/.test(strings[selector[1]]),'family titles deliberately omit the redundant count rank');
 // Beta 897930aa uses the nested Title data context for the selected label.
 assert.equal(strings[selector[2]],"[Title.GetRankConcept|E][Concept('title_tier', '级')|E][province|E][title|E]");
 for(const file of ['WJ_tingyi_memorial_l_simp_chinese.yml','WJ_tingyi_l_simp_chinese.yml'])assert(!read('localization/simp_chinese/'+file).includes('[scope:wj_ty_'));
}
console.log('PASS: saved notification people, native title-row law icons, and noble-family versus province labels. Native rendering NOT RUN.');

// Match the native cell and positioning in both diplomacy displays.
{
 const source=read('gui/window_character.gui');
 const native=fs.readFileSync('E:/SteamLibrary/steamapps/common/Crusader Kings III/game/gui/window_character.gui','utf8');
 const placement=gui=>[...gui.matchAll(/texture = "gfx\/interface\/icons\/diplomatic_icons\.dds"/g)].map(({index})=>{
  const button=gui.slice(gui.lastIndexOf('button = {',index),gui.indexOf('tooltip_visible',index));
  return ['position','size','framesize','scale'].map(key=>button.match(new RegExp(`^\\s*${key} = (.+)$`,'m'))?.[1]);
 });
 assert.equal(placement(source).length,2);
 assert.deepEqual(placement(source),placement(native));
 const compact=source.slice(source.indexOf('type vbox_diplomacy_box ='));
 const shield=compact.slice(compact.indexOf('coa_realm_small ='),compact.indexOf('coa_confederation_small ='));
 for(const decoration of ['hat','crown'])assert.match(shield,new RegExp(`blockoverride "${decoration}" \\{\\s*visible = no`));
 const atlas=fs.readFileSync('E:/SteamLibrary/steamapps/common/Crusader Kings III/game/gfx/interface/icons/diplomatic_icons.dds');
 assert.equal(atlas.readUInt32LE(12),60);assert.equal(atlas.readUInt32LE(16)%120,0);
 const ast=parse(source.replace(/\btypes\s+(\w+)\s*\{/g,'types_$1 = {').replace(/\btype\s+(\w+)\s*=\s*\w+\s*\{/g,'$1 = {').replace(/\btemplate\s+(\w+)\s*\{/g,'template_$1 = {').replace(/\b(blockoverride|block)\s+"([^"]+)"\s*\{/g,'$1_$2 = {'));
 const group=ast.children.find(n=>n.key==='types_CharacterWindowCompat');assert(group&&member(group,'hbox_trade_posts'),'native trade type must be declared in a types group');
 const relation=ast.children.find(n=>n.key==='template_Character_Window_Relation_Icon');assert.equal(relation.children.filter(n=>n.key==='tooltipwidget').length,1);assert(!member(relation,'hbox_trade_posts'));
}
// Notification origin comes from this filed case, never from the player's own identity.
for(const publicCase of [false,true])for(const office of [1,2,3,4,6,7,8,9,10,13,14,15,16]){
 const x=world();Object.assign(x.regent.vars,{wj_ty_office:office,wj_ty_topic:3});if(publicCase)x.regent.vars.wj_ty_memorial=1;
 Object.assign(x.scopes,{wj_ty_proposer:x.regent,wj_ty_target:x.target,wj_ty_operator:x.regent});
 r.run('WJ_ty_reward_notice_context',x.regent,x.scopes);
 r.run('WJ_ty_reward_broadcast',x.regent,x.scopes,{RESULT:'personnel_appointed'});
 assert.equal(x.regent.messages.at(-1).form,'flag:WJ_ty_notice_'+(publicCase?'memorial':'deliberation'));
 assert.equal(x.regent.messages.at(-1).office,'flag:WJ_ty_office_'+office);
 assert(x.regent.messages.at(-1).body.includes(notificationLoc['WJ_ty_office_'+office]));
 const captured=x.regent.messages.at(-1);delete x.regent.vars.wj_ty_office;delete x.regent.vars.wj_ty_memorial;
 assert.equal(captured.office,'flag:WJ_ty_office_'+office,'the message does not read a later/cleared draft');
}
assert(notificationLoc.WJ_ty_notice_request_fill.includes("GetFlagName('wj_ty_notice_office')"));
for(const [key,text]of Object.entries(notificationLoc))if(/WJ_ty_mem_.*refused_(desc|title)$/.test(key))assert(!/final_score|final_threshold|[0-9]分|未达/.test(text),'refusal text must give the outcome without voting arithmetic');
console.log('PASS: native diplomatic sprite aspect and valid trade-type declaration; frozen origin/office notifications, simplified family label and clean refusal text. Native rendering NOT RUN.');

// Full request and outcome, not just an office label. Render the production
// source/tier/case selectors before and after real draft cleanup.
for(const memorial of [false,true])for(let tier=1;tier<=3;tier++)for(const topic of [1,2]){
 const x=world();Object.assign(x.regent.vars,{wj_ty_topic:topic,wj_ty_tier:tier});
 if(memorial)x.regent.vars.wj_ty_memorial=1;
 Object.assign(x.scopes,{wj_ty_operator:x.regent,wj_ty_proposer:x.regent,wj_ty_target:x.target,wj_ty_emperor:x.emperor});
 r.run('WJ_ty_reward_notice_context',x.regent,x.scopes);
 if(topic===1)r.run('WJ_ty_merit_deliver',x.regent,x.scopes);else r.run('WJ_ty_reward_gold_deliver',x.regent,x.scopes);
 r.run('WJ_ty_reward_broadcast',x.regent,x.scopes,{RESULT:topic===1?'merit_granted':'granted'});
 const message=x.regent.messages.at(-1),amount=topic===1?[2000,5000,10000][tier-1]:[500,1000,2000][tier-1];
 assert(message.body.includes(String(amount)));assert(message.body.includes(x.regent.name),JSON.stringify({topic,tier,body:message.body,case:message.context.wj_ty_notice_case}));assert(message.body.includes(x.target.name));
 if(topic===1){assert(message.body.includes(String([200,400,600][tier-1])));assert(message.body.includes('＋'+tier+'级'));}
 else assert(message.body.includes(String(x.scopes.wj_ty_treasury))&&message.body.includes(String(x.scopes.wj_ty_private)));
 if(tier===3)assert(message.body.includes('弱<hook>'));else assert(!message.body.includes('弱<hook>'));
 const body=message.body;r.run('WJ_ty_close',x.regent,x.scopes);
 assert.equal(noticeBody(message,message.context),body,'cleanup does not change frozen case text');
 for(const result of topic===1?['merit_manager_refused','merit_votes_refused']:['manager_refused','votes_refused','unfunded']){
  const text=notificationText(message.descriptionKeys[0],message.context)+notificationText('WJ_ty_mem_'+result+'_desc',message.context);
  assert(text.includes(String(amount))&&text.includes(x.regent.name)&&text.includes(x.target.name));
  assert(!text.includes('final_score')&&!text.includes('还差')&&!text.includes('分数'));
 }
}
for(const kind of ['fill','replace','swap','chancellor','outer','inner','local','depose']){
 const x=world(),s=x.scopes,old=x.char('原任者'),successor=x.char('接任者');
 const source={position:'councillor_chancellor',label:'司徒'},removed={position:'minister_personnel',label:'尚书令'};
 const owned={id:'d_linhua',name:'临淮',holder:x.target};
 Object.assign(s,{wj_ty_operator:x.regent,wj_ty_proposer:x.regent,wj_ty_target:x.target,wj_ty_emperor:x.emperor});
 Object.assign(x.regent.vars,{wj_ty_topic:['outer','inner','local','depose'].includes(kind)?4:3,wj_ty_office:kind==='chancellor'?1:4,wj_ty_dismiss_kind:kind==='local'?2:kind==='depose'?3:1,wj_ty_removal_mode:kind==='inner'?2:1});
 if(['replace','swap'].includes(kind))x.regent.vars.wj_ty_incumbent=old;
 if(kind==='replace'){x.regent.uiName='尚书令 '+x.regent.name;old.uiName='尚书令 '+old.name;x.target.uiName='太守 '+x.target.name;}
 if(kind==='swap'){Object.assign(x.regent.vars,{wj_ty_appointment_mode:2,wj_ty_appointment_source_task:source});x.target.council_task=source;x.target.job=source.position;}
 if(kind==='outer'){x.regent.vars.wj_ty_rm_task=removed;x.target.council_task=removed;x.target.job=removed.position;}
 if(['outer','inner'].includes(kind)){
  // More than the three council seats: the complete actual reviewed post set.
  x.regent.lists.wj_ty_selected_court_positions=['favored_minister_court_position','chief_eunuch_court_position','WJ_dasima_court_position','court_physician_court_position'].map(name=>x.regent['court_position_type:'+name]);
  assert(x.regent.lists.wj_ty_selected_court_positions.every(Boolean));
 }
 if(kind==='local')x.regent.lists.wj_ty_removal_official_titles=[owned];
 r.run('WJ_ty_reward_notice_context',x.regent,s);
 const expected={fill:3,replace:4,swap:5,chancellor:6,outer:7,inner:8,local:9,depose:10}[kind];assert.equal(s.wj_ty_notice_case,expected);
 const requestKeys=nativeNoticeDescription(one(one(effects.WJ_ty_reward_broadcast_message,'every_player'),'send_interface_message').children.find(n=>n.key==='desc'),x.regent,s,{RESULT:'personnel_refused'});
 const request=notificationText(requestKeys[0],s);assert(request.includes(x.regent.name)&&request.includes(x.target.name));
 if(kind==='swap')assert(request.includes('司徒')&&request.includes('太尉')&&request.includes(old.name));
 if(kind==='replace'){assert(request.includes(old.name)&&request.includes('太尉'));assert(request.includes('接任太尉，替下原任'+old.uiName),'proposed office stays distinct from linked current titles');}
 if(kind==='outer')assert(request.includes('尚书令'));
 if(kind==='local')owned.holder=successor;
 // Successful post removal is checked by the real type/employer predicate.
 r.run('WJ_ty_reward_broadcast',x.regent,s,{RESULT:kind==='local'?'local_retired':['outer','inner','depose'].includes(kind)?'personnel_dismissed':'personnel_appointed'});
 const message=x.regent.messages.at(-1);assert(message.body.includes(request));
 if(kind==='local')assert(message.body.includes('临淮（接任者接任）'));
 if(['outer','inner'].includes(kind))assert.equal(message.context.lists.wj_ty_notice_removed_posts.length,4,'do not limit to the three council palace posts');
 const refused=request+notificationText('WJ_ty_mem_personnel_refused_desc',message.context);assert(refused.includes(request)&&refused.includes('未作所议人事变动'));
 // The next case must not inherit an earlier incumbent/post/title list.
 Object.assign(x.regent.vars,{wj_ty_topic:2,wj_ty_tier:1});r.run('WJ_ty_reward_notice_context',x.regent,s);
 assert.equal(s.wj_ty_notice_case,2);assert(!s.wj_ty_notice_incumbent);assert(!s.wj_ty_notice_source_task);
 assert.equal(s.lists?.wj_ty_notice_posts?.length||0,0);assert.equal(s.lists?.wj_ty_notice_titles?.length||0,0);
 assert(noticeBody(message,message.context).includes(request),'a later case cannot overwrite the saved prior notice');
}
console.log('PASS: complete current result text across both sources, reward tiers, appointment/replacement/swap/chancellorship, complete inner-post sets, and actual local succession; draft cleanup and next-case isolation. Native message rendering/serialization NOT RUN.');

// Screenshot 2026-11-21: dynamically selected loc is not given arbitrary alias
// data types; GetFlagName is an untranslated key. The old text fails this contract.
{
 const x=world();Object.assign(x.scopes,{wj_ty_proposer:x.regent,wj_ty_target:x.target,wj_ty_notice_form:'flag:WJ_ty_notice_memorial'});
 notificationLoc.WJ_ty_test_untyped="[wj_ty_proposer.GetShortUIName]";
 notificationLoc.WJ_ty_test_flag="[SCOPE.GetFlagName('wj_ty_notice_form')]";
 assert.throws(()=>notificationText('WJ_ty_test_untyped',x.scopes,null,0,false),/wj_ty_proposer is not defined/);
 assert.equal(notificationText('WJ_ty_test_flag',x.scopes),'WJ_ty_notice_memorial');
 delete notificationLoc.WJ_ty_test_untyped;delete notificationLoc.WJ_ty_test_flag;
 const xloc=read('localization/simp_chinese/WJ_tingyi_memorial_l_simp_chinese.yml');
 assert(!/SelectLocalization|TopScope\.GetList|DataModelJoinList/.test(xloc),'notification text must not re-enter unbound global case/list localization');
 assert(!/wj_ty_notice_(source|removed)_task\.GetPositionName/.test(xloc),'freeze old office key before assignment instead of relying on another undeclared data type');
}
console.log('PASS: the screenshot regressions reproduce under native typed-lookup/raw-flag semantics; result headings and nested people now resolve in the same production text checks. Native rendering NOT RUN.');

// The second screenshot has no ERROR but empty typed names inside the global
// localization dispatcher. Native script descriptions must bind before parsing.
{
 const x=world();x.scopes.wj_ty_proposer=x.regent;
 notificationLoc.WJ_ty_test_nested="[SelectLocalization(true, 'WJ_ty_test_typed', '')]";
 notificationLoc.WJ_ty_test_typed="[SCOPE.sC('wj_ty_proposer').GetShortUIName]";
 assert.equal(notificationText('WJ_ty_test_nested',x.scopes),'','reproduce the new empty-name symptom rather than filling it with a fake fixture binding');
 delete notificationLoc.WJ_ty_test_nested;delete notificationLoc.WJ_ty_test_typed;
 const allowed=new Set(['WJ_ty_notice_native_details','if','limit','any_in_list','list','always','custom_tooltip','every_in_list','text','subject']);
 for(const node of walk(effects.WJ_ty_notice_native_details))assert(allowed.has(node.key),'notification metadata must never execute settlement: '+node.key);
 const scopeGetter='SCOPE.sC';
 assert(read('E:/SteamLibrary/steamapps/common/Crusader Kings III/game/events/siege_events.txt').includes('title = {'));
 const broadcast=one(one(effects.WJ_ty_reward_broadcast_message,'every_player'),'send_interface_message');
 assert(one(broadcast,'title').children&&one(broadcast,'desc').children,'select source/case in native script descriptions');
}
console.log('PASS: empty typed names reproduce in unbound nested text; native scripted descriptions restore concrete source/people/office, and EFFECT contains metadata only. Native rendering NOT RUN.');

// Latest correction: portfolio navigation preserves the case; completed cases still return to idle.
for(const seat of [1,2,3,4,5,6]){
 const d=world();Object.assign(d.regent.vars,{wj_ty_topic:3,wj_ty_target:d.target,wj_ty_confirmed:1,wj_ty_appointment_snapshot:1});const before=resources(d);
 assert(action('WJ_ty_gui_role_'+seat,d));assert.equal(d.regent.vars.wj_ty_role,seat);assert.equal(d.regent.vars.wj_ty_topic,3);assert.equal(d.regent.vars.wj_ty_target,d.target);assert(d.regent.vars.wj_ty_confirmed&&d.regent.vars.wj_ty_appointment_snapshot);assert.equal(d.regent.vars.wj_ty_open,1);
 assert.deepEqual(resources(d),before);
}
for(const id of ['WJ_ty_gui_appointment','WJ_ty_gui_office_2','WJ_ty_gui_dismiss_preview_1','WJ_ty_gui_dismiss_preview_2','WJ_ty_gui_dismiss_preview_3','WJ_ty_gui_topic_1','WJ_ty_gui_topic_2']){
 const d=world();Object.assign(d.regent.vars,{wj_ty_topic:8,wj_ty_law_kind:3,wj_ty_law_selected:'flag:grand_chancellor_law',wj_ty_target:d.emperor});
 if(id==='WJ_ty_gui_dismiss_preview_3')for(const c of d.all)c['title:e_WJ_minister_cheng_xiang']={holder:d.regent};
 assert(r.check(one(sg[id],'is_valid').children,d.regent,d.scopes),'the button must already be enabled before cleanup '+id);
 assert(action(id,d),'the law sovereign must not block ordinary entry '+id);assert(!d.regent.vars.wj_ty_law_selected);
 assert.notEqual(d.regent.vars.wj_ty_target,d.emperor,'a law-owned person must not become an ordinary candidate '+id);
}
{
 const p=petitionFixture(),d={regent:p.author,scopes:p.scopes};p.run('WJ_ty_memorial_open');Object.assign(p.author.vars,{wj_ty_confirmed:1,wj_ty_memorial_cooldown:1});
 p.run('WJ_ty_finish_case');assert.equal(p.author.vars.wj_ty_topic,0);assert(p.author.vars.wj_ty_open&&p.author.vars.wj_ty_memorial);assert(!p.author.vars.wj_ty_target);assert(p.author.vars.wj_ty_memorial_cooldown);
 assert(p.valid('WJ_ty_memorial_session'),'a human idle memorial can navigate');assert(!p.valid('WJ_ty_memorial_can_submit'),'an idle memorial cannot be filed');
 p.author.vars.wj_ty_target=p.author;assert(!p.valid('WJ_ty_memorial_can_submit'),'a forged target cannot turn idle into a cheap request');
}
console.log('PASS: preserved portfolio browsing, enabled law-to-ordinary entry before cleanup, persistent completed-case idle and closed AI lifecycle; no extra fees or idle submission.');

// A selected law can secure a real hook-based support floor without an ordinary person target.
{
 const d=world();Object.assign(d.regent.vars,{wj_ty_topic:8,wj_ty_law_kind:1,wj_ty_law_selected:'flag:celestial_bureaucracy_1'});delete d.regent.vars.wj_ty_target;
 d.shangshu.disciple=[];d.shangshu.opinions.set(d.regent,-1000);d.regent.hooks=[d.shangshu];assert(action('WJ_ty_gui_lobby_2',d));
 assert(value('WJ_ty_agreement_2',d)<25);assert(check('WJ_ty_lobby_hook_valid',d),'legal-owner identity allows requesting support without selecting a person');
 r.run('WJ_ty_pay_hook',d.regent,d.scopes);assert(!d.regent.hooks.includes(d.shangshu));
 assert.equal(d.regent.vars.wj_ty_target,undefined);assert.equal(value('WJ_ty_lobby_score_2',d),100);
 r.run('WJ_ty_invalidate',d.regent,d.scopes);assert.equal(value('WJ_ty_lobby_score_2',d),100,'refresh retains directed support');
 assert(action('WJ_ty_gui_appointment',d));assert.equal(d.regent.vars.wj_ty_target,undefined);assert(!d.regent.vars.wj_ty_hook_target,'leaving the law does not turn the sovereign into an appointment candidate');
}
console.log('PASS: law support uses the sovereign without an ordinary selected person, and ordinary-entry eligibility works before click.');

{
 const d=world();Object.assign(d.regent.vars,{wj_ty_topic:8,wj_ty_law_kind:1});delete d.regent.vars.wj_ty_target;d.scopes.candidate=d.target;
 assert(!r.check(one(sg.WJ_ty_gui_target,'is_valid').children,d.regent,d.scopes),'stale ordinary picker cannot select a law subject');
 r.execute(one(sg.WJ_ty_gui_target,'effect').children,d.regent,d.scopes);assert.equal(d.regent.vars.wj_ty_target,undefined,'forced stale selection does not populate the law person slot');
}
console.log('PASS: neither a fresh law nor an old person-picker callback fills the ordinary candidate slot.');

// The native crown-circle callback prepares the exact law without changing the realm or charging.
for(let level=0;level<4;level++){
 const t=world(),key='celestial_bureaucracy_'+level,legal='WJ_ty_law_legal_'+key,old=triggers[legal];
 // Native legality is an engine boundary here; actual one-step native conditions remain separately checked.
 delete triggers[legal];primitive[legal]=c=>c.nativeLawAllowed!==false;
 delete t.emperor.puppeteer;t.emperor.is_ai=false;t.emperor.laws=['celestial_bureaucracy_'+(level===0?3:level-1)];
 t.emperor.vars.wj_ty_target=t.target;t.emperor.vars.wj_ty_confirmed=1;
 const d={regent:t.emperor,scopes:{...t.scopes,root:t.emperor}},funds=[t.emperor.gold,t.emperor.prestige,t.emperor.influence,t.emperor.treasury],before=[...t.emperor.laws];
 assert(action('WJ_ty_gui_route_law_'+key,d));
 assert.equal(t.emperor.vars.wj_ty_topic,8);assert.equal(t.emperor.vars.wj_ty_law_kind,1);assert.equal(t.emperor.vars.wj_ty_role,0);assert.equal(t.emperor.vars.wj_ty_law_selected,'flag:'+key);assert.equal(t.emperor.vars.wj_ty_law_before,'flag:'+before[0]);
 assert.equal(t.emperor.vars.wj_ty_target,undefined);assert.equal(t.emperor.vars.wj_ty_confirmed,undefined);assert.equal(t.emperor.vars.wj_ty_open,1);
 assert.deepEqual(t.emperor.laws,before);assert.deepEqual([t.emperor.gold,t.emperor.prestige,t.emperor.influence,t.emperor.treasury],funds);
 t.emperor.nativeLawAllowed=false;assert(!action('WJ_ty_gui_route_law_'+key,d));
 const draft={...t.emperor.vars};r.execute(one(sg['WJ_ty_gui_route_law_'+key],'effect').children,t.emperor,d.scopes);assert.deepEqual(t.emperor.vars,draft,'invalid stale callback cannot alter the prepared draft');
 triggers[legal]=old;delete primitive[legal];
}
console.log('PASS: production authority routing prefills the exact one of four laws, fixed sovereign and emperor portfolio; navigation neither changes the law nor pays, and invalid callbacks are inert.');

// All macro-expanded supervisor labels must be localized, not only literal references.
for(let seat=0;seat<7;seat++)for(const kind of ['present','neutral','support'])assert(loc.includes(' WJ_ty_manager_'+kind+'_'+seat+':0'),kind+' supervisor label '+seat);
{
 const t=world();delete t.emperor.puppeteer;t.emperor.is_ai=false;t.emperor.laws=['budget_allocation_salary_30','budget_allocation_ministry_30','budget_allocation_military_20'];t.emperor.has_treasury=true;
 const d={regent:t.emperor,scopes:{...t.scopes,root:t.emperor,budget_owner:t.emperor}},before=[...t.emperor.laws],funds=[t.emperor.gold,t.emperor.prestige,t.emperor.treasury];
 assert(action('WJ_ty_gui_budget_page_open',d));assert(t.emperor.vars.wj_ty_budget_editing);assert.equal(t.emperor.vars.wj_ty_law_kind,10);
 assert(action('WJ_ty_gui_budget_budget_allocation_salary_40',d));assert(action('WJ_ty_gui_budget_store',d));
 assert.equal(t.emperor.vars.wj_ty_budget_salary,'flag:budget_allocation_salary_40');assert.equal(t.emperor.vars.wj_ty_budget_ministry,'flag:budget_allocation_ministry_30');assert.equal(t.emperor.vars.wj_ty_budget_military,'flag:budget_allocation_military_20');
 assert.equal(t.emperor.vars.wj_ty_budget_before_salary,'flag:budget_allocation_salary_30');assert.equal(t.emperor.vars.wj_ty_role,5);assert.equal(t.emperor.vars.wj_ty_open,1);assert(!t.emperor.vars.wj_ty_confirmed,'filing prepares the ready-to-review proposal, never auto-confirms');
 assert.deepEqual(t.emperor.laws,before);assert.deepEqual([t.emperor.gold,t.emperor.prestige,t.emperor.treasury],funds);
 d.scopes.budget_owner=t.target;const draft={...t.emperor.vars};assert(!action('WJ_ty_gui_budget_page_open',d));assert.deepEqual(t.emperor.vars,draft,'foreign budget owner cannot replace the Han proposal');
}
console.log('PASS: all21 expanded supervisor labels and native-budget open / adjust / file preserve the exact three-law draft, with no early enactment or payment.');
