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
// Exercise the manual gate with an otherwise eligible initiator.
delete triggers.common_can_character_create_trigger;
const engine = runner({triggers, primitives: {
  always: (c, s, n) => n.value === 'yes',
  is_ai: (c, s, n) => c.is_ai === (n.value === 'yes'),
  common_can_character_create_trigger: () => true,
  is_character_interaction_valid: () => true,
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
const actor = {governmentFlags:[], top_liege:ruler, is_ai:true};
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
const preflight = triggers.WJ_claimant_faction_preflight_trigger.children;
const canOpenManually = initiator => engine.check(preflight, initiator, {}, {RULER:ruler});
const canOpenFactionPanel = initiator => engine.check(one(faction,'can_character_create_ui').children, initiator, {target:ruler});
disputed.claimants = [woman];
ruler.titles = [disputed];
assert(!canOpenManually(actor), 'disable entry if every claimant is excluded');
disputed.claimants.push(man);
assert(canOpenManually(actor), 'qualified claimant unlocks the original AI entry');
assert(canOpenFactionPanel(actor), 'the player restriction does not reject AI');
const celestialPlayer = {...actor, is_ai:false};
assert(!canOpenManually(celestialPlayer), 'manual interaction is unavailable to a player within the realm');
assert(!canOpenFactionPanel(celestialPlayer), 'the potential-factions button is unavailable to the same player');
assert(!send(man, disputed, celestialPlayer), 'a previously opened chooser cannot submit even with an eligible selection');
const rightClickGate = one(interaction,'is_valid_showing_failures_only').children.find(node => node.key === 'scope:actor' && node.children.some(child => child.key === 'WJ_claimant_faction_preflight_trigger'));
assert(rightClickGate, 'right-click validation uses the same preflight');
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
const foreignActor = {governmentFlags:[], is_ai:false};
foreignActor.top_liege = foreignActor;
assert(pick(woman, foreignActor) && send(woman, disputed, foreignActor), 'ordinary claimant faction rules are preserved');
assert(canOpenManually(foreignActor) && canOpenFactionPanel(foreignActor), 'ordinary foreign players keep both manual entry points');
const scriptedCreation = JSON.stringify(one(faction,'can_character_create'));
assert(!scriptedCreation.includes('WJ_claimant_faction_manual_creation_trigger'));
assert(!JSON.stringify(one(faction,'ai_create_score')).includes('WJ_claimant_faction_manual_creation_trigger'));
assert(!JSON.stringify(one(interaction,'on_send')).includes('WJ_claimant_faction_manual_creation_trigger'));
assert(!JSON.stringify(one(interaction,'is_shown')).includes('WJ_claimant_faction_manual_creation_trigger'),'keep the original visible states');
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
console.log('PASS: both only-laws, claims to several titles, realm fallback and title precedence, historical gate, player-only UI lock and picker wiring. Native UI NOT_RUN.');
