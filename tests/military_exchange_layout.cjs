'use strict';
// Source/geometry contract, not native rendering or hit-testing.
const assert=require('node:assert/strict');
const {read,parse,one,byName}=require('./helpers/ck3_effect_harness');
const text=read('gui/WJ_military_transfer.gui');
const guiTree=source=>parse(source.replace(/\btypes\s+\w+\s*\{/g,'types = {').replace(/\btype\s+(\w+)\s*=\s*\w+\s*\{/g,'$1 = {').replace(/\b(blockoverride|block)\s+"([^"]+)"\s*\{/g,'$1_$2 = {'));
const ast=guiTree(text);
const walk=n=>[n,...(n.children||[]).flatMap(walk)],named=id=>{const found=walk(ast).filter(n=>n.children?.some(c=>c.key==='name'&&[id,'"'+id+'"'].includes(c.value)));assert.equal(found.length,1,id);return found[0];};
const pair=(n,k)=>one(n,k).children.map(c=>Number(c.key)),type=id=>one(one(ast,'types'),id);
const canvas=named('WJ_mt_exchange_canvas');assert.deepEqual(pair(canvas,'size'),[1120,798]);
assert(walk(canvas).some(n=>n.key==='texture'&&n.value.includes('wj_military_people_frame_v1.png')),'use approved district artwork');
// V6 supersedes the old global-mode exchange layout; retain other page regressions below.
require('./military_transfer_v6_layout.cjs');
const guis=byName(parse(read('common/scripted_guis/WJ_military_transfer_guis.txt')));
for(const id of [...text.matchAll(/GetScriptedGui\('(WJ_mt_\w+)'\)/g)].map(m=>m[1]))assert(guis[id],id);
const locs=['gui/WJ_ui_l_simp_chinese.yml','mechanisms/WJ_military_and_districts_l_simp_chinese.yml','interactions/WJ_interactions_l_simp_chinese.yml'].map(f=>read('localization/simp_chinese/'+f)).join('\n');
const keys=new Set([...locs.matchAll(/^\s+(\w+):\d+ /gm)].map(m=>m[1]));
for(const id of new Set(text.match(/WJ_mt_exchange_\w+/g))){if(!keys.has(id)&&!id.includes('canvas')&&!id.includes('escape')&&!id.includes('armies')&&!id.includes('titles')&&!id.includes('summary')&&!id.includes('chance')&&!id.includes('party'))assert(walk(one(ast,'types')).some(n=>n.key===id),id);}
for(const side of ['a','b'])for(const trait of ['loyal','ambitious','disloyal']){const key='WJ_mt_trait_'+trait+'_'+side;assert(keys.has(key));assert(locs.split(/\r?\n/).find(l=>l.includes(' '+key+':')).includes("Var('wj_mt_"+side+"')"));}
const {compile}=require('../tools/generate_military_unit_values.cjs');
const generated=compile(process.env.CK3_GAME_ROOT||'E:/SteamLibrary/steamapps/common/Crusader Kings III/game',process.cwd());
assert.equal(read('common/script_values/WJ_military_unit_values.txt').replace(/^\ufeff/,''),generated.text,'valuation must match current active definitions');
const value=id=>generated.units.find(u=>u.id===id).base;
assert(value('armored_horsemen')*50>value('light_footmen')*100,'full-size heavy cavalry is worth more than light infantry');
console.log('PASS: V6 full inventories/counter-offers, real party links and current native-base military valuation. Native rendering NOT_RUN.');

// 2026-11-23 approved preview: dynamic North/South armies, military large cards and one scoped entry.
{
 const ca=guiTree(read('gui/hd_central_army_secondary.gui')),people=guiTree(read('gui/WJ_military_people.gui'));
 const kind=(tree,id)=>one(one(tree,'types'),id),block=(n,k)=>one(n,'block_'+k);
 const locate=(tree,id)=>{const list=walk(tree).filter(n=>n.children?.some(c=>c.key==='name'&&[id,'"'+id+'"'].includes(c.value)));assert.equal(list.length,1,id);return list[0];};
 const emperor=kind(ca,'WJ_ca_emperor_card'),palace=locate(emperor,'WJ_ca_emperor_palace');
 assert(walk(palace).some(n=>n.key==='datacontext'&&n.value.includes("GetIllustration('character_view_bg')")));
 assert(walk(palace).some(n=>n.key==='texture'&&n.value.includes('Illustration.GetTexture(Character.MakeScope)')));
 assert(!walk(emperor).some(n=>n.value==='WJ_ca_imperial_house'));
 assert.deepEqual(pair(emperor,'size'),[480,300]);
 const armies=locate(ca,'WJ_ca_group_armies'),page=kind(ca,'WJ_ca_army_page');
 const buttons=walk(armies).filter(n=>n.key==='blockoverride_rank_tab_text').map(n=>one(n,'text').value);
 assert.deepEqual(buttons,['WJ_ca_north_army','WJ_ca_south_army']);
 assert(one(block(page,'army_page_visible'),'visible').value.includes("HasValue('WJ_ca_army_page', 'south')"));
 assert(walk(armies).some(n=>n.key==='visible'&&n.value.includes("Not(GetVariableSystem.HasValue('WJ_ca_army_page', 'south'))")));
 const caSource=read('gui/hd_central_army_secondary.gui');assert(caSource.includes("on_start = \"[GetVariableSystem.Clear('WJ_ca_army_page')]\""));
 const titleGroup=kind(ca,'WJ_ca_title_armies');assert.deepEqual(pair(titleGroup,'size'),[916,0]);
 const titleGrid=one(titleGroup,'dynamicgridbox');assert.equal(one(titleGrid,'datamodel_wrap').value,'4');
 assert(one(titleGrid,'datamodel').value.includes("Title.MakeScope.GetList('wj_ca_title_units')"));
 // A wrap count alone fills the native grid downwards; both regiment grids must flip.
 const southGrid=one(block(page,'army_page_content'),'dynamicgridbox');
 for(const grid of [titleGrid,southGrid]){
  assert.equal(one(grid,'flipdirection').value,'yes','native regiment grid fills left to right');
  assert.equal(one(grid,'datamodel_wrap').value,'4','keep the existing army-card column count');
 }
 const titles=walk(armies).find(n=>n.key==='dynamicgridbox'&&n.children.some(c=>c.key==='datamodel'&&c.value.includes("GetList('wj_ca_title_armies')")));
 assert.equal(one(titles,'flipdirection').value,'yes');assert.equal(one(titles,'datamodel_wrap').value,'1','title sections stack vertically');
 const caCanvas=locate(ca,'hd_secondary_canvas'),scroller=locate(ca,'WJ_ca_roster_scroll'),heading=locate(ca,'WJ_ca_roster_heading');
 const [sx,sy]=pair(scroller,'position'),[sw,sh]=pair(scroller,'size');
 assert.deepEqual([sx,sy,sw,sh],[536,523,952,474]);
 assert(sx+sw<=1488&&sy+sh<=997,'scroller ends inside the straight paper area above the lower-right ornament');
 assert.equal(one(scroller,'scissor').value,'yes');
 assert(pair(heading,'position')[1]+pair(heading,'size')[1]<sy,'fixed heading is above the viewport');
 const close=one(caCanvas,'button_close'),[cx,cy]=pair(close,'position'),[cw,ch]=pair(close,'size');
 assert(cx+cw<sx+sw-12&&cy+ch<sy,'close button is inset, above the native scrollbar');
 const headingLines=heading.children.filter(n=>n.key==='text_single');
 assert.deepEqual(headingLines.map(n=>Number(one(n,'fontsize').value)),[32,18]);
 assert.equal(Number(one(one(page,'text_single'),'fontsize').value),17);
 const armyTabs=one(armies,'widget');assert.equal(one(one(armyTabs,'hbox'),'scale').value,'1.2');
 assert(36*1.2<=pair(armyTabs,'size')[1],'enlarged tabs stay in their own row');
 const unit=kind(ca,'WJ_ca_unit_item'),card=locate(unit,'WJ_ca_native_unit_card');
 assert.deepEqual(pair(unit,'size'),[228,214]);assert.deepEqual(pair(card,'size'),[212,200]);assert(228*4<=916);

 assert(walk(card).some(n=>n.key==='using'&&n.value==='regiment_container_text_tooltip'));
 for(const api of ['Regiment.GetNameNoTooltip','Regiment.GetMAAType.GetIcon','Regiment.BuildCurrentRegimentCountString','Regiment.CalcMenCount','Regiment.CalcMenAliveCount'])assert(walk(card).some(n=>n.value?.includes(api)),api);
 assert(walk(card).some(n=>n.value?.includes('GetHorizontalImageForCulture(Regiment.GetOwner.GetCulture)')));
 assert(!walk(card).some(n=>n.key==='onclick'),'read-only troop list cannot mutate a regiment');
 for(const child of card.children.filter(n=>n.children?.some(c=>c.key==='position'))){
  const [x,y]=pair(child,'position'),[w,h]=pair(child,'size');assert(x>=0&&y>=0&&x+w<=212&&y+h<=200,'all regiment information fits its card');
 }
 const military=kind(people,'WJ_mt_military_profile_card'),figure=locate(military,'WJ_mt_military_figure');
 assert.deepEqual(pair(block(military,'military_profile_size'),'size'),[236,284]);
 assert.deepEqual(pair(block(figure,'military_figure_layout'),'position'),[0,34]);
 assert.deepEqual(pair(block(one(figure,'portrait_button'),'military_portrait_layout'),'size'),[180,184]);
 assert(180>148.69&&184>154.63,'enlarge within existing general frame');
 assert(34+184<222&&222+36<=260&&260+24<=284);
 const fam=kind(people,'WJ_mt_military_family'),famText=one(fam,'text_multi');
 assert.deepEqual(pair(block(famText,'military_family_text_layout'),'position'),[0,38]);
 assert(151+38+30<222,'family name stays above the general description');
 const compact=kind(people,'WJ_mt_compact_general_card'),general=kind(people,'WJ_mt_general_card');
 assert.deepEqual(pair(general,'size'),[248,294]);assert.equal(one(compact,'scale').value,'0.66');
 const restored=one(one(compact,'blockoverride_general_profile'),'WJ_mt_profile_card');
 assert.deepEqual(pair(one(restored,'blockoverride_profile_figure_layout'),'size'),[186.3,177.831819]);
 assert.deepEqual(pair(one(restored,'blockoverride_profile_figure_layout'),'position'),[0,30]);
 assert.deepEqual(pair(one(restored,'blockoverride_profile_portrait_layout'),'size'),[170.996786,177.831819]);
 const header=one(restored,'blockoverride_profile_header_layout'),description=one(restored,'blockoverride_profile_full_name_position');
 assert(pair(header,'size')[1]<=30,'portrait input starts below the header/native age-health row');
 assert(30+177.831819-1<208&&208+42<255,'opinion bottom, long description and footer use separate bands');
 assert.equal(one(restored,'blockoverride_profile_family_content').children.length,0,'no military family crest/name subtree is instantiated');
 assert(!restored.children.some(n=>n.key==='blockoverride_profile_family_position'||n.key==='blockoverride_family_crest_art'));
 const footer=one(restored,'blockoverride_profile_actions_layout'),inner=one(restored,'blockoverride_profile_card_size');
 assert.deepEqual(pair(footer,'position'),[0,255]);
 assert(pair(footer,'position')[1]+pair(footer,'size')[1]<=pair(inner,'size')[1],'larger footer/menu must fit its actual input ancestor');
 assert(pair(restored,'position')[1]+pair(inner,'size')[1]<=pair(general,'size')[1],'inner profile must fit the unchanged outer card');
 const iconColumn=one(restored,'blockoverride_profile_status_layout');assert(pair(iconColumn,'position')[1]+60*Number(one(iconColumn,'scale').value)<=177.831819);
 const actionFlow=one(one(restored,'blockoverride_profile_actions_content'),'hbox'),strength=one(actionFlow,'WJ_mt_strength_actions');
 assert.deepEqual(pair(one(strength,'blockoverride_strength_menu_layout'),'size'),[32,32]);
 assert(32+6+77+4+32<=236,'caption, native military count and interaction fit the inner footer width');
 assert.deepEqual(pair(one(restored,'blockoverride_full_name_layout'),'size'),[232,42]);
 const left=kind(ca,'WJ_ca_command_profile'),leftProfile=one(left,'WJ_mt_titled_profile_card');
 assert.deepEqual(pair(left,'size'),[324,452]);assert.deepEqual(pair(leftProfile,'position'),[16.03125,0]);assert.equal(one(leftProfile,'scale').value,'1.25');
 assert.equal(one(leftProfile,'blockoverride_profile_family_content').children.length,0);
 assert(231+60<300,'left chief description fits the removed family band, above its unchanged footer');
 assert.equal(one(one(leftProfile,'blockoverride_full_name_style'),'fontsize').value,'16');
 const localChief=kind(people,'WJ_mt_military_primary_card');assert.equal(one(localChief,'blockoverride_profile_family_content').children.length,0);
 assert(233+64<300,'district chief stays above its original footer');
 const shared=kind(people,'WJ_mt_profile_card'),familyHook=one(shared,'block_profile_family_content');
 assert(one(familyHook,'WJ_mt_family'),'civilian/default profiles retain their existing complete family row');
 assert(!walk(compact).some(n=>n.key==='WJ_mt_military_family'),'rejected right-side family rail removed from actual general cards');
 for(const id of ['WJ_ca_large_item','WJ_ca_general_item'])assert(3*pair(kind(ca,id),'size')[0]<=916);
 // The user explicitly excluded accepted junior cards, including the exact menu position.
 const tile=kind(people,'WJ_mt_officer_tile');assert.deepEqual(pair(tile,'size'),[123.75,163]);
 const juniors=locate(ca,'WJ_ca_group_officers');for(const grid of walk(juniors).filter(n=>n.key==='dynamicgridbox'))assert.equal(one(grid,'datamodel_wrap').value,'5');
 const nameAge=locate(tile,'WJ_mt_officer_name_age'),menu=walk(nameAge).find(n=>n.key==='WJ_mt_menu_button');
 assert.deepEqual(pair(nameAge,'position'),[2,110]);assert.deepEqual(pair(menu,'position'),[97.75,.5]);assert.deepEqual(pair(menu,'size'),[22,22]);
 assert(walk(tile).some(n=>n.key==='character_age_health'));assert(walk(tile).some(n=>n.key==='text'&&n.value?.includes('WJMRName')));
 // Native popup callers must not inherit the extra 1.2/1.25 card scale. Keep projected art/hit boxes.
 const smallItem=kind(ca,'WJ_ca_small_item'),smallVisual=one(smallItem,'WJ_mt_officer_tile'),smallMenu=locate(smallItem,'WJ_ca_small_menu');
 assert.equal(one(smallVisual,'blockoverride_officer_menu_content').children.length,0,'remove the old scaled input, do not duplicate it');
 assert(smallItem.children.includes(smallMenu)&&!smallMenu.children.some(n=>n.key==='scale'),'new menu is a direct child of the unscaled item');
 const near=(a,b)=>assert(Math.abs(a-b)<1e-7,`${a} != ${b}`),scale=Number(one(smallVisual,'scale').value);
 const oldPos=pair(smallVisual,'position'),rowPos=pair(nameAge,'position'),buttonPos=pair(menu,'position');
 pair(smallMenu,'position').forEach((v,i)=>near(v,oldPos[i]+scale*(rowPos[i]+buttonPos[i])));
 pair(smallMenu,'size').forEach((v,i)=>near(v,scale*pair(menu,'size')[i]));
 const chiefMenu=locate(left,'WJ_ca_command_menu'),chiefSlot=one(leftProfile,'blockoverride_profile_menu_content');
 assert(left.children.includes(chiefMenu)&&!chiefMenu.children.some(n=>n.key==='scale'));
 assert.deepEqual(pair(one(chiefSlot,'widget'),'size'),[25,25],'old flow slot retains exactly the same width');
 const chiefScale=Number(one(leftProfile,'scale').value),nativeWidth=229.55;
 const strengthWidth=26+4+77,menuWidth=25,contentWidth=strengthWidth+10+menuWidth;
 near(pair(chiefMenu,'position')[0],pair(leftProfile,'position')[0]+chiefScale*(2+(nativeWidth-contentWidth)/2+strengthWidth+10));
 near(pair(chiefMenu,'position')[1],chiefScale*(300+(26-menuWidth)/2));
 pair(chiefMenu,'size').forEach(v=>near(v,chiefScale*menuWidth));
 assert(one(walk(kind(people,'WJ_mt_profile_card')).find(n=>n.key==='block_profile_menu_content'),'WJ_mt_menu_button'),'default/civilian menu stays in its original flow');
 assert(walk(tile).some(n=>n.key==='block_officer_menu_content'&&n.children.some(c=>c.key==='WJ_mt_menu_button')));

 const entry=type('WJ_mt_entries'),ends=entry.children.filter(n=>n.key==='WJ_mt_pair_endpoint');
 assert.equal(ends.length,2);assert.deepEqual(pair(block(entry,'transfer_size'),'size'),[324,112]);
 assert.deepEqual(ends.map(n=>pair(n,'position')),[[0,0],[260,0]]);
 assert.equal(walk(entry).filter(n=>n.key==='WJ_mt_bright_button').length,1);
 assert(!walk(entry).some(n=>n.value?.includes('WJ_mt_ui_open_private')));
 const endpoint=type('WJ_mt_pair_endpoint'),hit=one(endpoint,'button');assert.deepEqual(pair(hit,'size'),[64,76]);
 assert.equal(one(one(hit,'icon'),'alwaystransparent').value,'yes');
 const inset=locate(hit,'WJ_mt_endpoint_portrait'),head=one(inset,'portrait_button');
 assert.equal(one(inset,'scissor').value,'yes');assert.equal(one(inset,'alwaystransparent').value,'yes');
 assert.equal(one(head,'alwaystransparent').value,'yes');assert.equal(one(head,'using').value,'portrait_base');
 assert(!walk(hit).some(n=>n.key==='portrait_head_small'),'selected endpoint must not add an inset rank frame');
 const [px,py]=pair(inset,'position'),[pw,ph]=pair(inset,'size'),[hw,hh]=pair(hit,'size');
 assert(px>0&&py>0&&px+pw<hw&&py+ph<hh);near(px+pw/2,hw/2);near(py+ph/2,hh/2);
 assert.deepEqual(pair(head,'size'),[pw,ph]);
 for(const [tree,parent] of [[ca,'WJ_ca_left_fixed'],[people,'WJ_military_transfer_fixed']]){
  const instance=walk(locate(tree,parent)).find(n=>n.key==='WJ_mt_entries');assert(instance);
  for(const side of ['a','b']){
   const calls=one(instance,'blockoverride_pair_'+side+'_click').children.filter(n=>n.key==='onclick').map(n=>n.value);
   assert.equal(calls.length,1,'page setup and opening must share one game command');
   for(const page of parent==='WJ_ca_left_fixed'?['central','external']:['district'])assert(calls[0].includes('WJ_mt_ui_'+page+'_picker_'+side),'actual page-bound chooser route');
  }
  const submit=one(instance,'blockoverride_pair_button_click').children.filter(n=>n.key==='onclick').map(n=>n.value);
  assert.equal(submit.length,1,'submitting cannot require a prior context command either');
  for(const page of parent==='WJ_ca_left_fixed'?['central','external']:['district'])assert(submit[0].includes('WJ_mt_ui_'+page+'_open_pair'));
 }
 const picker=locate(ast,'WJ_mt_pair_picker');assert.equal(one(picker,'layer').value,'top');
 assert.equal(one(picker,'filter_mouse').value,'all');
 assert(walk(picker).some(n=>n.key==='shortcut'&&n.value?.replaceAll('"','')==='close_window'));
 const poolGrid=walk(picker).find(n=>n.key==='fixedgridbox'&&n.children.some(c=>c.key==='datamodel'&&c.value.includes("GetList('wj_mt_picker_candidates')")));
 assert(poolGrid);assert.equal(one(poolGrid,'maxhorizontalslots').value,'1');assert.equal(one(poolGrid,'addrow').value,'110','reuse the actual Tingyi single-column row flow');
 for(const path of ['gui/hd_central_army_secondary.gui','gui/WJ_district_officers.gui'])assert(read(path).includes("wj_mt_picker_open"),'underlying Escape yields to the chooser');
 console.log('PASS: live-title North/South pages and full native unit data/tooltips, horizontal four-column unit grids, inset scrollbar/close and enlarged scoped text, approved family-free general/left-chief composition, separated portrait/header and description/footer bands, unchanged junior interaction geometry, and a single scoped pair selector with isolated modal input. Native rendering NOT_RUN.');
}

// Exercise actual Escape expressions with the candidate modal open and closed.
{
 const vm=require('node:vm');
 const namedIn=(tree,id)=>walk(tree).find(n=>n.children?.some(c=>c.key==='name'&&[id,'"'+id+'"'].includes(c.value)));
 for(const open of [false,true]){
  const context={Or:(a,b)=>a||b,Select_CString:(v,a,b)=>v?a:b,IsInteractionConfirmationWindowOpen:false,
   GetPlayer:{MakeScope:{Var:id=>({IsSet:id==='wj_mt_picker_open'&&open})}},
   GetScriptedGui:()=>({IsShown:()=>false}),GetVariableSystem:{HasValue:()=>false,Exists:()=>false},GuiScope:{AddScope:()=>({End:{}})}};
  for(const [file,id]of [['gui/hd_central_army_secondary.gui','secondary_frame'],['gui/WJ_military_transfer.gui','WJ_military_subordinates'],['gui/WJ_district_officers.gui','WJ_district_officers']]){
   const win=namedIn(guiTree(read(file)),id),shortcut=walk(win).find(n=>n.key==='shortcut');
   assert.equal(vm.runInNewContext(shortcut.value.slice(2,-2),context),open?'':'close_window',file+' must yield only while picker is open');
  }
 }
 console.log('PASS: actual army/two district Escape expressions yield to the picker and resume after close; native key dispatch remains unverified.');
}
