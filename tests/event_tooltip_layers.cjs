'use strict';
// Static description-boundary checks plus existing production-path regressions.
// Unlike the former settlement-only checks, these fail if toast previews can
// escape into option previews. Native rendering still requires live verification.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {read,parse,one}=require('./helpers/ck3_effect_harness');
const dir='events/activities/WJ_qingyi_activity/';
const files=fs.readdirSync(path.join(__dirname,'..',dir)).filter(p=>p.endsWith('.txt')).map(p=>dir+p).concat(['common/scripted_effects/WJ_qingyi_effects.txt','common/scripted_effects/WJ_qingyi_yuedan_effects.txt']);
function walk(n,anc=[]){return [{n,anc},...(n.children||[]).flatMap(c=>walk(c,[...anc,n]))];}
function visible(n){if(n.key==='hidden_effect')return [];return [n,...(n.children||[]).flatMap(visible)];}
function count(n,key,value){return visible(n).filter(c=>c.key===key&&(value===undefined||c.value===value)).length;}
let qingyi=0;
const defs=files.flatMap(p=>parse(read(p)).children);
for(const root of defs)for(const {n,anc}of walk(root))if(n.key==='send_interface_toast'&&n.children.some(c=>c.key==='show_as_tooltip')){assert(anc.some(c=>c.key==='hidden_effect'),root.key+' result leaks into caller preview');assert(visible(n).some(c=>c.key==='show_as_tooltip'));qingyi++;}
assert.equal(qingyi,143,'Review newly added result notifications instead of silently ignoring them');
const ev=defs.find(n=>n.key==='WJ_qingyi.1009');
for(const suffix of ['a_favour','a_gratitude','c']){
 const log=walk(ev).map(x=>x.n).find(n=>n.key==='add_activity_log_entry'&&one(n,'key').value==='WJ_qingyi_log_1009_'+suffix);assert(log,suffix);
 const full=one(log,'show_as_tooltip');
 for(const key of ['add_prestige','add_stress','add_opinion','add_hook'])assert.equal(count(log,key),count(full,key),'1009 '+suffix+' duplicate '+key);
 const toast=walk(log).map(x=>x.n).find(n=>n.key==='send_interface_toast');assert(visible(toast).some(n=>n.key==='show_as_tooltip'),'Result itself lost core content');
}
const s=parse(read('events/WJ_yinshi_local_events.txt')).children.find(n=>n.key==='WJ_yinshi.3004');
const opts=s.children.filter(n=>n.key==='option'&&one(n,'name').value!=='WJ_yinshi_scene_close');
for(const opt of opts){assert.equal(one(opt,'show_unlock_reason').value,'no','A common hermit prerequisite is not a special trait option');assert(!opt.children.some(n=>n.key==='trait'));}
assert.equal(count(opts[0],'change_merit','225'),1);assert.equal(count(opts[0],'add_prestige','125'),1);assert.equal(count(opts[0],'add_diplomacy_lifestyle_xp','300'),1);
assert.equal(count(opts[2],'change_merit','300'),1);assert.equal(count(opts[2],'remove_short_term_gold','40'),1);assert.equal(count(opts[2],'add_stress','-15'),1);assert.equal(count(opts[2],'add_county_modifier'),1);
let sampleToasts=0;
for(const {n,anc}of walk(s))if(n.key==='send_interface_toast'&&n.children.some(c=>c.key==='show_as_tooltip')){assert(anc.some(c=>c.key==='hidden_effect'));const core=one(n,'show_as_tooltip');assert(core.children.length>=1&&core.children.length<=2,'Result must retain one or two core consequences');assert(visible(core).some(c=>['change_merit','add_prestige','add_stress','add_county_modifier'].includes(c.key)));sampleToasts++;}
assert.equal(sampleToasts,4);
console.log('PASS: 143 Qingyi notifications isolated from caller previews; 1009 hook/cost/stress/opinion displayed once; hermit3004 retains 4 compact result layers and 3 ordinary option reasons hidden. Native tooltip and icon rendering: NOT RUN.');

// 1001 is the only newly compacted story in this batch. Full choice details stay
// visible once, while each independent result exposes exactly two core effects.
{
 const sample=parse(read('events/WJ_yinshi_learning_events.txt')).children.find(n=>n.key==='WJ_yinshi.1001');
 const expected={
 'WJ_yinshi.1001.a.result':['add_learning_lifestyle_xp','add_learning_skill'],
 'WJ_yinshi.1001.b.success':['change_merit','add_learning_skill'],
 'WJ_yinshi.1001.b.failure':['add_prestige','add_stress'],
 'WJ_yinshi.1001.c.result':['add_courtier','change_merit']};
 let notices=0;
 for(const {n,anc}of walk(sample))if(n.key==='send_interface_toast'){
  const title=one(n,'title').value;assert(expected[title]);assert(anc.some(n=>n.key==='hidden_effect'),'1001 result leaks into option');
  const core=one(n,'show_as_tooltip');assert.equal(core.children.length,2);
  const displayed=visible(core).filter(n=>/^(add_|change_|pay_|remove_)/.test(n.key)).map(n=>n.key);assert.deepEqual(displayed,expected[title]);notices++;
 }
 assert.equal(notices,4);
 const option=k=>sample.children.find(n=>n.key==='option'&&one(n,'name').value===sample.key+'.'+k);
 assert.equal(count(option('b'),'remove_short_term_gold','20'),2); // mutually exclusive success/failure, one per branch
 assert.equal(count(option('b'),'pay_short_term_gold'),2);
 assert.equal(count(option('b'),'add_learning_lifestyle_xp','350'),1);
 assert.equal(count(option('c'),'add_courtier'),1);assert.equal(count(option('c'),'pay_short_term_gold'),1);assert.equal(count(option('c'),'add_learning_lifestyle_xp','400'),1);
 for(const k of ['a','b','c'])assert.equal(one(option(k),'show_unlock_reason').value,'no');
 assert.equal(sample.children.filter(n=>n.key==='option'&&one(n,'name').value!=='WJ_yinshi_scene_close').length,3);assert(!option('c').children.some(n=>n.key==='trait'));assert.equal(one(one(option('c'),'trigger'),'gold').value,'80');
 console.log('PASS: 1001 three choices / four results retain exactly two core consequences; merged study/recruitment previews appear once, 80-gold ruler gate retained. Native rendering: NOT RUN.');
}

// All current duty/hermit result paths use the same compact, isolated layers.
{
 const sources=['events/WJ_kaoke_duties_events.txt','events/zz_hd_hanfl_kaoke_events.txt','events/WJ_kaoke_military_events.txt',...['learning','inquiry','local','friend','capacity','invitation'].map(k=>'events/WJ_yinshi_'+k+'_events.txt'),'common/scripted_effects/WJ_yinshi_effects.txt','common/scripted_effects/zz_hd_hanfl_effects.txt'];let compact=0;
 for(const file of sources)for(const {n,anc}of walk(parse(read(file))))if(n.key==='send_interface_toast'){
  const body=n.children.filter(c=>!['title','type','left_icon','right_icon','hidden_effect'].includes(c.key));
  if(!body.length)continue;
  assert(body.every(c=>['show_as_tooltip','custom_tooltip'].includes(c.key)),file+' unabridged settlement in result');
  assert(anc.some(n=>n.key==='hidden_effect'),file+' result leaks into preview');
  const summary=n.children.find(c=>c.key==='show_as_tooltip');if(summary)assert(summary.children.length<=2,file+' result has more than two core effects');compact++;
 }
 console.log('PASS: '+compact+' scoped duty/hermit result descriptions are isolated and compact; no settlement packet printed in a toast. Native rendering: NOT RUN.');
}

// Recruitment must settle once; preview and compact result are read-only layers.
{
 const school=parse(read('events/WJ_yinshi_local_events.txt')).children.find(n=>n.key==='WJ_yinshi.3007');
 const executing=n=>n.key==='show_as_tooltip'?[]:[n,...(n.children||[]).flatMap(executing)];
 for(const suffix of ['c','d']){
  const opt=school.children.find(n=>n.key==='option'&&one(n,'name').value===school.key+'.'+suffix);
  assert.equal(walk(opt).filter(x=>x.n.key==='is_ruler'&&x.n.value==='yes').length,2,'Gate both selection and execution');
  const actual=executing(opt);assert.equal(actual.filter(n=>n.key==='add_courtier').length,1);
  assert(actual.findIndex(n=>n.key==='save_scope_as'&&n.value==='wj_duty_recruited')<actual.findIndex(n=>n.key==='WJ_duty_people_finish_effect'),'Keep the same recruit through cleanup');
  assert.equal(one(opt,'show_unlock_reason').value,'no');
 }
 for(const id of ['WJ_yinshi.1002','WJ_yinshi.1005']){
  const ev=parse(read('events/WJ_yinshi_learning_events.txt')).children.find(n=>n.key===id);
  const opt=ev.children.find(n=>n.key==='option'&&one(n,'name').value===id+'.c');
  assert.equal(walk(opt).filter(x=>x.n.key==='text'&&x.n.value==='WJ_yinshi_correspondent_current_tt').length,2);
 }
 console.log('PASS: 3007 keeps and recruits the same learner once; both ruler gates retained; two optional-correspondent choices use guarded public requirements. Native recruitment/rendering: NOT RUN.');
}
