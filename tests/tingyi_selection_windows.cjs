
'use strict';

const assert = require('node:assert/strict');
const { parse, read, byName, one, runner } = require('./helpers/ck3_effect_harness');
const defs = path => byName(parse(read(path)));
const eraEvents = defs('events/WJ_tianjia_era_events.txt');
const eraEffects = {
 WJ_ty_note_recent:defs('common/scripted_effects/WJ_tingyi_effects.txt').WJ_ty_note_recent,
 ...defs('common/scripted_effects/WJ_tianjia_era_effects.txt'),
 ...defs('common/scripted_effects/WJ_ty_era_nominations.txt'),
};
const eraTriggers = {
 ...defs('common/scripted_triggers/WJ_tianjia_era_triggers.txt'),
 ...defs('common/scripted_triggers/WJ_ty_era_nominations.txt'),
};
const children = (node, key) => node.children.filter(child => child.key === key);
const value = (node, key) => one(node, key).value;
const pool = one(eraEffects.WJ_ty_era_refresh_pool, 'switch');
const names = new Set();
for (let category = 1; category <= 10; category++) {
 const eventKey = 'SG_Nianhao_event.' + String(category + 2).padStart(3, '0');
 const original = children(eraEvents[eventKey], 'option').flatMap(option =>
  children(option, 'WJ_era_select_named').map(effect => value(effect, 'ERA')));
 const copied = children(one(pool, String(category)), 'WJ_ty_era_pool_add').map(effect => value(effect, 'ERA'));
 assert.deepEqual(copied, original, eventKey);
 copied.forEach(name => names.add('flag:' + name));
}
const settlement = one(eraEffects.WJ_ty_era_enact_offer, 'switch');
assert.deepEqual(new Set(settlement.children.slice(1).map(entry => entry.key)), names);
assert(!eraEvents['SG_Nianhao_event.014'].children.some(n=>n.key==='window'),'four-name reply uses the native wrapped event window');
assert.equal(value(eraEvents['SG_Nianhao_event.001'], 'window'), 'WJ_era_proclamation_window');
const offerOptions = children(eraEvents['SG_Nianhao_event.014'], 'option');
assert.equal(offerOptions.length, 4);
assert.equal(value(offerOptions[3], 'is_cancel_option'), 'yes');

const engine = runner({
 effects: eraEffects,
 triggers: eraTriggers,
 primitives: { always:(_,__,node)=>node.value==='yes', any_in_list:(ctx,scopes,node)=>(ctx.lists?.[value(node,'variable')]||[]).some(x=>engine.check(node.children.filter(n=>n.key!=='variable'),x,scopes)), is_ai: (ctx, _, node) => Boolean(ctx.is_ai) === (node.value === 'yes'), NAND: (ctx, scopes, node) => !engine.check(node.children, ctx, scopes),
  WJ_cr_crowned_king: (_, __, node) => node.value === 'no',
  WJ_ty_session: () => true, WJ_ty_roster_current: () => true },
 onEffect(node, ctx, scopes) {
  if (node.key === 'WJ_era_chronicle_record' || node.key === 'WJ_ty_invalidate') return true; // Separate recorder / session suites own these boundaries.
  if(node.key==='while'){
   const bound=Number(value(node,'count'));
   for(let i=0;i<bound&&engine.check(one(node,'limit').children,ctx,scopes);i++)
    engine.execute(node.children.filter(n=>!['count','limit'].includes(n.key)),ctx,scopes);
   return true;
  }
  if(node.key==='save_scope_value_as'&&typeof ctx==='string'&&ctx.startsWith('flag:'))
   assert.fail('Script-value capture cannot read an enumerated flag as a number');
  if(node.key==='add_to_variable_list'){((ctx.lists||={})[value(node,'name')]||=[]).push(engine.resolve(value(node,'target'),ctx,scopes));return true;}
  if(node.key==='clear_variable_list'){delete (ctx.lists||={})[node.value];return true;}
  if(node.key==='remove_list_variable'){const key=value(node,'name'),target=engine.resolve(value(node,'target'),ctx,scopes);ctx.lists[key]=ctx.lists[key].filter(x=>x!==target);return true;}
  if(node.key==='random_in_list'){const xs=ctx.lists[value(node,'variable')];const chosen=xs[(ctx.sampleIndex||0)%xs.length];if(chosen)engine.execute(node.children.filter(n=>!['variable','limit'].includes(n.key)),chosen,scopes);return true;}
  if (node.key === 'random_list') {
   const eligible = node.children.filter(branch => engine.check(branch.children.find(n=>n.key==='trigger')?.children||[],ctx,scopes));
   ctx.eraWeights = eligible.map(branch => branch.key);
   const chosen = eligible[ctx.eraIndex ?? 0];
   if (chosen) engine.execute(chosen.children.filter(term => term.key !== 'trigger'),ctx,scopes);
  } else if (node.key === 'switch') {
   const branch = node.children.find(candidate => engine.resolve(candidate.key,ctx,scopes) === engine.resolve(value(node, 'trigger'), ctx, scopes));
   if (branch) engine.execute(branch.children, ctx, scopes);
  } else if (node.key === 'add_character_flag') {
   ctx.flags.push(node.value ?? value(node, 'flag'));
   if(node.children && value(node,'flag')==='wj_ty_era_filed') (ctx.expiry||={}).wj_ty_era_filed=(scopes.current_date??0)+365*Number(value(node,'years'));
   if (node.children?.some(term => term.key === 'years') && value(node,'flag')==='gaiyuan_flag') ctx.cooldown = one(node, 'years');
  } else if (node.key === 'set_global_variable') {
   ctx['global_var:' + value(node, 'name')] = true;
  } else if (node.key === 'trigger_event') {
   ctx.events.push(node.value ?? value(node, 'id'));
  } else if (!['WJ_life_record_era_proclamation','every_vassal_or_below', 'remove_all_NianHao', 'send_interface_message'].includes(node.key)) {
   return false;
  }
  return true;
 },
});
const emperor = {
 is_alive:true, is_imprisoned:false, highest_held_title_tier:6,
 is_independent_ruler:true, governmentFlags:['government_is_celestial'],
 vars:{}, flags:[], events:[],
};
emperor['title:h_china'] = {holder: emperor};
emperor.top_liege=emperor;emperor.primary_title=emperor['title:h_china'];
const proposer = { vars: {
 wj_ty_emperor: emperor,
 wj_ty_era_draft_1: 'flag:SG_nianhao_ganlu',
 wj_ty_era_draft_2: 'flag:SG_nianhao_zhangwu',
 wj_ty_era_draft_3: 'flag:SG_nianhao_yongkang',
} };
const draft = () => engine.check(eraTriggers.WJ_ty_era_slate_valid.children, proposer, {}, { SLOTS:'draft' });
assert(draft());
proposer.vars.wj_ty_era_draft_2 = 'flag:SG_nianhao_longxing1';
proposer.vars.wj_ty_era_draft_3 = 'flag:SG_nianhao_longxing2';
assert(!draft(), 'distinct historical tokens cannot nominate the same written name');
proposer.vars.wj_ty_era_draft_2 = 'flag:SG_nianhao_zhangwu';
proposer.vars.wj_ty_era_draft_3 = 'flag:SG_nianhao_yongkang';
const scopes = {};
engine.run('WJ_ty_era_offer', proposer, scopes);
assert.deepEqual(emperor.events, ['SG_Nianhao_event.014']);
assert.equal(emperor.cooldown, undefined, 'approved vote only sends an offer');
assert.equal(emperor.vars.wj_ty_era_offer_1, proposer.vars.wj_ty_era_draft_1);
assert(!Object.hasOwn(scopes,'wj_ty_era_offer_1'));
assert(engine.check(one(offerOptions[3],'trigger').children,emperor,scopes));
const canSelect = (i, eventScopes = scopes) => engine.check(one(offerOptions[i], 'trigger').children, emperor, eventScopes);
assert(canSelect(0));
emperor['global_var:SG_nianhao_ganlu'] = true;
assert(!canSelect(0), 'a name reserved after the vote is no longer selectable');
assert(canSelect(1));
engine.execute([one(offerOptions[3], 'hidden_effect')], emperor, scopes);
assert.equal(emperor.cooldown, undefined);
assert(!emperor.flags.includes('wj_era_choice_pending'));

const next = {};
engine.run('WJ_ty_era_offer', proposer, next);
assert(!canSelect(1, scopes), 'an earlier decision cannot modify a newer offer');
assert(canSelect(1, next));
engine.execute([one(offerOptions[1], 'hidden_effect')], emperor, next);
assert.equal(emperor.vars.SG_nianhao_zhangwu, true);
assert.equal(emperor.vars.SG_NianHao_data, 1);
assert.equal(emperor.cooldown, undefined, 'a player proclamation has no interval');
assert.equal(emperor['title:h_china'].vars?.wj_ty_era_recent_emperor,undefined);
assert(emperor.flags.includes('wj_ty_recent_era'));
assert(emperor.events.includes('SG_Nianhao_event.001'));
assert(!emperor.flags.includes('wj_ty_era_offer_pending'));
assert(!emperor.flags.includes('wj_era_choice_pending'));
assert.equal(emperor.vars.wj_ty_era_offer_2,undefined);

// A human can submit a new slate even if the monarch is AI and the last proclamation was recent.
const secondProposer = {vars:{wj_ty_emperor:emperor,wj_ty_topic:24,
 wj_ty_era_draft_1:'flag:SG_nianhao_anfu',wj_ty_era_draft_2:'flag:SG_nianhao_anhe',
 wj_ty_era_draft_3:'flag:SG_nianhao_anning'}};
const courtReady = () => engine.check(eraTriggers.WJ_ty_era_ready.children, secondProposer);
emperor.flags.push('gaiyuan_flag'); // An old save can still carry the retired court flag.
for (const aiRuler of [false, true]) {
 emperor.is_ai = aiRuler;
 secondProposer.is_ai = false;
 assert(courtReady());
 secondProposer.is_ai = true;
 assert(courtReady(),'the AI filing cooldown must not invalidate an already filed case');
}
emperor.is_ai = false;
secondProposer.is_ai = false;
const subsequent = {};
engine.run('WJ_ty_era_offer', secondProposer, subsequent);
assert(canSelect(0, subsequent),'the recently changed era cannot stop delivery of an approved player proposal');
assert(!courtReady());
engine.execute([one(offerOptions[3], 'hidden_effect')], emperor, subsequent);
emperor.flags = emperor.flags.filter(flag => flag !== 'gaiyuan_flag');
secondProposer.is_ai = true;
assert(courtReady(),'rejection releases the active selection');

const ai = { ...emperor, is_ai:true, eraIndex:2, vars:{}, flags:[], events:[] };
ai['title:h_china'] = {holder:ai,vars:{}};
delete ai['global_var:SG_nianhao_ganlu'];
delete ai['global_var:SG_nianhao_zhangwu'];
proposer.vars.wj_ty_emperor = ai;
// Execute the topic-specific branch of successful filing, before approval or rejection.
const filing=defs('common/scripted_effects/WJ_gs_effects.txt').WJ_gs_file;
const docket=filing.children.find(n=>n.children?.some(x=>x.key==='create_story'));
const mark=docket.children.find(n=>n.key==='if'&&one(n,'limit').children.some(x=>x.key==='var:wj_ty_topic'&&x.value==='24'));
const pulse=defs('common/on_action/WJ_tianjia_era_on_actions.txt').WJ_ty_era_ai_pulse;
const consider=runner({triggers:eraTriggers,primitives:{
 WJ_ty_memorial_court:()=>true,WJ_ty_inner:c=>c.seat,WJ_ty_memorial_personnel_author:()=>true,
 WJ_ty_actual_seat:(c,s,n)=>c.seat===(n.value==='yes'),WJ_cr_crowned_king:()=>true
}});
const eligible=(holder,seat)=>consider.check(one(pulse,'trigger').children,
 {is_ai:true,is_alive:true,is_imprisoned:false,seat,vars:{},'title:h_china':{holder}});
const filed={vars:{wj_ty_topic:23,wj_ty_emperor:ai}};
engine.execute([mark],filed,{current_date:0});
assert(!ai.flags.includes('wj_ty_era_filed'));
filed.vars.wj_ty_topic=24;
engine.execute([mark],filed,{current_date:0});
assert.equal(ai.expiry.wj_ty_era_filed,12*365);
for(const seat of [false,true])assert(!eligible(ai,seat));
engine.run('WJ_ty_era_offer', proposer, {current_date:30});
assert.equal(ai.vars.SG_nianhao_yongkang,true);
assert(ai.flags.includes('wj_ty_recent_era'));
assert(ai.flags.includes('wj_ty_era_filed'));
assert.equal(ai.expiry.wj_ty_era_filed,30+12*365);
assert.equal(ai.flags.filter(f=>f==='wj_ty_era_filed').length,1);
for(const seat of [false,true]){
 const at=day=>({...ai,flags:ai.flags.filter(f=>!(ai.expiry[f]<=day))});
 assert(!eligible(at(30+12*365-1),seat));
 assert(eligible(at(30+12*365),seat));
 assert(eligible({...ai,flags:[]},seat),'a new ruler does not inherit the last ruler’s timer');
}
const direct={...ai,vars:{},events:[],flags:['wj_era_name_chosen'],expiry:{}};
engine.run('GaiYuan_effect',direct,{current_date:80});
assert.equal(direct.expiry.wj_ty_era_filed,80+12*365);
assert.deepEqual(direct.cooldown.children.map(x=>x.key),['15','20']);
assert.equal(ai['title:h_china'].vars.wj_ty_era_recent_emperor,undefined);
assert.equal(ai.cooldown,undefined,'no ordinary independent era cooldown for AI Han proclamations');
assert.deepEqual(ai.eraWeights,['1','1','1']);
assert.deepEqual(ai.events,['SG_Nianhao_event.001']);
assert(!engine.check(one(offerOptions[3],'trigger').children,ai,{}));

const ordinary = { ...emperor, vars:{}, flags:[], events:[], cooldown:undefined };
engine.run('WJ_era_start_choice', ordinary);
engine.run('WJ_era_select_named', ordinary, {}, {ERA:'SG_nianhao_ganlu'});
engine.run('GaiYuan_effect', ordinary);
assert.deepEqual(ordinary.cooldown.children.map(entry => entry.key), ['15','20']);
assert.deepEqual(ordinary.events, ['SG_Nianhao_event.002','SG_Nianhao_event.001']);

const peerGui = defs('common/scripted_guis/WJ_ty_peerage_guis.txt');
const landEffects = defs('common/scripted_effects/WJ_ty_peerage_land_effects.txt');
const landEngine = runner({
 effects: { ...landEffects, ...defs('common/scripted_effects/WJ_peerage_effects.txt') },
 triggers: {},
 primitives: { WJ_peer_commit_valid: () => true, WJ_ty_peer_draft_picker: () => true },
 onEffect(node, ctx) {
  if (node.key === 'clear_variable_list') delete ctx.lists[node.value];
  else if (!['WJ_ty_clear_reward_hooks', 'WJ_ty_invalidate'].includes(node.key)) return false;
  return true;
 },
});
const picker = {vars:{
 wj_ty_land_window:1, wj_ty_peer_drafting:1,
 wj_ty_peer_name:'saved-name', wj_ty_peer_food:'saved-food',
 wj_peer_pending_name:'new-name', wj_peer_pending_food:'new-food',
}, lists:{ wj_ty_land_path:[] }};
landEngine.execute(one(peerGui.WJ_ty_gui_land_cancel, 'effect').children, picker);
assert.equal(picker.vars.wj_ty_land_window, undefined);
assert.equal(picker.vars.wj_ty_peer_name, 'saved-name');
assert.equal(picker.vars.wj_ty_peer_food, 'saved-food');
Object.assign(picker.vars, {wj_ty_land_window:1, wj_peer_pending_name:'new-name', wj_peer_pending_food:'new-food'});
landEngine.execute(one(peerGui.WJ_ty_gui_land_marquis_record, 'effect').children, picker);
assert.equal(picker.vars.wj_ty_land_window, undefined);
assert.equal(picker.vars.wj_ty_peer_name, 'new-name');
assert.equal(picker.vars.wj_ty_peer_food, 'new-food');

const peerValues = defs('common/script_values/WJ_peerage_values.txt');
const valuesEngine = runner({ effects:{}, triggers:{}, values:peerValues });
const food={title_province:{combined_building_level:3, county:{prosperity_level:20}}};
const titleHolder={vars:{wj_peer_food:food, wj_peer_rank:2}};
const granting={vars:{wj_peer_pending_food:food, wj_peer_pending_rank:2}};
assert.equal(valuesEngine.resolve('WJ_peer_annual_gold', titleHolder), 14.4);
assert.equal(valuesEngine.resolve('WJ_ty_peer_pending_annual_gold', granting), 14.4);

const military = Object.values(defs('events/WJ_military_rank_events.txt')).filter(event =>
 event.children?.some(child => child.key === 'window' && child.value === 'WJ_mr_selection_window'));
assert.equal(military.length, 118);
const navigationFlag = 'special';
const isNav = option => children(option, 'add_internal_flag').some(flag => flag.value === navigationFlag);
for (const event of military) {
 const options = children(event, 'option');
 const names = options.map(option => value(option, 'name'));
 assert(names.includes('WJ_mr_cancel'), event.key);
 if (event.key !== 'WJ_mr.1') assert(names.includes('WJ_mr_back'), event.key);
 for (const option of options)
  assert.equal(isNav(option), ['WJ_mr_back','WJ_mr_cancel'].includes(value(option,'name')), event.key);
 const layout = one(one(event,'immediate'),'save_scope_value_as');
 assert.equal(value(layout,'value'), names.some(name => name.startsWith('trait_')) ? 'flag:ranks' : 'flag:category', event.key);
}
const peerageEvents = defs('events/WJ_peerage_events.txt');
for (const id of ['WJ_peer.001','WJ_peer.010','WJ_peer.011']) {
 const options = children(peerageEvents[id],'option');
 const names = options.map(option => value(option,'name'));
 assert.deepEqual(names.slice(-2), ['WJ_peer_back','WJ_peer_cancel'], id);
 for (const option of options)
  assert.equal(isNav(option), ['WJ_peer_restart','WJ_peer_back','WJ_peer_cancel'].includes(value(option,'name')), id);
}
assert.deepEqual(children(peerageEvents['WJ_peer.010'],'option').slice(-3).map(option=>value(option,'name')),
 ['WJ_peer_restart','WJ_peer_back','WJ_peer_cancel']);
const peerGuiSource = read('gui/event_windows/WJ_peer_selection_window.gui');
assert.match(peerGuiSource, /name = "WJ_peer_navigation"\s+visible = "\[Or3\([^\n]+'rank'[^\n]+'compact'[^\n]+'fief'/);
assert.match(read('gui/shared/WJ_picker_event_widgets.gui'), /type WJ_picker_event_navigation = widget \{[^}]+parentanchor = bottom\|left widgetanchor = bottom\|left/);
const fiefEvent = defs('events/WJ_real_fief_events.txt')['WJ_rf.1'];
const fiefOptions = children(fiefEvent,'option').filter(isNav).map(option=>value(option,'name'));
assert.deepEqual(fiefOptions, ['WJ_peer_cancel','WJ_peer_back','WJ_peer_previous_page','WJ_peer_next_page']);

const landGui = read('gui/WJ_tingyi_land_picker.gui');
const ticketBindings = [...landGui.matchAll(/AddScope\('(wj_peer_ticket|wj_rf_ticket)', /g)];
assert.equal(ticketBindings.length, 13);
for (const match of ticketBindings) {
 const target = match[0] + "MakeScopeValue(GetPlayer.MakeScope.Var('" + match[1] + "').GetValue))";
 assert(landGui.slice(match.index).startsWith(target));
}

const ast = parse(landGui.replace(/\bblockoverride\s+"([^"]+)"\s*\{/g,'blockoverride_$1 = {'));
assert.equal(ast.children.filter(n=>n.key==='window').length,2);
const hasName = (node, name) => node.children?.some(child=>child.key==='name' && child.value==='"'+name+'"');
const named = (scope, name) => {
 const matches = scope.children.filter(node=>hasName(node,name));
 assert.equal(matches.length,1,name);
 return matches[0];
};
const pair = (node,key) => one(node,key).children.map(item=>Number(item.key));
const landWindow = named(ast,'WJ_ty_land_picker_window');
const rankWindow = named(ast,'WJ_ty_dd_rank_picker_window');
const ranks = named(rankWindow,'WJ_ty_dd_rank_options');
assert.equal(value(one(rankWindow,'button_close'),'shortcut'),'"close_window"');
assert(value(one(rankWindow,'button_close'),'onclick').includes('WJ_ty_gui_dd_rank_cancel'));
const rankGrid=one(one(ranks,'blockoverride_scrollbox_content'),'fixedgridbox');
assert.equal(value(rankGrid,'datamodel_wrap'),'4');
assert(4*Number(value(rankGrid,'addcolumn'))+24<=pair(ranks,'size')[0]);
assert(pair(ranks,'position')[1]+pair(ranks,'size')[1]<=pair(rankWindow,'size')[1]);
const pathbar = named(landWindow, 'WJ_ty_land_pathbar');
assert.equal(value(pathbar,'parentanchor'),'top|left');
assert.deepEqual(pair(pathbar,'position'),[27,80]);
const pathGrid = one(pathbar,'fixedgridbox');
const leaf = named(pathbar,'WJ_ty_land_selected_path');
assert.equal(value(pathGrid,'layoutanchor'),'topleft');
for (const parentCount of [0,1,2,3])
 assert(pair(pathGrid,'position')[0]+parentCount*Number(value(pathGrid,'addcolumn'))+pair(leaf,'size')[0]<=pair(pathbar,'size')[0]);
const footer = named(landWindow,'WJ_ty_land_footer');
assert.equal(value(footer,'parentanchor'),'bottom|left');
assert.equal(value(footer,'widgetanchor'),'bottom|left');
const [_,footerY] = pair(footer,'position');
const footerTop = pair(landWindow,'size')[1]+footerY-pair(footer,'size')[1];
for (const kind of ['marquis','fief']) {
 const list = named(landWindow,'WJ_ty_land_'+kind+'_options');
 const grid = one(one(list,'blockoverride_scrollbox_content'),'fixedgridbox');
 assert.equal(value(grid,'layoutanchor'),'topleft');
 assert.equal(value(grid,'datamodel_wrap'),'4');
 assert(pair(pathbar,'position')[1]+pair(pathbar,'size')[1]<pair(list,'position')[1]);
 assert(pair(list,'position')[1]+pair(list,'size')[1]<footerTop);
}
const record = children(footer,'button_standard').find(button=>value(button,'text')==='WJ_ty_land_record');
assert(!value(record,'visible').includes('wj_peer_pending_name'));
assert(value(record,'enabled').includes('wj_peer_pending_name'));

const pickerWidgets = read('gui/shared/WJ_picker_event_widgets.gui');
const component = pickerWidgets.split('type WJ_picker_event_navigation = widget')[1];
assert.match(component,/parentanchor = bottom\|left widgetanchor = bottom\|left/);
assert.match(component,/position = \{ 36 -27 \}/);
assert.match(component,/datamodel = "\[EventWindowData.GetOptions\]"/);
assert.match(component,/EventOption.HasFlag\('special'\)/);
for (const [path,scrollers] of [
 ['gui/event_windows/WJ_mr_selection_window.gui', ['WJ_mr_categories','WJ_mr_compact_options']],
 ['gui/event_windows/WJ_peer_selection_window.gui', ['WJ_peer_rank_options','WJ_peer_compact_options']],
]) {
 const gui = read(path);
 for (const scroller of scrollers) assert(gui.includes('name = "' + scroller + '"'));
 assert.equal((gui.match(/WJ_picker_event_navigation = \{/g)||[]).length,1);
 assert(!gui.includes('EqualTo_string(EventOption.GetText'));
}
for (const [file, cols] of [
 ['gui/WJ_tingyi_era_picker.gui', 6],
 ['gui/WJ_tingyi_land_picker.gui', 4],
 ['gui/event_windows/WJ_mr_selection_window.gui', 4],
 ['gui/event_windows/WJ_peer_selection_window.gui', 4],
]) {
 parse(read(file).replace(/\b(blockoverride|block)\s+"([^"]+)"\s*\{/g, "$1_$2 = {"));
 assert.match(read(file), new RegExp('datamodel_wrap = ' + cols + '\\b'));
}
// The empty middle-command portrait must enter the same draft as the grant button.
{
 const entry=defs('common/scripted_guis/WJ_central_army_guis.txt').WJ_ca_ui_zhongwai_catalog;
 const choice=defs('common/scripted_guis/WJ_ty_military_matters_guis.txt').WJ_ty_gui_new_7_1;
 const gates=defs('common/scripted_triggers/WJ_ty_military_matters_triggers.txt');
 const military=defs('common/scripted_effects/WJ_ty_military_matters_effects.txt');
 const scratch=runner({triggers:{WJ_ty_pinned_military_allowed:gates.WJ_ty_pinned_military_allowed},
  effects:{WJ_ty_military_prepare:military.WJ_ty_military_prepare},values:{},
  primitives:{always:(c,s,n)=>n.value==="yes",WJ_ty_can_open:c=>c.allowed,WJ_ty_session:c=>Boolean(c.vars.wj_ty_open)},
  onEffect(n,c){
   if(n.key==='WJ_ty_open'){c.vars={wj_ty_open:1};return true;}
   return ['WJ_ty_peer_land_clear','WJ_ty_new_matters_clear','WJ_ty_appointment_clear','WJ_ty_removal_clear','WJ_ty_clear_reward_hooks','WJ_ty_invalidate'].includes(n.key);
  }});
 const visitor={is_ai:false,allowed:false,vars:{}},direct={is_ai:false,vars:{wj_ty_open:1}};
 const click=()=>scratch.execute(one(entry,'effect').children,visitor,{root:visitor});
 click();assert.deepEqual(visitor.vars,{});
 visitor.allowed=true;click();
 scratch.execute(one(choice,'effect').children,direct,{root:direct});
 assert.deepEqual(visitor.vars,direct.vars);
 assert.equal(visitor.vars.wj_ty_topic,7);assert.equal(visitor.vars.wj_ty_role,3);
 assert.equal(visitor.vars.wj_ty_tier,1);assert(!visitor.vars.wj_ty_catalog&&!visitor.vars.wj_ty_target);
 assert.match(read('gui/hd_central_army_secondary.gui'),/WJ_ca_ui_zhongwai_catalog'\).Execute/);
 assert.doesNotMatch(read('localization/simp_chinese/ui/WJ_central_army_l_simp_chinese.yml'),/都督中外暂未开放/);
 const tingyi=read('gui/WJ_tingyi.gui');
 assert.equal(tingyi.match(/WJ_ty_court_trim = \{\}/g).length,1);
 assert(read('gui/WJ_tianjia_era_hud.gui').includes('WJ_ty_court_trim = {}'));
 const trim=tingyi.split('type WJ_ty_court_trim = widget {')[1].split('\n }')[0];
 assert.doesNotMatch(trim,/onclick|tooltip|visible =/);
 for(const layer of trim.split('\n').filter(l=>l.includes('icon = {')))assert.match(layer,/alwaystransparent = yes/);
}
console.log('PASS year-name source parity, distinct nominations, expired reservation, stale offer, rejection, ruler-specific enactment, land rollback, shared income, military and fief navigation flags, marquis option order, and anchored land layout.');

// Real flag-valued nominations: the sampler removes each selected flag and stores three distinct names.
{
 const crownTitle={vars:{},holder:emperor};
 const actor=index=>({is_ai:true,vars:{wj_ty_emperor:emperor},lists:{},eraIndex:index,sampleIndex:index,'title:h_china':crownTitle});
 const a=actor(0);engine.run('WJ_ty_era_ai_slate',a,{});
 const b=actor(1);engine.run('WJ_ty_era_ai_slate',b,{});
 const slate=c=>[1,2,3].map(slot=>c.vars['wj_ty_era_draft_'+slot]);
 for(const c of [a,b]){
  assert(slate(c).every(flag=>names.has(flag)));
  assert.equal(new Set(slate(c)).size,3);
 }
 assert.notDeepEqual(slate(a),slate(b));
 const outer=one(eraEffects.WJ_ty_era_ai_slate,'while');
 const perCategory=Number(value(one(outer,'while'),'count'));
 assert(pool.children.slice(1).every(category=>category.children.length<=perCategory));
 assert.deepEqual(crownTitle.vars,{},'drawing a slate records no emperor reluctance');
 const blocked=actor(0);
 for(const flag of names)blocked['global_var:'+flag.slice(5)]=true;
 engine.run('WJ_ty_era_ai_slate',blocked,{});
 assert(slate(blocked).every(flag=>flag===undefined));
 console.log('PASS typed flag draws, independent slates with no initiative timer, bounded exhaustion, and the live pool cap.');
}
