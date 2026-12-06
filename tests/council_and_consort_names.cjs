'use strict';
const assert = require('node:assert/strict');
const {read, parse, byName, one, runner} = require('./helpers/ck3_effect_harness');
const defs = file => byName(parse(read(file)));
const custom = Object.assign({}, ...['WJ_name_offices','WJ_name_fragments','WJ_native_names']
 .map(file => defs('common/customizable_localization/' + file + '.txt')));
const nameTriggers = defs('common/scripted_triggers/WJ_name_triggers.txt');
const loc = file => Object.fromEntries([...read(file).matchAll(/^\s*([\w.]+):\d*\s*"(.*)"/gm)]
 .map(match => [match[1], match[2]]));
const names = {
 ...loc('localization/simp_chinese/custom_localization/WJ_names_l_simp_chinese.yml'),
 ...loc('localization/simp_chinese/replace/WJ_native_overrides_l_simp_chinese.yml')
};

const identityFacts = [
 'WJ_has_miaoshi_trigger','WJ_inner_emperor_trigger','WJ_name_local_king_trigger','WJ_harem_member',
 'WJ_rf_has_fief','WJ_cr_crowned_king','WJ_name_capital_prefect','WJ_royal_crown_prince',
 'WJ_name_peer_is_primary','WJ_name_xiang_trigger','WJ_name_pass_county_trigger','WJ_zhoumu_active',
 'WJ_name_baron_trigger','WJ_peer_valid','WJ_dd_head_trigger','WJ_name_family_head_trigger',
 'WJ_mufu_member_valid','WJ_name_court_honor_trigger','WJ_name_court_service_held_trigger',
 'WJ_name_local_official_display_trigger','WJ_contract_local_official_trigger','WJ_name_dead_child_plain',
 'WJ_name_actual_emperor_trigger','WJ_name_title_office_full','tgp_is_any_minister','tgp_is_minister_title'
];
const engine = runner({effects:{},values:{},triggers:{
 WJ_name_office_councillor: nameTriggers.WJ_name_office_councillor,
 WJ_name_basic_office_trigger: nameTriggers.WJ_name_basic_office_trigger,
 WJ_name_ordinary_relative_source_trigger: nameTriggers.WJ_name_ordinary_relative_source_trigger
},primitives:{
 ...Object.fromEntries(identityFacts.map(key => [key,(person,_,n) => Boolean(person[key]) === (n.value === 'yes')])),
 WJ_name_ui_enabled_trigger: () => true,
 has_council_position: (person,_,n) => person.seat === n.value,
 has_variable: (person,_,n) => Object.hasOwn(person.vars || {}, n.value),
 has_dead_character_variable: () => false,
 has_trait: () => false
}});

// Evaluate actual name selection and substitutions with native object getters supplied by fixtures.
const otherPrefixes = new Set(['WJ_NameChildPrefix','WJ_NameYangwang','WJ_NameIdentityPrefix',
 'WJ_NameCapitalState','WJ_NamePeerage','WJ_NameNickname']);
function name(key, person) {
 if (otherPrefixes.has(key)) return '';
 const choice = custom[key].children.find(row => row.key === 'text' && engine.check(
  row.children.find(n => n.key === 'trigger')?.children || [], person));
 return render(one(choice,'localization_key').value, person);
}
function render(key, person) {
 assert(Object.hasOwn(names,key), key);
 return names[key].replace(/\$([\w]+)\$/g, (_, nested) => render(nested,person)).replace(/\[([^\]]+)\]/g, (_, expr) => {
  const call = /^ROOT\.Char(\.GetPrimarySpouse)?\.Custom\('([\w]+)'\)$/.exec(expr);
  if (call) return name(call[2], call[1] ? person.primary_spouse : person);
  if (expr === 'ROOT.Char.GetLiege.GetPrimaryTitle.GetBaseNameNoTooltip') return person.liege.primary_title.full;
  if (expr === 'ROOT.Char.GetPrimaryTitle.GetBaseNameNoTierNoTooltip') return person.primary_title.base;
  if (expr === "AddTextIf( Not( StringIsEmpty( ROOT.Char.Custom('WJ_HanjinOfficeFull') ) ), '县' )") return '';
  if (expr === 'ROOT.Char.GetCouncilTitle') return person.office;
  if (/^ROOT\.Char\.GetFirstName(NoTooltip)?$/.test(expr)) return person.name;
  assert.fail('unexpected getter ' + expr);
 });
}

const han = {primary_title:{full:'汉'}};
const person = (name, data) => ({name,is_alive:true,is_female:false,is_landed:false,is_councillor:false,is_independent_ruler:false,
 titles:[],vars:{},governmentFlags:['government_is_celestial'],...data});
const councillor = (name, office, liege, top_liege=liege) => person(name,{office,liege,top_liege,is_councillor:true});
const jibei = {primary_title:{full:'济北国'}};
const shao = councillor('鲍邵','郡丞',jibei);
const chaoge = {primary_title:{full:'朝歌郡'}};
const xiang = Object.assign(councillor('阎相','郡丞',chaoge),{
 is_landed:true,primary_title:{tier:2,base:'朝歌',prosperity_level:9},
 WJ_contract_local_official_trigger:true,WJ_name_local_official_display_trigger:true
});
for (const entry of ['WJ_GetUIName','WJ_GetLinkedUIName']) {
 assert.equal(name(entry,shao),'济北国郡丞 鲍邵');
 assert.equal(name(entry,xiang),'朝歌郡郡丞 朝歌长 阎相');
}
jibei.primary_title.full='新邑郡';
assert.equal(name('WJ_GetUIName',shao),'新邑郡郡丞 鲍邵');
assert.equal(name('WJ_NameDesignation',councillor('某','郡丞',{},han)),'郡丞 ');

const li = councillor('李儒','刺奸掾',{primary_title:{full:'相国府'}},han);
const dong = person('董宜',{primary_spouse:li,is_female:true,is_councillor:true,seat:'councillor_spouse'});
assert.equal(name('WJ_GetUIName',li),'相国府刺奸掾 李儒');
assert.equal(name('WJ_GetUIName',dong),'相国府刺奸掾夫人 董宜');
assert.equal(name('WJ_NativeConsortRank',dong),'相国府刺奸掾夫人');
assert.equal(name('WJ_NativeConsortRank',{...dong,is_female:false}),'相国府刺奸掾夫君');
assert.equal(name('WJ_NameRelativeStem',xiang),'朝歌长');
assert.equal(name('WJ_NativeConsortOfficeRank',xiang),'长');
assert.equal(name('WJ_GetUIName',{...dong,office:'主簿',seat:'councillor_steward',liege:chaoge}),'朝歌郡主簿 董宜');
const taiwei = {...councillor('某','太尉',han),tgp_is_any_minister:true};
assert.equal(name('WJ_NameCentralOffice',taiwei),'太尉 ');
assert.equal(name('WJ_NativeConsortRank',{...dong,primary_spouse:taiwei}),'太尉夫人');
assert.equal(name('WJ_NativeConsortRank',{...dong,governmentFlags:[]}),'夫人');
console.log('PASS: rendered council/consort names, title changes, direct independence, existing office priority, central and foreign boundaries. CK3 UI pending.');
