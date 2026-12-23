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
// Membership and subject data can change between confirmation and registration.
{
 const court={holder:{},wj_pq_requests:[],wj_gs_cases:[]};
 const clan={},other={};
 const person=group=>({is_ai:false,is_house_head:false,'title:h_china':court,house:{house_confederation:group},vars:{}});
 const author=person(clan),leader=person(clan),guest=person(other);
 const item=(id,extra={})=>({'title:h_china':court,vars:{wj_ty_pq_clan:clan,wj_ty_pq_id:id,
  wj_ty_emperor:court.holder,wj_ty_pq_author:author,wj_ty_proposer:leader,wj_ty_topic:3,wj_ty_office:6,...extra}});
 const request=item(4,{wj_pq_waiting:1});
 let registered=0;
 const gate=runner({effects,triggers:{...triggers,WJ_pq_member:null,WJ_pq_public:null,WJ_pq_active:null,WJ_pq_person:null},
  primitives:{WJ_pq_member:()=>true,WJ_pq_public:()=>true,WJ_pq_active:()=>true,WJ_pq_person:()=>true,
   any_in_list:(c,s,n,p)=>c[n.children.find(x=>x.key==='variable').value].some(x=>
    gate.check(n.children.filter(t=>t.key!=='variable'),x,{...s,prev:c},p))},
  onEffect:n=>{if(n.key==='WJ_pq_create_request'){registered++;return true;}}
 });
 const can=c=>gate.check(triggers.WJ_pq_can_start.children,c);
 const lost=c=>gate.check(triggers.WJ_pq_displaced.children,c);
 const open=c=>gate.check(byName(guis.WJ_pq_panel_open).is_valid.children,c);
 assert(can(author)&&can(leader)&&open(leader)); // an unsent draft is private
 leader.vars.wj_ty_topic=8;author.vars.wj_ty_target={};
 court.wj_pq_requests.push(request);
 assert(!can(author)&&!can(leader)&&!open(leader)&&!lost(request));
 gate.run('WJ_pq_register',leader,{wj_pq_force:leader});assert.equal(registered,0);
 guest.is_ai=true;assert(!can(guest),'non-head AI may not initiate');
 guest.is_house_head=true;assert(can(guest)&&open(guest));
 Object.assign(guest.vars,{wj_ty_topic:3,wj_ty_office:6,wj_ty_target:{house:{house_confederation:other}}});
 const free=()=>gate.check(triggers.WJ_pq_kind_free.children,guest);
 assert(!free(),'other bloc, same office, pending answer');
 gate.run('WJ_pq_register',guest);assert.equal(registered,0);
 guest.vars.wj_ty_office=2;assert(free());
 gate.run('WJ_pq_register',guest);assert.equal(registered,1);
 guest.vars.wj_ty_office=6;
 assert(!free());
 const next=item(5,{wj_pq_waiting:1});court.wj_pq_requests.unshift(next);
 assert(lost(next)&&!lost(request),'earliest live serial wins regardless of list order');
 // Run the live daily cleanup before a stale reply can charge a hook.
 const story=defs('common/story_cycles/WJ_guoshi.txt').WJ_pq_request;
 const daily=story.children.find(n=>n.key==='effect_group'&&byName(n).days.value==='1');
 const pulse=byName(byName(daily).triggered_effect);
 assert(gate.check(pulse.trigger.children,next));
 assert(!gate.check(pulse.trigger.children,request));
 assert(!gate.check(triggers.WJ_pq_lead_valid.children,next));
 assert(!gate.check(triggers.WJ_pq_answer_valid.children,guest,{wj_pq:next}));
 delete request.vars.wj_pq_waiting;assert(!lost(next));
 court.wj_pq_requests=[request];assert(can(leader),'a late reply cannot reserve a new slot');
 Object.assign(request.vars,{wj_pq_collecting:1,wj_pq_started:1,wj_pq_year:1});
 assert(!can(leader));request.vars.wj_ty_proposer=person(clan);
 delete request.vars.wj_pq_collecting;request.vars.wj_pq_waiting=1;
 assert(!can(leader),'leadership handover keeps its existing slot');
 delete request.vars.wj_pq_year;assert(can(leader),'a handover cannot extend the collection deadline');
 const docket=item(4);request.vars.wj_pq_admitted=docket;request.vars.wj_pq_filed=1;
 court.wj_gs_cases.push(docket);assert(!can(leader)&&lost(next)&&!free());
 court.wj_pq_requests=[];assert(!can(leader),'pending court vote survives loss of the author story');
 docket.vars.wj_gs_result=1;assert(free());court.wj_pq_requests=[request];assert(can(leader),'delayed execution is not an open petition');
 delete docket.vars.wj_gs_result;court.holder={};assert(can(leader),'a previous court does not occupy this slot');
 leader.vars.wj_pq_used=1;assert(!can(leader)&&can(author),'personal yearly allowance stays independent');
}
{
 const bloc={},other={},writer={house:{house_confederation:bloc},vars:{wj_ty_topic:6,wj_ty_tier:1}};
 const eligible=()=>engine.check(triggers.WJ_pq_same_side.children,writer);
 writer.vars.wj_ty_target={house:{house_confederation:other}};assert(!eligible());
 writer.vars.wj_ty_target.house.house_confederation=bloc;assert(eligible());
 writer.vars.wj_ty_tier=2;writer.vars.wj_ty_target.house.house_confederation=other;assert(eligible());
 writer.vars.wj_ty_topic=20;assert(!eligible(),'nine gifts require the same bloc in a petition');
 writer.vars.wj_ty_target.house.house_confederation=bloc;assert(eligible());
 writer.vars.wj_ty_topic=17;writer.vars.wj_ty_target.house.house_confederation=other;assert(eligible());
}
{
 const model=runner({triggers,primitives:{
  any_in_list:(c,s,n)=>c[n.children[0].value].some(x=>model.check(n.children.slice(1),x,{...s,prev:c})),
  is_target_in_variable_list:(c,s,n)=>c[n.children[0].value].includes(s.prev)
 }});
 const matches=(a,b)=>model.check(triggers.WJ_pq_same_kind.children,a,{wj_pq_subject:b});
 for(const [topic,key] of [[3,'office'],[5,'tier'],[6,'tier'],[7,'tier'],[8,'law_kind'],[13,'tier']]){
  const issue=v=>({vars:{wj_ty_topic:topic,['wj_ty_'+key]:v,wj_ty_target:{}}});
  assert(matches(issue(1),issue(1))&&!matches(issue(1),issue(2)));
 }
 const minister={hd_is_any_ministry_title_trigger:true},other={hd_is_any_ministry_title_trigger:true};
 const remove=(office,role)=>({vars:{wj_ty_topic:4,wj_ty_dismiss_kind:1,wj_ty_removal_mode:1,wj_ty_office:office},wj_ty_removal_official_titles:[role]});
 assert(matches(remove(0,minister),remove(2,minister)));
 assert(!matches(remove(0,minister),remove(0,other)));
 assert(!matches(remove(4,minister),remove(2,other)));
 const actor={is_ai:false,is_house_head:true,vars:{wj_ty_topic:20},house:{house_confederation:{}}};
 actor['title:h_china']={holder:actor};
 const court=runner({triggers:{...triggers,WJ_pq_member:null},primitives:{WJ_pq_member:()=>true,any_in_list:()=>false}});
 const valid=k=>court.check(triggers[k].children,actor);
 assert(valid('WJ_pq_can_start')&&valid('WJ_pq_initiative'));
 actor.puppeteer={};assert(!valid('WJ_pq_can_start'));delete actor.puppeteer;
 for(const fields of [{wj_ty_topic:20},{wj_ty_topic:5,wj_ty_tier:4},{wj_ty_topic:5,wj_ty_tier:6}]){
  actor.vars=fields;actor.is_ai=true;assert(!valid('WJ_pq_initiative'));
  actor.is_ai=false;assert(valid('WJ_pq_initiative'));
 }
 actor.vars.wj_ty_topic=17;assert(!valid('WJ_pq_initiative'));
 const depose={vars:{wj_ty_topic:17},'title:h_china':actor['title:h_china']};
 const maySign=who=>court.check(triggers.WJ_pq_may_sign.children,depose,{candidate:who},{WHO:'scope:candidate'});
 assert(!maySign(actor)&&maySign({house:actor.house}));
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
const tierText=read('localization/simp_chinese/WJ_petition_l_simp_chinese.yml');
const nativeTier=read('localization/simp_chinese/hd_fb_ui_l_simp_chinese.yml').split('HD_FB_UI_COHESION_TT:')[1].split('\n')[0];
assert(nativeTier.includes('$COHESION_LEVEL_TOOLTIP$'));
for (const view of ['hd_fb_blocs_tab','window_confederation'])assert(read('gui/'+view+'.gui').includes('tooltip = "HD_FB_UI_COHESION_TT"'));

{
 const gate=runner({triggers:{...triggers,WJ_pq_can_start:null},values,primitives:{
  hd_fb_cohesion_at_least_trigger:(c,sc,e)=>c.cohesion>=Number(e.children.find(n=>n.key==='VALUE').value),
  WJ_pq_can_start:()=>true,hd_fb_is_leader_trigger:()=>true
 }});
 for(const [id,topic,sub] of registry){
  const min=[2,11,13,14].includes(id)?0:[3,7,24,26,38,40,44].includes(id)?50:[16,18,19,20,41,42,43].includes(id)?75:25;
  assert(nativeTier.includes("CohesionLevel.GetIndex,'(int32)"+min/25+"')),'WJ_pq_level_"+min+"'"));
  const found=tierText.split('\n').filter(l=>l.includes('WJ_pq_level_')&&l.includes('$WJ_pq_item_'+id+'$'));
  assert.equal(found.length,1);assert(found[0].includes('WJ_pq_level_'+min+':0'));

  const vars={wj_ty_topic:topic,wj_ty_office:sub,wj_ty_tier:sub,wj_ty_law_kind:sub,wj_ty_dismiss_kind:id<=5?1:id-4,wj_ty_removal_mode:sub,wj_pq_catalog:true};
  const button=guis['WJ_pq_new_'+id].children.find(n=>n.key==='is_valid').children;
  for(const cohesion of [0,24,25,49,50,74,75,100]){
   const row={vars,cohesion,'title:h_china':{holder:{}},'title:e_WJ_minister_cheng_xiang':{holder:{}}},pending={vars:{...vars,wj_pq_waiting:true,wj_ty_pq_clan:{cohesion}}};
   for(const [nodes,ctx] of [[button,row],[triggers.WJ_pq_cohesion_ok.children,row],[triggers.WJ_pq_cohesion_ok.children,pending]])
    assert.equal(gate.check(nodes,ctx),cohesion>=min,'petition '+id+' at cohesion '+cohesion);
  }
 }
}
{
 const court={holder:{}},person={is_alive:true,is_adult:true,is_imprisoned:false,is_incapable:false,'title:h_china':court};
 const people=runner({triggers,primitives:{WJ_ty_memorial_in_realm:()=>true,is_councillor_of:c=>!!c.central,WJ_ty_inner:c=>!!c.seated,
  hd_fb_is_leader_trigger:c=>!!c.leader}});
 person.is_landed=false;person.titles=[];
 const eligible=c=>people.check(triggers.WJ_pq_person.children,c);
 assert(!eligible(person));person.house={house_head:person};assert(eligible(person));
 const other={...person,primary_title:{},highest_held_title_tier:1};
 assert(!eligible(other));other.office=true;assert(!eligible(other),'private staff');
 other.seated=true;assert(eligible(other));other.seated=false;
 const land={tier:1,is_landless_type_title:false,is_noble_family_title:false,hd_is_any_ministry_title_trigger:false};
 other.titles=[{...land,hd_is_any_ministry_title_trigger:true}];other.central=true;assert(eligible(other));
 other.central=false;other.is_landed=true;assert(!eligible(other));
 other.titles=[{...land,is_landless_type_title:true,tier:4}];assert(!eligible(other));
 other.titles=[{...land,tier:4,is_titular:true}];assert(!eligible(other));
 other.titles=[land];assert(eligible(other),'real barony');
 other.is_imprisoned=true;assert(!eligible(other));court.holder=person;assert(!eligible(person));person.leader=true;assert(eligible(person));
 assert.equal(engine.resolve('WJ_pq_army',{current_military_strength:1146}),1146);
 assert(!JSON.stringify(values.WJ_pq_army).includes('maa_current_troops_count'));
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
 const follower={vars:{wj_pq_view:petition},house:writer.house};
 leader.vars={wj_pq_view:petition};leader.house=writer.house;
 const shown=(who,key)=>role.check(byName(guis['WJ_pq_'+key]).is_shown.children,who,{root:who});
 const actions=who=>['withdraw','invitation_open','nudge','review'].filter(k=>shown(who,k));
 assert.deepEqual(actions(writer),['withdraw','invitation_open','nudge']);
 assert.deepEqual(actions(follower),['invitation_open']);
 assert.deepEqual(actions(leader),['withdraw','invitation_open','review']);
 petition.heads=[];assert(!role.check(triggers.WJ_pq_can_invite.children,writer));
}
// Hover never opens the leader's draft. A click rechecks the new rate once; only AI can file in that check.
for(const [ai,rate,expected] of [[true,50,'file'],[false,50,'notify'],[true,49,'stale']]){
 const host={is_ai:ai,vars:{}},writer={vars:{}},story={vars:{wj_ty_proposer:host,wj_ty_pq_author:writer,wj_ty_pq_rate:50,wj_pq_can_send:true}};
 writer.vars.wj_pq_view=story;
 let reads=0,files=0,mails=0;
 const flow=runner({effects:{WJ_pq_check:effects.WJ_pq_check},triggers:{...triggers,WJ_pq_active:null,WJ_pq_file_ok:null},
  primitives:{WJ_pq_active:()=>true,WJ_gs_unique:()=>true,WJ_gs_legal:()=>true,WJ_pq_file_ok:()=>true,WJ_gs_sponsor_willing:()=>true},
  values:{WJ_ty_manager_index:()=>0,WJ_ty_total:()=>100,WJ_ty_threshold:()=>100},
  onEffect(n,c,s){
   if(n.key==='WJ_pq_refresh'){
    ++reads;story.vars.wj_ty_pq_rate=rate;host.vars.wj_ty_pq_bonus=0;
    flow.run('WJ_pq_check',host,{...s,wj_pq:story});return true;
   }
   if(n.key==='WJ_gs_file'){++files;story.vars.wj_pq_filed=true;return true;}
   if(n.key==='send_interface_toast'){if(c===host)++mails;return true;}
   return ['WJ_gs_save_draft','WJ_gs_copy','WJ_ty_read_seats','WJ_pq_read_chair','WJ_gs_restore'].includes(n.key);
  }});
 const click=()=>flow.execute(byName(guis.WJ_pq_nudge).effect.children,writer,{root:writer});
 click();if(expected!=='stale')click();
 assert.deepEqual([reads,files,mails,!!story.vars.wj_pq_urged],[1,+(expected==='file'),+(expected==='notify'),expected!=='stale']);
}
// Evaluate admission separately from drafting. The engine supplies the live people and court.
{
 const gs=defs('common/scripted_triggers/WJ_gs_triggers.txt');
 const ty=defs('common/scripted_triggers/WJ_tingyi_triggers.txt');
 const checks=runner({effects,values:{...values,WJ_ty_manager_index:3},triggers:{
  WJ_pq_displaced:triggers.WJ_pq_displaced,WJ_pq_topic:triggers.WJ_pq_topic,WJ_gs_legal:gs.WJ_gs_legal,WJ_gs_manager_present:gs.WJ_gs_manager_present,
  WJ_ty_draft_valid:ty.WJ_ty_draft_valid,WJ_ty_manager_seat_filled:ty.WJ_ty_manager_seat_filled
 },primitives:{
  WJ_pq_active:c=>!!c.vars.wj_pq_year, WJ_pq_same_side:()=>true,
  WJ_pq_has_seat:c=>c.supporter, WJ_pq_chair:c=>c.chair,
  WJ_ty_amnesty_ready:c=>c.legal, WJ_gs_unique:c=>c.unique
 }});
 const author={vars:{}}, leader={is_ai:false,supporter:true,chair:true,legal:true,unique:true,vars:{wj_ty_topic:19,wj_ty_pq_author:author,wj_ty_pq_rate:0}};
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
 const ordinary={legal:true,vars:{wj_ty_topic:19}};
 assert(!checks.check(gs.WJ_gs_legal.children,ordinary),'ordinary proposal still needs a chair');
 ordinary.vars.wj_ty_seat_3={is_alive:true};
 assert(checks.check(gs.WJ_gs_legal.children,ordinary));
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
assert.match(read('gui/WJ_guoshi.gui'),/Not\(GameHasMultiplePlayers\).*WJ_gs_conclude/);
assert.match(read('common/scripted_triggers/WJ_gs_triggers.txt'),/WJ_gs_can_conclude[^]*?has_multiple_players = no/);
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
 const route=runner({effects:{},triggers:checks,primitives:{any_in_list:()=>false,WJ_pq_member:()=>true,WJ_ty_session:()=>true,hd_fb_cohesion_at_least_trigger:()=>true,hd_fb_is_leader_trigger:c=>c.leader}});
 const valid=guis.WJ_pq_switch_route.children.find(n=>n.key==='is_valid').children;
 const our={},other={},actor={is_ai:false,'title:h_china':{holder:{}},house:{house_confederation:our},vars:{wj_ty_topic:3,wj_ty_office:2}};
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
 for(const [view,key,hint] of [[sidebar,'invitation_open','invite_tip'],[sidebar,'review','check_needed'],[ui,'submit','review_expired']]){
  const call="GetScriptedGui('WJ_pq_"+key+"').";
  assert(view.includes(call+'Execute(')&&view.includes(call+'IsValid(')&&view.includes("Localize('WJ_pq_"+hint+"')"));
  assert(!view.includes(call+'IsValidTooltip(')&&!view.includes(call+'BuildTooltip('),'avoid expanding court predicates on hover');
 }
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
 // Only current heads follow the bloc. A non-head may sign individually.
 const family={house_head:follower,house_confederation:{leading_house:{house_head:cohead}}};
 follower.house=family;
 const relative={house:family};
 const signed=who=>model.check(triggers.WJ_pq_supported.children,petition,{guest:who},{WHO:'scope:guest'});
 assert(signed(follower)&&!signed(relative)&&signed(signer));
 family.house_head=relative;
 assert(signed(relative)&&!signed(follower));
 family.house_head=follower;
 const minister={house:family,office:true};
 assert(!signed(minister)&&!signed({house:family,count:true}));
 petition.wj_pq_direct.push(minister);assert(signed(minister));petition.wj_pq_direct.pop();
 assert(JSON.stringify(effects.WJ_pq_refresh).includes('every_house_member'));
 assert(!JSON.stringify(values.WJ_pq_added_army).includes('every_house_member'));
 assert(JSON.stringify(values.WJ_pq_added_army).includes('house_head'));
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
 const prompt=runner({effects,primitives:{always:(_c,_s,n)=>n.value==='yes',WJ_pq_public:()=>true,WJ_pq_clan_ready:()=>true},onEffect:(e,c)=>{if(e.key==='clear_variable_list'){c[e.value]=[];return true}}});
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
 assert(ui.includes("ScriptValue('WJ_pq_card_gain')"));
 const cards=ui.slice(ui.indexOf('name = "WJ_pq_picker_body"'),ui.indexOf('text = WJ_pq_pick_help'));
 assert(cards.includes('datamodel_reuse_widgets = yes')&&!cards.includes('WJ_pq_card_gain')&&!cards.includes("WJ_pq_choose_guest').IsValid"));
 assert(names.includes('[wj_pq_group_power|E]')&&names.includes('[wj_pq_military_power|E]'));
 assert(!names.includes("AddScope('wj_pq',GetPlayer.MakeScope.Var("));
 const draftUI=read('gui/WJ_tingyi.gui');
for(const [pane,roles] of [[ui,['Character',"GetPlayer.MakeScope.Var('wj_pq_choice').Char"]],[draftUI,["GetPlayer.MakeScope.Var('wj_pq_nominee').Char"]]]){
 assert(!pane.includes('wj_pq_offer_to')&&!pane.includes('WJ_pq_offer_window'));
 for(const who of roles){
  const prefix="GuiScope.SetRoot("+who+".MakeScope).AddScope('wj_pq_inviter_ui',GetPlayer.MakeScope).";
  assert.equal(pane.split(prefix+"GetScriptValueBreakdown('WJ_pq_will')").length-1,1,'build the breakdown only on hover');
  assert.equal(pane.split(prefix+"ScriptValue('WJ_pq_will')|=+0").length-1,2,'row and popup read the same scalar');
  assert(pane.includes("LessThan_CFixedPoint("+prefix+"ScriptValue('WJ_pq_will')"));
 }
}
assert(!names.includes('ValueBreakdown.GetFixedPointValue'));
 assert(ui.includes("ScriptValue('WJ_pq_card_gain')")&&ui.includes("ScriptValue('WJ_pq_card_army')"));
 assert(!names.includes('÷')&&!names.includes('商议联署'));
 assert(!effects.WJ_pq_pay&&!guis.WJ_pq_offer_send);
 assert.equal(draftUI.split("WJ_pq_petition').Execute").length,2);
 const readout=runner({values:{...values,WJ_pq_will:(c,s)=>s.wj_pq.will+c.opinion,WJ_pq_guest_gain:(c,s)=>s.wj_pq.gain+c.army}});
 const guest={opinion:-10,army:0.4};
 for(const will of [0,25]){
  const viewer={vars:{wj_pq_view:{will,gain:will/10}}};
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
 const relations=Object.fromEntries([...read('common/script_values/WJ_pq_values.txt').matchAll(/\b(has_relation_\w+|is_(?:child|parent|sibling|close_family)_of) =/g)].map(([,key])=>[key,(c,sc,e)=>c.ties?.[key]===will.resolve(e.value,c,sc)]));
 const will=runner({values:{...votes,...values},triggers:{},onValueSource:(key,v)=>terms.push([key,v]),primitives:{
  hd_fb_allied_blocs_trigger:c=>!!c.ally, hd_fb_same_bloc_trigger:c=>!!c.member,hd_fb_ally_opposed_stance_trigger:c=>!!c.opposed,
  opinion:(c,sc,e)=>{
   const v=e.children[0].value.includes('wj_ty_target')?c.targetLike??0:c.likes;
   const {op,value}=e.children[1];return op==='>='?v>=+value:op==='<'?v<+value:v<=+value;
  },
  ...relations,WJ_ty_close_relation:()=>false,
  has_trait:(c,sc,e)=>c.trait===e.value,is_spouse_of:()=>false
 }});
 const inviter={vars:{wj_pq_view:offer}};
 for(const [actor,expected] of [[{likes:-4},-10],[{likes:-22,trait:'ambitious'},-10],[{likes:20,trait:'gregarious'},0],[{likes:39,trait:'shy'},-10],[{likes:40,ally:true},30],[{likes:-40},-40],[Object.assign(offer.vars.wj_ty_proposer,{member:true}),5]]){
  terms.length=0;
  assert.equal(will.resolve('WJ_pq_will',actor,{wj_pq_inviter_ui:inviter}),expected);
  assert.equal(terms.reduce((n,[k,v])=>n+v,0),expected);
  assert(terms.every(([k])=>names.includes(k+':')));
  assert.equal(will.resolve('WJ_pq_will',actor,{wj_pq:offer}),expected);
 }
 // Pre-endorsement uses the draft and no honorary bonus. Retired bargaining terms cannot affect the score.
 const victim={likes:0,trait:'ambitious'};
 offer.vars.wj_ty_topic=4;offer.vars.wj_ty_target=victim;
 terms.length=0;
 assert.equal(will.resolve('WJ_pq_will',victim,{wj_pq_inviter_ui:inviter}),-165);
 assert.deepEqual(terms.map(([k,v])=>v),[-10,5,-160]);
 assert.equal(will.resolve('WJ_pq_will',{likes:0},{wj_pq_inviter_ui:inviter}),-10);
 for(const [trait,expected] of [['brave',0],['craven',-20]]){
  terms.length=0;
  assert.equal(will.resolve('WJ_pq_will',{likes:0,trait},{wj_pq_inviter_ui:inviter}),expected);
  assert.equal(terms.reduce((n,[k,v])=>n+v,0),expected);
 }
 const chief={member:true,likes:-41,is_ai:true},writer={vars:{wj_ty_topic:3,wj_ty_pq_draft:true,wj_pq_nominee:chief},house:{house_confederation:{leading_house:{house_head:chief}}}};
 const score=()=>will.resolve('WJ_pq_will',chief,{wj_pq_inviter_ui:writer});
 assert.equal(score(),-25);
 for(const chip of ['gold','prestige','influence','hook'])writer.vars['wj_pq_chip_'+chip]=true;
 assert.equal(score(),-25);
 writer.vars.wj_pq_view=offer;assert.equal(score(),-25,'another open request cannot change the draft');
 // A draft, a row and a dispatched petition use the same concrete reasons.
 const ruler={},proposer={},drafter={},subject={};
 const checkWill=(observer,fields,why,points)=>{
  const topic={wj_ty_topic:3,wj_ty_emperor:ruler,...fields};
  const plan={vars:{...topic,wj_ty_proposer:proposer,wj_ty_pq_author:drafter}};
  for(const sc of [{wj_pq:plan},{wj_pq_inviter_ui:{vars:{wj_pq_view:plan}}}]){
   terms.length=0;
   const actual=will.resolve('WJ_pq_will',{likes:0,...observer},sc);
   assert.equal(actual,-10+points,why);
   assert.deepEqual(terms.filter(([k])=>k!=='WJ_pq_will_base'),[['WJ_pq_will_'+why,points]]);
   assert.equal(terms.reduce((s,[,v])=>s+v,0),actual);
  }
 };
 checkWill({ties:{has_relation_best_friend:drafter,has_relation_friend:drafter}},{},'best',30);
 checkWill({ties:{has_relation_nemesis:drafter,has_relation_rival:drafter}},{},'nemesis',-80);
 checkWill({ties:{has_relation_elder:drafter}},{},'elder',25);
 checkWill({vars:{wj_mufu_owner:drafter}},{},'patron',25);
 checkWill({ties:{has_relation_rival:proposer}},{},'chair_rival',-25);
 checkWill({trait:'trusting'},{},'recommend',5);
 checkWill({trait:'compassionate'},{wj_ty_topic:19},'mercy',15);
 checkWill({targetLike:40},{wj_ty_target:subject},'esteem_gain',10);
 checkWill({ties:{is_close_family_of:subject}},{wj_ty_target:subject,wj_ty_topic:4},'family_loss',-65);
 for(const [stance,topic,tier,points] of [['zunwang',6,3,10],['zunwang',6,1,-10],['jinqu',8,1,10],['shoujiu',17,1,-30]]){
  checkWill({vars:{hd_party_my_court:ruler,hd_party_my_stance:'flag:'+stance}},{wj_ty_topic:topic,wj_ty_tier:tier},stance,points);
 }
 for(const [,k] of read('common/script_values/WJ_pq_values.txt').matchAll(/desc = (WJ_pq_will_\w+)/g))assert(names.includes(k+':'),k);
 const preview=runner({values:{...values,WJ_pq_added_power:c=>c.netPower,WJ_pq_added_army:c=>c.netArmy}});
 const project=(a,b)=>preview.resolve('WJ_pq_guest_gain',{netPower:a,netArmy:b},{wj_pq:sample});
 const sample={vars:{wj_pq_power:503,wj_pq_all_power:4245,wj_pq_army:100,wj_pq_all_army:4505}};
 for(const [field,v] of [['power',480],['army',100]]){
  assert(ui.includes("ScriptValue('WJ_pq_card_"+field+"')"));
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
// Exercise the actual send checks, including the one-use forced path.
{
 const chief={leader:true,is_ai:true,will:-25}, guest={is_ai:true,will:-10}, story={vars:{}};
 const author={house:{house_confederation:{leading_house:{house_head:chief}}},vars:{}};
 const calls=[];
 const probe=runner({effects,triggers:{...triggers,WJ_pq_member:null,WJ_pq_appeal_ok:null,WJ_pq_invitee_ok:null},
  values:{WJ_pq_will:c=>c.will},
  primitives:{hd_fb_is_leader_trigger:(c,s,n)=>!!c.leader===(n.value==='yes'),
   WJ_pq_member:()=>true,WJ_pq_appeal_ok:c=>!!c.vars.wj_ty_confirmed,WJ_pq_invitee_ok:c=>!!c.vars.wj_pq_choice,
   has_strong_hook:c=>!!c.hook||c.cooling,has_hook:c=>!!c.hook||c.cooling||c.weak,
   has_strong_usable_hook:c=>!!c.hook, is_target_in_variable_list:c=>!!c.bound},
  onEffect(n,c,s){
   if(n.key==='clear_variable_list'){c.lists={};return true;}
   if(['WJ_pq_register','WJ_pq_ask'].includes(n.key)){calls.push([n.key,c,s.wj_pq_sender,s.wj_pq_force]);return true;}
  }});
 const draftUI=read('gui/WJ_tingyi.gui');
 const invites=defs('common/character_interactions/WJ_tingyi_interactions.txt');
 for(const lead of [true,false]){
  author.vars=lead?{wj_ty_pq_draft:true,wj_ty_confirmed:true,wj_pq_nominee:chief}:{wj_pq_inviting:true,wj_pq_choice:guest,wj_pq_view:story};
  const to=lead?chief:guest, key=lead?'WJ_pq_lead_interaction':'WJ_pq_invite_interaction';
  const fields=byName(invites[key]),option=byName(fields.send_option);
  const scopes=(hook=false,recipient=to)=>({actor:author,recipient,hook,root:author});
  const valid=(...args)=>probe.check(fields.can_send.children,author,scopes(...args));
  const press=(...args)=>probe.execute(fields.on_accept.children,author,scopes(...args));
  const toggle=()=>probe.check(option.is_valid.children,author,scopes());
  assert((lead?draftUI:ui).includes("OpenPlayerInteraction('"+key+"')"));
  assert.equal(option.flag.value,'hook');
  author.is_ai=false;author.hook=false;
  assert(probe.check(fields.is_shown.children,author,scopes()));
  assert(!valid());press();assert(!calls.length&&!toggle());
  for(const reason of ['weak','cooling']){
   author[reason]=true;assert(!toggle()&&!valid(true));press(true);assert(!calls.length);author[reason]=false;
  }
  to.is_ai=false;assert(valid());to.is_ai=true;
  to.will=0;assert(valid());to.will=-55;
  author.hook=true;assert(toggle()&&valid(true)&&!valid()&&!calls.length);
  assert(!valid(true,author));press(true,author);assert(!calls.length);
  if(lead){author.house.house_confederation.leading_house.house_head=guest;assert(!valid(true));author.house.house_confederation.leading_house.house_head=chief;}
  else {story.bound=true;assert(!valid(true));story.bound=false;}
  author.hook=false;press(true);assert(!calls.length);
  author.hook=true;press(true);assert.deepEqual(calls.shift(),[lead?'WJ_pq_register':'WJ_pq_ask',lead?author:guest,author,to]);
  if(!lead){assert(!valid(true));Object.assign(author.vars,{wj_pq_inviting:true,wj_pq_choice:guest});}
  to.will=25;press();assert.deepEqual(calls.shift(),[lead?'WJ_pq_register':'WJ_pq_ask',lead?author:guest,author,undefined]);
 }
 const confirmation=read('gui/interaction_confirmation.gui').split('name = "WJ_pq_confirmation"')[1].split('vbox_interaction_options =')[0];
 for(const k of ['widget_interaction_option_item','button_radio =','OptionItem.OnClick',"GetOptionItemByFlag('hook').HasOption","GetScriptValueBreakdown('WJ_pq_will')","ScriptValue('WJ_pq_will')"])assert(confirmation.includes(k),k);
 assert(!ui.includes('wj_pq_force_to')&&!draftUI.includes('wj_pq_force_to'));
 const nudge=read('gui/window_factions.gui').split('\n').find(l=>l.includes("GetScriptedGui('WJ_pq_nudge').Execute("));
 assert(nudge && nudge.includes('WJ_pq_nudge_status') && !nudge.includes('IsValidTooltip'));
 assert(nudge.includes("GetScriptedGui('WJ_pq_nudge').IsShown(") && nudge.includes("GetScriptedGui('WJ_pq_nudge').IsValid("));
 const card=read('localization/simp_chinese/WJ_petition_card_l_simp_chinese.yml');
 assert(nudge.includes('text = WJ_pq_card_nudge') && /WJ_pq_card_nudge:.*\$WJ_pq_nudge_text\$/.test(card));
 assert.match(card,/WJ_pq_card_army_points:.*\[wj_pq_military_power\|E\]/);
 const votes=read('gui/WJ_guoshi.gui').split('\n').filter(l=>l.includes('tooltip =') && l.includes("GetScriptedGui('WJ_gs_vote_"));
 for(let i=0;i<5;i++) assert(votes.some(l=>l.includes("GetScriptedGui('WJ_gs_vote_"+i+"').Execute(") &&
  l.includes("GetScriptedGui('WJ_gs_bound_voice').IsShown(") && l.includes("'WJ_gs_vote_lock', 'WJ_gs_vote_preview_"+i+"'")));
 const charges=[];
 const binding=runner({effects,onEffect(n,c,s){
  if(n.key==='use_hook'){charges.push([c,s.wj_pq_bound_member]);return true;}
  if(['add_to_variable_list','add_house_unity_interaction_effect','send_interface_toast'].includes(n.key))return true;
 }});
 binding.run('WJ_pq_bind',guest,{wj_pq:story,wj_pq_sender:author,wj_pq_force:guest});
 assert.deepEqual(charges,[[author,guest]]);
}
// Run the real invitation and reply effects, including expired mail and a changed leader.
{
 const {one}=require('./helpers/ck3_effect_harness');
 const story={vars:{},lists:{}},sender={is_ai:false},group={},guest={is_ai:false,will:-10,current_date:10,house:{house_confederation:group}};
 const mail=()=>({current_date:guest.current_date,root:guest,wj_pq:story,wj_pq_sender:sender});
 let hooks=0,letters=0,refreshes=0;
 const gate=runner({effects,triggers:{...triggers,WJ_pq_active:null,WJ_pq_person:null,WJ_pq_collector:null,WJ_pq_lead_valid:null},values:{WJ_pq_will:c=>c.will,WJ_pq_mail_age:values.WJ_pq_mail_age},
  primitives:{WJ_pq_active:()=>true,WJ_pq_person:()=>true,WJ_pq_collector:c=>c===sender,
   WJ_pq_lead_valid:()=>true,hd_fb_is_leader_trigger:(c,s,n)=>!!c.leader===(n.value==='yes'),
   is_target_in_variable_list:(c,s,n,p)=>(c.lists[one(n,'name').value]||[]).includes(gate.resolve(one(n,'target').value,c,s,p))},
  onEffect(n,c,s,p){
   if(['add_to_variable_list','remove_list_variable'].includes(n.key)){
    const list=c.lists[one(n,'name').value]??=[],person=gate.resolve(one(n,'target').value,c,s,p);
    if(n.key==='add_to_variable_list')list.push(person);else if(list.includes(person))list.splice(list.indexOf(person),1);
    return true;
   }
   if(n.key==='trigger_event'){letters++;return true;}
   if(n.key==='WJ_pq_refresh'){refreshes++;return true;}
   if(n.key==='use_hook'){assert.equal(c,sender);hooks++;return true;}
   if(['add_house_unity_interaction_effect','send_interface_toast'].includes(n.key))return true;
  }});
 const old=mail();gate.run('WJ_pq_ask',guest,old);
 gate.run('WJ_pq_ask',guest,mail());assert.equal(letters,1);
 guest.current_date+=30;old.current_date=guest.current_date;story.lists.wj_pq_pending=[];
 const again=mail();gate.run('WJ_pq_ask',guest,again);
 gate.run('WJ_pq_answer',guest,old);assert(!refreshes);
 guest.leader=true;gate.run('WJ_pq_answer',guest,again);assert(!refreshes);
 story.lists.wj_pq_pending=[];
 const forced={...mail(),wj_pq_force:guest};
 gate.run('WJ_pq_ask',guest,forced);
 assert.deepEqual(story.lists.wj_pq_heads,[guest]);assert.equal(hooks,1);assert.equal(refreshes,1);
 gate.run('WJ_pq_answer',guest,forced);assert.equal(hooks,1);assert.equal(letters,2);
 story.vars={wj_ty_proposer:guest,wj_pq_round:2};
 for(const round of [1,2])assert.equal(gate.check(triggers.WJ_pq_current_lead_reply.children,story,{...mail(),wj_pq_round:round}),round===2);
 const proposal={vars:{wj_ty_proposer:guest,wj_ty_pq_author:sender,wj_pq_waiting:true},lists:{}};
 const request={...mail(),wj_pq:proposal,wj_pq_force:guest};
 gate.run('WJ_pq_lead_decision',guest,request);
 assert.equal(hooks,2);assert.equal(letters,2);assert.equal(refreshes,2);
 assert.deepEqual(proposal.lists.wj_pq_heads,[guest]);
 assert.deepEqual(proposal.lists.wj_pq_bound,[guest]);assert(!request.wj_pq_force);
 for(const f of ['common/on_action/hd_fb_on_actions.txt','common/scripted_effects/10_dlc_tgp_house_bloc_scripted_effects.txt'])
  assert(read(f).includes('WJ_pq_refresh_changed_heads = yes'));
}
console.log('PASS petitions: 30 routes, exclusions, native request dialogs, strong hooks, single-pass reminders, current military strength, all bands, session guards and route tooltips.');
