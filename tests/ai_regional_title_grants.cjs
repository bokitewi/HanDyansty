'use strict';

const assert = require('node:assert/strict');
const { read, parse, byName, one, runner } = require('./helpers/ck3_effect_harness');

const defs = path => byName(parse(read(path)));
const rules = defs('common/scripted_rules/00_rules.txt');
const triggers = {
  ...defs('common/scripted_triggers/hd_cycle_phase_triggers.txt'),
  ...rules,
};
const grant = defs('events/title_events.txt')['title_event.9912'];
const action = defs('common/on_action/title_on_actions.txt').on_title_gain;
const enqueue = one(action, 'effect').children.find(node =>
  node.children?.some(child => child.key === 'trigger_event' && one(child, 'id').value === 'title_event.9912')
);

let script;
script = runner({
  effects: {}, triggers, values: {},
  primitives: {
    nand: (character, scopes, node, params) => !script.check(node.children, character, scopes, params),
    has_variable: (scope, scopes, node) => Object.hasOwn(scope.vars, node.value),
    situation_current_phase: (situation, scopes, node) => situation.phase === node.value,
    WJ_ty_local_official_title: title => !title.private,
    WJ_contract_local_official_trigger: character => character.is_landed,
    WJ_appointment_protected_holder: (character, scopes, node) => Boolean(character.protected) === (node.value === 'yes'),
    WJ_tenure_free: (character, scopes, node) => Boolean(character.fixed) === (node.value === 'no'),
    tgp_is_ceremonial_liege_trigger: (character, scopes, node) => node.value === 'no',
    any_parent: () => false,
    has_trait: () => false,
    is_at_war_with: () => false,
    any_sub_realm_county: (character, scopes, node) =>
      character.counties.every(county => script.check(node.children.filter(child => child.key !== 'count'), county, scopes)),
    target_is_de_jure_liege_or_above: (title, scopes, node, params) => {
      const ancestor = script.resolve(node.value, title, scopes, params) ?? script.resolve(node.value, scopes.root, scopes, params);
      for (let parent = title.de_jure_liege; parent; parent = parent.de_jure_liege) {
        if (ancestor === parent) return true;
      }
      return false;
    },
  },
  onEffect(node, character, scopes) {
    if (['ordered_vassal', 'every_vassal'].includes(node.key)) {
      const filter = one(node, 'limit').children;
      let candidates = character.vassals.filter(vassal => script.check(filter, vassal, scopes));
      if (node.key === 'ordered_vassal') {
        const order = one(node, 'order_by');
        candidates = candidates.sort((a, b) => script.number(order, b, scopes) - script.number(order, a, scopes));
        candidates = candidates.slice(0, Number(one(node, 'max').value));
      }
      for (const candidate of candidates) {
        script.execute(node.children.filter(child => !['limit', 'order_by', 'max'].includes(child.key)), candidate, scopes);
      }
      return true;
    }
    if (node.key === 'trigger_event') {
      assert.equal(one(node, 'days').value, '1');
      scopes.enqueued = true;
      return true;
    }
    if (node.key === 'create_title_and_vassal_change') {
      assert.equal(one(node, 'type').value, 'granted');
      scopes.pending = [];
      return true;
    }
    if (node.key === 'change_title_holder') {
      scopes.pending.push(() => {
        character.holder = script.resolve(one(node, 'holder').value, character, scopes);
      });
      return true;
    }
    if (node.key === 'change_liege') {
      scopes.pending.push(() => {
        character.liege = script.resolve(one(node, 'liege').value, character, scopes);
      });
      return true;
    }
    if (node.key === 'resolve_title_and_vassal_change') {
      for (const transfer of scopes.pending.splice(0)) transfer();
      return true;
    }
    return node.key.startsWith('debug_log');
  },
});

const titleData = (tier, parent = null) => ({ tier, de_jure_liege: parent, vars: {}, is_titular: false, is_leased_out: false });
function ruler(tier) {
  return {
    is_ai: true, is_alive: true, is_independent_ruler: true, is_adult: true, is_landed: true,
    is_imprisoned: false, is_incapable: false, is_clergy: false, has_active_diarchy: false,
    highest_held_title_tier: tier, governmentFlags: ['government_is_celestial'], merit_level: 3,
    capital_county: { duchy: {}, kingdom: {} }, appointment_timeout_days: 0,
    'situation:dynastic_cycle': { phase: 'situation_dynastic_cycle_phase_hd_recovery' },
    vars: {}, vassals: [], titles: [],
  };
}

for (const sovereignRank of [5, 6]) for (const regionalRank of [3, 4]) {
  const root = ruler(sovereignRank);
  root['title:h_china'] = titleData(6);
  if (sovereignRank === 6) root.titles.push(root['title:h_china']);
  const land = titleData(regionalRank, root['title:h_china']);
  land.holder = root;
  const scopes = { root, title: land, transfer_type: 'flag:created' };
  assert(script.check(rules.ai_should_create_title.children, root, scopes));
  assert(script.check(rules.can_create_title.children, root, scopes));
  script.execute([enqueue], root, scopes);
  assert(scopes.enqueued);

  const local = ruler(regionalRank - 1);
  local.primary_title = titleData(regionalRank - 1, land);
  local.liege = root;
  const county = ruler(2);
  county.primary_title = titleData(2, land);
  county.counties = [county.primary_title];
  county.appointment_timeout_days = 30;
  county.liege = root;
  const outside = ruler(2);
  outside.primary_title = titleData(2, land);
  outside.counties = [outside.primary_title, titleData(2)];
  outside.appointment_timeout_days = 30;
  outside.liege = root;
  root.vassals = [outside, county, local];

  assert(script.check(one(grant, 'trigger').children, root, scopes));
  script.execute(one(grant, 'immediate').children, root, scopes);
  assert.equal(land.holder, local);
  assert.equal(county.liege, local);
  assert.equal(outside.liege, root);
  assert(!script.check(one(grant, 'trigger').children, root, scopes), 'already transferred');

  land.holder = root;
  root.capital_county[regionalRank === 3 ? 'duchy' : 'kingdom'] = land;
  assert(!script.check(one(grant, 'trigger').children, root, scopes), 'capital appointment retains its own route');
  const inherited = { root, title: land, transfer_type: 'flag:inheritance' };
  script.execute([enqueue], root, inherited);
  assert(!inherited.enqueued, 'inheritance is not a newly created jurisdiction');

  const outsideEmperor = ruler(5);
  outsideEmperor.governmentFlags = [];
  assert.equal(script.check(rules.ai_should_create_title.children, outsideEmperor, { root: outsideEmperor, title: land }), regionalRank === 3);
  outsideEmperor['title:h_china'] = root['title:h_china'];
  assert.equal(script.check(rules.can_create_title.children, outsideEmperor, { root: outsideEmperor, title: land }), regionalRank === 3);
  const higher = titleData(5, root['title:h_china']);
  assert(!script.check(rules.ai_should_create_title.children, root, { root, title: higher }));
}

console.log('PASS: both sovereign ranks can create ordinary provinces and commanderies, grant to eligible officials and transfer only in-jurisdiction vassals.');

