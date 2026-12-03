'use strict';
const assert = require('node:assert/strict');
const { parse, read, byName, one, runner } = require('./helpers/ck3_effect_harness');
const defs = file => byName(parse(read(file)));
const faction = defs('common/factions/00_factions.txt').claimant_faction;
const interaction = defs('common/character_interactions/00_vassal_interactions.txt').create_claimant_faction_against_interaction;
const triggers = {
  ...defs('common/scripted_triggers/00_law_triggers.txt'),
  ...defs('common/scripted_triggers/00_faction_triggers.txt'),
};
const engine = runner({triggers, primitives: {
  always: (c, s, n) => n.value === 'yes',
  custom_description: (c, s, n, p) => engine.check(n.children.filter(x => x.key !== 'text'), c, s, p),
  any_claim: (c, s, n, p) => c.claims.some(t => engine.check(n.children, t, {...s, prev: c}, p)),
  any_claimant: (t, s, n, p) => t.claimants.some(c => engine.check(n.children, c, {...s, prev: t}, p)),
  has_title_law: (t, s, n) => t.genderLaw === n.value,
  has_realm_law: (c, s, n) => c.realmGenderLaw === n.value,
  hd184r_governor_freeze_active_trigger: (c, s) => s.freeze,
  tgp_is_ceremonial_regent_trigger: (c, s, n) => !c.ceremonialRegent === (n.value === 'no'),
  japan_faction_cohesion_trigger: () => true,
}});
const ruler = {governmentFlags:['government_is_celestial'], titles:[]};
const actor = {governmentFlags:[], top_liege:ruler};
const woman = {is_male:false, is_female:true, is_incapable:false};
const man = {is_male:true, is_female:false, is_incapable:false};
const disputed = {holder:ruler, claimants:[woman,man]};
const otherTitle = {holder:ruler, genderLaw:'equal_law', claimants:[woman]};
ruler.titles = [disputed,otherTitle];
woman.claims = [disputed,otherTitle];
man.claims = [disputed];
const send = (person, title=disputed, initiator=actor) =>
  engine.check(one(interaction,'can_send').children, initiator, {
    actor:initiator, recipient:person, secondary_actor:ruler, landed_title:title,
  });
const pick = (person, initiator=actor) =>
  engine.check(one(interaction,'can_be_picked').children, person, {actor:initiator, secondary_actor:ruler});
ruler.realmGenderLaw='male_only_law';
assert(!send(woman));
assert(send(man));
assert(pick(woman), 'a second, equal-law claim keeps the person in the first list');
assert(send(woman, otherTitle), 'explicit title law takes priority');
woman.claims = [disputed];
assert(!pick(woman), 'male-only sole claim is filtered out');
const eligibleTitleRequired = one(triggers.WJ_claimant_faction_preflight_trigger,'trigger_if');
disputed.claimants = [woman];
ruler.titles = [disputed];
assert(!engine.check([eligibleTitleRequired],actor,{}, {RULER:ruler}), 'disable entry if every claimant is excluded');
disputed.claimants.push(man);
assert(engine.check([eligibleTitleRequired],actor,{}, {RULER:ruler}), 'qualified claimant unlocks entry');
assert(pick(man));
ruler.realmGenderLaw='female_only_law';
assert(!pick(man));
assert(pick(woman));
assert(!send(man));
assert(send(woman));
disputed.genderLaw='male_only_law';
assert(!pick(woman));
assert(pick(man));
assert(!send(woman));
assert(send(man));
const foreignActor = {governmentFlags:[]};
foreignActor.top_liege = foreignActor;
assert(pick(woman, foreignActor) && send(woman, disputed, foreignActor), 'ordinary claimant faction rules are preserved');
assert(!send(man,{...disputed,holder:{}}), 'title holder must still be the faction target');
for (const holder of [ruler, {...ruler,titles:[]}]) {
  const hanTitle = {holder:ruler};
  ruler.titles.push(hanTitle);
  holder['title:h_china'] = hanTitle;
  const scope={freeze:true,target:holder,'title:h_china':hanTitle};
  const block=triggers.common_character_validity_trigger.children.find(n => n.key === 'trigger_if' && one(n,'limit').children[0].key === 'hd184r_governor_freeze_active_trigger');
  assert.equal(engine.check([block],actor,scope,{FACTION_TARGET:holder}), holder!==ruler);
  scope.freeze=false;
  assert(engine.check([block],actor,scope,{FACTION_TARGET:holder}));
  ruler.titles.pop();
}
assert.equal(one(one(faction,'can_character_create_ui'),'WJ_claimant_faction_preflight_trigger').key,'WJ_claimant_faction_preflight_trigger');
const screen = read('gui/interaction_create_claimant_faction.gui');
assert.match(screen,/name = "potential_claimants_grid"[\s\S]+WJ_claimant_faction_person/);
assert.match(screen,/WJ_claimant_faction_title[\s\S]+name = "title_list_item"/);
console.log('PASS: both only-laws, claims to several titles, realm fallback and title precedence, historical gate and picker wiring. Native UI NOT_RUN.');
