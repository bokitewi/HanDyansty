'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {parse, byName, one, runner} = require('./helpers/ck3_effect_harness');
const base = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(base,p),'utf8');
const effects = byName(parse(read('common/scripted_effects/WJ_abdication_effects.txt')));
Object.assign(effects,byName(parse(read('common/scripted_effects/WJ_pq_effects.txt'))));
const successionEffects=byName(parse(read('common/scripted_effects/WJ_ty_official_matters_effects.txt')));
for(const k of ['WJ_ty_succession_clear','WJ_ty_succession_completed'])effects[k]=successionEffects[k];
const successionTriggers={...byName(parse(read('common/scripted_triggers/WJ_ty_official_matters_triggers.txt'))),...byName(parse(read('common/scripted_triggers/WJ_qin_succession_triggers.txt')))};
const events = byName(parse(read('events/WJ_abdication_events.txt')));
const all = n => [n,...(n.children||[]).flatMap(all)];
const values=byName(parse(read('common/script_values/WJ_ty_new_matters_values.txt')));
const engine = runner({effects,triggers:{},values,onEffect(n,ctx,scopes){
 if(n.key==='trigger_event'){scopes.next=n.value||n.children.find(x=>x.key==='id').value;scopes.days=Number(n.children?.find(x=>x.key==='days')?.value||0);return true;}
 if(n.key==='WJ_ab_transfer'){assert.equal(ctx.vars.wj_ab_transferred,undefined);engine.run('WJ_ab_reward',ctx,scopes);ctx.vars.wj_ab_transferred=true;scopes.next='placement';return true;}
 if(n.key==='add_legitimacy'){ctx.reward=engine.number(n,ctx,scopes);return true;}
 if(n.key==='send_interface_toast')return true;
 if(n.key==='remove_character_modifier'){ctx.modifiers=(ctx.modifiers||[]).filter(m=>m!==n.value);return true;}
 if(n.key==='clear_variable_list'){delete (ctx.lists||{})[n.value];return true;}
 return false;
}});
function option(event,name,ctx,scopes){
 const o=events[event].children.find(n=>n.key==='option'&&n.children.some(f=>f.key==='name'&&f.value===name));
 assert.ok(o,event+' '+name);
 engine.execute(o.children.filter(n=>!['name','trigger','ai_chance'].includes(n.key)),ctx,scopes);
}
// Execute actual offer/decline/remonstration branches. Native transfers are not emulated.
for(const [declines,early,reward] of [[0,true,-1000],[1,true,1000],[2,false,3000],[3,false,4000]]){
 const ctx={vars:{wj_ab_round:1,wj_ab_declines:0,wj_ab_penalty:0}},s={};
 for(let i=0;i<declines;i++){
  option('WJ_ab.1','WJ_ab.decline',ctx,s);
  assert.equal(s.days,i<2?10:0);
 }
 if(declines===3)option('WJ_ab.3','WJ_ab.final_accept',ctx,s);
 else{
  option('WJ_ab.1','WJ_ab.accept',ctx,s);
  if(early){assert.equal(s.next,'WJ_ab.2');option('WJ_ab.2','WJ_ab.insist',ctx,s);}
 }
 assert.equal(ctx.reward,reward);
 assert.equal(ctx.vars.wj_ab_declines,declines);
 const preview=early?'WJ_ab_early_reward_preview':'WJ_ab_reward_before_penalty';
 assert.equal(engine.resolve(preview,ctx,s),reward,'acceptance tooltip and final settlement agree');
}
const c={vars:{wj_ab_round:1,wj_ab_declines:0,wj_ab_penalty:0}},s={};
option('WJ_ab.1','WJ_ab.accept',c,s);option('WJ_ab.2','WJ_ab.accept_advice',c,s);
assert.equal(c.vars.wj_ab_round,2);assert.equal(c.vars.wj_ab_declines,1);assert.equal(c.reward,undefined);
assert.equal(s.days,10);
const advice=events['WJ_ab.2'].children.find(n=>n.key==='option'&&one(n,'name').value==='WJ_ab.accept_advice');
assert.deepEqual(advice.children.filter(n=>n.key==='custom_tooltip').map(n=>n.value),['WJ_ab.decline_tt','WJ_ab.decline_wait_tt']);
const loc=read('localization/simp_chinese/events/WJ_abdication_l_simp_chinese.yml');
assert.equal(one(one(events['WJ_ab.2'].children.find(n=>n.key==='option'&&one(n,'name').value==='WJ_ab.insist'),'show_as_tooltip'),'add_legitimacy').value,'WJ_ab_early_reward_preview');
assert.equal(one(one(advice,'show_as_tooltip'),'add_legitimacy').value,'WJ_ab_refusal_legitimacy');
assert.doesNotMatch(read('localization/simp_chinese/WJ_qin_succession_l_simp_chinese.yml'),/WJ_qin_succession_law_effects:.*9999/);
console.log('PASS four signed accession predictions, actual refusal timing, and succession law copy.');
const oldEmperor={vars:{wj_ab_successor:true},modifiers:['WJ_ab_protection','unrelated']};
const active={vars:{wj_ab_emperor:oldEmperor,wj_ab_ticket:7,wj_ab_round:2,wj_ab_declines:1,wj_ab_penalty:0},lists:{}};
oldEmperor.vars.wj_ab_successor=active;
engine.run('WJ_ab_abort',active,{wj_ab_ticket:6});assert.equal(active.vars.wj_ab_round,2);
engine.run('WJ_ab_abort',active,{wj_ab_ticket:7});
assert.deepEqual(oldEmperor.modifiers,['unrelated']);assert.equal(oldEmperor.vars.wj_ab_successor,undefined);
assert.equal(active.vars.wj_ab_emperor,undefined);assert.equal(active.vars.wj_ab_declines,undefined);assert.equal(active.vars.wj_ab_ticket,7);
// Division is not a veto; final transfer uses the two cached participants only.
const abTriggers={...successionTriggers,...byName(parse(read('common/scripted_triggers/WJ_abdication_triggers.txt')))};
// Historical callers enqueue the same ritual; native transfer is a boundary stub here.
// Exercise every dispatch branch, interruptions and stale/replayed tickets against production code.
let historyEngine, handovers=0;
historyEngine=runner({effects:{...effects,...byName(parse(read('common/scripted_effects/WJ_real_fief_effects.txt')))},triggers:abTriggers,values,primitives:{
 game_start_date:(_,scopes,node)=>scopes.start===node.value, always:(c,s,n)=>n.value==='yes'
},onEffect(n,c,s,p){
 if(n.key==='trigger_event'){(c.events||=[]).push(n.value);return true;}
 if(n.key==='switch'){
  const branch=n.children.find(x=>x.key===historyEngine.resolve(one(n,'trigger').value,c,s,p));
  if(branch)historyEngine.execute(branch.children,c,s,p);return true;
 }
 if(n.key.endsWith('_after_ritual')){handovers++;c.titles=[c.vars.wj_ab_throne];c.vars.wj_ab_throne.holder=c;return true;}
 if(n.key==='add_legitimacy'){c.reward=(c.reward||0)+historyEngine.number(n,c,s,p);return true;}
 if(n.key==='hd_asp_complete_effect'){c.completed=true;return true;}
 if(n.key==='send_interface_toast'){c.toasts=(c.toasts||0)+1;return true;}
 if(['WJ_cx_abolish','set_primary_title_to','add_realm_law','hd_asp_notify_effect'].includes(n.key))return true;
 if(n.key==='clear_variable_list')return true;
 if(n.key==='remove_character_modifier'){c.protected=false;return true;}
}});
const historyBranches=all(effects.WJ_ab_history_finish).find(n=>n.key==='switch').children.filter(n=>n.key!=='trigger');
// Verify the actual scenario callers, including the three parameterized aspiration events.
// Six legacy entry effects use scenario step IDs instead of the settlement name.
const settlementAliases={
 hd_466_x4_begin_effect:'hd_466_qi_effect', hd_528_gong_begin_effect:'hd_528_yuangong_effect',
 hd_550_g1_begin_effect:'hd_550_qi_effect', hd_550_c3_begin_effect:'hd_550_chen_effect',
 hd_550_z1_begin_effect:'hd_550_zhou_effect', hd_580_s5_begin_effect:'hd_580_sui_effect'
};
const starts=new Map(), handlers=new Map(), aspirationTitles=[];
for(const dir of ['common/scripted_effects','events']){
 for(const file of fs.readdirSync(path.join(base,dir),{recursive:true})){
  if(!file.endsWith('.txt'))continue;
  const source=read(path.join(dir,file));
  if(!/WJ_ab_history_begin|_after_ritual|hd_asp_shanrang_effect/.test(source))continue;
  for(const definition of parse(source).children){
   if(dir==='common/scripted_effects'&&definition.key.endsWith('_after_ritual')){
    assert(!handlers.has(definition.key),'Duplicate handover effect '+definition.key);
    handlers.set(definition.key,definition);
   }
   for(const call of all(definition).slice(1)){
    if(call.key==='hd_asp_shanrang_effect')aspirationTitles.push(one(call,'TITLE_NAME').value);
    if(call.key!=='WJ_ab_history_begin')continue;
    const kind=one(call,'KIND').value, throne=one(call,'THRONE').value;
    assert(kind&&throne,file);
    const settlement=(settlementAliases[definition.key]??definition.key)+'_after_ritual';
    if(starts.has(kind))assert.deepEqual(starts.get(kind),{throne,settlement},'Conflicting route for '+kind);
    starts.set(kind,{throne,settlement});
   }
  }
 }
}
const template='asp_$TITLE_NAME$';
assert(starts.has(template)&&aspirationTitles.length,'Missing aspiration route');
for(const name of aspirationTitles)starts.set('asp_'+name,starts.get(template));
starts.delete(template);
assert.deepEqual(historyBranches.map(n=>n.key).sort(),Array.from(starts.keys(),k=>'flag:'+k).sort(),
 'Each historical request needs one dispatch branch and vice versa');
for(const branch of historyBranches){
 const calls=branch.children.filter(n=>n.key.endsWith('_after_ritual'));
 assert.equal(calls.length,1,branch.key);
 const call=calls[0];
 assert(handlers.get(call.key)?.children.length,'Missing settlement '+call.key);
 assert.equal(call.key,starts.get(branch.key.slice(5)).settlement,'Wrong settlement for '+branch.key);
 if(branch.key.startsWith('flag:asp_')){
  assert.equal(one(call,'TITLE_NAME').value,branch.key.slice('flag:asp_'.length));
 }else assert.equal(call.value,'yes',branch.key);
}
for(const branch of historyBranches)for(const interruption of ['none','departed','old_dead','throne_changed','stale']){
 const old={vars:{},is_alive:true,protected:true},throne={holder:old};
 const otherThrone={holder:{}};
 const local=starts.get(branch.key.slice(5)).throne!=='title:h_china';
 const c={vars:{},is_alive:true,titles:[],'title:h_china':local?otherThrone:throne};c.top_liege=c;
 const s={root:c,wj_ab_ticket:7,start:'218.1.1'};handovers=0;
 historyEngine.run('WJ_ab_history_begin',c,s,{KIND:branch.key.slice(5),THRONE:throne});
 assert.deepEqual(c.events,['WJ_ab.5']);assert.equal(handovers,0);assert.equal(throne.holder,old);
 historyEngine.run('WJ_ab_history_begin',c,s,{KIND:'caopi',THRONE:throne});
 assert.equal(c.events.length,1,'duplicate request must not queue another ceremony');
 Object.assign(c.vars,{wj_ab_emperor:old,wj_ab_throne:throne,wj_ab_ticket:7,wj_ab_declines:3,wj_ab_penalty:0});
 old.vars.wj_ab_successor=c;
 if(interruption==='departed')c.top_liege={};
 if(interruption==='old_dead')old.is_alive=false;
 if(interruption==='throne_changed')throne.holder={};
 if(interruption==='stale')s.wj_ab_ticket=6;
 historyEngine.run('WJ_ab_transfer',c,s);
 assert.equal(handovers,interruption==='none'?1:0);
 assert.equal(c.reward,interruption==='none'?4000:undefined);
 if(interruption!=='stale')assert.equal(c.vars.wj_ab_history,undefined);
 historyEngine.run('WJ_ab_transfer',c,s);
 assert.equal(handovers,interruption==='none'?1:0,'replaying cannot transfer twice');
 assert.equal(c.reward,interruption==='none'?4000:undefined,'replaying cannot reward twice');
 assert.equal(c.toasts,interruption==='none'?1:undefined,'one settlement toast only');
 if(local)assert.notEqual(otherThrone.holder,c,'local historical handover must not seize the hegemony');
}
console.log('PASS: '+historyBranches.length+' historical routes, linked settlements, interruptions and replay protection.');
const commonUsurp=byName(parse(read('common/scripted_effects/hd_court_usurp_effects.txt'))).hd_court_usurp_common_effect;
const oldCap=commonUsurp.children.find(n=>n.key==='if'&&n.children.some(x=>x.key==='add_legitimacy'));
const capEngine=runner({effects:{},triggers:{},values:{legitimacy_level_2:200}});
assert(capEngine.check(one(oldCap,'limit').children,{vars:{},legitimacy:900},{},{LEVEL:'2'}),'ceremonial ruler keeps its original cap');
assert(!capEngine.check(one(oldCap,'limit').children,{vars:{wj_ab_history:'flag:caopi'},legitimacy:900},{},{LEVEL:'2'}),'formal handover must not apply the old cap');
const emptyHan={tier:5,counties:false,vars:{},is_noble_family_title:false,is_landless_type_title:false,tgp_is_minister_title:false};
let phaseEngine, nativeTransfers=0;
phaseEngine=runner({effects,triggers:{...successionTriggers,...byName(parse(read('common/scripted_triggers/zz_WJ_chinese_coronation_triggers.txt'))),...abTriggers,...byName(parse(read('common/scripted_triggers/WJ_regent_petition_triggers.txt')))},values,primitives:{
 any_de_jure_county:ctx=>!!ctx.counties,
 game_start_date:(_,scopes,node)=>scopes.start===node.value,
 this:(ctx,s,n)=>n.op==='!='?ctx!==phaseEngine.resolve(n.value,ctx,s):ctx===(n.value==='title:e_han'?emptyHan:phaseEngine.resolve(n.value,ctx,s)),
 is_landed:(ctx,s,n)=>!!ctx.is_landed===(n.value==='yes'),
 always:(ctx,s,n)=>n.value==='yes',
 situation_current_phase:(ctx,scopes,n)=>ctx.phase===n.value,
 custom_description:(ctx,scopes,n)=>phaseEngine.check(n.children.filter(x=>x.key!=='text'),ctx,scopes),
 has_ach_dlc_trigger:(ctx,s,n)=>ctx.dlc===(n.value==='yes'),
 has_game_rule:(ctx,s,n)=>ctx.rules.includes(n.value),
 has_diarchy_type:(ctx,s,n)=>ctx.diarchy===n.value,
 diarchy_swing:(ctx,s,n)=>(ctx.diarchy_swing||0)>=Number(n.value),
},onEffect(n,ctx){
 if(n.key==='remove_character_modifier'){ctx.modifiers=(ctx.modifiers||[]).filter(m=>m!==n.value);return true;}
 if(n.key==='clear_variable_list'){delete (ctx.lists||{})[n.value];return true;}
 if(n.key==='create_title_and_vassal_change'){nativeTransfers++;return true;}
 if(['WJ_ty_succession_context','WJ_ty_succession_notice'].includes(n.key))return true;
 return false;
}});
const hegemony={tier:6,vars:{},is_landless_type_title:true};
const previous={is_alive:true,is_ai:true,governmentFlags:[],is_landed:false,vars:{wj_ab_successor:true},titles:[hegemony],modifiers:['WJ_ab_protection','unrelated']};
const pending={is_alive:true,is_adult:true,is_ai:false,is_imprisoned:false,governmentFlags:['government_is_celestial'],dlc:true,rules:[],top_liege:previous,'title:h_china':hegemony,titles:[{tier:5,vars:{wj_rf_rank:2}}],vars:{wj_ab_emperor:previous,wj_ab_throne:hegemony,wj_ab_ticket:7,wj_ab_round:3,wj_ab_declines:2,wj_ab_penalty:0}};
previous.vars.wj_ab_successor=pending;
previous['title:h_china']=hegemony;hegemony.holder=previous;
const chancellery={holder:pending};
pending['title:e_WJ_minister_cheng_xiang']=chancellery;
pending.titles=[chancellery];
pending.flags=['wj_ty_nine_received'];
Object.assign(pending.vars,{wj_ty_succ_kind:2,wj_ty_succ_crown:hegemony,wj_ty_succ_emperor:previous});
for(const phase of ['stability','stability_expansion','stability_advancement','instability_conquest','instability','hd_recovery','hd_collapse','chaos','hd_standoff']){
 pending['situation:dynastic_cycle']={phase:'situation_dynastic_cycle_phase_'+phase};
 assert.equal(phaseEngine.check(abTriggers.WJ_ab_flow_valid.children,pending,{wj_ab_ticket:7}),true);
 assert.equal(phaseEngine.check(abTriggers.WJ_ab_transfer_valid.children,pending,{wj_ab_ticket:7}),true);
 const settled={is_alive:true,'title:h_china':hegemony,'situation:dynastic_cycle':{phase:'situation_dynastic_cycle_phase_'+phase},vars:{wj_ab_emperor:previous,wj_ab_ticket:7,wj_ab_transferred:true,wj_ab_placement:true,wj_ab_throne:hegemony,wj_ty_succ_kind:2,wj_ty_succ_crown:hegemony,wj_ty_succ_emperor:previous}};hegemony.holder=settled;
 assert.equal(phaseEngine.check(abTriggers.WJ_ab_flow_valid.children,settled,{wj_ab_ticket:7}),true);
 phaseEngine.run('WJ_ab_transfer',settled,{wj_ab_ticket:7});
 assert.equal(settled.vars.wj_ab_placement,true);assert.equal(nativeTransfers,0);hegemony.holder=previous;
}
const entry={...pending,vars:{}};
assert.equal(abTriggers.WJ_ab_player_test.children[0].value,'no','release disables player exemption');
abTriggers.WJ_ab_player_test.children[0].value='yes'; // Only the fixture tests the dormant bypass.
entry.top_liege.puppeteer=entry;
assert(!phaseEngine.check(abTriggers.WJ_ab_can_start.children,entry,{}),'the independent decision cannot serve a hegemon');
abTriggers.WJ_ab_player_test.children[0].value='no';
assert(!phaseEngine.check(abTriggers.WJ_ab_can_start.children,entry,{}));
Object.assign(previous,{diarchy:'grand_secretariat',diarchy_swing:80,diarch:entry,puppeteer:entry});
assert(!phaseEngine.check(abTriggers.WJ_ab_can_start.children,entry,{}),'even controlling the hegemon cannot open this decision');
previous.diarchy_swing=79;assert(!phaseEngine.check(abTriggers.WJ_ab_can_start.children,entry,{}));
abTriggers.WJ_ab_player_test.children[0].value='yes';
for(const change of [{is_ai:true},{dlc:false},{rules:['coronation_laws_off']},{titles:[]},{top_liege:entry},{vars:{wj_peer_target:previous}}])assert(!phaseEngine.check(abTriggers.WJ_ab_can_start.children,{...entry,...change},{}));
// If the court actually changed during the ten-day gaps, abort without transfer/reward.
for(const departed of [false,true]){
 const old={...previous,vars:{wj_ab_successor:true},modifiers:['WJ_ab_protection','unrelated'],titles:departed?[hegemony]:[]};
 const applicant={...pending,top_liege:departed?{}:old,vars:{...pending.vars,wj_ab_emperor:old}};
 old.vars.wj_ab_successor=applicant;
 phaseEngine.run('WJ_ab_transfer',applicant,{wj_ab_ticket:7});
 assert.equal(applicant.vars.wj_ab_emperor,undefined);assert.equal(applicant.vars.wj_ab_declines,undefined);
 assert.deepEqual(old.modifiers,['unrelated']);assert.equal(nativeTransfers,0);
}
const transfer=[...all(effects.WJ_ab_transfer),...all(effects.WJ_ab_transfer_court),...all(effects.WJ_ab_prepare_placement)];
assert.ok(transfer.some(n=>n.key==='change_title_holder_include_vassals'));
assert.ok(!transfer.some(n=>['every_courtier','move_to_pool','add_courtier'].includes(n.key)));
assert.ok(transfer.some(n=>n.key==='WJ_rf_dissolve_title'));
const fiefDissolve=one(parse(read('common/scripted_effects/WJ_real_fief_effects.txt')),'WJ_rf_dissolve_title');
assert.equal(one(one(fiefDissolve,'if'),'WJ_rf_restore_destroyed_fief').value,'yes');
assert.ok(transfer.filter(n=>n.key==='destroy_title').every(n=>n.value!=='yes'));
assert.ok(transfer.some(n=>n.key==='trigger_event'&&n.value==='WJ_ab.4'));
assert.ok(transfer.some(n=>n.key==='is_noble_family_title'&&n.value==='no'));
// main's landless hegemony is an explicit exception; titular offices/family remain excluded.
const donorBlock=[...all(effects.WJ_ab_transfer),...all(effects.WJ_ab_transfer_court),...all(effects.WJ_ab_prepare_placement)].find(n=>n.key==='scope:wj_ab_old_emperor'&&n.children?.some(x=>x.key==='every_held_title'));
const titleCollector=one(donorBlock,'every_held_title'),collectorLimit=one(titleCollector,'limit');
for(const [t,want]of [[hegemony,true],[emptyHan,false],[{is_landless_type_title:false,is_noble_family_title:false,tgp_is_minister_title:false,vars:{}},true],[{is_landless_type_title:true,is_noble_family_title:false,tgp_is_minister_title:true,vars:{}},false],[{is_landless_type_title:false,is_noble_family_title:true,tgp_is_minister_title:false,vars:{}},false],[{is_landless_type_title:false,is_noble_family_title:false,tgp_is_minister_title:false,vars:{SanGong_DongGong_title:true}},false]])assert.equal(phaseEngine.check(collectorLimit.children,t,{wj_ab_throne:hegemony}),want);
emptyHan.counties=true;assert(phaseEngine.check(collectorLimit.children,emptyHan,{wj_ab_throne:hegemony}));emptyHan.counties=false;
assert(transfer.some(n=>n.key==='hd_court_release_effect'));
assert(transfer.findIndex(n=>n.key==='hd_court_release_effect')<transfer.findIndex(n=>n.key==='resolve_title_and_vassal_change'));
assert(!all(abTriggers).some(n=>n.key==='hd_cycle_is_divided_trigger'||n.key==='situation_current_phase'));
// Production context triggers: territorial court wins over a concurrent ministry.
const triggers={...byName(parse(read('common/scripted_triggers/zz_WJ_chinese_coronation_triggers.txt'))),...byName(parse(read('common/scripted_triggers/WJ_court_context_triggers.txt')))};
const ce=runner({effects:{},triggers,values:{},primitives:{
 tgp_is_any_minister:ctx=>!!ctx.minister,
 WJ_name_baron_trigger:ctx=>!!ctx.baron,
 has_realm_law:(ctx,s,n)=>!!ctx.laws?.includes(n.value),
 any_de_jure_county:ctx=>!!ctx.counties
}});
const title=(tier,extra={})=>({tier,is_noble_family_title:false,tgp_is_minister_title:false,is_landless_type_title:false,counties:true,vars:{},...extra});
const person=(titles,extra={})=>({titles,primary_title:titles[0],vars:{},laws:[],governmentFlags:['government_is_celestial'],is_alive:true,is_landed:true,is_independent_ruler:false,highest_held_title_tier:Math.max(...titles.map(t=>t.tier)),...extra});
const crownedKing=person([title(5)],{is_independent_ruler:true,vars:{wj_cr_independent_king:true}});
for(const [p,want] of [
 [person([title(5)],{is_independent_ruler:true,minister:true}),'emperor'],
 [person([title(5)],{minister:true}),'king'],
 [person([title(4,{vars:{wj_rf_rank:1}})],{minister:true}),'duke'],
 [person([title(2),title(4,{vars:{wj_rf_rank:1}})],{minister:true}),'duke'],
 [person([title(5,{tgp_is_minister_title:true,is_landless_type_title:true})],{minister:true}),'ministry'],
 [person([title(4)],{is_independent_ruler:true}),'state'],
 [crownedKing,'king'],
 [person([title(4,{vars:{wj_cr_hereditary_king:true}})],{is_independent_ruler:true,minister:true}),'ministry'],
 [person([title(4)],{is_independent_ruler:true,laws:['crowned_king']}),'state'],
 [person([title(4)],{laws:['crowned_king']}),'state'],
 [person([title(4,{counties:false})],{is_independent_ruler:true,laws:['crowned_king']}),'state'],
 [person([title(3)]),'prefecture'],[person([title(2)]),'county']
]){
 const found=['emperor','king','duke','ministry','state','prefecture','county'].filter(k=>ce.check([{key:'WJ_cp_'+k,value:'yes'}],p,{}));
 assert.deepEqual(found,[want]);assert.equal(ce.check([{key:'WJ_cp_private_palace_allowed',value:'yes'}],p,{}),['emperor','king','duke'].includes(want));
}
const ordinary=byName(parse(read('common/court_positions/types/00_court_positions.txt')));
const celestial=byName(parse(read('common/court_positions/types/00_celestial_court_positions.txt')));
const positionDefinitions=[...Object.values(ordinary),...Object.values(celestial)];
for(const role of ['grand_preceptor','grand_mentor','grand_guardian']){
 const p=celestial[role+'_court_position'];
 assert.equal(one(p,'minimum_rank').value,'empire');
 for(const field of ['is_shown','valid_position'])assert.equal(ce.check(one(p,field).children,crownedKing,{}),true,'imperial-tier kings retain the existing king-court borrowed slots');
}
const courtLoc=Object.fromEntries([...read('localization/simp_chinese/custom_localization/WJ_court_context_l_simp_chinese.yml').matchAll(/^[ \t]*(\w+):\d*[ \t]+"((?:\\.|[^"\\\r\n])*)"[ \t]*(?:#.*)?\r?$/gm)].map(m=>[m[1],m[2]]));
const roles=['court_physician','travel_leader','antiquarian','seneschal','court_tutor','wet_nurse','chief_eunuch','master_of_horse','master_of_hunt','court_gardener','chronicler','court_champion','royal_architect','court_poet','court_musician','cupbearer','food_taster','bodyguard','court_artificer','grand_preceptor','grand_mentor','grand_guardian'];
const layers=['emperor','king','duke','ministry','state','prefecture','county','house'];
const boundNames=positionDefinitions.flatMap(p=>p.children.filter(n=>n.key==='court_position_asset').map(n=>n.children.find(c=>c.key==='localization_key')?.value).filter(k=>k?.startsWith('WJ_CP_')));
assert.deepEqual(boundNames.slice().sort(),[...roles.flatMap(r=>layers.map(l=>'WJ_CP_'+r+'_'+l)), 'WJ_CP_minister_bureaucrat_ministry'].sort());
const clerkAssets=celestial.minister_bureaucrat_court_position.children.filter(n=>n.key==='court_position_asset');
assert.equal(one(clerkAssets[0],'localization_key').value,'WJ_CP_minister_bureaucrat_ministry');
assert.equal(ce.check(one(clerkAssets[0],'trigger').children,person([title(5,{tgp_is_minister_title:true,is_landless_type_title:true})],{minister:true}),{}),true);
assert.equal(ce.check(one(clerkAssets[0],'trigger').children,crownedKing,{}),false);
assert.ok(!clerkAssets.at(-1).children.some(n=>n.key==='trigger'));
for(const key of boundNames){assert.ok(courtLoc[key],key);assert.ok(!courtLoc[key].includes('ROOT'),key);assert.ok(courtLoc[key+'_desc'],key+'_desc');}
assert.ok(!fs.existsSync(path.join(base,'common/customizable_localization/WJ_court_context_names.txt')));
assert.ok(one(one(triggers.WJ_cp_duke,'any_held_title'),'has_variable').value==='wj_rf_rank');
for(const role of ['chief_eunuch','cupbearer','royal_architect','food_taster']){
 const p=ordinary[role+'_court_position'];
 for(const field of ['is_shown','valid_position'])assert.ok(p.children.find(n=>n.key===field).children.some(n=>n.key==='WJ_cp_private_palace_allowed'));
}
const gui=read('gui/interaction_court_task.gui');assert.ok(!gui.includes('[CourtPositionType.GetName]'));assert.ok(gui.includes('CalcTriggeredNameNoTooltip'));
const employerRule='ObjectsEqual( CharacterInteractionConfirmationWindow.GetPuppetOrActor.GetLiege.Self, CharacterInteractionConfirmationWindow.GetRecipient.Self )';
assert.ok(gui.includes(employerRule));assert.ok(read('localization/simp_chinese/custom_localization/WJ_court_context_l_simp_chinese.yml').includes(employerRule));
// Native request uses the actor's liege; a grant to a landless candidate has no recipient liege.
const employer=(actor,recipient)=>actor.liege===recipient?recipient:actor;
const courtOwner={},requester={liege:courtOwner},courtier={liege:courtOwner},poolCandidate={};
assert.equal(employer(requester,courtOwner),courtOwner);assert.equal(employer(courtOwner,courtier),courtOwner);assert.equal(employer(courtOwner,poolCandidate),courtOwner);
const peers=byName(parse(read('events/WJ_peerage_events.txt')));
for(const id of ['WJ_peer.010','WJ_peer.011']){
 const cancel=peers[id].children.find(n=>n.key==='option'&&n.children.some(f=>f.key==='name'&&f.value==='WJ_peer_cancel'));
 assert.ok(all(cancel).some(n=>n.key==='has_variable'&&n.value==='wj_ab_placement'));
}
const cr=byName(parse(read('events/WJ_chinese_coronation_events.txt')));
for(const [id,event] of Object.entries(cr))if(event.children)assert.ok(Number(id.split('.').at(-1))>0,'Illegal zero event ID '+id);
assert.ok(!all(cr['WJ_cr.3']).some(n=>n.key==='set_variable'&&n.children?.some(c=>c.value==='diplomacy_oath_1')));
const crEffects=byName(parse(read('common/scripted_effects/WJ_chinese_coronation_effects.txt')));
const miaoshiEffects=byName(parse(read('common/scripted_effects/WJ_tianjia_miaoshi_effects.txt')));
const miaoshiValues=byName(parse(read('common/script_values/WJ_tianjia_miaoshi_values.txt')));
const paid=all(crEffects.WJ_cr_complete);
assert.ok(paid.some(n=>n.key==='has_variable'&&n.value==='wj_cr_paid'));
assert.ok(paid.some(n=>n.key==='set_variable'&&n.value==='wj_cr_paid'));
const maximum=20+Number(all(cr['WJ_cr.1']).find(n=>n.key==='add').value)+Number(all(cr['WJ_cr.2']).find(n=>n.key==='add').value)+Number(all(cr['WJ_cr.3']).find(n=>n.key==='add').value);
assert.equal(maximum,60);
const naming=byName(parse(read('common/scripted_triggers/10_tgp_triggers.txt')));
assert.ok(all(naming.hd_chinese_naming_eligible_trigger).some(n=>n.key==='has_variable'&&n.value==='wj_cr_allow_naming'));
// Execute actual settlement, decision and title inheritance; only native primitives are fixtures.
const crownTriggers={...Object.fromEntries(['hd_chinese_naming_eligible_trigger','tgp_use_chinese_naming_trigger','tgp_chinese_naming_tier_trigger'].map(k=>[k,naming[k]])),...byName(parse(read('common/scripted_triggers/zz_WJ_chinese_coronation_triggers.txt')))};
const fiefEffects=byName(parse(read('common/scripted_effects/WJ_real_fief_effects.txt')));
const innerEmperor=byName(parse(read('common/scripted_triggers/WJ_inner_court_triggers.txt'))).WJ_inner_emperor_trigger;
const qinLaw=byName(parse(read('common/scripted_effects/WJ_qin_succession_effects.txt'))).WJ_qin_ensure_law;
const crownEngine=runner({effects:{...crEffects,...miaoshiEffects,WJ_qin_ensure_law:qinLaw,WJ_rf_king_became_emperor:fiefEffects.WJ_rf_king_became_emperor},
 triggers:{...crownTriggers,...byName(parse(read('common/scripted_triggers/WJ_regional_flavour_triggers.txt'))),WJ_inner_emperor_trigger:innerEmperor,WJ_qin_hegemony_male_only:successionTriggers.WJ_qin_hegemony_male_only},values:miaoshiValues,primitives:{
 game_start_date:(ctx,s,n)=>s.start===n.value,
 has_government:(ctx,s,n)=>ctx.government===n.value,
 has_activity_type:(ctx,s,n)=>ctx.kind===n.value,
 has_current_phase:(ctx,s,n)=>ctx.phase===n.value,
 has_treasury:(ctx,s,n)=>ctx.hasTreasury===(n.value==='yes'),
 always:(ctx,s,n)=>n.value==='yes',
 any_character_situation:()=>false,
 has_ach_dlc_trigger:ctx=>ctx.dlc!==false,
 has_game_rule:(ctx,s,n)=>!!ctx.rules?.includes(n.value),
 has_realm_law:(ctx,s,n)=>!!ctx.laws?.includes(n.value),
 trigger_if:(ctx,s,n)=>!crownEngine.check(n.children.find(c=>c.key==='limit').children,ctx,s)||crownEngine.check(n.children.filter(c=>c.key!=='limit'),ctx,s),
 any_de_jure_county:ctx=>!!ctx.counties,
 has_activity_option:(ctx,s,n)=>ctx.options?.includes(one(n,'option').value),
 is_current_phase_active:(ctx,s,n)=>!!ctx.phaseActive===(n.value==='yes'),
 has_attending_activity_guests:(ctx,s,n)=>!!ctx.guests===(n.value==='yes')
},onEffect(n,ctx,scopes){
 if(n.key==='add_realm_law_skip_effects'){ctx.laws.push(n.value);return true;}
 if(n.key==='remove_treasury_or_gold'){ctx[ctx.hasTreasury?'treasury':'gold']-=Number(n.value);return true;}
 if(['add_prestige','add_stress','add_diplomacy_lifestyle_xp'].includes(n.key)){ctx[n.key]=(ctx[n.key]||0)+Number(n.value);return true;}
 if(n.key==='send_interface_toast'){(ctx.toasts||=[]).push(one(n,'title').value);return true;}
 if(n.key==='activity_setup_special_type_progression_effect'){ctx.vars.activity_special_type_progression=0;return true;}
 if(n.key==='coronation_chosen_oath_setup_effect'){
  const key=one(n,'VAR').value;
  assert(['diplomacy_oath_1','stewardship_oath_1'].includes(key));
  assert.equal(Number(one(n,'TIME').value),key==='diplomacy_oath_1'?7300:18250);
  ctx.vars[key]=0;scopes.activity.vars[key]=0;(ctx.oathSetups||=[]).push(key);return true;
 }
 if(n.key==='progress_activity_phase_after'){ctx.waitDays=Number(n.children[0].value)*(n.children[0].key==='weeks'?7:1);return true;}
 if(n.key==='every_attending_character'){assert.equal(ctx.guests,false);return true;}
 if(n.key==='add_realm_law'){ctx.laws=[n.value];(ctx.lawWrites||=[]).push(n.value);return true;}
 if(n.key==='add_character_flag'){(ctx.flags||=[]).push(n.value);return true;}
 if(n.key==='clear_variable_list'){delete (ctx.lists||{})[n.value];return true;}
 if(n.key==='set_definitive_form'){ctx.definitive=n.value;return true;}
 if(n.key==='set_title_name_dynamic'){ctx.name=scopes.root.vars.new_realm_title_name||scopes.enteredName;return true;}
 if(n.key==='trigger_event'){(ctx.queued||=[]).push(n.value||n.children.find(c=>c.key==='id').value);return true;}
 if(['coronation_disburse_rewards_effect','coronation_upgrade_oath_value_effect','WJ_mr_end_request','WJ_mr_clear_rank','WJ_title_style_reconcile','create_artifact_dynastic_imperial_seal_effect'].includes(n.key)){(ctx.calls||=[]).push(n.key);return true;}
 return false;
}});
function monarch(tier=4){const primary=title(tier),ruler={is_tributary:false,government:'celestial_government',vars:{hide_make_primary_title:1},titles:[primary],primary_title:primary,governmentFlags:['government_is_celestial'],is_alive:true,is_landed:true,is_independent_ruler:true,is_ai:false,is_incapable:false,is_imprisoned:false,highest_held_title_tier:tier,sub_realm_size:100,laws:['uncrowned']};ruler.top_liege=ruler;return ruler;}
// Actual activity callbacks, before on_start has cached a title, then own phase events.
const activityType=byName(parse(read('common/activities/activity_types/WJ_chinese_coronation.txt'))).activity_wj_coronation;
const vanillaActivity=byName(parse(read('common/activities/activity_types/coronation.txt'))).activity_coronation;
// Native entry and legacy ongoing-save compatibility.
const nativeHostGuard=one(one(vanillaActivity,'is_valid'),'scope:host').children.find(n=>n.key==='trigger_if'&&n.children.some(c=>c.key==='WJ_cr_accession_ruler'));
assert(nativeHostGuard);
assert.equal(all(one(vanillaActivity,'on_complete')).filter(n=>n.key==='WJ_cr_complete').length,1);
for(const ai of [false,true])for(const tier of [4,5,6]){
 const host=monarch(tier);host.is_ai=ai;
 for(const key of ['is_shown','can_start'])assert.equal(crownEngine.check(one(activityType,key).children,host,{}),false);
 assert.equal(crownEngine.check(one(vanillaActivity,'can_start').children,host,{}),tier>=5);
 const activity={options:['WJ_cr_type_accession']};
 assert.equal(crownEngine.check([nativeHostGuard],host,{activity}),tier>=5);
 const foreign={...host,governmentFlags:[]};
 assert.equal(crownEngine.check(one(vanillaActivity,'can_start').children,foreign,{}),true);
 assert.equal(crownEngine.check([nativeHostGuard],foreign,{activity}),false);
 activity.options=['coronation_type_anointment'];
 assert.equal(crownEngine.check([nativeHostGuard],foreign,{activity}),true);
 assert.equal(crownEngine.check(one(activityType,'can_start').children,foreign,{}),false);
}
for(const change of [{is_independent_ruler:false},{dlc:false},{rules:['coronation_laws_off']},{laws:['crowned_emperor']},{primary_title:title(5,{tgp_is_minister_title:true})},{primary_title:title(5,{is_noble_family_title:true})}]){
 const host={...monarch(5),...change};
 assert.equal(crownEngine.check(one(vanillaActivity,'can_start').children,host,{}),false);
 for(const key of ['is_shown','can_start'])assert.equal(crownEngine.check(one(activityType,key).children,host,{}),false);
 assert.equal(crownEngine.check(one(activityType,'is_valid').children,{vars:{},phaseActive:false},{host,activity:{vars:{}}}),false);
}
assert.equal(one(activityType,'ai_check_interval').value,'6');
assert.equal(one(one(activityType,'ai_will_do'),'value').value,'1000');
for(const [category,choice]of [['special_type','WJ_cr_type_accession'],['ceremony_size','coronation_small_ceremony']])assert.equal(one(one(one(one(activityType,'options'),category),choice),'ai_will_do').children[0].value,'100');
for(const [file,width,height]of [
 ['gfx/interface/icons/activities/activity_wj_coronation.dds',80,80],
 ['gfx/interface/icons/activity_types/WJ_cr_type_accession_icon.dds',78,78],
 ['gfx/interface/illustrations/activity_types/WJ_cr_type_accession.dds',460,1100]
]){
 const data=fs.readFileSync(path.join(base,file));assert.equal(data.subarray(0,4).toString('ascii'),'DDS ');
 assert.equal(data.readUInt32LE(12),height);assert.equal(data.readUInt32LE(16),width);assert.equal(data.subarray(84,88).toString('ascii'),'DXT5');
}
assert.ok(read('localization/simp_chinese/events/WJ_chinese_coronation_l_simp_chinese.yml').includes('activity_wj_coronation:0 "践祚大典"'));
for(const phase of one(activityType,'phases').children){
 const icon=fs.readFileSync(path.join(base,'gfx/interface/icons/activity_phases',phase.key+'.dds'));
 assert.equal(icon.subarray(0,4).toString('ascii'),'DDS ');assert.ok(icon.length>128);
}
const eventLoc=[...read('localization/simp_chinese/events/WJ_chinese_coronation_l_simp_chinese.yml').matchAll(/^\s+([\w.]+):\d*\s+"(.*)"\s*$/gm)];
assert.equal(new Set(eventLoc.map(m=>m[1])).size,eventLoc.length);
const eventKeys=new Set(eventLoc.map(m=>m[1]));
for(const node of [...all(activityType),...all({children:Object.values(cr)})])if(['name','title','desc'].includes(node.key)&&node.value?.startsWith('WJ_cr'))assert.ok(eventKeys.has(node.value),'Missing localization '+node.value);
for(const [size,initial] of [['coronation_small_ceremony',0],['coronation_medium_ceremony',10],['coronation_large_ceremony',20]]){
 const host=monarch(5),activity={vars:{},phaseActive:false,guests:false,options:[size,'WJ_cr_type_accession']},scopes={root:host,host,activity};
 Object.assign(activity,{kind:activityType.key,activity_host:host});
 Object.assign(host,{involved_activity:activity,hasTreasury:initial>0,treasury:50,gold:50});
 assert.equal(crownEngine.check(one(activityType,'is_valid').children,activity,scopes),true);
 crownEngine.execute(one(activityType,'on_start').children,activity,scopes);
 assert.equal(activity.vars.wj_cr_title,host.primary_title);assert.equal(activity.vars.activity_special_type_progression,initial);
 assert.deepEqual(host.queued,['WJ_cr.6']);assert.ok(cr[host.queued[0]]);assert.deepEqual(host.laws,['uncrowned']);assert.equal(host.calls,undefined);
 for(const [i,phase] of one(activityType,'phases').children.entries()){
  assert.equal(one(phase,'location_source').value,'scripted');assert.ok(one(phase,'select_scripted_location'));
  crownEngine.execute(one(phase,'on_phase_active_activity').children,activity,scopes);
  assert.equal(activity.waitDays,[42,3,21][i]);assert.equal(host.queued.at(-1),'WJ_cr.'+(i+1));
  const event=cr['WJ_cr.'+(i+1)];assert.equal(one(event,'type').value,'activity_event');
  const option=event.children.find(n=>n.key==='option'&&one(n,'name').value===event.key+'.a');
  const canPick=()=>crownEngine.check(one(option,'trigger').children,host,scopes);
  assert(!canPick(),'The previous phase must not unlock '+event.key);
  activity.phase=phase.key;
  const nativePhase=one(vanillaActivity,'phases').children[i];
  const active={...activity,kind:vanillaActivity.key,phase:nativePhase.key};
  host.involved_activity=active;
  assert(!canPick(),'A different ceremony cannot use this event');
  assert(crownEngine.check(one(option,'trigger').children,host,{...scopes,activity:active}),nativePhase.key);
  host.involved_activity=activity;
  if(i===0){
   const payer=host.hasTreasury?'treasury':'gold';
   host[payer]=49;
   assert(!canPick(),'Insufficient funds');
   const free=event.children.find(n=>n.key==='option'&&one(n,'name').value==='WJ_cr.1.b');
   assert(crownEngine.check(one(free,'trigger').children,host,scopes),'Free ceremony remains available');
   host[payer]=50;
  }
  assert(canPick(),event.key);
  crownEngine.execute(option.children.filter(n=>!['name','trigger','show_as_unavailable','ai_chance'].includes(n.key)),host,scopes);
  assert(!canPick(),'Cannot repeat '+event.key);
 }
 assert.deepEqual([host.gold,host.treasury],host.hasTreasury?[50,0]:[0,50]);
 assert.deepEqual(host.toasts,['WJ_cr.1.a.result','WJ_cr.2.a.result','WJ_cr.3.a.result']);
 assert.deepEqual([host.add_prestige,host.add_stress,host.add_diplomacy_lifestyle_xp],[300,10,350]);
 assert.equal(activity.vars.activity_special_type_progression,initial+40);assert.equal(activity.vars.wj_cr_investiture_done,true);
 const saved=host.primary_title;host.primary_title=title(4);
 assert.equal(crownEngine.check(one(activityType,'is_valid').children,activity,scopes),false);host.primary_title=saved;
 crownEngine.execute(one(activityType,'on_invalidated').children,activity,scopes);
 assert.equal(host.queued.at(-1),'WJ_cr.5');assert.equal(host.vars.hide_make_primary_title,undefined);assert.equal(host.calls,undefined);
 assert.deepEqual(host.laws,['uncrowned']);assert.equal(host.vars.wj_cr_allow_naming,undefined);
}
for(const tier of [5,6]){
 const host=monarch(tier),activity={vars:{wj_cr_investiture_done:true,wj_cr_oath:1}},scopes={root:host,activity};
 assert.equal(crownEngine.check(naming.hd_chinese_naming_eligible_trigger.children,host,scopes),false);
 crownEngine.run('WJ_cr_complete',host,scopes);
 assert.deepEqual(host.laws,['crowned_emperor',...(tier===6?['male_only_law']:[]),'WJ_qin_succession_law']);
 assert.equal(host.vars.diplomacy_oath_1,0);assert.equal(host.vars.hide_make_primary_title,undefined);
 assert.equal(activity.vars.wj_cr_paid,true);assert.equal(host.vars.wj_cr_allow_naming,true);
 assert.equal(host.vars.Dengji_sub_realm_var,100);assert.equal(host.vars.SanGong_XiongZhu_var,150);
 assert.ok(host.queued.includes('tgp_dynastic_cycle.9000'));
 assert.equal(crownEngine.check(naming.hd_chinese_naming_eligible_trigger.children,host,scopes),true);
 crownEngine.run('WJ_cr_complete',host,scopes);
 assert.equal(host.calls.filter(k=>k==='coronation_disburse_rewards_effect').length,1);
 assert.deepEqual(host.oathSetups,['diplomacy_oath_1']);
}
assert.deepEqual(one(one(activityType,'options'),'special_type').children.map(n=>n.key),['WJ_cr_type_accession']);
for(const p of [monarch(),monarch(5),monarch(6)])assert.equal(crownEngine.check(one(activityType,'is_shown').children,p),false);
const cancelled=monarch();crownEngine.run('WJ_cr_cleanup',cancelled,{});
assert.equal(cancelled.vars.diplomacy_oath_1,undefined);assert.equal(cancelled.vars.wj_cr_allow_naming,undefined);
const incomplete=monarch();crownEngine.run('WJ_cr_complete',incomplete,{activity:{vars:{}},root:incomplete});assert.equal(incomplete.calls,undefined);assert.deepEqual(incomplete.laws,['uncrowned']);
// The removed kingdom decision and old imperial +/-1000 flow are replaced by
// tests/independent_kingship.cjs, which executes all three first-empire routes and inheritance.
const heirKing=monarch(5);
const imperialEngine=crownEngine;
function imperialRuler(){return monarch(5);}
// Independent imperial council: native seats, not the central court's unique office titles.
const councilNames=byName(parse(read('common/customizable_localization/WJ_council_names.txt'))),council=byName(parse(read('common/council_positions/00_council_positions.txt')));
const localEmperor=imperialRuler();
for(const [seat,label]of [['chancellor','WJ_council_independent_chancellor'],['steward','WJ_council_independent_steward'],['marshal','WJ_council_independent_marshal'],['spymaster','WJ_baiguan_label_sikong']]){
 const first=councilNames['WJ_CouncilName_'+seat].children.find(n=>n.key==='text'&&(!n.children.some(c=>c.key==='trigger')||imperialEngine.check(one(n,'trigger').children,localEmperor,{})));
 assert(imperialEngine.check(one(first,'trigger').children,localEmperor,{}));assert.equal(one(first,'localization_key').value,label);
 assert(!imperialEngine.check(one(first,'trigger').children,monarch(),{}));
}
const priestName=one(one(council.councillor_court_chaplain,'name'),'first_valid').children.find(n=>
 n.key==='triggered_desc'&&imperialEngine.check(one(n,'trigger').children,localEmperor));
assert.equal(one(priestName,'desc').value,'WJ_baiguan_label_taifu');
// The former direct grant is retired. The current ducal proposal is Han-only.
assert(!byName(parse(read('common/character_interactions/WJ_real_fief_interactions.txt'))).WJ_rf_grant);
const peerTriggers=byName(parse(read('common/scripted_triggers/WJ_ty_peerage_triggers.txt')));
const ducalEntry=byName(parse(read('common/scripted_guis/WJ_ty_peerage_guis.txt'))).WJ_ty_gui_peer_4;
for(const step of ['is_valid','effect'])assert(all(one(ducalEntry,step)).some(n=>n.key==='var:wj_ty_proposer'&&
 n.children?.some(c=>c.key==='WJ_ty_duke_candidate'&&c.value==='yes')),step);
const grantEngine=runner({effects:{},triggers:peerTriggers,values:{},primitives:{
 WJ_regency_high_office:c=>c.highOffice,WJ_regency_recorded_at_swing:(c,s,n)=>c.swing>=Number(one(n,'SWING').value),
 WJ_regency_recorded_fixed:c=>c.fixed,WJ_peer_valid:c=>c.peer,WJ_rf_has_fief:c=>c.fief
}});
const central=monarch(6);central.dynasty={};
const ducalCandidate={...monarch(),is_adult:true,is_male:true,highOffice:true,swing:80,fixed:true,peer:true,fief:false,
 dynasty:{},vars:{wj_peer_rank:1},'title:h_china':{holder:central},top_liege:central};
const eligible=c=>grantEngine.check(peerTriggers.WJ_ty_duke_candidate.children,c);
assert(eligible(ducalCandidate));
for(const change of [{top_liege:localEmperor},{swing:79},{fixed:false},{fief:true},{dynasty:central.dynasty}])
 assert(!eligible({...ducalCandidate,...change}),'Ineligible ducal proposal '+Object.keys(change)[0]);
// Local abdication uses the cached local throne; the hegemony is neither required nor released.
const localDuke={...person([title(4,{vars:{wj_rf_rank:1}})]),is_adult:true,is_ai:false,dlc:true,rules:[],top_liege:localEmperor,'title:h_china':hegemony};
localEmperor['title:h_china']=hegemony;localEmperor.primary_title.holder=localEmperor;
const independentDecision=byName(parse(read('common/decisions/WJ_abdication_decisions.txt'))).WJ_ab_decision;
assert(phaseEngine.check(one(independentDecision,'is_shown').children,localDuke,{}));
assert(!phaseEngine.check(one(independentDecision,'is_shown').children,entry,{}));
const beginGuard=effects.WJ_ab_begin.children[0];
assert(phaseEngine.check(one(beginGuard,'limit').children,localDuke,{root:localDuke}));
const beginThrone=beginGuard.children.filter(n=>n.key!=='limit').slice(0,2);
phaseEngine.execute(beginThrone,localDuke,{root:localDuke});
assert.equal(localDuke.vars.wj_ab_emperor,localEmperor);assert.equal(localDuke.vars.wj_ab_throne,localEmperor.primary_title);
delete localDuke.vars.wj_ab_emperor;localDuke.top_liege.puppeteer=localDuke;assert(phaseEngine.check(abTriggers.WJ_ab_can_start.children,localDuke,{}));
abTriggers.WJ_ab_player_test.children[0].value='no';assert(!phaseEngine.check(abTriggers.WJ_ab_can_start.children,localDuke,{}));
Object.assign(localEmperor,{diarchy:'regency',diarchy_swing:80,diarch:localDuke,puppeteer:localDuke});localDuke.top_liege.puppeteer=localDuke;assert(phaseEngine.check(abTriggers.WJ_ab_can_start.children,localDuke,{}));
localEmperor.diarchy_swing=79;assert(!phaseEngine.check(abTriggers.WJ_ab_can_start.children,localDuke,{}));localEmperor.diarchy_swing=80;
abTriggers.WJ_ab_player_test.children[0].value='yes';
Object.assign(localDuke.vars,{wj_ab_emperor:localEmperor,wj_ab_ticket:9});assert(phaseEngine.check(abTriggers.WJ_ab_transfer_valid.children,localDuke,{wj_ab_ticket:9}));
localEmperor.primary_title.holder={};assert(!phaseEngine.check(abTriggers.WJ_ab_transfer_valid.children,localDuke,{wj_ab_ticket:9}));localEmperor.primary_title.holder=localEmperor;
const release=[...all(effects.WJ_ab_transfer),...all(effects.WJ_ab_transfer_court),...all(effects.WJ_ab_prepare_placement)].find(n=>n.key==='if'&&n.children.some(x=>x.key==='hd_court_release_effect'));
assert(!phaseEngine.check(one(release,'limit').children,localDuke,{wj_ab_throne:localEmperor.primary_title}));
assert(phaseEngine.check(one(release,'limit').children,pending,{wj_ab_throne:hegemony}));
const displayOuter=byName(parse(read('common/scripted_effects/WJ_title_display_effects.txt'))).WJ_title_style_reconcile;
const displayGuard=one(one(displayOuter,'if'),'limit').children;
assert(crownEngine.check(displayGuard,{is_alive:true}));assert(!crownEngine.check(displayGuard,{is_alive:false}));
const displayRules=one(displayOuter,'if').children;
const displayIndex=displayRules.findIndex(n=>n.key==='if'&&one(n,'limit').children.some(t=>t.key==='WJ_cr_crowned_king'));
assert(displayIndex>=0);
const stagedKing=monarch(5);stagedKing.vars.wj_cr_independent_king=true;
for(const p of [monarch(),heirKing,stagedKing]){
 p.flags=['WJ_cr_crowned_king'];
 crownEngine.execute(displayRules.slice(displayIndex,displayIndex+2),p,{root:p});
 assert.equal(p.flags.includes('WJ_cr_crowned_king'),p===stagedKing,'native display flag follows this person, never the inherited empire');
}
// Production death dispatch: ordinary officials are excluded; person-marked kings
// use the territorial title heir, not an unrelated player heir or a crown law.
const miaoshiActions=byName(parse(read('common/on_action/WJ_tianjia_miaoshi_on_actions.txt')));
const miaoshiTriggers={...crownTriggers,
 WJ_peer_death_identity:byName(parse(read('common/scripted_triggers/WJ_peerage_triggers.txt'))).WJ_peer_death_identity,...byName(parse(read('common/scripted_triggers/WJ_real_fief_triggers.txt'))),
 ...byName(parse(read('common/scripted_triggers/WJ_name_triggers.txt'))),
 WJ_inner_emperor_trigger:innerEmperor};
const funeral=runner({effects:{...miaoshiEffects,...byName(parse(read('common/scripted_effects/WJ_name_memorial_effects.txt'))),...byName(parse(read('common/scripted_effects/WJ_name_memorial_storage.txt')))},triggers:miaoshiTriggers,values:miaoshiValues,primitives:{
 any_character_situation:()=>false,
 has_realm_law:(c,s,n)=>c.laws.includes(n.value),
 has_game_rule:(c,s,n)=>n.value==='MiaoShi_on',
 has_trait:(c,s,n)=>!!c.traits?.includes(n.value),
 any_de_jure_county:c=>!!c.counties,
 tgp_is_minister_title:(c,s,n)=>!!c.tgp_is_minister_title===(n.value==='yes'),
 WJ_peer_valid:(c,s,n)=>n.value==='no',
 WJ_harem_member:(c,s,n)=>n.value==='no',
 is_councillor:(c,s,n)=>n.value==='no'
},onEffect(n,c,s,p){
 if(n.key==='clear_saved_scope'){delete s[n.value];return true;}
 if(n.key==='store_localized_text_in_death'){(c.savedText||=[]).push(n.value);return true;}
 if(n.key==='add_trait'){(c.traits||=[]).push(n.value);return true;}
 if(n.key==='trigger_event'){
  const callback=n.children?.find(x=>x.key==='on_action');
  if(callback){assert.equal(callback.value,'WJ_name_store_dead_memorial');(c.memorialQueue||=[]).push({...s});return true;}
  (c.queued||=[]).push({id:n.value||one(n,'id').value,target:c,days:Number(n.children?.find(x=>x.key==='days')?.value||0),deceased:s.XianDi});return true;
 }
 if(n.key==='give_nickname'){c.nickname=n.value;return true;} // The harness has already substituted $ShiHao$.
 return false;
}});
const family={vars:{}},heir={vars:{},dynasty:family},other={vars:{},dynasty:family};
const deceased={...monarch(),dynasty:family,primary_heir:other,prestige_level:0,age:50};
deceased.primary_title.current_heir=heir;
assert.equal(funeral.check(one(miaoshiActions.WJ_miaoshi_death,'trigger').children,deceased,{root:deceased}),false);
deceased.primary_title.tier=5;deceased.highest_held_title_tier=5;deceased.vars.wj_cr_independent_king=true;
assert.equal(funeral.check(one(miaoshiActions.WJ_miaoshi_accession,'trigger').children,deceased,{root:deceased}),true);
assert.equal(funeral.check(one(miaoshiActions.WJ_miaoshi_death,'trigger').children,deceased,{root:deceased}),true);
const deathScopes={root:deceased};funeral.execute(one(miaoshiActions.WJ_miaoshi_death,'effect').children,deceased,deathScopes);
assert.equal(deceased.vars.wj_rf_miaoshi_rank,2);assert.equal(deceased.vars.wj_rf_owned_title,undefined);
assert.equal(deceased.memorialQueue[0].wj_memorial_wj_rf_miaoshi_rank,2,'actual pre-death queue must carry the king rank');
assert.equal(deceased.vars.wj_rf_miaoshi_realm_title,deceased.primary_title);
assert.equal(deceased.memorialQueue[0].wj_memorial_wj_rf_miaoshi_realm_title,deceased.primary_title);
assert.equal(deceased.vars.Dengji_sub_realm_var,100);
assert.equal(deathScopes.wj_rf_shihao_heir,heir);assert.equal(deathScopes.XianDi,deceased);
assert.deepEqual(heir.queued.map(e=>[e.id,e.days,e.deceased]),[['WJ_rf_shihao.1',3,deceased]]);assert.equal(other.queued,undefined);
deceased.is_alive=false;
funeral.run('WJ_rf_shihao_first_effect',deceased,{root:heir,XianDi:deceased},{ShiHao:'nick_SanGong_Shihao_han_pin_1_01'});
assert.equal(deceased.nickname,'nick_SanGong_Shihao_han_pin_1_01');assert.equal(heir.nickname,undefined);
assert.equal(heir.queued.at(-1).id,'WJ_rf_shihao.2');assert.equal(heir.queued.at(-1).deceased,deceased);
const wrongFamily={...monarch(5),dynasty:family};wrongFamily.vars.wj_cr_independent_king=true;wrongFamily.primary_title.current_heir={dynasty:{}};
assert.equal(funeral.check(one(miaoshiActions.WJ_miaoshi_death,'trigger').children,wrongFamily,{root:wrongFamily}),false);
delete wrongFamily.primary_title.current_heir;
assert.equal(funeral.check(one(miaoshiActions.WJ_miaoshi_death,'trigger').children,wrongFamily,{root:wrongFamily}),false);
const titleRank=all(abTriggers.WJ_ab_real_successor).find(n=>n.key==='any_held_title');
assert.equal(one(titleRank,'has_variable').value,'wj_rf_rank');assert.equal(one(titleRank,'var:wj_rf_rank').op,'?=');
for(const [rank,want] of [[undefined,false],[1,true],[2,false]]){
 const t=title(4);if(rank!==undefined)t.vars.wj_rf_rank=rank;
 assert.equal(funeral.check(titleRank.children,t,{}),want);
}
const nativeEvents=byName(parse(read('events/dlc/tgp/tgp_dynastic_cycle_events.txt')));
// Chosen and custom country commits are exercised by independent_kingship.cjs.
const permit=all(crEffects.WJ_cr_complete).find(n=>n.key==='set_variable'&&(n.value==='wj_cr_allow_naming'||n.children?.some(c=>c.value==='wj_cr_allow_naming')));
assert.ok(!all(permit).some(n=>['days','months','years'].includes(n.key)));
for(const id of ['tgp_dynastic_cycle.9000','tgp_dynastic_cycle.9001'])assert.ok(all(nativeEvents[id]).some(n=>n.key==='remove_variable'&&n.value==='wj_cr_allow_naming'));
const namingCleanup=runner({effects:nativeEvents,triggers:{},values:{},onEffect(n,ctx){if(n.key==='clear_variable_list'){delete (ctx.lists||{})[n.value];return true;}return false;}});
const abandoned=monarch();Object.assign(abandoned.vars,{wj_cr_allow_naming:true,new_realm_title_name:'flag:wei'});abandoned.flags=['received_chinese_hegemonic_ascension_event'];
namingCleanup.run('hd_cancel_chinese_naming_effect',abandoned,{});
assert.equal(abandoned.vars.wj_cr_allow_naming,undefined);assert.equal(abandoned.vars.new_realm_title_name,undefined);assert.deepEqual(abandoned.flags,[]);
// Real peerage finalization: mandatory placement is free, ends protection, and does not disturb ordinary royal costs.
const peerEffects=byName(parse(read('common/scripted_effects/WJ_peerage_effects.txt')));
const payment=byName(parse(read('common/scripted_effects/WJ_edict_effects.txt'))).WJ_peer_pay_resource;
const peerResult=byName(parse(read('common/scripted_effects/WJ_ty_peerage_effects.txt'))).WJ_ty_peer_workflow_result;
const peerEngine=runner({effects:{...effects,...peerEffects,WJ_peer_pay_resource:payment,WJ_ty_peer_workflow_result:peerResult},triggers:{},values:{},onEffect(n,ctx,scopes){
 if(n.key==='WJ_life_record_peerage'){ctx.grantor=peerEngine.resolve(one(n,'CROWN').value,ctx,scopes);return true;}
 // These parameters are script tokens (gold, this, var:wj_peer_crown), not their current balances.
 if(n.key==='WJ_peer_pay_resource'){
  peerEngine.run(n.key,ctx,scopes,Object.fromEntries(n.children.map(p=>[p.key,p.value])));
  return true;
 }
 if(n.key==='remove_character_modifier'){ctx.modifiers=(ctx.modifiers||[]).filter(m=>m!==n.value);return true;}
 if(n.key==='clear_variable_list'){delete (ctx.lists||{})[n.value];return true;}
 if(n.key==='remove_trait'){ctx.traits=(ctx.traits||[]).filter(t=>t!==n.value);return true;}
 if(n.key==='trigger_event'){(ctx.queued||=[]).push(n.value);return true;}
 const resource={add_gold:'gold',add_piety:'piety',change_influence:'influence'}[n.key];
 if(resource){ctx[resource]+=peerEngine.number(n,ctx,scopes);return true;}
 return false;
}});
for(const placement of [false,true]){
 const retired={vars:{wj_ab_successor:true},modifiers:['WJ_ab_protection','unrelated']};
 const emperor={vars:{wj_peer_pending_rank:4,wj_peer_target:retired},gold:100,piety:100,influence:100};
 retired.vars.wj_ab_successor=emperor;
 if(placement)Object.assign(emperor.vars,{wj_ab_placement:true,wj_ab_emperor:retired});
 emperor.vars.wj_peer_crown=emperor;
 peerEngine.run('WJ_peer_finish_grant',emperor,{root:emperor,wj_peer_issuer:emperor});
 assert.equal(retired.grantor,emperor);
 assert.deepEqual(retired.queued,['WJ_peer.020']);
 assert.deepEqual([emperor.gold,emperor.piety,emperor.influence],Array(3).fill(placement?100:50));
 assert.equal(emperor.vars.wj_peer_target,undefined);
 if(placement){assert.deepEqual(retired.modifiers,['unrelated']);assert.equal(retired.vars.wj_ab_successor,undefined);assert.equal(emperor.vars.wj_ab_placement,undefined);}
}
for(const alive of [false,true])for(const memorial of [false,true]){
 const retired={is_alive:alive,vars:{wj_peer_retired_emperor:true,wj_peer_rank:1},traits:['WJ_peerage_trait']};if(memorial)retired.vars.wj_peer_memorial=true;
 peerEngine.run('WJ_peer_clear_mirror',retired,{});
 assert.equal(retired.vars.wj_peer_retired_emperor,alive&&!memorial?undefined:true);
 assert.equal(retired.traits.includes('WJ_peerage_trait'),!alive||memorial);
}
const interruptedOld={vars:{wj_ab_successor:true},modifiers:['WJ_ab_protection']};
const interrupted={vars:{wj_ab_placement:true,wj_ab_emperor:interruptedOld,wj_ab_ticket:8,wj_peer_target:interruptedOld}};
interruptedOld.vars.wj_ab_successor=interrupted;
peerEngine.run('WJ_ab_abort',interrupted,{wj_ab_ticket:7});assert.equal(interrupted.vars.wj_ab_placement,true);
peerEngine.run('WJ_ab_abort',interrupted,{wj_ab_ticket:8});assert.equal(interrupted.vars.wj_peer_target,undefined);assert.deepEqual(interruptedOld.modifiers,[]);
// Peerage has its own death relay. The general name snapshot no longer writes this flag.
const retiredCapture=all(peerEffects.WJ_peer_queue_dead_trait).find(n=>n.key==='if'&&
 one(n,'limit').children.some(c=>c.key==='has_variable'&&c.value==='wj_peer_retired_emperor'));
const marker=one(retiredCapture,'save_scope_value_as');
assert.equal(one(marker,'name').value,'wj_peer_death_retired');
assert.equal(one(marker,'value').value,'1');
const retiredWrite=all(peerEffects.WJ_peer_write_dead_memorial).find(n=>n.key==='if'&&
 one(n,'limit').children.some(c=>c.key==='scope:wj_peer_death_retired'&&c.value==='1'));
assert.equal(one(one(retiredWrite,'set_dead_character_variable'),'name').value,'wj_peer_retired_emperor');
const deadNames=byName(parse(read('common/customizable_localization/WJ_name_death_details.txt')));
const villageDuke=deadNames.WJ_LastPeerRank.children.find(n=>n.key==='text'&&one(n,'localization_key').value==='WJ_ab.village_duke');
assert.equal(one(one(villageDuke,'trigger'),'has_dead_character_variable').value,'wj_peer_retired_emperor');
assert.ok(all(peers['WJ_peer.010']).some(n=>n.key==='on_trigger_fail'));
for(const file of [
 'common/scripted_effects/WJ_abdication_effects.txt','common/scripted_triggers/WJ_abdication_triggers.txt',
 'common/decisions/WJ_abdication_decisions.txt','common/on_action/WJ_abdication_on_actions.txt',
 'common/scripted_effects/WJ_court_context_effects.txt','common/scripted_triggers/WJ_court_context_triggers.txt',
 'common/court_positions/types/00_celestial_court_positions.txt'
])parse(read(file));
for(const file of ['localization/simp_chinese/events/WJ_abdication_l_simp_chinese.yml','localization/simp_chinese/custom_localization/WJ_court_context_l_simp_chinese.yml']){
 const data=fs.readFileSync(path.join(base,file));assert.equal(data.subarray(0,3).toString('hex'),'efbbbf');
}
console.log('PASS: independent imperial council and Han ducal proposals; person-marked king court/death, ordinary heir display; local-duke/central-king abdication and cached thrones; nine phases, legitimacy branches, empty/populated e_han transfer filters; court assets/BOM. First-empire/proclamation lifecycle is checked in independent_kingship.cjs. Native transactions and UI remain untested.');
