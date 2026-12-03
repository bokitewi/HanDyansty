// Run from Beta: node tests/contract_guard_regression.cjs
'use strict';
const assert = require('node:assert/strict');
const {parse,read,byName,one,runner} = require('./helpers/ck3_effect_harness');
const defs = p => byName(parse(read(p)));
const canonical = defs('common/scripted_triggers/10_tgp_triggers.txt');
const formerOverrides = parse(read('common/scripted_triggers/WJ_tgp_ministry_trigger_restores.txt')).children;
for (const key of ['tgp_has_minister_title','tgp_has_civilian_minister_title','tgp_is_civilian_minister_title','tgp_is_minister_title','tgp_primary_title_is_ministry']) {
 assert(canonical[key],key+' must have a canonical definition');
 assert(!formerOverrides.some(n=>n.key===key),key+' must not retain a competing override');
}
const obligations = one(defs('common/subject_contracts/contracts/celestial.txt').celestial_ministry_obligations,'obligation_levels');
const ministers = runner({effects:{},values:{},triggers:{...canonical,...defs('common/scripted_triggers/WJ_military_transfer_triggers.txt')}});
const han = {}, marshal = {}, chancellor = {};
const emperor = {titles:[han],governmentFlags:['government_is_celestial'],'title:h_china':han};
const official = {titles:[chancellor],liege:emperor,'title:e_WJ_minister_cheng_xiang':chancellor,'title:e_minister_grand_marshal':marshal};
const valid = key => ministers.check(one(one(obligations,key),'is_valid').children,official,{subject:official});
assert(valid('celestial_minister_civil'),'a serving chancellor retains civil minister obligations');
assert(!valid('celestial_minister_military'));
official.titles=[marshal];
assert(!valid('celestial_minister_civil'));
assert(valid('celestial_minister_military'));
official.titles=[];
assert(!valid('celestial_minister_civil'),'leaving the real office must still invalidate minister obligations');
assert(!valid('celestial_minister_military'));
official.titles=[chancellor]; official.liege={titles:[],governmentFlags:[],'title:h_china':han};
assert(!valid('celestial_minister_civil'),'a foreign court does not inherit Han minister status');

const route=defs('common/scripted_triggers/WJ_ty_route_triggers.txt');
const session=defs('common/scripted_triggers/WJ_tingyi_triggers.txt').WJ_ty_session;
const safe = runner({effects:{},values:{},triggers:{...Object.fromEntries(Object.entries(route).filter(([key])=>!['WJ_ty_route_candidate','WJ_ty_route_requires_tingyi'].includes(key))),WJ_ty_session:session},primitives:{
 always:(c,s,n)=>n.value==='yes',
 WJ_ty_route_candidate:()=>true,WJ_ty_route_requires_tingyi:()=>true,WJ_ty_can_open:()=>true,
 WJ_ty_new_ai_session:()=>true,WJ_ty_peer_ai_session:()=>true,WJ_ty_personnel_ai_session:()=>true,WJ_ty_memorial_session:()=>true,
 WJ_ty_inner:()=>true,WJ_ty_war_player:()=>true,
}});
const bound=one(route.WJ_ty_route_bound,'custom_tooltip');
assert.equal(one(bound,'text').value,'WJ_ty_route_bound_tt');
assert(one(bound,'trigger_if'),'existence must guard the comparison branch, including tooltip traversal');
const normal=one(session,'trigger_else');
assert(one(normal,'trigger_if'),'a closed session cannot traverse absent draft scopes');
const missing=[];
const vars=new Proxy({}, {get(o,k){if(!Object.hasOwn(o,k))missing.push(k);return o[k];}});
assert(!safe.check(route.WJ_ty_route_bound.children,{vars}));
assert(!safe.check(session.children,{vars}));
assert.deepEqual(missing,[],'no absent draft variable was read');
const emptyAuthor={is_ai:false,vars,'title:h_china':{holder:null}};
emptyAuthor['title:h_china'].holder=emptyAuthor;
assert(safe.check(route.WJ_ty_route_contract_author.children,emptyAuthor,{}, {SUBJECT:{}}),'an eligible emperor may prepare the first draft without a pre-existing session');
assert.deepEqual(missing,[],'the author check also avoids absent draft reads');
const target={}, ruler={is_imprisoned:false};
const actor={is_alive:true,is_imprisoned:false,vars:{wj_ty_open:true,wj_ty_topic:23,wj_ty_emperor:ruler,wj_ty_target:target,wj_ty_route_target:target},'title:h_china':{holder:ruler}};
actor.vars.wj_ty_proposer=actor;
assert(safe.check(route.WJ_ty_route_bound.children,actor));
actor.vars.wj_ty_route_target={};
assert(!safe.check(route.WJ_ty_route_bound.children,actor),'a different draft target is rejected');
assert(one(route.WJ_ty_route_ready,'trigger_if'),'final validation must guard empty draft scopes too');
const invalidation=read('localization/simp_chinese/replace/zz_WJ_province_contracts_l_simp_chinese.yml');
const single=invalidation.split('\n').find(line=>line.startsWith(' msg_vassal_contract_level_invalidated_desc_1:'));
assert(single.includes("RIGHT_CHARACTER.Custom('WJ_GetLinkedUIName')"));
assert(!single.includes('[obligation|E]'),'the obligation label must not be appended twice');
const gui=defs('common/scripted_guis/WJ_ty_route_guis.txt');
assert(one(one(gui.WJ_ty_gui_route_kaifu,'is_valid'),'trigger_if'),'the kaifu editor also guards empty draft scopes');
const capture=defs('common/scripted_effects/WJ_ty_route_effects.txt').WJ_ty_route_capture_contract;
assert(one(one(capture.children.find(n=>n.key==='if'),'limit'),'NOT').children.some(n=>n.key==='trigger_if'),'first capture must guard the prior target comparison');
const loc=read('localization/simp_chinese/WJ_tingyi_l_simp_chinese.yml');
for(const key of ['WJ_ty_route_bound_tt','WJ_ty_route_subject_tt','WJ_ty_route_author_tt'])assert(loc.includes(' '+key+':'));
console.log('PASS single ministry classification, serving/leaving office, empty/mismatched drafts and readable route conditions. Engine invalidation timing NOT_RUN.');
