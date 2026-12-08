'use strict';
// Production definitions; native menu ordering/rendering still needs CK3.
const assert=require('node:assert/strict');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=f=>byName(parse(read(f)));
const engine=runner({effects:{},triggers:{},values:{}});
for(const f of ['10_tgp_interactions.txt','zzzz_WJ_district_acceptance_10_tgp_interactions.txt']){
 const n=defs('common/character_interactions/'+f).celestial_request_examination_support_interaction;
 const actor={governmentFlags:['government_is_celestial']};
 for(const key of ['is_shown','is_valid_showing_failures_only','can_send'])assert(!engine.check(one(n,key).children,{}, {actor}),f+' '+key);
 assert(!engine.check(one(n,'ai_potential').children,actor),f+' AI must not queue examinations');
 for(const key of ['on_accept','on_decline']){
  const branch=one(one(n,key),'if'),guard=one(branch,'limit');
  assert(!engine.check(guard.children,{}, {actor}),f+' old queued replies must not apply results');
  actor.governmentFlags=[];assert(engine.check(guard.children,{}, {actor}),'other governments retain the native result body');
  actor.governmentFlags=['government_is_celestial'];
 }
}
for(const file of ['WJ_celestial_governors.txt','WJ_additional_minister_titles.txt','WJ_native_province_pilot.txt','WJ_hanjin_land_titles.txt','WJ_peerage_title_suffixes.txt']){
 for(const n of Object.values(defs('common/flavorization/'+file))){
  const get=k=>n.children?.find(n=>n.key===k);
  const oldOffice=['WJ_celestial_governors.txt','WJ_additional_minister_titles.txt'].includes(file);
  const marker=get('flag')?.value?.startsWith('WJ_title_');
  const geographic=file==='WJ_peerage_title_suffixes.txt'||['WJ_title_county','WJ_title_commandery','WJ_title_province'].includes(n.key);
  if(!oldOffice&&!marker&&!geographic)continue;
  if(geographic)assert(!get('flag'),'real title suffix must not wait for a holder display flag');
  const governments=file==='WJ_peerage_title_suffixes.txt'&&get('tier')?.value==='county'?['celestial_government','republic_government']:['celestial_government'];
  assert.deepEqual(one(n,'governments').children.map(n=>n.key),governments,n.key+' must check actual government');
  assert.equal(one(one(n,'flavourization_rules'),'top_liege').value,'no',n.key+' must not borrow the top liege government');
 }
}
const base=read('localization/simp_chinese/culture/culture_titles_l_simp_chinese.yml');
for(const key of ['count','duke','count_plural','duke_plural','count_feudal_male','duke_feudal_male','duke_feudal_independent','count_republic_male','duke_republic_male','duke_theocracy_male','count_clan_male','duke_clan_male','count_feudal_male_qi','duke_feudal_male_qi','duke_feudal_male_iranian_group']){
 const line=base.split('\n').find(l=>l.startsWith(' '+key+':'));
 assert(line&&!/"(大夫|卿|太守)"/.test(line),'unqualified shared label: '+key);
}
// Use production child routing; fixtures supply native family data.
const childDefs=defs('common/customizable_localization/WJ_native_names.txt');
const child=defs('common/customizable_localization/WJ_name_offices.txt').WJ_NameChildPrefix;
const nameTriggers=defs('common/scripted_triggers/WJ_name_triggers.txt');
const fiefTriggers=defs('common/scripted_triggers/WJ_real_fief_triggers.txt');
nameTriggers.WJ_fief_first_heir_of_rank=fiefTriggers.WJ_fief_first_heir_of_rank;
nameTriggers.WJ_fief_qin_is_main=fiefTriggers.WJ_fief_qin_is_main;
nameTriggers.WJ_has_crown_heir_trait=defs('common/scripted_triggers/WJ_tianjia_royal_triggers.txt').WJ_has_crown_heir_trait;
const all=n=>[n,...(n.children||[]).flatMap(all)];
let childEngine;
delete nameTriggers.WJ_name_actual_emperor_trigger;
delete nameTriggers.WJ_name_basic_office_trigger;
delete nameTriggers.WJ_name_ordinary_relative_source_trigger;
delete nameTriggers.WJ_name_local_king_trigger;
childEngine=runner({effects:{},triggers:nameTriggers,values:{},primitives:{
 ...Object.fromEntries([
  'WJ_royal_crown_prince','WJ_inner_emperor_trigger','WJ_name_actual_emperor_trigger',
  'WJ_name_local_king_trigger','WJ_name_ordinary_relative_source_trigger','WJ_name_basic_office_trigger',
  'WJ_mufu_member_valid','WJ_name_court_honor_trigger','WJ_name_court_service_held_trigger',
  'WJ_rf_has_fief','WJ_peer_valid','WJ_harem_has_role'
 ].map(key => [key, (person, _scopes, node) => Boolean(person[key]) === (node.value === 'yes')])),
 has_trait:(c,s,n)=>(c.traits||[]).includes(n.value),
 has_dead_character_variable:(c,s,n)=>Object.hasOwn(c,'dead_var:'+n.value),
 WJ_qin_adopted_by:(c,s,n)=>c.adoptionMemory===s.wj_name_adoption_parent,
 any_heir_title:(c,s,n,p)=>(c.heirTitles||[]).some(title=>childEngine.check(n.children,title,{...s,prev:c},p)),
 any_parent:(c,s,n,p)=>[c.father,c.mother].filter(Boolean).some(parent=>
  childEngine.check(n.children.filter(field=>field.key!=='even_if_dead'),parent,s,p))
}});
const nameKey = (definition, person) => one(definition.children.find(node => {
 if(node.key!=='text')return false;
 const trigger=node.children.find(part=>part.key==='trigger');
 return !trigger || childEngine.check(trigger.children,person);
}), 'localization_key').value;
const childName = person => nameKey(child,person);
const governor = {governmentFlags:['government_is_celestial'], WJ_name_ordinary_relative_source_trigger:true};
const emperor = {governmentFlags:['government_is_celestial'], WJ_inner_emperor_trigger:true,WJ_name_actual_emperor_trigger:true};
const zhuFu = {is_alive:true,is_female:false,governmentFlags:[],father:governor};
assert.equal(childName(zhuFu),'WJ_name_fathers_son');
for(const identity of ['WJ_name_basic_office_trigger','WJ_mufu_member_valid','WJ_name_court_honor_trigger','WJ_name_court_service_held_trigger','WJ_rf_has_fief','WJ_peer_valid']){
 assert.equal(childName({...zhuFu,[identity]:true}),'WJ_name_empty',identity);
}
assert.equal(childName({...zhuFu,is_female:true,father:undefined,mother:governor}),'WJ_name_mothers_daughter');
const childLoc = read('localization/simp_chinese/custom_localization/WJ_names_l_simp_chinese.yml');
for (const [parent,getter] of [['father','Father'],['mother','Mother']]) {
 for (const [female,rank] of [[false,'皇子'],[true,'皇女']]) {
  const person = {...zhuFu,father:undefined,[parent]:emperor,is_female:female,WJ_name_basic_office_trigger:true};
  const label = key => childLoc.split('\n').find(line=>line.startsWith(' '+key+':0 "')).split('"')[1];
  const actual = label(childName(person)).replace('[ROOT.Char.Get'+getter+'.GetPrimaryTitle.GetBaseNameNoTierNoTooltip]', '汉')
    .replace(/\$(\w+)\$/g, (_,key)=>label(key)).trim();
  assert.equal(actual,'汉'+rank);
 }
}
assert.equal(childName({...zhuFu,father:{...governor,WJ_inner_emperor_trigger:true}}),'WJ_name_fathers_son');
const luBu = {...zhuFu,vars:{wj_name_adoptive_father:governor}};
assert.equal(childName(luBu),'WJ_name_fathers_adopted_son');
assert.equal(childName({...luBu,WJ_name_basic_office_trigger:true}),'WJ_name_empty');
assert.equal(childName({...zhuFu,is_female:true,father:undefined,mother:governor,
 vars:{wj_name_adoptive_mother:governor},WJ_peer_valid:true}),'WJ_name_empty');
assert.equal(childName({...luBu,father:{...governor},adoptionMemory:governor}),'WJ_name_fathers_son');
assert.equal(childName({...zhuFu,is_female:true,father:emperor,adoptionMemory:emperor}),'WJ_name_fathers_adopted_daughter');
assert.equal(childName({...zhuFu,is_female:true,father:emperor,adoptionMemory:emperor,WJ_name_basic_office_trigger:true}),'WJ_name_empty');
for(const key of ['WJ_NativeImperialChild','WJ_NativeLocalChild']){
 const branch=childDefs[key];
 assert.equal(nameKey(branch,luBu),'WJ_native_current_child');
 assert.equal(nameKey(branch,{...luBu,is_alive:false,is_female:true}),'WJ_name_empty');
 assert.equal(nameKey(branch,{...luBu,is_alive:false,is_female:true,'dead_var:wj_last_hanjin':1,'dead_var:wj_last_relation':'flag:daughter'}),'WJ_name_empty');
 assert.equal(nameKey(branch,{...luBu,is_alive:false,is_female:true,father:emperor,'dead_var:wj_last_hanjin':1,'dead_var:wj_last_office':'flag:WJ_dead_emperor_daughter'}),'WJ_native_recorded_child');
 assert.match(nameKey(branch,{...luBu,is_female:true,father:undefined,vars:{}}),/^WJ_native_original_/);
}
assert.match(read('common/scripted_effects/zz_hd_190_startup_effects.txt'),/WJ_name_adopt_effect = \{ CHILD = character:lv_bu \}/);
assert.match(read('common/scripted_effects/zz_hd_dong_aftermath_effects.txt'),/WJ_name_adopt_effect = \{ CHILD = character:diao_chan \}/);
const names=read('localization/simp_chinese/custom_localization/WJ_names_l_simp_chinese.yml');
for(const key of ['WJ_name_fathers_son','WJ_name_fathers_daughter','WJ_name_mothers_son','WJ_name_mothers_daughter']){
 const line=names.split('\n').find(l=>l.startsWith(' '+key+':'));
 assert(line.includes('WJ_NameParentIdentity'));assert(!line.includes('GetFirstName'),'parent identity, not parent personal name');
}
assert(!names.split('\n').find(l=>l.startsWith(' WJ_name_parent_family:')).includes('家主'));
const loc=read('localization/simp_chinese/replace/WJ_native_overrides_l_simp_chinese.yml');
const game=process.env.CK3_GAME_PATH||'E:/SteamLibrary/steamapps/common/Crusader Kings III/game';
const memberRow=read(game+'/gui/window_confederation.gui').split('type widget_confederation_member_list_item = widget {')[1];
assert.match(memberRow,/text\s*=\s*"CHARACTER_UI_NAME_NOT_ME"/,'the original confederation member row must reach the shared override');
for(const lang of ['simp_chinese','english','japanese','korean']){
 const lines=read('localization/'+lang+'/replace/zzzzzzzz_WJ_name_validity_l_'+lang+'.yml').split(/\r?\n/);
 assert.match(lines.find(line=>line.startsWith(' CHARACTER_UI_NAME_NOT_ME:'))||'',
  /SelectLocalization\( Character\.IsValid, 'WJ_UI_FULL_NAME_VALID', '' \)/,lang+' shared original roster name');
 assert.match(lines.find(line=>line.startsWith(' WJ_UI_FULL_NAME_VALID:')),/Custom\('WJ_GetUIName'\)/);
}
assert.match(loc.split('\n').find(line=>line.startsWith(' CHARACTER_TT_NAME:')),/Custom\('WJ_GetUIName'\)/);
assert.match(names.split('\n').find(line=>line.startsWith(' WJ_name_native_full:')),/ROOT\.Char\.GetUINameNotMeNoTooltip/,'native getter fallback uses engine formats, not the UI key');
for(const [key,label] of [['county_celestial_chinese_vassal','县'],['duchy_celestial_chinese_vassal','郡'],['kingdom_celestial_chinese_vassal','刺史部'],['empire_celestial_chinese_vassal','']])assert(loc.split('\n').find(l=>l.startsWith(' '+key+':')).includes('"'+label+'"'));
assert(names.split('\n').find(l=>l.startsWith(' WJ_title_local_king:')).includes('""'));
const fiefs=defs('common/scripted_effects/WJ_real_fief_effects.txt');
for(const key of ['WJ_rf_commit','WJ_rf_promote'])assert(all(fiefs[key]).some(n=>n.key==='set_definitive_form'&&n.value==='yes'),'fief keeps its complete 国 name');
for(const n of Object.values(defs('common/flavorization/WJ_chinese_coronation_titles.txt')))assert.equal(one(n,'flag').value,'WJ_cr_crowned_king','use the documented native flag gate');
console.log('PASS: exam display/send/AI/queued replies; actual-government office and title guards; foreign rank fallback; real and adoptive parents, dead child fallback and own-office priority and compact family relation labels. Native UI/rendering pending.');
