'use strict';
// Real settlement/helper branches. Native opinion expiry/decay itself is an engine boundary.
const assert=require('node:assert/strict');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=p=>byName(parse(read(p)));
const common=defs('common/scripted_effects/WJ_tingyi_effects.txt');
const peer=defs('common/scripted_effects/WJ_ty_peerage_effects.txt');
const official=defs('common/scripted_effects/WJ_ty_official_matters_effects.txt');
const justice=defs('common/scripted_effects/WJ_ty_justice_effects.txt');
const route=defs('common/scripted_effects/WJ_ty_route_effects.txt');
const native='E:/SteamLibrary/steamapps/common/Crusader Kings III/game/';
const opinions={...defs(native+'common/opinion_modifiers/00_opinion_modifiers.txt'),...defs('common/opinion_modifiers/WJ_tingyi_opinions.txt'),...defs('common/opinion_modifiers/WJ_inner_court_opinions.txt')};
const effects={
 ...defs('common/scripted_effects/WJ_pq_effects.txt'),
 WJ_ty_district_preview_lines:defs('common/scripted_effects/WJ_ty_military_matters_effects.txt').WJ_ty_district_preview_lines,
 WJ_ty_charge_preview_line:justice.WJ_ty_charge_preview_line,
 WJ_ty_grant_gratitude:common.WJ_ty_grant_gratitude,WJ_ty_grant_grievance:common.WJ_ty_grant_grievance,WJ_ty_reward_favor:common.WJ_ty_reward_favor,
 WJ_ty_opinion_preview:common.WJ_ty_opinion_preview,WJ_ty_opinion_preview_lines:common.WJ_ty_opinion_preview_lines,WJ_ty_crime_opinions:justice.WJ_ty_crime_opinions,WJ_ty_censure_opinions:official.WJ_ty_censure_opinions,
 ...peer,WJ_ty_nine_rite_third:official.WJ_ty_nine_rite_third,
 WJ_ty_nine_decline:official.WJ_ty_nine_decline,WJ_ty_nine_expire:official.WJ_ty_nine_expire,
 WJ_ty_official_submit:official.WJ_ty_official_submit,WJ_ty_official_apply:official.WJ_ty_official_apply,
 ...route};
let r;
const person=()=>({vars:{},is_alive:true,received:new Map(),prestige:0,influence:0});
effects.WJ_ty_note_recent=byName(parse(read('common/scripted_effects/WJ_tingyi_effects.txt'))).WJ_ty_note_recent;
r=runner({effects,triggers:{},values:defs('common/script_values/WJ_tingyi_values.txt'),primitives:{
 is_ai:(c,s,n)=>Boolean(c.is_ai)===(n.value==='yes'),
 WJ_ty_arrest_house_member:c=>!!c.custodyCandidate,
 is_imprisoned_by:(c,s,n,p)=>c.is_imprisoned_by===r.resolve(n.value,c,s,p),
 has_subject_contract_group:()=>false,
 WJ_ty_nine_offer_valid:()=>true,WJ_ty_official_ready:()=>true,WJ_ty_execute_valid:()=>true,
 WJ_has_entry_road_trigger:(c,s,n)=>!!c.entryRoad===(n.value==='yes'),
 WJ_ty_official_disbarred:(c,s,n)=>!!c.disbarred===(n.value==='yes'),
},onEffect(n,c,s,p){
 if(n.key==='every_player'&&n.children.some(x=>x.key==='trigger_event'&&x.value==='WJ_ty_peerage.6')){
  // Only the emperor is a player in this notification fixture.
  r.execute(n.children.filter(x=>x.key!=='limit'),s.wj_ty_emperor,s,p);return true;
 }
 if(n.key==='trigger_event'&&n.value==='WJ_ty_peerage.6'){c.peerNotice=n.value;return true;}
 if(n.key==='create_character_memory')return true; // Native memory storage is outside opinion settlement.

 if(n.key==='add_opinion'){
  const target=r.resolve(one(n,'target').value,c,s,p),modifier=one(n,'modifier').value,definition=opinions[modifier];
  assert.equal(one(definition,'decaying').value,'yes');
  const value=r.number(n.children.find(n=>n.key==='opinion')||one(definition,'opinion'),c,s,p);
  // Native nonstacking semantics: replace/refresh this directed pair and modifier.
  let records=c.received.get(target);if(!records)c.received.set(target,records=new Map());
  records.set(modifier,{value,years:Number((n.children.find(n=>n.key==='years')||definition.children.find(n=>n.key==='years'))?.value)});return true;
 }
 if(n.key==='every_house_member'){for(const who of c.members||[])if(r.check(one(n,'limit').children,who,s,p))r.execute(n.children.filter(n=>n.key!=='limit'),who,{...s,prev:c},p);return true;}
 if(['WJ_ty_peer_notice','WJ_ty_nine_message','WJ_ty_official_notice','WJ_ty_route_notice'].includes(n.key)){c.notice=n.children?.find(x=>x.key==='RESULT')?.value??p.RESULT;return true;}
 if(n.key==='WJ_ty_nine_create_gift'){s.wj_ty_nine_gift={};return true;}
 if(['WJ_mufu_refresh_zhuhu','add_character_modifier','add_character_flag'].includes(n.key))return true;
 if(n.key==='add_prestige'){c.prestige+=r.number(n,c,s,p);return true;}
 if(n.key==='change_influence'){c.influence+=r.number(n,c,s,p);return true;}
 if(n.key==='WJ_ty_reward_capture_votes'){Object.assign(s,{wj_ty_manager_allowed:s.managerAllowed===false?0:1,wj_ty_final_score:1,wj_ty_final_threshold:1});return true;}
 if(n.key==='remove_character_modifier'){c.disbarred=false;return true;}
 if(n.key==='WJ_grant_road_xiaolian_effect'){c.entryRoad=s.roadSucceeds!==false;return true;}
 if(n.key==='vassal_contract_set_obligation_level'){
  if(!s.contractFails)c['vassal_contract_obligation_level:'+one(n,'type').value]=r.number(one(n,'level'),c,s,p);
  return true;
 }
 if(['WJ_kaoke_reconcile_effect','WJ_ty_finish_case','WJ_mr_reconcile','hd_special_military_contract_reconcile_effect','additional_flavor_check_effect'].includes(n.key))return true;
 return false;
}});
function world(){const crown=person(),patron=person(),target=person(),operator=person(),title={holder:crown};
 for(const c of [crown,patron,target,operator])c['title:h_china']=title;
 operator.vars={wj_ty_proposer:patron,wj_ty_target:target,wj_ty_emperor:crown};return{crown,patron,target,operator,s:{root:operator}};
}
for(const [name,value]of [['WJ_ty_reward_small_favor',20],['WJ_ty_reward_favor',50],['WJ_ty_recommended_gratitude',25],['WJ_dasima_granted_opinion',20]]){
 assert.equal(one(opinions[name],'opinion').value,String(value));assert.equal(one(opinions[name],'years').value,'5');
 assert.equal(one(opinions[name],'decaying').value,'yes');assert(!opinions[name].children.some(n=>n.key==='stacking'&&n.value==='yes'));
}
for(const mode of ['ordinary','self','dead recipient','dead patron','missing recipient','missing patron']){
 const w=world();if(mode==='self')w.operator.vars.wj_ty_target=w.patron;
 if(mode==='dead recipient')w.target.is_alive=false;if(mode==='dead patron')w.patron.is_alive=false;
 if(mode==='missing recipient')delete w.operator.vars.wj_ty_target;if(mode==='missing patron')delete w.operator.vars.wj_ty_proposer;
 r.run('WJ_ty_grant_gratitude',w.operator,w.s,{PERSON:'var:wj_ty_target',PATRON:'var:wj_ty_proposer'});
 assert.equal(w.target.received.has(w.patron),mode==='ordinary');
 if(mode==='self')assert.equal(w.patron.received.size,0);
 if(mode==='ordinary'){
  r.run('WJ_ty_grant_gratitude',w.operator,w.s,{PERSON:'var:wj_ty_target',PATRON:'var:wj_ty_proposer'});
  assert.equal(w.target.received.get(w.patron).size,1);assert.equal(w.target.received.get(w.patron).get('WJ_ty_recommended_gratitude').value,25);
 }
}
// The original reward amounts, tier-3 hook and actual recipient direction are preserved.
for(const tier of [1,2]){
 const w=world();w.operator.vars.wj_ty_tier=tier;w.s.wj_ty_target=w.target;w.s.wj_ty_proposer=w.patron;
 r.run('WJ_ty_reward_favor',w.operator,w.s);
 assert.equal([...w.target.received.get(w.patron).values()][0].value,tier===1?20:50);
}
// Approval metadata alone is insufficient; only the completed grant result settles gratitude.
for(const action of [1,2,3,4,5,6])for(const result of ['granted','incomplete']){
 const w=world();Object.assign(w.crown.vars,{wj_ty_award_author:w.patron,wj_ty_award_target:w.target,wj_ty_award_action:action,wj_ty_award_form:0});
 assert.equal(w.target.received.size,0);
 r.run('WJ_ty_peer_workflow_result',w.crown,{root:w.crown},{RESULT:result});
 assert.equal(w.target.received.has(w.patron),result==='granted'&&action!==3);
 assert(!w.crown.vars.wj_ty_award_author);
 r.run('WJ_ty_peer_workflow_result',w.crown,{root:w.crown},{RESULT:result});
 assert.equal(w.target.received.get(w.patron)?.size||0,result==='granted'&&action!==3?1:0);
}
// Ceremony state, rather than approval or first gift, controls the nine-gifts result.
for(const stage of [1,2,3]){
 const w=world();Object.assign(w.target.vars,{wj_ty_nine_rite_stage:stage,wj_ty_nine_rite_crown:w.crown,wj_ty_nine_patron:w.patron});
 r.run('WJ_ty_nine_rite_third',w.target,{root:w.target});assert.equal(w.target.received.has(w.patron),stage===3);
 if(stage===3){assert(!w.target.vars.wj_ty_nine_patron);r.run('WJ_ty_nine_rite_third',w.target,{root:w.target});assert.equal(w.target.received.get(w.patron).size,1);}
}
for(const action of ['WJ_ty_nine_decline','WJ_ty_nine_expire']){
 const w=world();Object.assign(w.target.vars,{wj_ty_nine_offer:w.crown,wj_ty_nine_patron:w.patron});
 r.run(action,w.target,{root:w.target});assert(!w.target.vars.wj_ty_nine_patron);assert.equal(w.target.received.size,0);
}
for(const roadSucceeds of [false,true])for(const managerAllowed of [false,true]){
 const w=world();w.operator.vars.wj_ty_tier=1;w.target.disbarred=true;
 Object.assign(w.s,{roadSucceeds,managerAllowed});r.run('WJ_ty_official_submit',w.operator,w.s);
 assert.equal(w.target.received.has(w.patron),roadSucceeds&&managerAllowed,'restoration needs an actually restored entry qualification');
 assert.equal(w.operator.notice,!managerAllowed?'manager_refused':roadSucceeds?'granted':'incomplete');
}
for(const mixed of [false,true])for(const contractFails of [false,true]){
 const w=world();Object.assign(w.operator.vars,{wj_ty_route_old_province:3,wj_ty_route_new_province:3,
  wj_ty_route_old_salary:2,wj_ty_route_new_salary:mixed?3:2,wj_ty_route_old_treasury:2,wj_ty_route_new_treasury:2,
  wj_ty_route_old_kaifu:0,wj_ty_route_new_kaifu:1});
 Object.assign(w.target,{liege:w.crown,'vassal_contract_obligation_level:celestial_provinces':3,
  'vassal_contract_obligation_level:celestial_salary':2,'vassal_contract_obligation_level:celestial_treasury':2,
  'vassal_contract_obligation_level:WJ_kaifu':0});
 w.s.contractFails=contractFails;r.run('WJ_ty_route_submit',w.operator,w.s);
 assert.equal(w.target.received.has(w.patron),!mixed&&!contractFails,'only an executed pure new privilege is treated as an unambiguous favor');
 assert.equal(w.operator.notice,contractFails?'failed':'passed');
}
// Verify wiring stays under actual success checks; full source operations are covered by
// peerage, justice, royal_penalties, new_matters, route_and_era and nine_gifts regressions.
const sites=[
 ['common/scripted_effects/WJ_ty_military_matters_effects.txt','WJ_ty_military_submit','wj_ty_military_done'],
 ['common/scripted_effects/WJ_ty_justice_effects.txt','WJ_ty_pardon_submit','wj_ty_pardon_changed'],
 ['common/scripted_effects/WJ_ty_official_matters_effects.txt','WJ_ty_official_submit','wj_ty_official_success'],
 ['common/scripted_effects/WJ_ty_official_matters_effects.txt','WJ_ty_royal_submit','wj_ty_royal_action'],
 ['common/scripted_effects/WJ_ty_route_effects.txt','WJ_ty_route_submit','wj_ty_route_old_kaifu'],
];
for(const [file,key,guard]of sites){
 const source=read(file),node=byName(parse(source))[key],text=source.slice(node.start,node.end);
 assert(text.includes('WJ_ty_grant_gratitude ='));assert(text.indexOf(guard)<text.indexOf('WJ_ty_grant_gratitude ='));
}
const loyalty=defs('E:/SteamLibrary/steamapps/common/Crusader Kings III/game/common/opinion_modifiers/00_opinion_modifiers.txt').loyalty_opinion;
assert.equal(one(loyalty,'decaying').value,'yes');assert.equal(one(loyalty,'years').value,'10');
assert(read('common/scripted_effects/WJ_ty_official_matters_effects.txt').includes('modifier = loyalty_opinion opinion = 100'),'existing Maocai loyalty and its separate hook are not replaced or duplicated');
console.log('PASS gratitude direction/self/dead/missing guards, five-year native decay definitions, unchanged reward amounts, actual peerage completion/callback cleanup, nine-gifts ceremony/refusal timing and all personal-benefit success wiring. Engine elapsed-time display remains untested.');


// One production preview also covers proposer/authority separation. Its display-only GUI
// executes no mutations; this harness explicitly walks the effect only to inspect its lines.
function preview(topic,tier=1,authorIsCrown=false){const w=world();if(topic===6)w.target.WJ_mr_current_rank=5;if(authorIsCrown)w.operator.vars.wj_ty_proposer=w.crown;Object.assign(w.operator.vars,{wj_ty_topic:topic,wj_ty_tier:tier});return w;}
function lines(w){r.run('WJ_ty_opinion_preview',w.operator,w.s);return [...w.target.received].flatMap(([toward,records])=>[...records].map(([modifier,data])=>({toward,modifier,...data})));}
const favors=[[5,1],[5,2],[5,4],[5,5],[5,6],[6,1],[6,2],[7,1],[9,1],[13,1],[13,3],[20,1],[21,1],[21,2],[21,3]];
for(const[topic,tier]of favors){const w=preview(topic,tier),a=lines(w);assert.equal(a.length,1,topic+'/'+tier);assert.equal(a[0].toward,w.patron);assert.equal(a[0].value,25);}
const harms=[[4,1],[5,3],[6,3],[7,2],[11,1],[13,2],[13,4],[14,1],[15,1],[16,1]];
for(const[topic,tier]of harms){const w=preview(topic,tier);if(topic===4)Object.assign(w.operator.vars,{wj_ty_dismiss_kind:3});const a=lines(w);assert.equal(a.length,1,topic+'/'+tier);assert.equal(a[0].modifier,'WJ_ty_proposal_grievance');assert.equal(a[0].value,-25);assert.equal(a[0].years,5);assert.equal(a[0].toward,w.patron);}
for(const mode of ['ordinary','self','dead recipient','dead patron','missing recipient','missing patron']){
 const w=world();if(mode==='self')w.operator.vars.wj_ty_target=w.patron;if(mode==='dead recipient')w.target.is_alive=false;if(mode==='dead patron')w.patron.is_alive=false;if(mode==='missing recipient')delete w.operator.vars.wj_ty_target;if(mode==='missing patron')delete w.operator.vars.wj_ty_proposer;
 for(let i=0;i<2;i++)r.run('WJ_ty_grant_grievance',w.operator,w.s,{PERSON:'var:wj_ty_target',PATRON:'var:wj_ty_proposer'});
 assert.equal(w.target.received.get(w.patron)?.size||0,mode==='ordinary'?1:0);assert.equal(w.patron.received.size,0);
}
for(const kind of [1,2,3]){const w=preview(4);Object.assign(w.operator.vars,{wj_ty_dismiss_kind:kind,wj_ty_removal_mode:1});assert.equal(lines(w).length,kind===2?0:1,'normal local retirement has no new grievance');}
for(const mode of [1,2]){const w=preview(3);w.incumbent=person();Object.assign(w.operator.vars,{wj_ty_office:2,wj_ty_appointment_mode:mode,wj_ty_incumbent:w.incumbent});assert.equal(lines(w)[0].value,25);assert.equal(w.incumbent.received.has(w.patron),mode===1,'replacement versus reciprocal post swap');}
for(const authorIsCrown of [false,true]){const w=preview(3,1,authorIsCrown);w.operator.vars.wj_ty_office=7;const a=lines(w);assert.equal(a.length,authorIsCrown?1:2);assert.equal(a.find(x=>x.toward===w.crown).value,20);}
{const w=preview(9,2);const a=lines(w);assert.equal(a[0].modifier,'loyalty_opinion');assert.equal(a[0].value,100);assert.equal(a[0].years,10,'Maocai keeps native ten-year gratitude');}
for(const topic of [10,12])for(const tier of [1,2,3])for(const same of [false,true]){const w=preview(topic,tier,same);const a=lines(w);assert.equal(a.length,same?1:2);assert.equal(a.find(x=>x.toward===w.crown).value,topic===10?-20*tier: tier===1?-20:tier===2?-25:-30);if(!same)assert.equal(a.find(x=>x.toward===w.patron).value,-25);}
for(const topic of [14,15,16]){const w=preview(topic,1,true);assert.equal(lines(w).length,topic===15?1:0,'same-author existing disbar/exile penalty is not repeated');}
{const w=preview(17);assert.equal(lines(w).length,0);assert.equal(w.crown.received.get(w.patron).get('WJ_ty_proposal_grievance').value,-25,'deposition affects old emperor, not successor');}
{const w=preview(11,2),justicePerson=person(),member=person(),held=person(),foreign=person();w.operator['title:e_minister_of_justice']={holder:justicePerson};for(const c of [w.target,member,held])c.custodyCandidate=true;held.is_imprisoned_by=justicePerson;w.target.house={members:[w.target,member,held,foreign]};lines(w);assert(member.received.has(w.patron));assert(!held.received.size);assert(!foreign.received.size);}
for(const topic of [0,1,2,8,18,19,22,24])assert.equal(lines(preview(topic)).length,0,'existing reward/law/public effects not duplicated: '+topic);
const resultGui=defs('common/scripted_guis/WJ_tingyi_guis.txt').WJ_ty_gui_opinion_result;
{const w=preview(5);r.execute(one(resultGui,'effect').children,w.operator,w.s);assert.equal(w.target.received.size,0,'description-only GUI cannot settle real opinions');}
const gui=read('gui/WJ_tingyi.gui'),tree=parse(gui.replace(/\btypes\s+\w+\s*\{/g,'types = {').replace(/\btype\s+(\w+)\s*=\s*\w+\s*\{/g,'$1 = {').replace(/\b(blockoverride|block)\s+"([^"]+)"\s*\{/g,'$1_$2 = {'));
const walk=n=>[n,...(n.children||[]).flatMap(walk)],all=walk(tree),named=name=>all.find(n=>n.children?.some(c=>c.key==='name'&&c.value==='"'+name+'"'));
for(const name of ['WJ_ty_appointment_result_preview','WJ_ty_dismiss_pane','WJ_ty_peerage_draft','WJ_ty_censure_pane','WJ_ty_arrest_pane','WJ_ty_crime_pane','WJ_ty_official_pane','WJ_ty_military_6','WJ_ty_military_7','WJ_ty_royal_pane','WJ_ty_penalty_pane_14','WJ_ty_penalty_pane_15','WJ_ty_penalty_pane_16','WJ_ty_pardon_pane','WJ_ty_nine_pane','WJ_ty_succession_pane_17','WJ_ty_route_terms'])assert(walk(named(name)).some(n=>n.key==='WJ_ty_opinion_consequences'),name+' has visible effect rows');
const type=all.find(n=>n.key==='WJ_ty_opinion_consequences'&&n.children?.some(c=>c.key==='text'));assert(one(type,'text').value.includes('.BuildTooltip('));assert(!JSON.stringify(type).includes('.Execute('));
console.log('PASS opinion previews: named author/direction, native existing values, self/failure guards, family scope, retirement/swap exclusions, no authority double-charge, description-only GUI and all affected consequence regions. Native rendering/elapsed decay remain pending.');

{const w=preview(3,1,true);w.operator.vars.wj_ty_office=2;assert.equal(lines(w)[0].value,25,"ordinary direct emperor appointment retains gratitude");}
