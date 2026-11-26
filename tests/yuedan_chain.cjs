'use strict';
// Real new event branches; activity iterators, RNG and native resources use the existing fixture.
const assert=require('node:assert/strict');
const {read,parse,byName,one}=require('./helpers/ck3_effect_harness');
const {engine,guestScene,event}=require('./qingyi_rework.cjs');
Object.assign(engine.values,Object.fromEntries(Object.entries(byName(parse(read('common/script_values/WJ_qingyi_values.txt')))).filter(([k])=>/^WJ_qingyi_yd_(identity|ally_learning|friend_learning)/.test(k))));
Object.assign(engine.triggers,byName(parse(read('common/scripted_triggers/WJ_yinshi_triggers.txt'))));
Object.assign(engine.values,{minor_prestige_value:75,minor_influence_value:30,WJ_qingyi_yd_duel_target:10,
 WJ_qingyi_yd_identity_value:byName(parse(read('common/script_values/WJ_qingyi_values.txt'))).WJ_qingyi_yd_identity_value});
function cast(party=false){const s=guestScene();s.host.gold=100;for(const p of s.activity.people){p.is_adult=true;p.is_imprisoned=false;}s.activity.phase='qingyi_phase_pinren';s.activity.vars={wj_yd_active:true,wj_yd_vote_round:1};s.host.vars.hd_party_court=true;s.root.top_liege=s.host;s.root.learning=12;s.root.prestige=300;s.root.influence=100;s.root.governmentFlags=['government_has_influence'];
 const who=(group,learning)=>({is_alive:true,is_adult:true,is_imprisoned:false,is_ai:true,gold:100,learning,activity:s.activity,top_liege:s.host,vars:{wj_yd_host:s.host,wj_yd_round:1,wj_yd_bonus:0,hd_party_my_court:s.host,hd_party_my_group:group,hd_party_my_stance:'flag:neutral'}});
 s.target=who('flag:hanmen',20);s.ally=who('flag:shizu',14);s.activity.people.push(s.target,s.ally);s.root.vars.wj_yd_voted_for=s.target;
 if(party)Object.assign(s.root.vars,{hd_party_my_court:s.host,hd_party_my_group:'flag:shizu',hd_party_my_stance:'flag:neutral'});
 engine.execute(one(event('3102'),'immediate').children,s.root,s);return s;}
function option(ev,key){const walk=n=>[n,...(n.children||[]).flatMap(walk)];return ev.children.find(n=>n.key==='option'&&walk(one(n,'name')).some(x=>x.value===ev.key+'.'+key));}
function play(id,key,s){const o=option(event(id),key);assert(o,key);assert(engine.check(one(o,'trigger').children,s.root,s),id+'.'+key);engine.execute([one(o,'if')],s.root,s);return o;}
for(const key of ['a','party','d']){const s=cast(true);assert.equal(s.wj_yd_party_ally,s.ally);const o=play('3102',key,s);if(key==='a'){assert.equal(s.target.vars.wj_yd_bonus,2);assert.equal(s.root.change_merit,150);assert.equal(s.root.add_prestige,-75);assert.equal(s.ally.opinions[0].value,-15);}if(key==='party'){assert.equal(s.root.vars.wj_yd_voted_for,s.ally);assert.equal(s.root.power,20);assert.equal(s.target.vars.wj_yd_bonus,0);}const before=JSON.stringify([s.root.change_merit,s.root.power,s.target.vars.wj_yd_bonus]);engine.execute([one(o,'if')],s.root,s);assert.equal(JSON.stringify([s.root.change_merit,s.root.power,s.target.vars.wj_yd_bonus]),before);assert.equal(s.notifications.filter(n=>n!=='WJ_qingyi_discussion_lapsed').length,1);}
for(const mutate of [s=>s.root.vars.hd_party_my_group='flag:wuxun',s=>s.target.vars.hd_party_my_group='flag:shizu',s=>s.activity.people=s.activity.people.filter(x=>x!==s.ally),s=>s.activity.vars.wj_yd_vote_round=2,s=>s.activity.vars.wj_yd_done=true]){const s=cast(true);mutate(s);const o=option(event('3102'),'party');assert(!engine.check(one(o,'trigger').children,s.root,s));engine.execute([one(o,'if')],s.root,s);assert(!s.root.power);assert.equal(s.target.vars.wj_yd_bonus,0);}
for(const key of ['a','b','d']){const s=cast();assert(!s.wj_yd_party_ally);play('3102',key,s);assert.equal(s.notifications.length,1);if(key==='a')assert.equal(s.root.change_merit,100);if(key==='b'){assert.equal(s.root.influence,70);assert.equal(s.target.vars.wj_yd_bonus,2);}}
function reveal(friend=true,self=true){const s=guestScene();s.host.gold=100;for(const p of s.activity.people){p.is_adult=true;p.is_imprisoned=false;}s.activity.vars.wj_yd_done=true;s.root.learning=12;s.root.vars.wj_yd_class=6;s.wj_yd_winner=self?s.root:s.wj_qingyi_partner;s.activity.vars.wj_yd_winner=s.wj_yd_winner;s.wj_qingyi_partner.learning=18;s.wj_qingyi_partner.is_adult=true;s.wj_qingyi_partner.is_imprisoned=false;if(friend)s.wj_qingyi_partner.friends=[s.root];engine.execute(one(event('3401'),'immediate').children,s.root,s);return s;}
for(const key of ['a','study','rest']){const s=reveal();assert.equal(s.wj_yd_friend,s.wj_qingyi_partner);const o=play('3401',key,s);assert.equal(s.notifications.length,1);if(key==='a'){assert.equal(s.root.add_learning_lifestyle_xp,600);assert.equal(s.root.add_prestige,-100);assert.equal(s.wj_yd_friend.add_prestige,150);}if(key==='study'){assert.equal(s.root.add_learning_lifestyle_xp,350);assert.deepEqual(s.root.modifiers,['WJ_yinshi_joint_inquiry_modifier']);}const xp=s.root.add_learning_lifestyle_xp;engine.execute([one(o,'if')],s.root,s);assert.equal(s.root.add_learning_lifestyle_xp,xp);}
for(const self of [true,false])for(const key of self?['a','study','rest']:['b','observe','leave']){const s=reveal(false,self);assert(!s.wj_yd_friend);play('3401',key,s);assert.equal(s.notifications.length,1);}
{const s=reveal();s.activity.people=s.activity.people.filter(x=>x!==s.wj_yd_friend);assert(!engine.check(one(option(event('3401'),'a'),'trigger').children,s.root,s));}
for(const key of ['a','b','c']){const s=guestScene();s.host.gold=100;for(const p of s.activity.people){p.is_adult=true;p.is_imprisoned=false;}s.wj_yd_winner=s.root;engine.execute(one(event('3501'),'immediate').children,s.root,s);const o=play('3501',key,s);assert.equal(s.notifications.length,1);if(key==='a'){assert.equal(s.root.gold,80);assert.equal(s.host.gold,120);}const gold=s.root.gold;engine.execute([one(o,'if')],s.root,s);assert.equal(s.root.gold,gold);}
console.log('PASS: new Yuedan party/generic canvassing, pending vote switch, no duplicate bonuses, identity/round/departure guards, winner/friend/observer responses, remote payment and replay. Native RNG/rendering NOT RUN.');

for(const lose of [false,true]){const s=cast();s.duelLose=lose;play('3102','c',s);assert.equal(s.target.vars.wj_yd_bonus,lose?-1:3);assert.equal(s.notifications.length,1);assert.equal(lose?s.root.add_prestige:s.root.change_merit,lose?-75:200);}
{const s=cast(true);play('3102','party',s);s.wj_yd_voter=s.root;s.lists={wj_yd_round_list:[s.target,s.ally]};s.ally.vars.wj_yd_votes=0;s.target.vars.wj_yd_votes=0;engine.run('WJ_qingyi_yuedan_cast_vote_effect',s.root,s);assert.equal(s.ally.vars.wj_yd_votes,1);assert.equal(s.target.vars.wj_yd_votes,0);assert(!('wj_yd_voted_for'in s.root.vars));}
{const s=cast();engine.execute(one(event('3101'),'immediate').children,s.root,s);s.wj_yd_c1=s.target;assert(engine.check(one(option(event('3101'),'c1'),'trigger').children,s.root,s));s.activity.phase='qingyi_phase_dingping';s.activity.vars.wj_yd_vote_round=2;s.target.vars.wj_yd_round=2;assert(!engine.check(one(option(event('3101'),'c1'),'trigger').children,s.root,s));}
console.log('PASS: both native-duel branches settle once; changed recommendation produces exactly one final ballot; old ballot cannot cross into a later phase.');

{const {byName,one}=require('./helpers/ck3_effect_harness');const fx=byName(parse(read('common/scripted_effects/WJ_qingyi_yuedan_effects.txt'))).WJ_qingyi_yuedan_award_effect;const walk=n=>[n,...(n.children||[]).flatMap(walk)];const loop=walk(fx).find(n=>n.key==='every_in_list'&&walk(n).some(x=>x.key==='trigger_event'&&x.value==='WJ_qingyi.3501'));const s=guestScene();for(const round of [1,2,3]){const person={is_ai:false,is_alive:true,vars:{wj_yd_round:round}};assert.equal(engine.check(one(loop,'limit').children,person,s),round>=2);}}

// Native option names require a text field around dynamic descriptions. Eligibility
// execution alone did not catch the former blank winner labels or wrong-role rows.
function label(n,s){
 if(n.value)return n.value;
 if(n.key==='name')return label(one(n,'text'),s);
 if(n.key==='triggered_desc')return engine.check(one(n,'trigger').children,s.root,s)?label(one(n,'desc'),s):undefined;
 for(const child of n.children||[]){const result=label(child,s);if(result)return result;}
}
for(const [friend,self,wanted]of [[true,true,['friend.a','friend.b','friend.c']],[false,true,['a','study','rest']],[false,false,['b','observe','leave']]]){
 const s=reveal(friend,self),opts=event('3401').children.filter(n=>n.key==='option');
 const visible=opts.filter(o=>engine.check(one(o,'trigger').children,s.root,s)||(o.children.some(n=>n.key==='show_as_unavailable')&&engine.check(one(o,'show_as_unavailable').children,s.root,s)));
 assert.equal(visible.length,3,'Only the recipient role should have option rows');
 assert.deepEqual(visible.map(o=>label(one(o,'name'),s)),wanted.map(k=>'WJ_qingyi.3401.'+k));
 for(const opt of visible)assert(engine.check(one(opt,'trigger').children,s.root,s));
}
// Gift amount is calculated once for the actual donor, not again in the richer
// host's scope. Native short_term_gold and income quotes are explicit fixtures.
{
 const oldQuote=engine.values.minor_gold_value;engine.values.minor_gold_value=c=>c.giftQuote||30;
 try{
  function gifts(){const s=guestScene();s.host=s.root;s.activity.activity_host=s.root;s.activity.phase='qingyi_phase_pinren';s.root.giftQuote=90;
   const donor=gold=>{const p={is_alive:true,is_adult:true,is_ai:true,gold,giftQuote:30,traits:['greedy'],activity:s.activity,vars:{}};Object.defineProperty(p,'short_term_gold',{get(){return this.gold;}});return p;};
   s.poor=donor(5);s.rich=donor(60);s.activity.people=[s.root,s.poor,s.rich];return s;}
  const s=gifts();assert(engine.check(one(event('1008'),'trigger').children,s.root,s));engine.execute(one(event('1008'),'immediate').children,s.root,s);
  assert.equal(s.wj_qingyi_partner,s.rich);assert.equal(s.wj_qingyi_gift_amount,30);
  s.rich.giftQuote=90;play('1008','a',s);assert.equal(s.root.gold,130);assert.equal(s.rich.gold,30);assert.equal(s.poor.gold,5);
  const broke=gifts();broke.rich.gold=5;broke.wj_qingyi_partner=s.rich;broke.wj_qingyi_gift_amount=100;
  assert(!engine.check(one(event('1008'),'trigger').children,broke.root,broke));engine.execute(one(event('1008'),'immediate').children,broke.root,broke);assert(!broke.wj_qingyi_partner);assert.equal(broke.wj_qingyi_gift_amount,undefined);
  const spent=gifts();engine.execute(one(event('1008'),'immediate').children,spent.root,spent);spent.rich.gold=0;
  assert(!engine.check(one(option(event('1008'),'a'),'trigger').children,spent.root,spent));const cash=spent.root.gold;engine.execute([one(option(event('1008'),'a'),'if')],spent.root,spent);assert.equal(spent.root.gold,cash);assert.equal(spent.rich.gold,0);
  for(const key of ['b','c'])assert(engine.check(one(option(event('1008'),key),'trigger').children,spent.root,spent));
 }finally{engine.values.minor_gold_value=oldQuote;}
}
// These are weekly-pool conversations in any discussion phase, not the actual
// conclusion windows. Keep their text from announcing the entire activity's end.
{
 const sources=read('localization/simp_chinese/event/WJ_qingyi_events_l_simp_chinese.yml')+'\n'+read('localization/simp_chinese/mechanisms/WJ_qingyi_yuedan_l_simp_chinese.yml');
 for(const id of ['1007','2007','2009'])for(const row of sources.split(/\r?\n/).filter(l=>new RegExp('^ WJ_qingyi\\.'+id+'\\.(t|desc):').test(l)))assert(!/散席|清议结束|品评已经结束/.test(row),id+' prematurely concludes the activity');
}
console.log('PASS: native dynamic option text fields, three role-specific reveal rows, funded real donor and fixed payer quote, no money creation on late insolvency, phase-neutral weekly scenes. Engine UI rendering: NOT RUN.');
