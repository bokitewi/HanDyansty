'use strict';
// node tests/cadet_branch.cjs — 引擎提供亲属、顺位和在世子女，脚本决定资格及分家时机。
const assert = require('node:assert/strict');
const {parse, byName, one, runner, read} = require('./helpers/ck3_effect_harness');
const defs = file => byName(parse(read(file + '.txt')));
const decision = defs('common/decisions/00_dynasty_decisions').create_cadet_branch_decision;
const govt = defs('common/governments/00_government_types');
const event = defs('events/hd_house_unity_events')['hd_unity.0003'];
const allow = event.children.find(n => n.key === 'option' && one(n, 'name').value === 'hd_unity.0003.a');
const draw = defs('common/scripted_effects/hd_fu_event_effects').hd_fu_draw_split_effect;
const head = {top_liege:{}, is_house_head:true, titles:[{rank:4}]}, player = {};
const house = {house_head:head, has_house_unity:true, members:[]};
head.house = house;
const adult = {house, top_liege:head.top_liege, is_alive:true, is_adult:true, is_landed:true,
  is_ai:true, is_house_head:false, government:'celestial_government', governmentFlags:[],
  highest_held_title_tier:3, main_administrative_tier:3, government_is_japanese_trigger:false,
  any_liege_or_above_is_descendant:false, is_married:true, is_male:true, patrilinear_marriage:true};
const outcomes = [];
const r = runner({
  effects:{}, values:{}, triggers:{...defs('common/scripted_triggers/hd_fu_triggers'),
    ...defs('common/scripted_triggers/hd_fu_event_triggers')},
  primitives:{
    government_allows:(c,s,n) => one(one(govt[c.government],'government_rules'),n.value).value === 'yes',
    government_has_mechanic:(c,s,n) => one(govt[c.government],'mechanic_type').value === n.value,
    any_child:() => true, has_trait:() => false, rite_has_doctrine:() => false,
    is_close_or_extended_family_of:c => !!c.close, target_is_liege_or_above:c => !!c.underHead,
    custom_description:(c,s,n) => r.check(n.children.filter(k => k.key !== 'text'),c,s),
    place_in_line_of_succession:(t,s,n) => t.rank <= Number(one(n,'value').value),
    any_house_member:(h,s,n) => h.members.some(c => r.check(n.children,c,{...s,prev:h})),
    any_player:(c,s,n) => r.check(n.children,player,{...s,prev:c}),
    is_primary_heir_of:(c,s,n) => r.resolve(n.value,c,s).primary_heir === c,
    is_player_heir_of:(c,s,n) => r.resolve(n.value,c,s).player_heir === c
  },
  onEffect(n,c) {
    if (!['found_cadet_house_decision_effect','add_unity_value'].includes(n.key)) return false;
    outcomes.push([n.key,c]);
    return true;
  }
});
const valid = c => r.check(one(decision,'is_valid').children,c,{root:c});
assert.equal(one(govt.celestial_government,'main_administrative_tier').value,'duchy');
assert.equal(valid({...adult,highest_held_title_tier:2}),false,'同朝县级旁支');
assert.equal(valid(adult),true,'普通郡国制公爵旁支');
assert.equal(valid({...adult,underHead:true}),false,'家主是上级');
assert.equal(valid({...adult,underHead:true,governmentFlags:['government_is_feudal']}),true,'封建例外');
assert.equal(valid({...adult,close:true,government:'republic_government'}),false,'共和制近亲');
assert.equal(valid({...adult,close:true,highest_held_title_tier:5}),false,'同朝家主之子任大将军');
head.titles[0].rank = 3;
assert.equal(valid(adult),false,'前三顺位');
head.titles[0].rank = 4;
assert.deepEqual(one(decision,'ai_check_interval_by_tier').children.map(n => [n.key,n.value]),
  [['barony','0'],['county','12'],['duchy','6'],['kingdom','6'],['empire','6'],['hegemony','6']]);

const scopes = {root:head,hd_unity_branch:adult};
const scheduled = () => r.check(one(one(draw,'if'),'limit').children,head,scopes);
const available = () => r.check(one(event,'trigger').children,head,scopes);
const pick = one(one(one(event,'immediate'),'house'),'random_house_member');
const eligible = c => r.check(one(pick,'limit').children,c,scopes);
const canAllow = () => r.check(one(allow,'trigger').children,head,scopes);
const settle = () => r.execute(allow.children.filter(n => !['name','trigger','ai_chance'].includes(n.key)),head,scopes);
house.members = [adult];
assert(scheduled() && available() && eligible(adult) && canAllow());
assert(!eligible({...adult,is_landed:false}),'仅有无地官署不足以入选');
for (const ruler of [head,player]) {
  for (const key of ['primary_heir','player_heir','designated_heir']) {
    ruler[key] = adult;
    assert(!valid(adult) && !scheduled() && !available() && !eligible(adult) && !canAllow(),key);
    const other = {...adult};
    house.members.push(other);
    assert(available() && eligible(other) && !eligible(adult),'同族仍可选合格旁支');
    house.members.pop();
    settle(); // 弹窗后才成为继承人，分家及团结度都不应结算
    assert.deepEqual(outcomes,[]);
    delete ruler[key];
  }
}
scopes.hd_unity_branch = {...adult,house:{house_head:{}}};
assert(!canAllow(),'开窗后已另立支系');
settle();
assert.deepEqual(outcomes,[]);
scopes.hd_unity_branch = adult;
const independent = {...adult,top_liege:{}};
assert(valid(independent));
player.player_heir = independent;
assert(!valid(independent),'异朝且玩家并非家主');
independent.is_ai = false;
assert(valid(independent),'允许玩家手动决议');
settle();
assert.deepEqual(outcomes,[['found_cadet_house_decision_effect',adult],['add_unity_value',house]]);
console.log('cadet branch decision and house unity event checks passed');
