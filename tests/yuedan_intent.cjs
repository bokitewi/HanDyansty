'use strict';
// Production intent gates; activity membership/intent/trait XP are native-boundary fixtures.
const assert=require('node:assert/strict');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const intents=byName(parse(read('common/activities/intents/WJ_qingyi_intents.txt')));
const intent=intents.qingyi_yuedan_intent;
const triggers=byName(parse(read('common/scripted_triggers/WJ_qingyi_triggers.txt')));
const engine=runner({effects:{},triggers,values:{},primitives:{
 has_trait:(c,s,n)=>c.traits.includes(n.value),
 has_trait_xp:(c,s,n)=>c.xp>=Number(one(n,'value').value),
 has_activity_intent:(c,s,n)=>c.intent===n.value,
 has_activity_type:(c,s,n)=>c.type===n.value,
}});
assert(!intent.children.some(n=>n.key==='is_shown'),'Eligibility must disable, not hide');
const valid=c=>engine.check(one(intent,'is_valid').children,c,{root:c});
function character(level=3,xp=0,trait=false,cooldown=false){return {vars:cooldown?{wj_yuedan_host_cooldown:true}:{},prestige_level:level,xp,traits:trait?['WJ_mingshi_trait']:[]};}
for(const [level,xp,trait,cooldown,want]of [[3,0,false,false,false],[4,0,false,false,true],[5,0,false,false,true],[3,99,true,false,false],[3,100,true,false,true],[3,100,false,false,false],[4,100,true,true,false]]){
 const c=character(level,xp,trait,cooldown);assert.equal(valid(c),want);
}
// Retain an already chosen intent in THIS host's current Qingyi: do not invalidate
// on later prestige loss or when final assessment starts the original cooldown.
const chosen=character(2,0,false,true);chosen.intent='qingyi_yuedan_intent';
chosen.involved_activity={type:'activity_wj_qingyi',activity_host:chosen};assert(valid(chosen));
delete chosen.involved_activity;assert(!valid(chosen),'Stale intent outside an activity cannot waive qualification');
chosen.involved_activity={type:'activity_feast',activity_host:chosen};assert(!valid(chosen));
chosen.involved_activity={type:'activity_wj_qingyi',activity_host:{}};assert(!valid(chosen),'A guest cannot waive qualification');
chosen.involved_activity.activity_host=chosen;chosen.intent='qingyi_relief_intent';assert(!valid(chosen),'Switching from another intent checks current eligibility');
const activity=byName(parse(read('common/activities/activity_types/WJ_qingyi_activity.txt'))).activity_wj_qingyi;
assert(one(one(activity,'host_intents'),'intents').children.some(n=>n.key==='qingyi_yuedan_intent'));
assert(!one(one(activity,'guest_intents'),'intents').children.some(n=>n.key==='qingyi_yuedan_intent'),'Host-only design retained');
const loc=read('localization/simp_chinese/mechanisms/WJ_scholars_l_simp_chinese.yml');
assert.equal(loc.charCodeAt(0),0xfeff);
for(const key of ['WJ_qingyi_yuedan_cooldown_tt','WJ_qingyi_yuedan_standing_tt'])assert.equal(loc.split('\n').filter(l=>l.trimStart().startsWith(key+':')).length,1,key);
console.log('PASS: monthly appraisal visible to hosts; eligibility disables new selections, current host selection survives later changes, stale/guest/wrong-activity bypasses rejected; localized reasons present. Engine grey state/tooltip: NOT RUN.');
