'use strict';
const assert = require('node:assert/strict');
const { parse, read, byName, one, runner } = require('./helpers/ck3_effect_harness');
const definitions = path => byName(parse(read(path)));
const route = definitions('common/scripted_triggers/WJ_ty_route_triggers.txt');
const era = definitions('common/scripted_triggers/WJ_tianjia_era_triggers.txt');
const routeEffects = definitions('common/scripted_effects/WJ_ty_route_effects.txt');
const eraEffects = definitions('common/scripted_effects/WJ_tianjia_era_effects.txt');
const editRoute = definitions('common/scripted_guis/WJ_ty_route_guis.txt');
const provinces = 'vassal_contract_obligation_level:celestial_provinces';
const salary = 'vassal_contract_obligation_level:celestial_salary';
const kaifu = 'vassal_contract_obligation_level:WJ_kaifu';

const engine = runner({
 effects: { ...routeEffects, ...eraEffects },
 triggers: { ...route, ...era },
 values: { admin_contract_cooldown_value: 5 },
 primitives: {
  WJ_ty_session: () => true, WJ_ty_roster_current: () => true,
  WJ_ty_memorial_court: () => true, WJ_contract_local_official_trigger: () => true, WJ_contract_local_title_trigger: () => true,
  WJ_contract_kaifu_eligible_trigger: ctx => ctx.canOpenOffice, WJ_dd_contract_head_lock_trigger: ctx => ctx.districtHead,
  WJ_zw_realm_taken_over: ctx => ctx.takenOver,
  NAND: (ctx, scopes, node) => !engine.check(node.children, ctx, scopes),
  WJ_ty_execute_valid: (ctx, scopes) => ctx.confirmed && ctx.score >= 700 && engine.check(route.WJ_ty_route_ready.children, ctx, scopes),
  WJ_cr_crowned_king: (_,__,node) => node.value === 'no',
 },
 onEffect(node, ctx, scopes) {
  if (node.key === 'vassal_contract_set_obligation_level') {
   ctx['vassal_contract_obligation_level:'+one(node,'type').value] = Number(one(node,'level').value);
  } else if (node.key === 'trigger_event') {
   ctx.events.push(node.value || one(node,'id').value);
  } else if (node.key === 'add_character_flag') {
   ctx.flags.push(node.value || one(node,'flag').value);
  } else if (node.key === 'remove_all_NianHao') {
   delete ctx.vars.SG_nianhao_old;
  } else if (!['WJ_mr_reconcile','hd_special_military_contract_reconcile_effect','WJ_zhoumu_reconcile',
   'additional_flavor_check_effect','WJ_ty_finish_case','WJ_ty_invalidate','every_player','WJ_ty_reward_capture_votes'].includes(node.key)) {
   return false;
  }
  return true;
 },
});
const ruler = {tgp_is_ceremonial_liege_trigger:false};
const target = {
 'title:h_china':{holder:ruler}, liege:ruler, primary_title:{tier:4}, vars:{},
 vassal_contract_has_modifiable_obligations:true, subject_contract_is_blocked_from_modification:false,
 is_at_war_with:null, canOpenOffice:true, districtHead:false, takenOver:false,
 [provinces]:3, [salary]:2, [kaifu]:0,
};
const operator = {vars:{wj_ty_topic:23,wj_ty_target:target,wj_ty_emperor:ruler}, score:700, confirmed:false};
const scopes = {current_date:0};
const routeGui = editRoute.WJ_ty_gui_route_kaifu;
engine.run('WJ_ty_route_snapshot',operator,scopes);
assert.equal(operator.vars.wj_ty_route_new_province,3);
assert.equal(operator.vars.wj_ty_route_old_salary,2);
const change = (terms, level) => {
 const gui = editRoute['WJ_ty_gui_route_'+terms];
 engine.execute(one(gui,'effect').children,operator,{...scopes,level});
};
change('salary',3);
change('kaifu',1);
assert.deepEqual([target[salary],target[kaifu]],[2,0],'draft writes no native contract');
engine.run('WJ_ty_route_submit',operator,scopes);
assert.equal(target[salary],2,'unconfirmed cannot write');
operator.confirmed=true;
target[provinces]=7;
engine.run('WJ_ty_route_submit',operator,scopes);
assert.equal(target[salary],2,'old admin snapshot becoming Zhoumu rejects the entire docket');
target[provinces]=3;
target.districtHead=true; target.takenOver=true;
assert(!engine.check(one(routeGui,'is_valid').children,operator,{...scopes,level:1}));
engine.run('WJ_ty_route_submit',operator,scopes);
assert.equal(target[salary],2,'overwritten privilege rules reject the entire docket');
target.takenOver=false;
operator.score=699;
engine.run('WJ_ty_route_submit',operator,scopes);
assert.equal(target[salary],2);
operator.score=700;
engine.run('WJ_ty_route_submit',operator,scopes);
assert.deepEqual([target[provinces],target[salary],target[kaifu]],[3,3,1]);
assert.equal(target.expiry.admin_contract_cooldown,1825);
const nativeContract = read('common/character_interactions/zz_WJ_admin_contract_interactions.txt');
assert.equal((nativeContract.match(/WJ_ty_route_native_allowed =/g)||[]).length,4);
assert.match(nativeContract,/ai_only_liege_modify_vassal_contract_admin_province_interaction = \{[\s\S]*?WJ_ty_route_subject = no/);

const child = {age:8,is_independent_ruler:true,is_alive:true,is_imprisoned:false,highest_held_title_tier:5,governmentFlags:['government_is_celestial'],vars:{SG_nianhao_old:true},flags:['gaiyuan_flag'],events:[]};
const ready = () => engine.check(era.WJ_era_proclamation_ready.children,child);
assert(ready(),'a child can name the first era despite a stale changename flag');
assert(!engine.check(era.WJ_era_choice_active.children,child));
engine.run('WJ_era_start_choice',child);
assert(!ready());
engine.run('WJ_era_start_choice',child);
assert.deepEqual(child.events,['SG_Nianhao_event.002']);
assert(child.vars.SG_nianhao_old);
engine.run('WJ_era_select_named',child,{}, {ERA:'SG_nianhao_new'});
assert.equal(child.vars.data_nianhao_to_SG,true);
assert.equal(child.vars.SG_nianhao_old,undefined);
assert.equal(child.vars.SG_nianhao_new,true);
assert.equal(child.vars.SG_NianHao_data,1);
assert(child.flags.includes('wj_era_name_chosen'));
child.flags=child.flags.filter(flag=>flag!=='wj_era_choice_pending');
assert(!ready(),'later change waits on the prior cooldown');
engine.run('WJ_era_select_named',child,{}, {ERA:'SG_nianhao_unapproved'});
assert.equal(child.vars.SG_nianhao_unapproved,undefined);
assert.match(read('common/decisions/WJ_tianjia_era_decisions.txt'),/highest_held_title_tier = tier_empire/);
const proclamation = definitions('events/WJ_tianjia_era_events.txt')['SG_Nianhao_event.001'];
const proclamationLoc = read('localization/simp_chinese/WJ_tingyi_l_simp_chinese.yml');
const dispatched = [];
const observer = {top_liege:child};
const unrelated = {is_landed:true};
const courtier = {is_landed:false,court_owner:observer};
const feedback = runner({effects:{},triggers:{},values:{},onEffect(node,c,ctx){
 if(node.key==='every_player'){
  for(const player of [child,observer,unrelated,courtier]){
   if(feedback.check(one(node,'limit').children,player,ctx))
    feedback.execute(node.children.filter(n => n.key!=='limit'),player,ctx);
  }
  return true;
 }
 if(node.key==='send_interface_message'){
  assert.equal(one(node,'left_icon').value,'scope:wj_era_author');
  assert.match(proclamationLoc.split('\n').find(line=>line.startsWith(' '+one(node,'desc').value+':')),
   /WJ_GetLinkedUIName.*SanGong_NianHao/);
  dispatched.push(c);
  return true;
 }
}});
const notification = one(one(proclamation,'immediate'),'if');
observer.top_liege=child;
unrelated.top_liege=unrelated;
child.top_liege=child;
courtier.top_liege=courtier;
feedback.execute([notification],child,{root:child,wj_era_author:child});
feedback.execute([notification],observer,{root:observer,wj_era_author:child});
assert.deepEqual(dispatched,[child,observer,courtier],'send once from the issuer, not again from each vassal’s event');
assert(!read('common/scripted_effects/WJ_tianjia_era_effects.txt').includes('WJ_ty_era_notice = { RESULT = accepted }'));
console.log('PASS route snapshot, delayed application, stale and district rejection, native guard, and child-era selection/cooldown.');
