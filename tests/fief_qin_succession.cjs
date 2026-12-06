'use strict';

const assert = require('node:assert/strict');
const { read, parse, byName, one, runner } = require('./helpers/ck3_effect_harness');
const defs = file => byName(parse(read(file)));
const triggers = {
  ...defs('common/scripted_triggers/WJ_real_fief_triggers.txt'),
  ...defs('common/scripted_triggers/WJ_qin_succession_triggers.txt'),
};
const values = {
  ...defs('common/script_values/WJ_real_fief_values.txt'),
  ...defs('common/script_values/WJ_qin_succession_values.txt'),
};
const effects = defs('common/scripted_effects/WJ_real_fief_effects.txt');
const crown = {};
const hanTitle = { registered: [] };
const house = {};
const dynasty = {};
const lord = { house, dynasty, top_liege: crown, is_alive: true, titles: [], laws: ['male_only_law'] };
const capital = { holder: lord, vars: {}, laws: [] };
const lower = { holder: lord, vars: { wj_rf_rank: 1 }, laws: [] };
const fief = { holder: lord, vars: { wj_rf_rank: 2, wj_rf_constituent_fief: lower }, laws: [], title_capital_county: capital };
for (const title of [fief, lower, capital]) title['title:h_china'] = hanTitle;
fief.vars.wj_rf_qin_fief = fief;
lower.vars.wj_rf_qin_fief = fief;
capital.vars.wj_rf_qin_fief = fief;
capital.vars.wj_rf_capital_of = lower;
lord.titles = [fief, lower, capital];
const male = { house, dynasty, top_liege: crown, is_alive: true, is_female: false, is_landed: true, age: 10, titles: [ { vars: {} } ] };
const female = { ...male, is_female: true };
const extraFief = { ...male, titles: [{vars:{wj_rf_rank:1}}] };
const outside = { ...male, top_liege: {} };
const juniorHouse = { ...male, house: {} };
const freePower = { ...male, top_liege: undefined, is_landed: false, court_owner: { top_liege: crown } };
const game = runner({
  triggers, effects, values: {
    ...values,
    WJ_qin_kinship_score: 0,
    WJ_qin_personal_score_without_gender: 0,
    '"scope:title.place_in_line_of_succession(scope:wj_fief_list_ranked)"':
      (_, scopes) => scopes.title.nativeHeirs.indexOf(scopes.wj_fief_list_ranked) + 1,
  },
  primitives: {
    top_liege: (c, s, n, p) => c.top_liege === game.resolve(n.value, c, s, p),
    has_title_law: (title, _, n) => title.laws.includes(n.value),
    has_realm_law: (c, _, n) => c.laws.includes(n.value),
    any_held_title: (c, s, n, p) => c.titles.some(title => game.check(n.children, title, { ...s, prev: c }, p)),
    is_male: c => !c.is_female,
    liege: (c, s, n, p) => c.liege === game.resolve(n.value, c, s, p),
    has_trait: (c, _, n) => (c.traits || []).includes(n.value),
    is_target_in_variable_list: (c, s, n, p) => c.registered.includes(game.resolve(one(n,'target').value,c,s,p)),
    any_title_heir: (title, scopes, node, params) => (title.nativeHeirs || [])
      .some(person => game.check(node.children, person, scopes, params)),
    WJ_inner_emperor_trigger: character => character.independentCelestial,
  },
  onEffect(n, ctx, s, p) {
    if (n.key === 'every_held_title') {
      const limit = one(n, 'limit');
      const previous = s.prev;
      s.prev = ctx;
      for (const title of ctx.titles) {
        if (game.check(limit.children, title, s, p)) {
          game.execute(n.children.filter(part => part !== limit), title, s, p);
        }
      }
      s.prev = previous;
    } else if (n.key === 'every_title_heir' || n.key === 'every_house_member') {
      const roster = n.key === 'every_title_heir' ? ctx.nativeHeirs : ctx.members;
      const limit = one(n, 'limit');
      for (const person of roster || []) {
        s.prev = ctx;
        if (game.check(limit.children, person, s, p)) {
          game.execute(n.children.filter(part => part !== limit), person, s, p);
        }
      }
    } else if (n.key === 'clear_variable_list') {
      ctx.registered = [];
    } else if (n.key === 'trigger_event') {
      s.event = n.value;
    } else if (n.key === 'add_opinion') {
      ctx.opinionChange = {
        target: game.resolve(one(n, 'target').value, ctx, s, p),
        modifier: one(n, 'modifier').value,
      };
    } else if (n.key === 'add_trait') {
      (ctx.traits ||= []).push(n.value);
    } else if (n.key === 'remove_trait') {
      ctx.traits = (ctx.traits || []).filter(trait => trait !== n.value);
    } else if (n.key === 'add_to_variable_list' || n.key === 'remove_list_variable') {
      const target = game.resolve(one(n,'target').value,ctx,s,p);
      if (n.key === 'add_to_variable_list') ctx.registered.push(target);
      else ctx.registered = ctx.registered.filter(title => title !== target);
    } else if (n.key === 'add_title_law') {
      if (!ctx.rejectLaw) ctx.laws = ctx.laws.filter(law => law !== n.value).concat(n.value);
    } else if (n.key === 'set_destroy_on_succession' || n.key === 'set_destroy_if_invalid_heir') {
      ctx[n.key] = n.value;
    } else if (n.key === 'remove_title_law') {
      ctx.laws = ctx.laws.filter(law => law !== n.value);
    } else {
      return false;
    }
    return true;
  },
});
const eligible = (person, title = fief) =>
  game.check(triggers.WJ_fief_qin_candidate.children, person, { root: person }, { LORD: lord, FIEF: title });

assert(eligible(male), 'a minor with a county who shares the supreme liege may inherit');
assert(eligible(freePower), 'a landless relative belongs to their court owner\'s realm');
for (const person of [outside, juniorHouse, extraFief, lord, female, { ...male, is_alive: false }]) assert(!eligible(person));
for (const law of ['male_preference_law', 'equal_law', 'female_preference_law']) {
  lord.laws = [law];
  assert(eligible(male) && eligible(female), law + ' keeps both sexes eligible');
}
lord.laws = ['female_only_law'];
assert(!eligible(male) && eligible(female));
fief.laws = ['male_only_law', 'WJ_fief_qin_succession_law'];
assert(eligible(male) && !eligible(female), 'the fief gender law overrides the realm law');

for (const title of [fief, lower, capital]) delete title.vars.wj_rf_qin_fief;
game.execute(effects.WJ_fief_qin_install.children, lord, {
  root: lord,
  wj_rf_law_title: lower,
  wj_rf_capital_county: capital,
});
for (const title of [fief, lower, capital]) {
  assert.equal(title.vars.wj_rf_qin_fief, fief, 'changing the lower title\'s capital must keep the higher fief as anchor');
  assert(title.laws.includes('WJ_fief_qin_succession_law'));
}
assert(fief.laws.includes('male_only_law'));
assert.deepEqual(hanTitle.registered, [fief]);
fief.current_heir = male;
game.execute(effects.WJ_fief_qin_prepare_succession.children, lord, { root: lord });
assert.equal(fief.vars.wj_rf_qin_heir, male);
assert.equal(fief.set_destroy_on_succession, undefined);
fief.holder = male;
male.titles = [fief];
for (const title of [lower, capital]) {
  assert.equal(game.number(values.WJ_fief_qin_candidate_score, male, { root: male, title }), 1000000);
  assert.equal(game.number(values.WJ_fief_qin_candidate_score, outside, { root: outside, title }), -1000000);
}

fief.holder = lord;
fief.current_heir = outside;
game.execute(effects.WJ_fief_qin_prepare_succession.children, lord, { root: lord });
assert.equal(fief.vars.wj_rf_qin_heir, undefined);
assert.equal(fief.set_destroy_on_succession, 'yes');
assert.equal(lower.set_destroy_on_succession, 'yes');
assert.equal(capital.set_destroy_on_succession, undefined);
assert(!capital.laws.includes('WJ_fief_qin_succession_law'));
fief.set_destroy_on_succession = undefined;
delete fief.current_heir;
game.execute(effects.WJ_fief_qin_prepare_succession.children, lord, { root: lord });
assert.equal(fief.set_destroy_on_succession, 'yes', 'a missing appointment heir also uses the native destruction flag');

male.titles = [];
male.vars = {};
male.traits = [];
lord.vars = { wj_rf_owned_title: fief };
lord.is_ai = false;
const interactions = defs('common/character_interactions/WJ_real_fief_interactions.txt');
assert.equal(one(interactions.WJ_fief_dismiss_heir_interaction, 'icon').value, 'icon_dynasty');
const alternate = { ...male, vars: {}, traits: [] };
const events = defs('events/WJ_real_fief_events.txt');
const loc = read('localization/simp_chinese/events/WJ_real_fief_l_simp_chinese.yml');
const wording = key => loc.match(new RegExp('^ '+key+':0 "(.*)"$', 'm'))[1];
const render = (key, refs) => wording(key).replace(/\[SCOPE\.s(C|Title)\('([^']+)'\)\.(GetFirstName|GetNameNoTier)\]/g,
  (_, type, scope, getter) => {
    assert.equal(type, getter === 'GetFirstName' ? 'C' : 'Title');
    assert.ok(refs[scope]?.name, 'missing reference: '+scope);
    return refs[scope].name;
  });
male.name = '董璜';
fief.name = '晋国';
const opinions = defs('common/opinion_modifiers/WJ_peerage_opinions.txt');
assert.equal(one(opinions.WJ_fief_dismissed_heir_opinion, 'opinion').value, '-40');
assert.equal(one(opinions.WJ_fief_dismissed_heir_opinion, 'years').value, '5');
const traitDefs = defs('common/traits/WJ_tianjia_royal_traits.txt');
const tooltipGui = read('gui/shared/00_WJ_military_trait_tooltip.gui');
assert(tooltipGui.includes("Trait.HasFlag( 'WJ_trait_use_context_name' )"));
const confirmGui = read('gui/interaction_confirmation.gui');
for (const key of ['WJ_fief_dismiss_duke_heir', 'WJ_fief_dismiss_king_heir']) {
  assert(confirmGui.includes("CharacterInteractionConfirmationWindow.GetSendName, Localize('"+key+"')"));
}
const adultNotice = render('WJ_fief_handoff_adult', { title: fief, wj_fief_office: { name: '相国府' } });
assert.equal(adultNotice, '府吏呈来旧印。晋国既归我承守，朝廷又命我接掌相国府，入朝就任。今日案上这些奏牍，从此便由我批阅。');
for (const [rank, kind, id, trait] of [
  [1, 'duke', 'WJ_rf.10', 'WJ_fief_ducal_heir'],
  [2, 'king', 'WJ_rf.11', 'WJ_fief_royal_heir'],
]) {
  fief.vars.wj_rf_rank = rank;
  const interaction = interactions['WJ_fief_designate_' + kind + '_heir_interaction'];
  assert.equal(one(interaction, 'category').value, 'interaction_category_diplomacy');
  assert.equal(one(one(interaction, 'needs_confirmation'), 'always').value, 'no');
  const send = (recipient, actor = lord) => {
    const scope = { root: actor, actor, recipient };
    game.execute(one(interaction, 'on_accept').children, actor, scope);
    return scope;
  };
  for (const denied of [outside, female, extraFief]) assert.equal(send(denied).event, undefined);
  assert.equal(send(male, { ...lord }).event, undefined);
  const interactionPasses = (menu, gate, recipient) =>
    game.check(one(menu, gate).children, lord, { root: lord, actor: lord, recipient });
  const visible = recipient => interactionPasses(interaction, 'is_shown', recipient);
  const available = recipient => interactionPasses(interaction, 'is_valid_showing_failures_only', recipient);
  const dismiss = interactions.WJ_fief_dismiss_heir_interaction;
  const scope = send(male);
  const oldAlternate = send(alternate);
  assert.equal(oldAlternate.event, id);
  assert(visible(male) && available(male));
  assert.equal(scope.event, id);
  const displayed = render(one(events[id], 'desc').value, scope);
  assert.match(displayed, /董璜.*晋国/);
  assert(!displayed.includes('['));
  assert.equal(wording('trait_'+trait), '$'+(rank === 1 ? 'WJ_fief_ducal_heir_generic' : 'WJ_fief_royal_heir_generic')+'$');
  assert.equal(one(traitDefs[trait], 'flag').value, 'WJ_trait_use_context_name');
  assert.equal(one(one(dismiss, 'cost'), 'prestige').value, 'medium_prestige_value');
  assert.equal(one(one(dismiss, 'cost'), 'influence').value, 'major_influence_value');
  assert.equal(fief.vars.wj_fief_designated_heir, undefined, 'sending leaves the old designation intact until confirmation');
  const options = events[id].children.filter(n => n.key === 'option');
  assert.equal(options.length, 2);
  game.execute(options[1].children.filter(n => n.key !== 'name'), lord, scope);
  assert.equal(male.traits.length, 0);
  fief.vars.wj_rf_rank = 3 - rank;
  game.execute(options[0].children.filter(n => n.key !== 'name'), lord, scope);
  assert.equal(fief.vars.wj_fief_designated_heir, undefined, 'the fief rank must still match the open confirmation');
  fief.vars.wj_rf_rank = rank;
  game.execute(options[0].children.filter(n => n.key !== 'name'), lord, scope);
  assert.equal(fief.vars.wj_fief_designated_heir, male);
  assert.equal(male.vars.wj_fief_heir_of, fief);
  assert.deepEqual(male.traits, [trait]);
  assert(!visible(male));
  assert(interactionPasses(dismiss, 'is_shown', male));
  assert(!interactionPasses(dismiss, 'is_shown', alternate));
  assert(visible(alternate) && !available(alternate));
  assert.equal(send(alternate).event, undefined);
  game.execute(options[0].children.filter(n => n.key !== 'name'), lord, oldAlternate);
  assert.equal(fief.vars.wj_fief_designated_heir, male, 'a second open confirmation cannot replace the sitting heir');
  assert.deepEqual(alternate.traits, []);
  male.is_alive = false;
  assert(available(alternate), 'the record of a deceased heir cannot keep the chair occupied');
  male.is_alive = true;
  assert.equal(game.number(values.WJ_fief_qin_candidate_score, male, { root: male, title: fief }), 5000);
  const dismissEffect = one(dismiss, 'on_accept').children;
  game.execute(dismissEffect, lord, { root: lord, actor: lord, recipient: alternate });
  assert.equal(fief.vars.wj_fief_designated_heir, male);
  assert.equal(alternate.opinionChange, undefined);
  delete male.opinionChange;
  game.execute(dismissEffect, lord, { root: lord, actor: lord, recipient: male });
  assert.equal(male.opinionChange?.target, lord, 'the dismissed heir changes their opinion of the dismissing lord');
  assert.equal(male.opinionChange.modifier, 'WJ_fief_dismissed_heir_opinion');
  assert.equal(fief.vars.wj_fief_designated_heir, undefined);
  assert.deepEqual(male.traits, []);
  assert(visible(alternate) && available(alternate));
  assert.equal(send(alternate).event, id);
  assert.equal(game.number(values.WJ_fief_qin_candidate_score, male, { root: male, title: fief }), 0);
}

const ministryGate = defs('common/scripted_triggers/zz_hd_minister_gate_triggers.txt').WJ_ministry_vacancy_heir;
const court = {};
const vacancy = runner({ effects: {}, values: {}, triggers: {}, primitives: {
  hd_holds_any_ministry_title_trigger: (person, _, n) => person.ministry === (n.value === 'yes'),
  is_councillor_of: (person, scopes) => person.council === scopes.councillor_liege,
  WJ_accepts_new_ministry_appointment_trigger: person => person.accepts,
  hd_minister_heir_merit_ok_trigger: person => person.merit >= 7,
} });
const available = { is_alive: true, ministry: false, accepts: true, merit: 7 };
const mayFillVacancy = person => vacancy.check(ministryGate.children, person, { councillor_liege: court });
assert(mayFillVacancy(available));
assert(!mayFillVacancy({ ...available, ministry: true }), 'a ministry vacancy cannot poach an incumbent title holder');
assert(!mayFillVacancy({ ...available, council: court }), 'a seat transfer cannot reopen another vacancy');
assert(!mayFillVacancy({ ...available, merit: 6 }));

const refusedFief = { holder: lord, vars: { wj_rf_rank: 2 }, laws: [], rejectLaw: true };
const refusedCapital = { holder: lord, vars: { wj_rf_capital_of: refusedFief }, laws: [] };
game.execute(effects.WJ_fief_qin_install.children, lord, {
  root: lord, wj_rf_law_title: refusedFief, wj_rf_capital_county: refusedCapital,
});
assert.equal(refusedFief.vars.wj_rf_qin_fief, undefined, "a rejected title law cannot mark the fief as enrolled");
assert.equal(refusedFief.set_destroy_if_invalid_heir, undefined, "a rejected law cannot arm fief dissolution");
assert.deepEqual(refusedCapital.laws, [], "the capital follows only a successfully enrolled main fief");
const law = defs('common/laws/WJ_qin_succession_law.txt').WJ_fief_qin_succession_law;
assert.equal(one(one(law, 'succession'), 'order_of_succession').value, 'appointment');
assert.equal(one(one(law, 'succession'), 'appointment_type').value, 'WJ_fief_qin_succession');
assert.equal(one(one(law, 'can_have'), 'government_has_flag').value, 'government_is_celestial');
assert.equal(one(one(law, 'can_realm_have'), 'always').value, 'no');
const appointment = defs('common/succession_appointment/WJ_qin_succession.txt');
assert.equal(one(appointment.WJ_fief_qin_succession, 'limit_to_de_jure').value, 'yes');
assert.equal(one(appointment.WJ_qin_succession, 'limit_to_de_jure').value, 'no');
console.log('PASS fief appointment: supreme liege, house branch, no existing fief, minor, gender law override, companion heir, invalid-heir guard and heir designation. Native transfers are engine fixtures.');

const settle = defs('common/scripted_effects/zz_hd_minister_handoff_effects.txt').hd_minister_settle_one_effect;
const oldOffice = 'title:e_minister_censor';
const slot = 'councillor_spymaster';
const handoffChecks = runner({
 effects: {}, triggers: {}, values: {},
 primitives: {
  has_council_position: (minister, _, node) => minister.position === node.value,
  is_councillor_of: (minister, scopes) => minister.court === scopes.councillor_liege,
  WJ_ministry_vacancy_heir: candidate => !candidate.position,
 },
 onEffect(node, subject, scopes) {
  if (node.key === 'assign_councillor_type') {
   assert.equal(one(node, 'type').value, slot);
   assert.equal(one(node, 'remove_existing_councillor').value, 'no');
   const title = subject[oldOffice];
   subject['cp:' + slot] = title.current_heir;
   // Model the existing on-get callback granting exactly the assigned slot.
   scopes.hd_cp_old.titles = scopes.hd_cp_old.titles.filter(held => held !== title);
   subject.outcome = 'appointed';
   return true;
  }
  if (node.key === 'destroy_title') {
   assert.equal(node.value, oldOffice);
   subject.outcome = 'retired-title';
   return true;
  }
  if (node.key === 'got_minister_position_effect') {
   assert.equal(subject, scopes.councillor_liege['cp:' + slot]);
   scopes.councillor_liege.outcome = 'recognized-incumbent';
   return true;
  }
  return false;
 },
});
for (const [occupant, contender, outcome] of [
 [undefined, { position: 'minister_works' }, 'retired-title'],
 [undefined, {}, 'appointed'],
 [{ position: slot }, { position: 'minister_works' }, 'recognized-incumbent'],
]) {
 const office = { current_heir: contender };
 const employer = { [oldOffice]: office, ['cp:' + slot]: occupant };
 const former = { [oldOffice]: office, titles: [office], position: 'minister_justice', court: employer };
 handoffChecks.execute(settle.children, former, { root: former, hd_cp_old: former, councillor_liege: employer },
  { MINISTER_TITLE: 'e_minister_censor', POSITION: slot });
 assert.equal(employer.outcome, outcome);
 assert.equal(former.position, 'minister_justice', 'the vacancy handler leaves the new office alone');
}
console.log('PASS deferred ministry handoff: correct vacancy only, serving heirs cannot be moved and a new incumbent is preserved.');

const chancellery = { laws: [], vars: {} };
const seat = 'WJ_minister_cheng_xiang';
const office = 'e_WJ_minister_cheng_xiang';
const imperialTitle = { holder: crown };
const officeScope = { ['title:' + office]: chancellery, 'title:h_china': imperialTitle, 'title:e_minister_grand_marshal': {} };
Object.assign(chancellery, officeScope);
const predecessor = { ...officeScope, is_alive: false, house };
const interim = { ...officeScope, is_alive: true, top_liege: crown, position: seat };
const inheritor = {
 ...officeScope, is_alive: true, is_adult: true, is_incapable: false, is_imprisoned: false, house,
 governmentFlags: ['government_is_celestial'], top_liege: crown, liege: crown, liege_or_court_owner: crown,
 titles: [chancellery],
};
const inherited = {
 holder: inheritor, ...officeScope, laws: ['WJ_fief_qin_succession_law'],
 vars: { wj_rf_rank: 1, wj_rf_qin_heir: inheritor, wj_fief_handoff_office: chancellery, wj_fief_handoff_done: true },
};
inherited.vars.wj_rf_qin_fief = inherited;
inheritor.vars = { wj_rf_owned_title: inherited };
chancellery.holder = inheritor;
const actualSeat = one(defs('common/council_positions/WJ_ministry_positions.txt')[seat], 'valid_character');
const powerEffects = defs('common/scripted_effects/WJ_fief_power_succession_effects.txt');
const staffTriggers = defs('common/scripted_triggers/WJ_mufu_triggers.txt');
const appoint = runner({
 triggers: { ...triggers, ...defs('common/scripted_triggers/WJ_chancellor_triggers.txt') },
 effects: powerEffects, values: {},
 primitives: {
  has_title_law: (title, _, n) => title.laws.includes(n.value),
  top_liege: (person, s, n, p) => person.top_liege === appoint.resolve(n.value, person, s, p),
  liege: (person, s, n, p) => person.liege === appoint.resolve(n.value, person, s, p),
  has_council_position: (person, _, n) => person.position === n.value,
  is_councillor_of: (person, s, n, p) => person.council === appoint.resolve(n.value, person, s, p),
  always: (_, _scopes, n) => n.value === 'yes',
  hd_is_any_ministry_title_trigger: title => title === chancellery,
  hd_holds_any_ministry_title_trigger: person => chancellery.holder === person,
  has_realm_law: (person, _, n) => person.law === n.value,
  has_diarchy_type: (person, _, n) => Boolean(person.diarch) && n.value === 'grand_secretariat',
  WJ_yinshi_not_hermit_trigger: () => false,
  custom_description: (person, scopes, n, p) => appoint.check(n.children.filter(field => field.key !== 'text'), person, scopes, p),
  WJ_mufu_owner_eligible: () => true,
  WJ_mufu_candidate_for_patron: person => person !== inheritor,
 },
 onEffect(n, person, scopes) {
  if (n.key === 'assign_councillor_type') {
   assert.equal(one(n, 'fire_on_actions').value, 'no');
   const candidate = appoint.resolve(one(n, 'target').value, person, scopes);
   if (appoint.check(actualSeat.children, candidate, { root: candidate })) {
    candidate.position = seat;
    candidate.council = person;
    person['cp:' + seat] = candidate;
   }
  } else if (n.key === 'create_title_and_vassal_change') {
   scopes[one(n, 'save_scope_as').value] = {};
  } else if (n.key === 'change_title_holder') {
   const recipient = appoint.resolve(one(n, 'holder').value, person, scopes);
   person.holder = recipient;
   if (recipient === inheritor && !inheritor.titles.includes(person)) inheritor.titles.push(person);
  } else if (n.key === 'got_minister_position_effect') {
   scopes.officeCallbacks = (scopes.officeCallbacks || 0) + 1;
  } else if (n.key === 'add_realm_law_skip_effects') {
   assert.equal(person['cp:' + seat], inheritor, 'actual office must precede the regency law');
   assert.equal(scopes.officeCallbacks, 1);
   person.law = n.value;
  } else if (n.key === 'WJ_sync_grand_secretariat_effect') {
   assert.equal(person.law, 'WJ_grand_chengxiang_law');
   person.diarch = inheritor;
  } else if (n.key === 'set_diarchy_swing') {
   assert.equal(person.diarch, inheritor);
   person.swing = Number(n.value);
  } else if (n.key === 'WJ_mufu_leave') {
   delete person.vars.wj_mufu_owner;
  } else if (n.key === 'WJ_mufu_attach') {
   assert(appoint.check(staffTriggers.WJ_mufu_selected_empty.children, person, scopes));
   const slot = [1, 2, 3, 4, 5].find(i => scopes['mufu_role_' + i]);
   scopes.actor.vars['wj_mufu_slot_' + slot] = scopes.recipient;
   scopes.recipient.vars.wj_mufu_owner = scopes.actor;
  } else if (!['WJ_fief_finish_companion_titles', 'resolve_title_and_vassal_change', 'got_council_position_effect', 'WJ_mingshi_on_formal_office',
   'remove_character_modifier', 'WJ_reconcile_contract_privileges_effect'].includes(n.key)) {
   return false;
  }
  return true;
 },
});
const chairAvailable = () => appoint.check(actualSeat.children, inheritor, { root: inheritor });
assert(chairAvailable(), 'the approved successor can take the vacant chair without receiving a regular appointment');
for (const field of ['wj_rf_qin_heir', 'wj_fief_handoff_office', 'wj_fief_handoff_done']) {
 const prior = inherited.vars[field];
 delete inherited.vars[field];
 assert(!chairAvailable(), 'missing ' + field + ' must not bypass the regular gate');
 inherited.vars[field] = prior;
}
inheritor.is_adult = false;
assert(!chairAvailable());
inheritor.is_adult = true;
const handoffScope = () => ({ title: inherited, councillor_liege: crown, root: inheritor, wj_fief_successor: inheritor, previous_holder: predecessor });
const runSeat = scope => appoint.run('WJ_fief_restore_seat', inheritor, scope,
 { OFFICE: office, POSITION: seat, LAW: 'WJ_grand_chengxiang_law', HAS_REGENCY_LAW: 'yes' });
const vacancyScope = runSeat(handoffScope());
assert.equal(vacancyScope.wj_fief_office_restored, true);
assert.equal(vacancyScope.officeCallbacks, 1);
assert.equal(inheritor.position, seat);
const alreadyInSeat = runSeat(handoffScope());
assert.equal(alreadyInSeat.officeCallbacks, undefined, 'an already seated successor does not get another appointment callback');
delete inheritor.position;
delete inheritor.council;
inheritor.titles = [inherited];
chancellery.holder = interim;
chancellery.previous_holder = predecessor;
chancellery.vars.wj_fief_native_office_heir = {};
chancellery.vars.wj_fief_native_office_from = predecessor;
crown['cp:' + seat] = interim;
assert.equal(runSeat(handoffScope()).wj_fief_office_restored, undefined, 'an independent grant is preserved');
assert.equal(chancellery.holder, interim);
const nativeHooks = defs('common/on_action/WJ_real_fief_on_actions.txt');
predecessor.vars = { wj_fief_recent_seal: inherited };
const officeReceipt = { root: interim, title: chancellery, previous_holder: predecessor, transfer_type: 'flag:appointment_succession' };
const observe = () => {
 const observer = nativeHooks.WJ_fief_record_office_transfer;
 assert(appoint.check(one(observer, 'trigger').children, interim, officeReceipt));
 appoint.execute(one(observer, 'effect').children, interim, officeReceipt);
};
observe();
assert.equal(chancellery.vars.wj_fief_native_office_heir, interim);
officeReceipt.transfer_type = 'flag:granted';
observe();
assert.equal(chancellery.vars.wj_fief_native_office_heir, undefined);
officeReceipt.transfer_type = 'flag:appointment_succession';
observe();
inherited.vars.wj_fief_inherit_regency = true;
const nativeTransfer = runSeat(handoffScope());
assert.equal(nativeTransfer.wj_fief_office_restored, true);
assert.equal(nativeTransfer.officeCallbacks, 1);
assert.equal(chancellery.holder, inheritor);
assert.equal(crown.diarch, inheritor);
assert.equal(crown.swing, 60);
const livingGate = one(nativeHooks.WJ_rf_living_inherit, 'trigger').children;
inherited.vars.wj_rf_qin_departing = predecessor;
delete inherited.vars.wj_fief_handoff_done;
assert(appoint.check(triggers.WJ_fief_handoff_ready.children, inheritor, handoffScope()));
assert(!appoint.check(triggers.WJ_fief_handoff_ready.children, inheritor, { ...handoffScope(), previous_holder: interim }), 'a previous holder from a different transfer cannot settle the new fief');
delete inherited.vars.wj_rf_qin_departing;
predecessor.is_alive = true;
for (const [transfer, eligible] of [['abdication',true],['stepped_down',true],['appointment_succession',true],['granted',false],['conquest',false]]) {
 assert.equal(appoint.check(livingGate, inheritor, { ...handoffScope(), transfer_type: 'flag:' + transfer }), eligible);
}
console.log('PASS chancellor inheritance: the engine-facing chair gate accepts the approved adult heir and the handoff records the actual seat.');

inherited.vars.wj_fief_handoff_source = predecessor;
inheritor.is_adult = false;
const minor = appoint.run('WJ_fief_finish_power', inheritor, handoffScope());
assert.equal(minor.wj_fief_office_restored, false);
assert.equal(minor.officeCallbacks, undefined);
assert.equal(inherited.holder, inheritor);
inheritor.is_adult = true;
const member = { vars: { wj_mufu_owner: predecessor, wj_fief_staff_patron: predecessor, wj_fief_staff_join_date: 16 } };
const elsewhere = { vars: { wj_mufu_owner: interim } };
inherited.vars.wj_fief_staff_source = predecessor;
inherited.vars.wj_fief_staff_1 = member;
inherited.vars.wj_fief_staff_2 = elsewhere;
inheritor.vars.wj_mufu_slot_5 = {};
appoint.run('WJ_fief_restore_mufu', inheritor, handoffScope());
assert.equal(member.vars.wj_mufu_owner, predecessor);
delete inheritor.vars.wj_mufu_slot_5;
appoint.run('WJ_fief_restore_mufu', inheritor, handoffScope());
assert.equal(inheritor.vars.wj_mufu_slot_1, member);
assert.equal(member.vars.wj_mufu_join_date, 16);
assert.equal(elsewhere.vars.wj_mufu_owner, interim);
console.log('PASS minor retains the fief without taking office; only qualifying staff follow when no incumbent household exists.');

const titleGui = read('gui/window_title.gui');
const fiefEntry = titleGui.match(/name = "wj_fief_candidate_entry"([\s\S]*?)^\t{5}\}/m)[1];
const fiefView = titleGui.match(/name = "wj_fief_candidates"([\s\S]*?)^\t{2}\}/m)[1];
assert.match(fiefEntry, /WJ_fief_candidates_title\x27, UIntToString\(Title\.GetID\)/);
assert.match(fiefView, /HasValue\(\x27WJ_fief_candidates_title\x27, UIntToString\(Title\.GetID\)\)/);
assert.match(fiefView, /datamodel = "\[(?:Title\.GetLineOfSuccession|GetPlayer\.MakeScope\.GetList\('wj_fief_candidates'\))\]"/);
const candidateScoreLines = titleGui.split('\n').filter(line => line.includes("'WJ_fief_qin_candidate_score'"));
assert.equal(candidateScoreLines.length, 2);
assert(candidateScoreLines.every(line => line.includes("AddScope('title', Title.MakeScope)")));
assert.doesNotMatch(fiefEntry + fiefView, /SuccessionAppointmentWindow|ToggleGameViewData/);
assert.match(titleGui, /ToggleGameViewData\( \x27title_appointment\x27, Title\.GetID \)/);
console.log('PASS fief list: preview and detail use the same title, with an independent read-only route and score scope.');

const candidateGui = defs('common/scripted_guis/WJ_qin_succession_guis.txt');
const rosterEffect = one(candidateGui.WJ_qin_gui_fief_candidates_prepare, 'effect').children;
const viewer = { registered: [], vars: {} };
const currentView = (title, actor = viewer) => game.check(
  one(candidateGui.WJ_qin_gui_fief_candidates_current, 'is_shown').children, actor, { root: actor, fief: title }
);
assert(!currentView(fief), 'the window flag alone cannot expose an unprepared list');
const spare = { ...male };
house.members = [female, spare, male, outside, extraFief, lord, juniorHouse];
fief.nativeHeirs = [male, female];
fief.laws = ['male_only_law', 'WJ_fief_qin_succession_law'];
game.execute(rosterEffect, viewer, { root: viewer, fief });
assert.deepEqual(viewer.registered, [male, spare], 'eligible native heir first, followed by eligible unranked relatives without duplicates');
fief.laws = ['equal_law', 'WJ_fief_qin_succession_law'];
game.execute(rosterEffect, viewer, { root: viewer, fief });
assert.deepEqual(viewer.registered, [male, female, spare], 'the title gender law governs the full roster');
const displayRank = person => game.number(values.WJ_fief_candidate_display_rank, person, { title: fief });
assert.deepEqual(viewer.registered.map(displayRank), [1, 2, 0], 'only the native succession list supplies rank numbers');

const county = { holder: lord, vars: { wj_rf_qin_fief: fief }, laws: ['WJ_fief_qin_succession_law'], nativeHeirs: [female] };
game.execute(rosterEffect, viewer, { root: viewer, fief: county });
assert.equal(viewer.vars.wj_fief_view_law_title, fief);
assert.deepEqual(viewer.registered, [male, female, spare], 'a companion with a divergent own heir displays the main fief roster');
assert(currentView(county), 'the same holder and link keep the prepared roster valid');
assert(!currentView(county, { registered: [], vars: {} }), 'the same title flag cannot expose a previous player roster');
const previousCountyHolder = county.holder;
county.holder = { ...lord };
assert(!currentView(county), 'a new holder invalidates a roster while the window is still open');
county.holder = previousCountyHolder;
delete county.vars.wj_rf_qin_fief;
assert(!currentView(county), 'unlinking the county immediately invalidates the cached main fief roster');
county.vars.wj_rf_qin_fief = fief;
assert(currentView(county));
assert.match(fiefView, /datacontext = "\[GetPlayer\.MakeScope\.Var\('wj_fief_view_law_title'\)\.Title\]"/);
assert.match(titleGui, /Var\('wj_rf_qin_fief'\)\.Title\.GetLineOfSuccession/);

const anotherHolder = { ...lord, house: { members: [] } };
const anotherFief = { holder: anotherHolder, vars: { wj_rf_qin_fief: fief }, laws: ['WJ_fief_qin_succession_law'] };
game.execute(rosterEffect, viewer, { root: viewer, fief: anotherFief });
assert.deepEqual(viewer.registered, [], 'switching to another fief clears the previous roster');
assert.equal(viewer.vars.wj_fief_view_law_title, anotherFief, 'a stale link with a different holder cannot supply another fief roster');
assert(currentView(anotherFief));
anotherFief.laws = [];
assert(!currentView(anotherFief));
game.execute(rosterEffect, viewer, { root: viewer });
assert.equal(viewer.vars.wj_fief_view_law_title, undefined);
assert.equal(viewer.vars.wj_fief_view_holder, undefined);
assert.equal(game.number(values.WJ_fief_candidate_display_rank, spare, {}), 0);
assert.match(fiefEntry, /WJ_qin_gui_fief_candidates_prepare/);
assert.match(fiefView, /WJ_qin_gui_fief_candidates_current/);
assert.match(fiefView, /WJ_fief_candidate_display_rank/);
assert.match(fiefView, /WJ_fief_candidates_unranked/);

const hideEfficiency = one(candidateGui.WJ_qin_gui_hide_governor_efficiency, 'is_shown').children;
const empire = { tier: 5, laws: [] };
const hegemon = { tier: 6, laws: [] };
const emperor = { independentCelestial: true, primary_title: empire, laws: ['WJ_qin_succession_law'] };
assert(game.check(hideEfficiency, emperor, { appointment_title: empire }));
assert(!game.check(hideEfficiency, { ...emperor, primary_title: hegemon }, { appointment_title: hegemon }));
assert(game.check(hideEfficiency, lord, { appointment_title: fief }));
assert(!game.check(hideEfficiency, lord, { appointment_title: { tier: 3, laws: [] } }));

const realmGui = read('gui/window_my_realm.gui');
const lostTitlesType = 'type vbox_my_realm_succession_title_lost_item = vbox';
const lostTitlesBody = realmGui.slice(realmGui.indexOf(lostTitlesType) + lostTitlesType.length, realmGui.indexOf('type vbox_succession_content_default'));
const lostTitlesRow = one(one(parse('card = ' + lostTitlesBody), 'card'), 'hbox');
const lostTitlesText = one(lostTitlesRow, 'vbox');
const requiredTitles = lostTitlesRow.children.find(n => n.key === 'fixedgridbox' && one(n, 'name').value === '"required_government_box"');
assert.equal(lostTitlesRow.children.some(n => n.key === 'text_single'), false);
for (const name of ['required_government_label', 'required_government_warning']) {
  const text = lostTitlesText.children.find(n => n.key === 'text_single' && one(n, 'name').value === '"' + name + '"');
  assert.equal(one(text, 'visible').value, one(requiredTitles, 'visible').value);
  assert.equal(one(text, 'max_width').value, '340');
  assert.equal(one(text, 'tooltip').value, one(text, 'text').value);
}
const successionRows = realmGui.slice(realmGui.indexOf('name = "line_of_succession_box"'), realmGui.indexOf('type tooltip_my_realm_to_liege'));
assert.match(realmGui, /dynamicgridbox = \{\s*name = "line_of_succession_box"/);
assert.match(successionRows, /datamodel = "\[MyRealmWindow.GetLineOfSuccession\]"/);
assert.match(successionRows, /portrait_shoulders = \{\s*name = "heir_portrait"/);
assert.match(successionRows, /text_single = \{\s*name = "vassal_stances_that_prefer"/);
assert.doesNotMatch(fiefView + successionRows, /\.Execute\(|oncreate =|on_update =|set_parent_size_to_minimum/);
console.log('PASS full eligible fief roster, native ranking and deduplication, gender law, title switch, efficiency scope, native realm heir row and stacked title-loss warnings.');
