'use strict';
// Production GUI geometry and DDS checks. This does not render the CK3 engine.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { read, parse, one } = require('./helpers/ck3_effect_harness');
const source = read('gui/WJ_tingyi.gui');
const tree = parse(source.replace(/\btypes\s+\w+\s*\{/g, 'types = {')
  .replace(/\btype\s+(\w+)\s*=\s*\w+\s*\{/g, '$1 = {')
  .replace(/\b(blockoverride|block)\s+"([^"]+)"\s*\{/g, '$1_$2 = {'));
const walk = n => [n, ...(n.children || []).flatMap(walk)];
const member = (n, key) => n.children?.find(c => c.key === key);
function named(name) {
  const nodes = walk(tree).filter(n => member(n, 'name')?.value === '"' + name + '"');
  assert.equal(nodes.length, 1, name);
  return nodes[0];
}
function vector(n, key, chancellor = false) {
  const property = one(n, key);
  if (property.children) return property.children.map(c => Number(c.key));
  const number = value => Number(String(value).replace('(float)', ''));
  return vm.runInNewContext(property.value.slice(2, -2), {
   Multiply_float: (x,y)=>number(x)*number(y),
   ScaleToFitElementInside:(width,height)=>{assert.deepEqual([width,height],['(int32)1810','(int32)1195']);return 1;},
    FloatToCVector2f: (x, y) => [number(x), number(y)],
    Select_float: (condition, yes, no) => condition ? yes : no,
    EqualTo_CFixedPoint:(x,y)=>x===y,
    Select_CVector2f:(condition,yes,no)=>(condition?yes:no).replace('(CVector2f)','').split(',').map(Number),
    GetPlayer: { MakeScope: { Var: () => ({ IsSet: chancellor,GetValue:chancellor?'(CFixedPoint)1':'(CFixedPoint)2' }) } }
  });
}
function box(node) {
  const [x, y] = member(node, 'position') ? vector(node, 'position') : [0, 0];
  const [width, height] = vector(node, 'size');
  return { x, y, width, height };
}
function fits(child, parent) {
  const c = box(child), [w, h] = vector(parent, 'size');
  assert(c.x >= 0 && c.y >= 0 && c.x + c.width <= w && c.y + c.height <= h);
}
const root = named('WJ_tingyi_window'), main = named('WJ_ty_main_page');
assert.deepEqual(vector(root, 'size'), [1750, 1140]);
assert.deepEqual(vector(named('WJ_ty_canvas'),'size'),vector(root,'size'));
assert.deepEqual(vector(main, 'size'), [1693,922]);
assert.deepEqual(vector(named('WJ_ty_child_input_shield'), 'size'), [1220, 695]);
assert.deepEqual(vector(named('WJ_ty_child_input_shield'), 'position'), [251,190]);
assert.deepEqual(vector(named('WJ_ty_child_emperor_shield'), 'size'), [165,176]);
for (let i = 0; i < 7; i++) {
  const seat = named('WJ_ty_seat_card_' + i);
  fits(seat, root);
  assert.equal(one(seat, 'parentanchor').value, 'top|left');
  assert.equal(one(seat, 'widgetanchor').value, 'top|left');
  assert.equal(walk(seat).filter(n => member(n, 'tooltipwidget')).length, 1, 'one real attitude tooltip per seat');
  for (const control of seat.children.filter(n => member(n, 'position') && member(n, 'size'))) fits(control, seat);
  const role = seat.children.find(n => n.key === 'WJ_ty_button' && member(n, 'text')?.value === 'WJ_ty_role_' + i);
  assert(role, 'every seat uses the same native title strip');
  assert.deepEqual(vector(role, 'position'), [4, 2]);
  assert.deepEqual(vector(role, 'size'), [157,28]);
  assert.deepEqual(vector(seat, 'position'), [269 + i * 170,247]);
  assert.deepEqual(vector(seat,'size'),[165,176]);
  const portrait=seat.children.find(n=>n.key==='widget'&&member(n,'portrait_button'));
  assert.deepEqual(vector(portrait,'size'),[72,76]);
  assert(box(seat).y+box(seat).height<box(named('WJ_ty_divider_seats')).y);
}
const canvas=named('WJ_ty_canvas'),surface=named('WJ_ty_court_surface'),content=named('WJ_ty_content_layer');
assert(canvas.children.includes(surface)&&canvas.children.indexOf(surface)<canvas.children.indexOf(content));
fits(surface,canvas);fits(content,canvas);fits(main,content);
const frame=named('WJ_ty_surface_frame');
assert.equal(one(frame,'alwaystransparent').value,'yes');
assert.deepEqual(vector(frame,'size'),vector(surface,'size'));
const fixed=named('WJ_ty_fixed_object');
assert.deepEqual(vector(fixed,'position'),[484,427]);
assert.deepEqual(vector(fixed, 'size'), [586, 132]);
for (const [name, expected] of [
  ['WJ_ty_reward_effects', [570,110]],
  ['WJ_ty_appointment_result_preview', [395, 65]],
  ['WJ_ty_removal_details', [564,160]]
]) {
  const scroll = named(name);
  assert.deepEqual(vector(scroll, 'size'), expected);
  const owner = walk(main).find(n => n.children?.includes(scroll));
  fits(scroll, owner);
}
const offices = named('WJ_ty_appointment_offices');
assert.deepEqual(vector(named('WJ_ty_removal_details'),'size',true),[564,118]);
const grid = named('WJ_ty_appointment_office_grid');
assert.equal(offices.key, 'widget', 'ordinary nomination positions are all visible without scrolling');
assert.deepEqual(vector(offices, 'size'), [564, 115]);
fits(grid, offices);
const buttons = grid.children.filter(n => n.key === 'WJ_ty_button');
assert.equal(buttons.length, 12);
for (const button of buttons) fits(button, grid);
assert.equal(Math.max(...buttons.map(button => box(button).y + box(button).height)), 115);
const appointment = walk(main).find(n => n.children?.includes(offices));
const mode = appointment.children.find(n => member(n, 'text')?.value === 'WJ_ty_appointment_mode');
const preview = named('WJ_ty_appointment_result_preview');
const failed = named('WJ_ty_appointment_failure_results');
assert.deepEqual(vector(mode, 'position'), [12, 151]);
assert.deepEqual(vector(preview, 'position'), [12, 177]);
assert.deepEqual(vector(preview, 'size'), [395, 65]);
assert.deepEqual(vector(failed, 'position'), [12, 181]);
assert.deepEqual(vector(failed, 'size'), [395, 61]);
assert.deepEqual(vector(mode, 'position', true), [12, 116], 'chancellor item keeps its prior layout');
assert.deepEqual(vector(preview, 'position', true), [12, 142]);
assert.deepEqual(vector(preview, 'size', true), [395, 100]);
assert.deepEqual(vector(failed, 'position', true), [12, 146]);
assert.deepEqual(vector(failed, 'size', true), [395, 42]);
// Lobbying moved to filed cases. The draft still owns the seven seat tooltips.
assert(!source.includes('name = "WJ_ty_lobby_pane"'));
const resources=main.children.find(n=>member(n,'text')?.value==='WJ_ty_resources');
const author=main.children.find(n=>member(n,'text')?.value==='WJ_ty_proposer_label');
assert.equal(box(author).y+box(author).height,box(resources).y);
for(const row of [resources,author]){
 fits(row,main);assert(box(row).x>box(named('WJ_ty_divider_right')).x);
}
for(const key of ['size','position'])assert.deepEqual(vector(named('WJ_ty_child_emperor_shield'),key),vector(named('WJ_ty_seat_card_0'),key));
// Separate native layers preserve priority even when a lower window gains focus.
const normalize = text => text.replace(/\btypes\s+\w+\s*\{/g, 'types = {').replace(/\btype\s+(\w+)\s*=\s*\w+\s*\{/g, '$1 = {').replace(/\b(blockoverride|block)\s+"([^"]+)"\s*\{/g, '$1_$2 = {');
const localTree=parse(normalize(read('gui/WJ_tingyi_local_picker.gui'))),localWindow=localTree.children.find(n=>n.key==='window');
const bagTree=parse(normalize(read('gui/hd_baiguan_dragon_window.gui'))),bagWindow=bagTree.children.find(n=>member(n,'name')?.value==='"hd_baiguan_dragon_window"');
assert.equal(one(bagWindow,'layer').value,'windows_layer');assert.equal(one(root,'layer').value,'middle');
for(const window of [root,named('WJ_tingyi_candidate_window'),named('WJ_tingyi_catalog_window'),localWindow,bagWindow]){
 assert(window.children.some(n=>n.key==='using'&&n.value==='Window_Movable'));assert.equal(one(window,'allow_outside').value,'yes');
}
for(const window of [named('WJ_tingyi_candidate_window'),named('WJ_tingyi_catalog_window'),localWindow]){
 assert.equal(one(window,'layer').value,'top');assert(one(one(window,'background'),'texture').value.includes('court_secondary_panel.dds'));
 const header=window.children.find(n=>member(n,'name')?.value?.includes('header_art'));assert(header);assert(one(one(header,'background'),'texture').value.includes('court_secondary_header.dds'));
}
assert(!read('gui/WJ_tingyi_local_picker.gui').includes('using = Window_Decoration_Spike'));
const bagClose=bagWindow.children.flatMap(walk).find(n=>n.key==='button_close');
assert(!one(bagClose,'shortcut').value.includes("Var('wj_ty_open').IsSet"),'mutual exclusion does not add a dormant ESC gate');
for(const control of walk(bagTree).filter(n=>n.children?.some(c=>c.key==='onclick'&&/WJ_ty_native_(appoint|dismiss)/.test(c.value)))) assert(control.children.some(c=>c.key==='onclick'&&c.value.includes("Clear('hd_baiguan_visibility')")),'native entry switches away from Baiguan');
// Entry and popup heading deliberately share a localization key, but have different owners.
const catalogWindow=named('WJ_tingyi_catalog_window');
const catalogEntry=main.children.find(n=>n.key==='WJ_ty_button'&&member(n,'text')?.value==='WJ_ty_catalog');
const catalogHeading=catalogWindow.children.find(n=>n.key==='text_single'&&member(n,'text')?.value==='WJ_ty_catalog');
assert(catalogEntry&&catalogHeading);
assert.deepEqual(vector(catalogEntry,'position'),[284,777],'overview entry stays at the bottom of the main left column');
assert.deepEqual(vector(catalogEntry,'size'),[160,32]);
assert.deepEqual(vector(catalogHeading,'position'),[100,20],'only the popup heading moves past its dragon ornament');
assert.deepEqual(vector(catalogHeading,'size'),[880,36]);
assert(box(catalogEntry).y+box(catalogEntry).height<box(named('WJ_ty_vote_footer')).y);
const close = named('WJ_ty_content_layer').children.find(n=>n.key==='button_close');
assert.deepEqual(vector(close,'position'),[1429,196]);fits(close,main);
assert(box(close).y+box(close).height < box(named('WJ_ty_seat_card_6')).y);
for (const [name, width, height] of [['court_button', 252, 560], ['court_panel', 64, 64], ['court_header', 256, 72], ['court_secondary_panel', 256, 256], ['court_secondary_header', 512, 72]]) {
  const bytes = fs.readFileSync('gfx/interface/illustrations/WJ_tingyi/' + name + '.dds');
  assert.equal(bytes.toString('ascii', 0, 4), 'DDS ');
  assert.equal(bytes.readUInt32LE(12), height);
  assert.equal(bytes.readUInt32LE(16), width);
}
assert.equal(one(named('WJ_ty_surface_frame'),'texture').value,one(named('WJ_mem_palace'),'texture').value);
console.log('PASS: seven seats, common paper, scaled canvas, preview regions, docket and popup layers. Native rendering untested.');

// Both skins use the accepted common portfolio navigation and target card.
const memorialMode = "GetPlayer.MakeScope.Var('wj_ty_memorial').IsSet";
for (const id of ['WJ_mem_palace', 'WJ_mem_draft', 'WJ_mem_submission']) {
  const widget = named(id);
  const visibility = id === 'WJ_mem_draft'
    ? "And(" + memorialMode + ", Or(EqualTo_CFixedPoint(GetPlayer.MakeScope.Var('wj_ty_topic').GetValue, '(CFixedPoint)1'), EqualTo_CFixedPoint(GetPlayer.MakeScope.Var('wj_ty_topic').GetValue, '(CFixedPoint)2')))"
    : memorialMode;
  assert.equal(one(widget, 'visible').value, '"[' + visibility + ']"');
  fits(widget, root);
}
const catalogues = main.children.filter(node => member(node,'visible')?.value.includes("Var('wj_ty_role').GetValue") && member(node,'scrollbox'));
assert.equal(catalogues.length, 7);
for (const node of catalogues) assert(!one(node, 'visible').value.includes(memorialMode),'both skins share the same seven portfolio views');
assert(!member(catalogEntry,'visible'),'the common overview is reachable in both skins');
assert(!walk(tree).some(n=>member(n,'name')?.value==='"WJ_mem_topics"'),'no duplicate public-only matter column');
fits(named('WJ_ty_official_pane'),root);
assert.equal(one(named('WJ_mem_submit'), 'text').value, 'WJ_mem_submit');
assert(one(named('WJ_mem_submit'),'onclick').value.includes("GetScriptedGui('WJ_ty_gui_memorial_submit').Execute"));
const labels = read('localization/simp_chinese/WJ_ty_memorial_ui_l_simp_chinese.yml');
for (const [key,title] of [['heading','表奏'],['request','请赐金帛'],['submit','上奏']]) assert(labels.includes('WJ_mem_'+key+':0 "'+title+'"'));
assert(labels.includes(`WJ_mem_signature:0 "[GetPlayer.Custom('WJ_NameBasicOffice')]臣[GetPlayer.GetFirstNameNoTooltip]"`));
const bytes=fs.readFileSync(one(frame,'texture').value.slice(1,-1));
assert.equal(bytes.toString('ascii',1,4),'PNG');
assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],vector(frame,'size'));
assert.equal(bytes[25],6,'RGBA roof');
const navigation=walk(bagWindow).filter(n=>['"WJ_ty_baiguan_entry"','"WJ_ty_baiguan_memorial"'].includes(member(n,'name')?.value));
assert.equal(navigation.length,2);
for(const button of navigation){
 assert.equal(button.key,'hd_dragon_navigation_button');assert.deepEqual(vector(button,'position'),[0,70]);
 assert(one(button,'visible').value.includes('wj_ty_viewed_court'));
}
assert.notEqual(one(navigation[0],'visible').value,one(navigation[1],'visible').value);
console.log('PASS: memorial and court navigation, signature, submit, shared RGBA art and seven portfolio views.');
