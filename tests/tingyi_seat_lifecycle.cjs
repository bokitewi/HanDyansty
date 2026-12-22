'use strict';
// Production triggers and effects, with CK3's native lists and stories supplied by the fixture.

const assert=require('node:assert/strict');
const {runner,parse,byName,read}=require('./helpers/ck3_effect_harness');
const defs=f=>byName(parse(read('common/'+f+'.txt')));
const effects=defs('scripted_effects/WJ_gs_effects');
const triggers={...defs('scripted_triggers/WJ_tingyi_triggers'),...defs('scripted_triggers/WJ_gs_triggers')};
const {WJ_ty_controller_seat,WJ_ty_row_mode}=defs('script_values/WJ_tingyi_attitude_values');
const values={...defs('script_values/WJ_gs_values'),WJ_ty_controller_seat,WJ_ty_row_mode,WJ_ty_recent_penalty:0};
for(let i=0;i<7;i++){
 values['WJ_ty_weight_'+i]=100;
 values['WJ_ty_agreement_'+i]=40;
 values['WJ_ty_attitude_'+i]=.5;
}
const part=(n,k)=>n.children.find(t=>t.key===k);
const primitives={
 has_variable_list:(c,s,n)=>!!c.lists?.[n.value]?.length,
 any_court_position_holder:()=>false
};
function engineList(r,n,c,s,p){
 if(n.key==='every_in_list'){
  for(const obj of [...(c.lists?.[part(n,'variable').value]||[])]){
   if(r.check(part(n,'limit')?.children||[],obj,s,p))r.execute(n.children.filter(x=>x.key!=='variable'&&x.key!=='limit'),obj,s,p);
  }
  return true;
 }
 if(n.key==='add_to_variable_list'){
  ((c.lists||={})[part(n,'name').value]||=[]).push(r.resolve(part(n,'target').value,c,s,p));return true;
 }
 if(n.key==='clear_variable_list'){(c.lists||={})[n.value]=[];return true;}
 if(n.key==='create_story'){
  assert.equal(part(n,'type').value,'WJ_gs_buffer');
  s[part(n,'save_scope_as').value]={story_owner:c,vars:{}};return true;
 }
 if(n.key==='end_story'){assert(!c.closed);c.closed=true;return true;}
}
const e=runner({effects,values,triggers,primitives,onEffect:(...args)=>engineList(e,...args)});
const emperor={vars:{},is_alive:true,is_ai:true,is_imprisoned:false};
const player=emperor.diarch={vars:{},is_ai:false,is_alive:true,is_imprisoned:false};
const owner={vars:{wj_ty_seat_0:emperor,wj_ty_seat_1:player,wj_ty_proposer:{},wj_ty_emperor:emperor}};
const story={'title:h_china':{holder:emperor},story_owner:owner,vars:{...owner.vars,wj_gs_military:-1,wj_gs_gate:.5,wj_gs_manager:0}};
const v=story.vars;
function refresh(){
 const scopes={wj_gs_case:story,wj_ty_operator:owner};
 const steps=effects.WJ_gs_roster.children;
 const pre=steps.find(x=>x.key==='scope:wj_gs_case').children.filter(x=>x.key==='WJ_gs_keep_ballot');
 assert.equal(pre.length,7);e.execute(pre,story,scopes);
 e.execute(steps.filter(n=>n.key==='WJ_gs_seat'),owner,scopes);
 e.run('WJ_gs_tally',story);
}
const current=()=>e.check(triggers.WJ_ty_roster_current.children,story,{});
const free=()=>e.check(triggers.WJ_gs_free_voice.children,story,{wj_gs_voice:player},{WHO:'scope:wj_gs_voice'});
const cast=(method,n)=>e.run('WJ_gs_cast',story,{wj_gs_voice:player,wj_gs_request:n},{METHOD:method});
function giveSeat(i,who){if(who)owner.vars['wj_ty_seat_'+i]=who;else delete owner.vars['wj_ty_seat_'+i];}
refresh();assert(current());cast(0,-1);
emperor.puppeteer=player;assert(!current());refresh();assert(current());
assert.equal(v.wj_gs_stance_0,-1);assert.equal(v.wj_gs_permitted,undefined);
player.is_imprisoned=true;assert(!current());refresh();assert.equal(v.wj_gs_mode_1,5);assert(current());
player.is_imprisoned=false;assert(!current());refresh();assert.equal(v.wj_gs_stance_1,-1);
delete emperor.puppeteer;assert(!current());refresh();assert.equal(v.wj_gs_stance_0,.5);assert(current());
player.is_ai=true;assert(!current());refresh();assert(current());assert.equal(v.wj_gs_stance_1,-1);
player.is_ai=false;assert(!current());refresh();assert(current());
for(const method of [0,1,2,3]){
 for(const k of Object.keys(v))if(k.startsWith('wj_gs_')&&!['wj_gs_military','wj_gs_gate','wj_gs_manager'].includes(k))delete v[k];
 story.lists={};giveSeat(1,player);giveSeat(2);giveSeat(3);
 player.is_ai=method===1;refresh();cast(method,method===1?50:-1);
 const stance=v.wj_gs_stance_1;
 giveSeat(2,player);refresh();
 assert.equal(v.wj_gs_stance_2,stance);assert.equal(v.wj_gs_contribution_2,stance*100);
 giveSeat(1);refresh();assert.equal(free(),method===0||method===2);
 giveSeat(2,{is_ai:true,is_alive:true,is_imprisoned:false});refresh();
 assert.equal(v.wj_gs_vote_2,undefined);assert.equal(v.wj_gs_promise_2,undefined);
 giveSeat(1,player);refresh();assert.equal(v.wj_gs_stance_1,stance);
 assert.equal(free(),method===0||method===2);
 assert.equal(v.wj_gs_promise_1,method===2?-1:undefined);
 assert.equal(v.wj_gs_lobby_add_1,method===1?50:undefined);
 assert.equal(story.lists.wj_gs_ballots.length,1);
}

// Save and reload a case using the same persistent objects but no runtime scopes.
const saved=structuredClone({story,owner,player});
delete saved.story.vars.wj_gs_voter_1;
e.run('WJ_gs_seat',saved.owner,{wj_gs_case:saved.story,wj_ty_operator:saved.owner},{I:1});
assert.equal(saved.story.vars.wj_gs_voter_1,saved.player);
assert.equal(saved.story.vars.wj_gs_lock_1,true);
assert.equal(saved.story.vars.wj_gs_stance_1,-1);
const records=story.lists.wj_gs_ballots;
const storyDef=defs('story_cycles/WJ_guoshi').WJ_gs_case;
const close=part(storyDef,'on_end').children.find(n=>n.children&&part(n,'limit')?.children.some(t=>t.value==='wj_gs_ballots'));
e.execute([close],story,{});
assert(records.every(c=>c.closed));
assert.equal(part(part(storyDef,'on_owner_death'),'end_story').value,'yes');
for(const path of ['scripted_effects/hd_court_regent_effects','scripted_effects/WJ_ty_official_matters_effects',
 'scripted_effects/WJ_palace_plot','character_interactions/00_puppet_interactions']){
 const body=read('common/'+path+'.txt');
 const clears=body.match(/clear_puppet_status = yes/g);
 assert(clears?.length);
 assert.equal(body.match(/WJ_gs_revoke_proxy = yes\s+clear_puppet_status = yes/g)?.length,clears.length);
}

const trg={...triggers,...defs('scripted_triggers/WJ_ty_support_triggers')};
const emp={is_ai:true,is_alive:true,is_imprisoned:false,titles:[],vars:{}}, han={holder:emp};
const s={'title:h_china':han,story_owner:emp,vars:{wj_gs_until:40,wj_ty_emperor:emp,wj_ty_proposer:emp,wj_gs_permitted:1,wj_gs_score:1050,wj_gs_threshold:700,wj_ty_topic:3},current_date:1};
han.docket=[s];
let x={vars:{wj_gs_view:s},top_liege:emp,'title:h_china':han,titles:[],governmentFlags:['government_is_celestial'],is_ai:false,is_alive:true,is_landed:true,is_imprisoned:false,has_multiple_players:false,is_incapable:false};
const gs=effects;
const action=byName(parse(read('common/character_interactions/WJ_gs_interactions.txt'))).WJ_gs_support_interaction.children.find(n=>n.key==='on_accept').children.find(n=>n.key==='hidden_effect');
const {WJ_ty_open,WJ_ty_return_idle}=defs('scripted_effects/WJ_tingyi_effects');
const chk=runner({effects:{...gs,WJ_ty_open,WJ_ty_return_idle},onEffect:(n,c,sc,p)=>{
 if(engineList(chk,n,c,sc,p))return true;
 if(n.key==='remove_short_term_gold'||n.key==='add_gold'){
  c.gold+=(n.key==='add_gold'?1:-1)*Number(n.value);
  return true;
 }
 return ['WJ_ty_clear_draft','WJ_ty_refresh_seats','WJ_ty_support_discard_courtier','WJ_gs_tally','send_interface_toast'].includes(n.key);
},triggers:trg,primitives:{...primitives,
 any_court_position_holder:()=>false,WJ_ty_memorial_court:()=>true,WJ_ty_memorial_in_realm:()=>true,is_vassal_or_below_of:c=>c.top_liege===emp,
 is_diarch_of_target:c=>emp.diarch===c,is_councillor_of:()=>false,has_court_position:()=>false,
 is_target_in_variable_list:(c,p)=>c.docket.includes(p.root.vars.wj_gs_view)
}});
function check(n){return chk.check(trg[n].children,x,{root:x,current_date:1})}

emp.puppeteer=x;
function attempt(tag,puppet) {
 chk.run("WJ_ty_open",x,{root:x,actor:x,puppet:puppet?emp:undefined,puppet_or_actor:puppet?emp:x,is_puppet_action:puppet});
 x.vars.wj_ty_topic=3; assert.equal(x.vars.wj_ty_proposer,puppet?emp:x,tag);assert(check('WJ_ty_session'));
}


attempt('opened',true);
emp.diarch=x;assert(check('WJ_ty_session'));attempt('personal seat',false);attempt('proxy seat',true);
chk.run('WJ_ty_return_idle',x,{root:x});assert.equal(x.vars.wj_ty_proposer,emp);
attempt('ordinary reentry',false);attempt('proxy reentry',true);
delete emp.diarch;x.is_ai=true;assert(!check('WJ_ty_session'));
x.vars.wj_gs_resolving=s;assert(check('WJ_ty_session'));delete x.vars.wj_gs_resolving;x.is_ai=false;
s.story_owner=x;
const reader={...x,vars:{wj_gs_view:s},gold:200};
const requester={...x,vars:{wj_gs_view:s},highest_held_title_tier:4,gold:200,is_ai:false,has_multiple_players:true};
emp.diarch=reader; emp.top_liege=emp;
Object.assign(s.vars,{wj_ty_seat_0:emp,wj_ty_seat_1:reader,wj_gs_voter_1:reader,wj_ty_open:1,wj_ty_office:2, wj_gs_serial:17});
function test(n,c,extra={},par={}){return chk.check(trg[n].children,c,{root:c,current_date:5,...extra},par)}


assert(!check('WJ_gs_can_conclude'),'outside reader');
assert(test('WJ_gs_can_conclude',reader));
reader.is_incapable=true;assert(!test('WJ_gs_can_conclude',reader));reader.is_incapable=false;
reader.is_imprisoned=true;assert(!test('WJ_gs_can_conclude',reader));reader.is_imprisoned=false;
reader.has_multiple_players=true;assert(!test('WJ_gs_can_conclude',reader));reader.has_multiple_players=false;
assert(test('WJ_gs_can_conclude',reader));delete emp.diarch;assert(!test('WJ_gs_can_conclude',reader));
emp.diarch=reader;
reader.has_multiple_players=x.has_multiple_players=true;
const mail={root:reader,current_date:5,actor:requester,recipient:reader,wj_gs_case:s,wj_ty_member:reader,wj_ty_payer:requester,wj_gs_request:.5,wj_ty_support_gold:1,wj_ty_support_treasury:0,wj_ty_support_weak:0,wj_ty_support_hook:0,wj_ty_support_prestige:0,wj_ty_support_influence:0};
for(const step of ['live','lost','replaced','ended']){
 if(step==='lost')delete emp.puppeteer;
 if(step==='replaced')emp.puppeteer={is_alive:true};
 if(step==='ended'){
  emp.puppeteer=x;emp['title:h_china']=han;
  const copy=()=>({...s,vars:{...s.vars}});
  const second=copy(),passed=copy(),own=copy(),group=copy(),personal=copy();
  passed.vars.wj_gs_result=1;own.story_owner=emp;group.vars.wj_ty_pq_author=x;personal.vars.wj_ty_proposer=x;
  han.lists={wj_gs_cases:[s,second,passed,own,group,personal]};
  const outer={root:x,wj_gs_case:passed};
  chk.run('WJ_gs_revoke_proxy',emp,outer);
  assert.equal(outer.wj_gs_case,passed);assert(s.closed&&second.closed);
  assert(!passed.closed&&!own.closed&&!group.closed&&!personal.closed);
  delete emp.puppeteer;emp.puppeteer=x;assert(!test('WJ_gs_active',s));
  const crown=defs('on_action/hd_court_on_actions').WJ_gs_crown_change;
  han.holder={'title:h_china':han};han.lists.wj_gs_cases=[passed,own,personal];
  chk.execute(part(crown,'effect').children,han.holder,{root:han.holder,title:han});
  assert(own.closed&&personal.closed&&!passed.closed);
  han.holder=emp;assert(!test('WJ_gs_active',own));
 }
 delete s.vars.wj_gs_promise_1;delete s.vars.wj_gs_vote_1;requester.gold=reader.gold=200;
 chk.execute(action.children,reader,{...mail});
 assert.equal(test('WJ_gs_active',s),step==='live');
 assert.equal(test('WJ_gs_can_vote',reader,{},{N:1}),step==='live');
 reader.has_multiple_players=false;assert.equal(test('WJ_gs_can_conclude',reader),step==='live');reader.has_multiple_players=true;
 assert.equal(requester.gold,step!=='live'?200:50);
 assert.equal(reader.gold,step!=='live'?200:350);
 assert.equal(s.vars.wj_gs_promise_1,step!=='live'?undefined:.5);
}

// A delayed .0005 must use the reader still sitting in this court, not the story owner.
{
 const immediate=part(byName(parse(read('events/WJ_guoshi_events.txt')))['WJ_guoshi.0005'],'immediate');
 const checks=part(immediate.children.find(n=>n.key==='else_if'),'limit').children;
 let second=false;
 const gates=runner({triggers:trg,primitives:{
  ...primitives,WJ_ty_memorial_court:()=>true,WJ_ty_memorial_in_realm:()=>true,
  is_vassal_or_below_of:c=>c.top_liege===emp,is_diarch_of_target:c=>emp.diarch===c,
  is_councillor_of:()=>false,has_court_position:()=>false,any_player:()=>second,
  is_target_in_variable_list:(c,q)=>c.docket.includes(q.wj_gs_case)
 }});
 const fresh={...s,closed:false,vars:{...s.vars,wj_gs_serial:21}};
 delete fresh.vars.wj_gs_result;han.docket=[fresh];
 reader.vars.wj_gs_view=fresh;
 const context={root:x,current_date:10,wj_gs_reader_now:reader,wj_gs_case:fresh};
 const permit=()=>gates.check(checks,x,context);
 assert(permit());second=true;assert(!permit());second=false;assert(permit());
 emp.diarch=x;assert(!permit());emp.diarch=reader;
 reader.vars.wj_gs_view=s;assert(!permit());reader.vars.wj_gs_view=fresh;
 fresh.vars.wj_ty_proposer=reader;assert(permit()); // a proposer need not have a free vote
 fresh.vars.wj_ty_proposer=emp;
 delete emp.puppeteer;assert(!permit());
 chk.execute(immediate.children,x,context);
 assert(fresh.closed);assert.equal(fresh.vars.wj_gs_retry,undefined);
 assert.equal(fresh.vars.wj_gs_result,3);
 emp.puppeteer=x;assert(!permit());
}
{
const old={is_alive:true}, ruler={is_alive:true}, author={is_alive:true};
let han={holder:old};
const doc={vars:{wj_ty_topic:3,wj_ty_office:2,wj_ty_emperor:old,wj_ty_proposer:author,wj_gs_until:31},'title:h_china':han};
const challenger={vars:{wj_ty_topic:3,wj_ty_office:2,wj_ty_emperor:ruler},'title:h_china':han};
han.lists={wj_gs_cases:[doc]};
const e=runner({triggers,primitives:{any_in_list:(ctx,s,n,params)=>{
 const name=n.children.find(t=>t.key==='variable').value;
 return ctx.lists[name].some(x=>e.check(n.children.filter(t=>t.key!=='variable'),x,{...s,prev:ctx},params))
}}});
function chk(key,c){return e.check(triggers[key].children,c,{root:c,current_date:10})}
function snap(name,active,allow){let a=chk('WJ_gs_active',doc), u=chk('WJ_gs_unique',challenger);console.log(name,a,u);assert.equal(a,active);assert.equal(u,allow)}
snap('old same office',true,false);
han.holder=ruler;snap('new holder, old file retained',false,true);
challenger.vars.wj_ty_office=4;snap('new holder, other office',false,true);
}
console.log('PASS court seats, overlapping offices, player takeover, proxy loss, delayed letters and succession.');
