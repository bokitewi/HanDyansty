'use strict';
// Production description paths. Native scope/value evaluation is modeled; world mutations
// are recorded without execution. This does not assert CK3 text rendering or calendar behavior.
const assert=require('node:assert/strict');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=f=>byName(parse(read(f)));
const effects=Object.assign({},...['WJ_tingyi_removal','WJ_ty_justice','WJ_ty_official_matters','WJ_ty_military_matters','WJ_tianjia_royal','WJ_harem'].map(f=>defs('common/scripted_effects/'+f+'_effects.txt')));
effects.imprison_tyranny_effect=defs('common/scripted_effects/00_prison_effects.txt').imprison_tyranny_effect;
const common=defs('common/scripted_effects/WJ_tingyi_effects.txt');
for (const id of ['WJ_ty_opinion_preview_lines','WJ_ty_grant_gratitude','WJ_ty_grant_grievance']) effects[id]=common[id];
const guis=Object.assign({},...['WJ_gs','WJ_tingyi_removal','WJ_ty_justice','WJ_ty_official_matters','WJ_ty_military_matters'].map(f=>defs('common/scripted_guis/'+f+'_guis.txt')));
const removal=defs('common/scripted_triggers/WJ_tingyi_removal_triggers.txt');
const justice=defs('common/scripted_triggers/WJ_ty_justice_triggers.txt');
const triggers={...removal,...Object.fromEntries(['WJ_ty_penalty_artifact','WJ_ty_pardon_adultery_crime','WJ_ty_pardon_heavy_case','WJ_ty_pardon_heavy_traits'].map(k=>[k,justice[k]]))};
const allTrace=[];let r;
const iter=(n,c,s,p,items)=>{for(const item of items||[]){const previous=s.prev;s.prev=c;if(r.check(n.children.find(x=>x.key==='limit')?.children||[],item,s,p))r.execute(n.children.filter(x=>!['limit','variable'].includes(x.key)),item,s,p);s.prev=previous;}return true;};
r=runner({effects,triggers,readOnly:true,values:{imprisonment_tyranny_gain:20,miniscule_legitimacy_loss:-20},primitives:{
 always:(c,s,n)=>n.value==='yes',
 WJ_ty_amnesty_check_authorities:()=>false, // no additional cases at the fixture's courts
 WJ_ty_penalty_ready:c=>c.allowed!==false,WJ_ty_royal_ready:c=>c.allowed!==false,
 WJ_ty_memorial_in_realm:c=>c.inRealm!==false,
 WJ_kaoke_eligible_trigger:c=>c.local===true,WJ_rf_has_fief:(c,s,n)=>!!c.fief===(n.value==='yes'),
 WJ_ty_court_position_employed:()=>false,
 WJ_has_entry_road_trigger:(c,s,n)=>!!c.entry===(n.value==='yes'),
 has_council_position:()=>false,
 has_realm_law:(c,s,n)=>(c.laws||[]).includes(n.value),
 has_trait:(c,s,n)=>(c.traits||[]).includes(n.value),
 has_character_modifier:(c,s,n)=>(c.modifiers||[]).includes(n.value),
 has_doctrine_parameter:(c,s,n)=>(c.params||[]).includes(n.value),
 is_courtier_of:(c,s,n,p)=>c.court_owner===r.resolve(n.value,c,s,p),
 is_vassal_or_below_of:(c,s,n,p)=>c.top_liege===r.resolve(n.value,c,s,p),
 has_imprisonment_reason:(c,s,n,p)=>(c.reasons||[]).includes(r.resolve(n.value,c,s,p)),
 has_banish_reason:(c,s,n,p)=>(c.banishReasons||[]).includes(r.resolve(n.value,c,s,p)),
 is_at_war_with:()=>false,
 has_subject_contract_group:(c,s,n)=>n.value==='celestial_vassal',
 is_target_in_variable_list:(c,s,n,p)=>(c.lists?.[one(n,'name').value]||[]).includes(r.resolve(one(n,'target').value,c,s,p)),
},onEffect(n,c,s,p){
 if(['every_held_title','every_character_artifact','every_vassal_or_below'].includes(n.key))return iter(n,c,s,p,c[n.key==='every_held_title'?'titles':n.key==='every_character_artifact'?'artifacts':'vassals']);
 if(n.key==='every_in_list')return iter(n,c,s,p,c.lists?.[one(n,'variable').value]);
 const entry={effect:n.key,who:c,scopes:{...s}};
 if(['add_gold','add_treasury','add_legitimacy','add_stress','add_prestige','change_influence','add_tyranny','add_prestige_level'].includes(n.key))entry.amount=r.number(n,c,s,p);
 if(['add_trait','remove_trait','remove_character_modifier'].includes(n.key)){entry.value=n.value;if(n.key==='remove_trait'&&!c.traits?.includes(n.value))return true;}
 if(n.key==='custom_tooltip')entry.text=n.value;
 if(n.key==='add_character_modifier')entry.value=one(n,'modifier').value;
 if(n.key==='vassal_contract_set_obligation_level')entry.level=Number(one(n,'level').value);
 const native=['custom_tooltip','add_gold','add_treasury','add_legitimacy','add_stress','add_prestige','change_influence','add_tyranny','add_prestige_level','add_trait','remove_trait','add_opinion','add_character_modifier','remove_character_modifier','create_character_memory','clear_variable_list','remove_list_variable','add_to_variable_list','set_owner','release_from_prison','add_truce_both_ways','create_title_and_vassal_change','becomes_independent','resolve_title_and_vassal_change','create_landless_adventurer_title_effect','tgp_step_down_title_recipient_tooltip_effect','WJ_trial_retire_local_offices_effect','WJ_cx_abolish','end_diarchy','add_realm_law_skip_effects','WJ_grant_road_xiaolian_effect','divorce_effect','make_concubine','marry','vassal_contract_set_obligation_level'];
 if(native.includes(n.key)){allTrace.push(entry);return true;}
}});
function world(topic,tier=1){
 const globals={};
 const char=name=>Object.assign(Object.create(globals),{name,vars:{},lists:{},titles:[],traits:[],modifiers:[],vassals:[],artifacts:[],is_alive:true,is_imprisoned:false,is_ai:false,is_female:false,is_landless_adventurer:false,is_landed:false,gold:240,treasury:100,has_legitimacy:true,local:false,entry:false});
 const king=char('king'),target=char('target'),operator=char('operator'),justice=char('justice'),oldwife=char('oldwife');
 const crown=Object.assign(Object.create(globals),{holder:king,vars:{},lists:{}});globals['title:h_china']=crown;globals['title:e_minister_of_justice']={holder:justice};
 king.titles=[crown];king.primary_title=crown;king.diarch=operator;king.primary_spouse=oldwife;
 const faith={params:['adultery_male_crime','deviancy_illegal','homosexuality_illegal','witchcraft_illegal']};
 for(const c of [king,target,operator,justice,oldwife]){c.top_liege=king;c.faith=faith;}
 const title=(name,tier=2)=>{const t=Object.assign(Object.create(globals),{name,tier,holder:target,vars:{},lists:{},is_landless_type_title:false,is_noble_family_title:false,tgp_is_minister_title:false});target.titles.push(t);return t;};
 function draft(c=operator){Object.assign(c.vars,{wj_ty_topic:topic,wj_ty_tier:tier,wj_ty_target:target,wj_ty_emperor:king,wj_ty_proposer:c,wj_ty_dismiss_kind:2});return c;}
 draft();return{king,target,operator,justice,oldwife,crown,title,draft,char,globals};
}
function render(gui,w,actor=w.operator){allTrace.length=0;const scope={root:actor};r.execute(one(guis[gui],'effect').children,actor,scope);return[...allTrace];}
const has=(rows,effect,predicate=()=>true)=>rows.some(x=>x.effect===effect&&predicate(x));
for(const role of ['king','operator']){
 const w=world(4),t=w.title('county');w.target.local=true;const actor=w[role];w.draft(actor);const before=w.target.titles.slice();const rows=render('WJ_ty_gui_removal_result',w,actor);
 assert(has(rows,'custom_tooltip',x=>x.text==='WJ_ty_preview_office_loss'&&x.scopes.wj_ty_preview_title===t&&x.scopes.wj_ty_target===w.target));
 assert(has(rows,'tgp_step_down_title_recipient_tooltip_effect',x=>x.who===w.target));assert.deepEqual(w.target.titles,before);
}
{
 const w=world(15),a={vars:{},artifact_owner:w.target},protectedItem={vars:{artifact_prevent_transfer:1},artifact_owner:w.target};w.target.artifacts=[a,protectedItem];
 const rows=render('WJ_ty_gui_penalty_preview',w);assert(has(rows,'add_gold',x=>x.who===w.target&&x.amount===-240));assert(has(rows,'add_treasury',x=>x.who===w.king&&x.amount===240));assert.equal(rows.filter(x=>x.effect==='set_owner').length,1);assert.equal(a.artifact_owner,w.target);assert.equal(w.target.gold,240);assert.equal(w.king.treasury,100);
 w.target.gold=-10;assert(!has(render('WJ_ty_gui_penalty_preview',w),'add_gold'),'Debt is not seized');
}
{
 const w=world(14),t=w.title('local'),family=w.title('family');family.is_noble_family_title=true;const rows=render('WJ_ty_gui_penalty_preview',w);
 assert(has(rows,'custom_tooltip',x=>x.text==='WJ_ty_preview_office_loss'&&x.scopes.wj_ty_preview_title===t));assert(!has(rows,'custom_tooltip',x=>x.scopes.wj_ty_preview_title===family&&x.text==='WJ_ty_preview_office_loss'));
 assert(has(rows,'add_character_modifier',x=>x.value==='WJ_ty_disbarred_modifier'));
}
{
 const w=world(16),family=w.title('family');family.is_noble_family_title=true;
 const rows=render('WJ_ty_gui_penalty_preview',w);assert(!w.target.is_landless_adventurer);assert(has(rows,'custom_tooltip',x=>x.text==='WJ_ty_preview_exile_evicted'));assert(has(rows,'custom_tooltip',x=>x.text==='WJ_ty_preview_exile_family_title'&&x.scopes.wj_ty_preview_title===family));
}
for(const tier of [1,2,3]){
 const w=world(21,tier);Object.assign(w.target.vars,{wj_ty_charge_1:100,wj_ty_charge_6:100});w.target.traits=['witch','murderer'];
 if(tier<3){
  const blocked=render('WJ_ty_gui_pardon_preview',w);
  assert(has(blocked,'custom_tooltip',x=>x.text==='WJ_ty_pardon_no_heavy_tt'));
  assert(!has(blocked,'remove_trait'));
  delete w.target.vars.wj_ty_charge_6;
  w.target.traits=['witch'];
 }
 const before=w.target.traits.slice();
 const rows=render('WJ_ty_gui_pardon_preview',w);assert(has(rows,'custom_tooltip',x=>x.text==='WJ_ty_preview_clear_charge_1'));assert.equal(has(rows,'custom_tooltip',x=>x.text==='WJ_ty_preview_clear_charge_6'),tier===3);
 assert.equal(has(rows,'remove_trait',x=>x.value==='witch'),tier>=2);assert.equal(has(rows,'remove_trait',x=>x.value==='murderer'),tier===3);assert.deepEqual(w.target.traits,before);assert.equal(w.target.vars.wj_ty_charge_1,100);
 assert(!has(rows,'custom_tooltip',x=>x.text==='WJ_ty_preview_pardon_custody'));w.target.is_imprisoned=true;assert(has(render('WJ_ty_gui_pardon_preview',w),'custom_tooltip',x=>x.text==='WJ_ty_preview_pardon_custody'));
}
{
 const w=world(9);w.target.modifiers=['WJ_ty_disbarred_modifier'];let rows=render('WJ_ty_gui_restore_preview',w);assert(has(rows,'remove_character_modifier',x=>x.value==='WJ_ty_disbarred_modifier'));assert(has(rows,'WJ_grant_road_xiaolian_effect',x=>x.who===w.target));
 w.target.entry=true;rows=render('WJ_ty_gui_restore_preview',w);assert(!has(rows,'WJ_grant_road_xiaolian_effect'));assert(has(rows,'custom_tooltip',x=>x.text==='WJ_ty_preview_entry_retained'));
}
for(const action of [1,2,3,4]){
 const w=world(13,action);w.target.traits=action===2?['SanGong_Taizi']:action===4?['SanGong_GongWei_1']:[];
 const rows=render('WJ_ty_gui_royal_preview',w);const kind=action%2?'add_trait':'remove_trait',trait=action<=2?'SanGong_Taizi':'SanGong_GongWei_1';assert(has(rows,kind,x=>x.who===w.target&&x.value===trait),'Royal action '+action+' must display its real identity change');
 assert(has(rows,'add_legitimacy',x=>x.who===w.king&&x.amount===({1:200,2:-100,3:150,4:-300})[action]));assert.equal(w.king.vars.WJ_royal_heir,undefined);assert.equal(w.king.vars.wj_ty_royal_authorized_action,undefined);
 if(action===2)assert(has(rows,'add_stress',x=>x.who===w.target&&x.amount===150));
}
{
 const w=world(6,3),core=w.title('core',4),memberTitle=w.title('member',4),member=w.char('member');memberTitle.holder=member;w.operator.vars.wj_ty_dd_head_title=core;w.target.primary_title=w.title('other',4);core.vars.wj_dd_last_holder=w.target;w.target.vars.wj_dd_held_core=core;memberTitle.vars.wj_dd_core=core;core.lists.wj_dd_members=[memberTitle];w.target['vassal_contract_obligation_level:WJ_sanjie']=3;
 const rows=render('WJ_ty_gui_dissolve_preview',w);assert(has(rows,'custom_tooltip',x=>x.text==='WJ_ty_preview_district_head'&&x.scopes.wj_ty_preview_member===w.target));assert(has(rows,'custom_tooltip',x=>x.text==='WJ_ty_preview_district_member'&&x.scopes.wj_ty_preview_member===member));assert(has(rows,'vassal_contract_set_obligation_level',x=>x.level===0));assert.equal(memberTitle.vars.wj_dd_core,core);
}
{
 const w=world(11);let rows=render('WJ_ty_gui_arrest_preview',w);assert(has(rows,'add_tyranny',x=>x.who===w.justice&&x.amount===20));
 w.justice.reasons=[w.target];rows=render('WJ_ty_gui_arrest_preview',w);assert(!has(rows,'add_tyranny'));assert(has(rows,'custom_tooltip',x=>x.text==='IS_ALLOWED_TO_IMPRISON_DESC'));
 w.target.is_imprisoned=true;rows=render('WJ_ty_gui_arrest_preview',w);assert(!has(rows,'add_tyranny'));assert(has(rows,'custom_tooltip',x=>x.text==='WJ_gs_arrest_already'));
}
{
 const w=world(17),rows=render('WJ_ty_gui_depose_relation_preview',w);assert(has(rows,'custom_tooltip',x=>x.text==='WJ_ty_preview_depose_puppet'&&x.scopes.wj_ty_preview_regent===w.operator));
}
{
 const w=world(4),office={holder:w.target,vars:{},lists:{}};w.globals['title:e_WJ_minister_cheng_xiang']=office;w.target.titles=[office];w.operator.vars.wj_ty_dismiss_kind=3;w.king.laws=['WJ_grand_chengxiang_law'];w.king.diarch=w.target;
 const rows=render('WJ_ty_gui_removal_result',w);assert(has(rows,'WJ_cx_abolish',x=>x.who===w.target));assert(has(rows,'end_diarchy',x=>x.who===w.king));assert(has(rows,'add_realm_law_skip_effects',x=>x.who===w.king));assert.deepEqual(w.king.laws,['WJ_grand_chengxiang_law']);
}
// One departure row names the actual departing holder, including an appointment
// preview whose main target is the incoming nominee. Actual release qualification
// and callbacks remain covered by tingyi_removals/appointments.
{
 const w=world(4),office=w.title('taipu');w.globals['title:e_minister_of_rites']=office;
 const rows=[],scope={root:w.operator,wj_ty_operator:w.operator,wj_ty_emperor:w.king,wj_ty_target:w.operator};
 const departure=runner({effects:{...effects,...defs('common/scripted_effects/WJ_tingyi_appointment_effects.txt')},readOnly:true,primitives:{
  WJ_ty_appointment_dismiss_council:c=>c===w.target&&c.qualified!==false,
  has_title:(c,s,n,p)=>c.titles.includes(departure.resolve(n.value,c,s,p)),
 },onEffect(n,c,s){if(n.key.startsWith('title:'))return false;assert.equal(n.key,'custom_tooltip','Native mutations must not leak into the departure preview');rows.push({key:n.value,holder:s.wj_ty_departing_minister,title:s.wj_ty_preview_title});return true;}});
 departure.run('WJ_ty_appointment_release_ministry',w.target,scope,{TITLE:'e_minister_of_rites',POSITION:'councillor_court_chaplain'});
 assert.deepEqual(rows,[{key:'WJ_ty_preview_ministry_departure',holder:w.target,title:office}]);
 assert.equal(office.holder,w.target);assert(w.target.titles.includes(office));
 w.target.qualified=false;rows.length=0;
 departure.run('WJ_ty_appointment_release_ministry',w.target,scope,{TITLE:'e_minister_of_rites',POSITION:'councillor_court_chaplain'});assert.equal(rows.length,0);
}
{
 const preview=defs('common/customizable_localization/WJ_tingyi_tooltips.txt').WJ_ty_appointment_result_preview;
 const select=vars=>one(preview.children.filter(row=>row.key==='text').find(row=>{
  const predicate=row.children.find(n=>n.key==='trigger');
  return !predicate||r.check(predicate.children,{vars},{});
 }),'localization_key').value;
 const other={wj_ty_office:1,wj_ty_appointment_ty38:1,wj_ty_emperor:{is_ai:false}};
 for (const [filed,expected] of [
  [{wj_ty_office:8},'WJ_ty_court_appointment_summary'],
  [{wj_ty_office:6,wj_ty_appointment_destination_task:{}},'WJ_ty_appointment_fill_preview'],
  [{wj_ty_office:2,wj_ty_appointment_source_task:{},wj_ty_appointment_destination_task:{}},'WJ_ty_appointment_transfer_preview']
 ]) assert.equal(select({...other,wj_gs_view:{vars:filed}}),expected);
 assert.equal(select({wj_ty_office:1,wj_ty_appointment_ty38:1,wj_ty_emperor:{is_ai:false}}),'WJ_ty_chancellor_summary');
 assert.equal(select({wj_ty_office:1,wj_ty_appointment_ty38:1,wj_ty_emperor:{is_ai:true}}),'WJ_ty_chancellor_summary');
 assert.equal(select({wj_ty_office:2,wj_ty_emperor:{is_ai:false}}),'WJ_ty_transfer_summary');
 const loc=read('localization/simp_chinese/WJ_tingyi_l_simp_chinese.yml');
 assert.match(loc,/WJ_ty_chancellor_summary:.*至少四级/);
 assert.doesNotMatch(loc,/WJ_ty_chancellor_player_crown_summary:/);
}
// Trigger the same removal preview for a viewer who is drafting an unrelated appointment.
{
 const w=world(4),reader=w.king;
 const first=w.title('commandery',3),second=w.title('county',2);
 const matter=Object.assign(Object.create(w.globals),{vars:{...w.operator.vars},story_owner:w.operator});
 Object.assign(reader.vars,{wj_gs_view:matter,wj_ty_target:w.oldwife,wj_ty_topic:3,wj_ty_office:1});
 const rows=render('WJ_gs_consequences',w,reader);
 assert.deepEqual(rows.filter(x=>x.text==='WJ_ty_preview_office_loss').map(x=>x.scopes.wj_ty_preview_title),[first,second]);
 assert(has(rows,'tgp_step_down_title_recipient_tooltip_effect',x=>x.who===w.target));
 assert.equal(reader.vars.wj_ty_target,w.oldwife);
 assert.deepEqual(w.target.titles,[first,second]);
 for(const office of [6,8]){
  Object.assign(matter.vars,{wj_ty_topic:3,wj_ty_office:office,wj_ty_appointment_mode:1});
  const result=render('WJ_gs_consequences',w,reader);
  assert(has(result,'add_opinion',x=>x.who===w.target&&x.scopes.wj_ty_gratitude_patron===w.operator));
  assert(!has(result,'add_opinion',x=>x.who===w.oldwife));
 }
}
// Accidental Execute of every new/changed description GUI must have no world effects.
const normal=runner({effects,triggers,values:{},onEffect(){throw Error('Display-only Execute attempted world write');}});
for(const gui of ['WJ_gs_consequences','WJ_ty_gui_removal_result','WJ_ty_gui_penalty_preview','WJ_ty_gui_royal_preview','WJ_ty_gui_restore_preview','WJ_ty_gui_pardon_preview','WJ_ty_gui_arrest_preview','WJ_ty_gui_dissolve_preview','WJ_ty_gui_depose_relation_preview']){const w=world(4);normal.execute(one(guis[gui],'effect').children,w.operator,{root:w.operator});}
console.log('PASS production consequence projection: correct removal target, confiscation+240 without writes, protected assets, disbarment titles, exile before adventurer creation, all pardon tiers, entry retention, royal four outcomes/authority isolation, district members/contracts, native arrest costs and deposer relation.');
console.log('Native effect printing, tooltip links, scrolling and actual engine callbacks remain in-game checks.');
