"use strict";
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {runner, one, parse, byName} = require('./helpers/ck3_effect_harness');
const read = p => fs.readFileSync(p,'utf8');
const defs = p => byName(parse(read(p)));
const life = defs('common/scripted_effects/WJ_chancellor_lifecycle_effects.txt');
const actions = defs('common/on_action/WJ_chengxiang_ministry_on_actions.txt');
const seat = defs('common/council_positions/WJ_ministry_positions.txt').WJ_minister_cheng_xiang;
const loseSeat = one(seat,'on_lose_position').children;
const chancellor = defs('common/scripted_triggers/WJ_chancellor_triggers.txt');
const regency = defs('common/scripted_triggers/WJ_regency_manual_triggers.txt');
const cycle = 'situation:dynastic_cycle';
// Native court selection is separately covered by chancellor_zhongwai/office_boundaries.
let e;
e = runner({effects:life, triggers:{...chancellor,...regency}, values:{}, primitives:{
 hd_is_any_ministry_title_trigger:t=>!!t.ministry,
 always:(_,s,n)=>n.value==='yes',
 game_start_date:(c,_,n)=>c.bookmark===n.value,
 has_trait:(c,s,n)=>(c.traits||[]).includes(n.value),
 has_title_law:(c,s,n)=>c.laws.includes(n.value), has_realm_law:(c,s,n)=>c.law===n.value,
 has_council_position:(c,s,n)=>c.position===n.value,
 is_councillor_of:(c,s,n,p)=>c.councilLiege===e.resolve(n.value,c,s,p),
 is_vassal_or_below_of:(c,s,n,p)=>c.liege===e.resolve(n.value,c,s,p),
 hd_holds_any_ministry_title_trigger:()=>false,
 is_diarch_of_target:(c,s,n,p)=>e.resolve(n.value,c,s,p)?.diarch===c,
 has_diarchy_type:(c,_,n)=>c.diarchy===n.value,
 WJ_rf_has_fief:c=>c.titles.some(t=>Object.hasOwn(t.vars||{},'wj_rf_rank')),
},onEffect(n,c,s,p){
 const run=nodes=>e.execute(nodes,c,s,p);
 if(n.key==='clear_saved_scope'){delete s[n.value];return true;}
 if(['remove_localized_text','set_de_jure_liege_title','set_title_name','set_definitive_form','WJ_zw_grant_chancellor'].includes(n.key))return true;
 if(n.key==='add_character_flag'){
  assert(c.is_alive,'the engine refuses flags on dead characters');
  c.flags.push(n.children?one(n,'flag').value:n.value);return true;
 }
 if(n.key==='add_trait'){if(!c.traits.includes(n.value))c.traits.push(n.value);return true;}
 if(n.key==='remove_trait'){c.traits=c.traits.filter(x=>x!==n.value);return true;}
 if(n.key==='remove_character_modifier'){c.modifiers=c.modifiers.filter(x=>x!==n.value);return true;}
 if(n.key==='got_minister_position_effect'){
  c.position=one(n,'MINISTER_POSITION').value;
  c.councilLiege=s.councillor_liege;
  c.councilLiege.diarch=c;
  c.militaryPower=true;
  return true;
 }
 if(n.key==='hd_court_prepare_regency_effect'){
  assert.equal(one(n,'OFFICE').value,'title:e_WJ_minister_cheng_xiang');
  c.handovers=(c.handovers||0)+1;return true;
 }
 if(n.key==='WJ_yangwang_exit_effect')return true;
 if(n.key==='hd_court_release_effect'){delete c['title:h_china'].vars.hd_court_regent;return true;}
 if(n.key==='WJ_zw_clear'){c.militaryPower=false;c.militaryCleanup=(c.militaryCleanup||0)+1;return true;}
 if(['WJ_reconcile_contract_privileges_effect','WJ_protect_hereditary_appointments'].includes(n.key)){return true;}
 if(n.key==='create_title_and_vassal_change'){s[one(n,'save_scope_as').value]={changes:[]};return true;}
 if(n.key==='change_liege'){e.resolve(one(n,'change').value,c,s,p).changes.push([c,e.resolve(one(n,'liege').value,c,s,p)]);return true;}
 if(n.key==='resolve_title_and_vassal_change'){for(const[v,l]of e.resolve(n.value,c,s,p).changes)v.liege=l;return true;}
 if(n.key==='every_held_title'){
  for(const t of c.titles)if(e.check(one(n,'limit').children,t,{...s,prev:c},p))
   e.execute(n.children.filter(x=>x.key!=='limit'),t,{...s,prev:c},p);
  return true;
 }
 if(n.key==='every_vassal'){for(const v of c.vassals||[])e.execute(n.children,v,{...s,prev:c},p);return true;}
 if(n.key==='while'){let count=e.number(one(n,'count'),c,s,p);while(count-->0&&e.check(one(n,'limit').children,c,s,p))run(n.children.filter(x=>!['count','limit'].includes(x.key)));return true;}
 if(n.key==='always_fire_councillor'){
  const target=e.resolve(n.value,c,s,p);
  assert(target.is_alive,'the native death flow owns removal of the seat');
  c.firings=(c.firings||0)+1;
  assert.equal(c.firings,1,'no recursive second firing');
  // Notify while the seat is still reported as occupied.
  e.execute(loseSeat,target,{...s,councillor_liege:c});
  delete target.position;
  return true;
 }
 if(n.key==='destroy_title'){
  const t=e.resolve(n.value,c,s,p);
  c.destroyed=(c.destroyed||0)+1;
  assert.equal(c.destroyed,1,'no recursive second title destruction');
  e.execute(one(actions.WJ_cx_title_destroyed,'effect').children,c,{...s,landed_title:t});
  delete t.holder;
  c.titles=c.titles.filter(x=>x!==t);
  return true;
 }
 if(n.key==='end_diarchy'){delete c.diarch;return true;}
 if(n.key==='add_realm_law_skip_effects'){c.law=n.value;return true;}
 if(n.key==='WJ_sync_grand_secretariat_effect'){c.sync=(c.sync||0)+1;return true;}
 if(n.key==='send_interface_toast'){(c.toasts||=[]).push(one(n,'title').value);return true;}
 if(n.key==='trigger_event'){(c.events||=[]).push({id:n.children?one(n,'id').value:n.value,scopes:{...s}});return true;}
 if(n.key==='switch'){const branch=n.children.find(x=>x.key===e.resolve(one(n,'trigger').value,c,s,p));if(branch)run(branch.children);return true;}
 if(n.key==='change_diarchy_swing'){c.diarchy_swing+=Number(n.value);return true;}
 if(n.key==='set_diarchy_swing'){c.diarchy_swing=Number(n.value);return true;}
 if(n.key==='add_title_law'){c.laws=[n.value];c.awards=(c.awards||0)+1;return true;}
}});
function setup(){
 const emperor={traits:[],vars:{},is_alive:true,is_adult:true,is_incapable:false,is_ai:false,highest_held_title_tier:6,law:'WJ_grand_chengxiang_law',diarchy_swing:80,diarchy:'grand_secretariat',has_active_diarchy:true,governmentFlags:['government_is_celestial']};
 emperor.top_liege=emperor;
 const han={holder:emperor,vars:{}},title={vars:{},laws:['WJ_chancellor_life_law']};
 const c={is_ai:false,vars:{wj_cx_court:han},flags:[],titles:[title],is_alive:true,is_adult:true,is_imprisoned:false,is_incapable:false,prestige_level:4,governmentFlags:["government_is_celestial"],highest_held_title_tier:5,top_liege:emperor,liege:emperor,position:'WJ_minister_cheng_xiang',councilLiege:emperor,modifiers:[],vassals:[],militaryPower:true};
 title.holder=c; emperor.diarch=c; emperor.titles=[han];
 c[cycle]={};
 Object.defineProperty(c,'vassal_count',{get:()=>c.vassals.length});
 for(const x of [emperor,c,han,title])Object.assign(x,{'title:h_china':han,'title:e_WJ_minister_cheng_xiang':title,'title:e_minister_chancellor':{}});
 return {c,emperor,han,title,s:{root:c,current_date:1}};
}
// Fief succession uses WJ_rf.8 (the full handoff runs in fief_qin_succession).
// Neither an unmarked title gain nor the retired decision may seat a family heir.
{
 assert(!defs('common/decisions/WJ_chengxiang_decision.txt').WJ_cx_hereditary_decision);
 assert(!life.WJ_cx_install_inherited_office);
 const petition=defs('common/scripted_effects/WJ_regent_petition_effects.txt');
 assert(!petition.WJ_pr_begin && !petition.WJ_pr_resolve);
 assert(!defs('events/WJ_chancellor_events.txt')['WJ_chancellor.1']);
 const f=setup(), gain=actions.WJ_cheng_xiang_title_gain;
 const s={root:f.c,title:f.title};
 delete f.c.position;
 const allowed=()=>e.check(one(gain,'trigger').children,f.c,s);
 assert(!allowed());
 f.c.flags.push('wj_cx_formal_grant');
 assert(allowed());
 f.title.vars.wj_family_departing=f.c;assert(!allowed());delete f.title.vars.wj_family_departing;
 f.title.holder={};assert(!allowed());f.title.holder=f.c;
 e.execute(one(gain,'effect').children,f.c,s);
 assert.equal(f.c.position,'WJ_minister_cheng_xiang');assert.equal(f.c.councilLiege,f.emperor);
}

{
 const appointmentRules=defs('common/scripted_triggers/WJ_tingyi_appointment_triggers.txt');
 const appointment=appointmentRules.WJ_ty_appointment_chancellor;
 const rankGate=defs('common/scripted_triggers/WJ_ty_peerage_triggers.txt').WJ_ty_peer_advance_actor;
 const promotionRules=runner({
  effects:{},triggers:{...chancellor,...regency,WJ_ty_chancellor_vacant:appointmentRules.WJ_ty_chancellor_vacant},values:{},
  primitives:{
   has_tgp_dlc_trigger:()=>true,
   hd_cycle_phase_is_struggle_trigger:c=>c.phase==='chaos',
   hd_cycle_phase_is_standoff_trigger:c=>c.phase==='standoff',
   has_realm_law:(c,_,n)=>c.law===n.value,
   has_diarchy_type:(c,_,n)=>c.diarchy===n.value,
   is_diarch_of_target:(c,s,n)=>promotionRules.resolve(n.value,c,s)?.diarch===c,
   has_council_position:(c,_,n)=>c.position===n.value,
   is_councillor_of:(c,s,n)=>c.councilLiege===promotionRules.resolve(n.value,c,s),
   has_title_law:(t,_,n)=>t.laws.includes(n.value),
  },
 });
 const {c,emperor,title,s}=setup();
 const check=()=>promotionRules.check(appointment.children,c,s);
 c.phase='chaos';c.merit_level=0;title.is_title_created=false;
 for(const ai of [true,false]){
  emperor.is_ai=ai;delete emperor.puppeteer;
  emperor.diarchy_swing=60;assert(check());
  emperor.diarchy_swing=59;emperor.puppeteer=c;
  assert(!check(),'control alone cannot substitute for the recorded regency');
  emperor.diarchy_swing=60;emperor.diarch={};assert(!check());emperor.diarch=c;
 }
 for(const phase of ['recovery','collapse']){c.phase=phase;assert(!check(),phase);}
 c.phase='standoff';assert(check());
 title.is_title_created=true;assert(!check());title.is_title_created=false;
 emperor['council_task:WJ_minister_cheng_xiang']={councillor:{}};
 assert(!check());delete emperor['council_task:WJ_minister_cheng_xiang'];
 for(const key of ['is_imprisoned','is_incapable']){c[key]=true;assert(!check(),key);c[key]=false;}
 c.is_adult=false;assert(!check());c.is_adult=true;
 c.governmentFlags=[];assert(!check());c.governmentFlags=['government_is_celestial'];
 c.top_liege={};assert(!check());c.top_liege=emperor;
 emperor.diarchy_swing=79;
 assert(!promotionRules.check(rankGate.children,c,s));
 emperor.diarchy_swing=80;
 for(const isAi of [true,false]){
  c.is_ai=isAi;
  assert(promotionRules.check(rankGate.children,c,s),'appointed regents qualify even without hereditary chancellery');
 }
 emperor.law='grand_marshal_law';
 assert(!promotionRules.check(rankGate.children,c,s),'a regent substituting for the appointed office cannot promote a fief');

 console.log('PASS: ordinary chancellorship requires recorded regency at 60, fief promotion at 80.');
}

// The five-hop scope search executes normally but never leaks a "5 times" effect.
{
 const find=(node,key)=>[...(node.key===key?[node]:[]),...(node.children||[]).flatMap(n=>find(n,key))];
 const transfer=find(life.WJ_cx_close_office,'every_vassal')[0];
 const hidden=transfer.children.find(n=>n.key==='hidden_effect');assert(hidden);
 const search=one(hidden,'while');assert.equal(one(search,'count').value,'5');
 assert(!transfer.children.some(n=>n.key==='while'),'no visible loop wrapper');
 assert(transfer.children.some(n=>n.key==='change_liege'),'real transfer stays in the effect description');
 assert.equal(find(life.WJ_cx_close_office,'destroy_title').length,1,'the actual office exit remains visible and unique');
}
// A live dismissal returns vassals to the nearest valid de-jure liege.
{
 const f=setup(),king={highest_held_title_tier:4,top_liege:f.emperor}, county={highest_held_title_tier:2,primary_title:{de_jure_liege:{de_jure_liege:{holder:king}}}},foreign={highest_held_title_tier:3,primary_title:{de_jure_liege:{holder:{highest_held_title_tier:4,top_liege:{}}}}};
 f.c.vassals=[county,foreign];e.run('WJ_cx_abolish',f.c,f.s);
 assert.equal(f.c.destroyed,1);assert.equal(county.liege,king);assert.equal(foreign.liege,f.emperor);
 assert.equal(f.emperor.law,'grand_chancellor_law');assert.equal(f.emperor.sync,undefined);assert.equal(f.c.militaryPower,false);assert.deepEqual(f.emperor.traits,[]);
 assert.equal(f.emperor.firings,1);
 assert.equal(f.han.vars.wj_cx_cleaning,undefined,'crown lock is released');
 f.c.is_alive=false;
 e.execute(loseSeat,f.c,{...f.s,councillor_liege:f.emperor});
 assert.equal(f.c.destroyed,1,'duplicate removal is inert');
 assert.equal(f.c.militaryCleanup,1,'late loss callbacks do not clean the same authority twice');
}
{
 const f=setup();f.title.holder={};f.c.titles=[];delete f.c.position;
 e.run('WJ_cx_abolish',f.c,f.s);
 assert.equal(f.emperor.law,'WJ_grand_chengxiang_law','late old-holder cleanup cannot change a new office holder law');
 assert.deepEqual(f.emperor.traits,[]);
}
// Native death owns removal. Cleanup runs once when the title is destroyed.
{
 const f=setup();
 f.c.is_alive=false;
 e.execute(loseSeat,f.c,{...f.s,councillor_liege:f.emperor});
 assert.equal(f.c.militaryCleanup,undefined);
 assert(!e.check(one(actions.WJ_cx_title_lost,'trigger').children,f.c,{...f.s,title:f.title}));
 delete f.title.holder;f.c.titles=[];
 const scope={...f.s,landed_title:f.title};
 for(let i=0;i<2;i++)e.execute(one(actions.WJ_cx_title_destroyed,'effect').children,f.c,scope);
 assert.equal(f.c.destroyed,undefined);assert.equal(f.emperor.firings,undefined);
 assert.equal(f.emperor.law,'grand_chancellor_law');assert.equal(f.c.militaryCleanup,1);
}
// Native loss can fire before the engine clears the old seat.
for(const path of ['live-seat-loss','live-dismissal']){
 const f=setup();
 f.emperor.vars.hd_dong_fixed_regent=f.c;
 f.han.vars.hd_court_regent=f.c;f.han.vars.hd_court_regent_title=f.title;
 f.c.flags.push('officer_cheng_xiang');
 if(path.endsWith('seat-loss')){
  e.execute(loseSeat,f.c,{...f.s,councillor_liege:f.emperor});
  delete f.c.position;
 }else{
  e.run('WJ_cx_abolish',f.c,f.s);
 }
 assert.equal(f.emperor.firings,path==='live-dismissal'?1:undefined,path);
 assert.equal(f.c.destroyed,1,path);
 assert.equal(f.c.militaryCleanup,1,path);
 assert.equal(f.emperor.diarch,undefined,path);
 assert.equal(f.emperor.law,'grand_chancellor_law',path);
 assert.equal(f.emperor.vars.hd_dong_fixed_regent,undefined,path);
 assert.equal(f.han.vars.hd_court_regent,undefined,path);
 assert.equal(f.han.vars.wj_cx_cleaning,undefined,path);
 if(f.c.is_alive)assert(!f.c.flags.includes('officer_cheng_xiang'),path);
 e.execute(one(actions.WJ_cx_title_destroyed,'effect').children,f.c,{...f.s,landed_title:f.title});
 assert.equal(f.c.militaryCleanup,1,path+' duplicate title callback');
}
{
 const f=setup();
 f.c.bookmark='190.1.1';
 f.c.titles.push({vars:{wj_rf_rank:1}});
 const county={highest_held_title_tier:2,primary_title:{},liege:f.c};
 f.c.vassals=[county];
 e.run('WJ_cx_abolish',f.c,f.s);
 assert.equal(county.liege,f.c,'the next-day fief check owns its vassal transfer');
 assert.equal(f.c.destroyed,1);
}
console.log('PASS: native death and live departure clean up once.');
// The actual leave button enters on_leave_council with the emperor as root.
// No councillor_liege or old seat is needed, and a family heir must not inherit.
{
 const actions=defs('common/on_action/WJ_chengxiang_ministry_on_actions.txt');
 assert(one(one(actions.on_leave_council,'on_actions'),'WJ_cx_resigned'));
 for(const law of ['WJ_chancellor_life_law','noble_family_succession_law']){
  const f=setup(); f.title.laws=[law]; f.title.current_heir={eligible:true};
  delete f.c.position;
  const privateTitle={holder:f.c};f.c.titles.push(privateTitle);
  const vassal={primary_title:{},highest_held_title_tier:2};f.c.vassals=[vassal];
  const s={root:f.emperor,councillor:f.c};
  assert(e.check(one(actions.WJ_cx_resigned,'trigger').children,f.emperor,s));
  e.execute(one(actions.WJ_cx_resigned,'effect').children,f.emperor,s);
  assert.equal(f.title.holder,undefined);
  assert.equal(f.emperor.law,'grand_chancellor_law');assert.equal(f.c.militaryPower,false);
  assert.equal(vassal.liege,f.emperor);assert.deepEqual(f.c.titles,[privateTitle]);
  assert(!e.check(one(actions.WJ_cx_resigned,'trigger').children,f.emperor,s),'duplicate resignation is inert');
 }
}
// Load the historical setup after the lobby, once the real appointment can be installed.
{
 const startup=defs('common/scripted_effects/zz_hd_190_startup_effects.txt');
 const ministry=defs('common/scripted_effects/WJ_ministry_override_effects.txt');
 const f=setup();
 f.c.liege=f.emperor;
 f.emperor.diarchy_swing=5;
 delete f.emperor.diarch;
 for(const scope of [f.c,f.emperor])scope['character:dong_zhuo_2']=f.c;
 for(const id of ['e_minister_chancellor','e_minister_grand_marshal','e_minister_censor','e_minister_of_war']){
  f.emperor['title:'+id]={};
 }
 const history=runner({effects:{...startup,...ministry},primitives:{
  has_diarchy_type:(c,_,n)=>c.diarchy===n.value,
  has_dlc_feature:()=>true,
  is_diarch_valid_trigger:()=>true,
  has_realm_law:(c,_,n)=>c.law===n.value,
 },onEffect(n,c,s,p){
  if(n.key==='switch'){
   const branch=n.children.find(child=>child.key===c.law);
   history.execute(branch.children,c,s,p);return true;
  }
  if(n.key==='add_realm_law_skip_effects'){c.law=n.value;return true;}
  if(n.key==='set_diarch'){c.diarch=history.resolve(n.value,c,s,p);return true;}
  if(n.key==='set_diarchy_swing'){c.diarchy_swing=Number(n.value);return true;}
  if(n.key==='WJ_zw_grant_chancellor')return true;
  if(n.key==='WJ_cx_take_control'){assert.equal(f.emperor.diarchy_swing,60);c.handovers=(c.handovers||0)+1;return true;}
  if(n.key==='trigger_event')return true;
 }});
 assert(one(startup.hd190_after_lobby_effect,'hd190_regency_effect'));
 f.c.is_ai=true;
 f.c.liege={};
 history.run('hd190_regency_effect',f.c,f.s);
 assert.equal(f.emperor.diarchy_swing,5,'a former vassal cannot re-install the historical regency');
 f.c.liege=f.emperor;
 history.run('hd190_regency_effect',f.c,f.s);
 assert.equal(f.emperor.diarchy_swing,60);assert.equal(f.c.handovers,1);
 assert.equal(f.emperor.diarch,f.c);
 assert.equal(f.emperor.vars.hd_dong_fixed_regent,f.c);
 console.log('PASS: 190 post-lobby initialization attaches the existing historical regent and sets the historical swing to 60.');
}
{
 for(const swing of [5,80]){
  const f=setup();delete f.c.vars.wj_cx_court;
  f.c.bookmark='191.1.1';f.c.is_ai=true;f.emperor.diarchy_swing=swing;f.emperor.law='grand_marshal_law';
  e.run('WJ_cx_finish_appointment',f.c,f.s);
  e.run('WJ_cx_finish_appointment',f.c,f.s);
  assert.equal(f.emperor.law,'WJ_grand_chengxiang_law');
  assert.equal(f.emperor.diarchy_swing,Math.max(swing,60));
  assert.equal(f.c.handovers,1);assert.equal(f.emperor.sync,1);
  assert.deepEqual(f.emperor.traits,[]);
 }
 console.log('PASS: formal appointment fixes the regency law and raises swing to at least 60 once.');
}
// Startup XP floors preserve existing profiles; unlanded office holders use the real court owner.
const roads=defs('common/scripted_effects/WJ_office_roads_effects.txt');
let start;
start=runner({effects:roads,triggers:defs('common/scripted_triggers/WJ_starting_career_triggers.txt'),values:{},primitives:{
 has_trait_xp:(c,s,n,p)=>(typeof c.xp==='number'?c.xp:c.xp[p.TRACK])<start.number(one(n,'value'),c,s,p),
 game_start_date:(c,s,n)=>s.startDate===n.value,
 WJ_has_entry_road_trigger:(c,s,n)=>!!c.modifiers?.length===(n.value==='yes'),
 has_council_position:(c,s,n)=>c.position===n.value,
 WJ_mingshi_has_formal_court_office:c=>!!c.has_any_court_position&&!!c.court_owner,
 WJ_langguan_real_emperor_trigger:(c,s,n)=>!!c.emperor===(n.value==='yes'),
 is_noble_family_title:(c,s,n)=>!!c.family===(n.value==='yes'),
},onEffect(n,c,s,p){
 if(n.key==='while'){let count=start.number(one(n,'count'),c,s,p);while(count-->0&&start.check(one(n,'limit').children,c,s,p))start.execute(n.children.filter(x=>!['count','limit'].includes(x.key)),c,s,p);return true;}
 if(n.key==='add_trait_xp'){const amount=start.number(one(n,'value'),c,s,p);if(typeof c.xp==='number')c.xp+=amount;else c.xp[p.TRACK]+=amount;return true;}
 if(n.key==='every_living_character'){for(const x of s.people)start.execute(n.children,x,s,p);return true;}
 if(n.key==='set_global_variable'){s.globalDone=true;return true;}
 if(n.key==='random_list'){start.execute(n.children[0].children,c,s,p);return true;}
 if(n.key==='add_character_modifier'){c.modifiers.push(one(n,'modifier').value);return true;}
 if(n.key==='add_character_flag'){c.flags.push(n.value);return true;}
 if(n.key==='WJ_grant_starting_mingshi_trait_effect'){c.randomAwards=(c.randomAwards||0)+1;return true;}
 if(n.key==='change_merit'){c.merit+=start.number(n,c,s,p);return true;}
}});
for(const xp of [0,25,100,150]){const c={xp};start.run('WJ_starting_track_floor',c,{}, {TRACK:'zili',FLOOR:100});assert.equal(c.xp,Math.max(100,xp));}
const court={governmentFlags:['government_is_celestial']};
const clerk={is_alive:true,emperor:false,governmentFlags:[],titles:[{tier:2,family:true}],is_councillor:true,has_any_court_position:false,liege_or_court_owner:court};
const eligible=c=>start.check(start.triggers.WJ_190_starting_career_eligible.children,c,{});
assert(eligible(clerk),'unlanded family councillor included');
assert(!eligible({...clerk,emperor:true}));
assert(!eligible({...clerk,liege_or_court_owner:{governmentFlags:[]}}),'foreign court excluded');
assert(!eligible({...clerk,is_councillor:false,has_any_court_position:true}),'missing court owner does not pass nullable scope');
assert(eligible({...clerk,is_councillor:false,has_any_court_position:true,court_owner:court}));
// Run both startup passes over the real eligibility and per-character guard.
const nativeCourt={...court,highest_held_title_tier:6};
const person=(fields={})=>({...clerk,vars:{},flags:[],modifiers:[],merit:15000,xp:{zili:150,qingtan:150,jungong:150,zhengji:150},tgp_has_minister_title:false,liege_or_court_owner:nativeCourt,'character:dong_zhuo_2':{},...fields});
const official=person({governmentFlags:court.governmentFlags,titles:[{tier:2,is_landless_type_title:false}],is_councillor:false});
const councillor=person(), emperor=person({emperor:true}),idle=person({is_councillor:false});
const careerScope={startDate:'190.1.1',people:[official,councillor,emperor,idle]};
start.run('WJ_190_starting_career_setup',{},careerScope);
const late=person({merit:0,xp:{zili:0,qingtan:0,jungong:0,zhengji:0}});careerScope.people.push(late);
start.run('WJ_190_starting_career_setup',{},careerScope);
for(const c of [official,councillor,late]){assert.equal(c.modifiers.length,1);assert.equal(c.randomAwards,1);assert(c.flags.includes('wj190_career_initialized'));}
for(const c of [emperor,idle]){assert.equal(c.modifiers.length,0);assert.equal(c.randomAwards,undefined);}
assert.equal(councillor.merit,15000);assert.deepEqual(councillor.xp,{zili:150,qingtan:150,jungong:150,zhengji:150});
assert.equal(late.merit,12000);assert.deepEqual(late.xp,{zili:100,qingtan:100,jungong:25,zhengji:50});
const titles=defs('history/titles/zz_hd_190_titles.txt');
assert.equal(one(one(titles.e_han,'190.1.1'),'holder').value,'0');
assert(!read('common/scripted_effects/zz_hd_190_startup_effects.txt').includes('hd184r_meiguo_create_effect = yes'));
for(const[file,id,seat]of [['00_yuzhou','xun_shuang','councillor_spymaster'],['00_bingzhou','wang_yun','minister_personnel'],['00_jingzhou','huang_wan','councillor_marshal'],['00_sili','yang_biao','councillor_chancellor'],['00_yangzhou','zhou_zhong','councillor_steward'],['00_sili','henan_zhong_003','minister_justice'],['00_sili','ma_ri_di','councillor_court_chaplain'],['east_asian_han_180_200','zhao_qi','minister_works']]){
 const character=defs('history/characters/'+file+'.txt')[id];
 assert(character.children.some(x=>x.key==='190.1.1'&&x.children.some(n=>n.key==='give_council_position'&&n.value===seat)),id+' has native historical seat');
}
const startup=defs('common/scripted_effects/zz_hd_190_startup_effects.txt');
const deathActions = read('common/on_action/death.txt');
assert.doesNotMatch(deathActions, /WJ_court_before_inheritance/);
// Fixed 190 state is loaded before character selection, not generated by a start event.
assert.equal(startup.WJ_190_dong_domain,undefined);
assert.equal(startup.hd190_ministers_effect,undefined);
assert.equal(startup.hd190_fire_extras_effect,undefined);
const amendment=defs('history/titles/zz_hd_190_titles_court.txt');
const at190=(id,key)=>one(one(amendment[id],'190.1.1'),key).value;
assert.equal(at190('e_WJ_minister_cheng_xiang','holder'),'dong_zhuo_2');
assert.equal(at190('e_WJ_minister_cheng_xiang','liege'),'h_china');
assert.equal(at190('k_uuii_sili','liege'),'h_china');
assert.equal(at190('c_uuii_p_891','holder'),'dong_huang');
assert.equal(at190('c_uuii_p_787','holder'),'dong_min');
assert.equal(at190('c_uuii_p_793','holder'),'dong_min');
assert.equal(Object.entries(amendment).filter(([id,n])=>id.startsWith('c_uuii')&&one(n,'190.1.1').children.find(e=>e.key==='holder')?.value==='dong_zhuo_2').length,0);
const dongHistory=one(defs('history/characters/east_asian_liangzhou_180_200.txt').dong_zhuo_2,'190.1.1');
assert.equal(one(dongHistory,'give_council_position').value,'WJ_minister_cheng_xiang');
const fixed=JSON.stringify(one(dongHistory,'effect'));
for(const required of ['WJ_190_starting_career_character','WJ_grand_chengxiang_law','set_diarchy_swing'])assert(fixed.includes(required));
assert(!fixed.includes('set_realm_capital'),'190 chancellor no longer owns the county granted to Dong Min');
const after=JSON.stringify(startup.hd190_after_lobby_effect);
assert(!/hd190_(ministers|fire_extras|court)_effect|WJ_chancellor\.11/.test(after));
const naming=read('events/WJ_chancellor_events.txt');
assert(naming.includes('set_title_name_dynamic = WJ_cx_name_from_text'));
assert(naming.includes('set_title_name_dynamic = WJ_cx_name_from_flag'));
assert(!read('localization/simp_chinese/council/WJ_chancellor_l_simp_chinese.yml').includes('scope:wj_cx_named'));
assert(read('localization/simp_chinese/council/WJ_council_l_simp_chinese.yml').includes("[GetTitleByKey('e_WJ_minister_cheng_xiang').GetNameNoTierNoTooltip]"));
assert(!defs('common/customizable_localization/WJ_name_offices.txt').WJ_ChancellorName);
// Parse all new production files, including event wiring, with the repository parser.
for(const dir of ['common/scripted_effects','common/scripted_triggers','common/script_values','common/on_action','events'])for(const file of fs.readdirSync(dir))if(/^WJ_(chancellor|regent_petition)/.test(file))parse(read(dir+'/'+file));
console.log('PASS: live appointment, departure, 190 startup and office name. Native callback ordering needs CK3.');
