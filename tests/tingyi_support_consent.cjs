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
assert(!interaction.children.some(n=>n.key==='ignores_pending_interaction_block'),'an answered interaction cannot use the native auto-accept-only bypass');
assert.equal(one(interaction,'popup_on_receive').value,'yes');
assert.equal(one(interaction,'pause_on_receive').value,'yes');
assert.equal(one(interaction,'ai_will_do').value,'0');
assert(defs('common/messages/WJ_tingyi_memorial_messages.txt').WJ_ty_support_expired,'Failure toast has a native message definition');
assert.equal(read('gui/interaction_notification_window.gui'),'','No global native-notification GUI override');
const title = {holder:null};
const contactFlag = 'WJ_ty_support_recent_ai_request';
const person = (name, ai=true) => ({name,is_ai:ai,is_alive:true,is_imprisoned:false,inner:true,inRealm:true,is_ruler:true,location:{},culture:{},faith:{},rite:{},stress:100,artifacts:[],gold:1000,treasury:1000,prestige:1000,influence:1000,vars:{},lists:{},hooks:new Map(),modifiers:[],expiryLists:{},expiryFlags:{},'title:h_china':title});
const king=person('king'),regent=person('regent'),player=person('player',false);
title.holder=king;
let now=1000, replies=[], notices=0, uses=0, queued=[], opinions=[], reconsidered=[], created=[], chosenPackage=null, availableOffers=[], r;
const inList=(c,name,target)=>(c.lists[name]||[]).includes(target);
// Independent quote fixtures share a character object. Reset only its cooldown between cases.
const independentQuote = () => { delete player.expiryFlags[contactFlag]; };
const validAccount = c => c.vars.wj_ty_proposer || c;
r=runner({effects,triggers,values:{...values,
 current_date:()=>now, WJ_ty_ai_political_capacity:20, WJ_ty_total:c=>c.total??400, WJ_ty_threshold:400,
 WJ_ty_manager_index:2,
 WJ_ty_agreement_2:c=>c.currentAttitude??0,
 WJ_ty_support_gold_reserve:0,WJ_ty_support_prestige_reserve:0,
},primitives:{
 always:(c,s,n)=>n.value==='yes',

 WJ_ty_session:()=>true,WJ_ty_roster_current:()=>true,
 WJ_ty_inner:c=>c.inner,WJ_ty_memorial_in_realm:c=>c.inRealm,
 WJ_ty_manager_ready:c=>!!c.managerReady,
 any_character_artifact:(c,s,n,p)=>c.artifacts.some(a=>r.check(n.children,a,s,p)),
 artifact_can_be_gift_to_trigger:c=>!c.ungiftable,
 artifact_slot_type:(c,s,n)=>c.artifact_slot_type===n.value,
 rarity:(c,s,n)=>c.rarity===n.value,
 is_courtier_of:(c,s,n,p)=>c.employer===r.resolve(n.value,c,s,p),
 has_hook:(c,s,n,p)=>c.hooks.has(r.resolve(n.value,c,s,p)),
 has_usable_hook:(c,s,n,p)=>{const hook=c.hooks.get(r.resolve(n.value,c,s,p));return !!hook&&!hook.cooldown;},
 is_target_in_variable_list:(c,s,n,p)=>inList(c,one(n,'name').value,r.resolve(one(n,'target').value,c,s,p)),
 has_character_flag:(c,s,n)=>c.flags?.includes(n.value)||(c.expiryFlags?.[n.value]??0)>now,
 any_in_list:(c,s,n,p)=>{
  const key=one(n,'variable').value;
  return (c.lists[key]||[]).some(x=>(c.expiryLists[key]?.get(x)??Infinity)>now&&r.check(n.children.filter(v=>v.key!=='variable'),x,s,p));
 },
},onEffect(n,c,s,p){
 if(n.key==='random_list'){
  const valid=n.children.filter(x=>/^\d+$/.test(x.key)).filter(x=>r.check(x.children.find(t=>t.key==='trigger')?.children||[],c,s,p));
  availableOffers=valid.map(x=>({weight:Number(x.key),id:Number(one(one(x,'WJ_ty_support_choose_package'),'PACKAGE').value)}));
  const picked=chosenPackage==null?valid.toSorted((a,b)=>Number(b.key)-Number(a.key))[0]:valid.find(x=>Number(one(one(x,'WJ_ty_support_choose_package'),'PACKAGE').value)===chosenPackage);
  if(picked)r.execute(picked.children.filter(x=>x.key!=='trigger'),c,s,p);return true;
 }
 if(n.key==='random_character_artifact'){
  const picked=c.artifacts.find(a=>r.check(one(n,'limit').children,a,s,p));
  if(picked)r.execute(n.children.filter(x=>x.key!=='limit'),picked,s,p);return true;
 }
 if(n.key==='set_owner'){
  const target=r.resolve(n.value,c,s,p);c.artifact_owner.artifacts=c.artifact_owner.artifacts.filter(a=>a!==c);c.artifact_owner=target;target.artifacts.push(c);return true;
 }
 if(n.key==='create_character'){
  const item=person('recruited');item.is_ruler=false;item.age=Number(one(n,'age').children[0].key);item.traits=n.children.filter(x=>x.key==='trait').map(x=>x.value);item.gender=one(n,'gender').value;
  for(const stat of ['diplomacy','martial','stewardship','intrigue','learning','prowess'])item[stat]=Number(one(n,stat).children[0].key);
  created.push(item);s[one(n,'save_scope_as').value]=item;return true;
 }
 if(n.key==='add_courtier'){r.resolve(n.value,c,s,p).employer=c;return true;}
 if(n.key==='add_trait_xp'){const trait=one(n,'trait').value;(c.traitXP||={})[trait]=(c.traitXP?.[trait]||0)+r.number(one(n,'value'),c,s,p);return true;}
 if(n.key==='add_character_flag'){
  if(n.children)c.expiryFlags[one(n,'flag').value]=now+30*Number(one(n,'months').value);
  else (c.flags||=[]).push(n.value);
  return true;
 }
 if(n.key==='death'){assert(c.is_alive);c.is_alive=false;c.death_reason=one(n,'death_reason').value;return true;}
 if(n.key==='remove_character_modifier'){c.modifiers=c.modifiers.filter(x=>x!==n.value);return true;}
 if(n.key==='clear_variable_list'){delete c.lists[n.value];return true;}
 if(n.key==='add_to_variable_list'){
  const name=one(n,'name').value,target=r.resolve(one(n,'target').value,c,s,p);
  if(!inList(c,name,target))(c.lists[name]||=[]).push(target);
  const years=n.children.find(x=>x.key==='years'),days=n.children.find(x=>x.key==='days'),months=n.children.find(x=>x.key==='months');
  (c.expiryLists[name]||=new Map()).set(target,now+(years?365*Number(years.value):days?Number(days.value):months?30*Number(months.value):0));return true;
 }
 if(n.key==='remove_list_variable'){const name=one(n,'name').value,target=r.resolve(one(n,'target').value,c,s,p);c.lists[name]=(c.lists[name]||[]).filter(x=>x!==target);return true;}
 const resource={remove_short_term_gold:['gold',-1],add_gold:['gold',1],remove_treasury:['treasury',-1],add_prestige:['prestige',1],change_influence:['influence',1],add_stress:['stress',1]}[n.key];
 if(resource){c[resource[0]]+=resource[1]*r.number(n,c,s,p);return true;}
 if(n.key==='add_character_modifier'){const id=one(n,'modifier').value;if(!c.modifiers.includes(id))c.modifiers.push(id);return true;}
 if(n.key==='add_hook'){c.hooks.set(r.resolve(one(n,'target').value,c,s,p),{strong:false,cooldown:false});return true;}
 if(n.key==='use_hook'){const target=r.resolve(n.value,c,s,p),hook=c.hooks.get(target);assert(hook&&!hook.cooldown);if(hook.strong)hook.cooldown=true;else c.hooks.delete(target);uses++;return true;}
 if(n.key==='send_interface_toast'){notices++;return true;}
 if(n.key==='add_opinion'){const target=r.resolve(one(n,'target').value,c,s,p);const modifier=one(n,'modifier').value;const old=opinions.find(x=>x.actor===c&&x.target===target&&x.modifier===modifier);if(old)old.renewed=true;else opinions.push({actor:c,target,modifier});return true;}
 if(n.key==='trigger_event'){queued.push({actor:c,days:Number(one(n,'days').value),id:one(n,'id').value,scopes:{...s}});return true;}
 if(n.key==='WJ_ty_reward_ai_consider'){reconsidered.push({actor:c,member:s.wj_ty_reconsider_member});return true;}
 if(n.key==='run_interaction'){
  assert.equal(one(n,'send_threshold').value,'decline');
  assert(!n.children.some(x=>x.key==='execute_threshold'));
  const actor=r.resolve(one(n,'actor').value,c,s,p),recipient=r.resolve(one(n,'recipient').value,c,s,p);
  const reply={actor,recipient,root:actor,current_date:now};
  assert(r.check(one(interaction,'can_send').children,actor,reply));
  r.execute(one(interaction,'on_send').children,actor,reply);replies.push(reply);return true;
 }
}});
function draft(actor,terms,options={}){
 actor.vars={wj_ty_proposer:actor,wj_ty_emperor:king,wj_ty_lobby:player,wj_ty_seat_0:king,wj_ty_seat_1:regent,wj_ty_seat_2:player,wj_ty_topic:5,wj_ty_tier:1,...(actor.is_ai?{wj_ty_ai_lobby_active:1}:{}),...options};
 for(const term of terms)actor.vars['wj_ty_choice_'+term]=true;
}
const balances=c=>[c.gold,c.treasury,c.prestige,c.influence];
function send(actor,terms,options={}){if(actor.is_ai)independentQuote();draft(actor,terms,options);const before=[balances(actor),balances(king),balances(player)];r.execute(one(gui,'effect').children,actor,{root:actor});assert.deepEqual([balances(actor),balances(king),balances(player)],before,'Sending never pays');return replies.at(-1);}
function reply(quote,accept=true){quote.current_date=now;r.execute(one(interaction,accept?'on_accept':'on_decline').children,quote.actor,quote);}
const paid=(observer,author)=>r.number(values.WJ_ty_paid_support,{vars:{wj_ty_proposer:author}},{wj_ty_observer:observer,wj_ty_score_context:{vars:{wj_ty_proposer:author}}});

// Pre-existing concurrent letters on a saved game still carry separate native payloads.
const a=person('A'),b=person('B');
const qa=send(a,['treasury','prestige'],{wj_ty_memorial:1});
const qb=send(b,['weak']);
assert.equal(qa.wj_ty_support_gain,20);assert.equal(qb.wj_ty_support_gain,50);
assert.equal(qa.wj_ty_support_memorial,1);assert.equal(qb.wj_ty_support_memorial,0);
a.vars={wj_ty_target:b};b.vars={};
reply(qa);
assert.deepEqual(balances(king),[1000,1000,1000,1000],'Proposer cannot spend the emperor treasury');
assert.deepEqual(balances(a),[1000,800,850,1000]);
assert.deepEqual(balances(player),[1150,1000,1150,1000]);
assert.equal(paid(player,a),20);assert.equal(paid(player,b),0);assert.equal(paid(regent,a),0);
assert(player.modifiers.includes('WJ_ty_support_coin_bundle'));
assert(!player.modifiers.includes('WJ_ty_support_gold')&&!player.modifiers.includes('WJ_ty_support_prestige'),'Bundle does not show misleading old single-term modifier values');
assert.equal(player.expiryLists.WJ_ty_lobby_coin_prestige.get(a),now+365);
reply(qb);assert(player.hooks.has(b));assert.equal(paid(player,b),50);assert.equal(paid(player,a),20);
const once=[balances(a),balances(king),balances(player)];reply(qa);assert.deepEqual([balances(a),balances(king),balances(player)],once,'Repeated callback does not pay twice');

const privateBuyer=person('private');const qPrivate=send(privateBuyer,['gold','prestige']);reply(qPrivate);
assert.equal(privateBuyer.gold,850);assert.equal(player.gold,1300);assert.equal(king.treasury,1000);assert.equal(paid(player,privateBuyer),20);
const refusing=person('refusing');const qRefuse=send(refusing,['gold','prestige']);reply(qRefuse,false);assert.equal(refusing.gold,1000);assert.equal(paid(player,refusing),0);
const broke=person('broke');const qBroke=send(broke,['gold','prestige']);broke.prestige=0;reply(qBroke);assert.equal(broke.gold,1000);assert.equal(paid(player,broke),0,'Whole quote checked before its first payment');
const newCourt=person('new court');const qOld=send(newCourt,['treasury','prestige']);title.holder=regent;reply(qOld);assert.equal(newCourt.prestige,850);assert.equal(newCourt.treasury,800);assert.equal(king.treasury,1000,'Changing emperor cannot redirect or invalidate a local treasury quote');title.holder=king;
const expired=person('expired');const qExpired=send(expired,['gold','prestige']);player.lists.WJ_ty_support_pending=player.lists.WJ_ty_support_pending.filter(x=>x!==expired);reply(qExpired);assert.equal(expired.gold,1000);assert.equal(paid(player,expired),0);

for(const strong of [false,true]){
 const owner=person('hook'+strong);owner.hooks.set(player,{strong,cooldown:false});const q=send(owner,['hook']);const previous=uses;reply(q);assert.equal(uses,previous+1);assert.equal(paid(player,owner),100);
 if(strong){assert(owner.hooks.get(player).cooldown);}else assert(!owner.hooks.has(player));
}
const cooldown=person('cooldown');cooldown.hooks.set(player,{strong:true,cooldown:false});const qCold=send(cooldown,['hook']);cooldown.hooks.get(player).cooldown=true;const used=uses;reply(qCold);assert.equal(uses,used);assert.equal(paid(player,cooldown),0);
const manual=person('manual',false);const qManual=send(manual,['gold','prestige','influence']);reply(qManual);assert.equal(manual.influence,800);assert.equal(player.influence,1200);assert.equal(paid(player,manual),70,'Manual six-chip values retained except the agreed favor/hook correction');

// Exercise the standalone support catalogue. Filed-case invitations have a separate entry below.
function quoteManager(actor,scope){
 r.run('WJ_ty_ai_lobby_clear',actor,scope);
 actor.vars.wj_ty_ai_lobby_active=1;
 r.run('WJ_ty_support_ai_manager',actor,scope,{QUOTE:'yes'});
}
for(const [attitude,regentRole,gain] of [[-30,true,20],[0,false,50],[10,false,20],[-40,false,100]]){
 independentQuote();
 const ai=person('ai'+attitude+regentRole);draft(ai,[]);ai.currentAttitude=attitude;
 if(regentRole)ai.vars.wj_ty_seat_1=ai;
 ai.hooks.set(player,{strong:false,cooldown:false});const count=replies.length;
 quoteManager(ai,{root:ai});assert(ai.vars.wj_ty_ai_player_gate);assert.equal(replies.length,count+1);assert.equal(replies.at(-1).wj_ty_support_gain,gain);assert(replies.at(-1).wj_ty_support_package);reply(replies.at(-1),false);
}
independentQuote();
const unnecessary=person('already ready');draft(unnecessary,[]);unnecessary.managerReady=true;const countBefore=replies.length;quoteManager(unnecessary,{root:unnecessary});assert.equal(replies.length,countBefore+1,'Favorable human still must consent');assert(unnecessary.vars.wj_ty_ai_player_gate);reply(replies.at(-1));
const count=replies.length;quoteManager(unnecessary,{root:unnecessary});assert.equal(replies.length,count,'Live consent and sufficient actual stance avoid a repeated request');assert(!unnecessary.vars.wj_ty_ai_player_gate);
const impossible=person('impossible');draft(impossible,[]);impossible.currentAttitude=-200;impossible.hooks.set(player,{strong:false,cooldown:false});quoteManager(impossible,{root:impossible});assert(impossible.vars.wj_ty_ai_player_gate);assert.equal(replies.length,count,'Unreachable manager threshold does not buy an offer');
const silent=person('silent');draft(silent,[]);silent.currentAttitude=-50;r.run('WJ_ty_ai_lobby_clear',silent,{});silent.vars.wj_ty_ai_lobby_active=1;r.run('WJ_ty_reward_ai_lobby_seat',silent,{root:silent},{SEAT:2});assert(!silent.lists.wj_ty_ai_offer_gold&&!silent.lists.wj_ty_ai_offer_weak,'Old AI lobby never assumes human consent');
// The same controller resolution as production attitude scoring must receive the quote.
{
 independentQuote();
 const ai=person('controller case'),puppet=person('puppet manager');puppet.puppeteer=player;
 draft(ai,[],{wj_ty_seat_1:ai,wj_ty_seat_2:puppet,wj_ty_seat_3:player});ai.currentAttitude=-30;
 const before=replies.length,money=[balances(ai),balances(king),balances(player)];
 assert.equal(r.number(values.WJ_ty_controller_seat,ai,{wj_ty_observer:puppet}),3);
 quoteManager(ai,{root:ai});
 assert(ai.vars.wj_ty_ai_player_gate);assert.equal(replies.length,before+1);
 assert.equal(replies.at(-1).recipient,player);assert.equal(replies.at(-1).wj_ty_support_package,1);
 assert.deepEqual([balances(ai),balances(king),balances(player)],money,'No payment before controller accepts');
 reply(replies.at(-1),false);
}
const floorRunner=runner({values:{WJ_ty_independent_agreement:-200,...{WJ_ty_effective_independent_agreement:values.WJ_ty_effective_independent_agreement}}});
assert.equal(floorRunner.number(values.WJ_ty_effective_independent_agreement,{},{}),-200,'No forced support floor');
for(const file of ['WJ_ty_reward_ai_effects.txt','WJ_ty_personnel_ai_effects.txt','WJ_ty_peerage_effects.txt','WJ_ty_new_matters_ai_effects.txt']){
 const src=read('common/scripted_effects/'+file);assert(src.includes('WJ_gs_file = yes'),file+' uses the docket');
}
const gs=defs('common/scripted_effects/WJ_gs_effects.txt');
assert(JSON.stringify(gs.WJ_gs_file).includes('WJ_gs_invite'));
const letters=[];
const invite=runner({effects:gs,primitives:{
 WJ_ty_support_ai_refused:(c,s,n)=>!!c.refused===(n.value==='yes'),
 WJ_ty_support_ai_contacted:(c,s,n)=>!!c.contacted===(n.value==='yes'),
},onEffect(n,c,s){
 if(n.key==='WJ_ty_support_clear_choices'||n.key==='WJ_gs_cancel')return true;
 if(n.key.startsWith('WJ_ty_support_choose_')){c.vars.wj_ty_auto_package=Number(n.key.split('_').pop());return true;}
 if(n.key==='run_interaction'){
  assert.equal(one(n,'interaction').value,'WJ_gs_support_interaction');
  assert.equal(c.vars.wj_gs_letter,s.wj_gs_case);
  letters.push([c.vars.wj_gs_lobby,c.vars.wj_gs_dir,c.vars.wj_ty_auto_package]);return true;
 }
}});
for(const [scenario,score,expect] of [['ready',400,0],['normal',350,1],['combined',220,2],['short',190,0],['puppet',300,0],['refused',300,0],['contacted',300,0],['partial',100,1]]){
 const sponsor=person('sponsor');draft(sponsor,[]);sponsor[scenario]=true;
 const count=replies.length,prior=letters.length;
 r.run('WJ_ty_ai_lobby_begin',sponsor,{root:sponsor});
 assert.equal(replies.length,count,'no player quote on a draft');assert(!sponsor.vars.wj_ty_ai_player_gate);
 const doc={vars:{wj_gs_manager:2,wj_gs_voter_2:player,wj_ty_seat_2:scenario==='puppet'?regent:player,
  wj_gs_voter_5:player,wj_gs_stance_2:0,wj_gs_stance_5:0,wj_gs_weight_2:100,wj_gs_weight_5:100,
  wj_gs_score:score,wj_gs_threshold:400}};
 if(scenario!=='partial')doc.vars.wj_gs_permitted=1;
 invite.run('WJ_gs_invite',sponsor,{root:sponsor,wj_gs_case:doc});
 assert.equal(letters.length-prior,Number(expect>0),scenario);
 if(expect){assert.deepEqual(letters.at(-1),[player,expect,expect===1?20:50]);assert.equal(doc.vars.wj_gs_offer_weight,200);}
 assert.equal(!!doc.vars.wj_gs_partial_offer,scenario==='partial');
}
console.log('Tingyi support consent: callbacks, atomic payment, actor isolation, hooks, weighted AI offers and four AI gates passed; engine delivery/serialization/MP remain to test.');

assert(opinions.some(x=>x.actor===refusing&&x.target===player&&x.modifier==='WJ_ty_support_declined_opinion'));
assert(inList(player,'WJ_ty_support_refused',refusing));
assert(!inList(player,'WJ_ty_support_refused',a),'Refusal is a pair, not all AIs');
const manualNo=person('manual decline',false);const qManualNo=send(manualNo,['prestige']);const opBefore=opinions.length;reply(qManualNo,false);assert.equal(opinions.length,opBefore);assert(!inList(player,'WJ_ty_support_refused',manualNo));
const timed=person('native expiry');const qTimed=send(timed,['prestige']);now=qTimed.wj_ty_support_deadline;const beforeExpiry=[opinions.length,queued.length];reply(qTimed,false);assert.deepEqual([opinions.length,queued.length],beforeExpiry);assert(!inList(player,'WJ_ty_support_refused',timed));
const qevent=queued.find(x=>x.actor===a);assert(qevent&&qevent.days===7&&qevent.id==='WJ_ty_support.1');
const event=defs('events/WJ_ty_support_events.txt')['WJ_ty_support.1'];assert.equal(one(event,'hidden').value,'yes');
const qScope={...qevent.scopes,root:a};a.inRealm=true;r.execute(one(event,'immediate').children,a,qScope);assert.deepEqual(reconsidered.at(-1),{actor:a,member:player});
assert.equal(queued.filter(x=>x.actor===a).length,1,'Duplicate acceptance schedules no second opportunity');
const refusedAgain=person('blocked despite old support');draft(refusedAgain,[]);refusedAgain.managerReady=true;(player.lists.WJ_ty_lobby_weak||=[]).push(refusedAgain);(player.lists.WJ_ty_support_refused||=[]).push(refusedAgain);const countBlocked=replies.length;quoteManager(refusedAgain,{root:refusedAgain});assert(refusedAgain.vars.wj_ty_ai_player_gate);assert.equal(replies.length,countBlocked);assert(!refusedAgain.vars.wj_ty_ai_political_capacity&&!refusedAgain.lists.wj_ty_ai_persuaded,'Refusal stops before other voters are considered');
const noLoop=person('reconsider needs more support');draft(noLoop,[]);noLoop.currentAttitude=-40;const noLoopCount=replies.length;quoteManager(noLoop,{root:noLoop,wj_ty_reconsider_member:player});assert(noLoop.vars.wj_ty_ai_player_gate);assert.equal(replies.length,noLoopCount,'A reconsideration never opens another quotation');
const ordinary=person('NPC-only, no resources');draft(ordinary,[],{wj_ty_seat_2:regent});ordinary.gold=ordinary.prestige=ordinary.influence=0;ordinary.total=0;const ordinaryBalances=[balances(ordinary),balances(regent),balances(king)];r.run('WJ_ty_ai_lobby_begin',ordinary,{root:ordinary});r.run('WJ_ty_reward_ai_lobby_seat',ordinary,{root:ordinary},{SEAT:2});assert(inList(ordinary,'wj_ty_ai_persuaded',regent));r.run('WJ_ty_ai_lobby_commit',ordinary,{});assert(ordinary.vars.wj_ty_ai_lobby_active);assert.equal(r.number(values.WJ_ty_ai_persuasion_score,ordinary,{wj_ty_observer:regent}),20,'Political support survives into formal capture');assert.deepEqual([balances(ordinary),balances(regent),balances(king)],ordinaryBalances);r.run('WJ_ty_ai_lobby_clear',ordinary,{});assert(!ordinary.vars.wj_ty_ai_lobby_active&&!ordinary.lists.wj_ty_ai_persuaded);
console.log('PASS consent/refusal/timeout, seven-day one-shot, live-consent exemption, no re-asking, and zero-transaction NPC persuasion.');

independentQuote();
const hopeless=person('no possible total');draft(hopeless,[]);hopeless.total=0;hopeless.currentAttitude=0;const beforeHopeless=replies.length;const trial={root:hopeless};quoteManager(hopeless,trial);assert(hopeless.vars.wj_ty_ai_player_gate);assert.equal(replies.length,beforeHopeless,'Player quote also needs a viable political total, never NPC affordability');assert.equal(trial.wj_ty_ai_support_preview_gain,0,'Temporary human prediction is reset');
const oldLetter=person('pre-update pending letter');const qLegacy=send(oldLetter,['prestige']);delete qLegacy.wj_ty_support_auto;delete qLegacy.wj_ty_support_deadline;delete qLegacy.wj_ty_support_family;const beforeLegacy=queued.length;reply(qLegacy);assert.equal(queued.length,beforeLegacy,'Old pending letters do not acquire invented automatic provenance');assert.equal(oldLetter.prestige,850);
assert(r.check(one(event,'trigger').children,a,{...qevent.scopes,root:a}));a.is_ai=false;assert(!r.check(one(event,'trigger').children,a,{...qevent.scopes,root:a}),'Human takeover cancels background action');a.is_ai=true;player.inner=false;assert(!r.check(one(event,'trigger').children,a,{...qevent.scopes,root:a}),'Lost seat cancels the queued opportunity');player.inner=true;
console.log('PASS impossible-total quotation guard, zeroed projection, legacy pending letters and delayed-role invalidation.');

// One proposer can quote to two humans, but cannot spend the same local treasury twice.
{
 const payer=person('two local promises'),second=person('second human',false);payer.treasury=200;
 const first=send(payer,['treasury','prestige']),next=send(payer,['treasury','prestige'],{wj_ty_lobby:second,wj_ty_seat_2:second});const before=player.gold,royal=king.treasury;
 reply(first);reply(next);assert.equal(payer.treasury,0);assert.equal(player.gold,before+150);assert.equal(second.gold,1000);assert.equal(payer.prestige,850);assert.equal(king.treasury,royal,'Shared local quote never falls back to imperial funds');
}
const otherHuman=person('other manager',false),moved=person('changed portfolio');draft(moved,[]);const beforeMoved=replies.length;quoteManager(moved,{root:moved,wj_ty_reconsider_member:otherHuman});assert(moved.vars.wj_ty_ai_player_gate);assert(!moved.vars.wj_ty_ai_political_capacity);assert.equal(replies.length,beforeMoved);
// Execute the actual consideration guard; only the extra attempt cooldown is bypassed.
const personnelGate=one(one(defs('common/scripted_effects/WJ_ty_personnel_ai_effects.txt').WJ_ty_personnel_ai_consider,'if'),'limit').children;
const guardRunner=runner({triggers:{},values:{},primitives:{WJ_ty_personnel_ai_can_consider:c=>c.legal,WJ_ty_personnel_ai_seeks_chancellor:(c,s,n)=>n.value==='no',WJ_ty_inner:(c,s,n)=>c.inner===(n.value==='yes')}});
const guardActor={legal:true,inner:false,prestige:50,vars:{wj_ty_personnel_ai_considered:1}};
assert(!guardRunner.check(personnelGate,guardActor,{}));assert(guardRunner.check(personnelGate,guardActor,{wj_ty_reconsider_member:player}));guardActor.vars.wj_ty_memorial_cooldown=1;assert(!guardRunner.check(personnelGate,guardActor,{wj_ty_reconsider_member:player}),'Formal filing cooldown is never bypassed');
console.log('PASS shared-treasury reply ordering, current-manager filtering, and bounded reconsideration preserving real filing cooldown.');

// New catalogue: execute every real offer through run_interaction -> frozen callbacks.
const expectedPackages={
 1:[20,50,0,50],2:[20,0,100,0],3:[20,0,0,100],4:[20,0,0,0],5:[20,0,0,0],6:[20,0,0,0],
 7:[50,100,50,0],8:[50,0,250,0],9:[50,0,0,200],10:[50,0,0,0],11:[50,0,0,0],12:[50,0,0,0],13:[50,0,0,0],14:[50,0,0,0],
 15:[100,150,100,0],16:[100,0,500,0],17:[100,0,0,400],18:[100,0,0,0],19:[100,0,0,0],20:[100,0,0,0],21:[100,0,0,0],22:[100,0,0,0],23:[100,0,0,0],24:[50,0,0,0]
};
function artifact(owner,rarity='common'){
 const a={artifact_owner:owner,rarity,is_equipped:false,artifact_slot_type:'miscellaneous',vars:{}};owner.artifacts.push(a);return a;
}
function packageQuote(id,options={},initialStress=150){
 independentQuote();
 const ai=person('package'+id+replies.length);draft(ai,[]);Object.assign(ai,options);ai.managerReady=false;
 ai.currentAttitude=({20:10,50:0,100:-40})[expectedPackages[id][0]];
 if(id===23)ai.hooks.set(player,{strong:false,cooldown:false});
 const item=[6,20,24].includes(id)?artifact(ai,({6:'common',20:'famed',24:'masterwork'})[id]):null;
 player.stress=initialStress;player.modifiers=player.modifiers.filter(x=>!x.startsWith('WJ_ty_support_health'));
 chosenPackage=id;king.treasury=10000;const before=replies.length;
 quoteManager(ai,{root:ai,current_date:now});chosenPackage=null;
 assert.equal(replies.length,before+1,'Catalogue entry must reach actual native send: '+id);
 const q=replies.at(-1);assert.equal(q.wj_ty_support_package,id);return{ai,q,item};
}
const expectedStressRelief={2:30,4:10,7:30,8:80,10:25,15:60,16:120,18:50};
for(const [idText,[gain,gold,prestige,influence]]of Object.entries(expectedPackages)){
 const id=Number(idText),beforeCreated=created.length;const {ai,q,item}=packageQuote(id);
 const before=[balances(ai),balances(king),balances(player)],stress=player.stress;
 const recruit=[5,11,12,13,19,21,22].includes(id)?q.wj_ty_support_courtier:null;
 assert.equal(created.length,beforeCreated+(recruit?1:0),'Only the actual personnel send prepares one person');
 if(recruit){assert.equal(recruit,created.at(-1));assert(!recruit.employer,'No court transfer before reply');assert(recruit.flags.includes('WJ_ty_support_offer_pending'));}
 assert.equal(paid(player,ai),0,'No points before consent');
 assert.equal(player.expiryFlags[contactFlag],now+180);
 // Closing/replacing the draft cannot change the original price or promised object.
 ai.vars={wj_ty_topic:999,wj_ty_auto_package:1};reply(q);
 assert.equal(ai.gold,before[0][0]-q.wj_ty_support_gold_cost);
 assert.equal(ai.prestige,before[0][2]-q.wj_ty_support_prestige_cost);
 assert.equal(ai.influence,before[0][3]-q.wj_ty_support_influence_cost);
 assert.equal(player.gold,before[2][0]+gold);assert.equal(player.prestige,before[2][2]+prestige);assert.equal(player.influence,before[2][3]+influence);
 assert.equal(player.treasury,before[2][1],'Court funds always turn into recipient gold, never treasury');
 assert.equal(paid(player,ai),gain);assert.equal(paid(regent,ai),0,'Only the consenting observer gains a directed attitude bonus');
 assert.equal(player.stress,stress-(expectedStressRelief[id]??0));
 if([5,11,19].includes(id))assert(player.modifiers.includes('WJ_ty_support_health_'+({5:'small',11:'medium',19:'great'})[id]));
 if(item){assert.equal(item.artifact_owner,player);assert(player.artifacts.includes(item));assert.equal(created.length,beforeCreated);}
 if([5,11,12,13,19,21,22].includes(id)){
  assert.equal(created.length,beforeCreated+1);assert.equal(q.wj_ty_support_courtier,recruit);assert.equal(recruit.employer,player);assert(recruit.is_alive);assert(!recruit.flags.includes('WJ_ty_support_offer_pending'));assert(recruit.age>=18);
  assert(created.at(-1).traits.includes(({5:'lifestyle_physician',11:'lifestyle_physician',12:'beardless_eunuch',13:'beauty_good_2',19:'lifestyle_physician',21:'physique_good_3',22:'beauty_good_3'})[id]));
  if([5,11,19].includes(id)){assert.equal(recruit.traitXP?.lifestyle_physician||0,({5:0,11:50,19:100})[id]);assert(recruit.age>=30);}
  if(id===21)assert(created.at(-1).prowess>=35);
 }
 if(id===14)assert(player.hooks.has(ai));if(id===23)assert(!ai.hooks.has(player));
 const settled=[balances(ai),balances(king),balances(player),created.length];reply(q);assert.deepEqual([balances(ai),balances(king),balances(player),created.length],settled,'Replayed callback is idempotent');
}
// Valued gifts still settle when the recipient has less stress than the quoted relief.
for(const [id,sentStress,replyStress]of [[2,0,0],[7,12,12],[8,9,9],[15,0,0],[16,150,8]]){
 const {ai,q}=packageQuote(id,{},sentStress);
 assert.equal(player.stress,sentStress,'No stress relief before consent');
 player.stress=replyStress;
 const [gain,gold,prestige]=expectedPackages[id];
 const beforeGold=player.gold,beforePrestige=player.prestige;
 reply(q);
 assert.equal(player.stress,0,'Stress relief is bounded by the live remaining stress');
 assert.equal(player.gold,beforeGold+gold);
 assert.equal(player.prestige,beforePrestige+prestige);
 assert.equal(paid(player,ai),gain);
}
{
 const {ai,q}=packageQuote(18,{},50);
 player.stress=49;
 const before=ai.prestige;
 reply(q);
 assert.equal(ai.prestige,before,'Standalone consolation needs its original minimum stress at reply');
 assert.equal(player.stress,49);
 assert.equal(paid(player,ai),0);
}
console.log('PASS five prestige offers with stress relief, low-stress gifts and standalone consolation gate.');
// Native letter body selects actual person/artifact scopes, with ordinary/manual fallback.
function letterKey(q){const first=one(one(interaction,'notification_text'),'first_valid');for(const entry of first.children){if(entry.key==='desc')return entry.value;if(r.check(one(entry,'trigger').children,q.actor,q))return one(entry,'desc').value;}throw Error('No native notification fallback');}
for(const [id,suffix]of [
 [1,'gold_influence'],[2,'prestige'],[3,'influence'],[4,'relief'],[5,'physician'],[6,'artifact'],
 [7,'gold_prestige'],[8,'prestige'],[9,'influence'],[10,'relief'],[11,'physician'],[12,'eunuch'],[13,'beauty'],[14,'favor'],[24,'artifact'],
 [15,'gold_prestige'],[16,'prestige'],[17,'influence'],[18,'relief'],[19,'physician'],[20,'artifact'],[21,'warrior'],[22,'beauty'],[23,'hook']
]){
 const {q}=packageQuote(id);assert.equal(letterKey(q),'WJ_ty_support_letter'+(suffix?'_'+suffix:''));
 const loc=read('localization/simp_chinese/WJ_tingyi_l_simp_chinese.yml').split(/\r?\n/).find(x=>x.startsWith(' WJ_ty_support_letter_'+suffix+':'));
 assert(loc&&loc.includes('$WJ_ty_support_letter_intro$'));
 if(suffix==='artifact')assert(loc.includes('[wj_ty_support_artifact.GetName]'));
 if(['physician','eunuch','beauty','warrior'].includes(suffix))assert(loc.includes("SCOPE.sC('wj_ty_support_courtier').GetShortUIName"));
 reply(q,false);
}
{
 const legacy=send(person('ordinary body',false),['prestige']);assert.equal(letterKey(legacy),'WJ_ty_support_letter');reply(legacy,false);
}
// Doctor promises use the same frozen private/royal source and atomic acceptance.
{
 const {ai,q}=packageQuote(19,{gold:0}),doctor=q.wj_ty_support_courtier,treasury=ai.treasury,royal=king.treasury;assert.equal(q.wj_ty_support_treasury_cost,150);assert.equal(q.wj_ty_treasury_owner,ai);assert(!player.modifiers.includes('WJ_ty_support_health_great'));assert(!doctor.employer);reply(q);assert.equal(ai.treasury,treasury-150);assert.equal(king.treasury,royal);assert.equal(doctor.employer,player);assert(player.modifiers.includes('WJ_ty_support_health_great'));assert.equal(paid(player,ai),100);
}
{
 const {ai,q}=packageQuote(11),doctor=q.wj_ty_support_courtier;ai.gold=0;const before=balances(player);reply(q);assert(!doctor.is_alive);assert(!doctor.employer);assert.deepEqual(balances(player),before);assert(!player.modifiers.includes('WJ_ty_support_health_medium'));assert.equal(paid(player,ai),0);
}
console.log('PASS three physician XP tiers, exact doctor plus health benefit, native letter-body selection and unchanged frozen funding.');
// Poor proposer -> its own frozen treasury, recipient still receives the promised gold.
{
 const {ai,q}=packageQuote(15,{gold:0});assert.equal(q.wj_ty_support_gold_cost,0);assert.equal(q.wj_ty_support_treasury_cost,200);
 const gold=player.gold,treasury=ai.treasury,royal=king.treasury;reply(q);assert.equal(player.gold,gold+150);assert.equal(ai.treasury,treasury-200);assert.equal(king.treasury,royal);assert.equal(ai.gold,0);
}
// Frozen treasury promises are atomic and never silently switch to private money.
{
 const {ai,q}=packageQuote(1,{gold:0}),before=balances(player);ai.treasury=0;ai.gold=1000;
 reply(q);assert.deepEqual(balances(player),before);assert.equal(ai.gold,1000);assert.equal(ai.influence,1000);assert.equal(paid(player,ai),0);
}
// A stale pre-fix imperial-wallet quote fails free; it never silently charges someone else.
{
 const {ai,q}=packageQuote(19,{gold:0}),doctor=q.wj_ty_support_courtier;q.wj_ty_treasury_owner=king;const before=[balances(ai),balances(king),balances(player)];reply(q);assert.deepEqual([balances(ai),balances(king),balances(player)],before);assert(!doctor.is_alive);assert.equal(paid(player,ai),0);
}
// Shared send guard separates support payment from the court's actual reward budget.
{
 const ai=person('own funds only');draft(ai,[]);ai.gold=0;ai.treasury=199;king.treasury=10000;
 assert(!r.check(triggers.WJ_ty_support_payment_funds.children,ai,{}, {GOLD:0,TREASURY:200}));ai.treasury=200;
 assert(r.check(triggers.WJ_ty_support_payment_funds.children,ai,{}, {GOLD:0,TREASURY:200}));
 ai.gold=200;ai.treasury=-1;assert(r.check(triggers.WJ_ty_support_payment_funds.children,ai,{}, {GOLD:150,TREASURY:0}),'Private support does not require a positive treasury');
 ai.vars.wj_ty_topic=2;ai.treasury=200;king.gold=0;king.treasury=500;
 assert(r.check(triggers.WJ_ty_support_payment_funds.children,ai,{}, {GOLD:0,TREASURY:200}),'Local support does not reserve twice against imperial award funds');
 king.treasury=499;assert(!r.check(triggers.WJ_ty_support_payment_funds.children,ai,{}, {GOLD:0,TREASURY:200}),'Actual imperial reward still must be funded');
 king.treasury=10000;
 // NPC sidebar settlement uses the same actual proposer, even when operated by a proxy.
 const operator=person('proxy'),author=person('author'),npc=person('npc');author.treasury=200;draft(operator,[],{wj_ty_proposer:author,wj_ty_lobby:npc,wj_ty_seat_2:npc});const royal=king.treasury;
 r.run('WJ_ty_pay_treasury',operator,{});assert.equal(author.treasury,0);assert.equal(npc.gold,1150);assert.equal(operator.treasury,1000);assert.equal(king.treasury,royal);
}
console.log('PASS sender-owned treasury across automatic/manual/proxy flows, no imperial fallback, local shortage, legacy rejection and imperial reward reserve.');
// A different artifact cannot replace the one promised in the letter.
{
 const {ai,q,item}=packageQuote(20);artifact(ai,'famed');item.artifact_owner=regent;const before=player.artifacts.length;
 reply(q);assert.equal(player.artifacts.length,before);assert.equal(paid(player,ai),0);
}
// Refusal disposes only the named, prepared recruit; no payment or support.
const cleanupEvent=defs('events/WJ_ty_support_events.txt')['WJ_ty_support.2'];
assert.equal(one(cleanupEvent,'hidden').value,'yes');
function cleanup(recruit){const e=queued.find(x=>x.actor===recruit&&x.id==='WJ_ty_support.2');assert(e&&e.days===60);const scope={...e.scopes,root:recruit};if(r.check(one(cleanupEvent,'trigger').children,recruit,scope))r.execute(one(cleanupEvent,'immediate').children,recruit,scope);}
for(const id of [5,11,12,13,19,21,22]){
 const {ai,q}=packageQuote(id),count=created.length,before=balances(ai),recruit=q.wj_ty_support_courtier;
 reply(q,false);assert(!recruit.is_alive);assert.equal(recruit.death_reason,'death_wj_ty_support_unseen');assert(!recruit.employer);
 assert.equal(created.length,count);assert.deepEqual(balances(ai),before);assert.equal(paid(player,ai),0);
 assert.equal(player.expiryFlags[contactFlag],now+180);cleanup(recruit);reply(q,false);
}
// Queued expiry is per offered person and cannot kill an accepted recruit.
{
 const {ai,q}=packageQuote(22),recruit=q.wj_ty_support_courtier,before=balances(ai);cleanup(recruit);
 assert(!recruit.is_alive);assert(!r.check(one(interaction,'can_send').children,ai,q));reply(q);
 assert.deepEqual(balances(ai),before);assert(!recruit.employer);assert.equal(paid(player,ai),0);
}
{
 const {ai,q}=packageQuote(12),recruit=q.wj_ty_support_courtier;reply(q);cleanup(recruit);assert(recruit.is_alive);assert.equal(recruit.employer,player);assert.equal(paid(player,ai),50);
}
// Broken/missing snapshots never reroll a replacement on acceptance.
for(const mode of ['unfunded','dead','missing']){
 const {ai,q}=packageQuote(21),recruit=q.wj_ty_support_courtier,count=created.length;
 if(mode==='unfunded'){ai.gold=0;king.treasury=0;}
 if(mode==='dead')recruit.is_alive=false;
 if(mode==='missing')delete q.wj_ty_support_courtier;
 const before=balances(ai);reply(q);assert.equal(created.length,count);assert.deepEqual(balances(ai),before);assert.equal(paid(player,ai),0);assert(!recruit.employer);
 cleanup(recruit);assert(!recruit.is_alive);
}
// Preview names the exact person via native character-scoped set_employer; no stats prose.
{
 const {q}=packageQuote(13),recruit=q.wj_ty_support_courtier,projected=[];
 const preview=runner({effects,triggers,values,readOnly:true,onEffect(n,c,s,p){if(n.key==='set_employer'){projected.push([c,preview.resolve(n.value,c,s,p)]);return true;}if(['remove_short_term_gold','remove_treasury','add_prestige','change_influence'].includes(n.key))return true;}});
 const before=[created.length,balances(q.actor),balances(king),balances(player)];preview.execute(one(interaction,'on_accept').children,q.actor,{...q});
 assert.deepEqual(projected,[[recruit,player]]);assert(!recruit.employer);assert.deepEqual([created.length,balances(q.actor),balances(king),balances(player)],before);
 assert(!read('common/scripted_effects/WJ_ty_support_effects.txt').includes('custom_tooltip = WJ_ty_support_recruit_'));
 assert(defs('common/deathreasons/WJ_ty_deaths.txt').death_wj_ty_support_unseen);
 assert(read('localization/simp_chinese/WJ_tingyi_l_simp_chinese.yml').includes('death_wj_ty_support_unseen:0 "从此再未见到此人"'));
 reply(q,false);
}
// Pre-existing concurrent letters own different people; one reply cannot affect the other.
{
 const first=packageQuote(13),second=packageQuote(22);const kept=first.q.wj_ty_support_courtier,lost=second.q.wj_ty_support_courtier;
 assert.notEqual(kept,lost);reply(first.q);reply(second.q,false);reply(first.q,false);cleanup(kept);
 assert(kept.is_alive);assert.equal(kept.employer,player);assert(!lost.is_alive);assert(!lost.employer);
 // A later native send must not inherit a previous event-chain recruit scope.
 const ai=person('inherited scope');draft(ai,['prestige']);ai.vars.wj_ty_support_operator=ai;
 const scope={actor:ai,recipient:player,current_date:now,wj_ty_support_courtier:kept};r.execute(one(interaction,'on_send').children,ai,scope);
 assert(!scope.wj_ty_support_courtier);assert(kept.is_alive);reply(scope,false);
}
console.log('PASS send-time exact recruit, no early transfer/payment, refusal/deadline cleanup, accepted survival, concurrent isolation, invalid/legacy no-reroll and native portrait-effect binding.');
// Medical improvements replace weaker buffs; repeats renew the same nonstacking ID.
{
 const {q}=packageQuote(19);player.modifiers.push('WJ_ty_support_health_small','WJ_ty_support_health_medium');reply(q);
 assert.deepEqual(player.modifiers.filter(x=>x.startsWith('WJ_ty_support_health')),['WJ_ty_support_health_great']);
 const {q:q2}=packageQuote(19);player.modifiers.push('WJ_ty_support_health_great');reply(q2);
 assert.equal(player.modifiers.filter(x=>x==='WJ_ty_support_health_great').length,1);
 const mods=defs('common/modifiers/WJ_tingyi_modifiers.txt');for(const [id,health]of [['small',0.1],['medium',0.25],['great',0.5]])assert.equal(Number(one(mods['WJ_ty_support_health_'+id],'health').value),health);
}
// Cooldown gates only new automatic offers, not the answer to its own letter or live support.
{
 const {ai,q}=packageQuote(7),sent=replies.length;draft(ai,[]);ai.currentAttitude=0;
 quoteManager(ai,{root:ai});assert.equal(replies.length,sent);
 assert(r.check(one(interaction,'can_send').children,ai,q),'The six-month send marker must not invalidate its own reply');reply(q);
 draft(ai,[]);ai.managerReady=true;quoteManager(ai,{root:ai});assert(!ai.vars.wj_ty_ai_player_gate);assert.equal(replies.length,sent);
 // New package in the same tier is unavailable for a year; higher tiers can still add their own gain.
 draft(ai,[]);assert(!r.check(triggers.WJ_ty_support_offer_available.children,ai,{},{PACKAGE:8}));
 const op=person('other sender');draft(op,[]);
 assert(!r.check(triggers.WJ_ty_support_offer_available.children,op,{},{PACKAGE:8}),'The cooldown blocks a different AI too');
 op.vars.wj_ty_support_operator=op;op.vars.wj_ty_auto_package=8;
 assert(!r.check(one(interaction,'can_send').children,op,{actor:op,recipient:player}),'The native send guard blocks a preselected quote');
 const otherPlayer=person('other player',false);
 draft(op,[],{wj_ty_lobby:otherPlayer,wj_ty_seat_2:otherPlayer});
 assert(r.check(triggers.WJ_ty_support_offer_available.children,op,{},{PACKAGE:8}),'Another player has a separate cooldown');
}
// No stress-free relief, lower medical downgrade, nor third-party/court/illustrious artifact gifts.
{
 independentQuote();
 const ai=person('eligibility');draft(ai,[]);const scope={};
 player.stress=0;
 for(const id of [4,10,18])assert(!r.check(triggers.WJ_ty_support_offer_available.children,ai,scope,{PACKAGE:id}));
 player.modifiers.push('WJ_ty_support_health_great');assert(!r.check(triggers.WJ_ty_support_offer_available.children,ai,scope,{PACKAGE:5}));
 const a=artifact(ai,'illustrious');assert(!r.check(triggers.WJ_ty_support_offer_available.children,ai,scope,{PACKAGE:20}));
 a.rarity='famed';a.artifact_slot_type='wall_big';assert(!r.check(triggers.WJ_ty_support_offer_available.children,ai,scope,{PACKAGE:20}));
 a.artifact_slot_type='miscellaneous';a.is_equipped=true;assert(!r.check(triggers.WJ_ty_support_offer_available.children,ai,scope,{PACKAGE:20}));
 a.is_equipped=false;a.ungiftable=true;assert(!r.check(triggers.WJ_ty_support_offer_available.children,ai,scope,{PACKAGE:20}));
}
for(const gain of [50,100]){
 const entries=one(effects['WJ_ty_support_choose_'+gain],'random_list').children;
 const weights=entries.map(n=>Number(n.key));assert(weights.includes(1)&&Math.max(...weights)===30,'Hooks are rare weighted alternatives, not fixed fallback priority');
}
for(const [gain,id] of [[20,5],[50,11],[100,19]]){
 const entries=one(effects['WJ_ty_support_choose_'+gain],'random_list').children;
 const physician=entries.find(entry=>Number(one(one(entry,'WJ_ty_support_choose_package'),'PACKAGE').value)===id);
 assert.equal(Number(physician.key),3);
}
console.log('PASS 24 native-sent reward packages, rare physician weighting, exact artifact/generation lifecycle, treasury fallback, atomic failure and directed yearly tiers.');

// Native timed flags use 30-day months in this fixture only.
{
 const {ai,q}=packageQuote(7);reply(q);const began=now;draft(ai,[]);ai.currentAttitude=-40;ai.managerReady=false;
 const sent=replies.length;now=began+179;quoteManager(ai,{root:ai});assert.equal(replies.length,sent);
 const other=person('different sender up to expiry');draft(other,[]);other.currentAttitude=-40;
 quoteManager(other,{root:other});assert.equal(replies.length,sent);
 now=began+180;
 chosenPackage=15;quoteManager(ai,{root:ai});chosenPackage=null;assert.equal(replies.length,sent+1);assert.equal(replies.at(-1).wj_ty_support_gain,100);
 reply(replies.at(-1),false);
 const markedUntil=player.expiryFlags[contactFlag];
 assert.equal(markedUntil,now+180);
 const manualDuringCooldown=send(person('manual during cooldown',false),['gold']);reply(manualDuringCooldown);
 assert.equal(player.expiryFlags[contactFlag],markedUntil,'Manual offers neither require nor change the AI cooldown');
 independentQuote();
 player.lists.WJ_ty_support_contacted=[ai];
 player.expiryLists.WJ_ty_support_contacted=new Map([[ai,now+5]]);
 assert(!r.check(triggers.WJ_ty_support_offer_available.children,other,{},{PACKAGE:15}),'Respect an unexpired saved pair even for a different sender');
 now+=5;
 assert(r.check(triggers.WJ_ty_support_offer_available.children,other,{},{PACKAGE:15}),'A saved pair does not renew the cooldown');
}
console.log('PASS half-year pre-boundary blocking / calendar-expiry release, and unchanged manual requests.');

{
 const bad=person('missing active seat');draft(bad,[]);delete bad.vars.wj_ty_seat_2;
 assert(!r.check(triggers.WJ_ty_support_offer_available.children,bad,{},{PACKAGE:2}),'New catalogue preserves real roster/target validation before sending');
}
