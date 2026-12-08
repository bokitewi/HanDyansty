'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {read, parse, byName, one, runner} = require('./helpers/ck3_effect_harness');
const defs = file => byName(parse(read(file)));
const effects = {
  ...defs('common/scripted_effects/WJ_tianjia_royal_effects.txt'),
  ...defs('common/scripted_effects/WJ_peerage_shihao_effects.txt'),
};
const triggers = {
  ...defs('common/scripted_triggers/WJ_tianjia_royal_triggers.txt'),
  ...defs('common/scripted_triggers/WJ_peerage_shihao_triggers.txt'),
};
const events = {...defs('events/WJ_prince_posthumous_events.txt'), ...defs('events/WJ_peerage_shihao_events.txt')};
const death = defs('common/on_action/WJ_tianjia_royal_on_actions.txt').WJ_royal_prince_death;
const names = defs('common/customizable_localization/WJ_peerage_shihao_names.txt');
let engine, queued = [];
engine = runner({effects, triggers, values:{}, primitives:{
  WJ_inner_emperor_trigger: (c,s,n) => !!c.emperor === (n.value === 'yes'),
  has_trait: (c,s,n) => (c.traits || []).includes(n.value),
  has_dead_character_variable: (c,s,n) => Object.hasOwn(c.dead || {},n.value),
}, onEffect(n,c,s) {
  if (['WJ_name_before_death','WJ_royal_remove_east_palace_effect'].includes(n.key)) return true;
  if (n.key === 'create_character') {
    s[one(n,'save_scope_as').value] = {vars:{}, is_alive:true};
    return true;
  }
  // These are native engine boundaries. Production owns the captured subject, words,
  // receiver, confirmation order and persistent references.
  if (n.key === 'change_first_name') {
    c.firstName = n.value === 'WJ_prince_style_input' ? s.Taizi.style : s.wj_prince_text_author.text;
    assert(c.firstName);
    return true;
  }
  if (n.key === 'death') { c.is_alive = false; return true; }
  if (n.key === 'make_unprunable') { assert.equal(c.is_alive,false); c.persistent = true; return true; }
  if (n.key === 'set_dead_character_variable') {
    assert.equal(c.is_alive,false);
    const key = one(n,'name').value;
    const value = engine.resolve(one(n,'value').value,c,s);
    (c.dead ||= {})[key] = value;
    c['dead_var:'+key] = value;
    return true;
  }
  if (n.key === 'remove_trait') { c.traits = c.traits.filter(t => t !== n.value); return true; }
  if (n.key === 'remove_localized_text') { delete c.text; return true; }
  if (n.key === 'give_nickname') { c.nickname = n.value; return true; }
  if (n.key === 'trigger_event') {
    queued.push({id:n.value || one(n,'id').value, actor:c, scopes:{...s, root:c}, days:n.children?.find(n => n.key === 'days')?.value});
    return true;
  }
  if (n.key === 'debug_log') return true;
  return false;
}});
function make(tier, adult, style='皇太子') {
  const house = {}, realm = {tier};
  const crown = {emperor:true,is_alive:true,is_ai:false,vars:{},titles:[realm],primary_title:realm,house};
  realm.holder = crown;
  const prince = {is_alive:true,is_adult:adult,is_ai:false,age:adult?30:10,style,house,
    martial:8,stewardship:8,learning:8,diplomacy:8,traits:[tier === 6?'SanGong_Taizi':'WJ_independent_crown_heir'],
    vars:{WJ_royal_patron:crown},dead:{wj_peer_shihao:18}};
  crown.vars.WJ_royal_heir = prince;
  return {crown,prince,realm,scopes:{root:prince}};
}
function open(f) {
  queued = [];
  assert(engine.check(one(death,'trigger').children,f.prince,f.scopes));
  engine.execute(one(death,'effect').children,f.prince,f.scopes);
  assert.equal(f.prince.vars.WJ_royal_patron,undefined);
  assert.equal(f.crown.vars.WJ_royal_heir,undefined);
  assert.deepEqual(f.prince.traits,[]);
  const relay = queued.at(-1);
  assert.equal(relay.days,'1');
  f.prince.is_alive = false;
  assert(engine.check(one(events[relay.id],'trigger').children,relay.actor,relay.scopes));
  engine.execute(one(events[relay.id],'immediate').children,relay.actor,relay.scopes);
  assert.equal(queued.at(-1).id,'WJ_peer.104');
  f.context = queued.at(-1);
  return f.context;
}
function select(event,key,context) {
  const option = events[event].children.filter(n => n.key === 'option').find(n => one(n,'name').value === key);
  assert(option,event+' '+key);
  const gate = option.children.find(n => n.key === 'trigger');
  if (gate) assert(engine.check(gate.children,context.actor,context.scopes));
  engine.execute(option.children.filter(n => !['name','trigger','ai_chance','is_cancel_option'].includes(n.key)),context.actor,context.scopes);
}
function chosenKey(name,c,s) {
  for (const item of names[name].children.filter(n => n.key === 'text')) {
    const gate = item.children.find(n => n.key === 'trigger');
    if (!gate || engine.check(gate.children,c,s)) return one(item,'localization_key').value;
  }
  assert.fail(name);
}
const wordChoices = [105,106,107].flatMap(page => events['WJ_peer.'+page].children
  .filter(n => n.key === 'option' && n.children.some(c => c.key === 'WJ_peer_nominate_shihao')));
assert.equal(wordChoices.length,34);
for (const tier of [5,6]) for (const adult of [false,true]) for (const option of wordChoices) {
  const f = make(tier,adult), context = open(f);
  const code = Number(one(one(option,'WJ_peer_nominate_shihao'),'CODE').value);
  engine.execute(option.children.filter(n => !['name','trigger','ai_chance'].includes(n.key)),context.actor,context.scopes);
  const confirmation = queued.at(-1);
  assert.equal(confirmation.id,'WJ_peer.108');
  const proposed = chosenKey('WJ_peer_proposed_shihao',f.crown,confirmation.scopes);
  assert.equal(one(option,'name').value.replace('_choose_','_'),proposed,'the button and awarded word use the same key');
  assert.equal(f.prince.dead.wj_prince_shihao,undefined);
  select('WJ_peer.108','WJ_peer_shihao_confirm',confirmation);
  assert.equal(f.prince.dead.wj_prince_shihao,code);
  assert.equal(f.prince.dead.wj_prince_shihao_done,1);
  assert.equal(f.prince.dead.wj_peer_shihao,18,'a separate peerage case keeps its own value');
  assert.equal(chosenKey('WJ_prince_memorial_shihao',f.prince,confirmation.scopes),proposed);
  assert.equal(f.prince.dead.wj_prince_style_label.firstName,'皇太子');
  assert.equal(f.prince.nickname,'WJ_prince_shihao');
  assert.equal(f.crown.dead,undefined);
  const count = queued.length;
  engine.run('WJ_peer_settle_shihao',f.crown,confirmation.scopes,{CODE:1});
  assert.equal(queued.length,count,'a closed case cannot settle twice');
  assert(!engine.check(one(events['ZongWang_ShiHao.020'],'trigger').children,f.crown,confirmation.scopes));
}
for (const style of ['皇太子','皇太女','皇太孙','皇太侄','皇太弟','皇太妹','皇太叔','皇太姑','皇太爷','皇太奶']) {
  const f = make(6,true,style), context = open(f);
  f.prince.style = 'changed after death';
  engine.run('WJ_peer_settle_shihao',f.crown,context.scopes,{CODE:0});
  assert.equal(f.prince.dead.wj_prince_style_label.firstName,style);
  assert.equal(f.prince.dead.wj_prince_shihao,undefined);
}
const custom = make(5,true,'皇太女'), home = open(custom);
select('WJ_peer.104','WJ_prince_shihao_custom_option',home);
const input = queued.at(-1);
assert.equal(input.id,'ZongWang_ShiHao.022');
custom.crown.text = '文贞';
select(input.id,'WJ_prince_shihao_custom_propose',input);
const confirmation = queued.at(-1);
assert.equal(confirmation.id,'WJ_peer.108');
assert.equal(confirmation.scopes.wj_prince_custom_label.firstName,'文贞');
assert.equal(custom.crown.text,undefined);
assert.equal(custom.prince.dead.wj_prince_shihao,undefined);
select('WJ_peer.108','WJ_peer_shihao_confirm',confirmation);
assert.equal(custom.prince.dead.wj_prince_custom_label.firstName,'文贞');
assert.equal(custom.prince.dead.wj_prince_custom_label.persistent,true);
assert.equal(custom.prince.dead.wj_prince_style_label.firstName,'皇太女');
const returning = make(6,false), context = open(returning);
select('WJ_peer.104','WJ_prince_shihao_custom_option',context);
const abandonedInput = queued.at(-1);
select(abandonedInput.id,'WJ_peer_shihao_back',abandonedInput);
assert.equal(queued.at(-1).id,'WJ_peer.104');
assert.equal(returning.prince.dead.wj_prince_shihao_done,undefined);
engine.run('WJ_peer_nominate_shihao',returning.crown,context.scopes,{CODE:20});
select('WJ_peer.108','WJ_peer_shihao_back',queued.at(-1));
assert.equal(returning.prince.dead.wj_prince_shihao_done,undefined);
returning.realm.holder = {};
engine.run('WJ_peer_settle_shihao',returning.crown,context.scopes,{CODE:20});
assert.equal(returning.prince.dead.wj_prince_shihao_done,undefined,'a lost throne cannot confirm the case');
for (const f of [make(6,true),make(5,false)]) {
  const context = open(f);
  f.crown.emperor = false;
  engine.run('WJ_peer_settle_shihao',f.crown,context.scopes,{CODE:20});
  assert.equal(f.prince.dead.wj_prince_shihao_done,undefined);
}
for (const id of ['ZongWang_ShiHao.020','ZongWang_ShiHao.021']) {
  assert(!events[id].children.some(n => n.key === 'option'),'legacy pages forward into the shared word pool');
}
const inputWidget = one(events['ZongWang_ShiHao.022'],'widget');
assert(!one(one(inputWidget,'controller'),'data').children.some(n => n.key === 'default'));
assert.equal(one(events['ZongWang_ShiHao.022'].children.find(n => n.key === 'option' &&
  one(n,'name').value === 'WJ_peer_shihao_back'),'is_cancel_option').value,'yes');
console.log('PASS imperial and independent crown heirs, 34 shared words, preview/final agreement, ten frozen styles, custom confirmation, decline/back, lost authority and once-only settlement. Native text input and event rendering need game verification.');

