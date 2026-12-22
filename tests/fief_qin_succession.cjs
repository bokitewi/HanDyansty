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
const land = { holder: lord, de_jure_liege: lower, vars: {}, laws: [] };
const outside = { holder: lord, vars: {}, laws: [] };
const ordinaryOffice = { holder: lord, ministry: true, vars: {}, laws: [] };
lower.de_jure_liege = fief;
capital.de_jure_liege = land;
lord.vars = { wj_rf_owned_title: fief };
lord.titles.push(land, outside, ordinaryOffice);
const game = runner({
  triggers, effects, values,
  primitives: {
    game_start_date: (c, _, n) => c.bookmark === n.value,
    is_noble_family_title: (t, _, n) => !!t.family === (n.value === 'yes'),
    hd_is_any_ministry_title_trigger: (t, _, n) => !!t.ministry === (n.value === 'yes'),
    target_is_de_jure_liege_or_above: (t, scopes, n, params) => {
      const ancestor = game.resolve(n.value, t, scopes, params);
      for (let parent = t.de_jure_liege; parent; parent = parent.de_jure_liege)
        if (parent === ancestor) return true;
      return false;
    },
    top_liege: (c, s, n, p) => c.top_liege === game.resolve(n.value, c, s, p),
    has_title_law: (title, _, n) => title.laws.includes(n.value),
    has_realm_law: (c, _, n) => c.laws.includes(n.value),
    any_held_title: (c, s, n, p) => c.titles.some(title => game.check(n.children, title, { ...s, prev: c }, p)),
    WJ_inner_emperor_trigger: character => character.independentCelestial,
  },
  onEffect(n, ctx, s, p) {
    // Identity refresh is independent of the law-sync stage exercised here.
    if(n.key==='WJ_rf_refresh_holder'&&s.nativeLawSyncProbe)return true;
    // This fixture checks native title delivery. Timed health cases run in miaoshi.cjs.
    if (['WJ_health_new_case', 'WJ_health_begin', 'WJ_health_end'].includes(n.key)) return true;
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
    } else if (n.key === 'trigger_event') {
      if (n.children.some(field=>field.key==='id')) s.event = one(n, 'id').value;
      else { s.queuedAction = one(n,'on_action').value; s.queuedDays = one(n,'days').value; }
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
fief.laws = ['male_only_law'];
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
assert.equal(fief.set_destroy_if_invalid_heir, 'yes');
// The death snapshot cannot choose a recipient. Only the completed native title gain can.
const estate = { holder: lord, family: true, vars: {}, laws: ['noble_family_succession_law'] };
lord.titles.push(estate);
const eldest = { is_alive: true }, younger = { is_alive: true };
const hooks = one(effects.WJ_rf_inherit_effect, 'if');
for (const rank of [1, 2]) {
  fief.vars.wj_rf_rank = rank;
  fief.holder = lord;
  delete fief.current_heir;
  game.execute(effects.WJ_fief_qin_prepare_succession.children, lord, { root: lord });
  assert.equal(fief.set_destroy_on_succession, undefined);
  assert.equal(fief.vars.wj_rf_qin_heir, undefined);
  fief.holder = eldest;
  const receipt = { root: eldest, title: fief, previous_holder: lord };
  const inherited = defs('common/on_action/WJ_real_fief_on_actions.txt').WJ_rf_inherit;
  assert.equal(one(one(inherited, 'effect'), 'WJ_rf_inherit_effect').value, 'yes');
  assert(game.check(one(inherited, 'trigger').children, eldest, receipt));
  assert(!game.check(one(hooks, 'limit').children, younger, { ...receipt, root: younger }));
  assert(!game.check(one(hooks, 'limit').children, eldest, { ...receipt, previous_holder: younger }));
  game.execute([hooks], eldest, receipt);
  assert.equal(fief.vars.wj_rf_qin_heir, eldest);
  assert.equal(receipt.event, 'WJ_rf.8');
  assert(!game.check(one(hooks, 'limit').children, eldest, receipt), 'duplicate native gain callbacks must not enqueue a second event');
  assert.equal(one(one(hooks, 'trigger_event'), 'days').value, '1');
  assert(game.check(triggers.WJ_fief_handoff_ready.children, eldest, receipt));
  fief.current_heir = younger;
  const style = triggers.WJ_fief_first_heir_of_rank.children;
  assert(game.check(style, fief, { prev: younger }, { RANK: rank }));
  assert(!game.check(style, fief, { prev: eldest }, { RANK: rank }));
  assert(!game.check(style, capital, { prev: younger }, { RANK: rank }));
}
const events = defs('events/WJ_real_fief_events.txt');
const handoffEvent = one(events['WJ_rf.8'], 'immediate');
assert(one(handoffEvent, 'WJ_fief_finish_power'));
assert.doesNotMatch(JSON.stringify(handoffEvent), /set_house_head|set_player_character|set_designated_heir/);
assert(!events['WJ_rf.10'] && !events['WJ_rf.11']);
assert(!Object.keys(defs('common/character_interactions/WJ_real_fief_interactions.txt')).length);
const loc = read('localization/simp_chinese/events/WJ_real_fief_l_simp_chinese.yml');
const wording = key => loc.match(new RegExp('^ '+key+':0 "(.*)"$', 'm'))[1];
const render = (key, refs) => wording(key).replace(/\[SCOPE\.s(C|Title)\('([^']+)'\)\.(GetFirstName|GetNameNoTier)\]/g,
  (_, type, scope, getter) => {
    assert.equal(type, getter === 'GetFirstName' ? 'C' : 'Title');
    assert.ok(refs[scope]?.name, 'missing reference: '+scope);
    return refs[scope].name;
  });
fief.name = '晋国';
const adultNotice = render('WJ_fief_handoff_adult', { title: fief, wj_fief_office: { name: '相国府' } });
assert.equal(adultNotice, '府吏呈来旧印。晋国既归我承守，朝廷又命我接掌相国府，入朝就任。今日案上这些奏牍，从此便由我批阅。');
const refusedFief = { holder: lord, vars: { wj_rf_rank: 2 }, laws: [], rejectLaw: true };
const refusedCapital = { holder: lord, vars: { wj_rf_capital_of: refusedFief }, laws: [] };
game.execute(effects.WJ_fief_qin_install.children, lord, {
  root: lord, wj_rf_law_title: refusedFief, wj_rf_capital_county: refusedCapital,
});
assert.equal(refusedFief.vars.wj_rf_qin_fief, undefined, "a rejected title law cannot mark the fief as enrolled");
assert.equal(refusedFief.set_destroy_if_invalid_heir, undefined, "a rejected law cannot arm fief dissolution");
assert.deepEqual(refusedCapital.laws, [], "the capital follows only a successfully enrolled main fief");
const law = defs('common/laws/WJ_qin_succession_law.txt').WJ_fief_qin_succession_law;
const gameRoot = 'E:/SteamLibrary/steamapps/common/Crusader Kings III/game/';
const succession = law => one(law, 'succession').children.map(n => [n.key, n.value]);
assert.deepEqual(succession(law), [['order_of_succession', 'noble_family'], ['title_division', 'single_heir']]);
assert.equal(one(law, 'flag').value, 'can_designate_heirs');
assert(!require('node:fs').existsSync('common/succession_election/WJ_fief_family_heir.txt'));
assert(!defs('common/on_action/WJ_real_fief_on_actions.txt').WJ_fief_election_gain);
const familyLawPath = 'common/laws/01_title_succession_laws.txt';
const definition = source => source.match(/^noble_family_succession_law = \{[\s\S]*?^\}/m)[0].replace(/\r/g, '');
assert.equal(definition(read(familyLawPath)), definition(read(gameRoot + familyLawPath)));
assert(land.laws.includes('WJ_fief_qin_succession_law'));
assert.deepEqual(outside.laws, []);
assert.deepEqual(ordinaryOffice.laws, []);
assert.equal(one(events['WJ_rf.4'], 'hidden').value, 'yes');
assert(!read('common/on_action/WJ_real_fief_on_actions.txt').includes('WJ_fief_record_companion_inheritance'));
assert(!read('common/scripted_effects/WJ_fief_power_succession_effects.txt').includes('WJ_fief_finish_companion_titles'));
assert(!read('gui/window_title.gui').includes('WJ_FiefEstateSuccession'));
// Native inheritance can deliver a personal county before its fief. Eligibility
// must use the county's existing anchor and never revoke a law inside that batch.
const incoming = {is_alive:true,bookmark:'190.1.1',vars:{},titles:[]};
const inTransit = {holder:incoming,de_jure_liege:lower,tier:2,vars:{wj_rf_qin_fief:fief},laws:['WJ_fief_qin_succession_law']};
incoming.titles=[inTransit];
assert(game.check(one(law,'can_title_have').children,inTransit,{}),'existing fief anchor remains eligible before the new holder receives the fief');
const receipt={title:inTransit,root:incoming,transfer_type:'flag:inheritance',nativeLawSyncProbe:true};
const actions=defs('common/on_action/WJ_real_fief_on_actions.txt');
game.execute(one(actions.WJ_rf_refresh,'effect').children,incoming,receipt);
assert.deepEqual(inTransit.laws,['WJ_fief_qin_succession_law']);
assert.equal(inTransit.vars.wj_rf_qin_fief,fief);
const defer=actions.WJ_fief_defer_land_laws,settle=actions.WJ_fief_settle_land_laws;
assert(game.check(one(defer,'trigger').children,incoming,receipt));
assert(!game.check(one(defer,'trigger').children,{...incoming,bookmark:'218.1.1'},receipt));
game.execute(one(defer,'effect').children,incoming,receipt);
assert.equal(receipt.queuedAction,'WJ_fief_settle_land_laws');assert.equal(receipt.queuedDays,'1');
assert.equal(one(actions.on_title_gain,'on_actions').children.filter(n=>n.key==='WJ_fief_defer_land_laws').length,1);
assert(!one(actions.on_title_gain_inheritance,'on_actions').children.some(n=>n.key==='WJ_fief_defer_land_laws'));
// The saved transfer type is still present next day. The separate settlement
// stage must run once without erasing engine data or deferring itself again.
incoming.vars.wj_rf_owned_title=fief;
assert(game.check(one(settle,'trigger').children,inTransit,receipt));
game.execute(one(settle,'effect').children,inTransit,receipt);
assert.equal(receipt.transfer_type,'flag:inheritance');
assert.deepEqual(inTransit.laws,['WJ_fief_qin_succession_law']);
delete incoming.vars.wj_rf_owned_title;
receipt.transfer_type='flag:inheritance';
game.execute(one(settle,'effect').children,inTransit,receipt);
assert.deepEqual(inTransit.laws,[]);assert.equal(inTransit.vars.wj_rf_qin_fief,undefined);
for(const transfer of ['inheritance','abdication','stepped_down','appointment_succession']) {
  const county={...inTransit,vars:{wj_rf_qin_fief:fief},laws:['WJ_fief_qin_succession_law']};
  const event={...receipt,title:county,transfer_type:'flag:'+transfer};
  game.execute(one(actions.WJ_rf_refresh,'effect').children,incoming,event);
  assert.deepEqual(county.laws,['WJ_fief_qin_succession_law'],transfer+' leaves laws untouched during delivery');
  assert(game.check(one(defer,'trigger').children,incoming,event));
}
const formerHolder=fief.holder;
fief.holder=incoming;incoming.vars.wj_rf_owned_title=fief;incoming.titles=[fief,inTransit];
game.execute(one(settle,'effect').children,fief,{root:fief,transfer_type:'flag:inheritance'});
assert.equal(inTransit.vars.wj_rf_qin_fief,fief,'a fief-first receipt settles all held personal titles');
fief.holder=formerHolder;incoming.titles=[inTransit];
// Fief-first delivery keeps the same law too; unrelated grants still clear it immediately.
incoming.vars.wj_rf_owned_title=fief;
game.run('WJ_fief_sync_land_law',inTransit,{});
game.run('WJ_fief_sync_land_law',inTransit,{transfer_type:'flag:inheritance'});
assert.equal(inTransit.vars.wj_rf_qin_fief,fief);
delete incoming.vars.wj_rf_owned_title;
game.run('WJ_fief_sync_land_law',inTransit,{transfer_type:'flag:granted'});
assert.deepEqual(inTransit.laws,[]);
// A county leaves the fief holder, then is acquired again.
land.holder = { vars: {} };
game.execute(effects.WJ_fief_sync_land_law.children, land, {});
assert.deepEqual(land.laws, []);
assert.equal(land.vars.wj_rf_qin_fief, undefined);
land.holder = lord;
game.execute(effects.WJ_fief_sync_land_law.children, land, {});
assert.equal(land.vars.wj_rf_qin_fief, fief);
// Native noble_family is title-only: realm eligibility defaults to false and must not be declared.
assert(!law.children.some(n => n.key === 'can_realm_have'));
assert(!game.check(one(law, 'can_title_have').children, { ...estate, tier: 3, tier_kingdom: 4, tier_county: 2 }));
const appointment = defs('common/succession_appointment/WJ_qin_succession.txt');
assert(!appointment.WJ_fief_qin_succession);
assert.equal(one(appointment.WJ_qin_succession, 'limit_to_de_jure').value, 'no');
// Restore the native designation entry for fiefs, retaining the imperial exclusion.
const designate = defs('common/character_interactions/00_heir.txt').designate_heir_interaction;
const designation = runner({ primitives: {
  always: (c, s, n) => n.value === 'yes',
  WJ_inner_emperor_trigger: (c, s, n) => Boolean(c.emperor) === (n.value === 'yes'),
  is_child_of: (c, s) => c.parent === s.actor,
} });
const designationShown = one(designate, 'is_shown').children;
for (const actor of [{fief: 'duke'}, {fief: 'king'}, {emperor: true}, {emperor: true, hegemon: true}]) {
  const child = {parent: actor};
  assert.equal(designation.check(designationShown, actor, {root: actor, actor, recipient: child}), !actor.emperor);
}
assert(read('common/character_interactions/00_heir.txt').includes('set_designated_heir = scope:recipient'));
console.log('PASS fief uses native noble_family succession, the estate law matches vanilla, and land law follows ownership.');
const releaseDefinition = (base = '') => defs(base + 'common/scripted_effects/10_dlc_tgp_scripted_effects.txt').fired_minister_position_effect;
const [nativeRelease, betaRelease] = [releaseDefinition(gameRoot), releaseDefinition()];
const scriptShape = ({ key, op, value, children }) => [key, op, value, children?.map(scriptShape)];
assert.deepEqual(scriptShape(one(one(betaRelease, 'if'), 'switch')), scriptShape(one(one(nativeRelease, 'if'), 'switch')));
const releaseLimit = one(one(betaRelease, 'if'), 'limit');
const releaseCheck = runner({ effects: {}, triggers: {}, values: {}, primitives: {
 tgp_has_access_to_ministry_trigger: () => true,
 WJ_powerful_minister: (person, _, node) => Boolean(person.powerful) === (node.value === 'yes'),
 has_character_flag: (person, _, node) => (person.flags || []).includes(node.value),
} });
const councilOwner = {};
const living = { is_alive: true };
const dying = { is_alive: true, flags: ['about_to_die_but_not_dead_yet_flag'] };
const vacancy = person => ({ root: person, councillor_liege: councilOwner });
assert(releaseCheck.check(releaseLimit.children, living, vacancy(living)));
assert(!releaseCheck.check(releaseLimit.children, { ...living, powerful: true }, vacancy(living)));
assert(!releaseCheck.check(releaseLimit.children, dying, vacancy(dying)), 'ordinary death leaves succession to the engine');
assert(!releaseCheck.check(releaseLimit.children, living, { ...vacancy(living), wj_ty_departing_minister: living }), 'a reviewed dismissal leaves the seat vacant');
assert(!releaseCheck.check(releaseLimit.children, living, { ...vacancy(living), new_councillor: {} }), 'explicit replacement does not run concurrent vacancy assignment');
console.log('PASS: native ministry release rules, with death, authorized dismissal and explicit replacement excluded from vacancy assignment.');

const chancellery = { laws: [], vars: {} };
const seat = 'WJ_minister_cheng_xiang';
const office = 'e_WJ_minister_cheng_xiang';
const imperialTitle = { holder: crown };
const sikong = { vars: {} };
const situ = { vars: {} };
const officeScope = {
 ['title:' + office]: chancellery, 'title:h_china': imperialTitle, 'title:e_minister_grand_marshal': {},
 'title:e_minister_chancellor': situ, 'title:e_minister_censor': sikong,
};
Object.assign(situ, officeScope);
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
const ministerCandidates = defs('common/scripted_triggers/10_tgp_triggers.txt').tgp_can_be_a_minister_trigger;
const playerAppointment = one(one(ministerCandidates, 'trigger_if'), 'OR');
const officeHandoffException = one(playerAppointment, 'AND');
const nativeGains = defs('common/on_action/title_on_actions.txt').on_title_gain;
const ministerBranch = function findBranch(node) {
 if (node.key === 'else_if' && node.children.some(child => child.key === 'switch' && child.children.some(arm => arm.key === 'title:e_minister_chancellor'))) return node;
 for (const child of node.children || []) { const branch = findBranch(child); if (branch) return branch; }
}(nativeGains);
assert(ministerBranch);
const deferredGrant = one(one(ministerBranch, 'limit'), 'NOT');
const powerEffects = defs('common/scripted_effects/WJ_fief_power_succession_effects.txt');
const staffTriggers = defs('common/scripted_triggers/WJ_mufu_triggers.txt');
const appoint = runner({
 triggers: { ...triggers, ...defs('common/scripted_triggers/WJ_chancellor_triggers.txt'),
      WJ_ty_chancellor_approved: defs('common/scripted_triggers/WJ_tingyi_appointment_triggers.txt').WJ_ty_chancellor_approved },
 effects: {
  ...powerEffects,
  WJ_cx_apply_lifetime_law: defs('common/scripted_effects/WJ_chancellor_lifecycle_effects.txt').WJ_cx_apply_lifetime_law,
 }, values: { WJ_court_takeover_serial: values.WJ_court_takeover_serial },
 primitives: {
  is_ai: (person, _, n) => (person.is_ai ?? true) === (n.value === 'yes'),
  WJ_ty_official_disbarred: (person, _, n) => Boolean(person.disbarred) === (n.value === 'yes'),
  tgp_has_access_to_ministry_trigger: () => true,
  is_vassal_or_below_of: (person, scopes, n) => person.top_liege === appoint.resolve(n.value, person, scopes),
  has_title_law: (title, _, n) => title.laws.includes(n.value),
  game_start_date: (_, __, n) => n.value === '190.1.1',
  top_liege: (person, s, n, p) => person.top_liege === appoint.resolve(n.value, person, s, p),
  liege: (person, s, n, p) => person.liege === appoint.resolve(n.value, person, s, p),
  has_council_position: (person, _, n) => person.position === n.value,
  is_councillor_of: (person, s, n, p) => person.council === appoint.resolve(n.value, person, s, p),
  always: (_, _scopes, n) => n.value === 'yes',
  is_title_created: (title, _, n) => Boolean(title.holder) === (n.value === 'yes'),
  hd_is_any_ministry_title_trigger: title => [chancellery, situ, sikong].includes(title),
  hd_holds_any_ministry_title_trigger: person => chancellery.holder === person,
  has_realm_law: (person, _, n) => person.law === n.value,
  has_diarchy_type: (person, _, n) => Boolean(person.diarch) && n.value === 'grand_secretariat',
  WJ_yinshi_not_hermit_trigger: () => false,
  custom_description: (person, scopes, n, p) => appoint.check(n.children.filter(field => field.key !== 'text'), person, scopes, p),
  WJ_mufu_owner_eligible: () => true,
  WJ_mufu_candidate_for_patron: person => person !== inheritor,
 },
 onEffect(n, person, scopes) {
  if (n.key === 'add_title_law') {
   person.laws.push(n.value);
  } else if (n.key === 'remove_title_law') {
   person.laws = person.laws.filter(law => law !== n.value);
  } else if (n.key === 'assign_councillor_type') {
   assert.equal(one(n, 'fire_on_actions').value, 'no');
   const candidate = appoint.resolve(one(n, 'target').value, person, scopes);
   const position = one(n, 'type').value;
   const qualifies = position === seat
    ? appoint.check(actualSeat.children, candidate, { root: candidate })
    : appoint.check([officeHandoffException], candidate, { root: candidate }, { COURT_OWNER: 'title:h_china.holder' });
   if (qualifies) {
    candidate.position = position;
    candidate.council = person;
    person['cp:' + position] = candidate;
   }
  } else if (n.key === 'create_title_and_vassal_change') {
   scopes[one(n, 'save_scope_as').value] = one(n, 'type').value;
  } else if (n.key === 'change_title_holder') {
   const recipient = appoint.resolve(one(n, 'holder').value, person, scopes);
   person.holder = recipient;
   if (recipient === inheritor && !inheritor.titles.includes(person)) inheritor.titles.push(person);
   if (person === situ) assert(!appoint.check([deferredGrant], inheritor, { root: inheritor, title: situ }));
  } else if (n.key === 'got_minister_position_effect') {
   scopes.officeCallbacks = (scopes.officeCallbacks || 0) + 1;
  } else if (n.key === 'add_realm_law_skip_effects') {
   assert.equal(person['cp:' + inheritor.position], inheritor, 'actual office must precede the regency law');
   assert((scopes.officeCallbacks || 0) <= 1);
   person.law = n.value;
  } else if (n.key === 'WJ_sync_grand_secretariat_effect') {
   const expectedLaw = { [seat]: 'WJ_grand_chengxiang_law', councillor_chancellor: 'grand_chancellor_law', councillor_spymaster: 'grand_censor_law' };
   assert.equal(person.law, expectedLaw[inheritor.position]);
   person.diarch = inheritor;
  } else if (n.key === 'set_diarchy_swing') {
   assert.equal(person.diarch, inheritor);
   person.swing = appoint.resolve(n.value, person, scopes);
  } else if (n.key === 'trigger_event') {
   (scopes.events ||= []).push(n.value || one(n, 'id').value);
  } else if (n.key === 'every_held_title') {
   const limit = one(n, 'limit');
   for (const t of person.titles) {
    if (appoint.check(limit.children, t, {...scopes, prev: person})) {
     appoint.execute(n.children.filter(x => x !== limit), t, scopes);
    }
   }
  } else if (n.key === 'WJ_mufu_leave') {
   delete person.vars.wj_mufu_owner;
  } else if (n.key === 'WJ_mufu_attach') {
   assert(appoint.check(staffTriggers.WJ_mufu_selected_empty.children, person, scopes));
   const slot = [1, 2, 3, 4, 5].find(i => scopes['mufu_role_' + i]);
   scopes.actor.vars['wj_mufu_slot_' + slot] = scopes.recipient;
   scopes.recipient.vars.wj_mufu_owner = scopes.actor;
  } else if (!['resolve_title_and_vassal_change', 'got_council_position_effect', 'WJ_mingshi_on_formal_office',
   'remove_character_modifier', 'WJ_reconcile_contract_privileges_effect', 'WJ_cx_finish_appointment'].includes(n.key)) {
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
assert.deepEqual(chancellery.laws, ['WJ_chancellor_life_law'], 'the recreated chancellery recovers its lifetime law');
chancellery.laws = ['noble_family_succession_law'];
const alreadyInSeat = runSeat(handoffScope());
assert.equal(alreadyInSeat.officeCallbacks, undefined, 'an already seated successor does not get another appointment callback');
assert.deepEqual(chancellery.laws, ['WJ_chancellor_life_law'], 'an already seated chancellor also recovers the law');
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
// A torn-down seat and incomplete native handoff receipt cannot divert the recorded office.
assert(read('common/on_action/death.txt').indexOf('WJ_fief_qin_prepare_succession') < read('common/on_action/death.txt').indexOf('WJ_name_before_death'));
predecessor.titles = [chancellery];
const captureScope = { root: predecessor };
const captures = read('common/scripted_effects/WJ_fief_power_succession_effects.txt').match(/WJ_fief_capture_seat = \{ OFFICE[^}]*\}/g);
assert.equal(captures.length, 10);
assert(captures.every(call => /^WJ_fief_capture_seat = \{ OFFICE = \w+ \}$/.test(call)));
appoint.run('WJ_fief_capture_seat', predecessor, captureScope, { OFFICE: office });
assert.equal(captureScope.wj_fief_old_office, chancellery, 'the held office survives loss of the council seat');
chancellery.holder = interim;
crown['cp:' + seat] = interim;
delete chancellery.vars.wj_fief_native_office_heir;
inheritor.titles = inheritor.titles.filter(t => t !== chancellery);
delete inheritor.position;
delete inheritor.council;
chancellery.vars.wj_fief_handoff_fief = inherited;
inherited.vars.wj_fief_handoff_source = predecessor;
assert.equal(runSeat(handoffScope()).wj_fief_office_restored, true);
assert(chancellery.holder === inheritor, 'only the actual fief holder takes the recorded office');
chancellery.vars.wj_fief_handoff_fief = inherited;
officeReceipt.transfer_type = 'flag:granted';
observe();
assert.equal(chancellery.vars.wj_fief_handoff_fief, undefined, 'a new explicit grant supersedes the pending native handoff');
console.log('PASS pre-cleanup office snapshot and actual fief-holder restoration without a native interim receipt.');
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

delete inheritor.position;
delete inheritor.council;
inheritor.titles = [inherited];
assert(appoint.check([deferredGrant], inheritor, { root: inheritor, title: situ }), 'ordinary title gains still run their normal callback');
const ordinarySeat = appoint.run('WJ_fief_restore_seat', inheritor, handoffScope(),
 { OFFICE: 'e_minister_chancellor', POSITION: 'councillor_chancellor', LAW: 'grand_chancellor_law', HAS_REGENCY_LAW: 'yes' });
assert.equal(ordinarySeat.wj_fief_office_change, 'created');
assert.equal(situ.holder, inheritor);
assert.equal(crown['cp:councillor_chancellor'], inheritor);
assert.equal(ordinarySeat.officeCallbacks, 1);
assert.equal(crown.law, 'grand_chancellor_law');
assert.equal(crown.swing, 60);
assert.equal(inheritor.vars.wj_fief_restoring_office, undefined);
assert(!appoint.check([officeHandoffException], inheritor, { root: inheritor }, { COURT_OWNER: 'title:h_china.holder' }));
console.log('PASS vacant native ministry: recreate it, take its seat once, and only then restore the relevant regency.');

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

// Run the real next-day dispatch with independent title, council and diarchy state.
Object.assign(inherited.vars, {wj_fief_handoff_court: crown, wj_fief_handoff_serial: 0, wj_fief_handoff_office: situ});
delete inherited.vars.wj_fief_inherit_regency;
delete inherited.vars.wj_fief_staff_source;
Object.assign(sikong, officeScope, {holder: inheritor, current_heir: interim});
Object.assign(inheritor, {is_ruler: true, position: 'councillor_spymaster', council: crown, titles: [sikong, inherited]});
Object.assign(crown, {'cp:councillor_spymaster': inheritor, swing: 100});
delete crown['cp:councillor_chancellor'];
delete crown['cp:' + seat];
situ.holder = interim;
const inheritPower = () => appoint.run('WJ_fief_finish_power', inheritor, handoffScope());
const retained = inheritPower();
assert.equal(retained.wj_kept_office, true);
assert.equal(retained.officeCallbacks, undefined);
assert.equal(situ.holder, interim);
assert.equal(crown.law, 'grand_censor_law');
assert.equal(crown.swing, 60);
for (const condition of ['is_imprisoned', 'is_incapable', 'disbarred']) {
 inheritor[condition] = true;
 assert.equal(inheritPower().wj_fief_office_restored, false, condition);
 inheritor[condition] = false;
}
imperialTitle.vars = {wj_takeover_serial: 1};
assert.equal(inheritPower().wj_fief_office_restored, false, 'a concluded seizure prevails');
imperialTitle.vars.wj_takeover_serial = 0;
inherited.vars.wj_fief_handoff_office = chancellery;
delete chancellery.holder;
const promoted = inheritPower();
assert.equal(promoted.wj_new_chancellor, true);
assert.equal(promoted.officeCallbacks, 1);
assert.equal(chancellery.holder, inheritor);
assert.equal(sikong.holder, interim, 'only the superseded office returns to its own heir');
assert.equal(crown.swing, 60);
assert.equal(crown.law, 'WJ_grand_chengxiang_law');

const proclamation = defs('events/WJ_ty_peerage_events.txt');
const dispatch = proclamation['WJ_ty_peerage.8'];
const caseScopes = {...handoffScope(), wj_ab_successor: crown, wj_ab_old_emperor: predecessor,
 wj_ty_depose_regent: inheritor, wj_deposition_office: chancellery,
 wj_deposition_serial: 0, wj_ty_depose_restored_swing: 100};
crown.swing = 0;
inheritor.vars.wj_deposition_pending = crown;
const due = () => appoint.check(one(dispatch, 'trigger').children, inheritor, caseScopes);
assert(due());
appoint.execute(one(dispatch, 'immediate').children, inheritor, caseScopes);
assert.equal(caseScopes.officeCallbacks, undefined);
assert.equal(crown.swing, 100);
assert.deepEqual(caseScopes.events, ['WJ_ty_peerage.9']);
assert(!due(), 'the personal receipt cannot restore or add power twice');
// A deposed sovereign's Situ can lose both title and seat during native transfer.
delete situ.holder;
delete crown['cp:' + seat];
delete crown['cp:councillor_chancellor'];
delete inheritor.position;
delete inheritor.council;
delete crown.diarch;
inheritor.titles = [inherited];
crown.swing = 0;
inheritor.vars.wj_deposition_pending = crown;
const situCase = {...handoffScope(), wj_ab_successor: crown, wj_ab_old_emperor: predecessor,
 wj_ty_depose_regent: inheritor, wj_deposition_office: situ,
 wj_deposition_serial: 0, wj_ty_depose_restored_swing: 100};
imperialTitle.vars.wj_takeover_serial = 1;
assert(!appoint.check(one(dispatch, 'trigger').children, inheritor, situCase));
imperialTitle.vars.wj_takeover_serial = 0;
assert(appoint.check(one(dispatch, 'trigger').children, inheritor, situCase));
appoint.execute(one(dispatch, 'immediate').children, inheritor, situCase);
assert.equal(situ.holder, inheritor);
assert.equal(crown['cp:councillor_chancellor'], inheritor);
assert.equal(situCase.officeCallbacks, 1);
assert.equal(crown.law, 'grand_chancellor_law');
assert.equal(crown.swing, 100);
assert.deepEqual(situCase.events, ['WJ_ty_peerage.9']);
console.log('PASS retained Sikong, succession to chancellor, eligibility, completed takeover and once-only deposition restoration.');

const titleGui = read('gui/window_title.gui');
assert.match(titleGui, /datamodel = "\[DataModelFirst\(Title.GetLineOfSuccession, '\(int32\)4'\)\]"/);
assert.doesNotMatch(titleGui, /wj_fief_candidate_entry|wj_fief_candidates|WJ_fief_qin_candidate_score/);
const candidateGui = defs('common/scripted_guis/WJ_qin_succession_guis.txt');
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
assert.doesNotMatch(successionRows, /\.Execute\(|oncreate =|on_update =|set_parent_size_to_minimum/);
console.log('PASS native fief heir portraits, imperial appointment display and realm succession rows.');

// Exercise the actual chancellor-only retirement block with two leftover ministry titles.
{
 const lifetime = defs('common/scripted_effects/WJ_chancellor_lifecycle_effects.txt');
 const body = one(lifetime.WJ_cx_finish_appointment, 'if').children;
 const retirementStart = body.findIndex(n => n.key === 'save_scope_as' && n.value === 'wj_cx_appointee');
 assert(retirementStart >= 0);
 const remainingHeir = {};
 const appointee = {};
 const chancellorTitle = { ministry: true, holder: appointee };
 const taipuTitle = { ministry: true, holder: appointee, current_heir: remainingHeir };
 const otherMinistry = { ministry: true, holder: appointee, current_heir: appointee };
 const estateTitle = { holder: appointee };
 const countryTitle = { holder: appointee };
 appointee['title:e_WJ_minister_cheng_xiang'] = chancellorTitle;
 appointee.held = [chancellorTitle, taipuTitle, otherMinistry, estateTitle, countryTitle];
 let retirement;
 retirement = runner({effects:{}, triggers:{}, values:{}, primitives:{
  hd_is_any_ministry_title_trigger: title => Boolean(title.ministry),
 }, onEffect(n,c,scopes) {
  if (n.key === 'create_title_and_vassal_change') scopes[one(n,'save_scope_as').value] = {};
  else if (n.key === 'every_held_title') {
   const limit = one(n,'limit');
   for (const held of c.held) {
    held['title:e_WJ_minister_cheng_xiang'] = chancellorTitle;
    if (retirement.check(limit.children,held,scopes)) {
     const previous = scopes.prev;
     scopes.prev = c;
     retirement.execute(n.children.filter(x=>x!==limit),held,scopes);
     scopes.prev = previous;
    }
   }
  } else if (n.key === 'change_title_holder') c.holder = retirement.resolve(one(n,'holder').value,c,scopes);
  else if (n.key === 'destroy_title') retirement.resolve(n.value,c,scopes).holder = null;
  else if (n.key !== 'resolve_title_and_vassal_change') return false;
  return true;
 }});
 retirement.execute(body.slice(retirementStart),appointee,{root:appointee});
 assert(taipuTitle.holder === remainingHeir, 'the old Taipu title returns to its native successor');
 assert(otherMinistry.holder === null, 'a self-heir cannot retain a second ministry');
 assert(chancellorTitle.holder === appointee && estateTitle.holder === appointee && countryTitle.holder === appointee);
 console.log('PASS formal chancellor grant retires all other ministry titles while preserving estate and fief.');
}
assert(!one(law, 'succession').children.some(n => n.key === 'election_type'));
