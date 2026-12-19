'use strict';
// node tests/tingyi_petition.cjs
const assert = require('node:assert/strict');
const {read, parse, byName, runner} = require('./helpers/ck3_effect_harness');
const defs = f => byName(parse(read(f)));
const values = defs('common/script_values/WJ_pq_values.txt');
const triggers = defs('common/scripted_triggers/WJ_pq_triggers.txt');
const effects = defs('common/scripted_effects/WJ_pq_effects.txt');
const guis = defs('common/scripted_guis/WJ_pq_guis.txt');
const ui=read('gui/WJ_petition.gui');
const engine=runner({effects,values,triggers});
const p={vars:{}};
for(const [power,all,men,army,rate] of [[0,0,0,0,0],[240,1040,3000,20000,20.65],[2,2,0,0,70],[0,0,1,1,30],[100,100,250,250,100]]){
 Object.assign(p.vars,{wj_pq_power:power,wj_pq_all_power:all,wj_pq_army:men,wj_pq_all_army:army});
 assert(Math.abs(engine.resolve('WJ_pq_percent',p)-rate)<0.01);
}
const bands=[[0,50,5,300],[20,150,10,500],[40,300,20,800],[60,500,30,1200],[75,750,40,1600],[90,1000,50,2000]];
for(let i=0;i<bands.length;i++)for(const pct of [bands[i][0],i===5?100:bands[i+1][0]-0.001]){
 p.vars.wj_ty_pq_rate=pct;
 assert.deepEqual(['bonus','intent','cost'].map(name=>engine.resolve('WJ_pq_'+name,p)),bands[i].slice(1));
}
const registry=[[2,3,0],[3,3,1],[4,4,1],[5,4,2],[6,4,3],[7,4,4],[11,9,1],[13,5,1],[14,5,2],[16,5,4],[17,5,5],[18,5,6],[19,7,1],[20,7,2],[21,6,1],[22,6,2],[23,6,3],[24,8,1],[26,8,3],[31,8,8],[35,8,12],[0,8,14],[37,13,3],[38,13,4],[39,13,1],[40,13,2],[41,20,1],[42,17,1],[43,18,1],[44,19,1]];
assert.equal(Object.keys(guis).filter(x=>x.startsWith('WJ_pq_new_')).length,30);
for(const [id,topic,sub] of registry){
 const name='WJ_pq_new_'+id;
 assert(guis[name] && ui.includes("GetScriptedGui('"+name+"').Execute"),name);
 const vars={wj_ty_topic:topic,wj_ty_office:sub,wj_ty_tier:sub,wj_ty_law_kind:sub,wj_ty_dismiss_kind:id<=5?1:id-4,wj_ty_removal_mode:sub};
 const check=n=>engine.check(triggers['WJ_pq_'+n].children,{vars});
 assert(check('topic'),name);
 assert.equal(check('mandatory'),[16,18,24,41,42,43].includes(id),name);
 assert.equal(check('leader_only'),[16,18,41,42].includes(id),name);
 const actor={vars,'title:h_china':{holder:{}}};
 vars.wj_ty_proposer=actor;
 const direct=()=>engine.check(triggers.WJ_pq_direct.children,actor,{root:actor});
 assert.equal(direct(),![16,18,24,41,42,43].includes(id),'minister direct '+name);
 actor['title:h_china'].holder=actor;
 assert.equal(direct(),id!==42,'emperor direct '+name);
 vars.wj_ty_pq_draft=1;
 assert(!direct(),'petition drafts must not leak to the direct filing button');
}
for(const [topic,kind] of [[8,2],[8,9],[5,3],[9,2],[11,1],[25,1],[1,1],[22,1]]){
 assert(!engine.check(triggers.WJ_pq_topic.children,{vars:{wj_ty_topic:topic,wj_ty_law_kind:kind,wj_ty_tier:kind}}));
}
// Draft, ordinary-to-petition switch and a human leader's later reply use the same four bands.
{
 const gate=runner({triggers:{...triggers,WJ_pq_can_start:null},values,primitives:{
  hd_fb_cohesion_at_least_trigger:(c,sc,e)=>c.cohesion>=Number(e.children.find(n=>n.key==='VALUE').value),
  WJ_pq_can_start:()=>true,hd_fb_is_leader_trigger:()=>true
 }});
 for(const [id,topic,sub] of registry){
  const min=[2,11,13,14].includes(id)?0:[3,7,24,26,38,40,44].includes(id)?50:[16,18,19,20,41,42,43].includes(id)?75:25;
  const vars={wj_ty_topic:topic,wj_ty_office:sub,wj_ty_tier:sub,wj_ty_law_kind:sub,wj_ty_dismiss_kind:id<=5?1:id-4,wj_ty_removal_mode:sub,wj_pq_catalog:true};
  const button=guis['WJ_pq_new_'+id].children.find(n=>n.key==='is_valid').children;
  for(const cohesion of [0,24,25,49,50,74,75,100]){
   const row={vars,cohesion,'title:e_WJ_minister_cheng_xiang':{holder:{}}},pending={vars:{...vars,wj_pq_waiting:true,wj_ty_pq_clan:{cohesion}}};
   for(const [nodes,ctx] of [[button,row],[triggers.WJ_pq_cohesion_ok.children,row],[triggers.WJ_pq_cohesion_ok.children,pending]])
    assert.equal(gate.check(nodes,ctx),cohesion>=min,'petition '+id+' at cohesion '+cohesion);
  }
 }
}
{
 const court={holder:{}},person={is_alive:true,is_adult:true,is_imprisoned:false,is_incapable:false,'title:h_china':court};
 const people=runner({triggers,primitives:{WJ_ty_memorial_in_realm:()=>true,WJ_mingshi_current_office:c=>!!c.office,WJ_ty_inner:c=>!!c.seated}});
 const eligible=c=>people.check(triggers.WJ_pq_person.children,c);
 assert(!eligible(person));person.house={house_head:person};assert(eligible(person));
 const other={...person,primary_title:{},highest_held_title_tier:1};
 assert(!eligible(other));other.office=true;assert(eligible(other));other.office=false;
 other.highest_held_title_tier=2;assert(eligible(other));
 other.is_imprisoned=true;assert(!eligible(other));court.holder=person;assert(!eligible(person));
 const army=JSON.stringify(values.WJ_pq_army);
 for(const term of ['is_title_maa_regiment','every_held_title','every_owned_title_maa_regiment'])assert(army.includes(term));
 assert.equal(army.match(/maa_current_troops_count/g).length,2);
}
{
 const court=defs('common/scripted_triggers/WJ_tingyi_triggers.txt');
 const manager=runner({triggers:court,primitives:{always:(c,sc,e)=>e.value==="yes"},values:{WJ_ty_attitude_3:-1}});
 const host={vars:{wj_ty_topic:6,wj_ty_seat_3:{is_alive:true},wj_ty_proposer:{},wj_ty_emperor:{}}};
 const ready=()=>manager.check(court.WJ_ty_manager_ready.children,host);
 assert(!ready());host.vars.wj_ty_pq_author={};host.vars.wj_ty_pq_bonus=50;assert(ready());
 delete host.vars.wj_ty_seat_3;assert(ready());delete host.vars.wj_ty_pq_author;delete host.vars.wj_ty_pq_bonus;assert(!ready());
 assert(!JSON.stringify(effects.WJ_pq_check).includes('WJ_ty_manager_ready'));
 const military=defs('common/scripted_triggers/WJ_ty_military_matters_triggers.txt');
 assert(!JSON.stringify(military.WJ_ty_military_ready).includes('var:wj_ty_seat_3'),'validate the selected district even without the chair');
}
{
 const petition={vars:{wj_pq_can_send:true,wj_ty_proposer:{}}},writer={vars:{wj_pq_view:petition}};
 petition.vars.wj_ty_pq_author=writer;
 const role=runner({triggers:{...triggers,WJ_pq_active:null,WJ_pq_member:null},primitives:{
  WJ_pq_active:()=>true,WJ_pq_member:()=>true,
  is_target_in_variable_list:(c,sc,e)=>c.heads.includes(role.resolve(e.children[1].value,c,sc))
 }});
 const can=()=>role.check(triggers.WJ_pq_nudge_ok.children,writer);
 petition.vars.wj_ty_pq_rate=49.999;assert(!can());petition.vars.wj_ty_pq_rate=50;assert(can());
 petition.vars.wj_pq_urged=true;assert(!can());
 const leader=petition.vars.wj_ty_proposer;
 writer.house={house_confederation:{leading_house:{house_head:leader}}};petition.heads=[leader];
 assert(role.check(triggers.WJ_pq_can_invite.children,writer));
 assert(!role.check(triggers.WJ_pq_view_leader.children,writer));
 petition.heads=[];assert(!role.check(triggers.WJ_pq_can_invite.children,writer));
}
// Evaluate admission separately from drafting. The engine supplies the live people and court.
{
 const checks=runner({effects,values,triggers:{WJ_pq_topic:triggers.WJ_pq_topic},primitives:{
  WJ_pq_active:c=>!!c.vars.wj_pq_year, WJ_pq_same_side:()=>true,
  WJ_pq_has_seat:c=>c.supporter, WJ_pq_chair:c=>c.chair,
  WJ_gs_legal:c=>c.legal, WJ_gs_unique:c=>c.unique
 }});
 const author={vars:{}}, leader={is_ai:false,supporter:true,chair:true,legal:true,unique:true,vars:{wj_ty_topic:19,wj_ty_pq_rate:0}};
 const item={vars:{wj_pq_year:1,wj_ty_pq_author:author,wj_ty_proposer:leader}};
 const file=()=>checks.check(triggers.WJ_pq_file_ok.children,leader,{wj_pq:item,wj_pq_host:leader});
 assert(file(),'a player may submit at zero progress');
 const chairs=runner({effects,values:{WJ_ty_agreement_3:26},triggers:{},primitives:{WJ_pq_chair:c=>c.chair}});
 for(const present of [false,true]){
  const draft={vars:{}},host={chair:present,vars:{wj_ty_seat_3:{}}};
  chairs.execute(effects.WJ_pq_read_chair.children,host,{wj_pq:draft,wj_pq_host:host},{SEAT:3});
  if(present)assert.deepEqual(draft.vars,{wj_pq_chair:true,wj_pq_chair_opinion:26,wj_pq_chair_person:host.vars.wj_ty_seat_3});
  else assert.deepEqual(draft.vars,{wj_pq_missing_office:'flag:WJ_gs_seat_3'});
 }
 leader.chair=false;assert(file(),'petition needs a seated signer but no chair');
 for(const k of ['supporter','legal','unique']){
  leader[k]=false;assert(!file(),k);leader[k]=true;assert(file());
 }
 leader.is_ai=true;
 for(const p of [0,39.99,40,100]){leader.vars.wj_ty_pq_rate=p;assert.equal(file(),p>=40);}
 author.vars.wj_pq_used=1;assert(!file());delete author.vars.wj_pq_used;
 leader.vars.wj_pq_used=1;assert(file(),'a host can present a separate author’s request');
 delete item.vars.wj_pq_year;assert(!file());
}
const gs=read('common/scripted_effects/WJ_gs_effects.txt'), request=read('common/scripted_effects/WJ_pq_effects.txt');
assert(gs.indexOf('name = wj_gs_cases target = scope:wj_gs_case')<gs.indexOf('WJ_pq_link_case = yes'));
assert.equal(request.match(/name = wj_pq_used /g).length,1);
assert.equal(request.match(/name = wj_pq_year /g).length,1);
assert.match(read('common/scripted_triggers/WJ_pq_triggers.txt'),/is_ai = yes \} var:wj_ty_pq_rate >= 40/);
assert.match(read('gui/WJ_guoshi.gui'),/Not\(GameIsMultiplayer\).*WJ_gs_conclude/);
assert.match(read('common/scripted_triggers/WJ_gs_triggers.txt'),/WJ_gs_can_conclude[^]*?NOT = \{ any_player = \{ this != root/);
for(const x of ui.matchAll(/GetScriptedGui\('(WJ_pq_\w+)'\)/g))assert(guis[x[1]],x[1]);

// The route button must not lead with a tutorial when the selected person is ineligible.
{
 const text=read('localization/simp_chinese/WJ_petition_l_simp_chinese.yml');
 const loc=Object.fromEntries([...text.matchAll(/^ (WJ_pq_\w+):0 "(.*)"\r?$/gm)].map(m=>[m[1],m[2]]));
 const top=read('gui/WJ_tingyi.gui').split('\n').find(l=>l.includes('text = WJ_pq_switch_text '));
 function checkTip(line,gui,help){
  const valid="GetScriptedGui('WJ_pq_"+gui+"').IsValid(GuiScope.SetRoot(GetPlayer.MakeScope).End)";
  assert(line.includes('Select_CString('+valid+", Localize('WJ_pq_"+help+"'), "+valid.replace('.IsValid(','.IsValidTooltip(')),gui);
  assert(loc['WJ_pq_'+help],help);
 }
 checkTip(top,'switch_route','switch_tip');
 for(const [id] of registry){
  const row=ui.split('\n').find(l=>l.includes('text = WJ_pq_item_'+id+' '));
  checkTip(row,'new_'+id,'item_'+id+'_tip');
 }
 const {WJ_pq_member,...checks}=triggers;
 const route=runner({effects:{},triggers:checks,primitives:{WJ_pq_member:()=>true,WJ_ty_session:()=>true,hd_fb_cohesion_at_least_trigger:()=>true,hd_fb_is_leader_trigger:c=>c.leader}});
 const valid=guis.WJ_pq_switch_route.children.find(n=>n.key==='is_valid').children;
 const our={},other={},actor={house:{house_confederation:our},vars:{wj_ty_topic:3,wj_ty_office:2}};
 const canSwitch=()=>route.check(valid,actor,{root:actor});
 assert(canSwitch());
 actor.vars.wj_ty_target={house:{house_confederation:other}};
 assert(!canSwitch());
 assert.match(JSON.stringify(triggers.WJ_pq_same_side),/WJ_pq_nominee_tt/);
 assert.match(loc.WJ_pq_nominee_tt,/wj_ty_target'\)\.IsSet, 'WJ_pq_outside'/);
 assert.match(loc.WJ_pq_outside,/GetShortUIName.*改选.*联署/);
 assert.doesNotMatch(loc.WJ_pq_outside,/主议|立案|一年/);
 actor.vars.wj_ty_target.house.house_confederation=our;
 assert(canSwitch());
 actor.vars.wj_ty_target.house.house_confederation=other;
 Object.assign(actor.vars,{wj_ty_topic:4,wj_ty_dismiss_kind:2});
 assert(canSwitch(),'dismissal can concern another bloc');
 actor.vars.wj_ty_topic=17;
 assert(!canSwitch());actor.leader=true;assert(canSwitch(),'the new emperor may be outside the bloc');
 actor.vars.wj_pq_used=1;assert(!canSwitch());
 for(const k of ['check_rate','other_limits'])assert.match(loc['WJ_pq_'+k],/Not\(.+\.Char\.IsPlayer\).*LessThan_CFixedPoint\(.+wj_ty_pq_rate.+40/);
 assert.match(loc.WJ_pq_time,/wj_pq_started.*time_file.*time_answer/);
}
// Petition cards share the native scroll area. A pending request is private.
{
 const sidebar=read('gui/window_factions.gui');
 const drafter={},leader={},signer={},cohead={},follower={},outsider={};
 const petition={vars:{wj_ty_pq_author:drafter,wj_ty_proposer:leader},
  wj_pq_direct:[signer],wj_pq_heads:[cohead],wj_pq_members:[follower,signer]};
 const model=runner({triggers:{...triggers,WJ_pq_public:null,WJ_pq_person:null},primitives:{
  WJ_pq_person:c=>c===signer||c.house?.house_head===c||!!c.office||!!c.count,
  WJ_pq_public:()=>true,
  is_target_in_variable_list:(c,sc,e)=>{
   const v=Object.fromEntries(e.children.map(n=>[n.key,n.value]));
   return c[v.name].includes(model.resolve(v.target,c,sc));
  },
  any_in_list:(c,sc,e)=>c.requests.some(x=>model.check(e.children.filter(x=>x.key!=='variable'),x,sc))
 }});
 // All eligible bloc members sign, but kinship alone is insufficient.
 const family={house_head:follower,house_confederation:{leading_house:{house_head:cohead}}};
 follower.house=family;
 const relative={house:family};
 const signed=who=>model.check(triggers.WJ_pq_supported.children,petition,{guest:who},{WHO:'scope:guest'});
 assert(signed(follower)&&!signed(relative)&&signed(signer));
 family.house_head=relative;
 assert(signed(relative)&&!signed(follower));
 family.house_head=follower;
 assert(signed({house:family,office:true})&&signed({house:family,count:true}));
 for(const source of [effects.WJ_pq_refresh,values.WJ_pq_added_army])assert(JSON.stringify(source).includes('every_house_member'));
 function expectRow(player,expected){
  player['title:h_china']={requests:[petition]};
  for(const side of ['mine','other']){
   for(const op of ['has','show']){
    const key='WJ_pq_'+op+'_'+side;
    const body=guis[key].children.find(n=>n.key==='is_shown').children;
    assert.equal(model.check(body,player,{root:player,wj_pq_row:petition}),side===expected,key);
    assert(sidebar.includes("GetScriptedGui('"+key+"').IsShown"));
   }
  }
 }
 expectRow(drafter,'mine');expectRow(leader,'mine');expectRow(outsider,null);expectRow(follower,null);
 for(const phase of ['wj_pq_collecting','wj_pq_filed']){
  petition.vars[phase]=1;
  for(const p of [leader,drafter,signer,cohead,follower])expectRow(p,'mine');
  expectRow(outsider,'other');
  delete petition.vars[phase];
 }
 assert(!ui.includes('wj_pq_requests')&&!ui.includes('WJ_pq_panel_home'));
 assert.match(sidebar,/name = "against_liege"[^]*?WJ_pq_mine_list = \{\}[^]*?name = "joined_factions"/);
 assert.match(sidebar,/FACTION_WINDOW_OTHER_FACTIONS[^]*?WJ_pq_other_list = \{\}[^]*?name = "joinable_factions"/);
 for(const ctrl of ['GetJoinedFactions','GetJoinableFactions','GetCreateFactionItems','GetTargetingFactions'])assert(sidebar.includes('FactionsWindow.'+ctrl));
 for(const x of sidebar.matchAll(/GetScriptedGui\('(WJ_pq_\w+)'\)/g))assert(guis[x[1]],x[1]);
 assert.match(read('gui/WJ_tingyi.gui'),/WJ_pq_petition'\).Execute.*\r?\n.*wj_pq_focus_mine.*\r?\n.*OpenGameView\('factions_window'\)/);
 const creator={vars:{wj_pq_view:petition}};
 const prompt=runner({effects,primitives:{always:(_c,_s,n)=>n.value==='yes',WJ_pq_public:()=>true},onEffect:(e,c)=>{if(e.key==='clear_variable_list'){c[e.value]=[];return true}}});
 const visible=guis.WJ_pq_panel_visible.children.find(n=>n.key==='is_shown').children;
 assert.equal(prompt.check(visible,{},{}),false);
 assert.equal(prompt.check(visible,{},{wj_pq_viewer:creator}),true);
 prompt.execute(guis.WJ_pq_panel_open.children.find(n=>n.key==='effect').children,creator);
 assert(creator.vars.wj_pq_panel&&creator.vars.wj_pq_catalog&&!creator.vars.wj_pq_view);
 for(const topic of [4,5,6,7,8,9,13])assert(!engine.check(triggers.WJ_pq_topic.children,{vars:{wj_ty_topic:topic}}));
 for(const v of ['dismiss_kind','removal_mode','law_kind'])assert(!JSON.stringify(triggers.WJ_pq_topic).includes('"key":"var:wj_ty_'+v+'","op":"="'));
}
// Exercise the production filters and order expressions on both candidate sources.
{
 const node=(n,k)=>n.children.find(x=>x.key===k);
 const picker=effects.WJ_pq_picker_project;
 const ordering=node(picker,'ordered_in_list');
 const filter=node(ordering,'limit');
 assert.equal(filter.children.at(-1).key,'trigger_else');
 assert.match(read('gui/scripted_widgets/WJ_tingyi_widgets.txt'),/WJ_petition.gui = WJ_pq_partners_window/);
 for(const item of ['WJ_sort_direction_button','button_dropdown','Background_DropDown','character_age_health','hbox_skills_grid_character_model'])assert(ui.includes(item),item);
 const viewer={vars:{wj_ty_picker_sort:9}},ctx={wj_pq_viewer:viewer};
 const one={is_alive:true,is_at_war:true,current_military_strength:500,age:20,leader:true,house:{house_confederation:{}}};
 const two={is_alive:true,is_at_war:false,current_military_strength:100,age:48,seat:true,house:{}};
 const model=runner({effects,primitives:{
  hd_fb_is_leader_trigger:(c,sc,n)=>Boolean(c.leader)===(n.value==='yes'),
  WJ_ty_inner:c=>!!c.seat,hd_fb_allied_blocs_trigger:c=>c===one,WJ_ty_picker_close_relation:c=>c===two,
 },onEffect(e,c,sc,args){
  if(e.key==='clear_variable_list'){(c.lists ||= {})[e.value]=[];return true}
  if(e.key==='ordered_in_list'){
   const list=c.lists[args.POOL];
   assert(list);
   const score=x=>model.number(node(e,'order_by'),x,sc);
   viewer.lists.wj_pq_rows=list.filter(x=>model.check(node(e,'limit').children,x,sc)).sort((x,y)=>score(y)-score(x));
   return true;
  }
 }});
 const run=k=>model.execute(node(guis[k],'effect').children,viewer,ctx);
 viewer.lists={hd_fb_ui_founders:[two,one]};viewer.vars.hd_fb_ui_founding=true;
 model.execute(effects.WJ_pq_picker_start.children,viewer,ctx);
 assert.deepEqual(viewer.lists.wj_pq_rows,[one,two]);
 run('WJ_pq_pick_reverse');
 assert.deepEqual(viewer.lists.wj_pq_rows,[two,one]);
 run('WJ_pq_pick_sort_3');
 assert.deepEqual(viewer.lists.wj_pq_rows,[one,two]);
 run('WJ_pq_pick_filter_7');assert.deepEqual(viewer.lists.wj_pq_rows,[two]);
 delete viewer.vars.hd_fb_ui_founding;
 viewer.vars.wj_pq_inviting=true;viewer.vars.wj_pq_view={lists:{wj_pq_candidates:[one,two]}};
 for(const [id,x] of [[1,one],[2,two],[3,two],[4,one],[6,two]]){
  run('WJ_pq_pick_filter_'+id);
  assert.deepEqual(viewer.lists.wj_pq_rows,[x]);
 }
 viewer.vars.wj_pq_choice=one;
 assert(!guis.WJ_pq_clan_filter&&!ui.includes('WJ_pq_focus_group'));
 run('WJ_pq_pick_filter_0');
 assert(!viewer.vars.wj_pq_choice);
 assert.equal(viewer.vars.wj_ty_picker_sort,9);
 const folded=read('gui/window_factions.gui').split('type WJ_pq_faction_card')[1].split('type WJ_pq_mine_list')[0];
 assert(!folded.includes('62 62')&&!folded.includes('70 70'));
 assert.equal(folded.split('datamodel_wrap = 5').length,3);
 assert.equal(folded.split('addcolumn = 100').length,3);
 const names=read('localization/simp_chinese/WJ_petition_l_simp_chinese.yml');
 assert.match(names,/WJ_pq_signer_short:.*GetTitleAsNameNoTooltip.*GetFirstNameNoTooltip/);
 assert.match(names,/WJ_pq_guest_group:.*SelectLocalization\(Character\.GetHouse/);
 assert.equal((folded.match(/datacontext = "\[Scope.Char\]"\s+text = WJ_pq_(?:member|cohead)_short/g)||[]).length,2);
 assert(!names.includes('查看联署意愿')&&!names.includes('联名上书'));
 assert.match(names,/WJ_pq_badge:0 "#BOLD #M 派系请愿#!#!"/);
 const list=read('gui/WJ_guoshi.gui');
 assert.match(list,/wj_ty_pq_bonus'\).IsSet[^]*?text = WJ_pq_badge/);
 const bloc=read('gui/hd_fb_blocs_tab.gui');
 assert.match(bloc,/text = WJ_pq_open_text[^]*?ObjectsEqual\(Confederation.Self,GetPlayer.GetHouse.GetConfederation.Self\)[^]*?WJ_pq_panel_open'\).Execute/);
 assert(!/WJ_pq_refresh|wj_pq_heads|wj_pq_direct/.test(JSON.stringify(guis.WJ_pq_choose_guest)));
 assert(names.includes("ScriptValue('WJ_pq_card_will')")&&names.includes("ScriptValue('WJ_pq_card_gain')"));
 assert(!names.includes("AddScope('wj_pq',GetPlayer.MakeScope.Var("));
 const readout=runner({values:{...values,WJ_pq_will:(c,s)=>s.wj_pq.will+c.opinion,WJ_pq_guest_gain:(c,s)=>s.wj_pq.gain+c.army}});
 const guest={opinion:-10,army:0.4};
 for(const will of [0,25]){
  const viewer={vars:{wj_pq_view:{will,gain:will/10}}};
  assert.equal(readout.resolve('WJ_pq_card_will',viewer,{wj_pq_guest:guest}),will-10);
  assert.equal(readout.resolve('WJ_pq_card_gain',viewer,{wj_pq_guest:guest}),will/10+0.4);
 }
 const votes=defs('common/script_values/WJ_tingyi_attitude_values.txt');
 const judge=runner({values:{...votes,WJ_ty_independent_agreement:()=>0,WJ_ty_controller_seat:()=>-1},primitives:{is_imprisoned:()=>false}});
 const speaker={},observer={},story={vars:{wj_ty_proposer:speaker}},user={vars:{wj_gs_view:story}};
 for(const boost of [5,10,20,30,40,50]){
  story.vars.wj_ty_pq_intent=boost;
  const sc={wj_ty_observer:observer};
  assert.equal(judge.resolve('WJ_ty_member_agreement',story,{...sc}),boost);
  assert.equal(judge.resolve('WJ_ty_member_agreement',story,{wj_ty_observer:speaker}),0);
  for(const frame of [{wj_ty_row_section:1},{wj_ty_row_group:2},{wj_ty_row_source:'flag:WJ_ty_bd_relation_parent'},{wj_ty_row_group:1,wj_ty_row_source:'flag:WJ_ty_bd_relation_rival'}])
   assert.equal(judge.resolve('WJ_ty_row_value',user,{...sc,...frame}),0);
  assert.equal(judge.resolve('WJ_ty_row_activity',user,{...sc,wj_ty_row_group:1}),0);
 }
 const storyText=read('localization/simp_chinese/WJ_guoshi_l_simp_chinese.yml').split('\n').find(l=>l.includes('WJ_gs_score_tt:'));
 assert.equal(storyText.split('WJ_pq_extra').length,2);
 assert(!storyText.includes('WJ_gs_max'));
 // The invitation score, hover breakdown and AI use the very same terms.
 assert(ui.includes("GetScriptValueBreakdown('WJ_pq_will')"));
 const terms=[],offer={vars:{wj_ty_proposer:{},wj_ty_pq_author:{},wj_ty_topic:1}};
 const will=runner({values,triggers:{},onValueSource:(key,v)=>terms.push([key,v]),primitives:{
  hd_fb_allied_blocs_trigger:c=>!!c.ally, hd_fb_same_bloc_trigger:c=>!!c.member,
  opinion:(c,sc,e)=>e.children[1].op==='>='?c.likes>=40:c.likes<=-40,
  has_relation_rival:()=>false,has_relation_nemesis:()=>false,WJ_ty_close_relation:()=>false,
  has_trait:(c,sc,e)=>c.trait===e.value,is_spouse_of:()=>false
 }});
 const inviter={vars:{wj_pq_view:offer}};
 for(const [actor,expected] of [[{likes:-4},-10],[{likes:-22,trait:'ambitious'},-5],[{likes:40,ally:true},30],[{likes:-40},-40],[Object.assign(offer.vars.wj_ty_proposer,{member:true}),5]]){
  terms.length=0;
  assert.equal(will.resolve('WJ_pq_will',actor,{wj_pq_inviter_ui:inviter}),expected);
  assert.equal(terms.reduce((n,[k,v])=>n+v,0),expected);
  assert(terms.every(([k])=>names.includes(k+':')));
  assert.equal(will.resolve('WJ_pq_card_will',inviter,{wj_pq_guest:actor}),expected);
  assert.equal(will.resolve('WJ_pq_will',actor,{wj_pq:offer}),expected);
 }
 // Pre-endorsement uses the draft and no honorary bonus. Terms only apply to the selected person.
 const chief={member:true,likes:-41,is_ai:true},writer={vars:{wj_ty_topic:3,wj_pq_offer_lead:true,wj_pq_offer_to:chief},house:{house_confederation:{leading_house:{house_head:chief}}}};
 const score=()=>will.resolve('WJ_pq_will',chief,{wj_pq_inviter_ui:writer});
 assert.equal(score(),-25);
 for(const [chip,delta] of [['gold',20],['prestige',20],['influence',25],['hook',100]]){
  const base=score();writer.vars['wj_pq_chip_'+chip]=true;assert.equal(score(),base+delta);
 }
 assert.equal(score(),140);
 const deal=runner({triggers:{...triggers,WJ_pq_appeal_ok:null,WJ_pq_person:null},values:{WJ_pq_will:score},primitives:{
  WJ_pq_appeal_ok:()=>true,hd_fb_is_leader_trigger:()=>true,WJ_pq_person:()=>true,has_usable_hook:c=>c.hook
 }});
 Object.assign(writer,{gold:50,prestige:150,influence:100,hook:true});
 const valid=()=>deal.check(triggers.WJ_pq_offer_ok.children,writer);
 assert(valid());writer.hook=false;assert(!valid());writer.hook=true;
 const sent={wj_pq_pay_from:writer,wj_pq_pay_to:chief,wj_pq_pay_gold:1,wj_pq_pay_hook:1};
 const funded=()=>deal.check(triggers.WJ_pq_terms_valid.children,chief,sent);
 assert(funded());writer.gold=49;assert(!valid());assert(!funded());writer.gold=50;
 for(const n of ['gold','prestige','hook'])delete writer.vars['wj_pq_chip_'+n];
 assert.equal(score(),0);assert(valid());delete writer.vars.wj_pq_chip_influence;assert(!valid());
 chief.is_ai=false;assert(valid(),'players decide for themselves');
 const charges=[];
 const pay=runner({effects,values,triggers,onEffect:(e,c)=>{if(['remove_short_term_gold','use_hook','add_gold'].includes(e.key)){charges.push([c===writer?'writer':'recipient',e.key]);return true;}}});
 pay.run('WJ_pq_pay',chief,sent);
 assert.deepEqual(charges,[['writer','remove_short_term_gold'],['recipient','add_gold'],['writer','use_hook']]);
 const preview=runner({values:{...values,WJ_pq_added_power:c=>c.netPower,WJ_pq_added_army:c=>c.netArmy}});
 const project=(a,b)=>preview.resolve('WJ_pq_guest_gain',{netPower:a,netArmy:b},{wj_pq:sample});
 const sample={vars:{wj_pq_power:503,wj_pq_all_power:4245,wj_pq_army:100,wj_pq_all_army:4505}};
 for(const [field,v] of [['power',480],['army',100]]){
  assert(names.includes("ScriptValue('WJ_pq_card_"+field+"')"));
  assert.equal(preview.resolve('WJ_pq_card_'+field,{vars:{wj_pq_view:sample}},{wj_pq_guest:{netPower:480,netArmy:100}}),v);
 }
 const pct=engine.resolve('WJ_pq_percent',sample);
 assert(Math.abs(pct-8.96039)<0.00001);
 sample.vars.wj_ty_pq_rate=pct;
 assert.equal(project(0,0),0);
 assert(Math.abs(project(100,200)-(7000/4245+6000/4505))<1e-7);
 assert.equal(project(4245,4505),100-pct);
 assert.equal(preview.resolve('WJ_pq_guest_gain',{}, {wj_pq:{vars:{wj_pq_all_power:0,wj_pq_all_army:0,wj_ty_pq_rate:0}}}),0);
 assert.equal(engine.resolve('WJ_pq_bonus',sample),50);
 assert(Math.abs(engine.resolve('WJ_pq_to_next',sample)-11.03961)<0.00001);
}
{
 // Only a filed deposition can proceed without a regent. A new emperor voids the old petition.
 const limit=defs('common/scripted_effects/WJ_ty_official_matters_effects.txt').WJ_ty_depose_apply.children.find(n=>n.key==='if').children.find(n=>n.key==='limit').children;
 const emperor={dynasty:{}},request={vars:{wj_ty_topic:17,wj_pq_filed:1}};
 const heir={vars:{wj_ty_succ_kind:1,wj_ty_succ_emperor:emperor,wj_pq_throne:request},'title:h_china':{holder:emperor},is_alive:true,is_imprisoned:false,top_liege:emperor,dynasty:emperor.dynasty};
 assert(engine.check(limit,heir));
 delete request.vars.wj_pq_filed;assert(!engine.check(limit,heir));
 request.vars.wj_pq_filed=1;heir.vars.wj_ty_succ_emperor={};assert(!engine.check(limit,heir));
 delete heir.vars.wj_pq_throne;heir.vars.wj_ty_succ_emperor=emperor;assert(!engine.check(limit,heir));
}
console.log('PASS petitions: 30 routes, exclusions, political/personal+title army ratios, all bands, session guards and route tooltips.');
