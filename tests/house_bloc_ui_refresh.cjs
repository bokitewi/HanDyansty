'use strict';

const assert = require('node:assert/strict');
const { read, parse, byName, one, runner } = require('./helpers/ck3_effect_harness');

const view = read('gui/hd_fb_blocs_tab.gui');
const tabStart = view.indexOf('type vbox_hd_fb_blocs_tab = vbox');
const tab = view.slice(tabStart, view.indexOf('type vbox_hd_fb_bloc_item', tabStart));
const refresh = tab.match(/state = \{\s*name = hd_fb_ui_refresh\b[\s\S]*?\n\t\t\}/)?.[0];
assert(refresh);
const state = one(parse(refresh), 'state');
const when = one(state, 'trigger_when').value;
for (const condition of [
  "IsGameViewOpen( 'government_administration' )",
  'IsDefaultGUIMode',
  "GetVariableSystem.Exists( 'hd_fb_blocs' )",
  "GetScriptedGui( 'hd_fb_ui_tab_gui' ).IsShown",
  "Not( GetVariableSystem.HasValue( 'hd_fb_ui_date', Concatenate( UIntToString( GetPlayer.GetID ), Concatenate( '_', GetCurrentDate.GetString ) ) ) )",
  "GetPlayer.MakeScope.Var( 'hd_fb_ui_dirty' ).IsSet",
]) assert(when.includes(condition), condition);
assert.doesNotMatch(refresh, /\bnext\s*=|trigger_on_create/);
assert(!tab.includes("Clear( 'hd_fb_ui_date' )"),'do not rebuild twice on entry');
assert.equal((tab.match(/using = Font_Size_Medium/g) || []).length, 2);
assert.doesNotMatch(view, /HD_FB_UI_REFRESH/);
const gov=read('gui/window_government_administration.gui');
const open=gov.slice(gov.indexOf('name = "hd_fb_open_blocs_tab"'),gov.indexOf('text = "hd_fb_ui_tab"'));
assert.match(open,/onclick = ".*hd_fb_ui_window_gui.*Execute.*GetPlayer.MakeScope/);
assert.match(read('events/hd_fb_preset_events.txt'),/hd_fb_preset_617_effect[^]*?every_player = [^]*?hd_fb_ui_rebuild_effect = yes/);
assert(open.includes("Set( 'hd_fb_ui_date'"));
assert(gov.slice(0,gov.indexOf('name = on_create')).includes("Set( 'hd_fb_ui_date'"));
const picker=read('gui/WJ_petition.gui');
for(const phase of ['_show','_hide']){
 const start=gov.indexOf('name = '+phase);
 assert(start>=0);
 assert.match(gov.slice(start,gov.indexOf('\n\t}',start)),/hd_fb_ui_window_gui.*Execute.*GetPlayer.MakeScope/);
}
assert.equal(gov.split('DynastyHouse.GetHousePowerBreakdown').length,3);
assert(!gov.includes('GetHousePowerTooltip'));
assert.match(picker,/Character.OpenPlayerInteraction\('invite_to_house_bloc_interaction'\)/);
assert.match(picker,/Character.IsPlayerInteractionValid\('invite_to_house_bloc_interaction'\)/);
assert(!tab.includes('hd_fb_ui_founders'));
for(const id of ['hd_fb_court_demand_loyalty','hd_fb_ruler_fuzhi','hd_fb_ruler_chajin'])
  assert(view.includes("Character.OpenPlayerInteraction( '"+id+"_interaction' )"),id);
for(const gui of ['ToggleFilteredCharacterInteractionMenu','IsInteractionMenuOpenForCharacterWithFilter','GetNumberOfValidInteractionsWithFilter'])
 assert(view.includes(gui+"(Character.Self, 'hd_fb_treaty')"));
assert(!view.includes('wj_pq_menu'));
const treaties=byName(parse(read('common/character_interactions/hd_fb_ally_interactions.txt')));
assert.deepEqual(Object.keys(treaties).filter(k=>treaties[k].children.some(n=>n.key==='filter_tags'&&n.children.some(a=>a.key==='hd_fb_treaty'))),['hd_fb_ally_propose_interaction','hd_fb_ally_merge_interaction']);

const hooks = byName(parse(read('common/on_action/hd_fb_on_actions.txt')));
for (const name of ['on_confederation_join', 'on_confederation_leave', 'on_became_house_head']) {
  assert.equal(one(one(hooks[name], 'on_actions'), 'hd_fb_ui_on_membership_changed').op, null);
}
const notify = one(one(hooks.hd_fb_ui_on_membership_changed, 'effect'), 'every_player');
assert.equal(one(one(notify, 'limit'), 'top_liege').value, 'scope:hd_fb_ui_changed_realm');
assert.equal(one(notify, 'set_variable').value, 'hd_fb_ui_dirty');
const guis = byName(parse(read('common/scripted_guis/hd_fb_guis.txt')));
const gates=byName(parse(read('common/scripted_triggers/hd_fb_triggers.txt')));
const crown=byName(parse(read('common/scripted_triggers/zz_WJ_chinese_coronation_triggers.txt')));
const han=byName(parse(read('common/scripted_triggers/zz_hd_hanfl_triggers.txt')));
const validation=runner({triggers:{...gates,hd_hanfl_is_tianzi_trigger:han.hd_hanfl_is_tianzi_trigger,WJ_cr_emperor:crown.WJ_cr_emperor},
 primitives:{WJ_cr_accession_ruler:c=>!!c.independentEmpire,WJ_cr_crowned_king:(c,_sc,n)=>!!c.king===(n.value==='yes')}});
const ruler={house:{},is_adult:true},person={house:{},is_adult:true};
for(const c of [ruler,person])c['title:h_china']={holder:ruler};
const allowed=c=>validation.check(gates.hd_fb_founder_allowed_trigger.children,c);
const mayFollow=c=>validation.check(gates.hd_fb_can_follow_trigger.children,c);
assert(allowed(ruler)&&!mayFollow(ruler));assert(allowed(person)&&mayFollow(person));
assert(allowed({...person,independentEmpire:true})&&!mayFollow({...person,independentEmpire:true}));
assert(mayFollow({...person,independentEmpire:true,king:true}));
assert(!allowed({...person,is_adult:false}));
ruler.is_adult=false;assert(!allowed(ruler));
assert(allowed({...person,independentEmpire:true,king:true}),'an imperial-tier crowned king remains a king');
ruler.house.house_confederation={};
assert(allowed(ruler),'existing bloc membership is preserved');
one(one(guis.hd_fb_ui_found_gui,'is_valid'),'hd_fb_founder_allowed_trigger');
const actions=byName(parse(read('common/character_interactions/10_tgp_japan_interactions.txt')));
for(const [name,who] of [['invite_to_house_bloc_interaction','actor'],['join_house_bloc_interaction','recipient']]){
 one(one(one(actions[name],'is_valid_showing_failures_only'),'scope:'+who),'hd_fb_founder_allowed_trigger');
}
assert(one(actions.join_house_bloc_interaction,'filter_tags').children.some(n=>n.key==='hd_fb_join'));
assert(view.includes("ToggleFilteredCharacterInteractionMenu(Character.Self, 'hd_fb_join')"));
assert(view.includes('Character.GetHouse.GetName')&&view.includes('HD_FB_UI_REL_NONE_TT'));
// Run the registered on_actions. The scheduler and the native succession effects are the engine boundary.
for(const outcome of ['same','different','none','abdicate','child']){
 const old={},fresh={leading_house:{}},title={vars:{}},scheduled=[];
 const prev={emperor:outcome!=='abdicate',primary_title:title,house:{house_confederation:old},is_house_head:true};
 prev.house.house_head=prev;old.leading_house=prev.house;
 const next={emperor:true,primary_title:title,house:{},is_house_head:false,is_adult:outcome!=='child'};
 if(outcome!=='none')next.house.house_confederation=['same','child'].includes(outcome)?old:fresh;
 const handoff=runner({triggers:{...gates,hd_fb_is_emperor_trigger:null},primitives:{
  hd_fb_is_emperor_trigger:(c,sc,n)=>c.emperor===(n.value==='yes')
 },onEffect:(n,c,sc)=>{
  if(n.key==='trigger_event')scheduled.push([one(n,'on_action').value,{...sc}]);
  else if(n.key==='tgp_set_house_bloc_leading_house_effect')c.leading_house=sc.hd_fb_accession_house;
  else if(n.key==='set_house_head')c.house_head=sc.prev;
  else if(n.key==='disband_confederation')c.disbanded=true;
  else return false;
  return true;
 }});
 const fire=(name,ctx,s)=>{
  const hook=hooks[name];
  if(handoff.check(one(hook,'trigger').children,ctx,s))handoff.execute(one(hook,'effect').children,ctx,s);
 };
 fire('hd_fb_record_imperial_bloc',prev,{root:prev});
 fire('hd_fb_imperial_accession',next,{root:next,title,previous_holder:prev});
 assert(!old.disbanded);assert.deepEqual(title.vars,{});
 for(const [name,sc] of scheduled)fire(name,next,sc);
 assert.equal(!!old.disbanded,['different','none'].includes(outcome),outcome);
 if(outcome!=='none'){
  assert.equal(next.house.house_confederation.leading_house,next.house);
  assert.equal(next.house.house_head,next);
 }
}
const rebuild = one(guis.hd_fb_ui_rebuild_gui, 'effect');
assert.deepEqual(rebuild.children.map(n => n.key), ['remove_variable', 'if', 'hd_fb_ui_rebuild_effect']);
assert.equal(one(rebuild, 'remove_variable').value, 'hd_fb_ui_dirty');
assert.equal(one(rebuild, 'hd_fb_ui_rebuild_effect').value, 'yes');
// The engine supplies the ordered iterator and member houses. Exercise both
// entry points on different realms, including a player without a bloc.
const effects={...byName(parse(read('common/scripted_effects/hd_fb_ui_effects.txt'))), ...byName(parse(read('common/scripted_effects/WJ_pq_effects.txt')))};
const a={},b={},p={top_liege:a,house:{},vars:{}},q={top_liege:b,house:{},vars:{}};
function bloc(realm,cohesion){
 const owner={top_liege:realm,house:{},vars:{}},other={top_liege:realm};
 const group={leading_house:{house_head:owner},cohesion,vars:{},members:[{house_head:other}]};
 group.members.push(group.leading_house);
 const local={top_liege:realm,titles:['province']};
 owner.titles=['duchy'];
 group.members[0].members=[other,{top_liege:realm,titles:['family']},{top_liege:{},titles:['foreign']}];
 group.leading_house.members=[owner,local];
 group['list_size:confederation_member_house']=group.members.length;
 owner.house.house_confederation=group;
 return group;
}
const own=bloc(a,32),high=bloc(a,90),medium=bloc(a,62),foreign=bloc(b,77);
const groups=[medium,foreign,own,high,{vars:{}}];
const engine=runner({effects,primitives:{
 tgp_uses_house_blocs_trigger:()=>true,
 is_alive:c=>true,any_held_title:c=>!!c.titles?.length,
 has_leading_house:c=>!!c.leading_house,
 is_target_in_variable_list:(c,sc,e)=>(c[one(e,'name').value]||[]).includes(engine.resolve(one(e,'target').value,c,sc)),
},onEffect(e,c,sc){
 if(e.key==='save_temporary_scope_as'){sc[e.value]=c;return true;}
 if(e.key==='clear_variable_list'){c[e.value]=[];return true;}
 if(e.key==='add_to_variable_list'){c[one(e,'name').value].push(engine.resolve(one(e,'target').value,c,sc));return true;}
 if(e.key==='hd_fb_ui_prepare_bloc_effect')return true; // cosmetic relation icons
 if(['ordered_confederation','every_confederation_member_house','every_house_member'].includes(e.key)){
  const sort=e.key==='ordered_confederation';
  const body=e.children.filter(n=>!['limit','order_by','max','check_range_bounds'].includes(n.key));
  const list=(sort?groups:c.members).filter(x=>!e.children.some(n=>n.key==='limit')||engine.check(one(e,'limit').children,x,{...sc,prev:c}));
  if(sort){
   const score=x=>engine.number(one(e,'order_by'),x,sc);
   list.sort((x,y)=>score(y)-score(x));
  }
  for(const x of list)engine.execute(body,x,{...sc,prev:c});
  return true;
 }
}});
function check(player,...expected){
 player.vars.hd_fb_ui_dirty=true;
 engine.execute(one(guis.hd_fb_ui_rebuild_gui,'effect').children,player,{root:player});
 assert(!player.vars.hd_fb_ui_dirty);
 assert.equal(player.hd_fb_ui_blocs.length,expected.length);
 expected.forEach((x,i)=>{
  assert.equal(player.hd_fb_ui_blocs[i],x.leading_house.house_head);
  assert.deepEqual(x.hd_fb_ui_members,[x.members[0].house_head]);
 });
}
check(p,high,medium,own);
p.vars.hd_fb_ui_founding=true;
p.hd_fb_ui_blocs=[];
p.wj_pq_rows=[q];
engine.execute(one(guis.hd_fb_ui_window_gui,'effect').children,p,{root:p});
assert(!p.vars.hd_fb_ui_founding);
assert.equal(p.wj_pq_rows.length,0);
assert.equal(p.hd_fb_ui_blocs.length,3);
p.house.house_confederation=own;
check(p,own,high,medium);
check(q,foreign);
check(p,own,high,medium);
high.leading_house.house_head.top_liege=b;
check(p,own,medium);
check(q,high,foreign);
check({vars:{},house:{},top_liege:{}});
console.log('PASS house blocs: opening, automatic refresh, independent realms, own-first, deduplication, migration and native actions.');
