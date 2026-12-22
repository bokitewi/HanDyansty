'use strict';
// Source/content-contract checks only. Rendering, native AI/RNG and literary quality
// cannot be certified by this script; real settlement cases live in story_samples.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {read,parse,one}=require('./helpers/ck3_effect_harness');
const root=path.resolve(__dirname,'..');
const sources=['WJ_kaoke_duties','zz_hd_hanfl_kaoke','WJ_kaoke_military',...['learning','inquiry','local','friend','capacity','invitation'].map(x=>'WJ_yinshi_'+x)].map(x=>'events/'+x+'_events.txt');
const walk=n=>[n,...(n.children||[]).flatMap(walk)];
const defs=sources.flatMap(p=>parse(read(p)).children).filter(n=>/^(wj_kaoke_duties|hd_hanfl|WJ_yinshi)\.\d+$/.test(n.key));
assert.equal(defs.length,62);
const refs=new Set();
for(const ev of defs){
 for(const key of ['desc','title','left_portrait','right_portrait','lower_center_portrait'])assert(ev.children.filter(n=>n.key===key).length<=1,ev.key+' duplicate '+key);
 for(const n of walk(ev))if(['name','title','desc','custom_tooltip','flavor'].includes(n.key)&&n.value&&/^(WJ_yinshi|wj_kaoke_duties|hd_hanfl\.10)/.test(n.value))refs.add(n.value);
 if(ev.key.startsWith('WJ_yinshi.')||['hd_hanfl.1021','hd_hanfl.1022','hd_hanfl.1023','hd_hanfl.1024',...Array.from({length:5},(_,i)=>'hd_hanfl.'+(1025+i))].includes(ev.key))continue;
 assert(walk(ev).filter(n=>n.key==='custom_tooltip').every(n=>/^WJ_kaoke_choice_points_-?\d+_tt$/.test(n.value||'')),ev.key+' exposes non-result notes as rewards');
 assert(walk(one(ev,'immediate')).some(n=>n.key==='hd_hanfl_local_adviser_effect'));
 const ownDuty=ev.key.startsWith('wj_kaoke_duties.')||['hd_hanfl.1001','hd_hanfl.1002','hd_hanfl.1005','hd_hanfl.1006','hd_hanfl.1007','hd_hanfl.1008','hd_hanfl.1009','hd_hanfl.1010','hd_hanfl.1011'].includes(ev.key);
 assert(walk(one(ev,'right_portrait')).some(n=>n.key==='character'&&n.value===(ownDuty?'scope:wj_duty_person':ev.key==='hd_hanfl.1003'?'scope:hd_hanfl_revenge_woman':'scope:wj_event_adviser')));
 if(ownDuty)assert(walk(one(ev,'lower_center_portrait')).some(n=>n.key==='character'&&n.value===(['wj_kaoke_duties.1002','hd_hanfl.1002','hd_hanfl.1005','hd_hanfl.1007','hd_hanfl.1009','hd_hanfl.1010'].includes(ev.key)?'scope:wj_duty_other':'scope:wj_event_adviser')));
 if(ev.key==='hd_hanfl.1003')assert(walk(one(ev,'lower_center_portrait')).some(n=>n.key==='character'&&n.value==='scope:wj_event_adviser'));
 assert(walk(one(ev,'desc')).some(n=>n.key==='desc'&&n.value===ev.key+'.adviser'));
}
// Public conditions wrap internal court/cache checks; their text must exist too.
const dutyTriggers=parse(read('common/scripted_triggers/zz_hd_hanfl_triggers.txt')).children;
for(const p of ['common/scripted_triggers/zz_hd_hanfl_triggers.txt','common/scripted_effects/zz_hd_hanfl_effects.txt','common/scripted_triggers/WJ_yinshi_triggers.txt',sources[1]])for(const n of walk(parse(read(p))))if(n.key==='text'&&(n.value?.startsWith('WJ_duty_')||/^WJ_yinshi_(collation|ferry|loan|solo)_current_tt$/.test(n.value||'')))refs.add(n.value);
for(const key of ['WJ_duty_well_people_valid_trigger','WJ_duty_records_valid_trigger','WJ_duty_sponsor_valid_trigger']){const d=dutyTriggers.find(n=>n.key===key);assert.equal(d.children.length,key==='WJ_duty_sponsor_valid_trigger'?2:1);for(const c of d.children){assert.equal(c.key,'custom_tooltip');assert(one(c,'text').value.startsWith('WJ_duty_'));}}
for(const n of walk(parse(read('common/scripted_triggers/WJ_yinshi_triggers.txt'))))if(n.key==='text'&&/^WJ_yinshi_(debater|debate_break|book_recipient|book_current|book_hermit|book_window|book_exists|book_owner)/.test(n.value||''))refs.add(n.value);
for(const n of walk(parse(read('common/scripted_effects/WJ_yinshi_effects.txt'))))if(['title','name','description','custom_tooltip'].includes(n.key)&&/^WJ_yinshi[._]/.test(n.value||''))refs.add(n.value);
for(const m of parse(read('common/modifiers/WJ_yinshi_modifiers.txt')).children.filter(n=>/^WJ_yinshi_(practical_notes|deep_reading|joint_inquiry|disciple_debut)_modifier$/.test(n.key))){refs.add(m.key);refs.add(m.key+'_desc');}
for(const n of parse(read('common/customizable_localization/WJ_duty_party_names.txt')).children.flatMap(walk))if(n.key==='localization_key')refs.add(n.value);
function files(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(x=>x.isDirectory()?files(path.join(dir,x.name)):[path.join(dir,x.name)]);}
const occurrences=new Map();
for(const p of files(path.join(root,'localization/simp_chinese')).filter(p=>p.endsWith('.yml'))){
 const source=fs.readFileSync(p,'utf8');
 for(const m of source.matchAll(/^\s*([^\s:#]+):\d*\s+"((?:\\.|[^"\\])*)"/gm)){
  if(!refs.has(m[1]))continue;
  assert.equal(source.charCodeAt(0),0xfeff,'BOM: '+p);
  const a=occurrences.get(m[1])||[];a.push({file:p,text:m[2]});occurrences.set(m[1],a);
 }
}
for(const key of refs){
 const a=occurrences.get(key)||[];assert.equal(a.length,1,key+' missing/ambiguous final localization: '+a.map(x=>x.file));
 if(key==='WJ_claimant_faction_empty_hint')assert.equal(a[0].text,'','no additional gender warning when eligible');
 else assert(a[0].text.length,key+' empty');
 if(/\.(desc|adviser|[abcd])$/.test(key))assert(!/POINTS|scope:|有效立场|不额外增加压力|程序|不会重复领取/.test(a[0].text),key+' technical prose');
}
assert(!occurrences.get('hd_hanfl.1022.d')[0].text.includes('[wj_duty_sponsor.'),'an unavailable option cannot read an absent sponsor');
assert(!occurrences.get('hd_hanfl.1023.no_sponsor_desc')[0].text.includes('[wj_duty_sponsor.'));
const mods=parse(read('common/modifiers/WJ_yinshi_modifiers.txt')).children;
const accord=mods.find(n=>n.key==='WJ_yinshi_local_accord_modifier');
assert.equal(one(accord,'popular_opinion_add').value,'5');
assert(!walk(accord).some(n=>n.key==='development_growth_factor'));
for(const id of [4006,4007]){
 const ev=defs.find(n=>n.key==='WJ_yinshi.'+id);
 assert(walk(one(ev,'desc')).some(n=>n.value==='WJ_yinshi.'+id+'.distant'));
 assert(one(ev,'right_portrait').children.some(n=>n.key==='trigger'),'large portrait must require co-location');
 assert(one(ev,'lower_center_portrait').children.some(n=>n.key==='trigger'),'remote portrait must be complementary');
}
// Semantic selectors retain native/Beta Asian terrain and cultural branches.
const backgrounds=parse(read('common/event_backgrounds/01_event_backgrounds.txt')).children;
for(const [id,reference]of [[2001,'farmland'],[3003,'docks'],[3006,'farmland'],[3008,'village']]){
 const ev=defs.find(n=>n.key==='WJ_yinshi.'+id);
 assert.equal(one(one(ev,'override_background'),'reference').value,reference);
 const selector=backgrounds.find(n=>n.key===reference);assert(selector,reference);
 for(const file of walk(selector).filter(n=>n.key==='reference'&&n.value?.endsWith('.dds"')).map(n=>n.value.slice(1,-1)))assert(fs.existsSync(path.join(root,file))||fs.existsSync(path.join('E:/SteamLibrary/steamapps/common/Crusader Kings III/game',file)),file);
}
console.log('PASS: 62 event definitions, '+refs.size+' unique final Chinese references, no repeated portrait slots or duty filler, actual sustained modifier and remote scene variants. UI/content acceptance: NOT RUN.');

for(const id of ['hd_hanfl.1021','hd_hanfl.1023']){const ev=defs.find(e=>e.key===id);assert.equal(one(one(ev,'right_portrait'),'character').value,'scope:wj_duty_person');if(id!=='hd_hanfl.1021')assert.equal(one(one(ev,'lower_center_portrait'),'character').value,'scope:wj_duty_sponsor');if(id==='hd_hanfl.1022')assert.equal(one(one(ev,'lower_left_portrait'),'character').value,'scope:wj_duty_other');}console.log('PASS: real on-site actors and complementary remote sponsor slots; native scene rendering remains untested.');

const bookEvent=defs.find(n=>n.key==='WJ_yinshi.2003');
assert.equal(one(one(bookEvent,'artifact'),'target').value,'scope:wj_yinshi_fragment_book');
assert(one(bookEvent,'immediate').children.some(n=>n.key==='create_artifact'));
for(const key of ['WJ_yinshi.2003.desc','WJ_yinshi.2003.gift_received'])assert(occurrences.get(key)?.[0].text.includes('[wj_yinshi_fragment_book.GetName]'),key+' must link the actual artifact');
for(const n of walk(bookEvent).filter(n=>n.key==='set_owner'))assert.equal(n.value,'scope:wj_yinshi_book_recipient');
console.log('PASS: native artifact scene slot and guarded real-object links; option flavors and result prose present. No rendering claimed.');

for(const key of ['WJ_yinshi_book_merit_modifier','WJ_yinshi_book_learning_modifier','WJ_yinshi_book_governance_modifier'])assert(read('localization/simp_chinese/event/WJ_yinshi_events_l_simp_chinese.yml').includes(' '+key+':0'));

const bookSource=read('events/WJ_yinshi_inquiry_events.txt').split('WJ_yinshi.2003 = {')[1].split('WJ_yinshi.2004 = {')[0];assert(!bookSource.includes('WJ_yinshi_fragment_book_restore_effect'));assert(!bookSource.includes('gold >= 30'));
const partyLoc=read('localization/simp_chinese/zz_hd_hanfl_l_simp_chinese.yml');for(const k of ['a','d']){const row=partyLoc.split(/\r?\n/).find(l=>l.startsWith(' hd_hanfl.1024.'+k+'.power_tt:'));assert(row&&!/原生|规则|代码|Beta|事件力量沿/.test(row));assert(row.includes('[personal_movement_power|E]'));}

assert(walk(parse(read('common/scripted_effects/WJ_yinshi_effects.txt'))).some(n=>n.key==='scope:wj_yinshi_fragment_book'&&n.children?.some(c=>c.key==='set_owner')),'Gift summary must retain the real artifact object, not a static name');
