'use strict';
const assert=require('node:assert/strict');
const {parse,read,one}=require('./helpers/ck3_effect_harness');
const gui=p=>parse(read(p).replace(/\btypes\s+\w+\s*\{/g,'types = {').replace(/\btype\s+(\w+)\s*=\s*\w+\s*\{/g,'$1 = {').replace(/\b(blockoverride|block)\s+"([^"]+)"\s*\{/g,'$1_$2 = {'));
const walk=n=>[n,...(n.children||[]).flatMap(walk)];
const tree=gui('gui/hd_central_army_secondary.gui'),nodes=walk(tree);
const prop=(n,k)=>n.children?.find(x=>x.key===k),pair=(n,k)=>one(n,k).children.map(x=>+x.key);
assert(read('gui/scripted_widgets/hd_baiguan_widgets.txt').includes('gui/hd_central_army_secondary.gui = secondary_frame'),'check the registered active military page');
const frame=nodes.find(n=>prop(n,'name')?.value==='"secondary_frame"');assert(frame);
const scroll=nodes.find(n=>prop(n,'name')?.value==='"WJ_ca_roster_scroll"');assert(scroll);
assert.deepEqual(pair(scroll,'size'),[952,474]);
const grids=nodes.filter(n=>n.key==='dynamicgridbox');assert.equal(grids.length,5);
for(const grid of grids){
 assert.equal(one(grid,'layoutpolicy_horizontal').value,'fixed','scroll content must not resize its parent width');
 assert.equal(one(grid,'layoutpolicy_vertical').value,'growing');
 assert.deepEqual(pair(grid,'size'),[916,0]);
 assert([1,5,6].includes(+one(grid,'datamodel_wrap').value));
}
const groups=nodes.filter(n=>n.key==='WJ_people_group');assert.equal(groups.length,3);
for(const group of groups){const fixed=one(group,'blockoverride_group_grid_sizing');
 assert.equal(one(fixed,'layoutpolicy_horizontal').value,'fixed');
 assert.deepEqual(pair(fixed,'size'),[916,0]);
}
const shared=walk(gui('gui/WJ_baiguan_people.gui')).find(n=>n.key==='WJ_people_group');
assert(shared&&walk(shared).some(n=>n.key==='block_group_grid_sizing'),'only the active military instances override the shared default');
for(const [key,columns] of [['WJ_ca_unit_item',6],['WJ_ca_small_item',5],['WJ_ca_large_item',3],['WJ_ca_general_item',3]]){
 const item=nodes.find(n=>n.key===key);assert(item,key+' is the actual active card');
 assert(pair(item,'size')[0]*columns<=916,key+' fits the bounded content width');
}
console.log('PASS registered military page, bounded unit/officer grids and local group overrides. CK3 crash reproduction NOT_RUN.');
