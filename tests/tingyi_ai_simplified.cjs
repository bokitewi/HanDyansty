'use strict';
// Production AI effects, matter bonus, capacity, vote bands, weights and manager gate.
// Native office membership, unmodified social/issue raw scores and RNG are explicit fixtures.
const assert=require('node:assert/strict');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=p=>byName(parse(read(p)));
const effects=Object.assign({},...['WJ_ty_support_effects','WJ_ty_reward_ai_effects','WJ_ty_personnel_ai_effects'].map(n=>defs('common/scripted_effects/'+n+'.txt')));
const triggers=Object.assign({},...['WJ_tingyi_triggers','WJ_ty_support_triggers'].map(n=>defs('common/scripted_triggers/'+n+'.txt')));
for(const n of ['WJ_ty_session','WJ_ty_inner','WJ_ty_actual_seat'])delete triggers[n];
const values=Object.assign({},...['WJ_tingyi_values','WJ_ty_new_matters_values','WJ_tingyi_attitude_values'].map(n=>defs('common/script_values/'+n+'.txt')));
for(const n of ['WJ_ty_emperor_age_weight','WJ_ty_emperor_diplomacy_weight','WJ_ty_emperor_stewardship_weight','WJ_ty_emperor_intrigue_weight','WJ_ty_military_score','WJ_ty_military_weight'])values[n]=0;
let r,draws=[];
for(let i=0;i<7;i++)values['WJ_ty_agreement_'+i]=(c,s)=>{const m=c.vars['wj_ty_seat_'+i];if(!m)return 100;const observer=m.puppeteer||m;return (observer===c.vars.wj_ty_proposer?100:observer.raw)+r.number(values.WJ_ty_ai_persuasion_score,c,{...s,wj_ty_observer:observer});};
r=runner({effects,triggers,values,primitives:{
 always:(c,s,n)=>n.value==='yes', has_trait:()=>false,
 WJ_ty_actual_seat:c=>!!c.seated,
 WJ_ty_session:()=>true,WJ_ty_inner:()=>true,
 has_realm_law:()=>false, any_court_position_holder:()=>false,
 WJ_ty_capital_environment:c=>!!c.capitalEnvironment,
 is_target_in_variable_list:(c,s,n,p)=>(c.lists[one(n,'name').value]||[]).includes(r.resolve(one(n,'target').value,c,s,p)),
},onEffect(n,c,s,p){
 if(n.key==='clear_variable_list'){delete c.lists[n.value];return true;}
 if(n.key==='add_to_variable_list'){const list=c.lists[one(n,'name').value]||=[];const t=r.resolve(one(n,'target').value,c,s,p);if(!list.includes(t))list.push(t);return true;}
 if(n.key==='random_list'){
  draws=n.children.filter(b=>/^\d+$/.test(b.key)).map(b=>{let w=Number(b.key);if(!r.check(b.children.find(x=>x.key==='trigger')?.children||[],c,s,p))w=0;for(const m of b.children.filter(x=>x.key==='modifier'))if(r.check(m.children.filter(x=>x.key!=='factor'),c,s,p))w*=r.number(one(m,'factor'),c,s,p);return{b,w};});
  const picked=draws.toSorted((a,b)=>b.w-a.w)[0];if(picked?.w>0)r.execute(picked.b.children.filter(x=>!['trigger','modifier'].includes(x.key)),c,s,p);return true;
 }
 if(n.key==='WJ_ty_appointment_snapshot'){c.snapshotted=true;return true;}
 if(['add_gold','remove_short_term_gold','remove_treasury','add_prestige','change_influence','add_hook','use_hook','run_interaction'].includes(n.key))throw Error('NPC political calculation attempted resource/interaction effect '+n.key);
}});
function world(topic=2){
 const people=Array.from({length:7},()=>({is_ai:true,is_alive:true,is_imprisoned:false,seated:true,raw:7,prestige_level:0,influence:0,gold:0,prestige:0,treasury:0,diarchy_swing:0,vars:{},lists:{}}));
 const actor=people[5],king=people[0];Object.assign(actor.vars,{wj_ty_proposer:actor,wj_ty_emperor:king,wj_ty_topic:topic,wj_ty_tier:1,wj_ty_reward_ai:1});people.forEach((c,i)=>actor.vars['wj_ty_seat_'+i]=c);return{actor,king,people,s:{root:actor,current_date:1000}};
}
let w=world();let base=r.resolve('WJ_ty_total',w.actor,w.s);assert.equal(base,260,'Self seat only');assert(base<r.resolve('WJ_ty_threshold',w.actor,w.s),'A self proposal earns no extra votes');
w=world();w.actor.vars.wj_ty_tier=2;w.actor.prestige_level=5;r.run('WJ_ty_ai_lobby_begin',w.actor,w.s);assert.equal(r.resolve('WJ_ty_ai_persuasion_gain',w.actor,w.s),18);assert(r.resolve('WJ_ty_total',w.actor,w.s)>base,'Actual lobbying still raises the vote');assert.equal(new Set(w.actor.lists.wj_ty_ai_persuaded).size,6);r.run('WJ_ty_ai_lobby_commit',w.actor,w.s);assert(w.actor.vars.wj_ty_ai_lobby_active,'Submission sees the same political score');assert(w.people.every(c=>c.gold===0&&c.prestige===0&&c.treasury===0),'No support economy needed');r.run('WJ_ty_ai_lobby_clear',w.actor,w.s);assert.equal(r.resolve('WJ_ty_total',w.actor,w.s),260,'Political persuasion does not become a year of free paid support');
for(const [topic,extras,expected]of [[3,{wj_ty_office:2,wj_ty_had_incumbent:0},100],[3,{wj_ty_office:2,wj_ty_had_incumbent:1},25],[3,{wj_ty_office:18},25],[3,{wj_ty_office:1},0],[7,{},0],[8,{wj_ty_law_kind:1},0],[8,{wj_ty_law_kind:10},25],[17,{},0],[18,{},0],[20,{},0],[21,{wj_ty_tier:1},50],[21,{wj_ty_tier:2},25],[21,{wj_ty_tier:3},0]]){w=world(topic);Object.assign(w.actor.vars,extras);assert.equal(r.resolve('WJ_ty_ai_case_bonus',w.actor,w.s),expected,'specific matter/subtype bonus '+topic);}
w=world(18);w.actor.vars.wj_ty_new_ai=1;w.actor.vars.wj_ty_seat_1=w.actor;w.actor.prestige_level=5;w.actor.influence=1000;w.people.forEach(c=>c.raw=-100);r.run('WJ_ty_ai_lobby_begin',w.actor,w.s);assert.equal(r.resolve('WJ_ty_ai_persuasion_gain',w.actor,w.s),0);assert(r.resolve('WJ_ty_total',w.actor,w.s)<r.resolve('WJ_ty_threshold',w.actor,w.s),'Great authority does not erase dynastic opposition');w.people.forEach(c=>c.raw=100);assert(r.resolve('WJ_ty_total',w.actor,w.s)>=r.resolve('WJ_ty_threshold',w.actor,w.s),'A genuinely united coalition can still approve a major matter');
// Proposer status alone never adds a second seat.
assert(!values.WJ_ty_ai_portfolio_contribution && !values.WJ_ty_ai_reward_supervision);
// Raw actor, controller and zero/bounded capacity remain separate from vote points.
w=world();w.actor.prestige_level=5;w.actor.influence=1000;assert.equal(r.resolve('WJ_ty_ai_political_capacity',w.actor,w.s),28);w.actor.vars.wj_ty_proposer=w.king;w.king.prestige_level=5;w.king.influence=1000;assert.equal(r.resolve('WJ_ty_ai_political_capacity',w.actor,w.s),30);w.king.puppeteer=w.actor;assert(r.resolve('WJ_ty_ai_political_capacity',w.actor,w.s)<30,'Puppet does not get independent emperor authority');
// Strongly weighted capital appointment is available only for the existing paired-title gap.
w=world(3);w.actor.capitalEnvironment=true;w.king.capital_county={kingdom:{holder:w.king},duchy:{holder:w.king}};r.run('WJ_ty_personnel_ai_choose_office',w.actor,w.s,{DISMISS:'no'});assert.equal(w.actor.vars.wj_ty_office,18);assert.equal(Math.max(...draws.map(x=>x.w)),72);assert(w.actor.snapshotted);
const established=w.people[2];w.king.capital_county.kingdom.holder=established;w.king.capital_county.duchy.holder=established;delete w.actor.vars.wj_ty_office;r.run('WJ_ty_personnel_ai_choose_office',w.actor,w.s,{DISMISS:'no'});assert.notEqual(w.actor.vars.wj_ty_office,18,'High desire does not repeatedly replace an established paired capital governor');
// The manager requirement is its original stance band, never the total-score bonus.
w=world(9);w.actor.vars.wj_ty_proposer={};w.people[2].raw=24;assert(!r.check(triggers.WJ_ty_manager_ready.children,w.actor,w.s));w.people[2].raw=25;assert(r.check(triggers.WJ_ty_manager_ready.children,w.actor,w.s));
console.log('PASS production simplified AI: distinct matter bonuses, political capacity, ordinary fail/pass, major opposition/coalition, zero support transactions, temporary score lifetime, manager bands and capital weight72. Native RNG/clock/MP remain to test.');

// A regent selects the nearest legal lower law for an AI sovereign.
const agenda=defs('common/scripted_effects/WJ_ty_new_matters_ai_effects.txt').WJ_ty_new_ai_law;
const lower=defs('common/scripted_triggers/WJ_ty_law_matters_triggers.txt').WJ_ty_ai_regent_can_lower_authority;
const checkLaw=runner({effects:{WJ_ty_new_ai_law:agenda},triggers:{WJ_ty_ai_regent_can_lower_authority:lower},
 primitives:{
  is_diarch_of_target:(c,s,n)=>c.vars.wj_ty_emperor.diarch===c,
  has_realm_law:(c,s,n)=>c.law===n.value,
  ...Object.fromEntries([0,1,2].map(i=>['WJ_ty_law_legal_celestial_bureaucracy_'+i,c=>c.canLower])),
 },onEffect(n,c,s,p){
  if(n.key==='WJ_ty_law_prepare'){c.vars.wj_ty_law_kind=1;return true;}
  if(['WJ_ty_law_bind_subject','WJ_ty_law_capture_before','WJ_ty_new_ai_finish'].includes(n.key))return true;
 }});
for(const tier of [1,2,3]){
 w=world(8);Object.assign(w.king,{diarch:w.actor,has_active_diarchy:true,canLower:true,law:'celestial_bureaucracy_'+tier});
 assert(checkLaw.check(lower.children,w.actor,w.s));
 checkLaw.run('WJ_ty_new_ai_law',w.actor,w.s,{KIND:1});
 assert.equal(w.actor.vars.wj_ty_law_selected,'flag:celestial_bureaucracy_'+(tier-1));
 w.king.is_ai=false;assert(!checkLaw.check(lower.children,w.actor,w.s));
 w.king.is_ai=true;w.king.canLower=false;assert(!checkLaw.check(lower.children,w.actor,w.s));
}
const annual=defs('common/on_action/WJ_ty_new_matters_ai_on_actions.txt').WJ_ty_new_matters_ai_annual;
const yearlyProposal=one(one(one(annual,'effect'),'random_list'),'1');
for(const gate of ['WJ_ty_nine_candidate','WJ_ty_new_ai_public_district_ready']){
 const option=yearlyProposal.children.find(n=>n.key==='modifier'&&n.children.some(c=>c.key===gate));
 assert.equal(one(option,'factor').value,'4');
}
const districtRoute=yearlyProposal.children.find(n=>n.key==='else_if');
assert.equal(one(one(districtRoute,'limit'),'WJ_ty_new_ai_public_district_ready').value,'yes');
assert.equal(one(districtRoute,'WJ_ty_new_ai_public_district').value,'yes');
// Run the actual annual gates and shared vote threshold against changing vacancies.
{
 const royal=defs('common/scripted_triggers/WJ_ty_official_matters_triggers.txt');
 const heir=defs('common/scripted_triggers/WJ_tianjia_royal_triggers.txt');
 const harem=defs('common/scripted_triggers/WJ_harem_triggers.txt');
 const throne={vars:{}}, king={vars:{},is_at_war:false,consorts:[],children:[],hasMinister:true};
 throne.holder=king;king['title:h_china']=throne;
 const q=runner({values,triggers:{WJ_ty_ai_can_fill_royal:royal.WJ_ty_ai_can_fill_royal,
  WJ_royal_heir_vacant:heir.WJ_royal_heir_vacant,WJ_harem_empress_vacant:harem.WJ_harem_empress_vacant},
  primitives:{
   employs_court_position:c=>c.hasMinister, WJ_inner_emperor_trigger:c=>c===king,
   has_court_position:()=>false,is_diarch_of_target:()=>false,has_realm_law:()=>false,
   not_involved_activity_trigger:c=>!c.busy,
   any_child:(c,s,n,p)=>c.children.some(child=>q.check(n.children,child,s,p)),
   any_consort:(c,s,n,p)=>c.consorts.some(partner=>q.check(n.children,partner,s,p)),
   WJ_royal_prince_candidate:c=>c.eligible,WJ_ty_royal_candidate_for:c=>c.eligible,
   WJ_has_crown_heir_trait:c=>!!c.heir,WJ_royal_crown_prince:c=>!!c.heir,
   has_trait:(c,s,n)=>c.trait===n.value
  }});
 const actor=king;actor.is_ai=true;actor.vars={wj_ty_new_ai:1,wj_ty_emperor:king,wj_ty_proposer:actor};
 const score=(topic,tier)=>{Object.assign(actor.vars,{wj_ty_topic:topic,wj_ty_tier:tier});return q.number(values.WJ_ty_threshold,actor);};
 const proposals=one(one(annual,'effect'),'random_list').children.filter(n=>n.children?.some(c=>c.key==='WJ_ty_royal_ai_fill'));
 assert.equal(proposals.length,2);
 const eligible=i=>q.check(one(one(proposals[i],'modifier'),'NOT').children,actor);
 assert.deepEqual(proposals.map(n=>[n.key,one(one(n,'WJ_ty_royal_ai_fill'),'CHOOSE').value]),[
  ['16','WJ_ty_royal_ai_choose_heir'],['16','WJ_ty_royal_ai_choose_empress']]);
 assert(!eligible(0)&&!eligible(1));
 king.children=[{eligible:true,is_alive:true}];king.consorts=[{eligible:true,is_alive:true}];
 assert(eligible(0)&&eligible(1));assert.equal(score(13,1),250);assert.equal(score(13,3),250);
 king.vars.WJ_royal_heir={heir:true};assert(!eligible(0)&&eligible(1));assert.equal(score(13,1),650);
 delete king.vars.WJ_royal_heir;king.consorts[0].trait='SanGong_GongWei_1';
 assert(eligible(0)&&!eligible(1));assert.equal(score(13,3),650);
 king.hasMinister=false;assert(!eligible(0));king.hasMinister=true;
 assert.equal(score(13,2),750);assert.equal(score(13,4),750);
 assert.equal(score(6,1),700);king.is_at_war=true;assert.equal(score(6,1),450);
 assert.equal(score(6,2),650);assert.equal(score(6,3),700);
 actor.vars.wj_ty_memorial=1;assert.equal(score(6,1),700);delete actor.vars.wj_ty_memorial;
 actor.is_ai=false;assert.equal(score(13,1),650);assert.equal(score(6,1),700);
 console.log('PASS independent royal vacancies, eligible annual offers, AI-only wartime district and royal thresholds.');
}
const seatDraw=one(defs('common/scripted_effects/WJ_ty_new_matters_ai_effects.txt').WJ_ty_governance_pick,'random_list');
for(const [action,weight] of [['1','6'],['2','4']]){
 const option=seatDraw.children.find(n=>n.children?.some(c=>c.key==='WJ_ty_new_ai_district'&&one(c,'ACTION').value===action));
 assert.equal(option.key,weight);
}
console.log('PASS: regency reform, nine gifts, and dedicated AI opportunities for both founding and expanding military districts.');

{
 const pulse = defs('common/on_action/WJ_ty_personnel_ai_on_actions.txt').WJ_ty_personnel_ai_pulse;
 const {WJ_ty_personnel_ai_direct_chancellor_ready: ready} = defs('common/scripted_triggers/WJ_ty_personnel_ai_triggers.txt');
 const {WJ_cx_han_adult} = defs('common/scripted_triggers/WJ_chancellor_triggers.txt');
 const {WJ_regency_celestial_hegemon} = defs('common/scripted_triggers/WJ_regency_manual_triggers.txt');
 const puppetType = one(defs('common/puppets/types/pam_puppet_types.txt').external_ruler_puppet, 'can_have');
 const position = 'WJ_minister_cheng_xiang';
 const titleKey = 'title:e_WJ_minister_cheng_xiang';
 const puppetKey = 'puppet:external_ruler_puppet';
 const puppets = runner({
  effects:{...effects,WJ_gs_revoke_proxy:defs('common/scripted_effects/WJ_gs_effects.txt').WJ_gs_revoke_proxy,...defs('common/scripted_effects/hd_court_regent_effects.txt'),...defs('common/scripted_effects/WJ_chancellor_lifecycle_effects.txt')},
  triggers: {...defs('common/scripted_triggers/WJ_tingyi_memorial_triggers.txt'),...defs('common/scripted_triggers/WJ_tingyi_triggers.txt'),
  ...defs('common/scripted_triggers/WJ_ty_personnel_ai_triggers.txt'),WJ_cx_han_adult,WJ_regency_celestial_hegemon},
  primitives: {
   has_variable_list:()=>false,
   has_tgp_dlc_trigger: () => true, has_pam_dlc_trigger: () => true,
   tgp_has_access_to_ministry_trigger: () => true,
   can_have_external_ruler_puppet_trigger: () => false,
   hd_hw_chen_start_layout_trigger: () => false,
   has_realm_law: (c, s, n) => c.law === n.value,
   is_diarch_of_target: (c, s, n) => puppets.resolve(n.value, c, s).diarch === c,
   is_councillor_of: (c, s, n) => c.employer === puppets.resolve(n.value, c, s),
   has_council_position: (c, s, n) => c.position === n.value,
  },
  onEffect(n, c, s) {
   if (n.key === 'WJ_ty_personnel_ai_consider') { c.ordinaryConsidered = true; return true; }
   if (n.key === 'destroy_title') {
      const title=puppets.resolve(n.value,c,s);
      assert(title===c[titleKey]&&title.holder===c&&!c.employer);
      c.titles=c.titles.filter(t=>t!==title);title.is_title_created=false;delete title.holder;
      return true;
    }
    if (n.key === 'got_minister_position_effect') {
    assert.equal(s.councillor_liege, c.top_liege);
    assert.equal(one(n, 'MINISTER_POSITION').value, position);
    c.titles.push(c[titleKey]); c[titleKey].is_title_created=true; c[titleKey].holder=c;
    if (c.grantSeat) {
      c.position = position; c.liege = c.employer = s.councillor_liege;
      puppets.run('WJ_cx_take_control',c,s);
     }
    return true;
   }
   if (n.key === 'WJ_zw_clear') { c.commandCleared = true; return true; }
   if (n.key === 'add_character_flag') { c.flags.push(n.value); return true; }
   if (n.key === 'clear_puppet_status') { if(c.puppeteer)delete c.puppeteer[puppetKey];delete c.puppeteer;return true; }
    if (n.key === 'remove_puppet_modifiers_effect') return true;
    if (n.key === 'send_interface_toast') { assert.equal(s.wj_cx_freed,c.old);c.notices=(c.notices||0)+1;return true; }
    if (n.key === 'set_puppet') {
     c.attempts=(c.attempts||0)+1;
    assert.equal(one(n, 'type').value, 'external_ruler_puppet');
    assert(puppets.check(puppetType.children, c, s));
    const emperor = puppets.resolve(one(n, 'target').value, c, s);
    assert(!emperor.puppeteer && !c[puppetKey]);
    c[puppetKey] = emperor;
    emperor.puppeteer = c;
    return true;
   }
  },
 });
 const setup = () => {
  const governmentFlags = ['government_is_celestial'];
  const c = {is_ai: true, is_adult: true, is_alive: true, is_imprisoned: false, is_incapable: false,
   grantSeat: true, governmentFlags, vars: {}, titles: [], flags: [], prestige: 0};
  const militaryHolder = {};
  const emperor = {is_ai: true, is_adult: false, is_incapable: false, is_imprisoned: false, has_active_diarchy: true,
   diarch: c, highest_held_title_tier: 6, governmentFlags, law: 'celestial_bureaucracy_2', vars: {wj_zw_holder: militaryHolder},
   ['council_task:' + position]: {}};
  c.top_liege = emperor; emperor.is_alive = true;
  emperor['title:h_china']={holder:emperor};
  c['title:h_china'] = {holder: emperor,vars:{}};
  c[titleKey] = {is_title_created: false};
  return {c, emperor, militaryHolder, s: {root: c}};
 };
 for (const boundary of [
  ({emperor}) => { emperor.is_ai = false; },
  ({emperor}) => { emperor.is_adult = true; },
  ({emperor}) => { emperor.law = 'celestial_bureaucracy_3'; },
  ({emperor}) => { emperor.has_active_diarchy = false; },
  ({emperor}) => { emperor.diarch = {}; },


  ({c}) => { c[titleKey].is_title_created = true; },
  ({emperor}) => { emperor['council_task:' + position].councillor = {}; },
 ]) {
  const trial = setup();
  boundary(trial);
  assert(!puppets.check(ready.children, trial.c, trial.s), boundary.toString());
 }
 for (const state of ['child', 'incapable adult', 'no seat', 'already controlled', 'replace both']) {
  const {c, emperor, militaryHolder, s} = setup();
  if (state === 'incapable adult') Object.assign(emperor, {is_adult: true, is_incapable: true});
  if (state === 'no seat') c.grantSeat = false;
  if(state==='replace both'){emperor.puppeteer={[puppetKey]:emperor};c.old=c[puppetKey]={puppeteer:c,'title:h_china':c['title:h_china']};}
  if (state === 'already controlled') { c[puppetKey] = emperor; emperor.puppeteer = c; }
  assert(puppets.check(one(pulse, 'trigger').children, c, s));
  puppets.execute(one(pulse, 'effect').children, c, s);
  assert.equal(c.vars.wj_ty_personnel_ai_considered, 1);
  assert(!puppets.check(one(pulse, 'trigger').children, c, s));
  assert.equal(emperor.puppeteer === c, c.grantSeat, state);
  assert.equal(militaryHolder.commandCleared === true, c.grantSeat, state);
  assert.equal(c.titles.includes(c[titleKey]),c.grantSeat,state);
  assert.equal(c['title:h_china'].vars.hd_court_regent===c,c.grantSeat,state);
  assert(!c.flags.length);
  if (c.grantSeat) assert(puppets.check(puppetType.children, c, s));
  if(state==='replace both'){assert(!c.old.puppeteer);assert.equal(c.notices,1);}
  puppets.run('WJ_cx_take_control',c,s);
  assert.equal(c.attempts||0,Number(c.grantSeat&&state!=='already controlled'));
  assert.equal(c.notices||0,Number(state==='replace both'));
 }
 const {c, emperor, s} = setup();
 c.prestige = 50;
 emperor.is_adult = true;
 assert(puppets.check(one(pulse, 'trigger').children, c, s));
 puppets.execute(one(pulse, 'effect').children, c, s);
 assert.equal(c.ordinaryConsidered, true);
 console.log('PASS: scripted AI chancellor runs from the personnel pulse and transfers control exactly once after a real seat grant.');
}
