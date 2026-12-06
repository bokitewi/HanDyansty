'use strict';
// node tests/tingyi_personnel_ai.cjs. Runs actual shared commit/title callbacks.
// Native notification delivery and the political total are explicit fixture inputs;
// the common vote formula and notifications retain their own production tests.
const assert=require('node:assert/strict');
const {read,parse,byName,one}=require('./helpers/ck3_effect_harness');
const {r,world,review,assign,positions,triggers,effects,values,external}=require('./tingyi_appointments.cjs');
const defs=p=>byName(parse(read(p)));
Object.assign(triggers,defs('common/scripted_triggers/WJ_ty_personnel_ai_triggers.txt'));
Object.assign(triggers,defs('common/scripted_triggers/WJ_regency_and_capital_triggers.txt'),defs('common/scripted_triggers/WJ_ty_support_triggers.txt'));
Object.assign(triggers,defs('common/scripted_triggers/WJ_tingyi_removal_triggers.txt'));
triggers.WJ_ty_execute_valid=defs('common/scripted_triggers/WJ_tingyi_triggers.txt').WJ_ty_execute_valid;
Object.assign(effects,defs('common/scripted_effects/WJ_ty_personnel_ai_effects.txt'));
Object.assign(effects,defs('common/scripted_effects/WJ_tingyi_memorial_effects.txt'));
Object.assign(values,defs('common/script_values/WJ_ty_personnel_ai_values.txt'));
values.WJ_ty_ai_case_bonus=defs('common/script_values/WJ_tingyi_values.txt').WJ_ty_ai_case_bonus;
const nativeBonus=values.WJ_ty_ai_reward_supervision;
values.WJ_ty_total=c=>c.score;
// Observe dispatch, without simulating an engine player inbox.
effects.WJ_ty_reward_broadcast=byName(parse('WJ_ty_reward_broadcast = { save_scope_value_as = { name = personnel_notice value = flag:$RESULT$ } }')).WJ_ty_reward_broadcast;
delete external.WJ_ty_execute_valid;
external.has_relation_rival=(c,s,n,p)=>(c.rivals||[]).includes(r.resolve(n.value,c,s,p));
external.is_powerful_vassal=(c,s,n)=>!!c.powerful===(n.value==='yes');
external.opinion=(c,s,n,p)=>{
 const target=r.resolve(one(n,'target').value,c,s,p),value=one(n,'value'),actual=c.opinions?.get(target)||0,want=r.resolve(value.value,c,s,p);
 return {'>':actual>want,'>=':actual>=want,'<':actual<want,'<=':actual<=want,'=':actual===want}[value.op];
};
function ready(office=2,occupied=false){
 const w=world(office,occupied);
 w.op.is_ai=true;w.emp.diarch=w.op;w.emp.puppeteer=w.op;w.op.vars.wj_peer_rank=1;
 Object.assign(w.op.vars,{wj_ty_personnel_ai:1,wj_ty_proposer:w.op,wj_ty_tier:1});delete w.op.vars.wj_ty_open;
 r.run('WJ_ty_refresh_seats',w.op,w.s);review(w);
 return w;
}
let count=0;const test=(name,fn)=>{fn();count++;console.log('PASS '+name);};
test('a real seated AI session validates without a player window, only for ordinary personnel matters',()=>{
 const w=ready();assert(r.check(triggers.WJ_ty_personnel_ai_session.children,w.op,w.s));
 assert(r.check(triggers.WJ_ty_draft_valid.children,w.op,w.s));
 assert(!w.op.vars.wj_ty_open);
 for(const office of [1,5,11,12]){w.op.vars.wj_ty_office=office;assert(!r.check(triggers.WJ_ty_personnel_ai_session.children,w.op,w.s));}
 w.op.vars.wj_ty_office=2;w.op.is_imprisoned=true;assert(!r.check(triggers.WJ_ty_personnel_ai_session.children,w.op,w.s));
});
test('AI appointments, replacement and reciprocal swap execute the existing real title chain once',()=>{
 for(const role of ['emperor','emperor-no-regent','regent'])for(const occupied of [false,true])for(const source of [false,true]){
  const w=ready(2,occupied);
  if(role.startsWith('emperor')){w.emp.vars={...w.op.vars,wj_ty_proposer:w.emp};w.op=w.emp;w.s.root=w.emp;if(role==='emperor-no-regent')delete w.emp.diarch;r.run('WJ_ty_refresh_seats',w.op,w.s);}
  if(source)assign(w.target,w.emp,positions[3],w.s);
  review(w);assert(r.check(triggers.WJ_ty_personnel_ai_case_legal.children,w.op,w.s));
  const before=w.s.calls.length;
  r.run('WJ_ty_personnel_ai_submit',w.op,w.s);
  assert.equal(w.target.council_task?.position,positions[2]);
  if(source&&occupied)assert.equal(w.old.council_task?.position,positions[3]);
  assert.equal(w.s.personnel_notice,'flag:personnel_appointed');
  assert(!w.op.vars.wj_ty_personnel_ai&&!w.op.vars.wj_ty_open&&!w.op.vars.wj_ty_personnel_ai_executing);
  assert(w.s.calls.length>before);const after=w.s.calls.length;r.run('WJ_ty_personnel_ai_submit',w.op,w.s);assert.equal(w.s.calls.length,after);
 }
});
test('refused score, imprisoned supervisor and changed incumbent cannot be turned into a native assignment',()=>{
 for(const change of [w=>{w.op.score=0;},w=>{w.op.is_imprisoned=true;},w=>{delete w.emp['council_task:'+positions[2]].councillor;}]){
  const w=ready(2,true);change(w);const before=w.s.calls.length;r.run('WJ_ty_personnel_ai_submit',w.op,w.s);assert.equal(w.s.calls.length,before);assert(!w.target.council_task);
 }
});
test('the AI supervisor bonus is one total-only share and excludes public petitions and player proposals',()=>{
 for(const [ai,publicCase,supervisor,expected]of [[true,false,true,100],[true,true,true,0],[false,false,true,0],[true,false,false,0]]){
  const w=ready();w.op.is_ai=ai;if(publicCase)w.op.vars.wj_ty_memorial=1;if(!supervisor)w.op.vars.wj_ty_seat_1=w.regent;
  assert.equal(r.resolve('WJ_ty_ai_reward_supervision',w.op,w.s),expected);
 }
});
test('one selected office compares real legal courtier and vassal pools and prepares the native swap snapshot',()=>{
 const w=ready(2,true);const aide=w.char('local unlanded aide');aide.is_ruler=false;aide.is_landed=false;aide.liege_or_court_owner=w.regent;aide.diplomacy=100;
 w.target.diplomacy=20;w.old.diplomacy=2;w.emp.vassals=[w.target,w.regent];w.regent.vassals=[];w.regent.courtiers=[aide];w.emp.courtiers=[];
 for(const person of w.all)Object.defineProperty(person,'WJ_ty_personnel_ai_candidate_value',{get:()=>r.resolve('WJ_ty_personnel_ai_candidate_value',person,w.s)});
 delete w.op.vars.wj_ty_target;r.run('WJ_ty_appointment_snapshot',w.op,w.s);
 r.run('WJ_ty_personnel_ai_nominate',w.op,w.s);assert.equal(w.op.vars.wj_ty_target,w.target);assert.notEqual(w.op.vars.wj_ty_target,aide);
 assert.equal(w.op.vars.wj_ty_incumbent,w.old);assert(r.check(triggers.WJ_ty_appointment_valid.children,w.op,w.s));
});
test('a kingdom official cannot use personnel petitions, while a real imperial non-seat minister can appoint through the same commit',()=>{
 const w=world(2,false);w.op.is_ai=false;w.op.prestige=100;
 assign(w.op,w.emp,positions[14],w.s);w.emp.diarch=w.regent;w.op.highest_held_title_tier=5;w.op['title:e_minister_of_justice'].tier=5;
 Object.assign(w.op.vars,{wj_ty_memorial:1,wj_ty_topic:3,wj_ty_proposer:w.op,wj_ty_tier:1});
 assert(r.check(triggers.WJ_ty_memorial_personnel_author.children,w.op,w.s));
 r.run('WJ_ty_refresh_seats',w.op,w.s);review(w);
 assert(r.check(triggers.WJ_ty_memorial_can_submit.children,w.op,w.s));
 r.run('WJ_ty_memorial_submit',w.op,w.s);
 assert.equal(w.op.prestige,50);assert.equal(w.target.council_task?.position,positions[2]);assert.equal(w.s.personnel_notice,'flag:personnel_appointed');assert(w.op.vars.wj_ty_memorial_cooldown);
 const local=world();local.op.is_ai=false;local.emp.diarch=local.regent;local.op.highest_held_title_tier=4;
 assert(!r.check(triggers.WJ_ty_memorial_personnel_author.children,local.op,local.s));
});
test('the actual puppeteer can seek a vacant chancellorship with or without a seat of their own',()=>{
 const w=ready();
 assert(r.check(triggers.WJ_ty_personnel_ai_seeks_chancellor.children,w.op,w.s));
 r.run('WJ_ty_personnel_ai_seek_chancellor',w.op,w.s);
 assert.equal(w.op.vars.wj_ty_office,1);assert.equal(w.op.vars.wj_ty_target,w.op);assert.equal(w.op.vars.wj_ty_appointment_ty38,1);
 assert(r.check(triggers.WJ_ty_personnel_ai_case_legal.children,w.op,w.s));
 r.run('WJ_ty_personnel_ai_submit',w.op,w.s);
 assert.equal(w.op.council_task?.position,positions[1]);assert.equal(w.s.personnel_notice,'flag:personnel_appointed');
 const outside=ready();outside.emp.diarch=outside.regent;outside.op.merit_level=0;delete outside.op.vars.wj_peer_rank;
 r.run('WJ_ty_refresh_seats',outside.op,outside.s);outside.op.vars.wj_ty_memorial=1;
 assert(r.check(triggers.WJ_ty_personnel_ai_can_consider.children,outside.op,outside.s));
 r.run('WJ_ty_personnel_ai_seek_chancellor',outside.op,outside.s);
 assert(!outside.op.vars.wj_ty_memorial);
 assert(r.check(triggers.WJ_ty_personnel_ai_case_legal.children,outside.op,outside.s));
 r.run('WJ_ty_personnel_ai_submit',outside.op,outside.s);
 assert.equal(outside.op.council_task?.position,positions[1]);
 for(const invalid of ['occupied','not-puppeteer','imprisoned','emperor','other-nominee','low-score']){
  const x=ready();delete x.op.vars.wj_ty_target;r.run('WJ_ty_appointment_snapshot',x.op,x.s);
  if(invalid==='occupied')assign(x.old,x.emp,positions[1],x.s);
  if(invalid==='not-puppeteer')x.emp.puppeteer=x.regent;
  if(invalid==='imprisoned')x.op.is_imprisoned=true;
  if(invalid==='emperor'){x.emp.vars={...x.op.vars,wj_ty_proposer:x.emp};x.op=x.emp;}
  if(['occupied','not-puppeteer','imprisoned','emperor'].includes(invalid))assert(!r.check(triggers.WJ_ty_personnel_ai_seeks_chancellor.children,x.op,x.s),invalid);
  r.run('WJ_ty_personnel_ai_seek_chancellor',x.op,x.s);
  if(invalid==='other-nominee'){x.op.vars.wj_ty_target=x.target;assert(!r.check(triggers.WJ_ty_personnel_ai_session.children,x.op,x.s));}
  if(invalid==='low-score')x.op.score=0;
  const before=x.s.calls.length;r.run('WJ_ty_personnel_ai_submit',x.op,x.s);assert.equal(x.s.calls.length,before,invalid);
  if(invalid==='occupied')assert.equal(x.old.council_task?.position,positions[1]);
 }
});
test('hooks on a player emperor neither qualify the claimant nor get spent',()=>{
 const w=ready();
 w.emp.is_ai=false;delete w.emp.puppeteer;w.op.strongHook=w.emp;
 const canSeek=()=>r.check(triggers.WJ_ty_personnel_ai_seeks_chancellor.children,w.op,w.s);
 assert(!canSeek());
 w.emp.puppeteer=w.op;
 assert(canSeek());
 r.run('WJ_ty_personnel_ai_seek_chancellor',w.op,w.s);
 r.run('WJ_ty_personnel_ai_submit',w.op,w.s);
 assert.equal(w.op.council_task?.position,positions[1]);
 assert.equal(w.op.strongHook,w.emp);
});
test('AI selection uses actual job skills and bounded merit/power considerations; TY38 has no emperor-as-supervisor fallback',()=>{
 const w=ready(9);w.target.diplomacy=10;w.target.intrigue=20;w.target.merit_level=7;
 assert.equal(r.resolve('WJ_ty_personnel_ai_candidate_value',w.target,w.s),74);
 w.target.powerful=true;assert.equal(r.resolve('WJ_ty_personnel_ai_candidate_value',w.target,w.s),94);
 const x=ready();r.run('WJ_ty_personnel_ai_seek_chancellor',x.op,x.s);
 delete x.emp.diarch;r.run('WJ_ty_refresh_seats',x.op,x.s);
 assert(!r.check(triggers.WJ_ty_personnel_ai_case_legal.children,x.op,x.s),'TY38 requires the actual regent supervisor');
});
test('emperor/regent AI may consider all implemented portfolios; other seats stay in their own portfolio and public petition rights remain',()=>{
 for(const [office,appointment,removal,reward]of [[10,false,true,true],[7,false,false,false],[6,false,false,false],[8,false,false,true],[9,false,false,false]]){
  const w=world();delete w.op.vars.wj_ty_open;w.emp.diarch=w.regent;
  if([7,8,9].includes(office)){if(office===8)assign(w.op,w.emp,positions[13],w.s);w.op.court[positions[office]]=w.emp;w.emp.courtHolders[positions[office]]=w.op;}
  else assign(w.op,w.emp,positions[office],w.s);
  assert.equal(r.check(triggers.WJ_ty_personnel_ai_appointment_portfolio.children,w.op,w.s),appointment,positions[office]);
  assert.equal(r.check(triggers.WJ_ty_personnel_ai_removal_portfolio.children,w.op,w.s),removal,positions[office]);
  assert.equal(r.check(triggers.WJ_ty_reward_ai_can_open.children,w.op,w.s),reward,positions[office]);
  assert.equal(r.check(triggers.WJ_ty_personnel_ai_can_consider.children,w.op,w.s),appointment||removal,positions[office]);
 }
 const w=ready();assert(r.check(triggers.WJ_ty_personnel_ai_appointment_portfolio.children,w.op,w.s));
 Object.assign(w.op.vars,{wj_ty_topic:4,wj_ty_dismiss_kind:1,wj_ty_removal_mode:1});
 assert(r.check(triggers.WJ_ty_personnel_ai_session.children,w.op,w.s),'regent may draft a removal supervised by the secretariat');
 assert(r.check(triggers.WJ_ty_reward_ai_can_open.children,w.op,w.s),'regent may initiate reward cases');
 assert(r.check(triggers.WJ_ty_personnel_ai_appointment_portfolio.children,w.emp,w.s),'emperor may nominate even while a regent is present');
 assert(r.check(triggers.WJ_ty_personnel_ai_removal_portfolio.children,w.emp,w.s),'emperor may initiate ordinary removals');
 assert(r.check(triggers.WJ_ty_reward_ai_can_open.children,w.emp,w.s),'emperor may initiate reward cases');
 const publicCase=world();delete publicCase.op.vars.wj_ty_open;publicCase.emp.diarch=publicCase.regent;assign(publicCase.op,publicCase.emp,positions[14],publicCase.s);
 publicCase.op.highest_held_title_tier=5;publicCase.op['title:e_minister_of_justice'].tier=5;
 assert(r.check(triggers.WJ_ty_personnel_ai_can_consider.children,publicCase.op,publicCase.s));
 assert(r.check(triggers.WJ_ty_memorial_can_open.children,publicCase.op,publicCase.s),'public petitions remain available outside a deliberation seat');
});
test('dismissal lottery excludes empty, friendly, self, protected and tenure-locked incumbents before choosing',()=>{
 const choose=(w,dismiss)=>{w.s.wj_ty_operator=w.op;r.run('WJ_ty_personnel_ai_choose_office',w.op,w.s,{DISMISS:dismiss});};
 const w=ready(2,true);w.op.opinions=new Map([[w.old,-80]]);choose(w,true);
 assert.deepEqual(w.s.officeChoices,[{office:2,weight:1}]);assert.equal(w.op.vars.wj_ty_incumbent,w.old);
 for(const reason of ['empty','friendly','self','tenure','blocked','chancellor']){
  const x=ready(2,reason!=='empty');x.op.opinions=new Map([[x.old,-80]]);
  if(reason==='friendly')x.op.opinions.set(x.old,-60);
  if(reason==='self')assign(x.op,x.emp,positions[2],x.s);
  if(reason==='tenure')x.old.tenure=true;
  if(reason==='blocked')x.old.vars.block_fire_councillor=x.emp;
  if(reason==='chancellor')x.old.titles.push(x.old['title:e_WJ_minister_cheng_xiang']);
  choose(x,true);assert.deepEqual(x.s.officeChoices,[],reason);
  assert(!x.op.vars.wj_ty_office&&!x.op.vars.wj_ty_incumbent,reason+' clears a stale prior selection');
 }
 for(const office of [7,8,9]){
  const x=ready();x.target.court[positions[office]]=x.emp;x.emp.courtHolders[positions[office]]=x.target;
  choose(x,true);assert.deepEqual(x.s.officeChoices,[],positions[office]+' friendly');
  x.target.rivals=[x.op];choose(x,true);assert.deepEqual(x.s.officeChoices,[{office,weight:1}]);
  assert.equal(x.op.vars.wj_ty_incumbent,x.target);
 }
 const a=ready(2,true);choose(a,false);
 assert.equal(a.s.officeChoices.length,12);assert.equal(a.s.officeChoices.find(x=>x.office===2).weight,1);
 assert(a.s.officeChoices.filter(x=>x.office!==2).every(x=>x.weight===12),'appointment vacancies retain their original priority');
});
console.log(count+' personnel AI integration groups passed. Native controller timing / long-game frequency: NOT TESTED.');
