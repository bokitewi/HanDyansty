'use strict';
const assert = require('node:assert/strict');
const { read, parse, byName, one, runner } = require('./helpers/ck3_effect_harness');
const defs = file => byName(parse(read(file)));
const triggers = {...defs('common/scripted_triggers/WJ_qin_succession_triggers.txt'), ...defs('common/scripted_triggers/WJ_kinship_triggers.txt')};
const values = defs('common/script_values/WJ_qin_succession_values.txt');
const throne = { vars: {} };
const house = {};
const make = (fields = {}) => ({ house, vars: {}, is_alive: true, is_female: false, is_landed: false, age: 30, learning: 15, diplomacy: 0, stewardship: 0, martial: 0, merit: 0, prestige_level: 0, influence_level: 0, is_imprisoned: false, ...fields });
const crown = make({ laws: [] });
const court = { top_liege: crown };
throne.holder = crown;
const scoped = { title: throne };
const game = runner({ triggers, effects: {}, values, primitives: {
  top_liege: (c, s, n, p) => c.top_liege === game.resolve(n.value, c, s, p),
  has_realm_law: (c, _, n) => c.laws.includes(n.value),
  has_trait: (c, _, n) => (c.traits || []).includes(n.value),
  is_tributary_of: (c, s, n, p) => c.suzerain === game.resolve(n.value, c, s, p),
  is_child_of: (c, s, n, p) => c.father === game.resolve(n.value, c, s, p),
  is_grandchild_of: (c, s, n, p) => c.father?.father === game.resolve(n.value, c, s, p),
  is_sibling_of: (c, s, n, p) => {
    const target = game.resolve(n.value, c, s, p);
    return c !== target && Boolean(c.father) && c.father === target?.father;
  },
  is_parent_of: (c, s, n, p) => game.resolve(n.value, c, s, p)?.father === c,
  is_grandparent_of: (c, s, n, p) => game.resolve(n.value, c, s, p)?.father?.father === c,
  tgp_is_any_minister: (c, _, n) => Boolean(c.minister) === (n.value === 'yes'),
  WJ_has_substantive_office_trigger: (c, _, n) => Boolean(c.office) === (n.value === 'yes'),
  WJ_mufu_member_valid: (c, _, n) => Boolean(c.staff) === (n.value === 'yes'),
  has_trait_xp: (c, _, n) => (c.tracks?.[one(n, 'track').value] || 0) >= Number(one(n, 'value').value),
  is_close_or_extended_family_of: c => Boolean(c.close),
  any_parent: (c,s,n,p) => Boolean(c.father && game.check(n.children.filter(x=>x.key!=='even_if_dead'),c.father,s,p)),
  any_memory: (c,s,n,p) => (c.memories || []).some(m => game.check(n.children,m,s,p)),
  has_memory_type: (m,_,n)=>m.type===n.value,
  any_memory_participant: (m,s,n,p)=>game.check(n.children,m.participant,s,p),
}});
const eligible = c => game.check(triggers.WJ_qin_natural_candidate.children,c,{...scoped,root:c},{ CROWN: crown });
const score = c => game.number(values.WJ_qin_candidate_score,c,{...scoped,root:c});
const son = make({ close: true, father: crown, court_owner: court });
const daughter = make({ close: true, father: crown, top_liege: crown, is_female: true });
const adopted = make({ close: true, father: crown, top_liege: crown, memories: [{type:'was_adopted',participant:crown}] });
const grandson = make({ close: true, father: son, top_liege: crown });
const adoptedGrandson = make({ close: true, father: adopted, top_liege: crown });
const stranger = make({ house: {}, top_liege: crown });
const distant = make({ top_liege: crown, learning: 0 });
assert(eligible(son));assert(eligible(make({suzerain:crown})));
assert(!eligible(crown));assert(!eligible(stranger));assert(!eligible(make()));
assert(!eligible(make({court_owner:{top_liege:{},suzerain:crown}})));
assert(eligible(distant));assert.equal(score(distant),158);
const grandfather = make();
crown.father = make({father:grandfather});
const cousin = make({father:make({father:grandfather}),top_liege:crown});
assert(eligible(cousin));
assert(score(cousin)>score(distant));
const brother=make({father:crown.father,close:true,top_liege:crown});
const niece=make({father:brother,is_female:true,top_liege:crown});
assert.equal(score(son),2010.5);
assert.equal(score(grandson),1710.5);
assert.equal(score(brother),1410.5);
assert.equal(score(niece),1110.5);
assert.equal(score(adoptedGrandson),score(grandson));
assert.equal(score(adopted),score(son));
assert.equal(score(daughter),score(son));
const capableDaughter=make({...daughter,age:45,learning:20,merit:3000,prestige_level:2,influence_level:1,
  traits:['WJ_mingshi_trait','education_learning_5'],tracks:{zhengji:50},office:true});
crown.laws=['male_preference_law'];
assert(eligible(capableDaughter));
assert.equal(score(capableDaughter),2082.5);
assert(score(capableDaughter)>score(son));
assert(score(make({...son,age:38}))>score(son));
crown.laws = ['male_only_law'];
assert(!eligible(daughter));
assert(!eligible(make({...grandson,is_female:true})));
crown.laws = ['female_preference_law'];
assert(eligible(son));assert(eligible(daughter));assert.equal(score(daughter)-score(son),40);
crown.laws=['female_only_law'];
assert(!eligible(son));assert(eligible(daughter));
crown.laws=[];
const appointed = make({...son,vars:{WJ_royal_patron:crown},traits:['SanGong_Taizi']});
assert.equal(score(appointed)-score(son),5000);
throne.vars.wj_qin_nominee = stranger;
assert(score(stranger) < score(distant));
stranger.flags=['wj_qin_enthronement_nominee'];
assert.equal(score(stranger),0, "The one-time 9999 is added by the native investment effect.");
assert(!eligible(stranger));
const law = defs('common/laws/WJ_qin_succession_law.txt').WJ_qin_succession_law;
assert.equal(one(one(law, 'manual_law_change'), 'always').value, 'no');
const succession = one(law, 'succession');
assert.equal(one(succession, 'order_of_succession').value, 'appointment');
assert.equal(one(succession, 'appointment_type').value, 'WJ_qin_succession');
assert.equal(one(law, 'flag').value, 'appointment_type_succession');
assert.equal(read('common/succession_election/WJ_qin_succession.txt'), '');
const appointment = defs('common/succession_appointment/WJ_qin_succession.txt').WJ_qin_succession;
assert.equal(one(appointment, 'default_candidates').children[0].key, 'holder_house_member');
assert.equal(one(appointment, 'use_investment_cap').value, 'no');
assert.equal(one(appointment, 'limit_to_de_jure').value, 'no');
console.log('PASS imperial house and allegiance weights, gender laws, collateral and adoption, seniority, crown heir and native appointment wiring.');
