'use strict';
const assert = require('node:assert/strict');
const { parse, read, byName, one, runner } = require('./helpers/ck3_effect_harness');
const definitions = path => byName(parse(read(path)));
const route = definitions('common/scripted_triggers/WJ_ty_route_triggers.txt');
const era = definitions('common/scripted_triggers/WJ_tianjia_era_triggers.txt');
const routeEffects = definitions('common/scripted_effects/WJ_ty_route_effects.txt');
const eraEffects = definitions('common/scripted_effects/WJ_tianjia_era_effects.txt');
const sharedEffects = definitions('common/scripted_effects/WJ_tingyi_effects.txt');
eraEffects.WJ_ty_note_recent=sharedEffects.WJ_ty_note_recent;
for (const name of ['WJ_ty_note_recent','WJ_ty_grant_gratitude','WJ_ty_grant_grievance','WJ_ty_route_editor_clear']) {
 routeEffects[name]=sharedEffects[name];
}
const editRoute = definitions('common/scripted_guis/WJ_ty_route_guis.txt');
const provinces = 'vassal_contract_obligation_level:celestial_provinces';
const salary = 'vassal_contract_obligation_level:celestial_salary';
const treasury = 'vassal_contract_obligation_level:celestial_treasury';
const kaifu = 'vassal_contract_obligation_level:WJ_kaifu';

// Native changed_obligations contains opaque level objects, not numbers.
const nativeLevels = {};
for (const type of ['celestial_salary','celestial_treasury'])
 for (const [index,name] of ['very_low','low','medium','high','very_high'].entries())
  nativeLevels[`vassal_contract:${type}.obligation:${type}_${name}`] = {vassal_contract_type:type};
const level = (type,index) => nativeLevels[`vassal_contract:${type}.obligation:${type}_${['very_low','low','medium','high','very_high'][index]}`];
const engine = runner({
 effects: { ...routeEffects, ...eraEffects },
 triggers: { ...route, ...era },
 values: {
  admin_contract_cooldown_value: 5,
  ...Object.fromEntries(Object.entries(nativeLevels).map(([key,value]) => [key,() => value])),
  'vassal_contract:celestial_provinces': 'celestial_provinces',
  'vassal_contract:celestial_salary': 'celestial_salary',
  'vassal_contract:celestial_treasury': 'celestial_treasury',
 },
 primitives: {
  always: (_, __, rule) => rule.value === 'yes',
  has_changed_contract_obligation_trigger: () => true,
  WJ_zhoumu_batch_allowed: () => true, WJ_dd_contract_change_allowed_trigger: () => true,
  WJ_ty_session: ctx => ctx.sessionActive !== false, WJ_ty_roster_current: () => true,
  has_title_law: (ctx, _, rule) => (ctx.laws || []).includes(rule.value),
  hd_warlord_trigger: ctx => Boolean(ctx.warlord),
  vassal_contract_has_flag: (ctx, _, rule) => (ctx.contractFlags || []).includes(rule.value),
  WJ_zhoumu_structural_eligible: ctx => Boolean(ctx.zhoumu),
  WJ_name_pass_county_trigger: ctx => Boolean(ctx.militaryQualified),
  any_vassal: ctx => Boolean(ctx.militaryCapacityAvailable),
  any_in_list: (_, scopes, node) => (scopes.lists?.[one(node,'list').value] || []).some(item =>
   engine.check(node.children.filter(child => child.key !== 'list'),item,scopes)),
  WJ_contract_six_offices_trigger: (ctx, _, node) => Boolean(ctx.baseOffice) === (node.value === 'yes'),
  WJ_ty_memorial_court: () => true, WJ_contract_local_official_trigger: ctx => !ctx.minister, WJ_contract_local_title_trigger: () => true,
  WJ_contract_kaifu_eligible_trigger: ctx => ctx.canOpenOffice, WJ_dd_contract_head_lock_trigger: ctx => ctx.districtHead,
  WJ_zw_realm_taken_over: ctx => ctx.takenOver,
  NAND: (ctx, scopes, node) => !engine.check(node.children, ctx, scopes),
  WJ_ty_execute_valid: (ctx, scopes) => ctx.confirmed && ctx.score >= 700 && engine.check(route.WJ_ty_route_ready.children, ctx, scopes),
  WJ_cr_crowned_king: (_,__,node) => node.value === 'no',
 },
 onEffect(node, ctx, scopes) {
  if (node.key === 'vassal_contract_set_obligation_level') {
   ctx['vassal_contract_obligation_level:'+one(node,'type').value] = Number(one(node,'level').value);
  } else if (node.key === 'open_interaction_window') {
   ctx.openedWindows ||= [];
   ctx.openedWindows.push({
    interaction:one(node,'interaction').value,
    actor:engine.resolve(one(node,'actor').value,ctx,scopes),
    recipient:engine.resolve(one(node,'recipient').value,ctx,scopes),
    redirect:one(node,'redirect').value,
   });
  } else if (node.key === 'trigger_event') {
   ctx.events.push(node.value || one(node,'id').value);
  } else if (node.key === 'add_character_flag') {
   (ctx.flags ||= []).push(node.value || one(node,'flag').value);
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
 is_alive:true,
 'title:h_china':{holder:ruler}, liege:ruler, top_liege:ruler, primary_title:{tier:4}, vars:{},
 vassal_contract_has_modifiable_obligations:true, subject_contract_is_blocked_from_modification:false,
 is_at_war_with:null, canOpenOffice:true, districtHead:false, takenOver:false,
 [provinces]:3, [salary]:2, [treasury]:2, [kaifu]:0,
};
const operator = {vars:{wj_ty_topic:23,wj_ty_target:target,wj_ty_emperor:ruler}, score:700, confirmed:false};
const scopes = {current_date:0};
const routeGui = editRoute.WJ_ty_gui_route_kaifu;
engine.run('WJ_ty_route_snapshot',{vars:{}},scopes);
engine.run('WJ_ty_route_snapshot',operator,scopes);
assert.equal(operator.vars.wj_ty_route_old_treasury,2);
assert.equal(operator.vars.wj_ty_route_new_province,3);
assert.equal(operator.vars.wj_ty_route_old_salary,2);
const change = (terms, level) => {
 const gui = editRoute['WJ_ty_gui_route_'+terms];
 engine.execute(one(gui,'effect').children,operator,{...scopes,level});
};
const changes = { ...scopes, lists: { changed_obligations: [
 level('celestial_salary',3), level('celestial_treasury',4),
] } };
engine.run('WJ_ty_route_capture_contract',operator,changes,{SUBJECT:target});
// A direct change of these terms remains legal below the court's rank threshold.
const nativeAllowed = route.WJ_ty_route_native_allowed.children;
assert(!engine.check(nativeAllowed,operator,changes,{SUBJECT:target}));
const county = {...target, primary_title:{tier:2}};
assert(engine.check(nativeAllowed,operator,changes,{SUBJECT:county}));
assert.equal(operator.vars.wj_ty_route_new_salary,3);
assert.equal(operator.vars.wj_ty_route_new_treasury,4);
target.baseOffice=true;
assert(!engine.check(one(routeGui,'is_valid').children,operator,{...scopes,level:1}));
target.baseOffice=false;
change('kaifu',1);
assert.deepEqual([target[salary],target[treasury],target[kaifu]],[2,2,0],'native Send only writes the draft');
engine.run('WJ_ty_route_submit',operator,scopes);
assert.equal(target[salary],2,'unconfirmed cannot write');
operator.confirmed=true;
target[provinces]=7;
engine.run('WJ_ty_route_submit',operator,scopes);
assert.equal(target[salary],2,'old admin snapshot becoming Zhoumu rejects the entire docket');
target[provinces]=3;
target[treasury]=3;
engine.run('WJ_ty_route_submit',operator,scopes);
assert.equal(target[salary],2,'a changed allowance invalidates the whole draft');
target[treasury]=2;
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
assert.deepEqual([target[provinces],target[salary],target[treasury],target[kaifu]],[3,3,4,1]);
assert.equal(target.expiry.admin_contract_cooldown,1825);
const nativeContract = read('common/character_interactions/zz_WJ_admin_contract_interactions.txt');
assert.equal((nativeContract.match(/WJ_ty_route_native_allowed =/g)||[]).length,4);
for (const side of ['liege','vassal']) {
 const entry = definitions('common/character_interactions/zz_WJ_admin_contract_interactions.txt')['admin_'+side+'_modify_vassal_contract_interaction'];
 assert.equal(one(entry,'interface').value,'modify_vassal_contract');
 const first = one(entry,'on_accept').children[0];
 assert.match(JSON.stringify(first), /WJ_ty_route_capture_contract/);
 assert(!JSON.stringify(first).includes('vassal_contract_set_obligation_level'));
}
const pane = read('gui/WJ_tingyi.gui');
const adjust = pane.slice(pane.indexOf('name = "WJ_ty_route_editor_button"'),pane.indexOf('name = "WJ_ty_route_opinion_result"'));
assert.match(adjust,/WJ_ty_gui_route_editor_open.*Execute/);
assert.doesNotMatch(adjust,/OpenPlayerInteraction/);
assert(read('gui/scripted_widgets/WJ_tingyi_widgets.txt').includes('gui/WJ_tingyi.gui = WJ_ty_route_editor_window'));
const modal = pane.slice(pane.indexOf('name = "WJ_ty_route_editor_window"'));
assert.deepEqual([...modal.matchAll(/\btext = WJ_ty_route_(province_label_[035]|child_[1247]|editor_warlord)\b/g)].map(m=>m[1]),
 ['province_label_0','province_label_3','province_label_5','child_1','child_2','child_7','child_4','editor_warlord']);
assert.match(modal,/WJ_ty_gui_route_editor_cancel.*Execute/);
assert.match(modal,/using = Background_Letter/);
assert.match(modal,/eastern_fabric_pattern.dds/);
assert.match(modal,/using = ChineseVassalBackground/);
assert.match(modal,/text = WJ_ty_route_file_draft/);
assert.doesNotMatch(modal,/ModifySubjectContractInteractionWindow|OpenPlayerInteraction|WJ_ty_button/);
assert.equal((modal.match(/WJ_ty_route_funding_card = {/g) || []).length, 10);
const inputBindings = modal.match(/\.AddScope\('(term|level)',\s*/g) || [];
const typedInputs = modal.match(/\.AddScope\('(term|level)',\s*MakeScopeValue\('\(CFixedPoint\)\d+'\)\)/g) || [];
assert(inputBindings.length > 0);
assert.equal(typedInputs.length,inputBindings.length,'GUI must pass numeric inputs as Scope objects');
const review = modal.slice(modal.indexOf('name = "WJ_ty_route_editor_review"'));
assert.match(review,/scissor = yes/);
assert.doesNotMatch(review,/\b[hv]box\s*=/,'automatic layout offsets overflow the fixed review panel');
assert.match(review,/name = "WJ_ty_route_editor_profile"[\s\S]*?coa_realm_medium_crown[\s\S]*?portrait_head_small[\s\S]*?WJ_ty_route_editor_liege/);
// The non-liege editor is deliberately a plain draft form; only failure reasons remain.
assert.doesNotMatch(modal,/WJ_ty_route_editor_(?:levy|live_|opinion_tt|tooltip_\d)/);
assert.doesNotMatch(modal,/GetEffectText|GetObligationLevel|GetLevyRatioForLiege|GetSubjectOpinionModification/);
const routeLoc = read('localization/simp_chinese/WJ_tingyi_l_simp_chinese.yml');
assert.doesNotMatch(routeLoc,/^ WJ_ty_route_editor_(?:tooltip_\d_\d|live_|opinion_tt|current_level|zhoumu_desc):/m);
assert(!definitions('common/script_values/WJ_tingyi_values.txt').WJ_ty_route_editor_opinion_delta);
assert(!definitions('common/script_values/WJ_tingyi_values.txt').WJ_ty_route_editor_live_levies);
const optionTips=[...modal.matchAll(/tooltip = "\[Localize\('[^']+'\)\|T\]\[AddLine\(Select_CString\(GetScriptedGui\('(WJ_ty_gui_route_editor_(?:group|term))'\)\.IsValid\((GuiScope[^"]+?\.End)\), [^"]+?, GetScriptedGui\('\1'\)\.IsValidTooltip\(\2\)/g)];
assert.equal(optionTips.length,18,'Each option must report its own eligibility with matching term and level');

const editorRun = (action, author, inputs={}) => engine.execute(one(editRoute['WJ_ty_gui_route_editor_'+action],'effect').children,author,{...scopes,...inputs});
const editorValid = (action, author, inputs={}) => engine.check(one(editRoute['WJ_ty_gui_route_editor_'+action],'is_valid').children,author,{...scopes,...inputs});
const official = {...target, is_alive:true, flags:[], vars:{}, expiry:{}, districtHead:false, top_liege:ruler, primary_title:{tier:4}, [salary]:2, [treasury]:2, [kaifu]:0};
const peer = {liege:ruler, vars:{wj_ty_topic:23,wj_ty_target:official,wj_ty_emperor:ruler}, score:700, confirmed:false};
engine.run('WJ_ty_route_snapshot',peer,scopes);
assert.notEqual(official.liege,peer);
assert(editorValid('open',peer),'an authorized councillor can edit without being the subject’s direct lord');
editorRun('open',peer);
assert.equal(peer.vars.wj_ty_route_editor,official);
assert.equal(peer.openedWindows,undefined,'A non-liege must not reach the native window');
// The same qualified subject uses the real native liege window for its actual direct lord.
ruler.vars={wj_ty_topic:23,wj_ty_target:official,wj_ty_emperor:ruler};
engine.run('WJ_ty_route_snapshot',ruler,scopes);
assert(editorValid('open',ruler));
ruler.vars.wj_ty_route_editor=official; // Clear any stale independent editor before native opening.
ruler.vars.wj_ty_route_edit_salary=4;
editorRun('open',ruler);
assert.equal(ruler.vars.wj_ty_route_editor,undefined);
assert.equal(ruler.vars.wj_ty_route_edit_salary,undefined);
assert.equal(ruler.openedWindows.length,1);
assert.deepEqual(ruler.openedWindows[0],{interaction:'admin_liege_modify_vassal_contract_interaction',actor:ruler,recipient:official,redirect:'no'});
assert.deepEqual([official[provinces],official[treasury],official[salary]],[3,2,2],'Opening either window must not enact a contract');
assert.deepEqual([ruler.vars.wj_ty_route_new_treasury,ruler.vars.wj_ty_route_new_salary],[2,2]);
// Invalid/stale targets must not open either window.
official.liege={};
editorRun('open',ruler);
assert.equal(ruler.openedWindows.length,1);
assert.equal(ruler.vars.wj_ty_route_editor,undefined);
official.liege=ruler;

assert.equal(peer.vars.wj_ty_route_edit_group,3);
editorRun('group',peer,{level:0});
assert.deepEqual([peer.vars.wj_ty_route_edit_group,peer.vars.wj_ty_route_edit_province],[0,0]);
official.zhoumu=true;
assert(!editorValid('term',peer,{term:1,level:7}),'select the military base before its subtype');
editorRun('term',peer,{term:1,level:7});
assert.equal(peer.vars.wj_ty_route_edit_province,0);
official.zhoumu=false;
editorRun('group',peer,{level:3});
assert.deepEqual([peer.vars.wj_ty_route_edit_group,peer.vars.wj_ty_route_edit_province],[3,3]);
assert(!editorValid('term',peer,{term:1,level:7}),'Zhoumu requires its real structural appointment rule');
official.zhoumu=true;
editorRun('term',peer,{term:1,level:7});
assert.equal(peer.vars.wj_ty_route_edit_province,7);
editorRun('term',peer,{term:1,level:7});
assert.equal(peer.vars.wj_ty_route_edit_province,3,'unchecking a subtype returns to its base');
editorRun('term',peer,{term:1,level:7});
editorRun('reset',peer);
assert.equal(peer.vars.wj_ty_route_edit_province,3);
peer.sessionActive=false;
assert(!editorValid('save',peer));
peer.sessionActive=true;
try {
 assert(!editorValid('term',peer,{term:3,level:5}));
 editorRun('term',peer,{term:3,level:5});
 assert.equal(peer.vars.wj_ty_route_edit_salary,2);
 official.primary_title.laws=['celestial_ministry_appointment_succession_law'];
 assert(!editorValid('term',peer,{term:2,level:3}));
 editorRun('term',peer,{term:2,level:3});
 assert.equal(peer.vars.wj_ty_route_edit_treasury,2);
} finally { delete official.primary_title.laws; }
editorRun('term',peer,{term:3,level:3});
assert.equal(peer.vars.wj_ty_route_edit_salary,3);
assert(!editorValid('term',peer,{term:3,level:4}),'an intermediate draft click cannot extend the range');
assert(!editorValid('term',peer,{term:3,level:0}),'the lower extreme is also disabled');
assert(editorValid('term',peer,{term:3,level:1}),'the lower adjacent level is allowed');
assert(!editorValid('term',peer,{term:2,level:4}),'treasury also uses the live tier');
assert.equal(peer.vars.wj_ty_route_new_salary,2,'choosing a level only writes working values');
editorRun('cancel',peer);
assert.equal(peer.vars.wj_ty_route_editor,undefined);
assert.equal(peer.vars.wj_ty_route_new_salary,2);
editorRun('open',peer);
editorRun('term',peer,{term:2,level:3});
editorRun('reset',peer);
assert.equal(peer.vars.wj_ty_route_edit_treasury,2);
editorRun('term',peer,{term:2,level:3});
editorRun('term',peer,{term:3,level:3});
official.liege={};
assert(!editorValid('save',peer),'changing the direct lord invalidates a working editor');
editorRun('save',peer);
assert.equal(peer.vars.wj_ty_route_new_salary,2);
official.liege=ruler;
official[treasury]=4;
assert(!editorValid('save',peer),'changes to live contract prevent stale saving');
official[treasury]=2;
assert(editorValid('save',peer));
editorRun('save',peer);
assert.equal(peer.vars.wj_ty_route_editor,undefined);
assert.deepEqual([peer.vars.wj_ty_route_new_treasury,peer.vars.wj_ty_route_new_salary],[3,3]);
assert.deepEqual([official[treasury],official[salary]],[2,2]);
engine.run('WJ_ty_route_submit',peer,scopes);
assert.deepEqual([official[treasury],official[salary]],[2,2]);
peer.confirmed=true;
official.liege={};
engine.run('WJ_ty_route_submit',peer,scopes);
assert.deepEqual([official[treasury],official[salary]],[2,2],'an approved draft cannot apply after a lord changes');
official.liege=ruler;
engine.run('WJ_ty_route_submit',peer,scopes);
assert.deepEqual([official[treasury],official[salary]],[3,3]);
const nextCase = {...peer, confirmed:false, vars:{wj_ty_topic:23,wj_ty_target:official,wj_ty_emperor:ruler}};
const candidate = definitions('common/scripted_triggers/WJ_tingyi_triggers.txt').WJ_ty_candidate_for_draft;
assert(engine.check(candidate.children,official,scopes,{OPERATOR:nextCase}),
 'an official with an active route cooldown remains in the Tingyi picker');
assert(!engine.check(candidate.children,{...official, is_at_war_with:ruler},scopes,{OPERATOR:nextCase}),
 'the cooldown change does not remove the wartime filter');
engine.run('WJ_ty_route_snapshot',nextCase,scopes);
assert(editorValid('open',nextCase),'a cooling contract can be viewed and drafted');
editorRun('open',nextCase);
editorRun('term',nextCase,{term:3,level:4});
editorRun('save',nextCase);
assert.equal(nextCase.vars.wj_ty_route_new_salary,4);
assert(!engine.check(route.WJ_ty_route_ready.children,nextCase,scopes),'cooldown blocks confirmation');
nextCase.confirmed=true;
engine.run('WJ_ty_route_submit',nextCase,scopes);
assert.equal(official[salary],3,'cooldown also blocks a previously confirmed draft');
delete official.vars.admin_contract_cooldown; // engine removes the timed variable at expiry
assert(engine.check(route.WJ_ty_route_ready.children,nextCase,scopes),'the same draft can be confirmed after expiry');
engine.run('WJ_ty_route_submit',nextCase,scopes);
assert.equal(official[salary],4);
// Lower ranks become valid docket targets without entering the mandatory native or self-memorial lane.
const districtLord = {top_liege:ruler, titles:[], 'title:h_china':target['title:h_china']};
const indirectCounty = {...target, liege:districtLord, primary_title:{tier:2}, vars:{}, expiry:{}, [salary]:2};
const directDuchy = {...indirectCounty, liege:ruler, primary_title:{tier:3}};
const nativeInteractions = definitions('common/character_interactions/zz_WJ_admin_contract_interactions.txt');
const liegeInteraction = nativeInteractions.admin_liege_modify_vassal_contract_interaction;
const vassalInteraction = nativeInteractions.admin_vassal_modify_vassal_contract_interaction;
const send = one(liegeInteraction,'can_send');
const nativeBranches = one(liegeInteraction,'on_accept').children;
for (const [interaction,liegeScope] of [[liegeInteraction,'scope:actor'],[vassalInteraction,'scope:recipient']]) {
 for (const section of ['can_send','on_accept']) {
  const gate = one(one(interaction,section).children[0],'limit');
  assert.equal(one(one(gate,liegeScope),'has_title').value,'title:h_china','the actual liege must be emperor before checking a court draft');
 }
}
const localInteraction = {
 ...scopes, actor:districtLord, recipient:indirectCounty,
 lists:{changed_obligations:[{vassal_contract_type:'celestial_provinces'},level('celestial_salary',3)]},
};
assert(engine.check(send.children,districtLord,localInteraction),'a regional direct lord can send the original contract change');
assert(!engine.check(one(nativeBranches[0],'limit').children,districtLord,localInteraction),'the local change is not captured as a court draft');
assert(engine.check(one(nativeBranches[1],'limit').children,districtLord,localInteraction),'the local change enters the original execution branch');
assert.match(JSON.stringify(nativeBranches[1]), /admin_contract_cooldown/,'native execution records the shared cooldown');
indirectCounty.vars.admin_contract_cooldown=true;
assert(!engine.check(send.children,districtLord,localInteraction),'local changes still obey the original cooldown');
delete indirectCounty.vars.admin_contract_cooldown;
for (const subject of [indirectCounty,directDuchy]) {
 assert(engine.check(candidate.children,subject,scopes,{OPERATOR:nextCase}));
 assert(!engine.check(route.WJ_ty_route_requires_tingyi.children,subject,scopes));
 assert(engine.check(nativeAllowed,operator,changes,{SUBJECT:subject}));
}
assert(!engine.check(candidate.children,{...directDuchy,minister:true},scopes,{OPERATOR:nextCase}));
assert(!engine.check(candidate.children,{...indirectCounty,top_liege:{}},scopes,{OPERATOR:nextCase}));
ruler['title:h_china']=target['title:h_china'];
ruler.titles=[target['title:h_china']];
const imperialInteraction = {...localInteraction,actor:ruler,recipient:target};
assert(engine.check(one(send.children[0],'limit').children,ruler,imperialInteraction),'the emperor still routes a direct king through court');
assert(!engine.check(one(nativeBranches[1],'limit').children,ruler,imperialInteraction),'the emperor cannot directly enact a change that requires court');
const memorial = definitions('common/scripted_triggers/WJ_tingyi_memorial_triggers.txt').WJ_ty_memorial_session;
assert.match(JSON.stringify(memorial), /wj_ty_topic["\s\S]*?23["\s\S]*?WJ_ty_route_requires_tingyi/);
const localCase = {...operator, vars:{wj_ty_topic:23,wj_ty_target:indirectCounty,wj_ty_emperor:ruler}, confirmed:true};
engine.run('WJ_ty_route_snapshot',localCase,scopes);
editorRun('open',localCase);
assert.equal(localCase.vars.wj_ty_route_editor,indirectCounty);
editorRun('term',localCase,{term:3,level:3});
editorRun('save',localCase);
assert.equal(localCase.vars.wj_ty_route_new_salary,3);
assert.equal(indirectCounty[salary],2,'the newly eligible target is still only a draft');
indirectCounty.vars.admin_contract_cooldown=true;
assert(!engine.check(route.WJ_ty_route_ready.children,localCase,scopes),'native cooldown also blocks court confirmation for the same local subject');
engine.run('WJ_ty_route_submit',localCase,scopes);
assert.equal(indirectCounty[salary],2,'even an already-confirmed court draft cannot bypass native cooldown');
delete indirectCounty.vars.admin_contract_cooldown;
indirectCounty.liege={top_liege:ruler};
engine.run('WJ_ty_route_submit',localCase,scopes);
assert.equal(indirectCounty[salary],2,'changing lords inside Han still invalidates the old draft');
indirectCounty.liege=districtLord;
engine.run('WJ_ty_route_submit',localCase,scopes);
assert.equal(indirectCounty[salary],3,'approved local changes apply under the original direct liege');
const civilian = {...official, vars:{}, militaryQualified:true, expiry:{}, [provinces]:0, [salary]:2, [treasury]:2};
const civilianCase = {...peer, confirmed:false, vars:{wj_ty_topic:23,wj_ty_target:civilian,wj_ty_emperor:ruler}};
engine.run('WJ_ty_route_snapshot',civilianCase,scopes);
editorRun('open',civilianCase);
assert.equal(civilianCase.vars.wj_ty_route_edit_group,0);
assert(!editorValid('term',civilianCase,{term:1,level:7}));
assert(!editorValid('group',civilianCase,{level:3}),'the military base still requires available capacity');
ruler.militaryCapacityAvailable=true;
editorRun('group',civilianCase,{level:3});
editorRun('term',civilianCase,{term:1,level:7});
editorRun('save',civilianCase);
assert.equal(civilianCase.vars.wj_ty_route_new_province,7);
assert.equal(civilian[provinces],0,'a base selection never writes an intermediate live contract');
civilianCase.confirmed=true;
engine.run('WJ_ty_route_submit',civilianCase,scopes);
assert.equal(civilian[provinces],7,'one approved draft moves from county to Zhoumu');
console.log('PASS hybrid route editor: native direct lord / independent non-liege, no preview widgets, rejected tiers, reset/cancel, stale lord/contract, draft save and final execution.');
assert.match(read('gui/interaction_modify_vassal_window.gui'),/WJ_ty_route_file_draft/);
assert.match(nativeContract,/ai_only_liege_modify_vassal_contract_admin_province_interaction = \{[\s\S]*?WJ_ty_route_requires_tingyi = no/);

const child = {age:8,is_ai:true,is_independent_ruler:true,is_alive:true,is_imprisoned:false,highest_held_title_tier:5,governmentFlags:['government_is_celestial'],vars:{SG_nianhao_old:true},flags:['gaiyuan_flag'],events:[]};
const eraDecision = definitions('common/decisions/WJ_tianjia_era_decisions.txt').SanGong_Nianhao_adopt_era_name_decisions;
const ready = () => engine.check(one(eraDecision,'is_valid').children,child);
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
assert(!ready(),'AI later change waits on the prior cooldown');
const auspicious = definitions('events/zz_hd_hanfl_tianren_events.txt')['hd_hanfl.1104'];
const changeForOmen = auspicious.children.find(node => node.key === 'option' && one(node,'name').value === 'hd_hanfl.1104.b');
const omenAvailable = () => engine.check(one(changeForOmen,'trigger').children, child);
assert(!omenAvailable(),'AI cannot bypass its prior cooldown through an omen');
child.flags=['wj_ty_era_filed'];
assert(!ready()&&!omenAvailable(),'the same ruler cannot bypass court filing by decision or omen');
child.is_ai=false;
assert(ready(),'the same ruler can change the era immediately under player control');
assert(omenAvailable(),'the omen option also ignores AI cooldown under player control');
engine.run('WJ_era_select_named',child,{}, {ERA:'SG_nianhao_unapproved'});
assert.equal(child.vars.SG_nianhao_unapproved,undefined);
engine.run('WJ_era_start_choice',child);
assert(!ready(),'an open picker still blocks a second concurrent choice');
assert.deepEqual(child.events,['SG_Nianhao_event.002','SG_Nianhao_event.002']);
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

// All unsuccessful era outcomes clean up silently; successful proclamation remains unchanged.
assert(!eraEffects.WJ_ty_era_notice);assert(!eraEffects.WJ_ty_era_notice_message);
assert(!read('common/scripted_effects/WJ_ty_era_nominations.txt').includes('send_interface_message'));
assert(!read('common/scripted_effects/WJ_ty_era_nominations.txt').includes('WJ_ty_era_offer_reply'));
const rejectOption=definitions('events/WJ_tianjia_era_events.txt')['SG_Nianhao_event.014'].children.find(n=>n.key==='option'&&one(n,'name').value==='WJ_ty_era_offer_reject');
assert(JSON.stringify(rejectOption).includes('WJ_ty_era_end_offer'));
console.log('PASS unapproved/unavailable/rejected era proposals silent; successful proclamation still dispatched.');
