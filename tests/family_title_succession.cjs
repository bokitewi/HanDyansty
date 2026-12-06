'use strict';
// Executes the Beta hooks and effects. CK3 title transfers and council assignment are native fixtures.
const assert = require('node:assert/strict');
const {read, parse, one, byName, runner} = require('./helpers/ck3_effect_harness');
const defs = file => byName(parse(read(file)));
const actions = defs('common/on_action/WJ_real_fief_on_actions.txt');
const fiefEffects = defs('common/scripted_effects/WJ_real_fief_effects.txt');
const fiefTriggers = defs('common/scripted_triggers/WJ_real_fief_triggers.txt');
const officeEffects = defs('common/scripted_effects/WJ_chancellor_lifecycle_effects.txt');
const hermitTriggers = defs('common/scripted_triggers/WJ_yinshi_triggers.txt');
const naming = defs('common/scripted_effects/WJ_yangwang_effects.txt');
const officeId = 'title:e_WJ_minister_cheng_xiang';
let engine;
const condition = (n, c, s) => engine.check(n?.children || [], c, s);
function action(definition, root, saved) {
  const scopes = {...saved, root};
  if (!condition(one(definition, 'trigger'), root, scopes)) return false;
  engine.execute(one(definition, 'effect').children, root, scopes);
  return true;
}
function move(title, recipient) {
  const old = title.holder;
  if (old) old.titles = old.titles.filter(held => held !== title);
  title.holder = recipient;
  recipient.titles.push(title);
}
let pending, corrections, retainedChecks, scheduled, closed, queuedReviews;
engine = runner({
  effects: {...fiefEffects, ...officeEffects, ...naming},
  triggers: {
    ...fiefTriggers,
    WJ_cx_heir_can_serve: defs('common/scripted_triggers/WJ_chancellor_triggers.txt').WJ_cx_heir_can_serve,
    WJ_yinshi_can_enter_valid_trigger: hermitTriggers.WJ_yinshi_can_enter_valid_trigger,
    WJ_yinshi_can_enter_shown_trigger: hermitTriggers.WJ_yinshi_can_enter_shown_trigger,
  },
  values: {},
  primitives: {
    always: (_, s, n, p) => engine.resolve(n.value, {}, s, p),
    has_trait: (c, _, n) => Boolean(c.traits?.includes(n.value)),
    has_title_law: (t, _, n) => t.law === n.value,
    is_noble_family_title: (t, _, n) => Boolean(t.family) === (n.value === 'yes'),
    is_vassal_or_below_of: (c, s, n) => c.liege === engine.resolve(n.value, c, s),
    is_councillor_of: (c, s, n) => c.seatAt === engine.resolve(n.value, c, s),
    has_council_position: (c, _, n) => c.seat === n.value,
    has_diarchy_type: (c, _, n) => c.diarchy === n.value,
    any_in_list: (c, s, n, p) =>
      (s.lists?.[one(n, 'list').value] || []).some(t => engine.check(
        n.children.filter(part => part.key !== 'list'), t, {...s, prev:c}, p)),
    WJ_tenure_free: () => true,
    game_start_date: (_, __, n) => n.value === "190.1.1",
    hd_holds_any_ministry_title_trigger: c => Boolean(c.seat),
  },
  onEffect(n, c, s, p) {
    const pick = key => engine.resolve(one(n, key).value, c, s, p);
    if (n.key === 'ordered_held_title' || n.key === 'every_held_title') {
      const clauses = n.children.filter(part => !['max','order_by','limit'].includes(part.key));
      const limit = one(n, 'limit');
      const before = s.prev;
      let titles = c.titles.filter(title => condition(limit, title, {...s, prev:c}));
      if (n.key === 'ordered_held_title') titles = titles.sort((a,b) => b.tier-a.tier).slice(0, 1);
      s.prev = c;
      for (const title of titles) engine.execute(clauses, title, s, p);
      s.prev = before;
    } else if (n.key === 'trigger_event') {
      if (n.children?.some(field => field.key === "id")) {
        assert.equal(one(n, "id").value, "WJ_rf.6");
        assert.equal(one(n, "days").value, "1");
        queuedReviews.push(c);
      } else if (n.children) {
        assert.equal(one(n, 'on_action').value, 'WJ_family_finish_inheritance');
        assert.equal(one(n, 'days').value, '1');
        assert(c.family);
        pending.push({title:c, scopes:{...s}});
        scheduled++;
      } else {
        assert.equal(n.value, 'WJ_rf.6');
        retainedChecks.push({holder:c, inOffice:c.seat === 'WJ_minister_cheng_xiang'});
        assert(c.titles.filter(t => t.vars.wj_rf_rank).every(t => !t.vars.wj_family_departing));
      }
    } else if (n.key === 'create_title_and_vassal_change') {
      const type = one(n, 'type').value;
      assert(['granted','swear_fealty'].includes(type));
      s[one(n, 'save_scope_as').value] = [];
    } else if (n.key === 'change_title_holder' || n.key === 'change_title_holder_include_vassals') {
      const recipient = pick('holder');
      if (c.vars.wj_family_stepdown_heir) assert.equal(recipient.seat, "WJ_minister_cheng_xiang");
      corrections.push(c);
      pick('change').push(() => move(c, recipient));
      if (c.vars.wj_rf_capital_of) assert.equal(one(n, 'take_baronies').value, 'yes');
      if (c.vars.wj_rf_rank) assert.equal(n.key, 'change_title_holder_include_vassals');
    } else if (n.key === 'change_liege') {
      const liege = pick('liege');
      pick('change').push(() => { c.liege = liege; c.top_liege = liege.top_liege; });
    } else if (n.key === 'resolve_title_and_vassal_change') {
      for (const apply of engine.resolve(n.value, c, s, p)) apply();
    } else if (n.key === 'got_minister_position_effect') {
      assert.equal(c[officeId].vars.wj_cx_successor, c);
      c.seat = one(n, 'MINISTER_POSITION').value;
      c.seatAt = s.councillor_liege;
    } else if (n.key === 'WJ_cx_close_office' || n.key === 'WJ_cx_abolish') {
      const office = c[officeId];
      if (office.holder === c) {
        delete office.holder;
        c.titles = c.titles.filter(held => held !== office);
      }
      closed.push(c);
    } else if (n.key === 'add_character_flag') {
      assert(c.is_alive);
      c.flags.push(one(n, 'flag').value);
    } else if (n.key === 'WJ_yinshi_enter_effect') {
      c.enteredRetirement = true;
    } else if (!['WJ_rf_refresh_holder','WJ_name_before_death','WJ_yangwang_exit_effect'].includes(n.key)) return false;
    return true;
  },
});
const hereditary = 'noble_family_succession_law';
function fixture({land = true, office = true, eligible = true, hasFamily = true} = {}) {
  pending = []; corrections = []; retainedChecks = []; scheduled = 0; closed = []; queuedReviews = [];
  const court = {is_alive:true, highest_held_title_tier:6, vars:{}, diarchy:'none'};
  court.top_liege = court;
  const han = {holder:court, vars:{}};
  const dead = {};
  const chair = {tier:5, law:hereditary, vars:{}};
  const person = () => ({
    is_alive:true, is_adult:true, is_imprisoned:false, is_incapable:false,
    governmentFlags:['government_is_celestial'], highest_held_title_tier:5,
    liege:court, top_liege:court, vars:{}, flags:[], titles:[],
    [officeId]:chair, 'title:h_china':han,
  });
  Object.assign(dead, person(), {primary_title:chair});
  Object.assign(court, {[officeId]:chair, 'title:h_china':han});
  const heir = person(), other = person(), outsider = person();
  heir.is_adult = eligible;
  chair.current_heir = heir;
  const family = {family:true, current_heir:heir, tier:2, vars:{}};
  const fief = {tier:4, vars:{wj_rf_rank:2}};
  const duchy = {tier:3, vars:{wj_rf_rank:1}};
  const capital = {tier:2, vars:{wj_rf_capital_of:duchy}};
  duchy.title_capital_county = capital;
  for (const title of [hasFamily && family, land && fief, land && duchy, land && capital, office && chair].filter(Boolean)) {
    title[officeId] = chair;
    title['title:h_china'] = han;
    move(title, dead);
  }
  function begin() {
    assert(action(actions.WJ_family_before_death, dead, {}));
    dead.is_alive = false;
  }
  function native(title, taker = heir, predecessor = dead) {
    move(title, taker);
    action(actions.WJ_family_record_title_inheritance, taker, {title, previous_holder:predecessor});
  }
  function finish() {
    const {title, scopes} = pending.shift();
    assert(action(actions.WJ_family_finish_inheritance, title, scopes));
    assert(!action(actions.WJ_family_finish_inheritance, title, scopes), 'duplicate settlement');
  }
  return {court, dead, heir, other, outsider, chair, family, fief, duchy, capital, begin, native, finish};
}
for (const config of [
  {land:true, office:false},
  {land:false, office:true},
  {land:true, office:true},
  {land:true, office:true, eligible:false},
]) {
  const {court, dead, heir, chair, family, fief, duchy, capital, begin, native, finish} = fixture(config);
  begin();
  native(family);
  if (config.land) {
    for (const title of [fief, duchy, capital]) native(title);
    heir.liege = dead;
    assert.equal(scheduled, 1);
    finish();
    assert.equal(heir.liege, court);
  } else assert.equal(scheduled, 0);
  assert.deepEqual(corrections, []);
  assert.equal(chair.holder, undefined);
  assert.equal(heir.seat, undefined);
  assert.deepEqual(closed, config.office ? [dead] : []);
  assert.deepEqual(retainedChecks, [], 'inheritance never runs formal forfeiture');
}
{
  const {other, outsider, family, fief, duchy, capital, chair, begin, native, finish} = fixture();
  begin();
  native(family);
  for (const title of [fief, duchy, capital]) native(title, other);
  move(fief, outsider);
  finish();
  assert.deepEqual(corrections, [duchy, capital]);
  assert.equal(fief.holder, outsider, 'a later deliberate grant stands');
  assert.equal(chair.holder, undefined, 'the family batch never reallocates office');
}
{
  const {heir, other, family, fief, duchy, capital, begin, native, finish} = fixture();
  begin();
  native(family);
  for (const title of [fief, duchy, capital]) native(title, other);
  move(family, other);
  heir.is_alive = false;
  finish();
  assert.deepEqual(corrections, []);
}
{
  const {chair, begin} = fixture({hasFamily:false});
  begin();
  assert.equal(scheduled, 0);
  assert.equal(chair.vars.wj_cx_successor, undefined, 'a chancellor without a fief has no exceptional inheritance');
  assert(!actions.WJ_family_record_fief_stepdown);
  assert(!officeEffects.WJ_cx_install_inherited_office);
  assert(!actions.WJ_rf_fief_gained);
  assert(!actions.WJ_rf_check_departing_councillor);
  assert.deepEqual(queuedReviews, []);
}

{
  const {heir, family, fief, duchy} = fixture();
  move(family, heir);
  heir.is_independent_ruler = false;
  const decision = defs('common/decisions/WJ_yinshi_decisions.txt').WJ_yinshi_enter_decision;
  const gate = one(decision, 'is_valid');
  assert(condition(gate, heir, {}));
  for (const title of [duchy, fief]) {
    move(title, heir);
    assert(!condition(gate, heir, {}));
    engine.run('WJ_yangwang_confirm_name_effect', heir, {root:heir});
    assert.equal(heir.enteredRetirement, undefined, 'a fief gained during naming blocks confirmation');
  }
  heir.titles = [family];
  engine.run('WJ_yangwang_confirm_name_effect', heir, {root:heir});
  assert.equal(heir.enteredRetirement, true);
  heir.is_incapable = true;
  assert(!condition(gate, heir, {}));
  for (const key of ['WJ_yinshi_no_fief_tt', 'WJ_yinshi_can_act_tt'])
    assert(read('localization/simp_chinese/event/WJ_yinshi_events_l_simp_chinese.yml').includes(key + ':'));
}
console.log('PASS: native matching heirs, independent companion paths, guarded correction, changed/dead heir, duplicate prevention, retirement gate.');
