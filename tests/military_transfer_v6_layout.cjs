'use strict';
// Approved V6 geometry/data/asset checks. This does not emulate the CK3 renderer.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {read,parse,byName,one}=require('./helpers/ck3_effect_harness');
const raw=read('gui/WJ_military_transfer.gui');
const tree=parse(raw.replace(/\btypes\s+\w+\s*\{/g,'types = {').replace(/\btype\s+(\w+)\s*=\s*\w+\s*\{/g,'$1 = {').replace(/\b(blockoverride|block)\s+"([^"]+)"\s*\{/g,'$1_$2 = {'));
const walk=n=>[n,...(n.children||[]).flatMap(walk)],all=walk(tree),value=(n,k)=>n.children?.find(c=>c.key===k)?.value;
const pair=(n,k)=>one(n,k).children.map(c=>Number(c.key));
const named=id=>{const a=all.filter(n=>value(n,'name')?.replaceAll('"','')===id);assert.equal(a.length,1,id);return a[0];};
const type=id=>one(one(tree,'types'),id),canvas=named('WJ_mt_exchange_canvas');
// Defining a root window is insufficient: CK3 must instantiate it via scripted_widgets.
const registration=read('gui/scripted_widgets/WJ_military_transfer_widgets.txt').replace(/^\ufeff/,'').split(/\r?\n/).map(x=>x.trim());
for(const id of ['WJ_military_transfer','WJ_military_subordinates','WJ_mt_pair_picker'])assert.equal(registration.filter(x=>x===`gui/WJ_military_transfer.gui = ${id}`).length,1,`${id} must be registered exactly once`);
const endpoint=type('WJ_mt_pair_endpoint'),endpointButton=one(endpoint,'button');
assert.equal(one(endpointButton,'button_ignore').value,'none','the actual endpoint button must receive native right-click input');
assert(one(one(endpointButton,'block_endpoint_clear'),'onrightclick').value.includes('WJ_mt_ui_clear_a'));
const pairEntries=type('WJ_mt_entries'),endpoints=pairEntries.children.filter(n=>n.key==='WJ_mt_pair_endpoint');
assert.equal(endpoints.length,2);assert(one(one(endpoints[1],'blockoverride_endpoint_clear'),'onrightclick').value.includes('WJ_mt_ui_clear_b'));
const near=(a,b)=>a.forEach((x,i)=>assert(Math.abs(x-b[i])<.02,`${a} != ${b}`));
const at=(n,k,xy)=>n.children.find(c=>c.key===k&&c.children?.some(p=>p.key==='position'&&p.children.map(e=>Number(e.key)).every((x,i)=>x===xy[i])));
assert.deepEqual(pair(canvas,'size'),[1120,798]);
assert(walk(canvas).some(n=>n.key==='texture'&&n.value?.includes('wj_military_people_frame_v1.png')),'approved district artwork');
assert(!walk(canvas).some(n=>n.key==='margin_widget'),'no hidden narrow input ancestor');
const legend=named('WJ_mt_v6_legend');near(pair(legend,'position'),[715,68]);near(pair(legend,'size'),[217,20]);
for(const id of ['original','out','in']){
 const mark=named('WJ_mt_v6_legend_'+id),lines=mark.children.filter(n=>n.key==='icon');assert.equal(lines.length,4,'each legend mark is a real square outline');
 for(const line of lines)assert.equal(value(line,'alwaystransparent'),'yes');
 assert.equal(value(one(mark,'text_single'),'text'),'WJ_mt_v6_legend_'+id);
}
for(const [side,id] of [['a','WJ_mt_ui_all'],['b','WJ_mt_ui_all_b']]){
 const button=at(named('WJ_mt_v6_party_'+side),'button',[4,416]);
 const state=`[GetScriptedGui('${id}').IsShown(GuiScope.SetRoot(GetPlayer.MakeScope).End)]`;
 const active=one(button,'widget');
 assert.equal(value(active,'visible'),JSON.stringify(state));
 assert.equal(value(active,'alwaystransparent'),'yes');
 assert.equal(one(one(active,'background'),'color').children.map(n=>n.key).join(' '),'0.235 0.31 0.25 1');
 const [off,on]=button.children.filter(n=>n.key==='text_single');
 assert.equal(value(off,'text'),value(on,'text'));
 assert.equal(value(on,'visible'),JSON.stringify(state));
 assert.equal(value(on,'default_format'),'"#high"');
}
const resultTooltip=type('WJ_mt_result_tooltip');
assert(walk(resultTooltip).some(n=>n.key==='datamodel'&&n.value.includes("GetList('wj_mt_entries')")));
const resultEntry=walk(resultTooltip).find(n=>value(n,'text')==='WJ_mt_result_entry');
assert(value(resultEntry,'visible').includes("ObjectsEqual(Scope.Var('wj_mt_receiver').Char, Character.Self)"));
for(const [s,other] of [['a','b'],['b','a']]){
 const result=named('WJ_mt_v6_result_'+s);
 assert(value(result,'datacontext').includes("Var('wj_mt_"+s+"').Char"));
 assert(walk(result).some(n=>n.key==='visible'&&n.value.includes("Var('wj_mt_count_"+other+"')")));
}
const transferLoc=read('localization/simp_chinese/ui/WJ_military_transfer_v6_l_simp_chinese.yml');
assert(!/甲方|乙方/.test(transferLoc));
assert(transferLoc.split('\n').find(line=>line.includes('WJ_mt_result_entry:')).includes("Scope.Var('wj_mt_to_title').Title"));
assert(!/\btext\s*=\s*"(?:×|99\+|\+\d+)"/.test(raw),'literal text uses raw_text, not missing localization keys');
const title=walk(canvas).find(n=>value(n,'text')==='WJ_mt_window_title');near(pair(title,'position'),[443,60]);near(pair(title,'size'),[234,36]);
for(const [s,x] of [['a',56],['b',578]]){
 const party=named('WJ_mt_v6_party_'+s);near(pair(party,'position'),[x,111]);near(pair(party,'size'),[486,462]);
 near(pair(one(party,'portrait_head_small'),'size'),[85,90]);
 const grids=party.children.filter(n=>n.key==='scrollbox');assert.equal(grids.length,2);
 for(const [g,width,columns] of grids.map(g=>[g,pair(g,'size')[0],pair(g,'size')[0]===342?2:3])){
  near(pair(g,'size'),[width,262]);assert.equal(value(g,'scissor'),'yes');
  const grid=walk(g).find(n=>n.key==='fixedgridbox');assert.equal(+value(grid,'datamodel_wrap'),columns);assert.equal(value(grid,'flipdirection'),'yes');
  assert.equal(+value(grid,'addcolumn'),160);assert.equal(+value(grid,'addrow'),136);
  assert(4+(columns-1)*160+146+16<=width,'last card and scrollbar fit viewport');
  assert(136+126<=262,'two full rows visible');
 }
 const directory=at(party,'widget',[4,145]);near(pair(directory,'size'),[129,262]);
 for(const g of walk(directory).filter(n=>n.key==='fixedgridbox'))assert.equal(+value(g,'datamodel_wrap'),1);
 const army=type('WJ_mt_v6_army_'+s);near(pair(army,'size'),[146,126]);
 assert(value(army,'datacontext').includes('Scope.Regiment'));assert(walk(army).some(n=>n.value==='regiment_container_text_tooltip'));
 const button=one(army,'button');near(pair(button,'size'),[146,126]);assert(value(button,'enabled').includes('WJ_mt_ui_v6_unit_'+s));
 for(const decoration of walk(button).filter(n=>['text_single','icon'].includes(n.key)))assert.equal(value(decoration,'alwaystransparent'),'yes');
 const detail=named('WJ_mt_v6_detail_'+s);near(pair(detail,'position'),[s==='a'?64:613,242]);near(pair(detail,'size'),[438,365]);
 assert.equal(value(detail,'filter_mouse'),'all');
}
for(const s of ['a','b']){
 const chips=named('WJ_mt_v6_chips_'+s);near(pair(chips,'position'),[60,639]);near(pair(chips,'size'),[1002,44]);
 const buttons=chips.children.filter(n=>n.key==='button'&&value(n,'onclick')?.includes('_'+s+"').Execute"));assert.equal(buttons.length,6);
 buttons.forEach((n,i)=>{near(pair(n,'position'),[i*(1009/6),0]);near(pair(n,'size'),[967/6,44]);assert(value(n,'enabled').includes('IsValid'));});
}
for(const [xy,size] of [[[939,75],[30,30]],[[218,708.5],[104,33]],[[498,706],[260,38]],[[770,708.5],[152,33]]])near(pair(at(canvas,'button',xy),'size'),size);
assert(walk(at(canvas,'button',[770,708.5])).some(n=>n.value==='WJ_mt_exchange_undo_all'),'undo occupies the former manual-refresh slot');
assert(!raw.includes('WJ_mt_refresh_label')&&!raw.includes('wj_mt_show_empty_'),'no manual refresh or folded empty-title controls');
const refresh=named('WJ_mt_live_refresh');assert.equal(value(refresh,'duration'),'3');assert.equal(value(refresh,'next'),'WJ_mt_live_refresh');
assert(value(refresh,'on_start').includes("Var('wj_mt_open').IsSet")&&value(refresh,'on_start').includes('WJ_mt_ui_refresh'),'same guarded native UI-state loop as Baiguan');
const guis=byName(parse(read('common/scripted_guis/WJ_military_transfer_guis.txt')));
const interactions=byName(parse(read('common/character_interactions/WJ_military_transfer_interactions.txt')));
for(const [,id] of read('gui/interaction_templates.gui').matchAll(/GetCharacterInteraction\('(WJ_mt_[^']+)'\)/g))assert(interactions[id],`retired interaction still referenced in native menu ${id}`);
for(const [,id] of raw.matchAll(/GetScriptedGui\('(WJ_mt_[^']+)'\)/g))assert(guis[id],`missing GUI ${id}`);
const text=walk(canvas).filter(n=>['text_single','text_multi'].includes(n.key));
const loc=fs.readdirSync(path.resolve(__dirname,'../localization/simp_chinese'),{recursive:true}).filter(p=>p.endsWith('.yml')).map(p=>read('localization/simp_chinese/'+p)).join('\n');
const v6loc=read('localization/simp_chinese/ui/WJ_military_transfer_v6_l_simp_chinese.yml');
assert(!/#color:\{[^}]*\s/.test(v6loc),'color token cannot contain spaces that leak raw RGB into text');
for(const side of ['a','b'])assert(v6loc.includes(`ObjectsEqual(GetPlayer, GetPlayer.MakeScope.Var('wj_mt_${side}').Char)`),'self label uses actual player identity');
for(const n of text){const id=value(n,'text');if(id?.startsWith('WJ_mt'))assert(new RegExp('^\\s'+id.replaceAll('.','\\.')+':','m').test(loc),`missing text ${id}`);}
const formats=read('gui/preload/WJ_military_transfer_formats.gui');
for(const n of text){const f=value(n,'default_format')?.replaceAll('"','');if(f?.startsWith('#wj_mt'))assert(formats.includes('name = '+f.slice(1)),`undefined format ${f}`);}
const game=process.env.CK3_GAME_ROOT||'E:/SteamLibrary/steamapps/common/Crusader Kings III/game';
for(const [,tex] of raw.matchAll(/texture\s*=\s*"(gfx\/[^"\[]+)"/g))assert(fs.existsSync(path.resolve(__dirname,'..',tex))||(game&&fs.existsSync(path.join(game,tex))),`missing texture ${tex}; set CK3_GAME_ROOT for native assets`);
for(const stem of ['counter_out','counter_in','counter_out_zero','counter_in_zero','light_green','light_red','check_on','check_off']){
 const b=fs.readFileSync(path.resolve(__dirname,'../gfx/interface/hd_baiguan/military_transfer/'+stem+'.dds'));assert.equal(b.subarray(0,4).toString(),'DDS ');assert.equal(b.readUInt32LE(4),124);assert(b.length>128);
}
console.log('PASS: approved 1120×798 geometry, real 2/3-column grids, all six chips, complete card input areas, fixed footer, real scripted GUIs/localization/formats and eight deployed DDS assets. Engine NOT_RUN.');

// Read the actual inherited click overrides, rather than pretending two Execute calls run inline.
const gui=s=>parse(s.replace(/\btypes\s+\w+\s*\{/g,'types = {').replace(/\btype\s+(\w+)\s*=\s*\w+\s*\{/g,'$1 = {').replace(/\b(blockoverride|block)\s+"([^"]+)"\s*\{/g,'$1_$2 = {'));
for(const file of ['WJ_military_transfer','hd_central_army_secondary','WJ_military_people']){
 const doc=gui(read('gui/'+file+'.gui'));
 for(const block of walk(doc).filter(n=>['blockoverride_pair_a_click','blockoverride_pair_b_click','blockoverride_pair_button_click','block_pair_a_click','block_pair_b_click','block_pair_button_click','block_endpoint_click'].includes(n.key))){
  const calls=walk(block).filter(n=>n.key==='onclick');assert.equal(calls.length,1,`${file}/${block.key} must issue one game command`);
  assert(!calls[0].value.includes('WJ_mt_ui_entry_'),'no separate context command');assert(/WJ_mt_ui_(?:any|central|external|district)_(?:picker_[ab]|open_pair)/.test(calls[0].value));
 }
}
console.log('PASS: three square legend markers and atomic first-click/transfer callbacks across central, external and district views. Native rendering/input NOT_RUN.');

// Reuse the working Tingyi window/row, not a second parchment design or its appointment state.
{
 const ty=gui(read('gui/WJ_tingyi.gui')),source=walk(ty).find(n=>value(n,'name')?.replaceAll('"','')==='WJ_tingyi_candidate_window'),picker=named('WJ_mt_pair_picker'),row=type('WJ_mt_pair_candidate');
 assert(source);assert.deepEqual(pair(picker,'size'),pair(source,'size'));assert.deepEqual(pair(row,'size'),[630,110]);
 const textures=n=>walk(n).filter(x=>x.key==='texture').map(x=>x.value?.replaceAll('"',''));
 for(const suffix of ['court_secondary_panel','court_secondary_header'])assert(textures(picker).includes(`gfx/interface/illustrations/WJ_tingyi/${suffix}.dds`));
 assert(textures(row).includes('gfx/interface/illustrations/WJ_tingyi/catalog_panel.dds'));
 assert(!walk(picker).some(n=>n.key==='WJ_mt_people_frame'),'no jurisdiction art in the Tingyi chooser');
 assert(walk(picker).some(n=>n.key==='item'&&n.children.some(c=>c.key==='WJ_mt_pair_candidate')));
 const identity=named('WJ_mt_picker_candidate_identity');
 assert(walk(identity).some(n=>n.key==='WJ_mt_military_strength'));
 assert(walk(identity).some(n=>n.key==='container_dynastic_cycle_group_icons'));
 assert(!walk(identity).some(n=>n.key==='coa_house_tiny'||n.value?.includes('Character.GetFaith')||n.value?.includes('Character.GetCulture')));
 assert(112+35+30+120+3*5<=pair(identity,'size')[0],'army, party, merit and existing traits fit the row');
 for(const n of [...walk(picker),...walk(row)])if(n.value){
  assert(!n.value.includes("Var('wj_ty_")&&!n.value.includes("GetList('wj_ty_")&&!n.value.includes("GetScriptedGui('WJ_ty_"),'military chooser must not mutate Tingyi state');
 }
 const select=walk(row).find(n=>value(n,'onclick')?.includes('WJ_mt_ui_picker_choose'));assert(select);
 assert(value(select,'onclick').includes("AddScope('person', Character.MakeScope)"));
 const portraits=read('gui/shared/GUI_portraits.gui');assert(portraits.includes('type container_dynastic_cycle_group_icons'));
 for(const key of ['FRAME_ADVANCEMENT_MOVEMENT','FRAME_EXPANSION_MOVEMENT','FRAME_CONSERVATIVE_MOVEMENT','FRAME_PRO_HEGEMON_MOVEMENT','FRAME_UNDECIDED_MOVEMENT'])assert(portraits.includes(key),'native party component retains its existing full tooltip');
}
console.log('PASS: native right-mouse mask, actual Tingyi 740×720 art/layout, 630×110 candidate row, existing strength/party components, military-only selection and independent display state. Engine input/rendering NOT_RUN.');

// Render the actual display expressions against declared native-function fixtures.
{
 const vm=require('node:vm'),dict=Object.fromEntries([...v6loc.matchAll(/^ ([\w.]+):0 "(.*)"$/gm)].map(m=>[m[1],m[2]]));
 const number=x=>Number(String(x).replace('(CFixedPoint)',''));
 for(const side of ['a','b'])for(const [score,self,answer,delta]of [[90.2,false,'对方将会拒绝','#N -9.8#!'],[99.9,false,'对方将会拒绝','#N -0.1#!'],[100,false,'对方将会接受','#P +0.0#!'],[135,false,'对方将会接受','#P +35.0#!'],[-50,false,'对方将会拒绝','#N -150.0#!'],[100,true,'本人决定','#P +0.0#!']]){
  const player={MakeScope:{Var:key=>({GetValue:score,Char:self?player:{}})}};
  const render=key=>{assert(dict[key],key);return dict[key].replace(/\[([^\]]+)\]/g,(_,expr)=>{
   const [code,format]=expr.split('|'),v=vm.runInNewContext(code,{GetPlayer:player,ObjectsEqual:(a,b)=>a===b,Select_CString:(c,a,b)=>c?a:b,GreaterThanOrEqualTo_CFixedPoint:(a,b)=>number(a)>=number(b),Subtract_CFixedPoint:(a,b)=>number(a)-number(b),Localize:render});
   return format===undefined?v:Number(v).toFixed(Number(format));
  });};
  assert.equal(render('WJ_mt_v6_answer_'+side),answer);assert.equal(render('WJ_mt_v6_score_'+side),delta);
 }
 for(const side of ['a','b']){
  const party=named('WJ_mt_v6_party_'+side);
  const bank=party.children.find(n=>n.key==='button'&&value(n,'onclick')?.includes('WJ_mt_ui_bank_title_'+side));
  assert(value(bank,'tooltip').includes('BuildTooltip')&&value(bank,'tooltip').includes('WJ_mt_v6_bank_hint'),'disabled title-bank hover must expose the real failure');
  const status=walk(canvas).find(n=>n.key==='button'&&value(n,'onclick')?.includes('WJ_mt_ui_v6_detail_'+side));
  assert.deepEqual(pair(status,'size'),[378,20]);
  const textures=walk(status).filter(n=>n.key==='texture').map(n=>n.value);
  assert(textures.some(x=>x.includes('icon_check.dds'))&&textures.some(x=>x.includes('icon_cross.dds')));
  assert(!textures.some(x=>x.includes('light_green')||x.includes('light_red')),'native verdict icons replace the old dots');
  for(const decoration of walk(status).filter(n=>['hbox','icon','text_single'].includes(n.key)))assert.equal(value(decoration,'alwaystransparent'),'yes');
 }
 assert(!loc.includes('头衔兵'),'Chinese visible terminology consistently uses the approved army name');
 assert(read('localization/simp_chinese/replace/zz_WJ_military_terms_l_simp_chinese.yml').includes('game_concept_title_men_at_arms:0 "朝廷军队"'));
}
console.log('PASS: real bank failure tooltips, native check/cross verdicts, signed threshold margins including -0.1/+0.0 and self, no remaining old Chinese terminology. Native rendering NOT_RUN.');
{
 const source=read('gui/WJ_military_transfer.gui');
 assert.equal(source.split("SelectLocalization(Character.IsValid, 'WJ_mt_bound_name', 'WJ_mt_pair_choose')").length-1,3);
 assert(!/Var\('wj_mt_[ab]'\)\.Char\.Custom/.test(source));
 assert(source.includes('block "pair_modes_style" { fontsize = 12 fontsize_min = 10 }'));
}
