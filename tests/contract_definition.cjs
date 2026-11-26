"use strict";
// Prevent the observed old-five-type / blank-county contract switch on file reload.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const dir='common/subject_contracts/contracts';
const sources=fs.readdirSync(dir).filter(f=>f.endsWith('.txt')).map(f=>[path.posix.join(dir,f),read(path.posix.join(dir,f))]);
const definitions=sources.flatMap(([file,source])=>parse(source).children.map(node=>({file,node})));
const province=definitions.filter(({node})=>node.key==='celestial_provinces');
assert.equal(province.length,1,'one source must own province types; two definitions make reload order change rules');
assert.equal(province[0].file,dir+'/zz_WJ_celestial_provinces.txt');
const selected=province[0].node,levels=one(selected,'obligation_levels');
assert.deepEqual(levels.children.map(n=>n.key),['celestial_province_standard','celestial_province_industrial','celestial_province_metropolitan','celestial_province_military','celestial_province_protectorate','WJ_celestial_province_sili','hd_warlord','hd_tuntian','hd_military_colony']);
const engine=runner({effects:{},triggers:{},values:{}});
for(const tier of [2,3,4]){
 const subject={highest_held_title_tier:tier,main_administrative_tier:3,min_title_maa_tier:3,is_landless_ruler:false,governmentFlags:['government_is_celestial']};
 assert(engine.check(one(selected,'is_shown').children,subject,{root:subject,subject}),'celestial county/duke/king contract options remain visible');
 subject.governmentFlags=[];
 if(tier===2)assert(!engine.check(one(selected,'is_shown').children,subject,{root:subject,subject}),'keep the native non-celestial county boundary');
}
// Whole-file reload of either title-ministry file or custom province file must yield the same definition.
for(const order of [sources,[...sources].reverse()]){
 const merged=Object.assign({},...order.map(([file,text])=>byName(parse(text))));
 assert.deepEqual(one(merged.celestial_provinces,'obligation_levels').children.map(n=>n.key),levels.children.map(n=>n.key));
}
console.log('PASS: unique province contract definition, stable file-order/reload types, custom Sili/colonies and real county/duke/king visibility. CK3 reload NOT_RUN.');
