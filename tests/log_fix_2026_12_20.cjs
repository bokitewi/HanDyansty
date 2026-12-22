'use strict';
// Reproduce the script paths reported on 1.21.2 without launching CK3.
const assert=require('node:assert/strict');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=f=>byName(parse(read('common/'+f+'.txt')));
const walk=n=>[n,...(n.children||[]).flatMap(walk)];

for(const f of ['hd_adv_kejiang_modifiers','hd_adv_modifiers','hd_haidong','zz_hd_c2_shiyi_modifiers','zz_hd_hanfl_modifiers','zz_hdn_hz_modifiers']){
 for(const m of Object.values(defs('modifiers/'+f)))for(const x of m.children||[]){
  assert(!/^(tax_mult|county_opinion_add|monthly_county_control_decline_add|development_(decline|decline_factor|growth_factor))$/.test(x.key),m.key+' '+x.key);
 }
}
const duty=defs('modifiers/zz_hd_hanfl_modifiers');
const watches=Object.values(duty).filter(n=>n.key.startsWith('WJ_duty_')&&n.children.some(c=>c.key==='all_tax_mult'));
assert(watches.length>=9);
assert.equal(one(duty.WJ_duty_water_relay_modifier,'all_tax_mult').value,'-0.05');
assert.equal(one(duty.WJ_duty_restored_well_modifier,'popular_opinion_add').value,'10');

for(const key of ['mhc_fuchen','mhc_jingubang','mhc_mashuo','sjlr']){
 const slots=walk(parse(read('common/genes/'+key+'.txt')));
 assert(!slots.some(n=>n.key==='none'&&n.children));
 assert.equal(one(slots.find(n=>n.key===key+'_none'),'index').value,'0');
}
const war=one(defs('on_action/hd_hdin').hd_hdin_peace,'effect');
for(const [actor,target] of [['attacker','defender'],['defender','attacker']]){
 const side=one(war,'scope:'+actor);
 assert.deepEqual(side.children.map(n=>n.key),['remove_list_variable','add_to_variable_list']);
 for(const action of side.children){
  assert.equal(one(action,'name').value,'hd_hdin_former_enemies');
  assert.equal(one(action,'target').value,'scope:'+target);
 }
 assert.equal(one(one(side,'add_to_variable_list'),'years').value,'5');
}
for(const dir of ['character_interactions','script_values']){
 const score=read('common/'+dir+'/hd_hdin.txt');
 assert(score.includes('hd_hdin_former_enemies')&&score.includes('modifier = hd_hdin_war')&&score.includes('is_at_war_with'));
}
const cb=walk(parse(read('common/casus_belli_types/hd_adv_wars.txt'))).filter(n=>n.key==='is_weak_claimant_due_to_gender_trigger');
assert.equal(cb.length,2);
for(const call of cb)assert.equal(one(call,'RITE').value,'scope:attacker.rite');
const fire=defs('scripted_effects/zz_hd_fo_story_effects').hd_fo_e08_effect;
const temple=walk(fire).filter(n=>n.key==='special_district');
assert.deepEqual(temple.map(n=>one(n,'remove_building').value),['_lv3','','_lv1'].map(v=>'TK_20_20_BaiMaSi'+v));
assert(!walk(fire).some(n=>n.key==='add_gold'));
const truce=walk(defs('scripted_effects/zz_hd_zj_effects').hd_zj_war_white_peace_effect).find(n=>n.key==='add_truce_both_ways');
for(const [k,v] of Object.entries({war:'root.war',result:'white_peace',days:'1825'}))assert.equal(one(truce,k).value,v);
// The retired succession story stays commented. Exercise its preserved formula offline only.
const lcSource=read('common/scripted_effects/zz_hd_lc_effects.txt');
assert.equal(parse(lcSource).children.length,0);
const lc=byName(parse(lcSource.replace(/^# LC_OFF /gm,'')));
const cosign=walk(lc.hd_lc_cosign_effect);
const amount=cosign.find(n=>n.key==='save_scope_value_as'&&one(n,'name').value==='hd_lc_cosign_power');
const engine=runner({effects:{}});
for(const count of [0,1,5,8])assert.equal(engine.number(one(amount,'value'),{},{hd_lc_cosign_n:count}),3*count);
assert.equal(one(cosign.find(n=>n.key==='hd_lc_change_power_effect'),'VALUE').value,'scope:hd_lc_cosign_power');

const school=defs('scripted_effects/sot_core_effects'),actions=defs('on_action/sot_core_on_actions');
const pick=walk(actions.sot_yearly_idle_pulse).find(n=>n.key==='ordered_in_list');
for(const condition of ['is_alive','is_playable_character'])assert.equal(one(one(pick,'limit'),condition).value,'yes');
assert.equal(one(pick,'order_by').value,'sot_successor_score_value');
for(const entry of ['sot_on_death','sot_yearly_idle_pulse'])assert.equal(walk(actions[entry]).filter(n=>n.key==='sot_pass_to_disciple_effect').length,1);
for(const heir of [undefined,{is_alive:false},{is_alive:true}]){
 const sequence=[];
 const vm=runner({effects:school,onEffect(n){
  if(n.key==='change_title_holder')assert.equal(one(n,'holder').value,'scope:sot_successor');
  sequence.push(n.key);return true;
 }});
 vm.run('sot_pass_to_disciple_effect',{}, {sot_successor:heir});
 assert.deepEqual(sequence,heir?.is_alive?['create_title_and_vassal_change','change_title_holder','resolve_title_and_vassal_change']:[]);
}
console.log('PASS: county effects, equipment slots, feud renewal, claim rite, truce, archived cosign power and school succession. Engine not run.');
