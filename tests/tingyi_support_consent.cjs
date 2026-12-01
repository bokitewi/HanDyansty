'use strict';
// Executes production callbacks. Native delivery, scope serialization, expiry and
// hook cooldown are explicit engine fixtures; this is not an in-game UI test.
const assert = require('node:assert/strict');
const {read, parse, byName, one, runner} = require('./helpers/ck3_effect_harness');
const defs = file => byName(parse(read(file)));
const merge = (...files) => Object.assign({}, ...files.map(defs));
const effects = merge('common/scripted_effects/WJ_ty_support_effects.txt','common/scripted_effects/WJ_tingyi_effects.txt','common/scripted_effects/WJ_ty_reward_ai_effects.txt');
const triggers = merge('common/scripted_triggers/WJ_tingyi_triggers.txt','common/scripted_triggers/WJ_ty_support_triggers.txt');
// Court membership / an already prepared legal draft are engine fixtures here.
for(const key of ['WJ_ty_session','WJ_ty_roster_current','WJ_ty_inner','WJ_ty_manager_ready']) delete triggers[key];
const values = merge('common/script_values/WJ_tingyi_values.txt','common/script_values/WJ_tingyi_attitude_values.txt');
const interaction = defs('common/character_interactions/WJ_ty_support_interactions.txt').WJ_ty_support_interaction;
const gui = defs('common/scripted_guis/WJ_tingyi_guis.txt').WJ_ty_gui_lobby_confirm;
assert.equal(one(interaction,'auto_accept').value,'no');
assert.equal(one(interaction,'popup_on_receive').value,'yes');
assert.equal(one(interaction,'pause_on_receive').value,'yes');
assert.equal(one(interaction,'ai_will_do').value,'0');
assert(defs('common/messages/WJ_tingyi_memorial_messages.txt').WJ_ty_support_expired,'Failure toast has a native message definition');
assert.equal(read('gui/interaction_notification_window.gui'),'','No global native-notification GUI override');
const title = {holder:null};
const person = (name, ai=true) => ({name,is_ai:ai,is_alive:true,is_imprisoned:false,inner:true,inRealm:true,gold:1000,treasury:1000,prestige:1000,influence:1000,vars:{},lists:{},hooks:new Map(),modifiers:[],expiryLists:{},'title:h_china':title});
const king=person('king'),regent=person('regent'),player=person('player',false);
title.holder=king;
let now=1000, replies=[], notices=0, uses=0, r;
const inList=(c,name,target)=>(c.lists[name]||[]).includes(target);
const validAccount = c => c.vars.wj_ty_proposer || c;
r=runner({effects,triggers,values:{...values,
 WJ_ty_manager_index:2,WJ_ty_row_mode:0,
 WJ_ty_agreement_2:c=>c.currentAttitude??0,
 WJ_ty_support_gold_reserve:0,WJ_ty_support_prestige_reserve:0,
},primitives:{
 always:(c,s,n)=>n.value==='yes',
 WJ_ty_session:()=>true,WJ_ty_roster_current:()=>true,
 WJ_ty_inner:c=>c.inner,WJ_ty_memorial_in_realm:c=>c.inRealm,
 WJ_ty_manager_ready:c=>!!c.managerReady,
 has_hook:(c,s,n,p)=>c.hooks.has(r.resolve(n.value,c,s,p)),
 has_usable_hook:(c,s,n,p)=>{const hook=c.hooks.get(r.resolve(n.value,c,s,p));return !!hook&&!hook.cooldown;},
 is_target_in_variable_list:(c,s,n,p)=>inList(c,one(n,'name').value,r.resolve(one(n,'target').value,c,s,p)),
},onEffect(n,c,s,p){
 if(n.key==='clear_variable_list'){delete c.lists[n.value];return true;}
 if(n.key==='add_to_variable_list'){
  const name=one(n,'name').value,target=r.resolve(one(n,'target').value,c,s,p);
  if(!inList(c,name,target))(c.lists[name]||=[]).push(target);
  const years=n.children.find(x=>x.key==='years'),days=n.children.find(x=>x.key==='days');
  (c.expiryLists[name]||=new Map()).set(target,now+(years?365*Number(years.value):days?Number(days.value):0));return true;
 }
 if(n.key==='remove_list_variable'){const name=one(n,'name').value,target=r.resolve(one(n,'target').value,c,s,p);c.lists[name]=(c.lists[name]||[]).filter(x=>x!==target);return true;}
 const resource={remove_short_term_gold:['gold',-1],add_gold:['gold',1],remove_treasury:['treasury',-1],add_prestige:['prestige',1],change_influence:['influence',1]}[n.key];
 if(resource){c[resource[0]]+=resource[1]*r.number(n,c,s,p);return true;}
 if(n.key==='add_character_modifier'){c.modifiers.push(one(n,'modifier').value);return true;}
 if(n.key==='add_hook'){c.hooks.set(r.resolve(one(n,'target').value,c,s,p),{strong:false,cooldown:false});return true;}
 if(n.key==='use_hook'){const target=r.resolve(n.value,c,s,p),hook=c.hooks.get(target);assert(hook&&!hook.cooldown);if(hook.strong)hook.cooldown=true;else c.hooks.delete(target);uses++;return true;}
 if(n.key==='send_interface_toast'){notices++;return true;}
 if(n.key==='run_interaction'){
  assert.equal(one(n,'send_threshold').value,'decline');
  assert(!n.children.some(x=>x.key==='execute_threshold'));
  const actor=r.resolve(one(n,'actor').value,c,s,p),recipient=r.resolve(one(n,'recipient').value,c,s,p);
  const reply={actor,recipient,root:actor};
  assert(r.check(one(interaction,'can_send').children,actor,reply));
  r.execute(one(interaction,'on_send').children,actor,reply);replies.push(reply);return true;
 }
}});
function draft(actor,terms,options={}){
 actor.vars={wj_ty_proposer:actor,wj_ty_emperor:king,wj_ty_lobby:player,wj_ty_seat_0:king,wj_ty_seat_1:regent,wj_ty_seat_2:player,wj_ty_topic:5,...options};
 for(const term of terms)actor.vars['wj_ty_choice_'+term]=true;
}
const balances=c=>[c.gold,c.treasury,c.prestige,c.influence];
function send(actor,terms,options={}){draft(actor,terms,options);const before=[balances(actor),balances(king),balances(player)];r.execute(one(gui,'effect').children,actor,{root:actor});assert.deepEqual([balances(actor),balances(king),balances(player)],before,'Sending never pays');return replies.at(-1);}
function reply(quote,accept=true){r.execute(one(interaction,accept?'on_accept':'on_decline').children,quote.actor,quote);}
const paid=(observer,author)=>r.number(values.WJ_ty_paid_support,{vars:{wj_ty_proposer:author}},{wj_ty_observer:observer,wj_ty_operator:{vars:{wj_ty_proposer:author}}});

// Two senders, same human, distinct native payloads; closing/changing drafts is safe.
const a=person('A'),b=person('B');
const qa=send(a,['treasury','prestige'],{wj_ty_memorial:1});
const qb=send(b,['weak']);
assert.equal(qa.wj_ty_support_gain,20);assert.equal(qb.wj_ty_support_gain,50);
assert.equal(qa.wj_ty_support_memorial,1);assert.equal(qb.wj_ty_support_memorial,0);
a.vars={wj_ty_target:b};b.vars={};
reply(qa);
assert.deepEqual(balances(king),[1000,800,1000,1000]);
assert.deepEqual(balances(a),[1000,1000,850,1000]);
assert.deepEqual(balances(player),[1150,1000,1150,1000]);
assert.equal(paid(player,a),20);assert.equal(paid(player,b),0);assert.equal(paid(regent,a),0);
assert(player.modifiers.includes('WJ_ty_support_coin_bundle'));
assert(!player.modifiers.includes('WJ_ty_support_gold')&&!player.modifiers.includes('WJ_ty_support_prestige'),'Bundle does not show misleading old single-term modifier values');
assert.equal(player.expiryLists.WJ_ty_lobby_coin_prestige.get(a),now+365);
reply(qb);assert(player.hooks.has(b));assert.equal(paid(player,b),50);assert.equal(paid(player,a),20);
const once=[balances(a),balances(king),balances(player)];reply(qa);assert.deepEqual([balances(a),balances(king),balances(player)],once,'Repeated callback does not pay twice');

const privateBuyer=person('private');const qPrivate=send(privateBuyer,['gold','prestige']);reply(qPrivate);
assert.equal(privateBuyer.gold,850);assert.equal(player.gold,1300);assert.equal(king.treasury,800);assert.equal(paid(player,privateBuyer),20);
const refusing=person('refusing');const qRefuse=send(refusing,['gold','prestige']);reply(qRefuse,false);assert.equal(refusing.gold,1000);assert.equal(paid(player,refusing),0);
const broke=person('broke');const qBroke=send(broke,['gold','prestige']);broke.prestige=0;reply(qBroke);assert.equal(broke.gold,1000);assert.equal(paid(player,broke),0,'Whole quote checked before its first payment');
const newCourt=person('new court');const qOld=send(newCourt,['treasury','prestige']);title.holder=regent;reply(qOld);assert.equal(newCourt.prestige,1000);assert.equal(king.treasury,800);title.holder=king;
const expired=person('expired');const qExpired=send(expired,['gold','prestige']);player.lists.WJ_ty_support_pending=player.lists.WJ_ty_support_pending.filter(x=>x!==expired);reply(qExpired);assert.equal(expired.gold,1000);assert.equal(paid(player,expired),0);

for(const strong of [false,true]){
 const owner=person('hook'+strong);owner.hooks.set(player,{strong,cooldown:false});const q=send(owner,['hook']);const previous=uses;reply(q);assert.equal(uses,previous+1);assert.equal(paid(player,owner),100);
 if(strong){assert(owner.hooks.get(player).cooldown);}else assert(!owner.hooks.has(player));
}
const cooldown=person('cooldown');cooldown.hooks.set(player,{strong:true,cooldown:false});const qCold=send(cooldown,['hook']);cooldown.hooks.get(player).cooldown=true;const used=uses;reply(qCold);assert.equal(uses,used);assert.equal(paid(player,cooldown),0);
const manual=person('manual',false);const qManual=send(manual,['gold','prestige','influence']);reply(qManual);assert.equal(manual.influence,800);assert.equal(player.influence,1200);assert.equal(paid(player,manual),70,'Manual six-chip values retained except the agreed favor/hook correction');

// Actual supervisor threshold, three fixed forms; no player is silently lobbied.
for(const [attitude,term,gain] of [[-30,'treasury',20],[0,'weak',50],[10,'weak',50],[-40,'hook',100]]){
 const ai=person('ai'+term);draft(ai,[]);ai.currentAttitude=attitude;
 if(term==='treasury')ai.vars.wj_ty_seat_1=ai;
 ai.hooks.set(player,{strong:false,cooldown:false});const count=replies.length;
 r.run('WJ_ty_ai_lobby_begin',ai,{root:ai});assert(ai.vars.wj_ty_ai_player_gate);assert.equal(replies.length,count+1);assert.equal(replies.at(-1)['wj_ty_support_'+term],1);assert.equal(replies.at(-1).wj_ty_support_gain,gain);reply(replies.at(-1),false);
}
const unnecessary=person('already ready');draft(unnecessary,[]);unnecessary.managerReady=true;const count=replies.length;r.run('WJ_ty_ai_lobby_begin',unnecessary,{root:unnecessary});assert.equal(replies.length,count);assert(!unnecessary.vars.wj_ty_ai_player_gate);
const impossible=person('impossible');draft(impossible,[]);impossible.currentAttitude=-200;impossible.hooks.set(player,{strong:false,cooldown:false});r.run('WJ_ty_ai_lobby_begin',impossible,{root:impossible});assert(impossible.vars.wj_ty_ai_player_gate);assert.equal(replies.length,count,'Unreachable manager threshold does not buy an offer');
const silent=person('silent');draft(silent,[]);silent.currentAttitude=-50;r.run('WJ_ty_ai_lobby_clear',silent,{});silent.vars.wj_ty_ai_lobby_preview=1;r.run('WJ_ty_reward_ai_lobby_seat',silent,{root:silent},{SEAT:2});assert(!silent.lists.wj_ty_ai_offer_gold&&!silent.lists.wj_ty_ai_offer_weak,'Old AI lobby never assumes human consent');
const floorRunner=runner({values:{WJ_ty_independent_agreement:-200,...{WJ_ty_effective_independent_agreement:values.WJ_ty_effective_independent_agreement}}});
assert.equal(floorRunner.number(values.WJ_ty_effective_independent_agreement,{},{}),-200,'No forced support floor');
for(const file of ['WJ_ty_reward_ai_effects.txt','WJ_ty_personnel_ai_effects.txt','WJ_ty_peerage_effects.txt','WJ_ty_new_matters_ai_effects.txt']){
 const source=read('common/scripted_effects/'+file);assert(source.includes('NOT = { has_variable = wj_ty_ai_player_gate }'),file+' gates submission before any other payment');
}
console.log('Tingyi support consent: callbacks, atomic payment, actor isolation, hooks, fixed AI offers and four AI gates passed; engine delivery/serialization/MP remain to test.');
