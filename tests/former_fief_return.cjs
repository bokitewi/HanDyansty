'use strict';
const assert = require('node:assert/strict');
const { read, parse, byName, one, runner } = require('./helpers/ck3_effect_harness');
const definitions = path => byName(parse(read(path)));
const fx = definitions('common/scripted_effects/WJ_real_fief_effects.txt');
const triggers = definitions('common/scripted_triggers/WJ_real_fief_triggers.txt');
const decision = definitions('common/decisions/WJ_real_fief_decisions.txt').WJ_rf_return_ducal_decision;
const law = 'WJ_fief_qin_succession_law';
const sim = runner({
  effects: fx, triggers, values: {},
  primitives: {
    game_start_date: (_, scopes, node) => scopes.start === node.value,
    has_title_law: (title, _, node) => title.laws.includes(node.value),
    WJ_cr_accession_ruler: lord => lord.is_independent_ruler && lord.primary_title.tier >= 5,
    WJ_cr_local_empire_title: title => title.tier === 5 && !title.ministry,
    WJ_appointment_protected_holder: (lord, _, node) => lord.titles.some(t => t.vars.wj_rf_rank) === (node.value === 'yes'),
  },
  onEffect(node, ctx, scopes) {
    const sequence = node.key === 'every_held_title' ? ctx.titles :
      node.key === 'every_de_jure_county' ? ctx.counties :
      node.key === 'every_in_list' && node.children.some(n => n.key === 'variable') ?
        ctx.lists[one(node, 'variable').value] || [] : null;
    if (sequence) {
      const previous = scopes.prev;
      for (const item of [...sequence]) {
        scopes.prev = ctx;
        if (sim.check(node.children.find(n => n.key === 'limit')?.children || [], item, scopes))
          sim.execute(node.children.filter(n => !['limit','variable'].includes(n.key)), item, scopes);
      }
      scopes.prev = previous;
      return true;
    }
    switch (node.key) {
      case 'hd_claim_mandate_from_chaos_effect': {
        const mandate = ctx['title:h_china'];
        mandate.holder = ctx;
        if (!ctx.titles.includes(mandate)) ctx.titles.push(mandate);
        ctx.primary_title = mandate;
        return true;
      }
      case 'add_prestige': return true;
      case 'move_title_name_to': ctx['title:h_china'].customName = ctx.customName; return true;
      case 'WJ_rf_refresh_holder': return true; // Native-facing display/office effects are covered separately.
      case 'remove_title_law': ctx.laws = ctx.laws.filter(x => x !== node.value); return true;
      case 'set_destroy_if_invalid_heir': ctx.destroyIfInvalid = node.value === 'yes'; return true;
      case 'clear_variable_list': delete ctx.lists[node.value]; return true;
      case 'set_de_jure_liege_title': ctx.de_jure_liege = sim.resolve(node.value, ctx, scopes); return true;
      case 'destroy_title': {
        const title = sim.resolve(node.value, ctx, scopes);
        assert.equal(title.holder, ctx);
        assert.notEqual(title, ctx.primary_title);
        ctx.titles = ctx.titles.filter(t => t !== title);
        delete title.holder;
        return true;
      }
      default: return false;
    }
  },
});
const title = (tier, vars = {}) => ({tier, vars, laws: [], lists: {}, counties: [], is_noble_family_title: false, has_custom_title_name: false});
function realm(royal) {
  const duke = title(4, {wj_rf_rank:1}), empire = title(5, royal ? {wj_rf_rank:2, wj_rf_constituent_fief:duke} : {});
  const seat = royal ? empire : duke;
  const oldProvince = title(4), laterProvince = title(4), county = title(2, {wj_rf_capital_of:duke});
  const duchy = title(3, {wj_rf_original_liege:oldProvince}), moved = title(3, {wj_rf_original_liege:oldProvince});
  duchy.de_jure_liege = duke; moved.de_jure_liege = laterProvince;
  if (royal) duke.de_jure_liege = empire;
  duke.lists.wj_rf_duchies = [duchy, moved];
  duke.title_capital_county = county; duchy.counties = [county];
  const estate = title(1); estate.is_noble_family_title = true; estate.laws.push('noble_family_succession_law');
  for (const bound of [duke, seat, duchy, county]) { bound.vars.wj_rf_qin_fief = seat; bound.laws = [law]; }
  const lord = {titles:[estate, duke, empire, duchy, county], primary_title:empire, is_independent_ruler:true, vars:{}, appointment_timeout_days:0};
  for (const t of lord.titles) t.holder = lord;
  return {lord, duke, empire, estate, oldProvince, laterProvince, duchy, moved, county, scopes:{root:lord,start:'190.1.1'}};
}
const visible = f => sim.check(one(decision,'is_shown').children,f.lord,f.scopes);
const run = (name,f) => sim.run(name,f.lord,f.scopes);
const lone = realm(false);
lone.lord.primary_title = lone.duke;
lone.lord.titles = lone.lord.titles.filter(t => t !== lone.empire);
run('WJ_rf_duke_gained_empire',lone);
assert.equal(lone.duke.vars.wj_rf_rank,1);
assert(!visible(lone));
const d = realm(false);
d.empire.ministry = true;
run('WJ_rf_duke_gained_empire',d);
assert.equal(d.duke.vars.wj_rf_rank,1);
d.empire.ministry = false;
run('WJ_rf_duke_gained_empire',d);
assert(visible(d));
assert.equal(d.duchy.de_jure_liege,d.duke);
assert.deepEqual(d.county.laws,[]);
assert.equal(d.county.vars.wj_rf_capital_of,undefined);
assert.deepEqual(d.estate.laws,['noble_family_succession_law']);
d.lord.is_independent_ruler = false;
sim.execute(one(decision,'effect').children,d.lord,d.scopes);
assert.equal(d.duke.holder,d.lord);
d.lord.is_independent_ruler = true;
sim.execute(one(decision,'effect').children,d.lord,d.scopes);
assert.equal(d.duchy.de_jure_liege,d.oldProvince); // The original province has no holder.
assert.equal(d.moved.de_jure_liege,d.laterProvince);
assert.equal(d.duke.holder,undefined);
assert.equal(d.county.holder,d.lord);
assert(!visible(d));
const k = realm(true);
run('WJ_rf_duke_gained_empire',k);
assert.equal(k.duke.vars.wj_rf_rank,1);
run('WJ_rf_king_became_emperor',k);
assert.equal(k.duke.vars.wj_rf_former_seat,k.empire);
assert.equal(k.empire.vars.wj_rf_former_seat,k.empire);
assert.equal(k.duchy.de_jure_liege,k.duke);
assert(!visible(k));
run('WJ_rf_return_royal_seat',k);
assert.equal(k.empire.holder,k.lord);
const throne = title(6);
const successor = {...k.lord,titles:[...k.lord.titles,throne],primary_title:throne,'title:h_china':throne};
for (const t of successor.titles) t.holder = successor;
const mandateDecision = definitions('common/decisions/dlc_decisions/tgp/tgp_dynastic_cycle_decisions.txt').situation_dynastic_cycle_claim_mandate_decision;
const mandateEffect = one(mandateDecision,'effect').children;
const regentBranch = mandateEffect.findIndex(n => n.key === 'if' && one(n,'limit').children.some(t => t.key === 'hd_court_is_regent_trigger'));
assert.ok(regentBranch >= 0);
const concludeMandate = (who, scopes) => sim.execute(mandateEffect.slice(regentBranch),who,scopes);
const regent = realm(true);
regent.lord.hd_court_is_regent_trigger = true;
regent.lord['title:h_china'] = throne;
throne.holder = successor;
successor.dynasty = {vars:{hd_fixed_realm_title:k.empire},'title:h_china':throne};
k.empire.has_custom_title_name = true;
k.empire.customName = '晋';
k.empire['title:h_china'] = throne;
concludeMandate(regent.lord,regent.scopes);
assert.equal(regent.empire.holder,regent.lord);
assert.equal(throne.customName,'晋');
assert.equal(successor.dynasty.vars.hd_fixed_realm_title,throne);
assert.equal(k.duke.holder,undefined);
assert.equal(k.empire.holder,undefined);
assert.equal(k.duchy.de_jure_liege,k.oldProvince);
assert.equal(k.county.holder,successor);
const claimant = realm(true);
claimant.lord['title:h_china'] = title(6);
claimant.lord.hd_court_is_regent_trigger = false;
concludeMandate(claimant.lord,claimant.scopes);
assert.equal(claimant.lord.primary_title,claimant.lord['title:h_china']);
assert.equal(claimant.empire.holder,undefined);

const split = realm(true);
run('WJ_rf_king_became_emperor',split);
const vassal = {vars:{},titles:[split.duke],primary_title:split.duke,liege:split.lord};
split.lord.titles = split.lord.titles.filter(t => t !== split.duke);
split.duke.holder = vassal;
split.lord['title:h_china'] = title(6);
split.lord.hd_court_is_regent_trigger = false;
concludeMandate(split.lord,split.scopes);
assert.equal(split.duchy.de_jure_liege,split.oldProvince);
assert.equal(split.duke.holder,vassal);
assert.equal(vassal.liege,split.lord);
assert.equal(split.duke.vars.wj_rf_former_seat,undefined);
const abdication = definitions('common/scripted_effects/WJ_abdication_effects.txt');
const snapshot = abdication.WJ_ab_transfer.children[0];
const a = realm(true);
sim.execute([snapshot],a.lord,a.scopes);
assert.equal(a.scopes.lists,undefined);
a.lord.is_independent_ruler = false;
sim.execute([snapshot],a.lord,a.scopes);
assert.deepEqual(a.scopes.lists.wj_rf_abdication_seats,[a.duke,a.empire]);
a.lord.primary_title = throne;
a.lord.is_independent_ruler = true;
run('WJ_rf_return_abdication_seats',a);
assert.equal(a.empire.holder,undefined);
assert.equal(a.duke.holder,undefined);
assert.equal(a.duchy.de_jure_liege,a.oldProvince);
assert.equal(a.estate.holder,a.lord);
const mandates = n => [n,...(n.children || []).flatMap(mandates)];
for (const [name,expectedHolder] of [['WJ_ab_transfer','scope:wj_ab_throne.holder'],['WJ_ab_history_finish','var:wj_ab_throne.holder']]) {
  const confirmed = mandates(abdication[name]).find(n => n.key === 'if' &&
    one(n,'limit').children.some(c => c.key === expectedHolder && c.value === 'this'));
  assert(confirmed && mandates(confirmed).some(n => n.key === 'WJ_rf_return_abdication_seats'));
}
const offYear = realm(true);
offYear.scopes.start = '218.1.1';
run('WJ_rf_king_became_emperor',offYear);
assert.equal(offYear.empire.vars.wj_rf_rank,2);
const ceremonies = definitions('common/scripted_effects/WJ_chinese_coronation_effects.txt');
const choice = definitions('common/scripted_effects/WJ_realm_memorial_effects.txt').WJ_cr_resolve_inherited_kingship;
assert(mandates(ceremonies.WJ_cr_complete).some(n => n.key === 'WJ_rf_king_became_emperor'));
const accepts = mandates(choice).find(n => n.key === 'if' && one(n,'limit').children.some(t => t.value === '$EMPEROR$'));
assert(mandates(accepts).some(n => n.key === 'WJ_rf_king_became_emperor'));
const lostOrigin = realm(false);
delete lostOrigin.duchy.vars.wj_rf_original_liege;
run('WJ_rf_duke_gained_empire',lostOrigin);
sim.execute(one(decision,'effect').children,lostOrigin.lord,lostOrigin.scopes);
assert.equal(lostOrigin.duke.holder,undefined); // No invented neighboring province.

console.log('PASS ducal return, imperial office exclusion, royal conversion and successor, and abdication. Native title transactions require CK3.');
