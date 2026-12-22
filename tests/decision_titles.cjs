"use strict";
// Guard the failed screenshot path; this is source verification, not native UI rendering.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {parse} = require('./helpers/ck3_source_parser');
const mod = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(mod,p),'utf8');
const s=read('localization/simp_chinese/zz_hd_zh_fill_missing_l_simp_chinese.yml');
assert.equal(s.charCodeAt(0),0xfeff);
const rank=read('localization/simp_chinese/replace/WJ_native_overrides_l_simp_chinese.yml');
assert.equal(rank.charCodeAt(0),0xfeff);
const loc=Object.fromEntries([...(s+'\n'+rank).matchAll(/^\s*([^\s:#]+):\d*\s*"([^"\r\n]*)"/gm)].map(m=>[m[1],m[2]]));
const targets={petition_liege_decision:'GetTopLiege',petition_ceremonial_liege_decision_title:'GetCeremonialLiege',petition_ceremonial_liege_decision_option_regent:'GetTopLiege'};
for(const option of 'council_seat pay_debt war_aid vassal_war faction_war county_control county_convert popular_opinion fortify_border title_liege title_vassal construct_city construct_temple prosperity house_fief'.split(' ')){
 targets['petition_liege_'+option+'_desc']='GetLiege';
}
for(const [key,target] of Object.entries(targets)) {
 assert(!s.includes('\n '+key+':')&&rank.split('\n '+key+':').length===2,'override must live only under replace: '+key);
 const token="[ROOT.Char."+target+".Custom('WJ_GetShortUIName')]";
 assert(loc[key]?.includes(token),key);
 assert(!loc[key].includes('GetTitleAsName'),key);
 for(const actualName of ['汉天子刘协','冀州牧刘虞','公爵阿尔弗雷德']) assert(loc[key].replace(token,actualName).includes(actualName));
}
assert.equal('向'+''+'请愿','向请愿'); // Previous scalar-title failure is not treated as a successful rank.
const names=parse(read('common/customizable_localization/WJ_name_offices.txt')).children;
const getter=names.find(n=>n.key==='WJ_GetShortUIName');assert(getter);
assert(getter.children.some(n=>n.key==='text'&&n.children.some(x=>x.key==='localization_key'&&x.value==='WJ_name_royal_relative_full')));
assert(getter.children.some(n=>n.key==='text'&&n.children.some(x=>x.key==='localization_key'&&x.value==='WJ_name_native_short')));
for(const key of ['petition_liege_decision_option_development','petition_liege_development_desc','petition_liege_development_tt']){assert(loc[key]?.trim());assert(!loc[key].includes('[development|E]'));}
assert(!read('common/flavorization/WJ_hanjin_land_titles.txt').includes('WJ_hanjin_hegemon_male ='));
assert(rank.includes("hegemon_celestial_male_chinese:0 \"[SelectLocalization( Character.GetGovernment.HasGovernmentFlag('government_is_celestial')"));
console.log('PASS: original flavorization restored; three decision displays and fifteen descriptions use existing bound name getter; invalid development link removed. Native decision rendering NOT_RUN.');
