'use strict';

// Executes the production AI routes. Engine RNG/relations and the separately tested
// memorial open/submit/settlement APIs are deterministic fixtures here.
const assert = require('node:assert/strict');
const { read, parse, byName, one, runner } = require('./helpers/ck3_effect_harness');
const definitions = file => byName(parse(read(file)));
const effects = definitions('common/scripted_effects/WJ_ty_reward_ai_effects.txt');
const triggers = definitions('common/scripted_triggers/WJ_ty_reward_ai_triggers.txt');
const actions = definitions('common/on_action/WJ_ty_reward_ai_on_actions.txt');
const values = definitions('common/script_values/WJ_tingyi_values.txt');
Object.assign(effects, definitions('common/scripted_effects/WJ_ty_support_effects.txt'));
Object.assign(triggers, definitions('common/scripted_triggers/WJ_ty_support_triggers.txt'));
values.WJ_ty_manager_index=definitions('common/script_values/WJ_ty_new_matters_values.txt').WJ_ty_manager_index;
const consideration = 'WJ_ty_reward_ai_consider';
const yearly = actions.WJ_ty_reward_ai_annual;
assert.equal(one(actions.random_yearly_everyone_pulse, 'on_actions').children[0].key, yearly.key);
assert(one(one(yearly, 'effect'), 'random_list').children.some(n => n.children.some(x => x.key === consideration)));

function character(properties = {}) {
  return { is_ai: true, is_alive: true, is_imprisoned: false, is_landed: false, highest_held_title_tier: 0, gold: 400, prestige: 400, influence: 0,
    traits: [], vars: {}, friends: [], ...properties };
}

function play(properties = {}, agenda = {}) {
  const king = character({ is_ai: false, vars: { wj_ty_open: 1, wj_ty_target: 'separate draft' } });
  king.random_vassal_or_below=properties.random_vassal||[];
  const regent = character();
  const steward = character();
  const author = character({ top_liege: king, 'title:h_china': { holder: king }, ...properties });
  const seats = { 0: king, 1: regent, 2: steward, 5: steward };
  if (agenda.puppet) king.puppeteer = regent;
  const steps = [];
  const scopes = { root: author, current_date: 1000 };
  const r = runner({
    effects, triggers,
    values: {
      WJ_ty_manager_index: values.WJ_ty_manager_index,
      WJ_ty_ai_political_capacity:20, WJ_ty_ai_case_bonus:values.WJ_ty_ai_case_bonus, WJ_ty_ai_persuasion_gain:values.WJ_ty_ai_persuasion_gain,
      WJ_ty_threshold: 400,
      WJ_ty_total: c => (agenda.score ?? 400) +
        (c.lists?.wj_ty_ai_persuaded?.length||0)*(agenda.scoreGain ?? 100),
      WJ_ty_ai_next_gold: c => c.vars.wj_ty_ai_gold_spend + 150,
      WJ_ty_ai_next_treasury: c => c.vars.wj_ty_ai_treasury_spend + 200,
      WJ_ty_support_prestige_reserve: c => c.vars.wj_ty_memorial ? 20:0,
      WJ_ty_support_influence_reserve: 0,
      WJ_ty_chip_gain_gold: Number(values.WJ_ty_chip_gain_gold.value),
      WJ_ty_chip_gain_prestige: Number(values.WJ_ty_chip_gain_prestige.value),
      WJ_ty_chip_gain_influence: Number(values.WJ_ty_chip_gain_influence.value),
      WJ_ty_chip_gain_weak: Number(values.WJ_ty_chip_gain_weak.value),
      WJ_ty_agreement_0: agenda.royal ?? -50, WJ_ty_agreement_1: agenda.regent ?? -50,
      WJ_ty_agreement_2: agenda.manager ?? -50,
      WJ_ty_agreement_5: agenda.manager ?? -50,
      WJ_ty_row_mode: (ctx, s) => s.wj_ty_observer.puppeteer ? 4 : 0,
    },
    primitives: {
      has_trait: (ctx, s, n) => ctx.traits.includes(n.value),
      WJ_ty_memorial_local_eligible: ctx=>!!ctx.localEligible,
      WJ_ty_memorial_can_request_local: ctx=>(ctx.random_vassal||[]).some(c=>c.localEligible),
      has_relation_rival: ctx=>!!ctx.rival,
      WJ_ty_memorial_can_open: () => !agenda.seated && !agenda.foreign,
      WJ_ty_reward_ai_can_open: () => !!agenda.seated,
      WJ_ty_reward_ai_gold_actor: () => !!agenda.seated,
      WJ_ty_reward_ai_merit_actor: () => !!agenda.seated,
      WJ_ty_memorial_in_realm: () => !agenda.foreign,
      WJ_ty_memorial_recipient: ctx => ctx !== king && !ctx.foreign,
      WJ_ty_memorial_can_submit: () => !agenda.blocked,
      WJ_ty_manager_ready: c => !agenda.managerOpposed || (c.lists?.wj_ty_ai_persuaded?.length||0)>0,
      WJ_ty_roster_current: () => true,
      is_target_in_variable_list: (c, s, n, p) => (c.lists?.[one(n,'name').value] || []).includes(r.resolve(one(n,'target').value,c,s,p)),
      WJ_ty_lobby_hook_valid: () => !!agenda.hook,
      WJ_ty_lobby_gold_valid: c => c.gold >= (c.vars.wj_ty_memorial ? 160 : 150),
      WJ_ty_lobby_treasury_valid: () => (agenda.treasury ?? 0) >= 200,
      WJ_ty_support_payment_funds: (c, s, n, p) =>
        c.gold >= r.resolve(one(n, 'GOLD').value, c, s, p) + (c.vars.wj_ty_memorial ? 10 : 0) &&
        (agenda.treasury ?? 0) >= r.resolve(one(n, 'TREASURY').value, c, s, p),
      WJ_ty_lobby_prestige_valid: c => c.prestige >= (c.vars.wj_ty_memorial ? 170 : 150),
      WJ_ty_lobby_influence_valid: ctx => (ctx.influence ?? 0) >= 200 && agenda.influence !== false,
      WJ_ty_lobby_weak_valid: () => agenda.weak !== false,
      'var:wj_kaoke_last_date': (ctx, s, n) => ctx.vars.wj_kaoke_last_date >= r.number(n, ctx, s),
    },
    onEffect(n, ctx, s, p) {
      if (n.key === 'clear_variable_list') { delete (ctx.lists ||= {})[n.value]; return true; }
      if (n.key === 'add_to_variable_list') {
        ((ctx.lists ||= {})[one(n,'name').value] ||= []).push(r.resolve(one(n,'target').value,ctx,s,p));
        return true;
      }
      if (n.key === 'switch') {
        const branch=n.children.find(x=>x.key===r.resolve(one(n,'trigger').value,ctx,s,p));
        if (branch) r.execute(branch.children,ctx,s,p);
        return true;
      }
      if (n.key === 'every_in_list') {
        for (const target of ctx.lists?.[one(n,'variable').value] || []) r.execute(n.children.filter(x=>x.key!=='variable'),target,s,p);
        return true;
      }
      if (n.key === 'clear_saved_scope') { delete s[n.value]; return true; }
      if (['random_relation', 'random_courtier', 'random_close_family_member', 'random_vassal', 'random_vassal_or_below'].includes(n.key)) {
        const pool = n.key === 'random_relation' ? ctx[one(n, 'type').value] : ctx[n.key];
        const target = (pool || []).find(c => r.check(one(n, 'limit').children, c, s, p));
        if (target) r.execute(n.children.filter(c => !['limit', 'type'].includes(c.key)), target, s, p);
        return true;
      }
      if (['WJ_ty_memorial_open', 'WJ_ty_reward_ai_open'].includes(n.key)) {
        steps.push(n.key);
        ctx.vars[n.key === 'WJ_ty_memorial_open' ? 'wj_ty_memorial' : 'wj_ty_reward_ai'] = 1;
        for (const [index, person] of Object.entries(seats)) ctx.vars['wj_ty_seat_' + index] = person;
        ctx.vars.wj_ty_topic=2;ctx.vars.wj_ty_tier=1;
        ctx.vars.wj_ty_emperor = king;
        ctx.vars.wj_ty_proposer = ctx;
        return true;
      }
      if (n.key === 'WJ_ty_memorial_prepare_merit') {ctx.vars.wj_ty_topic=1;steps.push('prepare merit');return true;}
      if (n.key === 'WJ_ty_memorial_prepare_local') {ctx.vars.wj_ty_topic=4;steps.push('prepare local');return true;}
      if (n.key === 'WJ_ty_removal_snapshot') {steps.push(['review',ctx.vars.wj_ty_target]);return true;}
      if (n.key.startsWith('WJ_ty_pay_')) { steps.push([n.key, ctx.vars.wj_ty_lobby]); return true; }
      if (n.key === 'WJ_ty_memorial_submit') {
        steps.push(['submit', ctx.vars.wj_ty_target], 'close');
        delete ctx.vars.wj_ty_memorial;
        delete ctx.vars.wj_ty_reward_ai;
        return true;
      }
      if (n.key === 'WJ_ty_memorial_cleanup') { steps.push('close'); return true; }
      return false;
    },
  });
  if (r.check(one(yearly, 'trigger').children, author, scopes)) r.run(consideration, author, scopes);
  assert.deepEqual(king.vars, { wj_ty_open: 1, wj_ty_target: 'separate draft' });
  return { author, steps, steward, regent, king };
}
const greedy = { traits: ['greedy'] };
const governor=character({localEligible:true,rival:true});
const removal=play({highest_held_title_tier:5, random_vassal:[character({localEligible:false,rival:true}),governor]}, {managerOpposed:true, hook:true});
assert.deepEqual(removal.steps,['WJ_ty_memorial_open','prepare local',['review',governor],['submit',governor],'close']);
for (const props of [{}, { ...greedy, is_ai: false }, { ...greedy, vars: { wj_ty_open: 1 } },
  { ...greedy, is_imprisoned: true }]) assert.deepEqual(play(props).steps, []);
assert.deepEqual(play({...greedy,prestige:0}).steps,[],'public filing still needs its base charge');
{const seated=play({...greedy,prestige:0},{seated:true});assert(seated.steps.some(x=>Array.isArray(x)&&x[0]==='submit'),'seated deliberation has no base filing charge');}
assert.deepEqual(play(greedy, { foreign: true }).steps, []);
assert.deepEqual(play({ ...greedy, vars: { wj_ty_memorial_cooldown: 1 } }).steps, []);
assert.deepEqual(play(greedy, { blocked: true }).steps, ['WJ_ty_memorial_open', 'close']);
let s = play(greedy);
assert.deepEqual(s.steps, ['WJ_ty_memorial_open', ['submit', s.author], 'close']);
s = play({ vars: { wj_kaoke_last_date: 800, wj_kaoke_last_grade: 4 } });
assert.deepEqual(s.steps[1], ['submit', s.author]);
assert.deepEqual(play({ vars: { wj_kaoke_last_date: 600, wj_kaoke_last_grade: 4 } }).steps, []);
const disciple = character();
s = play({ disciple: [character({ foreign: true }), disciple] }, { seated: true });
assert.deepEqual(s.steps, ['WJ_ty_reward_ai_open', ['submit', disciple], 'close']);
s = play(greedy, { managerOpposed: true, hook: true });
assert(!s.steps.some(x=>Array.isArray(x)&&x[0].startsWith('WJ_ty_pay_')));
s = play(greedy, { score: 300, puppet: true });
assert.deepEqual(s.steps, ['WJ_ty_memorial_open', ['submit', s.author], 'close']);
s = play({ ...greedy, gold: 159 }, { managerOpposed: true, manager: 10 });
assert(!s.steps.some(x=>Array.isArray(x)&&x[0].startsWith('WJ_ty_pay_')));
s = play(greedy, { score: 250, royal: -150, regent: -150 });
assert.deepEqual(s.steps, ['WJ_ty_memorial_open', ['submit', s.author], 'close']);

s = play(greedy, { score: 300, puppet: true, treasury: 200 });
assert(!s.steps.some(x=>Array.isArray(x)&&x[0].startsWith('WJ_ty_pay_')));
const planned = play(greedy,{score:200,royal:-50,regent:-50,manager:-50});
const payments = planned.steps.filter(step=>Array.isArray(step)&&step[0].startsWith('WJ_ty_pay_'));
assert.equal(payments.length,0,'NPC political calculation never settles support resources');
assert.equal(new Set(planned.author.lists.wj_ty_ai_persuaded).size,2,'one calculation per actual voter, even with multiple seats');
const short = play(greedy,{score:50,puppet:true});
assert(!short.steps.some(step=>Array.isArray(step)&&step[0].startsWith('WJ_ty_pay_')),'a plan short of the threshold pays nothing');

 // Old saves can contain a landless courtier for whom only court_owner.top_liege reaches Han.
// Execute the actual realm/office gates and the result-recipient filter on this shape.
const memTriggers = definitions('common/scripted_triggers/WJ_tingyi_memorial_triggers.txt');
const courtTriggers = definitions('common/scripted_triggers/WJ_tingyi_triggers.txt');

// The two funding choices preserve the memorial filing money and give the same reward.
const supportEffects = definitions('common/scripted_effects/WJ_tingyi_effects.txt');
Object.assign(supportEffects, definitions('common/scripted_effects/WJ_ty_support_effects.txt'));
for (const [term, treasury, privateGold, expectedTreasury, expectedGold, payout] of [
  ['treasury', 200, 10, 0, 10, 150],
  ['gold', 200, 160, 200, 10, 150],
  ['treasury', 199, 500, 199, 500, 0],
  ['gold', 500, 159, 500, 159, 0],
]) {
  const sovereign = {treasury:9999}, payer = {gold:privateGold,treasury}, observer = {gold:0};
  const filing = {vars:{wj_ty_memorial:true,wj_ty_topic:24,wj_ty_emperor:sovereign,wj_ty_proposer:payer,wj_ty_lobby:observer}};
  const r = runner({effects:supportEffects,values,triggers:{
    WJ_ty_support_payment_funds: courtTriggers.WJ_ty_support_payment_funds,
  },primitives:{
    WJ_ty_lobby_gold_valid:c=>r.check(courtTriggers.WJ_ty_support_payment_funds.children,c,{}, {GOLD:150,TREASURY:0}),
    WJ_ty_lobby_treasury_valid:c=>r.check(courtTriggers.WJ_ty_support_payment_funds.children,c,{}, {GOLD:0,TREASURY:200}),
    WJ_ty_case_support:(_,__,n)=>n.value==='yes',
  },onEffect(n,c,s,p){
    if(n.key==='remove_treasury') c.treasury-=r.number(n,c,s,p);
    else if(n.key==='remove_short_term_gold') c.gold-=r.number(n,c,s,p);
    else if(n.key==='add_gold') c.gold+=r.number(n,c,s,p);
    else if(!['add_to_variable_list','add_character_modifier','WJ_ty_reward_lobby_notice'].includes(n.key)) return false;
    return true;
  }});
  r.run('WJ_ty_pay_'+term,filing,{});
  assert.deepEqual([payer.treasury,payer.gold,observer.gold],[expectedTreasury,expectedGold,payout]);
  assert.equal(sovereign.treasury,9999,'Support spends the proposer treasury, never the emperor treasury');
}
const kingdom = { holder: character({is_alive: true, is_ai: false, governmentFlags: ['government_is_celestial'], highest_held_title_tier: 6}) };
const court = { top_liege: kingdom.holder, governmentFlags: ['government_is_celestial'] };
const oldCourtier = character({
  vars: {}, titles: [], is_alive: true, is_independent_ruler: false,
  governmentFlags: [], top_liege: null, court_owner: court, 'title:h_china': kingdom,
});
const realGates = runner({
  effects: {}, values: {}, triggers: { ...memTriggers, WJ_ty_actual_seat: courtTriggers.WJ_ty_actual_seat },
  primitives: {
    always: (c, s, n) => n.value === 'yes',
    is_diarch_of_target: () => false, is_councillor_of: () => false,
    has_court_position: (c, context, n) => c.position === n.value,
    is_court_position_employer: (c, context, n) => c.position === one(n, 'court_position').value && c.court_owner === court,
  },
});
const gate = (name, c) => realGates.check(memTriggers[name].children, c);
assert(!gate('WJ_ty_memorial_can_open', oldCourtier), 'a courtier without a real office cannot sign a petition');
assert(gate('WJ_ty_memorial_recipient', oldCourtier));
assert(!realGates.check(one(yearly, 'trigger').children, oldCourtier), 'ordinary courtiers are rejected before annual RNG or candidate selection');
const seated = { ...oldCourtier, position: 'favored_minister_court_position' };
assert(!gate('WJ_ty_memorial_can_open', seated));
assert(gate('WJ_ty_reward_ai_can_open', seated));
const locals = [{ ...oldCourtier, is_ai: false }, { ...oldCourtier, is_ai: false, is_landed: true, top_liege: kingdom.holder }];
const foreignPlayer = { ...oldCourtier, is_ai: false, court_owner: { top_liege: {} } };
const actualBroadcast = definitions('common/scripted_effects/WJ_tingyi_memorial_effects.txt').WJ_ty_reward_broadcast_message;
const recipients = one(actualBroadcast, 'every_player');
assert.equal(recipients.children.filter(n => n.key === 'send_interface_message').length, 1);
assert.deepEqual([...locals, foreignPlayer].filter(c => realGates.check(one(recipients, 'limit').children, c)), locals);
assert(!gate('WJ_ty_memorial_can_open', { ...oldCourtier, is_independent_ruler: true }));
console.log('PASS: annual AI route, motives, distinct signatures, bounded zero-transaction political calculation, formal filing and actor-local cleanup.');

const merit=play({traits:['ambitious']});
assert.deepEqual(merit.steps,['WJ_ty_memorial_open','prepare merit',['submit',merit.author],'close']);
assert.deepEqual(play({traits:['ambitious'],vars:{wj_ty_merit_cooldown:1},gold:400}).steps,[]);

const protege=character({traits:['ambitious']});
const sponsored=play({disciple:[protege]}, {seated:true});
assert.deepEqual(sponsored.steps,['WJ_ty_reward_ai_open','prepare merit',['submit',protege],'close']);

// AI only stages offers that move the vote into a useful attitude band.
for(const [properties,agenda,term] of [
 [{influence:200},{manager:10},'influence'],
 [{influence:199},{manager:10},'weak'],
]){
 const x=play({...greedy,gold:159,prestige:169,...properties},{managerOpposed:true,...agenda});
 assert(!x.steps.some(v=>Array.isArray(v)&&v[0].startsWith('WJ_ty_pay_')),'no NPC payment even if '+term+' would have been available');
}
for(const agenda of [{manager:-150},{manager:10,influence:false,weak:false}]){
 const x=play({...greedy,gold:159,prestige:169,influence:200},{managerOpposed:true,...agenda});
 assert(!x.steps.some(step=>Array.isArray(step)&&step[0].startsWith('WJ_ty_pay_')));
}
console.log('PASS: NPC persuasion remains independent of old influence/favor affordability.');


// The retired solo inquiry cannot hold a current AI draft or replace its vote.
for (const file of [
 'common/scripted_effects/WJ_ty_reward_ai_effects.txt',
 'common/scripted_effects/WJ_ty_personnel_ai_effects.txt',
 'common/scripted_effects/WJ_ty_peerage_effects.txt',
 'common/scripted_effects/WJ_ty_new_matters_ai_effects.txt',
]) {
 const source=read(file);
 assert(!/WJ_ty_ai_support|wj_ty_support_waiting|has_multiple_players/.test(source),file);
}
assert(!read('common/script_values/WJ_tingyi_attitude_values.txt').includes('wj_ty_support_stance'));
assert.equal(read('gui/shared/WJ_ty_support_inquiry.gui'),'');
assert.equal(read('common/character_interactions/WJ_ty_ai_support_interaction.txt'),'');
// Existing saved timers discard the abandoned draft and never pay or reschedule.
const retiredEvents=definitions('events/WJ_ty_ai_support_events.txt');
for (const id of [1,2,3]) {
 const author={vars:{wj_ty_support_waiting:1,wj_ty_open:1}};
 const player={vars:{wj_ty_support_request_from:author,wj_ty_support_reply_stance:'flag:support'},lists:{wj_ty_support_quote:['flag:gold']}};
 let closed=0;
 const cleanup=runner({effects:{},triggers:{},values:{},primitives:{},onEffect(node,ctx) {
  if(node.key==='WJ_ty_close'){ctx.vars={};closed++;return true;}
  if(node.key==='clear_variable_list'){delete ctx.lists[node.value];return true;}
  return false;
 }});
 cleanup.execute(one(retiredEvents['WJ_ty_ai_support.'+id],'immediate').children,player,{});
 assert.equal(closed,1);
 assert.deepEqual(author.vars,{});
 assert.deepEqual(player.vars,{});
 assert.deepEqual(player.lists,{});
}
console.log('PASS retired inquiry has no live callers, and saved timers only discard old drafts.');
