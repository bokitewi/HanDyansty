'use strict';

const assert = require('node:assert/strict');
const { read, parse, byName, one, runner } = require('./helpers/ck3_effect_harness');

const definitions = file => byName(parse(read(file)));
const effects = definitions('common/scripted_effects/WJ_court_prison_effects.txt');
const triggers = definitions('common/scripted_triggers/WJ_court_prison_triggers.txt');
const values = definitions('common/script_values/WJ_court_prison_values.txt');
const guiSteps = definitions('common/scripted_guis/WJ_court_prison_guis.txt');
triggers.WJ_ty_picker_close_relation = definitions('common/scripted_triggers/WJ_tingyi_triggers.txt').WJ_ty_picker_close_relation;

const ledger=definitions('common/scripted_effects/WJ_gs_effects.txt');
effects.WJ_gs_list=ledger.WJ_gs_list;
effects.WJ_gs_field=ledger.WJ_gs_field;
const orders = [];
const docket=[];
function approve(source){
 const hearing=docket.shift();
 assert.equal(hearing.author,source);
 const before=orders.length;
 r.run('WJ_prison_recheck',source,{wj_gs_case:hearing});
 assert.equal(orders.length,before);
 r.run('WJ_prison_execute',source,{wj_gs_case:hearing});
 assert.equal(hearing.vars.wj_gs_unapplied,0);
 assert.equal(hearing.vars.wj_gs_done,orders.length-before);
}
const players = [];
const hooks = definitions('common/on_action/WJ_ty_justice_on_actions.txt');
const r = runner({
 effects, triggers, values,
 primitives: {
  has_variable_list:(c,s,n)=>!!c.lists[n.value]?.length,
  WJ_ty_actual_seat: c=>c.seat===true,
  has_trait: (c,s,n)=>(c.traits||[]).includes(n.value),
  WJ_gs_heavy: c=>Boolean(c.heavy),
  WJ_gs_convicted: c=>Boolean(c.convicted),
  always: (_, _scopes, node) => node.value === 'yes',
  WJ_has_official_position_trigger: character => character.official,
  WJ_regency_recorded_at_swing: character => character.regent,
  has_council_position: (character, _, node) => character.councilPosition === node.value,
  is_councillor_of: (character, scopes, node) => character.councilOwner === r.resolve(node.value, character, scopes),
  is_imprisoned_by: (character, scopes, node) => character.gaoler === r.resolve(node.value, character, scopes),
  is_in_prison_type: (character, _, node) => character.custody === node.value,
  has_relation_elder: (character, scopes) => character.elder === scopes.wj_kaoke_filter_viewer,
  has_relation_disciple: (character, scopes) => character.disciple === scopes.wj_kaoke_filter_viewer,
  is_character_interaction_valid: (_, scopes, node) => !scopes.wj_prison_subject.blocked?.includes(one(node, 'interaction').value),
  is_target_in_variable_list: (character, scopes, node) => (character.lists[one(node, 'name').value] || []).includes(r.resolve(one(node, 'target').value, character, scopes)),
  any_in_list: (character, scopes, node) => (character.lists[one(node, 'variable').value] || [])
   .some(item => r.check(node.children.filter(child => child.key !== 'variable'), item, { ...scopes, prev: character })),
 },
 onEffect(node, character, scopes) {
  const key = node.key;
  // Mock only the external court docket. Filing must never reach a native order.
  if (['WJ_gs_save_draft','WJ_ty_read_seats','WJ_gs_restore','WJ_ty_ai_lobby_begin'].includes(key)) return true;
  if(key==='WJ_gs_file'){
   assert.equal(character.vars.wj_ty_topic,25);
   assert.equal(character.vars.wj_ty_role,4);
   assert(r.check(triggers.WJ_prison_case_valid.children,character,scopes));
   const hearing={author:character,vars:{...character.vars},lists:{wj_ty_prisoners:[...character.lists.wj_ty_prisoners]}};
   scopes.wj_gs_case=hearing;
   docket.push(hearing);
   character.lists.wj_ty_prisoners=[];
   return true;
  }
  if (key === 'every_player') {
   const limit = one(node, 'limit').children;
   const body = node.children.filter(item => item.key !== 'limit');
   for (const player of players) {
    if (r.check(limit, player, scopes)) r.execute(body, player, { ...scopes, prev: character });
   }
   return true;
  }
  if (key === 'clear_variable_list') {
   character.lists[node.value] = [];
   return true;
  }
  if (key === 'add_to_variable_list' || key === 'remove_list_variable') {
   const name = one(node, 'name').value;
   const item = r.resolve(one(node, 'target').value, character, scopes);
   const list = character.lists[name] ||= [];
   if (key === 'add_to_variable_list' && !list.includes(item)) list.push(item);
   if (key === 'remove_list_variable') character.lists[name] = list.filter(entry => entry !== item);
   return true;
  }
  if (['ordered_prisoner', 'every_prisoner', 'every_in_list'].includes(key)) {
   let items = key === 'every_in_list'
    ? [...(character.lists[one(node, 'variable').value] || [])]
    : character.captives.filter(item => item.gaoler === character);
   const limit = node.children.find(item => item.key === 'limit')?.children || [];
   items = items.filter(item => r.check(limit, item, { ...scopes, prev: character }));
   if (key === 'ordered_prisoner') {
    const score = item => r.number(one(node, 'order_by'), item, scopes);
    const maximum = r.number(one(node, 'max'), character, scopes);
    items = items.sort((a, b) => score(b) - score(a)).slice(0, maximum);
   }
   const body = node.children.filter(item => !['variable', 'limit', 'order_by', 'max', 'check_range_bounds'].includes(item.key));
   for (const item of items) r.execute(body, item, { ...scopes, prev: character });
   return true;
  }
  if (key === 'run_interaction') {
   const actor = r.resolve(one(node, 'actor').value, character, scopes);
   const recipient = r.resolve(one(node, 'recipient').value, character, scopes);
   const action = one(node, 'interaction').value;
   assert.equal(recipient.gaoler, actor);
   assert.equal(recipient.vars.wj_prison_warrant,scopes.order);
   assert.equal(one(node, 'execute_threshold').value, action === 'release_from_prison_interaction' ? 'accept' : 'decline');
   orders.push({ actor, recipient, action });
   if (action === 'release_from_prison_interaction') {
   recipient.gaoler = undefined;
   nativeNotice('WJ_court_prison_on_custody_change', recipient, { imprisoner: actor });
  }
  if (action === 'execute_prisoner_interaction') {
   nativeNotice('WJ_court_prison_on_prisoner_death', recipient);
   recipient.gaoler = undefined;
   recipient.is_alive = false;
  }
   return true;
  }
  return false;
 },
});

const person = extra => ({ vars: {}, lists: {}, is_ai: false, is_alive: true, official: true, titles: [], is_imprisoned:false, is_incapable:false, ...extra });
const emperor = person();
const prisonTitle = { holder: undefined };
const world = { top_liege: emperor, 'title:h_china': { holder: emperor, lists: {} }, 'title:e_minister_of_justice': prisonTitle };
Object.assign(emperor, world, {'cp:minister_grand_marshal':person()});
const minister = person({ ...world, councilPosition: 'minister_justice', councilOwner: emperor, captives: [] });
const regent = person({ ...world, regent: true, vars: { wj_prison_dungeons_only: true } });
const courtier = person(world);
prisonTitle.holder = minister;
players.push(emperor, minister, regent, courtier);

const captive = (days, custody, extra = {}) => person({ ...world, gaoler: minister, days_in_prison: days, custody, ...extra });
const excluded = captive(100, 'dungeon', { elder: regent });
const releaseOnly = captive(72, 'dungeon', { disciple: regent, blocked: ['execute_prisoner_interaction'] });
const secondTarget = captive(40, 'dungeon', { elder: regent });
const inHouse = captive(130, 'house_arrest', { elder: regent });
const stranger = captive(12, 'dungeon');
const dead = captive(150, 'dungeon', { is_alive: false });
minister.captives = [excluded, releaseOnly, secondTarget, inHouse, stranger, dead];

const step = (key, actor, scopes = {}) => r.execute(one(guiSteps['WJ_prison_gui_' + key], 'effect').children, actor, scopes);
const valid = (key, actor, scopes = {}) => r.check(one(guiSteps['WJ_prison_gui_' + key], 'is_valid').children, actor, scopes);

for (const viewer of [emperor, regent, minister, courtier]) {
 step('open', viewer);
 assert.equal(viewer.vars.wj_prison_total, 5);
 assert.deepEqual(viewer.lists.wj_prison_register, [inHouse, excluded, releaseOnly, secondTarget, stranger]);
 assert.equal(valid('review_one', viewer, { prisoner: excluded, order: 5 }), viewer !== courtier);
 assert(!valid('review_one', viewer, { prisoner: inHouse, order: 1 }), 'the removed move-to-dungeon order is unavailable');
}
const originalCaptives = minister.captives;
const eightCaptives = [inHouse, excluded, releaseOnly, secondTarget, stranger, captive(8, 'house_arrest'), captive(5, 'house_arrest'), captive(2, 'house_arrest')];
for (const count of [4, 5, 8, 4]) {
 minister.captives = eightCaptives.slice(0, count);
 step('open', emperor);
 assert.equal(emperor.vars.wj_prison_total, count);
 assert.deepEqual(emperor.lists.wj_prison_register, minister.captives);
}
minister.captives = originalCaptives;
step('open', emperor);

const shows = (key, viewer) => r.check(one(guiSteps['WJ_prison_gui_' + key], 'is_shown').children, {}, { prison_viewer: viewer });
assert(!shows('visible', undefined), 'startup has no valid character root');
assert(shows('visible', emperor));
assert(!shows('batch_confirmation_visible', emperor), 'an empty review has no confirmation modal');
function checkPendingOfficerGuards(node){
 const children=node.children||[];
 for(let i=0;i<children.length;i++){
  if(children[i].key==='var:wj_prison_pending_officer'){
   assert(i>0 && children[i-1].key==='exists' && children[i-1].value==='var:wj_prison_pending_officer',
    'the engine must not read an unset pending officer during preview or confirmation');
  }
  checkPendingOfficerGuards(children[i]);
 }
}
checkPendingOfficerGuards(guiSteps.WJ_prison_gui_batch_confirmation_visible);
checkPendingOfficerGuards(guiSteps.WJ_prison_gui_confirm);
checkPendingOfficerGuards(triggers.WJ_court_prison_can_confirm);

assert(!shows('batch_confirmation_visible', emperor), 'an idle register does not show a popup');
const nativeNotice = (name, character, scopes = {}) => {
 const action = hooks[name];
 if (r.check(one(action, 'trigger').children, character, scopes)) r.execute(one(action, 'effect').children, character, scopes);
};
const arrival = captive(17, 'dungeon');
minister.captives.push(arrival);
nativeNotice('WJ_court_prison_on_custody_change', arrival, { imprisoner: minister });
assert.equal(emperor.vars.wj_prison_total, 6);
assert(emperor.lists.wj_prison_register.includes(arrival));
nativeNotice('WJ_court_prison_on_prisoner_death', arrival);
assert(arrival.is_alive, 'native death notice runs before is_alive changes');
assert(!emperor.lists.wj_prison_register.includes(arrival));
assert.equal(emperor.vars.wj_prison_total, 5);
arrival.is_alive = false;

const released = captive(18, 'dungeon');
minister.captives.push(released);
nativeNotice('WJ_court_prison_on_custody_change', released, { imprisoner: minister });
assert(emperor.lists.wj_prison_register.includes(released));
released.gaoler = undefined;
nativeNotice('WJ_court_prison_on_custody_change', released, { imprisoner: minister });
assert(!emperor.lists.wj_prison_register.includes(released));
assert.equal(r.number(values.WJ_court_prison_days, releaseOnly), 72);
step('reverse', regent);
assert.equal(regent.lists.wj_prison_register[0], stranger);
step('filter', regent);
assert.deepEqual(regent.lists.wj_prison_register, [secondTarget, releaseOnly, excluded, inHouse]);

step('select', regent, { prisoner: excluded });
step('select', regent, { prisoner: inHouse });
assert.deepEqual(regent.lists.wj_prison_excluded, [excluded, inHouse]);
for(const order of [2,3,4,5]) {
 assert(valid('review_batch',regent,{order}));
 courtier.titles=[{tier:4,is_noble_family_title:false}];
 courtier.seat=true;
 assert.equal(valid('review_batch',courtier,{order}),order>=4);
 courtier.seat=false;
 courtier.titles=[];
}
step('review_batch', regent, { order: 4 });
assert.deepEqual(regent.lists.wj_prison_batch, [secondTarget]);
assert(shows('batch_confirmation_visible', regent));
regent.regent = false;
assert(!shows('batch_confirmation_visible', regent), 'loss of authority closes the modal');
regent.regent = true;
step('review_batch', regent, { order: 5 });
assert.deepEqual(regent.lists.wj_prison_batch, [secondTarget, releaseOnly]);
const newArrival = captive(90, 'dungeon', { elder: regent });
minister.captives.push(newArrival);
step('confirm', regent, { order: 5 });
assert.equal(orders.length,0, 'submission alone cannot authorize a native order');
approve(regent);
assert.deepEqual(orders, [secondTarget, releaseOnly].map(recipient => ({ actor: minister, recipient, action: 'release_from_prison_interaction' })));
assert.equal(inHouse.gaoler, minister);
assert.equal(excluded.gaoler, minister);
assert.equal(newArrival.gaoler, minister);
assert.equal(stranger.gaoler, minister);
assert(!shows('batch_confirmation_visible', regent));
assert(!emperor.lists.wj_prison_register.includes(secondTarget), 'native callback refreshes other open registers');
assert(!emperor.lists.wj_prison_register.includes(releaseOnly), 'each release completes once during the batch');

step('review_one', minister, { prisoner: inHouse, order: 5 });
step('confirm', minister, { order: 5 });
assert.equal(orders.length,2, 'submission alone cannot authorize a native order');
approve(minister);
assert.equal(orders.at(-1).recipient, inHouse);
step('review_batch', emperor, { order: 4 });
const newMinister = person({ ...world, councilPosition: 'minister_justice', councilOwner: emperor, captives: [excluded] });
prisonTitle.holder = newMinister;
excluded.gaoler = newMinister;
assert(!shows('batch_confirmation_visible', emperor), 'an order drafted for the previous officer cannot cover the new register');
assert(!valid('confirm', emperor, { order: 4 }));
const countBefore = orders.length;
step('confirm', emperor, { order: 4 });
assert.equal(orders.length, countBefore);
assert.deepEqual(emperor.lists.wj_prison_register, [excluded]);
step('review_batch', emperor, { order: 4 });
assert(valid('confirm', emperor, { order: 4 }));
step('confirm', emperor, { order: 4 });
assert.equal(orders.length,3, 'submission alone cannot authorize a native order');
approve(emperor);
assert.deepEqual(orders.at(-1), { actor: newMinister, recipient: excluded, action: 'execute_prisoner_interaction' });
assert.equal(excluded.gaoler, undefined);

// An AI-proposed execution still goes through the docket and native interaction.
{
 const source=person({...world,seat:true,is_ai:true});
 const first=captive(2,'dungeon',{gaoler:newMinister,heavy:true});
 const pardoned=captive(1,'dungeon',{gaoler:newMinister,heavy:true});
 newMinister.captives=[first,pardoned];
 source.lists.wj_prison_batch=[first,pardoned];
 const before=orders.length;
 r.run('WJ_prison_file',source,{order:4});
 assert.equal(orders.length,before);
 pardoned.heavy=false;
 approve(source);
 assert.equal(orders.length,before+1);assert.equal(orders.at(-1).recipient,first);
 assert(pardoned.is_alive&&pardoned.gaoler===newMinister);
}
// A new prisoner cannot replace one who left after filing.
{
 const first=captive(1,'dungeon',{gaoler:newMinister,heavy:true});
 const departed=captive(7,'dungeon',{gaoler:minister});
 const later=captive(3,'dungeon',{gaoler:newMinister});
 newMinister.captives=[first,later];
 const source=person(world);
 source.vars={wj_ty_prison_count:2,wj_ty_tier:4};
 const doc={vars:{wj_ty_prison_count:2,wj_ty_prison_officer:newMinister},lists:{wj_ty_prisoners:[first,departed]}};
 r.run('WJ_prison_recheck',source,{wj_gs_case:doc});
 assert.equal(doc.vars.wj_ty_prison_count,1);
 assert.equal(doc.vars.wj_ty_prison_heavy,1);
 assert.equal(doc.vars.wj_ty_target,first);
 assert.deepEqual(doc.lists.wj_ty_prisoners,[first]);
 first.gaoler=undefined;
 r.run('WJ_prison_recheck',source,{wj_gs_case:doc});
 assert.equal(doc.vars.wj_ty_prison_count,0);
 assert.equal(doc.vars.wj_ty_target,undefined);
 assert.deepEqual(doc.lists.wj_ty_prisoners,[]);
}
const ui = read('gui/WJ_court_prison.gui');
const gui = parse(ui.replace(/\btypes\s+\w+\s*\{/g, 'types = {')
 .replace(/\btype\s+(\w+)\s*=\s*\w+\s*\{/g, '$1 = {')
 .replace(/\b(blockoverride|block)\s+"([^"]+)"\s*\{/g, '$1_$2 = {'));
assert.equal((ui.match(/GetDefine\('NGui', 'MAX_PRISONER_COUNT_GRID'\)/g) || []).length, 2);
assert.equal((ui.match(/WJ_prison_order_buttons = \{\}/g) || []).length, 2);
assert(!/ransom_interaction|ToggleFilteredCharacterInteractionMenu|release_from_prison_interaction|move_to_dungeon_interaction|wj_prison_dungeons_only/.test(ui));
for (const name of new Set([...ui.matchAll(/GetScriptedGui\('([^']+)'\)/g)].map(match => match[1]))) {
 assert(guiSteps[name], 'undefined GUI binding ' + name);
}
for (const lang of ['simp_chinese', 'english']) {
 const loc = read('localization/' + lang + '/WJ_court_prison_l_' + lang + '.yml');
 assert.equal(loc.charCodeAt(0), 0xFEFF);
 for (const key of new Set(ui.match(/WJ_court_prison_\w+/g))) {
  if (key.endsWith('_window') || key.endsWith('_days') || key === 'WJ_court_prison_batch_confirmation') continue;
  assert(loc.includes(' ' + key + ':0 '), lang + ': missing ' + key);
 }
}

const prisonWindow = gui.children[0];
const scroll = one(one(prisonWindow, 'vbox'), 'scrollbox');
const content = one(one(scroll, 'blockoverride_scrollbox_replace_vbox'), 'vbox');
const largeCards = one(content, 'fixedgridbox');
const compactList = one(content, 'vbox');
assert.equal(one(content, 'ignoreinvisible').value, 'yes');
assert.equal(one(largeCards, 'datamodel_wrap').value, '2');
assert.equal(one(largeCards, 'flipdirection').value, 'yes');
assert.match(one(largeCards, 'visible').value, /LessThanOrEqualTo_CFixedPoint/);
assert.match(one(compactList, 'visible').value, /GreaterThan_CFixedPoint/);
assert.equal(one(compactList, 'datamodel').value, one(largeCards, 'datamodel').value);
assert.equal(one(one(one(compactList, 'item'), 'WJ_prison_row_card'), 'datacontext').value, '"[Scope.Char]"');
assert(!compactList.children.some(node => /^(addrow|addcolumn|maxhorizontalslots|datamodel_wrap)$/.test(node.key)));

const card = one(one(gui, 'types'), 'WJ_prison_row_card');
const panelWidth = Number(one(prisonWindow, 'size').children[0].key);
const cardWidth = Number(one(card, 'size').children[0].key);
const rightMargin = Number(one(content, 'margin_right').value);
const windowSideMargins = 80;
const scrollbarWidth = 12;
assert(rightMargin >= scrollbarWidth, 'keep the scrollbar clear of row buttons');
assert(panelWidth - windowSideMargins - rightMargin - scrollbarWidth >= cardWidth);
assert.equal(read('common/customizable_localization/WJ_court_prison_loc.txt').charCodeAt(0), 0xFEFF);
const stack = one(card, 'vbox');
const [identity, actions] = stack.children.filter(node => node.key === 'hbox');
const height = node => Number(one(node, 'size').children[1].key);
const verticalMargin = Number(one(stack, 'margin').children[1].key);
assert.equal(height(card), height(identity) + height(actions) + Number(one(stack, 'spacing').value) + 2 * verticalMargin);
assert(one(actions, 'WJ_prison_order_buttons'));
const [nameBar, traitBar] = one(identity, 'vbox').children.filter(node => node.key === 'hbox');
assert(one(nameBar, 'hbox_skills_grid_character_model'));
const traits = one(traitBar, 'fixedgridbox');
assert.equal(one(traits, 'datamodel_wrap').value, '4');
assert.equal(one(traits, 'maxverticalslots').value, '2');
assert.equal(height(traitBar), Number(one(traits, 'addrow').value) * Number(one(traits, 'maxverticalslots').value));
assert(!ui.includes('WJ_prison_gui_refresh'));
const batchPopup = ui.slice(ui.indexOf('name = "WJ_court_prison_batch_confirmation"'), ui.indexOf('types WJPrisonTypes'));
assert(batchPopup.includes('layer = confirmation'));
assert(batchPopup.includes('Window_Background_Popup'));
assert(batchPopup.includes('button_primary'));
assert.match(ui, /name = "WJ_court_prison_window"[\s\S]+?layer = top/);
assert(read('gui/scripted_widgets/WJ_court_prison_widgets.txt').includes('= WJ_court_prison_batch_confirmation'));

const lists = read('gui/shared/lists.gui');
const sort = lists.slice(lists.indexOf('type WJ_sort_direction_button'), lists.indexOf('type character_age_health'));
assert(sort.includes('button_icon = {'));
assert(sort.includes('framesize = { 66 66 }'));
assert(sort.includes('blockoverride "button_frames" { effectname = "NoHighlight" }'));
for (const screen of ['WJ_tingyi', 'WJ_inner_court_picker', 'WJ_military_transfer', 'WJ_court_prison']) {
 const screenGui = read('gui/' + screen + '.gui');
 assert(screenGui.includes('WJ_sort_direction_button = {'), screen);
 assert(!screenGui.includes('sort_icon.dds'), 'the picker uses the shared native skin: ' + screen);
}
console.log('PASS court prison source: three equal operators, native custody order, complete roster, day sort, relations filter, legacy dungeon filter ignored, negative selection, fixed review, vacancy and replacement, both card layouts. Engine rendering and interaction execution require in-game verification.');
