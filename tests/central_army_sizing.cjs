'use strict';
const assert=require('node:assert/strict');
const {parse,read,one,byName,runner}=require('./helpers/ck3_effect_harness');
const gui=p=>parse(read(p).replace(/\btypes\s+\w+\s*\{/g,'types = {').replace(/\btype\s+(\w+)\s*=\s*\w+\s*\{/g,'$1 = {').replace(/\b(blockoverride|block)\s+"([^"]+)"\s*\{/g,'$1_$2 = {'));
const walk=n=>[n,...(n.children||[]).flatMap(walk)];
const tree=gui('gui/hd_central_army_secondary.gui'),nodes=walk(tree);
const prop=(n,k)=>n.children?.find(x=>x.key===k),pair=(n,k)=>one(n,k).children.map(x=>+x.key);
assert(read('gui/scripted_widgets/hd_baiguan_widgets.txt').includes('gui/hd_central_army_secondary.gui = secondary_frame'),'check the registered active military page');
const frame=nodes.find(n=>prop(n,'name')?.value==='"secondary_frame"');assert(frame);
const named=name=>nodes.find(n=>prop(n,'name')?.value==='"'+name+'"');
const canvas=named('hd_secondary_canvas');
const scroll=named('WJ_ca_roster_scroll');
assert(canvas.children.includes(scroll),'the viewport uses the same native scale as the roster');
assert.deepEqual(pair(scroll,'size'),[952,474]);
assert.equal(one(scroll,'scissor').value,'yes');
const content=one(one(scroll,'blockoverride_scrollbox_content'),'vbox');
assert.equal(one(content,'layoutpolicy_vertical').value,'growing');
assert.equal(one(content,'ignoreinvisible').value,'yes');
assert(!prop(scroll,'blockoverride_scrollbox_replace_vbox'),'use the native scrollbox content container');
const margins=one(scroll,'blockoverride_scrollbox_margins');
assert(!prop(margins,'minimumsize'),'do not override the native scroll extent with a script estimate');
const titles=named('WJ_ca_title_groups_list');
assert(walk(content).includes(titles)&&titles.key==='vbox','title groups participate in the native vertical content layout');
assert(one(titles,'datamodel').value.includes("GetList('wj_ca_title_armies')"));
assert(one(one(titles,'item'),'WJ_ca_title_armies'));
const titleGroup=nodes.find(n=>n.key==='WJ_ca_title_armies');
const northGrid=named('WJ_ca_title_unit_grid');
const southGrid=named('WJ_ca_personal_unit_grid');
assert(titleGroup.children.includes(northGrid)&&!prop(titleGroup,'size'),'each title group reports its own rows');
assert(one(northGrid,'datamodel').value.includes("GetList('wj_ca_title_units')"));
assert(one(southGrid,'datamodel').value.includes("GetList('wj_ca_personal_units')"));
const grids=nodes.filter(n=>n.key==='dynamicgridbox');assert.equal(grids.length,2);
for(const grid of grids){
 assert.equal(one(grid,'layoutpolicy_horizontal').value,'fixed','scroll content must not resize its parent width');
 assert.equal(one(grid,'layoutpolicy_vertical').value,'fixed','row height must not depend on a parent resize notification');
 assert(one(grid,'size').value.includes("'(float)916'"));
 assert(one(grid,'size').value.includes('.ScriptValue('));
 assert.equal(one(grid,'datamodel_wrap').value,'5');
}
const groups=nodes.filter(n=>n.key==='WJ_people_group');assert.equal(groups.length,3);
for(const group of groups){const fixed=one(group,'blockoverride_group_grid_sizing');
 assert.equal(one(fixed,'layoutpolicy_horizontal').value,'fixed');
 assert.equal(one(fixed,'layoutpolicy_vertical').value,'fixed');
 assert(one(fixed,'size').value.includes("'(float)916'"));
}
const shared=walk(gui('gui/WJ_baiguan_people.gui')).find(n=>n.key==='WJ_people_group');
assert(shared&&walk(shared).some(n=>n.key==='block_group_grid_sizing'),'only the active military instances override the shared default');
for(const [key,columns] of [['WJ_ca_unit_item',4],['WJ_ca_small_item',5],['WJ_ca_large_item',3],['WJ_ca_general_item',3]]){
 const item=nodes.find(n=>n.key===key);assert(item,key+' is the actual active card');
 assert(!prop(item,'set_parent_size_to_minimum'),key+' is a plain widget and cannot use a layout-only property');
 assert(pair(item,'size')[0]*columns<=916,key+' fits the bounded content width');
}
const values=byName(parse(read('common/script_values/WJ_military_transfer_values.txt')));
const engine=runner({values,effects:{},triggers:{},readOnly:true,primitives:{
 has_variable_list:(ctx,scopes,n)=>Boolean(ctx.lists?.[n.value]?.length),
}});
const viewer={lists:{}};
const height=key=>engine.number(values[key],viewer,{root:viewer});
const items=n=>Array.from({length:n},()=>({}));
const unitRow=230;
// Execute the actual production values across row boundaries and shrinking lists.
for(const [list,key,columns,row] of [
 ['wj_ca_emperor','WJ_ca_emperor_grid_height',1,311],
 ['wj_ca_dudus','WJ_ca_dudu_grid_height',3,349],
 ['wj_ca_generals','WJ_ca_generals_grid_height',3,311],
 ['wj_ca_zhonglang','WJ_ca_zhonglang_grid_height',5,215],
 ['wj_ca_xiaowei','WJ_ca_xiaowei_grid_height',5,215],
]){
 const binding=nodes.find(n=>n.key==='size'&&n.value?.includes("ScriptValue('"+key+"')"));assert(binding,key+' is bound in the active GUI');
 for(const n of [0,1,3,4,5,7,8,9,13,1,0]){
  viewer.lists[list]=items(n);
  for(let refresh=0;refresh<5;refresh++)assert.equal(height(key),Math.ceil(n/columns)*row,key+' follows only the current list');
 }
}
assert(!values.WJ_ca_roster_scroll_height,'layout is the only authority for total scroll height');
const source=read('gui/hd_central_army_secondary.gui');
const refresh=nodes.find(n=>n.key==='state'&&prop(n,'name')?.value==='WJ_ca_live_refresh');
assert(one(refresh,'on_start').value.includes('Select_CString('+one(frame,'visible').value.slice(2,-2)+','),'hidden native/child views must not rebuild the roster');
assert(!source.includes("Var('wj_mt_realm').Char"),'empty realm scopes must not be promoted to Character just to read a list');
const tile=nodes.find(n=>n.key==='WJ_ca_unit_item');
const card=nodes.find(n=>prop(n,'name')?.value==='"WJ_ca_native_unit_card"');
assert.deepEqual(pair(tile,'size'),[228,unitRow]);
assert.deepEqual(pair(card,'size'),[212,216]);
assert.deepEqual(pair(card,'position'),[8,0]);
assert(!prop(card,'scale'),'use the original unscaled dimensions');
for(const grid of [northGrid,southGrid]){
 assert.equal(grid.key,'fixedgridbox');
 assert.equal(one(grid,'flipdirection').value,'yes');
 assert.equal(one(grid,'datamodel_wrap').value,'4');
 assert.equal(+one(grid,'addcolumn').value,pair(tile,'size')[0]);
 assert.equal(+one(grid,'addrow').value,pair(tile,'size')[1]);
 assert(one(one(grid,'item'),'WJ_ca_unit_item'));
 assert(!prop(grid,'size')&&!prop(grid,'minimumsize'),'allow native grid to report every row to its wrapper');
}
assert.equal(one(tile,'visible').value,'"[Regiment.IsValid]"');
const stats=nodes.find(n=>prop(n,'name')?.value==='"WJ_ca_unit_stats"');
assert(stats);
assert.deepEqual(pair(stats,'position'),[12,182]);
assert.deepEqual(pair(stats,'size'),[188,24]);
assert(pair(stats,'position')[1]+pair(stats,'size')[1]<pair(card,'size')[1],'stat row stays above the bottom frame');
const cells=stats.children.filter(n=>n.key==='WJ_ca_unit_stat');
assert.deepEqual(cells.map(n=>pair(n,'position')),[[0,0],[47,0],[94,0],[141,0]]);
const divider=card.children.find(n=>n.key==='icon'&&prop(n,'position')&&pair(n,'position')[1]===174);
assert.deepEqual(pair(divider,'size'),[188,1]);
for(const n of nodes.filter(n=>typeof n.value==='string'&&n.value.startsWith('"['))){
 const expression=n.value.replace(/'[^']*'/g,'');let depth=0;
 for(const char of expression){if(char==='(')depth++;if(char===')')depth--;assert(depth>=0,n.key+' expression parentheses');}
 assert.equal(depth,0,n.key+' expression parentheses');
}
console.log('PASS native regiment rows contribute to the scrollbox; officer grids keep fixed bounds across row boundaries and repeated refresh. Native resize/render/crash reproduction NOT_RUN.');
