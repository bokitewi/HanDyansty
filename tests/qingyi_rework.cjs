'use strict';
// Production paths; fixtures supply only native activity/character primitives.
// Native rendering, calendar callbacks and RNG probabilities require a live activity.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {read,parse,one,byName,runner}=require('./helpers/ck3_effect_harness');
const dir='events/activities/WJ_qingyi_activity/';
const files=fs.readdirSync(path.join(__dirname,'..',dir)).filter(f=>f.endsWith('.txt')).map(f=>dir+f);
const walk=n=>[n,...(n.children||[]).flatMap(walk)];
const clean=n=>n.children?[n.key,n.op,n.children.map(clean)]:[n.key,n.op,n.value];
const defs=files.flatMap(f=>parse(read(f)).children).filter(n=>/^WJ_qingyi\.\d+$/.test(n.key));
assert.equal(defs.length,39);assert.equal(new Set(defs.map(n=>n.key)).size,39);
const locSources=['event/WJ_qingyi_events_l_simp_chinese.yml','mechanisms/WJ_qingyi_yuedan_l_simp_chinese.yml','mechanisms/WJ_scholars_l_simp_chinese.yml','mechanisms/WJ_merit_capacity_l_simp_chinese.yml','event/WJ_yinshi_events_l_simp_chinese.yml'];
const loc=new Map();
for(const p of locSources){const s=read('localization/simp_chinese/'+p);assert.equal(s.charCodeAt(0),0xfeff);for(const l of s.split(/\r?\n/).filter(l=>/^\s+\S+:\d*\s+"/.test(l))){const m=/^\s*([^\s:#]+):\d*\s+"((?:\\.|[^"\\])*)"\s*$/.exec(l);assert(m,'Malformed Chinese row: '+l.slice(0,100));assert(!loc.has(m[1]),'Duplicate '+m[1]);loc.set(m[1],m[2]);}}
let logs=0;
for(const ev of defs){
 assert(one(ev,'desc'),'No scene '+ev.key);
 for(const n of walk(ev))if(['title','desc','name','text','custom_tooltip','key'].includes(n.key)&&n.value?.startsWith('WJ_qingyi'))assert(loc.has(n.value),'Unresolved '+n.value);
 for(const log of walk(ev).filter(n=>n.key==='add_activity_log_entry')){
  logs++;assert.deepEqual(one(log,'show_as_tooltip').children.map(clean),one(log,'hidden_effect').children.map(clean),'Preview differs from settlement '+ev.key);
  const notifications=walk(log).filter(n=>n.key==='send_interface_toast');assert.equal(notifications.length,1,'Split participant notifications '+ev.key);
  const toast=notifications[0];assert(one(toast,'title').value.endsWith('_result'));assert(one(toast,'show_as_tooltip').children.length,'Empty reward feedback '+one(toast,'title').value);
 }
 if(['WJ_qingyi.3401','WJ_qingyi.3501'].includes(ev.key))continue;
 const options=ev.children.filter(n=>n.key==='option');assert(options.some(n=>one(n,'name').value==='WJ_qingyi_discussion_closed'),ev.key+' no invalid-context exit');
 for(const opt of options.filter(n=>one(n,'name').value!=='WJ_qingyi_discussion_closed')){
  const gate=one(opt,'trigger').children;const execution=one(opt,'if');assert.deepEqual(gate.map(clean),one(execution,'limit').children.map(clean),'Click/execute gates differ '+ev.key);
 }
}
const effects={...byName(parse(read('common/scripted_effects/WJ_qingyi_effects.txt'))),...byName(parse(read('common/scripted_effects/WJ_qingyi_yuedan_effects.txt')))};
const triggers=byName(parse(read('common/scripted_triggers/WJ_qingyi_triggers.txt')));
for(const def of [...Object.values(effects),...Object.values(triggers)])for(const n of walk(def))if(['title','text','custom_tooltip'].includes(n.key)&&n.value?.startsWith('WJ_qingyi'))assert(loc.has(n.value),'Shared display key missing: '+n.value);
const mods={...byName(parse(read('common/modifiers/WJ_yinshi_modifiers.txt'))),...byName(parse(read('common/modifiers/WJ_qingyi_modifiers.txt'))),...byName(parse(read('common/modifiers/WJ_merit_capacity_modifiers.txt')))};
for(const ev of defs)for(const n of walk(ev).filter(n=>n.key==='add_character_modifier')){const id=one(n,'modifier').value;assert(mods[id],id);assert(loc.has(id)&&loc.has(id+'_desc'),id+' lacks a readable hover');}
for(const name of ['cases','reading','speaking','correspondence'])assert(!mods['WJ_qingyi_'+name+'_modifier'].children.some(n=>n.key==='stacking'));
const values={minor_merit_gain:30,medium_merit_gain:60,miniscule_merit_gain:10,minor_prestige_gain:50,medium_prestige_gain:100,miniscule_prestige_gain:20,minor_prestige_loss:-50,miniscule_prestige_loss:-20,minor_stress_gain:10,miniscule_stress_gain:5,minor_stress_loss:-10,miniscule_stress_loss:-5};
Object.assign(values,{minor_lifestyle_xp:100,medium_lifestyle_xp:200,miniscule_lifestyle_xp:50,tiny_gold_value:10,minor_gold_value:30,minor_dread_gain:10});
values.WJ_qingyi_current_phase_value=byName(parse(read('common/script_values/WJ_qingyi_values.txt'))).WJ_qingyi_current_phase_value;
let engine;
engine=runner({effects,triggers,values,primitives:{
 is_in_list:(c,s,e)=>(s.lists?.[e.value]||[]).includes(c),
 any_attending_character:(c,s,e)=>c.people.some(x=>engine.check(e.children,x,s)),
 has_relation_friend:(c,s,e)=>(c.friends||[]).includes(engine.resolve(e.value,c,s)),
 is_tributary_of:()=>false,
 has_activity_type:(c,s,e)=>c.type===e.value,
 has_current_phase:(c,s,e)=>c.phase===e.value,
 is_participant_in_activity:(c,s,e)=>c.activity===engine.resolve(e.value,c,s),
 always:(c,s,e)=>e.value==='yes',
 has_activity_intent:(c,s,e)=>c.intent===e.value,
 opinion:(c,s,e)=>{const to=engine.resolve(one(e,'target').value,c,s),test=one(e,'value'),v=(c.initialOpinions?.get(to)||0)+(c.opinions||[]).filter(x=>x.target===to).reduce((a,x)=>a+x.value,0);return test.op==='>='?v>=Number(test.value):v===Number(test.value);},
 has_trait:(c,s,e)=>(c.traits||[]).includes(e.value),
 participant_group_type:(c,s,e)=>c.type===e.value,
 can_set_relation_friend_trigger:(c,s,e)=>engine.resolve(one(e,'CHARACTER').value,c,s)!==c&&!(c.friends||[]).includes(engine.resolve(one(e,'CHARACTER').value,c,s)),
 can_set_relation_rival_trigger:(c,s,e)=>engine.resolve(one(e,'CHARACTER').value,c,s)!==c&&!c.rival,
 can_add_hook:c=>!c.hasFavour,
 any_attending_character:(c,s,e)=>(c.people||[]).some(p=>engine.check(e.children,p,s)),
 any_character_artifact:(c,s,e)=>(c.artifacts||[]).filter(a=>a.owner===c).some(a=>engine.check(e.children,a,s)),
 has_relation_rival:(c,s,e)=>(c.rivals||[]).includes(engine.resolve(e.value,c,s)),
 has_relation_nemesis:(c,s,e)=>(c.nemeses||[]).includes(engine.resolve(e.value,c,s)),
 artifact_type:(c,s,e)=>c.type===e.value,
 rarity:(c,s,e)=>c.rarity===e.value,
 artifact_owner:(c,s,e)=>c.owner===engine.resolve(e.value,c,s),
},onEffect:(e,c,s,p)=>{
 if(e.key==='duel'){const b=e.children.filter(n=>/^\d+$/.test(n.key))[s.duelLose?1:0];engine.execute(b.children.filter(n=>!['desc','compare_modifier','min','max'].includes(n.key)),c,s,p);return true;}
 if(e.key==='send_interface_toast'){(s.notifications||=[]).push(one(e,'title').value);engine.execute(e.children.filter(n=>!['title','type','left_icon','right_icon'].includes(n.key)),c,s,p);return true;}
 if(e.key==='add_activity_log_entry'){engine.execute(e.children.filter(n=>!['key','tags','score','character','target','show_in_conclusion'].includes(n.key)),c,s,p);return true;}
 if(['change_merit','add_prestige','add_learning_lifestyle_xp','add_stewardship_lifestyle_xp','add_diplomacy_lifestyle_xp','add_intrigue_lifestyle_xp','add_stress','add_dread'].includes(e.key)){c[e.key]=(c[e.key]||0)+engine.number(e,c,s,p);return true;}
 if(e.key==='WJ_ziwang_qingyi_xp_effect'){c.qingtan=(c.qingtan||0)+engine.number(one(e,'VALUE'),c,s,p);return true;}
 if(e.key==='add_character_modifier'){(c.modifiers||=[]).push(one(e,'modifier').value);return true;}
 if(e.key==='remove_character_modifier'){c.modifiers=(c.modifiers||[]).filter(m=>m!==e.value);return true;}
 if(e.key==='add_opinion'){(c.opinions||=[]).push({target:engine.resolve(one(e,'target').value,c,s),value:Number(one(e,'opinion').value)});return true;}
 if(e.key==='every_attending_character'){for(const person of s.activity.people||[]){if(engine.check(e.children.find(n=>n.key==='limit')?.children||[],person,s,p))engine.execute(e.children.filter(n=>!['limit','custom'].includes(n.key)),person,s,p);}return true;}
 if(e.key==='random'){if(s.takeRisk)engine.execute(e.children.filter(n=>n.key!=='chance'),c,s,p);return true;}
 if(e.key==='set_relation_friend'){const other=engine.resolve(one(e,'target').value,c,s);(c.friends||=[]).push(other);(other.friends||=[]).push(c);(c.relations||=[]).push(e.key);return true;}
 if(e.key==='add_hook'){c.hasFavour=true;(c.relations||=[]).push(e.key);return true;}
 if(['set_relation_rival','reveal_to'].includes(e.key)){(c.relations||=[]).push(e.key);return true;}
 if(['random_attending_character','ordered_attending_character','random_character_artifact'].includes(e.key)){
  let list=(e.key==='random_character_artifact'?(c.artifacts||[]).filter(a=>a.owner===c):(c.people||[])).filter(p=>engine.check(e.children.find(n=>n.key==='limit')?.children||[],p,s));
  const order=e.children.find(n=>n.key==='order_by');if(order)list.sort((a,b)=>(b[order.value]||0)-(a[order.value]||0));
  if(list[0])engine.execute(e.children.filter(n=>!['limit','weight','order_by','position','max','check_range_bounds'].includes(n.key)),list[0],s,p);return true;
 }
 if(e.key==='remove_short_term_gold'){c.gold-=engine.number(e,c,s,p);return true;}
 if(e.key==='stress_impact'){c.add_stress=(c.add_stress||0)+5;return true;}
 if(e.key==='change_influence'){c.influence=(c.influence||0)+engine.number(e,c,s,p);return true;}
 if(e.key==='add_gold'){c.gold=(c.gold||0)+engine.number(e,c,s,p);return true;}
 if(e.key==='pay_short_term_gold'){const n=engine.number(one(e,'gold'),c,s,p),to=engine.resolve(one(e,'target').value,c,s,p);c.gold-=n;to.gold+=n;return true;}
 if(e.key==='remove_relation_rival'){const other=engine.resolve(e.value,c,s,p);c.rivals=(c.rivals||[]).filter(x=>x!==other);other.rivals=(other.rivals||[]).filter(x=>x!==c);return true;}
 if(e.key==='set_owner'){c.owner=engine.resolve(e.value,c,s,p);return true;}
 if(e.key==='remove_from_activity'){delete c.activity;s.activity.people=(s.activity.people||[]).filter(x=>x!==c);return true;}
 // Existing shared duty wrapper owns native power updates; this fixture models its public API only.
 if(e.key==='WJ_duty_party_power_gain_effect'){const n=engine.number(one(e,'VALUE'),c,s,p);assert.equal(n,20);c.power=(c.power||0)+n;return true;}
 return false;
}});
function scene(){const activity={type:'activity_wj_qingyi',vars:{}};const root={is_alive:true,is_ai:false,gold:100,activity,vars:{wj_qingyi_session_xp_eligible:true,wj_qingyi_session_event_xp:0}};const partner={is_alive:true,is_ai:true,gold:100,learning:15,activity,vars:{}};activity.people=[root,partner];activity.activity_host=root;return {activity,root,host:root,wj_qingyi_partner:partner,wj_qingyi_phase_at_open:0};}
function guestScene(){const s=scene();s.host={is_alive:true,is_ai:true,learning:5,activity:s.activity,vars:{}};s.activity.activity_host=s.host;s.activity.people.push(s.host);return s;}
const event=id=>defs.find(n=>n.key==='WJ_qingyi.'+id);
const option=(ev,suffix)=>ev.children.find(n=>n.key==='option'&&one(n,'name').value===ev.key+'.'+suffix);
function play(id,suffix,s){const opt=option(event(id),suffix);assert(engine.check(one(opt,'trigger').children,s.root,s),id+'.'+suffix+' unexpectedly unavailable');engine.execute([one(opt,'if')],s.root,s);return opt;}
function descriptions(n,c,s){
 if(n.key==='desc'&&!n.children)return [n.value];
 if(n.key==='triggered_desc'){if(!engine.check(one(n,'trigger').children,c,s))return [];return n.children.filter(x=>x.key!=='trigger').flatMap(x=>descriptions(x,c,s));}
 if(n.key==='first_valid'){for(const child of n.children){const a=descriptions(child,c,s);if(a.length)return a;}return [];}
 return (n.children||[]).flatMap(x=>descriptions(x,c,s));
}
for(const [id,guest]of [['1001',false],['1011',false],['2007',true],['2009',true]]){const s=guest?guestScene():scene();delete s.wj_qingyi_partner;assert.deepEqual(descriptions(one(event(id),'desc'),s.root,s),['WJ_qingyi_conversation_unavailable_desc']);}
for(let i=1;i<=8;i++)assert(!option(event('3101'),'c'+i).children.some(n=>n.key==='show_as_unavailable'),'Absent/eliminated nominees must not render names in grey slots');
let outcomes=0;
for(const ev of defs)for(const log of walk(ev).filter(n=>n.key==='add_activity_log_entry'))for(const takeRisk of [false,true]){
 const s=scene();s.takeRisk=takeRisk;s.root.gold=100;s.wj_qingyi_partner.gold=100;s.wj_qingyi_luminary=s.wj_qingyi_partner;
 s.wj_qingyi_ally={is_alive:true,activity:s.activity,vars:{}};
 s.wj_qingyi_junior={is_alive:true,activity:s.activity,vars:{}};
 s.wj_qingyi_trade_book={type:'journal',rarity:'common',artifact_durability:30,owner:s.wj_qingyi_partner};
 s.wj_qingyi_subject={is_alive:true,vars:{}};s.wj_qingyi_secret={};s.wj_qingyi_opening_guest=s.wj_qingyi_partner;
 s.activity.people=[s.root,s.wj_qingyi_partner];s.activity['special_guest:ming_shi']=s.wj_qingyi_partner;engine.execute(one(log,'hidden_effect').children,s.activity,s);outcomes++;
}
assert.equal(outcomes,logs*2);
// Beneficiaries, actual transfers and losses are checked through complete choice paths.
{
 const s=scene();play('1003','b',s);assert.equal(s.wj_qingyi_partner.add_prestige,75);assert.equal(s.root.add_prestige,undefined);assert.equal(s.root.add_stewardship_lifestyle_xp,150);
}
{
 const s=scene();play('1007','b',s);assert.equal(s.root.gold,80);assert.equal(s.wj_qingyi_partner.gold,120);assert.equal(s.wj_qingyi_partner.add_learning_lifestyle_xp,200);assert.equal(s.root.add_learning_lifestyle_xp,undefined);
}
for(const rapport of [0,25]){
 const s=scene();s.wj_qingyi_partner.initialOpinions=new Map([[s.root,rapport]]);play('1007','a',s);
 assert.equal((s.root.friends||[]).includes(s.wj_qingyi_partner),rapport>=20);assert.equal(s.notifications.length,1);
 assert.equal(s.notifications[0],rapport>=20?'WJ_qingyi_log_1007_a_friend_result':'WJ_qingyi_log_1007_a_contact_result');
}
for(const existing of [false,true]){
 const s=scene();s.root.hasFavour=existing;play('1009','a',s);assert.equal(s.root.add_prestige,-50);assert.equal(s.notifications.length,1);assert.equal(s.root.hasFavour,true);
 assert.equal(s.notifications[0],existing?'WJ_qingyi_log_1009_a_gratitude_result':'WJ_qingyi_log_1009_a_favour_result');
}
{
 const s=guestScene();s.wj_qingyi_junior={is_alive:true,activity:s.activity,vars:{}};play('2004','b',s);assert.equal(s.wj_qingyi_junior.add_prestige,100);assert.equal(s.root.add_prestige,undefined);
}
for(const won of [true,false]){
 const s=guestScene(),opt=option(event('2006'),'a');assert(engine.check(one(opt,'trigger').children,s.root,s));
 const branches=one(one(opt,'if'),'duel').children.filter(n=>n.key==='50');engine.execute(branches[won?0:1].children.filter(n=>!['compare_modifier','min','desc'].includes(n.key)),s.root,s);
 assert.equal(s.root.gold,won?120:80);assert.equal(s.wj_qingyi_partner.gold,won?80:120);assert.equal(s.root.gold+s.wj_qingyi_partner.gold,200,'Wager mints money');
}
{
 const s=guestScene();s.root.gold=0;assert(!engine.check(one(option(event('2006'),'a'),'trigger').children,s.root,s));assert(engine.check(one(option(event('2006'),'b'),'trigger').children,s.root,s));
}
for(const apologise of [true,false]){
 const s=guestScene(),other=s.wj_qingyi_partner;s.root.rivals=[other];other.rivals=[s.root];engine.execute(one(event('2007'),'immediate').children,s.root,s);
 play('2007',apologise?'a':'b',s);assert.equal(s.root.rivals.includes(other),!apologise);assert.equal(other.rivals.includes(s.root),!apologise);
 if(apologise){assert.equal(s.root.add_prestige,-75);engine.execute([one(option(event('2007'),'a'),'if')],s.root,s);assert.equal(s.root.add_prestige,-75,'An already settled rivalry charges again');}
 else {assert.equal(s.root.gold,80);assert.equal(other.gold,120);}
}
{
 const s=guestScene(),other=s.wj_qingyi_partner;other.learning=15;const book={type:'journal',rarity:'common',artifact_durability:30,owner:other};other.artifacts=[book];
 engine.execute(one(event('2009'),'immediate').children,s.root,s);assert.strictEqual(s.wj_qingyi_trade_book,book);
 play('2009','b',s);assert.strictEqual(book.owner,s.root);assert.equal(s.root.gold,50);assert.equal(other.gold,150);assert.strictEqual(other.artifacts[0],book);
 engine.execute([one(option(event('2009'),'b'),'if')],s.root,s);assert.equal(s.root.gold,50,'Sold book charged twice');
}
for(const failure of ['no_book','new_owner','destroyed','no_money']){
 const s=guestScene(),other=s.wj_qingyi_partner,book={type:'journal',rarity:'common',artifact_durability:30,owner:other};other.artifacts=failure==='no_book'?[]:[book];
 engine.execute(one(event('2009'),'immediate').children,s.root,s);
 if(failure==='new_owner')book.owner=s.host;if(failure==='destroyed')book.artifact_durability=0;if(failure==='no_money')s.root.gold=0;
 const opt=option(event('2009'),'b');assert(!engine.check(one(opt,'trigger').children,s.root,s));const cash=s.root.gold;engine.execute([one(opt,'if')],s.root,s);assert.equal(s.root.gold,cash);assert(engine.check(one(option(event('2009'),'a'),'trigger').children,s.root,s),'Optional book blocks ordinary study');
}
{
 const s=guestScene();s.root.vars.wj_qingyi_qingtan_xp_year_lock=true;play('2012','c',s);assert.equal(s.root.activity,undefined);assert(!s.activity.people.includes(s.root));
 assert.equal(s.root.vars.wj_qingyi_session_xp_eligible,undefined);assert.equal(s.root.vars.wj_qingyi_session_event_xp,undefined);assert.equal(s.root.vars.wj_qingyi_qingtan_xp_year_lock,true);
 engine.run('WJ_qingyi_disburse_rewards_effect',s.host,s);assert.equal(s.root.change_merit,undefined,'Departed guest received completion award');
}
{
 const s=scene();s.root.gold=0;const opt=option(event('4102'),'a');assert(!engine.check(one(opt,'trigger').children,s.root,s));assert(engine.check(one(option(event('4102'),'b'),'trigger').children,s.root,s));
}
{
 const s=scene();assert(!engine.check(triggers.WJ_qingyi_has_party_trigger.children,s.root,s),'No party must stay unaligned');
 const same={type:'expansion_movement'},other={type:'conservative_movement'};s.root['top_participant_group:dynastic_cycle']=same;
 const ally={is_alive:true,activity:s.activity,vars:{},'top_participant_group:dynastic_cycle':same};s.wj_qingyi_ally=ally;
 const rival=s.wj_qingyi_partner;rival['top_participant_group:dynastic_cycle']=other;s.activity.people=[s.root,ally,rival];
 const a=one(walk(option(event('1011'),'a')).find(n=>n.key==='add_activity_log_entry'),'hidden_effect');engine.execute(a.children,s.activity,s);
 assert(ally.opinions.some(n=>n.value===25));assert(rival.opinions.some(n=>n.value===-25));assert.equal(s.root.power,20);
}
for(const invalidated of [false,true]){
 const s=scene(),own={type:'expansion_movement'},other={type:'conservative_movement'};s.root['top_participant_group:dynastic_cycle']=own;s.wj_qingyi_partner['top_participant_group:dynastic_cycle']=other;
 const ally={is_alive:true,activity:s.activity,vars:{},'top_participant_group:dynastic_cycle':own};s.activity.people.push(ally);engine.execute(one(event('1011'),'immediate').children,s.root,s);
 assert.strictEqual(s.wj_qingyi_ally,ally);assert(s.wj_qingyi_partner!==ally);
 if(invalidated){ally['top_participant_group:dynastic_cycle']=other;assert(!engine.check(one(option(event('1011'),'b'),'trigger').children,s.root,s));engine.execute([one(option(event('1011'),'b'),'if')],s.root,s);assert.equal(s.root.change_merit,undefined);}
 else {play('1011','b',s);assert.equal(s.root.change_merit,60);assert.equal(s.wj_qingyi_partner.add_prestige,100);assert(ally.opinions.some(n=>n.value===-20));assert.equal(s.root.power,undefined);}
}
for(const broken of ['none','dead','left']){
 const s=scene();if(broken==='none')delete s.wj_qingyi_partner;else if(broken==='dead')s.wj_qingyi_partner.is_alive=false;else delete s.wj_qingyi_partner.activity;
 const opt=option(event('1001'),'b');assert(!engine.check(one(opt,'trigger').children,s.root,s));engine.execute([one(opt,'if')],s.root,s);assert.equal(s.root.change_merit,undefined);assert.equal(s.root.modifiers,undefined);
 const exit=event('1001').children.find(n=>n.key==='option'&&one(n,'name').value==='WJ_qingyi_discussion_closed');assert(engine.check(one(exit,'trigger').children,s.root,s));
}
{const s=scene();s.host={is_alive:false};assert(!engine.check(triggers.WJ_qingyi_discussion_current_trigger.children,s.root,s),'A dead host invalidates an open discussion');}
{
 const s=scene(),ev=event('1001'),opt=option(ev,'b');assert(engine.check(one(opt,'trigger').children,s.root,s));
 engine.execute([one(opt,'if')],s.root,s);
 assert.equal(s.root.change_merit,60,'Preview/toast must not award a second time');assert.equal(s.root.add_stress,15);assert.deepEqual(s.root.modifiers,['WJ_qingyi_cases_modifier']);assert.equal(s.notifications.length,1);
}
for(const [fx,ai,want]of [['WJ_qingyi_host_reward_effect',false,120],['WJ_qingyi_guest_reward_effect',false,60],['WJ_qingyi_host_reward_effect',true,360],['WJ_qingyi_guest_reward_effect',true,180]]){const s=scene();s.root.is_ai=ai;engine.run(fx,s.root,s);assert.equal(s.root.change_merit,want);assert.equal(s.notifications.length,1);}
{
 const s=scene();s.activity.activity_host=s.host;s.activity.vars.wj_yd_active=true;s.activity.vars.wj_yd_vote_round=1;
 const target={is_alive:true,vars:{wj_yd_host:s.host,wj_yd_round:1,wj_yd_bonus:0}};s.wj_yd_target=target;s.root.vars.wj_yd_voted_for=target;
 assert(engine.check(triggers.WJ_qingyi_canvass_current_trigger.children,s.root,s));engine.run('WJ_qingyi_yuedan_canvass_add_effect',s.root,s,{VOTES:2});assert.equal(target.vars.wj_yd_bonus,2);
 s.activity.vars.wj_yd_vote_round=2;assert(!engine.check(triggers.WJ_qingyi_canvass_current_trigger.children,s.root,s));engine.run('WJ_qingyi_yuedan_canvass_add_effect',s.root,s,{VOTES:3});assert.equal(target.vars.wj_yd_bonus,2);
 s.activity.vars.wj_yd_done=true;assert(!engine.check(triggers.WJ_qingyi_canvass_current_trigger.children,s.root,s));
}
{
 const s=scene();s.activity.phase='qingyi_phase_pinren';s.activity.vars.wj_yd_active=true;s.activity.vars.wj_yd_vote_round=1;
 const target={is_alive:true,vars:{wj_yd_host:s.host,wj_yd_round:1,wj_yd_bonus:0}};s.root.vars.wj_yd_voted_for=target;
 engine.execute(one(event('3102'),'immediate').children,s.root,s);assert.equal(s.wj_qingyi_phase_at_open,2);assert(engine.check(triggers.WJ_qingyi_canvass_current_trigger.children,s.root,s));
 s.activity.phase='qingyi_phase_dingping';s.activity.vars.wj_yd_vote_round=2;target.vars.wj_yd_round=2;
 assert(engine.check(triggers.WJ_qingyi_yuedan_live_candidate_trigger.children,target,s),'Candidate should still be valid in the new round');
 assert(!engine.check(triggers.WJ_qingyi_canvass_current_trigger.children,s.root,s),'A valid advancing candidate must not revive an old window');
 engine.run('WJ_qingyi_yuedan_canvass_add_effect',s.root,s,{VOTES:3});assert.equal(target.vars.wj_yd_bonus,0);
}
{
 const s=scene();s.activity.activity_host=s.host;s.activity.vars.wj_yd_active=true;s.activity.vars.wj_yd_vote_round=1;
 s.wj_qingyi_subject={is_alive:true,vars:{wj_yd_host:s.host,wj_yd_round:1,wj_yd_bonus:0}};
 const opt=option(event('1005'),'c');assert(engine.check(one(opt,'trigger').children,s.root,s));
 s.activity.vars.wj_yd_done=true;assert(!engine.check(one(opt,'trigger').children,s.root,s));engine.execute([one(opt,'if')],s.root,s);assert.equal(s.wj_qingyi_subject.vars.wj_yd_bonus,0);
}
const activity=byName(parse(read('common/activities/activity_types/WJ_qingyi_activity.txt'))).activity_wj_qingyi;
assert(walk(one(activity,'on_complete')).some(n=>n.key==='NOT'&&walk(n).some(x=>x.key==='has_variable'&&x.value==='wj_qingyi_rewards_disbursed')));
assert(!walk(one(activity,'on_invalidated')).some(n=>/reward|award/.test(n.key)));
for(const name of ['mingli','huitong','jingyi']){const def=byName(parse(read('common/modifiers/WJ_merit_capacity_modifiers.txt')))['WJ_qingyi_'+name+'_capacity_modifier'];assert.equal(one(def,'character_max_merit_level_add').value,'1');}
function actual(n){return n.key==='show_as_tooltip'?[]:[n,...(n.children||[]).flatMap(actual)];}
const meritSites=[...defs.filter(n=>!['WJ_qingyi.3102','WJ_qingyi.3401','WJ_qingyi.3501'].includes(n.key)),...Object.values(effects)].flatMap(actual).filter(n=>n.key==='change_merit'&&!n.value?.startsWith('-'));
assert.equal(meritSites.length,17);for(const n of meritSites)assert.equal(one(n,'multiply').value,'2');
console.log('PASS: 39 windows, '+logs+' result logs / '+outcomes+' outcome fixtures; unique Chinese, identical preview/settlement, one visible notification, 17 positive merit sites x2 once, unaligned/same/opposing party, absent/dead/departed actors and stale vote rounds. Native activity/rendering: NOT RUN.');

module.exports={engine,scene,guestScene,event,option,play};

{
 const xp='"has_trait_xp(WJ_qingtan_trait)"';
 const effects=byName(parse(read('common/scripted_effects/WJ_mingshi_effects.txt')));
 const career=runner({effects,values:{[xp]:c=>c.xp.WJ_qingtan_trait||0},primitives:{
  WJ_mufu_member_valid:c=>c.mufu,
  WJ_mingshi_current_office:c=>c.mufu,
  has_trait:(c,_,n)=>c.traits.has(n.value),
 },onEffect(n,c,s,p){
  if(n.key==='add_character_flag')c.flags.push(n.value);
  else if(n.key==='add_trait')c.traits.add(n.value);
  else if(n.key==='remove_trait')c.traits.delete(n.value);
  else if(n.key==='add_trait_xp'){
   const trait=one(n,'trait').value;
   c.xp[trait]=(c.xp[trait]||0)+career.number(one(n,'value'),c,s,p);
  }else return false;
  return true;
 }});
 const c={governmentFlags:['government_is_celestial'],flags:[],traits:new Set(),mufu:false,xp:{}};
 career.run('WJ_qingyi_record_experience',c,{}, {VALUE:25});
 career.run('WJ_ziwang_qingyi_xp_effect',c,{}, {VALUE:10});
 assert(c.traits.has('WJ_qingtan_trait'));assert(!c.traits.has('WJ_mingshi_trait'));
 assert.equal(c.xp.WJ_qingtan_trait,28);
 c.mufu=true;
 career.run('WJ_mingshi_on_formal_office',c);
 career.run('WJ_mingshi_on_formal_office',c);
 assert(!c.traits.has('WJ_qingtan_trait'));assert(c.traits.has('WJ_mingshi_trait'));
 assert.equal(c.xp.WJ_mingshi_trait,28);
 c.mufu=false;
 career.run('WJ_qingyi_record_experience',c,{}, {VALUE:2});
 assert.equal(c.xp.WJ_mingshi_trait,30);
 console.log('PASS: first formal office transfers stored discourse once and career experience survives leaving office.');
}
