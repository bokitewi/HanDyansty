'use strict';
// Execute the production salary/lifecycle effects; native rendering remains a game check.
const assert=require('node:assert/strict');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=f=>byName(parse(read(f)));
const effects=defs('common/scripted_effects/WJ_mufu_effects.txt');
Object.assign(effects,defs('common/scripted_effects/WJ_life_memory_effects.txt'));
const values={...defs('common/script_values/WJ_mufu_values.txt'),...defs('common/script_values/WJ_recommendation_values.txt'),...defs('common/script_values/00_scheme_values.txt'),major_influence_value:100,medium_prestige_value:150};
const modifiers=defs('common/modifiers/WJ_mufu_modifiers.txt');
const opinions=defs('common/opinion_modifiers/WJ_mufu_opinions.txt');
const memberOpinion='WJ_mufu_member_opinion', ownerOpinion='WJ_mufu_owner_opinion';
const lookupOpinion=(source,target,key)=>source.opinions?.get(target)?.get(key);
const pay=[.3,.5,.7,.26,.4],skills=['stewardship','diplomacy','intrigue','martial','learning'],bonus=['domain_tax_mult','monthly_prestige','hostile_scheme_phase_duration_add','men_at_arms_maintenance','monthly_lifestyle_xp_gain_mult'];
let r;
r=runner({effects,values,triggers:{},primitives:{
 WJ_mufu_member_valid:(c,s,n)=>!!(c.valid&&c.vars?.wj_mufu_owner&&c.vars.wj_mufu_owner.vars['wj_mufu_slot_'+c.vars.wj_mufu_slot]===c)===(n.value==='yes'),
 has_character_modifier:(c,s,n)=>!!c.modifiers?.has(n.value),
 WJ_mufu_can_resign:()=>false,
 WJ_ty_nine_rites_complete:()=>false, // Payroll fixtures hold no Nine Gifts.
 has_strong_hook:()=>true,
 has_opinion_modifier:(c,s,n)=>lookupOpinion(c,r.resolve(one(n,'target').value,c,s),one(n,'modifier').value)!==undefined,
},onEffect(n,c,s){
 if(['WJ_mufu_index_edge','send_interface_toast','WJ_mufu_enter','create_character_memory'].includes(n.key))return true;
 if(n.key==='add_opinion'||n.key==='remove_opinion'){
  const target=r.resolve(one(n,'target').value,c,s),key=one(n,'modifier').value;
  assert(target && target!==c, 'a staff opinion must be directed to the other character');
  if(n.key==='remove_opinion')c.opinions?.get(target)?.delete(key);
  else {
   if(!c.opinions)c.opinions=new Map();
   if(!c.opinions.has(target))c.opinions.set(target,new Map());
   const pair=c.opinions.get(target);
   assert(!pair.has(key),'no reapplication of an existing opinion');
   pair.set(key,Number(one(opinions[key],'opinion').value));
  }
  return true;
 }
 if(n.key==='WJ_mufu_refresh_up'){r.run('WJ_mufu_refresh_one',c,s);return true;}
 if(n.key==='add_character_modifier'){
  const id=one(n,'modifier').value,definition=modifiers[id];
  const scale=one(definition,'scale');const factor=r.number(one(scale,'value'),c,s);
  c.modifiers.add(id);(c.applied||={})[id]=Object.fromEntries(definition.children.filter(x=>!['scale','icon'].includes(x.key)).map(x=>[x.key,r.number(x,c,s)*factor]));
  c.applications=(c.applications||0)+1;return true;
 }
 if(n.key==='remove_character_modifier'){c.modifiers.delete(n.value);if(c.applied)delete c.applied[n.value];return true;}
 if(n.key==='pay_short_term_gold'){
  const amount=r.number(one(n,'gold'),c,s),target=r.resolve(one(n,'target').value,c,s);
  assert(amount>0&&c.gold+1e-8>=amount);c.gold-=amount;target.gold+=amount;return true;
 }
 if(n.key==='stress_impact')return true;
 if(['add_prestige','change_influence'].includes(n.key)){
  const k=n.key==='add_prestige'?'prestige':'influence';c[k]+=r.number(n,c,s);return true;
 }
}});
function member(slot,owner){
 const c={vars:{wj_mufu_slot:slot,wj_mufu_owner:owner},gold:0,is_ai:false,valid:true,stewardship:10,diplomacy:20,intrigue:30,martial:8,learning:15};
 Object.defineProperty(c,'WJ_mufu_member_salary',{get:()=>r.number(values.WJ_mufu_member_salary,c)});
 for(let i=1;i<=5;i++)Object.defineProperty(c,'WJ_mufu_contribution_'+i,{get:()=>r.number(values['WJ_mufu_contribution_'+i],c)});
 owner.vars['wj_mufu_slot_'+slot]=c;return c;
}
function owner(){return {vars:{},modifiers:new Set(),gold:20,is_alive:true};}
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
for(let i=1;i<=5;i++){
 const o=owner(),m=member(i,o),id=`WJ_mufu_${i}_dynamic`;
 near(m.WJ_mufu_member_salary,pay[i-1]);
 o.modifiers.add(`WJ_mufu_${i}_3`);o.vars['wj_mufu_bonus_'+i]=m['WJ_mufu_contribution_'+i];
 r.run('WJ_mufu_refresh_one',o);assert(o.modifiers.has(id));assert(!o.modifiers.has(`WJ_mufu_${i}_3`),'legacy fixed modifier removed even when cached contribution is unchanged');
 const count=o.applications;r.run('WJ_mufu_refresh_one',o);assert.equal(o.applications,count,'no reapplication while skill is unchanged');
 for(let tier=1;tier<=5;tier++)assert.equal(modifiers[`WJ_mufu_${i}_${tier}`].children.length,0,'legacy save IDs have no fixed effects');
 const oldBonus=o.applied[id][bonus[i-1]],oldSkill=o.applied[id][skills[i-1]];
 r.run('WJ_mufu_monthly_member',m);near(o.gold,20-pay[i-1]);near(m.gold,pay[i-1]);
 assert.equal(lookupOpinion(o,m,memberOpinion),20,'existing member is filled in during the monthly pass');
 assert.equal(lookupOpinion(m,o,ownerOpinion),30);
 o.gold=pay[i-1]-.01;r.run('WJ_mufu_monthly_member',m);near(o.gold,pay[i-1]-.01);near(m.gold,pay[i-1]);
 o.gold=m.WJ_mufu_member_salary;r.run('WJ_mufu_monthly_member',m);near(o.gold,0);near(m.gold,2*pay[i-1]);
 m[skills[i-1]]+=5;near(o.applied[id][bonus[i-1]],oldBonus,'native scale stays frozen until refresh');
 r.run('WJ_mufu_refresh_one',o);assert(o.applied[id][skills[i-1]]>oldSkill);assert(Math.abs(o.applied[id][bonus[i-1]])>Math.abs(oldBonus));near(m.WJ_mufu_member_salary,pay[i-1]+.1);
 r.run('WJ_mufu_leave',m);assert(!o.vars['wj_mufu_slot_'+i]);assert(!m.vars.wj_mufu_owner);
 assert.equal(lookupOpinion(o,m,memberOpinion),undefined);
 assert.equal(lookupOpinion(m,o,ownerOpinion),undefined);
 assert(![...o.modifiers].some(key=>key.startsWith(`WJ_mufu_${i}_`)),'vacancy clears every effect');near(m.WJ_mufu_member_salary,0);
}
{
 const payer=owner(),memberAndPayer=member(1,payer);
 member(4,memberAndPayer);
 const payroll=c=>r.number(values.WJ_mufu_payroll_balance_delta,c);
 near(payroll(payer),-.3);
 near(payroll(memberAndPayer),.3-.26);
 near(payroll(owner()),0);
 near(r.number(values.WJ_mufu_salary_receipt,memberAndPayer),.3);
 near(r.number(values.WJ_mufu_salary_receipt,payer),0);
 assert.equal(one(one(one(one(values.WJ_mufu_salary_receipt,'if'),'if'),'add'),'desc').value,'WJ_mufu_salary_source_owner');
 const hud=read('gui/hud.gui');
 for(const key of ['WJ_mufu_salary_receipt','WJ_mufu_salary_total']){
  assert(hud.includes("GuiScope.SetRoot(GetPlayer.MakeScope).GetScriptValueBreakdown('"+key+"')"));
 }
 const payrollLoc=read('localization/simp_chinese/gui/WJ_recruit_support_l_simp_chinese.yml');
 for(const source of ['wj_mufu_owner',...[1,2,3,4,5].map(i=>'wj_mufu_slot_'+i)]){
  assert(payrollLoc.includes("Var('"+source+"').Char.GetShortUIName"));
 }
 for(const [metric,operation,count] of [['payroll_balance_delta','Add_CFixedPoint(InGameTopbar.GetGoldBalance',4],['member_salary','Add_CFixedPoint(ValueBreakdown.GetFixedPointValue',1],['salary_total','Subtract_CFixedPoint(ValueBreakdown.GetFixedPointValue',1]]){
  const name='WJ_mufu_gui_'+metric,guard=one(values[name],'if');
  assert.equal(one(values[name],'value').value,'0');
  assert.equal(one(one(guard,'limit'),'exists').value,'scope:hd_gui_player');
  assert.equal(one(guard,'add').value,'scope:hd_gui_player.WJ_mufu_'+metric);
  assert.equal(hud.split(operation+", GuiScope.AddScope('hd_gui_player', GetPlayer.MakeScope).ScriptValue('"+name+"'))").length-1,count);
 }
}
{
 const o=owner(),m=member(1,o);
 delete o.vars.wj_mufu_slot_1;
 m.vars={};
 o.flags=['wj_mufu_monthly_running'];
 o.is_ai=false;
 r.run('WJ_mufu_attach_validated',o,{actor:o,recipient:m,mufu_role_1:true,current_date:0});
 assert.equal(lookupOpinion(o,m,memberOpinion),20,'new appointment applies immediately');
 assert.equal(lookupOpinion(m,o,ownerOpinion),30);
 assert.equal(lookupOpinion(o,m,ownerOpinion),undefined);
 assert.equal(lookupOpinion(m,o,memberOpinion),undefined);
 r.run('WJ_mufu_swap',o,{target:m},{DEST:2});
 assert.equal(lookupOpinion(o,m,memberOpinion),20);
 assert.equal(lookupOpinion(m,o,ownerOpinion),30);
 m.valid=false;
 r.run('WJ_mufu_monthly_member',m);
 assert.equal(lookupOpinion(o,m,memberOpinion),undefined,'invalid membership clears both directions');
 assert.equal(lookupOpinion(m,o,ownerOpinion),undefined);
}
// Changing the actual role chooses the new associated skill, not the owner's ability.
{
 const o=owner(),a=member(1,o),b=member(2,o);r.run('WJ_mufu_refresh_one',o);
 r.run('WJ_mufu_swap',o,{target:a},{DEST:2});near(a.WJ_mufu_member_salary,.5);near(b.WJ_mufu_member_salary,.3);
 assert.equal(o.modifiers.size,2);near(r.number(values.WJ_mufu_salary_total,o),.8);
 a.valid=false;r.run('WJ_mufu_monthly_member',a);near(a.gold,0);assert(!o.vars.wj_mufu_slot_2);
 assert(![...o.modifiers].some(id=>id.startsWith('WJ_mufu_2_')));
}
for(let role=1;role<=5;role++)for(const skill of [0,1,7,10,20,30,40,80]){
 const o=owner(),m=member(role,o);m[skills[role-1]]=skill;r.run('WJ_mufu_refresh_one',o);
 near(m.WJ_mufu_member_salary,.1+Math.min(40,skill)*.02);
 const id=`WJ_mufu_${role}_dynamic`;
 if(skill===0)assert(!o.modifiers.has(id));else near(o.applied[id][skills[role-1]],Math.min(40,skill)*.2);
}
const invite=defs('common/character_interactions/WJ_bizhao_request_interaction.txt').wj_request_bizhao_interaction;
const request=defs('common/character_interactions/WJ_office_roads_interactions.txt').wj_request_maocai_interaction;
const xiaolian=defs('common/character_interactions/WJ_office_roads_interactions.txt').wj_request_xiaolian_interaction;
assert.equal(one(one(invite,'ai_accept'),'base').value,'50');
// Both resource costs retain actor/recipient tier context; actual settlement uses the same keys.
for(const interaction of [invite,request,xiaolian]){
 const loc=one(interaction,'localization_values');
 for(const [key,value]of Object.entries({WJ_SUPPORT_PRESTIGE:'prestige_bribe_value',WJ_SUPPORT_GOLD:'wj_request_recommendation_gold_value',WJ_SUPPORT_INFLUENCE:'influence_bribe_value'}))assert.equal(one(loc,key).value,value);
}
for(const [actorTier,targetTier,gold]of [[3,4,250],[4,5,900],[6,1,12]]){
 const actor={vars:{},highest_held_title_tier:actorTier,gold,prestige:2000,influence:2000};
 const recipient={vars:{},highest_held_title_tier:targetTier,number_of_disciples:3,gold:0,prestige:0,influence:0};
 const scopes={actor,recipient,gift:true,prestige:true,influence:true,hook:false,offer_hook:false};
 const p=r.number(values.prestige_bribe_value,actor,scopes),f=r.number(values.influence_bribe_value,actor,scopes),g=r.number(values.wj_request_recommendation_gold_value,actor,scopes);
 r.run('WJ_mufu_settle_terms',actor,scopes);near(actor.gold,gold-g);near(recipient.gold,g);near(actor.prestige,2000-p);near(actor.influence,2000-f);
}
// GUI syntax, two columns, native callbacks, correct interaction-only scoping.
const gui=f=>parse(read(f).replace(/\btypes\s+\w+\s*\{/g,'types = {').replace(/\btype\s+(\w+)\s*=\s*\w+\s*\{/g,'$1 = {').replace(/\b(blockoverride|block)\s+"([^"]+)"\s*\{/g,'$1_$2 = {'));
const types=one(gui('gui/WJ_mufu_recruit_ui.gui'),'types');
const columns=one(one(types,'WJ_maocai_support_options'),'hbox').children.filter(n=>n.key==='vbox');
assert.equal(columns.length,2);assert(one(columns[0],'datamodel').value.includes('DataModelFirst'));assert(one(columns[1],'datamodel').value.includes('DataModelSkipFirst'));
for(const column of columns)assert.equal(one(column,'layoutpolicy_horizontal').value,'fixed');
const tile=one(types,'WJ_maocai_support_item');
// The same tile also has a mutually-exclusive impeachment-grade control;
// ordinary recommendation payments keep the original single native callback.
const ordinaryCheckbox=tile.children.find(n=>n.key==='button_checkbox'&&n.children.filter(x=>x.key==='onclick').length===1);
assert(ordinaryCheckbox);assert.equal(one(ordinaryCheckbox,'onclick').value,'"[OptionItem.OnClick]"');
assert.equal(one(one(tile,'text_multi'),'text').value,'"[OptionItem.GetName]"');
const xy=(node,key)=>one(node,key).children.map(n=>+n.key);
assert.deepEqual(xy(ordinaryCheckbox,'position'),[10,12]);
assert.deepEqual(xy(one(tile,'text_multi'),'position'),[44,0]);
assert.deepEqual(xy(one(tile,'text_multi'),'size'),[256,50]);
assert.equal(one(one(tile,'text_multi'),'autoresize').value,'no','variable label width must never move the checkbox');
for(const f of ['gui/interaction_confirmation.gui','gui/interaction_templates.gui','gui/WJ_mufu_window.gui'])gui(f);
const confirmation=read('gui/interaction_confirmation.gui');assert(confirmation.includes(`'(CVector2f)640,${350*1.25}', '(CVector2f)640,480'`));
assert.equal(confirmation.split("Localize('wj_request_xiaolian_interaction_send_name')").length-1,3,'both requests share height/options guards');
const templates=read('gui/interaction_templates.gui');
for(const pair of ["'(CVector2f)125,125', '(CVector2f)125,160'","'(CVector2f)125,140', '(CVector2f)145,175'"])
 assert.equal(templates.split(pair).length-1,2,'only the two maocai header portraits shrink; every other interaction keeps native dimensions');
assert.equal(templates.split("Localize('wj_request_xiaolian_interaction_send_name')").length-1,4,'xiaolian uses the same two header portraits');
const loc=read('localization/simp_chinese/gui/WJ_recruit_support_l_simp_chinese.yml');
for(const key of ['PRESTIGE','GOLD','INFLUENCE'])assert(loc.includes(`$WJ_SUPPORT_${key}|0$`));
assert(!read('gui/WJ_mufu_recruit_ui.gui').includes('WJ_bizhao_monthly_salary'));
for(let i=1;i<=5;i++)assert(loc.includes("GetRecipient.MakeScope.ScriptValue('WJ_mufu_salary_"+i+"')|2"),'recruitment pay reads candidate skill');
assert(!/WJ_mufu_passive_[1-5]:/.test(loc),'no fixed reward sentence bank');
// The screenshot's raw 160 is still the same score; only its misleading percent heading changes.
const a=runner({values,effects:{},triggers:{},primitives:{
 WJ_dd_order_jie_trigger:(c,s)=>s.jie,
 WJ_contract_sanjie_visible_trigger:()=>true,
 has_relation_friend:(c,s,n)=>c.friend===false?false:undefined,
}});
const jie=defs('common/scripted_modifiers/WJ_district_acceptance_modifiers.txt').WJ_dd_jie_acceptance_modifier;
function score(scopes){
 let sum=0;
 function add(block){for(const n of block.children){
  if(n.key==='base')sum+=+n.value;
  else if(n.key==='opinion_modifier')sum+=scopes.opinion*+one(n,'multiplier').value;
  else if(n.key==='WJ_dd_jie_acceptance_modifier')add(jie);
  else if(n.key==='modifier'&&a.check(n.children.filter(x=>!['add','desc'].includes(x.key)),scopes.actor,scopes))sum+=a.number(one(n,'add'),scopes.actor,scopes);
 }}
 add(one(invite,'ai_accept'));return sum;
}
const scopes={actor:{gold:300},recipient:{highest_held_title_tier:4,friend:false},opinion:80,jie:true,gift:true,prestige:true,influence:true,offer_hook:true,hook:false};
assert.equal(score(scopes),160);
assert.equal(score({...scopes,opinion:-80,jie:false,gift:false,prestige:false,influence:false,offer_hook:false}),-30);
const summary=read('localization/simp_chinese/replace/zz_WJ_mufu_acceptance_l_simp_chinese.yml');
assert(summary.includes(' ANSWER_SUM_MAYBE:0 "#T 接受概率：$VALUE|0/%$#!"'),'native VALUE must be substituted on its original key');
assert(!summary.includes('SelectLocalization'),'nested localization aliases lose the engine VALUE parameter');
assert(summary.includes('WJ_mufu_attitude_heading:0 "#T '),'preserve the Mufu attitude heading separately');
assert(confirmation.includes("'WJ_mufu_attitude_heading', 'WJ_name_empty'), CharacterInteractionConfirmationWindow.GetAnswerReason)"),'Mufu-only heading stays in the actual open UI; percentage and reasons still come from the native controller');
for(const modifier of one(invite,'ai_accept').children.filter(n=>n.key==='modifier')){
 const key=one(modifier,'desc').value;
 const line=(key==='WJ_mufu_rank_reason'?read('localization/simp_chinese/mechanisms/WJ_court_and_mufu_l_simp_chinese.yml'):loc).split(/\r?\n/).find(l=>l.trimStart().startsWith(key+':'));
 assert(line?.includes('$VALUE|=+0$'),key+' must display one signed native contribution');
}
assert(one(one(one(invite,'ai_accept'),'opinion_modifier'),'desc').value==='WJ_mufu_opinion_reason');
assert(read('localization/simp_chinese/mechanisms/WJ_military_and_districts_l_simp_chinese.yml').split(/\r?\n/).find(l=>l.includes('WJ_dd_jie_acceptance_reason:')).includes('$VALUE|=+0$'));
console.log('PASS recruitment_support: dynamic native-scale/legacy migration/salary lifecycle, actual cost bindings for both requests, +25% candidate height, fixed checkbox anchors, unchanged 160/-30 scores, signed linked reasons and isolated native probability header. Engine rendering not tested.');
