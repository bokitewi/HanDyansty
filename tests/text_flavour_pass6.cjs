'use strict';
// Production predicates are compared with HEAD; native traits, households and activity state are fixtures.
const assert=require('node:assert/strict');
const cp=require('node:child_process');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=f=>byName(parse(read(f)));
const baseline=f=>byName(parse(cp.execFileSync('git',['show','HEAD:'+f],{encoding:'utf8'})));
const walk=n=>[n,...(n.children||[]).flatMap(walk)];
const shape=n=>[n.key,n.op,n.value,n.children?.map(shape)];
const peerFile='common/scripted_triggers/WJ_peerage_triggers.txt';
const before=baseline(peerFile),after=defs(peerFile);
for(const [key,node] of Object.entries(before))if(key!=='WJ_peer_base_candidate')assert.deepEqual(shape(after[key]),shape(node),'unchanged peer helper '+key);
function peerEngine(source){
 let e;
 e=runner({effects:{},triggers:{WJ_peer_base_candidate:source.WJ_peer_base_candidate,WJ_peer_royal_kin:source.WJ_peer_royal_kin},values:{},primitives:{
  WJ_peer_subject_of:c=>c.sameCourt,
  WJ_rf_has_fief:(c,s,n)=>Boolean(c.fief)===(n.value==='yes'),
  WJ_peer_family_possible:c=>c.familyPossible,
  has_trait:(c,s,n)=>c.traits.includes(n.value),
  has_trait_xp:(c,s,n)=>(c.xp[one(n,'track').value]||0)>=Number(one(n,'value').value),
  has_house_modifier:(c,s,n)=>(c.modifiers||[]).includes(n.value),
  tgp_is_minister_title:(c,s,n)=>Boolean(c.minister)===(n.value==='yes'),
  custom_description:(c,s,n,p)=>e.check(n.children.filter(v=>v.key!=='text'),c,s,p)
 }});
 return e;
}
const oldPeer=peerEngine(before),newPeer=peerEngine(after);
const sameHouse={modifiers:[]},distantHouse={modifiers:[]},cadetHouse={modifiers:['SanGong_SeparatedCloseKin_modifier']};
const dyn1={},dyn2={},han={dynasty:dyn1,house:sameHouse},independent={dynasty:dyn1,house:sameHouse};
const makeCandidate=()=>({vars:{},traits:[],xp:{jungong:0,zhengji:0},titles:[],sameCourt:true,familyPossible:true,fief:false,is_alive:true,is_female:false,is_male:true,dynasty:dyn2,house:distantHouse,'title:h_china':{holder:han}});
let peerCases=0;
for(const emperor of [han,independent])for(const female of [false,true])for(const dynasty of [dyn1,dyn2])for(const house of [sameHouse,distantHouse,cadetHouse])for(const trait of [false,true])for(const xp of [[0,0],[24,24],[25,0],[0,25],[26,0]]){
 const c={...makeCandidate(),is_female:female,is_male:!female,dynasty,house,traits:trait?['WJ_mingshi_trait']:[],xp:{jungong:xp[0],zhengji:xp[1]}};
 const params={EMPEROR:emperor};
 assert.equal(newPeer.check(after.WJ_peer_base_candidate.children,c,{},params),oldPeer.check(before.WJ_peer_base_candidate.children,c,{},params),'eligibility must be identical for each identity/XP/Han path');peerCases++;
}
for(const invalid of [c=>c.is_alive=false,c=>c.sameCourt=false,c=>c.fief=true,c=>c.vars.wj_peer_rank=1,c=>c.traits.push('SanGong_Taizi'),c=>c.familyPossible=false,c=>c.titles.push({vars:{},tier:5,is_noble_family_title:false,minister:false})]){
 const c=makeCandidate();c.traits=['WJ_mingshi_trait'];c.xp.jungong=25;invalid(c);
 assert(!newPeer.check(after.WJ_peer_base_candidate.children,c,{}, {EMPEROR:independent}),'common disqualification retained');peerCases++;
}
assert(!walk(after.WJ_peer_base_candidate).some(n=>n.value==='WJ_failure_38'),'combined identity description removed');
for(const k of ['WJ_peer_female_dynasty_tt','WJ_peer_male_kin_tt'])assert(walk(after.WJ_peer_base_candidate).some(n=>n.value===k));
const meritBranch=walk(after.WJ_peer_base_candidate).find(n=>n.key==='trigger_else'&&n.children.some(v=>v.key==='has_trait'&&v.value==='WJ_mingshi_trait'));
assert(meritBranch);const xpChecks=one(meritBranch,'OR').children;assert.equal(xpChecks.length,2);
assert.deepEqual(xpChecks.map(n=>[one(n,'track').value,Number(one(n,'value').value)]),[['jungong',25],['zhengji',25]]);

const haremFile='common/character_interactions/WJ_harem_interactions.txt',oldHarem=baseline(haremFile),newHarem=defs(haremFile);
for(const [key,node] of Object.entries(oldHarem))if(key!=='SanGong_ShiQin')assert.deepEqual(shape(newHarem[key]),shape(node),'unchanged harem interaction '+key);
const oldInteraction=oldHarem.SanGong_ShiQin,newInteraction=newHarem.SanGong_ShiQin;
for(const node of oldInteraction.children)if(node.key!=='is_valid_showing_failures_only')assert.deepEqual(shape(one(newInteraction,node.key)),shape(node),'harem '+node.key);
let haremEngine;
haremEngine=runner({effects:{},triggers:{},values:{},primitives:{
 not_involved_activity_trigger:c=>c.available,
 has_trait:(c,s,n)=>c.traits.includes(n.value),
 custom_description:(c,s,n,p)=>haremEngine.check(n.children.filter(v=>v.key!=='text'),c,s,p)
}});
for(let bits=0;bits<64;bits++){
 const actor={vars:{},is_imprisoned:Boolean(bits&4),available:!Boolean(bits&16)};
 const recipient={vars:{},traits:bits&1?['pregnant']:[],flags:bits&2?['ShiQin_flag']:[],is_imprisoned:Boolean(bits&8),available:!Boolean(bits&32)};
 const scopes={actor,recipient};
 assert.equal(haremEngine.check(one(newInteraction,'is_valid_showing_failures_only').children,{},scopes),haremEngine.check(one(oldInteraction,'is_valid_showing_failures_only').children,{},scopes));
}
const requirements=one(one(newInteraction,'is_valid_showing_failures_only'),'scope:recipient').children.filter(n=>n.key==='custom_tooltip');
assert.deepEqual(requirements.map(n=>one(n,'text').value),['WJ_harem_not_pregnant_tt','WJ_harem_interval_tt']);
const flags=walk(parse(read('events/WJ_harem_events.txt'))).filter(n=>n.key==='add_character_flag'&&n.children?.some(v=>v.key==='flag'&&v.value==='ShiQin_flag'));
assert.equal(flags.length,2);for(const n of flags)assert.equal(one(n,'days').value,'150');
for(const [lang,path] of Object.entries({simp_chinese:'localization/simp_chinese/interaction/WJ_failure_reasons_l_simp_chinese.yml',english:'localization/english/interaction/zz_tr_WJ_failure_reasons_l_english.yml',japanese:'localization/japanese/interaction/WJ_failure_reasons_l_japanese.yml',korean:'localization/korean/interaction/WJ_failure_reasons_l_korean.yml'})){
 for(const key of ['WJ_peer_female_dynasty_tt','WJ_peer_male_kin_tt','WJ_harem_not_pregnant_tt','WJ_harem_interval_tt']){
  const lines=read(path).split('\n').filter(l=>l.startsWith(' '+key+':'));assert.equal(lines.length,1,lang+' '+key);JSON.parse(lines[0].split(':0 ')[1]);
 }
}
const guiFile='common/scripted_guis/WJ_ty_official_matters_guis.txt',oldGui=baseline(guiFile),newGui=defs(guiFile);
const normalise=n=>[n.key,n.op,n.value==='WJ_ty_censure_seat_only'?'WJ_mem_seat_only_tt':n.value,n.children?.map(normalise)];
for(const [key,node] of Object.entries(oldGui))assert.deepEqual(normalise(newGui[key]),normalise(node),'GUI eligibility unchanged '+key);
const censure=one(newGui.WJ_ty_gui_censure,'is_valid');
const gui=runner({effects:{},triggers:{},values:{},primitives:{WJ_ty_session:c=>c.session,WJ_ty_pinned_censure_allowed:c=>c.allowed}});
for(const memorial of [false,true])for(const session of [false,true])for(const allowed of [false,true]){
 const c={vars:memorial?{wj_ty_memorial:true}:{},session,allowed};assert.equal(gui.check(censure.children,c),!memorial&&session&&allowed);
}
assert(read('localization/simp_chinese/WJ_ty_memorial_ui_l_simp_chinese.yml').includes(' WJ_mem_seat_only_tt:'));
const locValue=(file,key)=>{
 const line=read(file).split('\n').find(l=>l.startsWith(' '+key+':'));assert(line,key);return JSON.parse(line.slice(line.indexOf('"')));
};
const concept='localization/simp_chinese/concepts/WJ_concepts_l_simp_chinese.yml';
const government=locValue(concept,'game_concept_wj_junguozhi_desc');
assert.equal(government,locValue('localization/simp_chinese/replace/WJ_junguozhi_base_l_simp_chinese.yml','game_concept_wj_junguozhi_desc'));
assert(government.includes('郡县、军戍与京畿')&&!government.includes('契约分州郡')&&!government.includes('与司隶'));
const road=locValue(concept,'game_concept_wj_ruzhi_desc'),trial=locValue(concept,'game_concept_wj_shishou_desc');
assert(road.includes('正式出身有三途')&&road.includes('获举后即取得孝廉出身')&&!road.includes('郎官'));
assert(road.includes('[wj_shishou|E]'));assert(!road.includes('\\n'),'literal escapes must not reach the tooltip');
for(const word of ['五年','优等：授茂才','良等：授孝廉','平等：继续试守','差等、劣等','任职一年','簿书、治事、奏对三轮','#V 40#!'])assert(trial.includes(word),word);
assert(read('common/scripted_effects/WJ_office_roads_effects.txt').includes('var:wj_official_assessment_score >= 40'));
const entry=defs('common/scripted_triggers/WJ_han_jin_office_triggers.txt').WJ_has_entry_road_trigger;
assert.deepEqual(one(entry,'OR').children.map(n=>n.value),['WJ_bizhao_modifier','WJ_xiaolian_modifier','WJ_maocai_modifier']);
const failure='localization/simp_chinese/interaction/WJ_failure_reasons_l_simp_chinese.yml';
assert(!/郡守|司隶/.test(locValue(failure,'WJ_failure_9')+locValue(failure,'WJ_failure_10')));
assert(locValue(failure,'WJ_failure_10').includes('都护府')&&locValue(failure,'WJ_failure_10').includes('军阀'));
const peaceFile='localization/simp_chinese/hd_peace_l_simp_chinese.yml';
const expandPeace=(key,seen=[])=>{
 assert(!seen.includes(key),'cyclic localisation');
 return locValue(peaceFile,key).replace(/\$([A-Za-z_][A-Za-z_0-9]*)\$/g,(_m,next)=>expandPeace(next,[...seen,key]));
};
const recapTemplate=read('gui/hd_peace_negotiated_peace_v2.gui').match(/type hd_peace_summary_line_v2 = text_multi\s*\{([^}]+)\}/);
assert(recapTemplate&&/autoresize\s*=\s*yes/.test(recapTemplate[1]),'recap must support multiline auto height');
const peaceModifier=defs('common/modifiers/hd_peace_peace_modifiers.txt').hd_peace_disarmed_by_treaty_modifier;
const limitArmyEffects=walk(parse(read('common/scripted_effects/hd_peace_peace_deal_effects.txt'))).filter(n=>n.key==='add_character_modifier'&&n.children?.some(v=>v.key==='modifier'&&v.value==='hd_peace_disarmed_by_treaty_modifier'));
assert.equal(limitArmyEffects.length,2);for(const n of limitArmyEffects)assert.equal(one(n,'years').value,'10');
const expectedEffects=[['levy_size',-0.25],['garrison_size',-0.25],['knight_effectiveness_mult',-0.15],['men_at_arms_maintenance',0.25]];
for(const [name,value] of expectedEffects)assert.equal(Number(one(peaceModifier,name).value),value);
for(const key of ['hd_peace_summary_offer_disarmament','hd_peace_summary_demand_disarmament','hd_peace_clause_disarmament_offer_tt','hd_peace_clause_disarmament_demand_tt','hd_peace_treaty_offer_event_offer_disarmament','hd_peace_treaty_offer_event_demand_disarmament']){
 const text=expandPeace(key),lines=text.trim().split('\n');
 assert.equal(lines.length,5,key+' header plus four effects');
 assert.equal((text.match(/#N /g)||[]).length,4,key+' adverse effects are all red');
 assert.equal((text.match(/#N -25%#!/g)||[]).length,2);
 assert(text.includes('#N -15%#!')&&text.includes('#N +25%#!')&&text.includes('#V 10年#!'));
 assert(!/\$[A-Za-z_]+\$/.test(text),'unexpanded shared text');
}
assert(expandPeace('hd_peace_treaty_offer_event_offer_disarmament').includes('对方限军'));
assert(expandPeace('hd_peace_treaty_offer_event_demand_disarmament').includes('你限军'));
console.log('PASS: '+peerCases+' original/new peerage eligibility cases, 64 original/new harem cases, 8 censure access cases, four-language labels, current entry/trial/contract descriptions and six expanded peace views. CK3 tooltip rendering remains pending.');
