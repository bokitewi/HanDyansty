"use strict";
// Production display collector. Native iterator/owner primitives are explicit fixtures, not engine rendering.
const assert=require('node:assert/strict');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const effects=byName(parse(read('common/scripted_effects/WJ_central_army_effects.txt')));
const walk=n=>[n,...(n.children||[]).flatMap(walk)];
const collector=effects.WJ_ca_prepare_army_display;assert(collector);
assert(!walk(collector).some(n=>/^(create_|destroy_|change_|set_variable|add_gold|add_treasury)/.test(n.key)),'only cache references, never troops, resources or copied numeric totals');
assert(!walk(collector).some(n=>/WJ_mt_(source|person|title_legal)/.test(n.key)),'display includes protected and low-tier title troops regardless of transfer eligibility');
let engine;
engine=runner({effects,values:{},triggers:{},primitives:{
 is_title_maa_regiment:(c,s,n)=>c.title===(n.value==='yes'),
 regiment_owner:(c,s,n,p)=>c.owner===engine.resolve(n.value,c,s,p),
 variable_list_size:(c,s,n)=>{const v=one(n,'value');assert.equal(v.op,'>');return (c.lists[one(n,'name').value]||[]).length>Number(v.value);}
},onEffect(n,c,s,p){
 if(n.key==='save_temporary_scope_as'){s[n.value]=c;return true;}
 if(n.key==='clear_variable_list'){c.lists[n.value]=[];return true;}
 if(n.key==='add_to_variable_list'){(c.lists[one(n,'name').value]||=[]).push(engine.resolve(one(n,'target').value,c,s,p));return true;}
 const list=n.key==='every_maa_regiment'?c.maa:n.key==='every_held_title'?c.titles:n.key==='every_owned_title_maa_regiment'?c.regiments:null;
 if(list){for(const x of list){if(!engine.check(n.children.find(n=>n.key==='limit')?.children||[],x,{...s,prev:c},p))continue;const prev=s.prev;s.prev=c;engine.execute(n.children.filter(n=>n.key!=='limit'),x,s,p);s.prev=prev;}return true;}return false;
}});
const emperor={lists:{},vars:{},maa:[],titles:[]},other={};
const privateUnit={owner:emperor,title:false,current:72,max:100},eventUnit={owner:emperor,title:false,current:9,max:9};
const titleUnit={owner:emperor,title:true,current:301,max:500},countyUnit={owner:emperor,title:true,current:5,max:10};
const borrowed={owner:other,title:false,current:80,max:100};
const hChina={name:'h_china',lists:{},regiments:[titleUnit]},county={name:'county without transfer eligibility',lists:{},regiments:[countyUnit]},empty={name:'empty',lists:{},regiments:[]};
emperor.maa=[privateUnit,eventUnit,titleUnit,borrowed];emperor.titles=[hChina,county,empty];
engine.run('WJ_ca_prepare_army_display',emperor,{root:emperor});
assert.deepEqual(emperor.lists.wj_ca_personal_units,[privateUnit,eventUnit],'exclude duplicate title troops and borrowed control, retain owned special/private troops');
assert.deepEqual(emperor.lists.wj_ca_title_armies,[hChina,county],'include every held title with actual troops, including low-tier/protected titles');
assert.deepEqual(hChina.lists.wj_ca_title_units,[titleUnit]);assert.deepEqual(county.lists.wj_ca_title_units,[countyUnit]);
engine.run('WJ_ca_prepare_army_display',emperor,{root:emperor});assert.equal(emperor.lists.wj_ca_title_armies.length,2,'refresh does not duplicate');
county.regiments=[];emperor.maa=[eventUnit];engine.run('WJ_ca_prepare_army_display',emperor,{root:emperor});
assert.deepEqual(emperor.lists.wj_ca_personal_units,[eventUnit]);assert.deepEqual(emperor.lists.wj_ca_title_armies,[hChina]);assert.deepEqual(county.lists.wj_ca_title_units,[]);
assert.equal(privateUnit.current,72);assert.equal(titleUnit.current,301);assert.equal(countyUnit.max,10);
const gui=read('gui/hd_central_army_secondary.gui');
for(const id of ['wj_ca_personal_units','wj_ca_title_armies','wj_ca_title_units'])assert(gui.includes("GetList('"+id+"')"));
assert(gui.includes('using = regiment_container_text_tooltip'));
assert(gui.includes('Regiment.BuildCurrentRegimentCountString'));assert(gui.includes('Regiment.GetNameNoTooltip'));
assert(!gui.includes('河朔飞骑')&&!gui.includes('洛阳郡')&&!gui.includes('GetTitleByKey(\'h_china\')'),'no prescribed titles or regiment types in display');
assert(gui.includes('WJ_ca_army_page'));assert(gui.includes("GetVariableSystem.Clear('WJ_ca_army_page')"));
console.log('PASS: real owner-only private MAA, every held title grouped with actual title MAA, protected/low-tier/empty/borrowed/refresh cases; native cards and full regiment tooltips reused. Native rendering NOT_RUN.');
