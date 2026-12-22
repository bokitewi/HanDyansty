'use strict';
// Execute production choices. Native RNG, resources and relationship primitives
// are fixtures; this is not a CK3 rendering/load test.
const assert=require('node:assert/strict');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=p=>byName(parse(read(p))),walk=n=>[n,...(n.children||[]).flatMap(walk)];
const events=Object.assign({},...['learning','inquiry','local','friend','capacity'].map(k=>defs('events/WJ_yinshi_'+k+'_events.txt')));
const effects=defs('common/scripted_effects/WJ_yinshi_effects.txt');
const triggers={...defs('common/scripted_triggers/WJ_yinshi_triggers.txt'),...defs('common/scripted_triggers/hd_party_triggers.txt')};
const values=defs('common/script_values/WJ_yinshi_values.txt');
const opt=(n,k)=>n.children?.find(x=>x.key===k);
const skip=new Set(['name','trigger','show_as_unavailable','show_unlock_reason','ai_chance','trait','flavor']);
const old=new Set([1001,1004,2003,2007,3003,3007,4004]);
const ids=Object.keys(events).filter(id=>/^WJ_yinshi\.\d+$/.test(id)&&!old.has(Number(id.split('.')[1])));
assert.equal(ids.length,28);
let plan=[],cursor=0,notices=[],engine;
class NeedDie extends Error{constructor(branches){super('die');this.branches=branches;}}
engine=runner({effects,triggers,values,primitives:{
 always:(c,s,n,p)=>engine.resolve(n.value,c,s,p),
 has_trait:(c,s,n)=>c.traits.includes(n.value),
 is_alive:(c,s,n)=>c.is_alive===(n.value==='yes'),
 has_county_modifier:(c,s,n)=>(c.mods||[]).some(x=>x.id===n.value),
 number_of_personality_traits:(c)=>c.traits.filter(t=>['patient','diligent','content','humble','calm','temperate'].includes(t)).length,
 num_of_personality_traits:()=>0,
 can_set_relation_friend_trigger:(c)=>!c.alreadyFriend,
},onEffect(n,c,s,p){
 if(n.key==='add_gold'){c.gold+=engine.number(n,c,s,p);return true;}
 if(n.key==='random_list'){
 const choices=n.children.filter(x=>/^\d+$/.test(x.key));
 const index=plan[cursor++];if(index===undefined)throw new NeedDie(choices.map((_,i)=>i).filter(i=>!opt(choices[i],'trigger')||engine.check(opt(choices[i],'trigger').children,c,s,p)));
 assert(choices[index]);engine.execute(choices[index].children.filter(x=>!['modifier','desc','trigger'].includes(x.key)),c,s,p);return true;}
 if(n.key==='send_interface_toast'){assert(!walk(n).some(x=>['duel','random_list'].includes(x.key)));notices.push({recipient:c,title:one(n,'title').value,rows:opt(n,'show_as_tooltip')?.children.length||0});engine.execute(n.children.filter(x=>!['type','title','left_icon','right_icon'].includes(x.key)),c,s,p);return true;}
 if(n.key==='add_character_flag'){c.flags.push(one(n,'flag').value);return true;}
 if(n.key==='add_trait'){assert(!c.traits.includes(n.value),'duplicate trait');c.traits.push(n.value);return true;}
 if(n.key==='set_relation_friend'){assert(!c.alreadyFriend);c.alreadyFriend=true;const target=engine.resolve(one(n,'target').value,c,s,p);target.alreadyFriend=true;return true;}
 if(n.key==='add_character_modifier'){c.mods.push({id:one(n,'modifier').value,years:Number(n.children.find(x=>x.key==='years')?.value||0)});return true;}
 if(n.key==='remove_county_modifier'){c.mods=c.mods.filter(x=>x.id!==n.value);return true;}
 // Native nonstacking expiry extension, per common/modifiers/_modifiers.info.
 if(n.key==='add_county_modifier'){const id=one(n,'modifier').value,years=Number(one(n,'years').value),existing=c.mods.find(x=>x.id===id);if(existing)existing.years=Math.max(existing.years,years);else c.mods.push({id,years});return true;}
 if(n.key==='pay_short_term_gold'){const v=engine.number(one(n,'gold'),c,s,p),target=engine.resolve(one(n,'target').value,c,s,p);c.gold-=v;target.gold+=v;return true;}
 if(n.key==='remove_short_term_gold'){c.gold-=engine.number(n,c,s,p);return true;}
 if(n.key==='add_opinion'){c.opinions.push({target:engine.resolve(one(n,'target').value,c,s,p),value:Number(one(n,'opinion').value)});return true;}
 if(/^(change_merit|add_stress|add_(learning|diplomacy|stewardship)_lifestyle_xp|add_(learning|stewardship)_skill|add_prestige)$/.test(n.key)){c[n.key]=(c[n.key]||0)+engine.number(n,c,s,p);return true;}
 return false;
}});
function context(){const c={is_alive:true,is_adult:true,is_ai:false,is_imprisoned:false,is_incapable:false,learning:15,stewardship:15,diplomacy:15,traits:['WJ_yangwang_trait'],gold:1000,flags:[],vars:{},mods:[],opinions:[]};const friend={...c,traits:[],vars:{},flags:[],mods:[],opinions:[],gold:100};const county={mods:[],vars:{}};c.location={county};return {c,friend,county,s:{root:c,wj_yinshi_subject:c,wj_yinshi_friend:friend,wj_yinshi_scene_county:county}};}
function run(id,i,dice=[],mutate=()=>{}){const x=context(),o=events[id].children.filter(n=>n.key==='option')[i];const t=opt(o,'trait');if(t)x.c.traits.push(t.value);mutate(x);notices=[];plan=dice;cursor=0;engine.execute(o.children.filter(n=>!skip.has(n.key)),x.c,x.s);return {...x,notices:[...notices]};}
{
 const resignation=effects.WJ_yinshi_resign_effect.children;
 const chancellorIndex=resignation.findIndex(n=>n.key==='if'&&n.children.some(c=>c.key==='WJ_cx_abolish'));
 assert(chancellorIndex>=0&&chancellorIndex<resignation.findIndex(n=>n.key==='every_liege_or_above'));
 const removal=runner({primitives:{has_title:(c,s,n)=>c.title===n.value},onEffect(n,c){
  if(n.key==='WJ_cx_abolish'){c.calls++;return true;}
  return false;
 }});
 for(const [title,expected] of [['title:e_WJ_minister_cheng_xiang',1],['title:e_minister_chancellor',0]]){
  const character={title,calls:0};
  removal.execute([resignation[chancellorIndex]],character);
  assert.equal(character.calls,expected);
 }
 const entryDecision=defs('common/decisions/WJ_yinshi_decisions.txt').WJ_yinshi_enter_decision;
 assert(!walk(one(entryDecision,'effect')).some(n=>n.key==='WJ_cx_abolish'),'opening or cancelling the naming event must not vacate office');
}
let outcomes=0,stales=0;
for(const id of ids){const options=events[id].children.filter(n=>n.key==='option'&&one(n,'name').value!=='WJ_yinshi_scene_close');
 for(let i=0;i<options.length;i++){
 const explore=dice=>{let x;try{x=run(id,i,dice);}catch(e){if(e instanceof NeedDie){for(const index of e.branches)explore([...dice,index]);return;}throw e;}
 assert.equal(x.notices.filter(t=>t.recipient===x.c).length,1,id+' owner notices');
 assert(x.notices.filter(t=>t.recipient===x.c).every(t=>t.rows>=1&&t.rows<=2),id+' core reward rows');
 assert(x.c.gold>=0&&x.friend.gold>=0,id+' no overdraft');
 assert(x.c.opinions.length<=1&&x.friend.opinions.length<=1,id+' duplicate opinions');
 if([4001,4002,4005,4008].includes(Number(id.split('.')[1])))assert.equal(x.c.change_merit||0,0,id+' private correspondence cannot mint public merit');
 outcomes++;
 };explore([]);
 const x=run(id,i,[],x=>x.c.traits=[]);assert.deepEqual(x.notices.map(t=>t.title),['WJ_yinshi_scene_lapsed']);assert.equal(x.c.change_merit,undefined);assert.equal(x.c.gold,1000);assert.equal(x.friend.gold,100);stales++;
 if(walk(one(options[i],'trigger')).some(n=>n.key==='gold')){const x=run(id,i,[],x=>x.c.gold=0);assert.equal(x.c.gold,0);assert.equal(x.friend.gold,100);assert.equal(x.c.change_merit,undefined);}
 if(walk(one(options[i],'trigger')).some(n=>n.key==='WJ_yinshi_scene_friend_valid_trigger')){const x=run(id,i,[],x=>x.friend.is_alive=false);assert.equal(x.c.change_merit,undefined);assert.equal(x.friend.opinions.length,0);}
 if(walk(one(options[i],'trigger')).some(n=>n.key==='WJ_yinshi_scene_local_valid_trigger')){const x=run(id,i,[],x=>x.c.location={county:{}});assert.equal(x.c.change_merit,undefined);assert.equal(x.county.mods.length,0);}
 }
}
for(const id of [2001,2002,2004,2005,2006])assert(walk(events['WJ_yinshi.'+id]).some(n=>n.key==='random_list'&&n.children.map(x=>x.key).join(',')==='15,85'),'15% lifestyle retained '+id);
// Screenshot 3004: actual three different settlements, once-only payment and two-row feedback.
let x=run('WJ_yinshi.3004',0);assert.equal(x.c.change_merit,225);assert.equal(x.c.add_prestige,125);assert.equal(x.c.add_diplomacy_lifestyle_xp,300);
x=run('WJ_yinshi.3004',1,[0]);assert.equal(x.c.change_merit,400);assert.deepEqual(x.county.mods,[{id:'WJ_yinshi_local_accord_modifier',years:5}]);
x=run('WJ_yinshi.3004',1,[1]);assert.equal(x.c.change_merit,undefined);assert.equal(x.c.add_prestige,-100);assert.equal(x.county.mods.length,0);
x=run('WJ_yinshi.3004',2);assert.equal(x.c.gold,960);assert.equal(x.c.change_merit,300);assert.equal(x.county.mods[0].years,2);
x=run('WJ_yinshi.4008',2);assert.equal(x.c.gold,970);assert.equal(x.friend.gold,130);assert.equal(x.friend.opinions.length,1);assert.equal(x.notices.filter(t=>t.recipient===x.friend).length,1);
x=run('WJ_yinshi.2001',1,[0,0,1]);assert(x.c.traits.includes('lifestyle_gardener'));assert.equal(x.c.gold,980);assert.equal(x.c.change_merit,300);assert.equal(x.c.add_stewardship_lifestyle_xp,400);
x=run('WJ_yinshi.4005',2);assert.equal(x.c.alreadyFriend,true);assert.equal(x.friend.alreadyFriend,true);assert.equal(x.c.add_prestige,-50);assert.equal(x.friend.opinions.length,1);assert.equal(x.notices.filter(t=>t.recipient===x.c).length,1);
x=run('WJ_yinshi.4005',2,[],x=>x.c.alreadyFriend=true);assert.equal(x.c.mods[0].id,'WJ_yinshi_joint_inquiry_modifier');assert.equal(x.c.add_prestige,-50);assert.equal(x.friend.opinions.length,1);
// Production scene must use native refresh; the fixture states (not proves) native expiry semantics.
for(const [i,roll,remaining,want]of [[2,[],5,5],[2,[],1,2],[1,[0],2,5],[1,[0],5,5]]){const x=run('WJ_yinshi.3004',i,roll,x=>x.county.mods=[{id:'WJ_yinshi_local_accord_modifier',years:remaining}]);assert.deepEqual(x.county.mods,[{id:'WJ_yinshi_local_accord_modifier',years:want}]);assert.equal(x.c.gold,i===2?960:1000);}
for(const file of ['events/WJ_yinshi_local_events.txt','common/scripted_effects/WJ_yinshi_effects.txt'])for(const n of walk(parse(read(file))))assert(!['WJ_yinshi_local_modifier','WJ_yinshi_local_accord_modifier'].includes(n.value)||n.key!=='remove_county_modifier','Do not reset the same nonstacking county modifier: '+file);
const trait=defs('common/traits/WJ_yangwang_traits.txt').WJ_yangwang_trait;
for(const [key,n]of Object.entries({learning:2,stress_gain_mult:-.2,monthly_merit_mult:.30,monthly_lifestyle_xp_gain_mult:.15,monthly_prestige_gain_mult:.15,monthly_influence_mult:-.20,health:.25}))assert.equal(Number(one(trait,key).value),n,key);
// Never hide malformed multiline YAML behind a successful reference lookup.
for(const p of ['localization/simp_chinese/event/WJ_yinshi_events_l_simp_chinese.yml','localization/simp_chinese/mechanisms/WJ_merit_capacity_l_simp_chinese.yml','localization/simp_chinese/event/WJ_qingyi_events_l_simp_chinese.yml','localization/simp_chinese/mechanisms/WJ_qingyi_yuedan_l_simp_chinese.yml']){
 const s=read(p);assert.equal(s.charCodeAt(0),0xfeff,p);for(const line of s.slice(1).split(/\r?\n/)){if(!line.trim()||/^\s*#/.test(line)||/^l_simp_chinese:/.test(line))continue;assert(/^\s*[^\s:#]+:\d+ "(?:\\.|[^"\\])*"\s*(?:#.*)?$/.test(line),p+' malformed line: '+line.slice(0,90));}
}
console.log(`PASS: ${outcomes} reachable production outcomes, ${stales} lapsed choices; insufficient funds, departed recipients and moved county; 15% trait lotteries, exact additive trait fields, private/public distinction, no duplicate payment, compact real feedback, strict changed YAML. LIVE ENGINE: NOT RUN.`);
