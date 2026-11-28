'use strict';
// Uses production definitions; CK3 matching, native naming tokens and message
// expression rendering are not simulated by these source/branch checks.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {read,parse,one,runner}=require('./helpers/ck3_effect_harness');
const defs=p=>parse(read(p)).children.filter(n=>n.children);
const native=defs('common/customizable_localization/WJ_native_names.txt');
const ministerRanks=[
 ['e_minister_of_personnel','WJ_baiguan_label_shangshuling','尚书令'],
 ['e_minister_of_revenue','WJ_baiguan_label_dasinong','大司农'],
 ['e_minister_of_rites','WJ_baiguan_label_taichang','太常'],
 ['e_minister_of_war','WJ_baiguan_label_taiwei','太尉'],
 ['e_minister_of_justice','WJ_baiguan_label_tingwei','廷尉'],
 ['e_minister_of_works','WJ_baiguan_label_taipu','太仆'],
];
for(const f of ['common/customizable_localization/WJ_imperial_title_loc.txt','common/customizable_localization/WJ_native_province_pilot.txt','common/flavorization/WJ_celestial_governors.txt','common/flavorization/WJ_native_province_pilot.txt','common/flavorization/WJ_additional_minister_titles.txt'])assert.equal(defs(f).length,0,f+' still active');
const landRules=defs('common/flavorization/WJ_hanjin_land_titles.txt');
assert.equal(landRules.length,40);
const hanEmperor=landRules.find(n=>n.key==='WJ_native_emperor_rank');
assert.equal(one(hanEmperor,'type').value,'character');
assert.equal(one(hanEmperor,'special').value,'holder');
assert.equal(one(hanEmperor,'tier').value,'hegemony');
assert.deepEqual(one(hanEmperor,'governments').children.map(n=>n.key),['celestial_government']);
assert.deepEqual(one(hanEmperor,'titles').children.map(n=>n.key),['h_china']);
const hanRules=one(hanEmperor,'flavourization_rules');
assert.equal(one(hanRules,'only_holder').value,'yes');
assert.equal(one(hanRules,'spouse_takes_title').value,'no');
// This is a source contract for the native .info fields, NOT a simulation of
// engine precedence. The screenshot proved dynamic Character expressions in
// minister_any were not safe; the rank's effective text must be plain.
for(const [title,key]of ministerRanks){
 const rules=landRules.filter(n=>n.key===key);assert.equal(rules.length,1,key);
 const rule=rules[0];
 assert.equal(one(rule,'type').value,'character');
 assert.equal(one(rule,'special').value,'holder');
 assert(!rule.children.some(n=>['tier','gender','council_position','flag','trigger'].includes(n.key)),'use native minister group without synced seat, gender or display flags');
 assert.deepEqual(one(rule,'governments').children.map(n=>n.key),['celestial_government']);
 assert.deepEqual(one(rule,'titles').children.map(n=>n.key),[title],'one actual office, never all six');
 const ruleset=one(rule,'flavourization_rules');
 for(const [field,value]of [['top_liege','no'],['only_holder','yes'],['spouse_takes_title','no']])assert.equal(one(ruleset,field).value,value);
 const priority=Number(one(rule,'priority').value);assert(priority>500&&priority<1200,'beat native minister fallback; preserve higher-priority territorial/royal rules');
}
for(const k of ['WJ_NativeDesignation','WJ_NativeOfficeRank','WJ_NativeConsortRank','WJ_NativeCountyRank','WJ_NativeChildRank'])assert.equal(native.filter(n=>n.key===k).length,1);
const locales=['simp_chinese','english','japanese','korean'];
const keys=s=>[...s.matchAll(/^\s*([^#\s:]+):\d*\s*"(.*)"/gm)].map(m=>[m[1],m[2]]);
const betaRoot=path.join(__dirname,'..');
const gameRoot=process.env.CK3_GAME_PATH||'E:/SteamLibrary/steamapps/common/Crusader Kings III/game';
const files=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(path.join(d,e.name)):[path.join(d,e.name)]);
const chinaFile=path.join(gameRoot,'common/flavorization/11_tgp_china_flavorization.txt');
const chinaKeys=fs.existsSync(chinaFile)?parse(fs.readFileSync(chinaFile,'utf8')).children.filter(n=>n.children).map(n=>n.key):null;
for(const lang of locales){
 const dir=path.join(__dirname,'..','localization',lang,'replace'),name=fs.readdirSync(dir).find(n=>n.endsWith('WJ_native_overrides_l_'+lang+'.yml'));
 const text=read('localization/'+lang+'/replace/'+name),rows=keys(text),loc=Object.fromEntries(rows);
 assert(loc.WJ_native_emperor_rank && !loc.WJ_native_emperor_rank.includes('['));
 for(const rank of ['xiang_rank','commandery_rank','county_magistrate','county_chief']){
  assert(loc['WJ_native_'+rank] && !loc['WJ_native_'+rank].includes('['));
  assert(loc['WJ_native_full_'+rank] && !loc['WJ_native_full_'+rank].includes('['));
 }
 assert.equal(rows.length,Object.keys(loc).length,'duplicate shared foundation keys');
 assert.equal(keys(read('localization/'+lang+'/replace/zz_uuii_title_tiers_l_'+lang+'.yml')).length,0);
 const names=rows.filter(([k])=>/^WJ_native_vanilla_.*chinese.*govern/.test(k));assert.equal(names.length,32);
 for(const [fallback]of names){const publicKey=fallback.replace('WJ_native_vanilla_','');assert(loc[publicKey].includes("HasGovernmentFlag('government_is_celestial')"));assert(loc[publicKey].includes(fallback));assert(!loc[publicKey].includes('WJ_minzhou'));}
 assert(loc.count_celestial_female_chinese_governor.includes('WJ_native_current_consort'));
 assert(loc.baron_celestial_male_chinese_governor.includes('WJ_native_current_governor'));
 if(lang==='simp_chinese')for(const k of ['msg_court_position_gained','msg_court_position_gained_desc','msg_court_position_removed','msg_court_position_removed_desc','msg_court_position_invalidated_employee','msg_court_position_invalidated_employee_desc']){assert(loc[k].includes('CalcTriggeredNameNoTooltip(LEFT_CHARACTER.Self)'));assert(!loc[k].includes('[COURT_POSITION_TYPE.GetNameNoTooltip]'));}
 // A Beta file hides the whole same-path native file, including keys omitted by
 // Beta. A union of native + mod keys falsely passed the raw hegemony-key bug.
 if(chinaKeys){
  const effective=new Map();
  for(const f of files(path.join(gameRoot,'localization',lang)).filter(f=>f.endsWith('.yml'))){
   if(fs.existsSync(path.join(betaRoot,path.relative(gameRoot,f))))continue;
   for(const row of keys(fs.readFileSync(f,'utf8')))effective.set(...row);
  }
  for(const f of files(path.join(betaRoot,'localization',lang)).filter(f=>f.endsWith('.yml')))for(const row of keys(fs.readFileSync(f,'utf8')))effective.set(...row);
  const vanilla=Object.fromEntries(keys(fs.readFileSync(path.join(gameRoot,'localization',lang,'culture','culture_titles_l_'+lang+'.yml'),'utf8')));
  for(const sex of ['male','female'])assert.equal(effective.get('minister_any_'+sex),vanilla['minister_any_'+sex],'plain native fallback; no Character expression');
  for(const [,key,label]of ministerRanks){
   assert(effective.has(key),lang+' '+key);
   assert(!/[\[\]$]/.test(effective.get(key)),lang+' rank must not need dynamic evaluation: '+key);
   if(lang==='simp_chinese')assert.equal(effective.get(key),label);
  }
  const visited=new Set();
  function checkKey(k,chain=[]){
   assert(effective.has(k),lang+' missing loaded flavour key: '+[...chain,k].join(' -> '));
   assert(!chain.includes(k),lang+' cyclic flavour alias: '+[...chain,k].join(' -> '));
   if(visited.has(k))return;visited.add(k);
   for(const m of effective.get(k).matchAll(/\$([A-Za-z0-9_]+)\$/g))checkKey(m[1],[...chain,k]);
  }
  for(const k of chinaKeys)checkKey(k);
  if(lang==='simp_chinese')assert.equal(effective.get('hegemony_celestial_chinese'),'皇朝');
 }
}
if(chinaKeys)console.log('PASS: '+chinaKeys.length+' inherited China flavour keys and their aliases resolve after native/Beta file shadowing, in four languages.');
else console.log('NOT RUN: loaded native/Beta flavour overlay (set CK3_GAME_PATH).');
// Native own-office / consort selectors share the existing true military-county
// rank. External identity predicates are explicitly supplied as fixture facts.
const facts=['WJ_name_actual_emperor_trigger','WJ_cr_crowned_king','WJ_name_office_councillor','WJ_name_local_official_display_trigger','WJ_name_baron_trigger','WJ_name_family_head_trigger','WJ_name_ordinary_relative_source_trigger','WJ_name_dead_child_plain','WJ_inner_emperor_trigger','WJ_zhoumu_active','WJ_name_pass_county_trigger','WJ_name_xiang_trigger','WJ_name_peer_is_primary'];
const primitives=Object.fromEntries(facts.map(k=>[k,(c,s,n)=>!!c.facts?.[k]===(n.value==='yes')]));
primitives.has_dead_character_variable=(c,_,n)=>Object.hasOwn(c,'dead_var:'+n.value);
primitives.WJ_contract_local_official_trigger=()=>false;
primitives.WJ_name_capital_prefect=()=>false;
primitives.vassal_contract_has_flag=()=>false;
const titleNames=Object.fromEntries(defs('common/scripted_triggers/WJ_name_triggers.txt').filter(n=>n.key.startsWith('WJ_name_title_office_')).map(n=>[n.key,n]));
const engine=runner({effects:{},triggers:titleNames,values:{},primitives});
function choose(id,c){const n=native.find(n=>n.key===id);const row=n.children.find(n=>n.key==='text'&&(!n.children.some(x=>x.key==='trigger')||engine.check(one(n,'trigger').children,c,{root:c})));return one(row,'localization_key').value;}
const officer={is_alive:true,is_female:false,governmentFlags:['government_is_celestial'],vars:{},primary_title:{tier:2},facts:{WJ_name_ordinary_relative_source_trigger:true,WJ_name_local_official_display_trigger:true,WJ_name_pass_county_trigger:true}};
assert.equal(choose('WJ_NativeOfficeRank',officer),'WJ_native_own_county_rank');
assert.equal(choose('WJ_NativeCountyRank',officer),'WJ_name_pass_office');
const local={...officer,is_alive:true,vars:{},titles:[],facts:{},primary_title:{tier:2,prosperity_level:10,is_noble_family_title:false,is_landless_type_title:false,vars:{wj_office_full_choice:1}}};
assert.equal(choose('WJ_NativeCountyRank',local),'WJ_native_full_county_magistrate');
local.primary_title.prosperity_level=9;
assert.equal(choose('WJ_NativeCountyRank',local),'WJ_native_full_county_chief');
local.primary_title.vars.wj_office_full_choice=0;
assert.equal(choose('WJ_NativeCountyRank',local),'WJ_native_county_chief');
local.primary_title.prosperity_level=10;
assert.equal(choose('WJ_NativeCountyRank',local),'WJ_native_county_magistrate');
local.primary_title.tier=3;
local.primary_title.vars.wj_office_full_choice=1;
assert.equal(choose('WJ_NativeCommanderyRank',local),'WJ_native_full_commandery_rank');
local.facts.WJ_name_xiang_trigger=true;
assert.equal(choose('WJ_NativeCommanderyRank',local),'WJ_native_full_xiang_rank');
assert.equal(choose('WJ_NativeCountyRank',local),'WJ_native_full_xiang_rank');
local.primary_title.vars.wj_office_full_choice=0;
assert.equal(choose('WJ_NativeCommanderyRank',local),'WJ_native_xiang_rank');
const dead={...local,is_alive:false,primary_title:undefined,facts:{}};
assert.equal(choose('WJ_NativeCommanderyRank',dead),'WJ_native_commandery_rank');
assert.equal(choose('WJ_NativeCountyRank',dead),'WJ_native_county_chief');
assert.equal(choose('WJ_NativeProvinceRank',dead),'WJ_native_province_inspector');
dead['dead_var:wj_last_office']='flag:WJ_dead_WJ_peer_xiang_office';
assert.equal(choose('WJ_NativeCountyRank',dead),'WJ_native_xiang_rank');
dead['dead_var:wj_last_office']='flag:WJ_dead_WJ_name_duhu_office';
assert.equal(choose('WJ_NativeProvinceRank',dead),'WJ_native_duhu_rank');
const unlanded={...officer,primary_title:undefined,facts:{},titles:[]};
assert.equal(choose('WJ_NativeOfficeRank',unlanded),'WJ_name_empty');
const crowned=defs('common/scripted_triggers/zz_WJ_chinese_coronation_triggers.txt').find(n=>n.key==='WJ_cr_crowned_king');
const safeKing=runner({effects:{},triggers:{},values:{},primitives:{
 always:(_,__,node)=>node.value==='yes',
 has_variable:c=>{assert(c.is_alive,'a deceased parent must never read a live variable');return false;}
}});
assert.equal(safeKing.check(crowned.children,dead),false);
console.log('PASS: scoped native Han rank, live office suffix toggle, unrecorded/recorded dead ranks and dead-parent guards.');
const wife={is_alive:true,is_female:true,governmentFlags:['government_is_celestial'],vars:{},primary_spouse:officer,facts:{}};
assert.equal(choose('WJ_NativeConsortRank',wife),'WJ_native_official_wife_rank');
wife.facts.WJ_name_ordinary_relative_source_trigger=true;assert.equal(choose('WJ_NativeConsortRank',wife),'WJ_native_own_office_rank');
const foreign={...wife,governmentFlags:[],facts:{}};assert.equal(choose('WJ_NativeConsortRank',foreign),'WJ_native_wife_rank');
console.log('PASS: six actual-office native rules with plain rank text, no seat/gender gate or liege/spouse borrowing; four-language native fallbacks. Native matching/rendering: NOT RUN.');
// Look through active source, including all languages, for retired Custom calls.
const retired=['WJ_minzhou_','WJ_furen_','WJ_houzhui_','WJ_dasima_e','WJ_dachengxiang_e','WJ_dasikong_e','WJ_hougonghuanghou_e','WJ_quanchen_','WJ_yuzuo_','WJ_dasimafuren_e'];
function scan(d){for(const p of fs.readdirSync(d,{withFileTypes:true})){const f=path.join(d,p.name);if(p.isDirectory())scan(f);else if(/\.(txt|yml|gui)$/.test(f)){const active=fs.readFileSync(f,'utf8').split(/\r?\n/).filter(l=>!/^\s*#/.test(l)).join('\n');for(const m of active.matchAll(/Custom\(['"]([^'"]+)['"]\)/g))assert(!retired.some(k=>m[1].startsWith(k)),f+' dangling '+m[1]);}}}
for(const d of ['common','localization','gui','events'])scan(path.join(__dirname,'..',d));
console.log('PASS: retired import chain inactive; 40 consolidated rules; four-language native/foreign defaults; actual military-county and own-office-first consort selectors; six employer-based notifications. Native matching/rendering: NOT RUN.');

// Native unlanded estate holders are separate from noble-family title ownership.
{
 const text=read('localization/simp_chinese/replace/WJ_native_overrides_l_simp_chinese.yml');
 const china=Object.fromEntries(defs('E:/SteamLibrary/steamapps/common/Crusader Kings III/game/common/flavorization/11_tgp_china_flavorization.txt').map(n=>[n.key,n]));
 for(const sex of ['male','female']){
  const key='celestial_estate_holder_'+sex;
  assert.equal(one(china[key],'special').value,'domicile');assert.equal(one(china[key],'domicile_type').value,'east_asian_estate');
  const rows=text.split(/\r?\n/).filter(line=>line.trim().startsWith(key+':'));assert.equal(rows.length,1);assert(rows[0].endsWith(':0 "家主"'));
 }
 for(const sex of ['male','female'])assert(text.split(/\r?\n/).find(line=>line.trim().startsWith('spouse_celestial_governor_'+sex+':')).includes('WJ_NativeConsortRank'),'keep the independent spouse route');
}
console.log('PASS: native east-Asian estate holders use 家主 for both genders; independent spouse rank routes remain. Native matching/rendering NOT RUN.');
