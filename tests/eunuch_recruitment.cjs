'use strict';
const assert=require('node:assert/strict');
const {parse,read,one,runner}=require('./helpers/ck3_effect_harness');
const event=parse(read('events/dlc/ep3/ep3_decisions_events.txt')).children.find(n=>n.key==='ep3_decisions_event.5010');
const option=event.children.find(n=>n.key==='option'&&n.children.some(x=>x.key==='name'&&x.value==='WJ_ty_story_eunuch_recruit_both'));
assert(option);
const source=read('events/dlc/ep3/ep3_decisions_events.txt').slice(option.start,option.end);
assert(!/court_position_grant_effect|WJ_ty_native_court_appoint|WJ_ty_can_open|WJ_ty_inner/.test(source));
assert.equal(option.children.filter(n=>n.key==='pay_treasury_or_gold').length,2);
assert.equal(option.children.filter(n=>n.key==='add_courtier').length,2);
assert(one(option,'hidden_effect').children.some(n=>n.key==='send_interface_toast'));
let engine;
engine=runner({effects:{},triggers:{},values:{low_skill_court_physician_cost:30,high_skill_court_physician_cost:100},primitives:{
 WJ_ty_managed_appointment_employer:(c)=>!!c.isHanSovereign,
 treasury_or_gold:(c,s,n)=>c.money>=engine.number(n,c,s),
},onEffect(n,c,s){
 if(n.key==='pay_treasury_or_gold'){c.money-=engine.resolve(one(n,'value').value,c,s);c.payments++;return true;}
 if(n.key==='add_courtier'){engine.resolve(n.value,c,s).employer=c;c.hired++;return true;}
 if(n.key==='send_interface_toast'){c.notifications++;return true;}
 return false;
}});
function setup(money=130){return {root:{isHanSovereign:true,money,payments:0,hired:0,notifications:0,puppeteer:{}},mediocre_eunuch:{is_alive:true,is_imprisoned:false,is_landed:false},good_eunuch:{is_alive:true,is_imprisoned:false,is_landed:false}};}
let s=setup();assert(engine.check(one(option,'trigger').children,s.root,s),'controlled sovereign can recruit');
engine.execute(option.children.filter(n=>!['name','trigger','show_as_unavailable','show_unlock_reason','ai_chance'].includes(n.key)),s.root,s);
assert.equal(s.root.money,0);assert.equal(s.root.payments,2);assert.equal(s.root.hired,2);assert.equal(s.root.notifications,1);
assert.equal(s.good_eunuch.employer,s.root);assert.equal(s.mediocre_eunuch.employer,s.root);
assert(!engine.check(one(option,'trigger').children,s.root,s),'cannot hire or charge again');
for(const mutate of [s=>s.root.money=129,s=>s.root.isHanSovereign=false,s=>delete s.good_eunuch,s=>s.good_eunuch.is_alive=false,s=>s.good_eunuch.employer={},s=>s.good_eunuch=s.mediocre_eunuch]){s=setup();mutate(s);assert(!engine.check(one(option,'trigger').children,s.root,s));}
console.log('PASS: controlled Han sovereign hires both, native two-cost sum, insufficient/stale/foreign/employed/duplicate guards, one result notification, no appointment. Engine rendering NOT_RUN.');
