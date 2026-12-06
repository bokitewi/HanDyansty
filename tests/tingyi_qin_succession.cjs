'use strict';
const assert = require('node:assert/strict');
const { read, parse, byName, one, runner } = require('./helpers/ck3_effect_harness');
const defs = file => byName(parse(read(file)));
const triggers = {...defs('common/scripted_triggers/WJ_qin_succession_triggers.txt'), ...defs('common/scripted_triggers/WJ_kinship_triggers.txt'), ...defs('common/scripted_triggers/WJ_tianjia_royal_triggers.txt')};
const values = defs('common/script_values/WJ_qin_succession_values.txt');
const genderLaws=['male_only_law','male_preference_law','equal_law','female_preference_law','female_only_law'];
const throne = { vars: {} };
const house = {};
const make = (fields = {}) => ({ house, vars: {}, is_alive: true, is_female: false, is_landed: false, age: 30, learning: 15, diplomacy: 0, stewardship: 0, martial: 0, merit: 0, prestige_level: 0, influence_level: 0, is_imprisoned: false, ...fields });
const hegemony = {};
const crown = make({ laws: [], titles: [hegemony], "title:h_china": hegemony });
const court = { top_liege: crown };
throne.holder = crown;
const scoped = { title: throne };
const parents = person => [person?.father, person?.mother].filter(Boolean);
const game = runner({ triggers, effects: {}, values, primitives: {
  top_liege: (c, s, n, p) => c.top_liege === game.resolve(n.value, c, s, p),
  has_realm_law: (c, _, n) => c.laws.includes(n.value),
  WJ_inner_emperor_trigger: c => c === crown,
  has_trait: (c, _, n) => (c.traits || []).includes(n.value),
  is_tributary_of: (c, s, n, p) => c.suzerain === game.resolve(n.value, c, s, p),
  is_vassal_of: (c, s, n, p) => c.liege === game.resolve(n.value, c, s, p),
  is_courtier_of: (c, s, n, p) => c.court_owner === game.resolve(n.value, c, s, p),
  is_child_of: (c, s, n, p) => parents(c).includes(game.resolve(n.value, c, s, p)),
  is_grandchild_of: (c, s, n, p) => parents(c).flatMap(parents).includes(game.resolve(n.value, c, s, p)),
  is_sibling_of: (c, s, n, p) => {
    const target = game.resolve(n.value, c, s, p);
    return c !== target && parents(c).some(parent => parents(target).includes(parent));
  },
  is_parent_of: (c, s, n, p) => parents(game.resolve(n.value, c, s, p)).includes(c),
  is_grandparent_of: (c, s, n, p) => game.resolve(n.value, c, s, p)?.father?.father === c,
  tgp_is_any_minister: (c, _, n) => Boolean(c.minister) === (n.value === 'yes'),
  WJ_has_substantive_office_trigger: (c, _, n) => Boolean(c.office) === (n.value === 'yes'),
  WJ_mufu_member_valid: (c, _, n) => Boolean(c.staff) === (n.value === 'yes'),
  has_trait_xp: (c, _, n) => (c.tracks?.[one(n, 'track').value] || 0) >= Number(one(n, 'value').value),
  is_close_or_extended_family_of: c => Boolean(c.close),
  any_parent: (c,s,n,p) => parents(c).some(parent => game.check(n.children.filter(x=>x.key!=='even_if_dead'),parent,s,p)),
  any_ancestor: (c,s,n,p) => {
    let generation = parents(c);
    for (let depth = 1; depth <= 5 && generation.length; depth++) {
      if (generation.some(ancestor => game.check(n.children, ancestor, s, p))) return true;
      generation = generation.flatMap(parents);
    }
    return false;
  },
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
const landedSon=make({...son,is_landed:true,top_liege:crown,capital_county:{popular_opinion:-20}});
assert.equal(score(landedSon),score(son),'Capital popular opinion does not affect Qin succession.');
assert.equal(score(grandson),1710.5);
assert.equal(score(brother),1410.5);
assert.equal(score(niece),1110.5);
assert.equal(score(adoptedGrandson),score(grandson));
assert.equal(score(adopted),score(son));
assert.equal(score(daughter),score(son));
const capableDaughter=make({...daughter,age:45,learning:20,merit:3000,prestige_level:2,influence_level:1,
  traits:['WJ_mingshi_trait','education_learning_5'],tracks:{zhengji:50},office:true});
assert.equal(score(capableDaughter),2122.5);
assert(score(capableDaughter)>score(son));
assert(score(make({...son,age:38}))>score(son));
const sonScore = score(son);
const daughterScore = score(daughter);
const royalCandidate = c => game.check(triggers.WJ_royal_prince_candidate.children,c,{...scoped,root:c},{ EMPEROR: crown });
for (const [law, malePenalty, femalePenalty] of [
 ['male_only_law',0,2000],
 ['male_preference_law',0,1000],
 ['equal_law',0,0],
 ['female_preference_law',1000,0],
 ['female_only_law',2000,0],
]) {
 crown.laws = ['WJ_qin_succession_law',law];
 assert(eligible(son) && eligible(daughter),law + " admits both sexes");
 assert.equal(score(son),sonScore-malePenalty,law + " male score");
 assert.equal(score(daughter),daughterScore-femalePenalty,law + " female score");
 assert.equal(royalCandidate({...daughter,liege:crown}),law !== "male_only_law",law + " filters new female nominees only when strictly male");
 assert.equal(royalCandidate({...son,liege:crown}),law !== "female_only_law",law + " filters new male nominees only when strictly female");
 assert(!royalCandidate(daughter),law + ' still requires a direct vassal or courtier for installation');
 assert(!eligible(stranger),law + " still excludes another house");
}
crown.laws = ['WJ_qin_succession_law','male_only_law'];
const granddaughter = make({...grandson,is_female:true});
assert(eligible(granddaughter));
assert.equal(score(granddaughter),-289.5);
const styles = defs('common/customizable_localization/WJ_qin_succession_loc.txt');
const suffixKey = person => one(styles.WJ_HeirKinshipSuffix.children.find(rule => rule.key === 'text' &&
  game.check(rule.children.find(node => node.key === 'trigger')?.children || [], person, { root: person, second: crown })), 'localization_key').value;
const sister = make({ father: crown.father, is_female: true });
const deadBrother = { ...brother, is_alive: false };
const paternalAunt = make({ father: grandfather, is_female: true });
const greatGrandmother = make({ is_female: true });
grandfather.mother = greatGrandmother;
for (const [candidate, suffix] of [
  [son, 'son'], [daughter, 'daughter'], [grandson, 'grandchild'], [granddaughter, 'grandchild'],
  [make({father:deadBrother}), 'nephew'], [make({mother:sister, is_female:true}), 'nephew'],
  [brother, 'brother'], [sister, 'sister'], [crown.father, 'uncle'], [paternalAunt, 'aunt'],
  [grandfather, 'grandfather'], [greatGrandmother, 'grandmother'], [stranger, 'generic'],
]) assert.equal(suffixKey(candidate), 'WJ_heir_kinship_' + suffix);
for (const [style, key] of [
  ['WJ_CrownHeirStyle', 'WJ_qin_heir_by_kinship'],
  ['WJ_DucalHeirStyle', 'WJ_fief_ducal_heir_by_kinship'],
  ['WJ_RoyalFiefHeirStyle', 'WJ_fief_royal_heir_by_kinship'],
]) assert.equal(one(styles[style].children.find(rule => rule.key === 'text'), 'localization_key').value, key);
const appointed = make({...daughter,liege:crown,vars:{WJ_royal_patron:crown},traits:['SanGong_Taizi']});
assert.equal(score(appointed)-score(daughter),5000);
assert(game.check(triggers.WJ_royal_crown_prince.children,appointed,scoped), 'a change to male-only does not strip a current crown princess');
const independentHeir = { ...appointed, traits: ['WJ_independent_crown_heir'] };
assert.equal(score(independentHeir), score(daughter), 'an independent court trait cannot rank a hegemonic heir');
crown.titles = [];
assert.equal(score(appointed), score(daughter), 'the hegemonic trait cannot rank an independent heir');
assert.equal(score(independentHeir) - score(daughter), 5000);
assert(game.check(triggers.WJ_royal_crown_prince.children,independentHeir,scoped));
assert(!game.check(triggers.WJ_royal_crown_prince.children,appointed,scoped));
crown.titles = [hegemony];
const royalTraits = read('common/traits/WJ_tianjia_royal_traits.txt');
assert.equal(royalTraits.lastIndexOf('\ufeff'), 0, 'a BOM is allowed only at the beginning');
const definedTraits = defs('common/traits/WJ_tianjia_royal_traits.txt');
assert(definedTraits.SanGong_Taizi && definedTraits.WJ_independent_crown_heir);
const appointmentEffect = defs('common/scripted_effects/WJ_tianjia_royal_effects.txt').WJ_royal_install_prince_outcome;
const proclaim = runner({ effects: {}, triggers: {}, values: {}, onEffect(n,c) {
  if (n.key === 'add_trait') { c.traits.push(n.value); return true; }
  return n.key === 'WJ_royal_announce' || n.key === 'create_character_memory';
}});
for (const [titles, trait] of [[[hegemony], 'SanGong_Taizi'], [[], 'WJ_independent_crown_heir']]) {
  const emperor = { ...crown, titles, vars: {} };
  const nominee = { traits: [], vars: {} };
  proclaim.execute(appointmentEffect.children, emperor, { root: emperor, taizi: nominee });
  assert.deepEqual(nominee.traits, [trait]);
  assert.equal(nominee.vars.WJ_royal_patron, emperor);
}
crown.laws=[];
throne.vars.wj_qin_nominee = stranger;
assert(score(stranger) < score(distant));
stranger.flags=['wj_qin_enthronement_nominee'];
assert.equal(score(stranger),0, "The one-time 9999 is added by the native investment effect.");
assert(!eligible(stranger));
const law = defs('common/laws/WJ_qin_succession_law.txt').WJ_qin_succession_law;
assert.equal(one(one(law, 'manual_law_change'), 'always').value, 'no');

const keepsLaw = one(law, 'can_keep').children;
assert(game.check(keepsLaw,crown,scoped), 'a living celestial emperor keeps the law');
assert(game.check(keepsLaw,make({is_alive:false}),scoped), 'death does not invalidate the existing succession order');
assert(!game.check(keepsLaw,make(),scoped), 'a living non-emperor cannot keep the law');
assert(!game.check(one(law,'can_have').children,make({is_alive:false}),scoped), 'death cannot grant a new law');
const crownBonus = one(one(one(values.WJ_qin_candidate_score,'else_if'),'if'),'limit').children;
const patronLookup = crownBonus.findIndex(node=>node.key==='var:WJ_royal_patron');
assert(patronLookup>0 && crownBonus.slice(0,patronLookup).some(node=>node.key==='exists' && node.value==='var:WJ_royal_patron'),
  'an ordinary candidate without a patron should never dereference that variable');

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

// An existing imperial title does not gain a second title when its king proclaims himself emperor.
const completion=one(defs('common/scripted_effects/WJ_chinese_coronation_effects.txt').WJ_cr_complete,'if');
const enthronement=completion.children.findIndex(node=>node.key==='add_realm_law'&&node.value==='crowned_emperor');
const ensure=completion.children.findIndex(node=>node.key==='WJ_qin_ensure_law');
assert(enthronement>=0&&ensure>enthronement);
assert.equal(one(one(defs('common/on_action/WJ_harem_on_actions.txt').WJ_harem_yearly,'effect'),'WJ_qin_ensure_law').value,'yes');
const sovereign=make({highest_held_title_tier:5, governmentFlags:['government_is_celestial'], laws:['single_heir_succession_law','male_only_law'], vars:{wj_cr_independent_king:1}, designated_heir:daughter});
sovereign.top_liege=sovereign;
const estates=runner({
 triggers:{...defs('common/scripted_triggers/WJ_qin_succession_triggers.txt'),WJ_inner_emperor_trigger:defs('common/scripted_triggers/WJ_inner_court_triggers.txt').WJ_inner_emperor_trigger},
 effects:{WJ_qin_ensure_law:defs('common/scripted_effects/WJ_qin_succession_effects.txt').WJ_qin_ensure_law},
 values:{},
 primitives:{
  WJ_cr_crowned_king:(c,_,n)=>Boolean(c.vars.wj_cr_independent_king)===(n.value==='yes'),
  has_realm_law:(c,_,n)=>c.laws.includes(n.value),
  custom_description:()=>true,
  always:(c,s,n)=>n.value==='yes',
  can_keep_single_heir_succession_law_trigger:()=>true,
  historical_succession_access_single_heir_succession_law_trigger:()=>true,
  hd_court_privileges_active_trigger:()=>true,
  hd_court_warlord_trigger:()=>true,
  hd_court_stance_moni_trigger:()=>true,
 },
 onEffect(n,c){
  if(n.key==='add_realm_law_skip_effects'){
   if(n.value==='male_only_law'){
    c.laws=c.laws.filter(id=>!genderLaws.includes(id)).concat(n.value);
    c.genderLawWrites=(c.genderLawWrites||0)+1;
    return true;
   }
   assert.equal(n.value, 'WJ_qin_succession_law');
   c.laws = c.laws.filter(id => id !== 'single_heir_succession_law').concat(n.value);
   return true;
  }
  if(n.key==='clear_designated_heir'){delete c.designated_heir;return true;}
  return false;
 }
});
const primogeniture = defs('common/laws/00_succession_laws.txt').single_heir_succession_law;
const renegade = defs('common/decisions/hd_court_decisions.txt').hd_court_declare_moni_decision;
sovereign.is_ai = false;
const canKeepPrimogeniture = () => estates.check(one(primogeniture, 'can_keep').children, sovereign);
const canStartWithPrimogeniture = () => estates.check(one(primogeniture, 'should_start_with').children, sovereign);
const seeRenegadeDecision = () => estates.check(one(renegade, 'is_shown').children, sovereign);
const takeRenegadeDecision = () => estates.check(one(renegade, 'is_valid').children, sovereign);
estates.run('WJ_qin_ensure_law',sovereign);
assert.deepEqual(sovereign.laws,['single_heir_succession_law','male_only_law']);
assert(canKeepPrimogeniture() && canStartWithPrimogeniture() && seeRenegadeDecision() && takeRenegadeDecision());
delete sovereign.vars.wj_cr_independent_king;
assert(!canKeepPrimogeniture() && !canStartWithPrimogeniture());
assert(!seeRenegadeDecision() && !takeRenegadeDecision());
estates.run('WJ_qin_ensure_law',sovereign);
estates.run('WJ_qin_ensure_law',sovereign);
assert.deepEqual(sovereign.laws,['male_only_law','WJ_qin_succession_law']);
assert.equal(sovereign.designated_heir,undefined);
console.log('PASS: coronation installs the shared appointment law once, and existing independent empires have a maintenance path.');

const royalScope=one(defs('common/scripted_guis/WJ_qin_succession_guis.txt').WJ_qin_gui_managed,'is_shown').children;
const changeGuard=['00_succession_law_groups','zz_hd_law_groups'].map(name=>
 one(defs('common/law_groups/'+name+'.txt').succession_order_laws,'can_change_law_group').children
);
const gate=(ruler,managed)=>{
 assert.equal(estates.check(royalScope,ruler,{}),managed);
 for(const group of changeGuard)assert.equal(estates.check(group,ruler,{}),!managed);
};
sovereign.laws=[];
gate(sovereign,true);
sovereign.vars.wj_cr_independent_king=1;
gate(sovereign,false);
delete sovereign.vars.wj_cr_independent_king;
for(const [overrides,independent] of [
 [{highest_held_title_tier:4},true], [{governmentFlags:[]},true], [{},false], [{highest_held_title_tier:6},true]
]){
 const ruler={...sovereign,...overrides};ruler.top_liege=independent?ruler:sovereign;
 gate(ruler,ruler.highest_held_title_tier===6);
}
const lawWindow=read('gui/window_change_law.gui');
for(const button of ['button_law_choice_base','button_law_choice_no_negatives']){
 const start=lawWindow.indexOf('type '+button+' ='),visible=lawWindow.slice(start).split('\n')[1];
 for(const token of ['WJ_qin_gui_managed','succession_order_laws','WJ_qin_succession_law'])assert(visible.includes(token),button+' '+token);
}
console.log('PASS: both law group definitions and window button paths enforce fixed succession for imperial celestial rulers, with kings and vassals excepted.');


// The new fixed policy is scoped to celestial hegemon thrones.
const hegemon={...sovereign,primary_title:{tier:6},highest_held_title_tier:6,laws:['WJ_qin_succession_law','female_only_law']};
hegemon.top_liege=hegemon;
assert(estates.check(triggers.WJ_qin_hegemony_male_only.children,hegemon));
const independentEmperor={...hegemon,primary_title:{tier:5},highest_held_title_tier:5};
independentEmperor.top_liege=independentEmperor;
assert(!estates.check(triggers.WJ_qin_hegemony_male_only.children,independentEmperor));
assert(!estates.check(triggers.WJ_qin_hegemony_male_only.children,{...hegemon,governmentFlags:[]}));
estates.run('WJ_qin_ensure_law',hegemon);
estates.run('WJ_qin_ensure_law',hegemon);
assert.deepEqual(hegemon.laws,['WJ_qin_succession_law','male_only_law']);
assert.equal(hegemon.genderLawWrites,1);
const rawGenderLaws=defs('common/laws/00_succession_laws.txt');
for(const id of genderLaws){
 assert(!estates.check(one(rawGenderLaws[id],'can_pass').children,hegemon),id+' cannot be manually enacted');
 assert.equal(estates.check(one(rawGenderLaws[id],'can_keep').children,hegemon),id==='male_only_law');
 assert.equal(estates.check(one(rawGenderLaws[id],'should_start_with').children,hegemon),id==='male_only_law');
}
for(const file of ['00_succession_law_groups','zz_hd_law_groups']){
 const group=defs('common/law_groups/'+file+'.txt').succession_gender_laws;
 const guard=one(group,'can_change_law_group').children;
 assert(!estates.check(guard,hegemon));
 assert(estates.check(guard,independentEmperor));
}
crown.primary_title={tier:6};
crown.governmentFlags=['government_is_celestial'];
assert(eligible(son));
assert(!eligible(daughter));
assert(!eligible(appointed),'the current female crown heir cannot bypass candidate eligibility');
assert.equal(score(appointed),-99999);
stranger.is_female=true;
assert(!game.check(triggers.WJ_qin_is_nominee.children,stranger,{...scoped,root:stranger}));
assert(!game.check(triggers.WJ_qin_is_nominee.children,stranger,{title:{vars:{}},root:stranger}),'missing title holder is safe');
delete crown.primary_title;
delete crown.governmentFlags;
stranger.is_female=false;

const lawTriggers=defs('common/scripted_triggers/WJ_ty_law_matters_triggers.txt');
const proposalGuis=defs('common/scripted_guis/WJ_ty_law_matters_guis.txt');
const proposal={vars:{wj_ty_law_kind:2,wj_ty_emperor:hegemon},['title:h_china']:{holder:hegemon}};
for(const id of genderLaws){
 assert(!estates.check(lawTriggers['WJ_ty_law_legal_'+id].children,hegemon));
 assert(!estates.check(one(proposalGuis['WJ_ty_gui_law_'+id],'is_shown').children,proposal));
}
const category=proposalGuis.WJ_ty_gui_law_kind_2;
assert(!estates.check(one(category,'is_valid').children,proposal));
estates.execute(one(category,'effect').children,proposal,{root:proposal});
assert.equal(proposal.vars.wj_ty_topic,undefined);
assert(!estates.check(lawTriggers.WJ_ty_law_ready.children,proposal),'an old gender-law proposal cannot execute');
const enact=defs('common/scripted_effects/WJ_ty_law_matters_effects.txt').WJ_ty_law_apply_selected;
for(const id of [11,12,13,14,15]){
 estates.execute(enact.children,hegemon,{wj_ty_law_notice_id:id});
 assert.deepEqual(hegemon.laws,['WJ_qin_succession_law','male_only_law']);
}
const hooks=defs('common/on_action/WJ_qin_succession_on_actions.txt');
for(const key of ['on_game_start','on_game_start_after_lobby'])
 assert(one(hooks[key],'on_actions').children.some(n=>n.key==='WJ_qin_law_on_start'));
console.log('PASS: celestial hegemon male-only initialization/load maintenance, immutable laws, female heir/nominee exclusion, blocked deliberation entry and stale execution; independent empire policy remains available.');

// Hidden categories use the same production scope as law enforcement.
const genderFixedGui=one(defs('common/scripted_guis/WJ_qin_succession_guis.txt').WJ_qin_gui_gender_fixed,'is_shown').children;
assert(estates.check(genderFixedGui,hegemon));
assert(!estates.check(genderFixedGui,independentEmperor));
assert(!estates.check(one(category,'is_shown').children,proposal));
const foreignProposal={...proposal,['title:h_china']:{holder:independentEmperor}};
assert(estates.check(one(category,'is_shown').children,foreignProposal));
const realmGenderRows=read('gui/window_my_realm.gui').split('\n').filter(line=>line.includes('visible =')&&line.includes('WJ_qin_gui_gender_fixed'));
assert.equal(realmGenderRows.length,2,'both default realm-law and succession-tab law groups hide the fixed gender policy');
for(const row of realmGenderRows)assert(row.includes("HasFlag('succession_gender_laws')"));
const tingyiGenderRows=read('gui/WJ_tingyi.gui').split('\n').filter(line=>(line.includes('WJ_ty_button =')&&line.includes('text = WJ_ty_law_kind_2'))||line.includes('name = "WJ_ty_law_case_2"'));
assert.equal(tingyiGenderRows.length,3,'both category buttons and an already open case panel');
for(const row of tingyiGenderRows)assert(row.includes("GetScriptedGui('WJ_ty_gui_law_kind_2').IsShown"));
const aiConsider=defs('common/scripted_effects/WJ_ty_new_matters_ai_effects.txt').WJ_ty_new_ai_consider;
const genderChoice=one(one(aiConsider,'if'),'random_list').children.find(node=>node.children?.some(child=>child.key==='WJ_ty_new_ai_law'&&one(child,'KIND').value==='2'));
assert(genderChoice,'gender-law choice remains defined outside the fixed scope');
const genderVeto=genderChoice.children.find(node=>node.key==='modifier'&&node.children.some(child=>child.key==='title:h_china.holder'));
assert.equal(one(genderVeto,'factor').value,'0');
const vetoConditions=genderVeto.children.filter(node=>node.key!=='factor');
assert(estates.check(vetoConditions,proposal),'AI excludes the fixed policy before selecting a law');
assert(!estates.check(vetoConditions,foreignProposal),'other governments retain their existing AI policy');
console.log('PASS: realm and Tingyi gender-law entries are hidden, and the AI gender-law draw is disabled only for celestial hegemons.');
