'use strict';
// Executes production eligibility/cleanup filters. Native appointment transactions
// and war/title persistence still require an engine test.
const assert = require('node:assert/strict');
const {read, parse, byName, one, runner} = require('./helpers/ck3_effect_harness');
const defs = file => byName(parse(read(file)));
function walk(node, key) {
  return (node.children || []).flatMap(n => [...(n.key === key ? [n] : []), ...walk(n, key)]);
}
const triggers = defs('common/scripted_triggers/WJ_real_fief_triggers.txt');
const engine = runner({effects:{}, values:{}, triggers, primitives:{
  // Fixtures otherwise satisfy the native revocation eligibility rules.
  custom_description:() => true, recent_history:() => false, always:(c,s,n) => n.value === 'yes',
  this:(c,s,n) => c.id === n.value,
}});
const revoke = defs('common/character_interactions/00_revoke_title_interaction.txt').revoke_title_interaction;
const revokeGate = 'WJ_ty_native_local_revoke_allowed';
assert.equal(one(one(revoke,'is_valid_showing_failures_only'),revokeGate).value,'yes');
assert.equal(one(one(one(revoke,'can_send'),'hidden_trigger'),revokeGate).value,'yes');
assert(!one(revoke,'can_send').children.some(n => n.key === revokeGate),'the send-time check must not repeat the tooltip');
const validTitle = one(one(revoke,'has_valid_target'),'scope:target');
const fiefProtection = one(one(validTitle,'trigger_if'),'custom_tooltip');
assert.equal(one(fiefProtection,'text').value,'WJ_rf_title_protected_tt');
const cleanup = one(defs('common/scripted_effects/hd_court_regent_effects.txt').hd_court_strip_office_effect, 'every_held_title');
const wars = ['common/casus_belli_types/00_claim.txt', 'common/casus_belli_types/hd_adv_wars.txt'].map(file => {
  const cb = Object.values(defs(file))[0];
  const targetGuard = one(one(cb,'is_allowed_claim_title'),'custom_tooltip');
  const expansion = walk(cb,'every_held_title').find(n => n.children.some(x => x.key === 'add_to_list' && x.value === 'target_titles'));
  assert(expansion, file);
  return {targetGuard, expansion:one(expansion,'limit')};
});
const ordinary = {vars:{},tier:5,is_landless_type_title:true,is_noble_family_title:false,is_nomad_title:false,is_contested:false};
for (const rank of [1,2]) {
  const fief = {...ordinary,vars:{wj_rf_rank:rank}};
  assert(!engine.check(triggers.title_revocation_standard_can_pick_title_trigger.children,fief));
  assert(!engine.check(one(revoke,'has_valid_target').children,{}, {target:fief}));
  assert(!engine.check(one(cleanup,'limit').children,fief));
  for (const war of wars) {
    assert(!engine.check([war.targetGuard],fief));
    assert(!engine.check(war.expansion.children,fief));
  }
}
assert(engine.check(triggers.title_revocation_standard_can_pick_title_trigger.children,ordinary));
assert(engine.check(one(revoke,'has_valid_target').children,{}, {target:ordinary}));
assert(engine.check(one(cleanup,'limit').children,ordinary),'an actual imperial office is still removed');
for (const war of wars) {
  assert(engine.check([war.targetGuard],ordinary));
  assert(engine.check(war.expansion.children,ordinary));
}
const county = {...ordinary,tier:2,is_landless_type_title:false};
for (const war of wars) assert(engine.check(war.expansion.children,county),'actual land remains transferable');
const transfers = defs('common/character_interactions/00_grant_titles_interaction.txt');
for (const name of ['grant_titles_interaction', 'grant_governorship_interaction']) {
  const grant = transfers[name];
  assert.equal(one(one(one(grant,'can_be_picked_title'),'scope:target'),'WJ_rf_can_grant_title').value, 'yes');
}
for (const name of ['grant_titles_interaction', 'grant_governorship_interaction', 'grant_title_to_new_random_character_interaction']) {
  assert.equal(one(one(transfers[name],'can_send'),'WJ_rf_can_grant_selection').value,'yes');
}
for (const marked of [{wj_rf_rank:1}, {wj_rf_rank:2}, {wj_rf_capital_of:{}}]) {
  assert(!engine.check(triggers.WJ_rf_can_grant_title.children, { vars: marked }));
}
assert(engine.check(triggers.WJ_rf_can_grant_title.children, county));
const confiscation = defs('common/scripted_effects/WJ_tingyi_removal_effects.txt').WJ_ty_removal_revoke_peerage;
for (const rank of [1,2]) {
  const layer = walk(confiscation,'every_in_list').find(n => one(n,'limit').children.some(x => x.key === 'var:wj_rf_rank' && x.value === String(rank)));
  assert(engine.check(one(layer,'limit').children,{vars:{wj_rf_rank:rank}}),'dedicated confiscation still handles both peerage layers');
  assert.equal(one(one(layer,'WJ_rf_dissolve_title'),'HOLDER').value,'scope:wj_ty_target');
}
const resignation = defs('common/decisions/dlc_decisions/ep_3/06_ep3_admin_decisions.txt').renounce_governorship_decision;
const isFiefGate = node => node.children?.some(n => n.key === 'WJ_rf_has_fief' && n.value === 'no');
assert(!resignation.children.some(n => n.key === 'is_valid'));
const refusal = walk(one(resignation, 'is_valid_showing_failures_only'), 'custom_tooltip').find(isFiefGate);
assert.equal(one(refusal, 'text').value, 'WJ_fief_cannot_leave_ministry');
const blocked = defs('common/scripted_guis/WJ_tenure_gui.txt').WJ_fief_resignation_blocked;
for (const titles of [[{vars:{}}], [{vars:{wj_rf_rank:1}}], [{vars:{wj_rf_rank:2}}]]) {
  const player = {titles};
  assert.equal(engine.check(refusal.children.filter(n => n.key !== 'text'), player),
    !engine.check(one(blocked, 'is_valid').children, player));
}
assert.equal(one(one(resignation, 'is_valid_showing_failures_only'), 'WJ_resignation_other_requirements').value, 'yes');
const other = defs('common/scripted_guis/WJ_tenure_gui.txt').WJ_resignation_other_requirements_gui;
assert.equal(one(one(other,'is_valid'),'WJ_resignation_other_requirements').value,'yes');
const decisionGui = read('gui/window_decisions_detail.gui');
const gate = /And\(ObjectsEqual\(GetDecision\('renounce_governorship_decision'\), Decision\.Self\), GetScriptedGui\('WJ_fief_resignation_blocked'\)\.IsValid\(GuiScope\.SetRoot\(GetPlayer\.MakeScope\)\.End\)\)/g;
assert.equal([...decisionGui.matchAll(gate)].length, 2, 'only a fief-blocked resignation changes the requirements section');
assert.match(decisionGui, /type decision_confirm_button = button_primary \{\s*enabled = "\[DecisionDetailView\.CanConfirm\]"\s*tooltip = "\[DecisionDetailView\.GetConfirmTooltip\]"/);
const confirmResignation = defs('events/dlc/ep3/ep3_decisions_events.txt')['ep3_decisions_event.4090'];
const giveUp = walk(confirmResignation, 'option').find(node => walk(node, 'WJ_apply_governorship_renunciation').length);
assert(isFiefGate(one(giveUp, 'trigger')));
const government = defs('common/governments/00_government_types.txt').celestial_government;
assert.equal(walk(government,'admin_allows_holding_multiple_primary_tier_titles')[0].value,'yes');
assert.equal(read('common/governments/zz_WJ_celestial_government.txt'),'','obsolete government override must not return');
assert.match(read('localization/simp_chinese/WJ_tingyi_l_simp_chinese.yml'),/WJ_ty_chip_treasury:0 "@treasury_icon! 国库 200"/);
console.log('PASS fief titles excluded from ordinary revocation, office cleanup and claim-war transfers; land and dedicated confiscation unchanged. Native succession NOT_RUN.');

const fiefEffects = defs('common/scripted_effects/WJ_real_fief_effects.txt');
const fiefActions = defs('common/on_action/WJ_real_fief_on_actions.txt');
const fiefEvents = defs('events/WJ_real_fief_events.txt');
for (const hook of ['WJ_rf_office_lost', 'WJ_rf_office_destroyed']) assert(!fiefActions[hook]);
assert(!fiefEvents['WJ_rf.6']);
assert(!fiefEffects.WJ_rf_queue_forfeiture);
const exits = runner({
  effects: {WJ_rf_forfeit:fiefEffects.WJ_rf_forfeit, WJ_rf_dissolve_title:fiefEffects.WJ_rf_dissolve_title},
  triggers, values:{},
  primitives:{
    game_start_date:(c,_,n)=>c.bookmark===n.value,
    has_title_law:(t,_,n)=>(t.laws||[]).includes(n.value),
    is_councillor_of:(c,s,n)=>c.council===exits.resolve(n.value,c,s),
    hd_holds_any_ministry_title_trigger:(c,_,n)=>Boolean(c.office)===(n.value==='yes'),
    hd_is_any_ministry_title_trigger:(t,_,n)=>Boolean(t.office)===(n.value==='yes'),
    is_noble_family_title:(t,_,n)=>Boolean(t.family)===(n.value==='yes'),
    is_capital_barony:(t,_,n)=>Boolean(t.capitalBarony)===(n.value==='yes'),
    is_de_jure_liege_or_above_target:(t,s,n)=>exits.resolve(n.value,t,s).fief===t,
  },
  onEffect(n,c,s){
    const scope = name => exits.resolve(name,c,s);
    const pick = key => scope(one(n,key).value);
    if (n.key === 'add_character_flag') {
      c.flags.push(n.children ? one(n,'flag').value : n.value);
      if (n.children?.some(field=>field.key==='years')) c.forfeitureYears = Number(one(n,'years').value);
    } else if (n.key === 'trigger_event') {
      c.events.push(n.children ? one(n,'id').value : n.value);
      if (n.children) c.delay = Number(one(n,'days').value);
    } else if (n.key === 'every_held_title' || n.key === 'every_vassal') {
      for (const target of [...(n.key === 'every_vassal' ? c.vassals : c.titles)]) {
        const inner = {...s,prev:c};
        const limit = n.children.find(entry=>entry.key==='limit');
        if (!limit || exits.check(limit.children,target,inner))
          exits.execute(n.children.filter(entry=>entry.key!=='limit'),target,inner);
      }
    } else if (n.key === 'create_title_and_vassal_change') s[one(n,'save_scope_as').value] = [];
    else if (n.key === 'change_liege') pick('change').push(()=>c.liege=pick('liege'));
    else if (n.key === 'change_title_holder') pick('change').push(()=>{
      c.holder.titles = c.holder.titles.filter(t=>t!==c);
      c.holder = pick('holder');
    });
    else if (n.key === 'resolve_title_and_vassal_change') for (const change of scope(n.value)) change();
    else if (n.key === 'WJ_rf_restore_destroyed_fief') c.restored = true;
    else if (n.key === 'destroy_title') {
      const title = scope(n.value);
      if (title.vars.wj_rf_rank === 1) assert(title.restored,'return the de jure regions before destroying the fief');
      assert.equal(title.holder,c);
      c.titles = c.titles.filter(t=>t!==title);
      delete title.holder;
    } else if (n.key !== 'WJ_rf_refresh_holder') return false;
    return true;
  },
});
for (const kind of ['forfeited', 'forfeited king', 'qin fief']) {
  const crown = {}, fief = {vars:{wj_rf_rank:1}};
  const inside = {vars:{},fief}, outside = {vars:{}};
  const ward = {liege:null};
  const holder = {
    is_alive:true, is_ai:false, top_liege:crown, bookmark:'190.1.1',
    flags:[], events:[], vassals:[ward], vars:{wj_rf_owned_title:fief},
    titles:[fief, inside, outside],
  };
  inside.holder = outside.holder = fief.holder = ward.liege = holder;
  if (kind === 'forfeited king') {
    const king = {vars:{wj_rf_rank:2},holder};
    holder.titles.push(king);
    holder.vars.wj_rf_owned_title = king;
  }
  if (kind === 'later start') holder.bookmark = '218.1.1';
  if (kind === 'qin fief') fief.laws = ['WJ_fief_qin_succession_law'];
  // Call the formal penalty explicitly; office and inheritance callbacks no longer impose it.
  assert.deepEqual(holder.events,[]);
  exits.run('WJ_rf_forfeit',holder,{root:holder});
    assert.deepEqual(holder.titles,[outside]);
    assert.equal(inside.holder,crown);
    assert.equal(outside.holder,holder);
    assert.equal(ward.liege,crown);
    assert.equal(holder.forfeitureYears,10);
    assert.deepEqual(holder.flags,['wj_rf_forfeited']);
    assert.deepEqual(holder.events,['WJ_rf.7']);
}
console.log('PASS: formal forfeiture restores land and vassals, preserves outside property, and delivers the ten-year marker and notice. Automatic forfeiture is disconnected.');
