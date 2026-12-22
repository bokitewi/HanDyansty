'use strict';
const docket=require('./helpers/tingyi_docket');
// node tests/tingyi_new_matters.cjs — production AST; native law/title/contract APIs are fixture boundaries.
const assert=require('node:assert/strict'),fs=require('node:fs');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=p=>byName(parse(read(p))),merge=(folder,...names)=>Object.assign({},...names.map(n=>defs('common/'+folder+'/'+n+'.txt')));
const effects=merge('scripted_effects','WJ_ty_law_matters_effects','WJ_ty_military_matters_effects','WJ_ty_new_matters_ai_effects','WJ_district_effects','WJ_zhongwai_effects');
effects.WJ_pq_succeeded=defs('common/scripted_effects/WJ_pq_effects.txt').WJ_pq_succeeded;
effects.WJ_ty_note_recent=defs('common/scripted_effects/WJ_tingyi_effects.txt').WJ_ty_note_recent;
effects.WJ_ty_send_case_result=defs('common/scripted_effects/WJ_tingyi_memorial_effects.txt').WJ_ty_send_case_result;
for(const key of ['WJ_ty_commit','WJ_ty_finish_case','WJ_ty_return_idle','WJ_ty_leave_law','WJ_ty_law_record_success'])effects[key]=defs('common/scripted_effects/WJ_tingyi_effects.txt')[key];
Object.assign(effects,...['WJ_ty_peerage_land_effects','WJ_tingyi_appointment_effects','WJ_tingyi_removal_effects'].map(n=>defs('common/scripted_effects/'+n+'.txt')));
effects.WJ_ty_grant_gratitude=byName(parse(read('common/scripted_effects/WJ_tingyi_effects.txt'))).WJ_ty_grant_gratitude;
effects.WJ_ty_grant_grievance=byName(parse(read('common/scripted_effects/WJ_tingyi_effects.txt'))).WJ_ty_grant_grievance;
const triggers=merge('scripted_triggers','WJ_ty_law_matters_triggers','WJ_ty_military_matters_triggers','WJ_ty_peerage_land_triggers','WJ_district_triggers','WJ_zhongwai_triggers');
triggers.WJ_ty_execute_valid=defs('common/scripted_triggers/WJ_tingyi_triggers.txt').WJ_ty_execute_valid;
Object.assign(triggers,defs('common/scripted_triggers/WJ_qin_succession_triggers.txt'));
const courtTriggers=defs('common/scripted_triggers/WJ_tingyi_triggers.txt');
for (const key of ['WJ_ty_no_selected_target','WJ_ty_manager_seat_filled']) triggers[key]=courtTriggers[key];
triggers.WJ_inner_emperor_trigger=defs('common/scripted_triggers/WJ_inner_court_triggers.txt').WJ_inner_emperor_trigger;
const values=merge('script_values','WJ_ty_law_matters_values','WJ_ty_new_matters_values');
Object.assign(values,defs('E:/SteamLibrary/steamapps/common/Crusader Kings III/game/common/script_values/00_law_values.txt'));
const guis=merge('scripted_guis','WJ_ty_law_matters_guis','WJ_ty_military_matters_guis');
const memorial=defs('common/scripted_triggers/WJ_tingyi_memorial_triggers.txt');
const laws=Object.assign({},...['00_realm_laws','00_succession_laws','02_admininistrative_laws','WJ_grand_secretariat_laws','zz_hd_yizu_policy_laws','zz_hd_tax_laws','zz_hd_guanshang_laws','zz_hd_land_laws'].map(n=>defs('common/laws/'+n+'.txt')));
values.WJ_ty_total=c=>c.score;values.WJ_ty_threshold=c=>c.threshold;
const rankNames=Object.fromEntries([...read('common/scripted_effects/WJ_military_rank_workflow.txt').matchAll(/var:WJ_mr_choice = (\d+) \} add_trait = WJ_mr_jiangjun_(\w+)/g)].filter(([,id])=>+id<=48||+id===283).map(([,id,name])=>[id,name]));
assert.equal(Object.keys(rankNames).length,49);
assert.deepEqual(effects.WJ_ty_dd_ranks.children.map(n=>[one(n,'ID').value,one(n,'NAME').value]),Object.entries(rankNames));
// CK3 rejects a supplied but unused macro argument before any candidate can be displayed.
const rankEffects=read('common/scripted_effects/WJ_ty_military_matters_effects.txt');
for(const [,handler] of rankEffects.matchAll(/RANK_EFFECT = (WJ_ty_dd_\w+)/g)){
 const body=rankEffects.split('\n'+handler+' = {')[1].split('\n}')[0];
 assert.deepEqual([...new Set(body.match(/\$\w+\$/g))].sort(),['$ID$','$NAME$'],handler);
}
const grantEvents=read('events/WJ_military_rank_events.txt');
for(const name of Object.values(rankNames)){
 const trait='WJ_mr_jiangjun_'+name;
 assert(grantEvents.includes('name = trait_'+trait+' trigger = { WJ_mr_event_valid = yes scope:WJ_mr_target = { '+trait+'_available = yes'),name);
}
for(const name of Object.values(rankNames))values['trait:WJ_mr_jiangjun_'+name]='trait:WJ_mr_jiangjun_'+name;
const rankTrait=id=>'WJ_mr_jiangjun_'+rankNames[id];
const rankDefs=defs('common/scripted_triggers/WJ_military_rank_names.txt');
for(const name of Object.values(rankNames))for(const suffix of ['available','eligible']){
 const key='WJ_mr_jiangjun_'+name+'_'+suffix;triggers[key]=rankDefs[key];
}
// Si Li is a military contract. Even when all exclusive ranks are taken, the five repeatable ranks remain.
{
 const court=defs('common/scripted_triggers/WJ_contract_privilege_triggers.txt');
 const available=runner({triggers:{...rankDefs,WJ_contract_sanjie_visible_trigger:court.WJ_contract_sanjie_visible_trigger,
  WJ_mr_rank_unoccupied:null},primitives:{
  WJ_contract_local_official_trigger:()=>true,vassal_contract_has_flag:(c,s,n)=>n.value===c.contract,
  custom_description:(c,s,n)=>available.check(n.children.filter(x=>x.key!=='text'),c,s),
  WJ_mr_starting_eligible:()=>false,has_character_flag:()=>false,
  geographical_region:()=>false,WJ_mr_rank_unoccupied:()=>false
 }});
 const governor={contract:'WJ_celestial_province_sili',primary_title:{tier:4},capital_county:{title_province:{}},vars:{}};
 const choices=()=>Object.values(rankNames).filter(k=>available.check(rankDefs['WJ_mr_jiangjun_'+k+'_available'].children,governor));
 assert.equal(choices().length,5);
 governor.primary_title.tier=3;assert.deepEqual(choices(),[]);
}
values.WJ_mr_current_rank=c=>c.traits.some(t=>t==='WJ_mr_jiangjun_zhengdong'||Object.keys(rankNames).some(id=>rankTrait(id)===t))?5:0;
let r;
const primitives={
 WJ_ty_draft_valid:(c,s)=>r.check(triggers[c.vars.wj_ty_topic===8?'WJ_ty_law_ready':'WJ_ty_military_ready'].children,c,s),
 has_relation_rival:(c,s,n,p)=>(c.rivals||[]).includes(r.resolve(n.value,c,s,p)),
 opinion:(c,s,n,p)=>{const target=r.resolve(one(n,'target').value,c,s,p),v=one(n,'value');return cmp(c.opinions?.get(target)||0,v.op,r.number(v,c,s,p));},
 has_variable_list:(c,s,n)=>Object.hasOwn(c.lists,n.value),
 any_in_list:(c,s,n,p)=>(c.lists?.[one(n,'variable').value]||[]).some(item=>r.check(n.children.filter(x=>x.key!=='variable'),item,{...s,prev:c},p)),
 is_target_in_variable_list:(c,s,n,p)=>(c.lists[one(n,'name').value]||[]).includes(r.resolve(one(n,'target').value,c,s,p)),
 WJ_ty_session:(c,s)=>c.checkMemorialSession
  ?r.check((c.is_ai?triggers.WJ_ty_new_ai_session:memorial.WJ_ty_memorial_session).children,c,s)
  :c.session===true||!!c.vars.wj_gs_resolving,
 WJ_ty_memorial_can_open:c=>c.publicEligible===true,WJ_ty_roster_current:c=>c.current!==false,
 WJ_ty_actual_seat:c=>c.seated===true,WJ_ty_can_open:c=>!c.is_ai&&c.seated,
 WJ_ty_memorial_in_realm:(c,s)=>c.top_liege===s.wj_ty_emperor,
 has_realm_law:(c,s,n)=>c.laws.has(n.value),
 WJ_cr_crowned_king:(c,s,n)=>Boolean(c.vars.wj_cr_independent_king)===(n.value==='yes'),
 can_afford_enact_treasury_budget_costs:c=>c.prestige>=200,
 is_vassal_of:(c,s,n,p)=>c.liege===r.resolve(n.value,c,s,p),
 has_subject_contract_group:(c,s,n)=>c.groups.includes(n.value),
 has_trait:(c,s,n)=>c.traits.includes(n.value),
 'vassal_contract_obligation_level:WJ_huangyue':(c,s,n,p)=>cmp(c.levels.WJ_huangyue||0,n.op,r.number(n,c,s,p)),
 'vassal_contract_obligation_level:WJ_sanjie':(c,s,n,p)=>cmp(c.levels.WJ_sanjie||0,n.op,r.number(n,c,s,p)),
 WJ_contract_local_official_trigger:c=>c.local===true,WJ_contract_sanjie_visible_trigger:c=>c.local===true,
 WJ_contract_kaifu_eligible_trigger:c=>c.local&&c.primary_title?.tier===4&&values.WJ_mr_current_rank(c)>=5,
 WJ_mr_rank_unoccupied:(c,s,n)=>c.busy!==one(n,'TRAIT').value,
 geographical_region:(c,s,n)=>!c.region||c.region===n.value,
 WJ_mr_eligible:c=>c.local&&!c.ineligible,
 'vassal_contract_obligation_level:WJ_kaifu':(c,s,n,p)=>cmp(c.levels.WJ_kaifu||0,n.op,r.number(n,c,s,p)),
 any_de_jure_county:(c,s,n,p)=>(c.counties||[]).some(x=>r.check(n.children,x,s,p)),
 any_neighboring_county:(c,s,n,p)=>(c.neighbors||[]).some(x=>r.check(n.children,x,s,p)),
 any_vassal_or_below:(c,s,n,p)=>{
  const count=n.children.find(x=>x.key==='count'),conditions=n.children.filter(x=>x.key!=='count');
  const matches=x=>r.check(conditions,x,{...s,prev:c},p);
  return count?cmp((c.vassals||[]).filter(matches).length,count.op,Number(count.value)):(c.vassals||[]).some(matches);
 },
 any_direct_de_jure_vassal_title:(c,s,n,p)=>{
  const count=n.children.find(x=>x.key==='count');const found=(c.children||[]).filter(x=>r.check(n.children.filter(x=>x.key!=='count'),x,{...s,prev:c},p)).length;
  return count?cmp(found,count.op,Number(count.value)):found>0;
 },
 WJ_ty_manager_ready:c=>c.manager,
 always:(c,s,n)=>n.value==='yes',
 is_diarch_valid_trigger:c=>c.is_diarch_valid!==false,
};
function cmp(a,op,b){return {'=':a===b,'>':a>b,'<':a<b,'>=':a>=b,'<=':a<=b}[op]}
Object.assign(triggers,defs('common/scripted_triggers/WJ_ty_support_triggers.txt'));
r=runner({effects,triggers,values,primitives,onEffect(n,c,s,p){
 if(n.key==='WJ_mr_apply_selected_rank'){c.granted=c.vars.WJ_mr_choice;c.traits=[rankTrait(c.granted)];return true;}
 if(n.key==='WJ_mr_close_failed_request'){c.expired=c.vars.WJ_mr_serial;delete c.vars.WJ_mr_asker;return true;}
 if(n.key==='vassal_contract_set_obligation_level'&&c.rejectContract===one(n,'type').value)return true;
 if(n.key==='remove_list_variable'){
  const list=one(n,'name').value,item=r.resolve(one(n,'target').value,c,s,p);
  c.lists[list]=(c.lists[list]||[]).filter(x=>x!==item);return true;
 }
 if(n.key==='every_in_list'&&n.children.some(x=>x.key==='variable')){
  for(const item of [...(c.lists[one(n,'variable').value]||[])])r.execute(n.children.filter(x=>x.key!=='variable'),item,{...s,prev:c},p);
  return true;
 }
 if(n.key==='random_in_list'&&one(n,'variable').value==='wj_ty_dd_choices'){
  const valid=c.lists.wj_ty_dd_choices;
  assert.deepEqual(valid,Object.values(rankNames).map(name=>'trait:WJ_mr_jiangjun_'+name));
  s[one(n,'save_scope_as').value]=valid[0];return true;
 }
 if(n.key==='WJ_gs_file'){docket.file(r,c,s);return true;}
 if(n.key==='WJ_dd_atlas_changed'){s.atlasChanges=(s.atlasChanges||0)+1;return true;}
 // The native memory creation API is outside this law/budget integration fixture.
 if(n.key==='create_character_memory'){(c.memoryCalls||=[]).push(n);return true;}
 if(n.key.startsWith('WJ_life_')){(c.memoryCalls||=[]).push(n);return true;}

 if(n.key==='add_opinion'){(c.gratitude||=new Map()).set(r.resolve(one(n,'target').value,c,s,p),{modifier:one(n,'modifier').value,years:r.number(one(n,'years'),c,s,p)});return true;}

 // Native candidate enumeration and support availability are explicit fixture boundaries.
 if(n.key==='random_vassal_or_below'){const target=(c.vassals||[]).find(x=>r.check(one(n,'limit').children,x,{...s,prev:c},p));if(target){const previous=s.prev;s.prev=c;try{r.execute(n.children.filter(x=>x.key!=='limit'),target,s,p);}finally{s.prev=previous;}}return true;}
 if(['WJ_ty_reward_ai_lobby_seat','WJ_ty_ai_lobby_begin','WJ_ty_ai_lobby_commit'].includes(n.key))return true;
 if(n.key==='WJ_ty_reward_capture_votes'){
  Object.assign(s,{wj_ty_manager_allowed:c.manager?1:0,wj_ty_final_score:c.score,wj_ty_final_threshold:c.threshold});return true;
 }
 if(n.key==='WJ_ty_close'){c.session=false;for(const k of Object.keys(c.vars))if(k.startsWith('wj_ty_')&&!k.endsWith('_cooldown'))delete c.vars[k];return true;}
 if(n.key==='WJ_ty_invalidate'){delete c.vars.wj_ty_confirmed;return true;}
 if(n.key==='WJ_ty_clear_reward_hooks')return true;
 if(n.key==='clear_variable_list'){delete c.lists[n.value];return true;}
 if(n.key==='WJ_mt_clear_draft')return true;
 if(n.key==='WJ_ty_mem_payment_toast'){(c.toasts||=[]).push(n.key);return true;}
 if(n.key==='every_player'){
  for(const who of s.wj_ty_emperor.players)if(r.check(one(n,'limit').children,who,s,p))r.execute(n.children.filter(x=>x.key!=='limit'),who,{...s,prev:c},p);return true;
 }
 if(n.key==='send_interface_message'){const first=one(n,'desc').children?.find(x=>x.key==='first_valid'),chosen=first?.children.find(x=>x.key==='desc'||(x.key==='triggered_desc'&&r.check(one(x,'trigger').children,c,s,p)));c.messages.push({result:p.RESULT,title:one(n,'title').value,author:s.wj_ty_proposer,choice:s.wj_ty_law_notice_id,request:chosen?.key==='desc'?chosen.value:chosen&&one(chosen,'desc').value});return true;}
 if(n.key==='send_interface_toast'){c.toasts.push(one(n,'title').value);return true;}
 if(n.key==='add_realm_law'){
  if(c.rejectLaw===n.value)return true; // Native failure boundary: a passed vote is not proof of execution.
  const group=one(laws[n.value],'law_group_type').value;
  for(const old of [...c.laws])if(laws[old]&&one(laws[old],'law_group_type').value===group)c.laws.delete(old);
  c.laws.add(n.value);c.nativeLaws.push(n.value);
 // Model the existing on_pass handoff. The production result gate must reject a failed handoff.
 if(n.value==='WJ_grand_chengxiang_law')c.diarch=c['title:e_WJ_minister_cheng_xiang'].holder;
  const cost=laws[n.value].children.find(x=>x.key==='pass_cost');if(cost)for(const f of cost.children)c[f.key]-=r.number(f,c,s,p);return true;
 }
 if(n.key.startsWith('enact_treasury_budgets')){c.budgetRuns++;if(n.key==='enact_treasury_budgets')c.prestige-=200;return true;}
 if(n.key==='vassal_contract_set_obligation_level'){c.levels[one(n,'type').value]=r.number(one(n,'level'),c,s,p);return true;}
 if(n.key==='add_to_variable_list'){(c.lists[one(n,'name').value]||=[]).push(r.resolve(one(n,'target').value,c,s,p));return true;}
 if(n.key==='change_influence'){c.influence+=r.number(n,c,s,p);return true;}
 if(n.key==='add_prestige'){c.prestige+=r.number(n,c,s,p);return true;}
 if(n.key==='add_trait'){if(!c.traits.includes(n.value))c.traits.push(n.value);return true;}
 if(n.key==='remove_trait'){c.traits=c.traits.filter(t=>t!==n.value);return true;}
}});
function world({kind=10,score=5000,manager=true}={}){
 const make=name=>({name,vars:{},lists:{},laws:new Set(),titles:[],traits:[],groups:['celestial_vassal'],levels:{},governmentFlags:['government_is_celestial'],is_alive:true,is_imprisoned:false,is_ai:false,session:true,current:true,seated:true,highest_held_title_tier:6,has_treasury:true,gold:-100,piety:-500,treasury:-200,prestige:2000,influence:2000,toasts:[],messages:[],nativeLaws:[],budgetRuns:0});
 const emperor=make('天子'),author=make('提议者'),supervisor=make('大司马'),target=make('都督'),member=make('邻州');
 for(const who of [emperor,author,supervisor,target,member])who.capital_county={title_province:{}};
 const h={holder:emperor,tier:6,vars:{},lists:{}},core={holder:target,tier:4,vars:{},lists:{},is_noble_family_title:false},province={holder:member,tier:4,vars:{},lists:{},is_noble_family_title:false};
 const office={holder:target,tier:5,vars:{},lists:{}};
 for(const who of [emperor,author,supervisor,target,member]){who.top_liege=emperor;who.liege=emperor;who['title:h_china']=h;who['title:e_minister_chancellor']=office;who['title:e_minister_censor']={};who['title:e_minister_of_war']={};who['title:e_minister_grand_marshal']={};who['title:e_WJ_minister_cheng_xiang']={};}
 emperor.top_liege=emperor;emperor.primary_title=h;emperor.titles=[h];emperor.vassals=[author,target,member];emperor.players=[emperor,author];
 target.primary_title=core;target.titles=[core,office];target.local=member.local=true;member.primary_title=province;province.touches=core;
 emperor.laws=new Set(['budget_allocation_salary_30','budget_allocation_ministry_30','budget_allocation_military_20']);
 author.manager=manager;author.score=score;author.threshold=650;
 author.vars={wj_ty_topic:8,wj_ty_law_kind:kind,wj_ty_tier:1,wj_ty_proposer:author,wj_ty_emperor:emperor,wj_ty_seat_3:supervisor};
 const scopes={root:author,wj_ty_emperor:emperor,budget_owner:emperor};
 const check=n=>r.check(triggers[n].children,author,scopes),run=n=>r.run(n,author,scopes);
 const click=n=>{const g=guis[n];if(!r.check(one(g,'is_valid').children,author,scopes))return false;r.execute(one(g,'effect').children,author,scopes);return true};
 function plan(){run('WJ_ty_budget_begin_edit');click('WJ_ty_gui_budget_budget_allocation_salary_40');run('WJ_ty_budget_store');}
 return {author,emperor,supervisor,target,member,h,core,province,scopes,check,run,click,plan};
}
// Recheck the holder's office when a prepared revocation is submitted.
{
 const w=world();
 Object.assign(w.author.vars,{wj_ty_topic:7,wj_ty_tier:2,wj_ty_target:w.target});
 w.target.traits.push('WJ_zhongwai');
 w.target.levels.WJ_huangyue=1;
 assert(w.check('WJ_ty_military_ready'),'a non-chancellor holder can be recalled');
 w.target.titles.push(w.target['title:e_WJ_minister_cheng_xiang']);
 assert(!w.check('WJ_ty_military_ready'),'a draft cannot recall the serving chancellor');
 w.run('WJ_ty_military_submit');
 assert(w.target.traits.includes('WJ_zhongwai'));
 assert.equal(w.target.levels.WJ_huangyue,1);
}
// Disabled menu checks use localized reasons while preserving the public/seated split.
{
 const w=world(), {author}=w;
 const justice=defs("common/scripted_triggers/WJ_ty_justice_triggers.txt");
 Object.assign(triggers,justice);
 const reason=(node,key)=>assert.equal(one(one(node,"custom_tooltip"),"text").value,key);
 const seatedOnly=[["WJ_ty_pinned_justice_family","WJ_ty_crime_seat_only"],["WJ_ty_pinned_middle_family","WJ_mem_seat_only_tt"]];
 for(const [id,key] of seatedOnly){
  assert(w.check(id));
  author.vars.wj_ty_memorial=1;
  assert(!w.check(id));
  reason(one(triggers[id],"trigger_if"),key);
  delete author.vars.wj_ty_memorial;
 }
 for(let kind=1;kind<=13;kind++){
  const valid=one(guis["WJ_ty_gui_law_kind_"+kind],"is_valid");
  assert(valid.children.some(node=>node.key==="custom_tooltip"&&one(node,"text").value==="WJ_mem_seat_only_tt"));
  author.vars.wj_ty_memorial=1;
  assert(!r.check(valid.children,author,w.scopes));
 }
 reason(courtTriggers.WJ_ty_session,"WJ_ty_session_valid");
 reason(memorial.WJ_ty_memorial_session,"WJ_ty_mem_session_tt");
}
// Exercise the public district submenu with the real session trigger and stale draft target.
{
 const w=world(), author=w.author;
 Object.assign(author,{checkMemorialSession:true,seated:false,publicEligible:true,local:true,realm_size:15,
  primary_title:{tier:4,is_noble_family_title:false,vars:{},holder:author}});
 Object.assign(author.vars,{wj_ty_topic:0,wj_ty_tier:1,wj_ty_open:1,wj_ty_memorial:1,wj_ty_target:w.target});
 assert(w.click('WJ_ty_gui_district'));
 assert.equal(author.vars.wj_ty_tier,0);
 assert(!w.check('WJ_ty_military_ready'),'the directory alone cannot be submitted');
 assert(!w.click('WJ_ty_gui_new_6_2'),'a prospective governor cannot expand');
 assert(!w.click('WJ_ty_gui_new_6_3'),'public petitions cannot dissolve districts');
 author.vars.wj_ty_attached_entry=1;
 assert(!w.click('WJ_ty_gui_district'),'an explicitly carried person blocks a self-petition');
 assert(!w.click('WJ_ty_gui_new_6_1'),'an explicitly carried person cannot be replaced');
 delete author.vars.wj_ty_attached_entry;
 assert(w.click('WJ_ty_gui_new_6_1'));
 assert.equal(author.vars.wj_ty_target,author);
 assert.equal(author.vars.wj_ty_dd_head_title,author.primary_title);
 assert(!w.check('WJ_ty_military_ready'),'sectored commander authority must be selected');
 assert(w.click('WJ_ty_gui_jie_1'));
 assert(!w.check('WJ_ty_military_ready'),'a missing rank requires a choice');
 assert(w.click('WJ_ty_gui_dd_rank_open'));
 w.scopes.wj_ty_dd_choice='trait:'+rankTrait(36);
 assert(w.click('WJ_ty_gui_dd_rank_select'));
 assert(w.check('WJ_ty_military_ready'));
 assert(w.check('WJ_ty_new_ai_public_district_ready'));
 author.prestige=199;
 assert(!w.check('WJ_ty_new_ai_public_district_ready'));
}
{
 const w=world(),a=w.author,t=w.target;
 Object.assign(a.vars,{wj_ty_topic:6,wj_ty_tier:1,wj_ty_jie:2,wj_ty_target:t,wj_ty_dd_head_title:w.core});
 t.capital_county.title_province.region='wj_jh_east_region';
 t.busy=rankTrait(283);
 assert(w.click('WJ_ty_gui_dd_rank_open'));
 r.execute(one(guis.WJ_ty_gui_dd_rank_cancel,'effect').children,a,w.scopes);
 assert(!a.vars.wj_ty_dd_rank_window&&!a.lists.wj_ty_dd_choices&&!a.vars.wj_ty_dd_rank);
 assert(w.click('WJ_ty_gui_dd_rank_open'));
 assert(a.lists.wj_ty_dd_choices.includes('trait:'+rankTrait(1)));
 for(const id of [2,283])assert(!a.lists.wj_ty_dd_choices.includes('trait:'+rankTrait(id)));
 w.scopes.wj_ty_dd_choice='trait:'+rankTrait(283);
 assert(!w.click('WJ_ty_gui_dd_rank_select'));
 t.busy=rankTrait(1);w.scopes.wj_ty_dd_choice='trait:'+rankTrait(1);
 assert(w.click('WJ_ty_gui_dd_rank_select'));
 assert(!a.vars.wj_ty_dd_rank&&!a.lists.wj_ty_dd_choices.includes(w.scopes.wj_ty_dd_choice));
 w.scopes.wj_ty_dd_choice='trait:'+rankTrait(283);
 assert(w.click('WJ_ty_gui_dd_rank_select'));
 t.busy=rankTrait(283);assert(!w.check('WJ_ty_military_ready'));
}
{
 const w=world(),a=w.author;
 a.is_ai=true;Object.assign(a.vars,{wj_ty_topic:6,wj_ty_tier:1,wj_ty_target:w.target});
 w.run('WJ_ty_dd_pick_rank');
 assert.equal(a.vars.wj_ty_dd_rank,1);
 assert(!a.lists.wj_ty_dd_choices);
}
// Actual picker, story allowlist, rank replacement, refusal by the native contract.
for(const id of Object.keys(rankNames).map(Number)){
 const w=world(),a=w.author,t=w.target;
 Object.assign(a.vars,{wj_ty_topic:6,wj_ty_tier:1,wj_ty_jie:2,wj_ty_target:t,wj_ty_dd_head_title:w.core});
 t.traits=['WJ_mr_jiangjun_huwei'];
 assert(!w.check('WJ_ty_military_ready'));
 a.vars.wj_ty_dd_rank=49;assert(!w.check('WJ_ty_military_ready'));
 assert(w.click('WJ_ty_gui_dd_rank_open'));
 assert.equal(a.lists.wj_ty_dd_choices.length,49);
 w.scopes.wj_ty_dd_choice='trait:'+rankTrait(id);
 assert(w.click('WJ_ty_gui_dd_rank_select'));
 assert.equal(a.vars.wj_ty_dd_rank,id);
 assert(w.click('WJ_ty_gui_dd_rank_open'));
 assert.equal(a.vars.wj_ty_dd_selected,'trait:'+rankTrait(id));
 r.execute(one(guis.WJ_ty_gui_dd_rank_cancel,'effect').children,a,w.scopes);
 assert(!a.vars.wj_ty_dd_selected&&a.vars.wj_ty_dd_rank==id);
 assert(!a.vars.wj_ty_dd_rank_window&&!a.lists.wj_ty_dd_choices);
 assert(!w.click('WJ_ty_gui_dd_rank_select'));
 assert(w.check('WJ_ty_military_ready'));
 t.ineligible=true;assert(!w.check('WJ_ty_military_ready'));t.ineligible=false;
 docket.file(r,a,w.scopes);
 assert.deepEqual(t.traits,['WJ_mr_jiangjun_huwei']);
 Object.assign(t.vars,{WJ_mr_asker:a,WJ_mr_serial:17});
 if(id===36)t.traits=['WJ_mr_jiangjun_zhengdong'];
 if(id===43)t.traits=[rankTrait(id)];
 if(id===44)t.rejectContract='WJ_kaifu';
 if(id===45)t.rejectContract='WJ_sanjie';
 docket.hear(r,a,w.scopes);
 if(t.rejectContract){
  assert(!w.core.vars.wj_dd_core);assert(!t.levels.WJ_sanjie);
  assert.deepEqual(t.traits,['WJ_mr_jiangjun_huwei']);assert(!t.expired);assert(!t.granted);
 }else{
  assert.equal(t.expired,17);assert.equal(t.granted,id===43?undefined:id);
  assert.deepEqual(t.traits,[rankTrait(id)]);assert.equal(t.levels.WJ_kaifu,1);
 }
}
// Seated AI can nominate a qualified official who is neither kin nor at war.
for(const martial of [11,12]){
 const w=world();
 w.author.is_ai=true;
 Object.assign(w.target,{martial,realm_size:15});
 w.emperor.vassals=[w.target];
 r.run('WJ_ty_new_ai_district',w.author,w.scopes,{ACTION:1});
 assert(!w.core.vars.wj_dd_core);
 assert.equal(!!w.scopes.pendingCase,martial===12);
 if(martial===12)docket.hear(r,w.author,w.scopes);
 if(martial===12){
  assert.equal(w.core.vars.wj_dd_core,w.core);
  assert.equal(w.target.levels.WJ_sanjie,1);
 }else{
  assert(!Object.hasOwn(w.core.vars,'wj_dd_core'));
 }
}
// A seated proposer can strengthen an existing district without being its governor.
{
 const w=world();
 w.author.is_ai=true;
 Object.assign(w.core.vars,{wj_dd_core:w.core,wj_dd_realm:w.h});
 w.province.counties=[{neighbors:[]}];
 assert(!r.check(triggers.WJ_ty_new_ai_district_expandable.children,w.target,w.scopes));
 w.province.counties[0].neighbors=[{kingdom:w.core}];
 assert(r.check(triggers.WJ_ty_new_ai_district_expandable.children,w.target,w.scopes));
 r.run('WJ_ty_new_ai_district',w.author,w.scopes,{ACTION:2});
 assert(!w.province.vars.wj_dd_core);docket.hear(r,w.author,w.scopes);
 assert.equal(w.province.vars.wj_dd_core,w.core);
 assert(!r.check(triggers.WJ_ty_new_ai_district_expandable.children,w.target,w.scopes),'an attached neighbor cannot count again');
}
// Original native controller changes only working parameters until stored and voted.
{
 const w=world();w.plan();assert(w.emperor.laws.has('budget_allocation_salary_30'));assert.equal(w.emperor.prestige,2000);assert.equal(w.emperor.budgetRuns,0);
 assert.equal(w.author.vars.wj_ty_budget_salary,'flag:budget_allocation_salary_40');assert(w.check('WJ_ty_law_ready'),'zero-cost negative gold/piety/treasury must not block a law');
 w.run('WJ_ty_budget_begin_edit');w.scopes.budget_owner=w.member;assert(!w.click('WJ_ty_gui_budget_budget_allocation_salary_50'),'foreign budget window cannot alter the Han draft');
 assert.equal(w.author.vars.wj_ty_budget_salary,'flag:budget_allocation_salary_40','cancel/reopen preserves last complete plan');
 w.scopes.budget_owner=w.emperor;w.run('WJ_ty_law_submit');assert(w.emperor.laws.has('budget_allocation_salary_40'));assert.equal(w.emperor.prestige,2000);assert.equal(w.emperor.budgetRuns,1);
 assert.equal(w.emperor.toasts.length,0);assert.equal(w.author.messages.at(-1).result,'executed');w.run('WJ_ty_law_submit');assert.equal(w.emperor.budgetRuns,1,'no duplicate budget enactment');
}
// All three native allocation groups use numeric event snapshots, including 0% and 100%.
for(const group of ['salary','ministry','military'])for(let pct=0;pct<=100;pct+=5){
 const w=world();w.run('WJ_ty_budget_begin_edit');
 for(const kind of ['salary','ministry','military'])assert(w.click('WJ_ty_gui_budget_budget_allocation_'+kind+'_'+(kind===group?pct:0)));
 w.run('WJ_ty_budget_store');assert(w.check('WJ_ty_law_ready'));w.run('WJ_ty_law_submit');
 assert.equal(w.author.messages.at(-1).result,'executed',group+' '+pct);
 for(const kind of ['salary','ministry','military']){
  const expected=kind===group?pct:0;
  assert.equal(w.scopes['wj_ty_budget_'+kind+'_percentage'],expected);
  assert(w.emperor.laws.has('budget_allocation_'+kind+'_'+expected));
  assert(!Object.hasOwn(w.scopes,'wj_ty_budget_'+kind),'never freeze a law flag as a numeric scope value');
 }
 assert.equal(w.emperor.budgetRuns,1);assert.equal(w.emperor.prestige,2000);
}
{
 const w=world();w.plan();w.emperor.rejectLaw='budget_allocation_salary_40';w.run('WJ_ty_law_submit');
 assert.equal(w.author.messages.at(-1).result,'incomplete','native failure must never be reported as a successful enactment');
 assert(w.emperor.laws.has('budget_allocation_salary_30'));
}
console.log('PASS:63 numeric budget snapshots / native allocation results, with explicit failed-native-execution rejection.');
for(const manager of [true,false]){
 const w=world({score:0,manager});w.plan();w.run('WJ_ty_law_submit');assert.equal(w.emperor.prestige,2000);assert.equal(w.emperor.budgetRuns,0);assert.equal(w.author.messages.at(-1).result,manager?'refused':'manager_refused');assert.equal(w.emperor.toasts.length,0);
}
{
 const w=world();w.plan();w.emperor.prestige=0;assert(w.check('WJ_ty_law_ready'),'abolished budget charges must not block a valid draft');
 w.emperor.prestige=2000;w.emperor.laws.delete('budget_allocation_military_20');w.emperor.laws.add('budget_allocation_military_25');assert(!w.check('WJ_ty_law_ready'),'a changed original budget invalidates the recorded plan');
}
for(const topic of [6,7]){
 const w=world(),a=w.author;Object.assign(a.vars,{wj_ty_topic:topic,wj_ty_tier:1,wj_ty_jie:2,wj_ty_target:w.target,wj_ty_dd_head_title:w.core});
 if(topic===6)w.target.traits=['WJ_mr_jiangjun_zhengdong'];
 const supervisor=a.vars.wj_ty_seat_3;
 supervisor.is_imprisoned=true;
 assert(w.check('WJ_ty_military_ready'),'the occupied military portfolio remains available during imprisonment');
 delete a.vars.wj_ty_seat_3;
 assert(!w.check('WJ_ty_military_ready'),'a vacant military portfolio cannot be used');
 a.vars.wj_ty_seat_3=supervisor;
 if(topic===6){w.target.primary_title=w.province;assert(!w.check('WJ_ty_military_ready'),'freeze the chosen head office');w.target.primary_title=w.core;}
 w.run('WJ_ty_military_submit');assert.equal(a.prestige,2000);assert.equal(a.influence,2000);assert.equal(a.messages.at(-1).result,'executed');
 assert.equal(w.target.gratitude.get(a).modifier,'WJ_ty_recommended_gratitude','actual district/military grant thanks its proposer');
 if(topic===6){assert.equal(w.core.vars.wj_dd_core,w.core);assert.equal(w.target.levels.WJ_sanjie,2);}
 else {assert(w.target.traits.includes('WJ_zhongwai'));assert.equal(w.target.levels.WJ_huangyue,1);assert.equal(w.emperor.vars.wj_zw_holder,w.target,'middle military power needs no regent identity');}
 const spent=a.prestige;w.run('WJ_ty_military_submit');assert.equal(a.prestige,spent);
}
{
 const w=world(),a=w.author;Object.assign(a.vars,{wj_ty_topic:7,wj_ty_tier:2,wj_ty_target:w.target});w.target.traits.push('WJ_zhongwai');w.target.levels.WJ_huangyue=1;w.target.vars.wj_zw_emperor=w.emperor;w.emperor.vars.wj_zw_holder=w.target;
 const titles=[...w.target.titles];w.run('WJ_ty_military_submit');assert(!w.target.traits.includes('WJ_zhongwai'));assert.equal(w.target.levels.WJ_huangyue,0);assert.deepEqual(w.target.titles,titles,'independent military revocation does not dismiss an official');assert.equal(w.target.gratitude.get(a).modifier,'WJ_ty_proposal_grievance','actual military revocation resents its named proposer');
}
{
 const w=world(),fief={tier:4,holder:w.author,vars:{wj_rf_rank:1},children:Array.from({length:6},()=>({tier:3}))};
 assert(r.check(triggers.WJ_ty_king_fief_valid.children,fief,{root:w.author}),'six de-jure duchies; no county-control condition');fief.children.pop();assert(!r.check(triggers.WJ_ty_king_fief_valid.children,fief,{root:w.author}));
}
for(const [kind,seat] of [[1,0],[2,0],[3,0],[4,4],[5,4],[6,4],[7,3],[8,2],[9,2],[10,5]]){
 const w=world({kind});assert.equal(r.number(values.WJ_ty_manager_index,w.author,w.scopes),seat);
}

// AI uses the same ready/submit/fee route; a prepared case never grants first and votes later.
{
 const w=world();w.plan();w.author.is_ai=true;w.author.vars.wj_ty_new_ai=1;assert(w.check('WJ_ty_new_ai_session'));
 w.run('WJ_ty_new_ai_finish');assert.equal(w.emperor.budgetRuns,0);docket.hear(r,w.author,w.scopes);assert.equal(w.emperor.budgetRuns,1);assert.equal(w.author.session,false);
 const own=world();Object.assign(own.author.vars,{wj_ty_seat_0:own.emperor,wj_ty_seat_1:own.supervisor,wj_ty_seat_3:own.author});
 assert(r.check(triggers.WJ_ty_new_ai_portfolio.children,own.author,own.scopes,{SEAT:3}));
 assert(!r.check(triggers.WJ_ty_new_ai_portfolio.children,own.author,own.scopes,{SEAT:5}),'vacant portfolio');
 own.author.vars.wj_ty_seat_5=own.supervisor;
 for(const emperor of [false,true]){
  if(emperor)own.author.vars.wj_ty_seat_0=own.author;
  for(const pool of [0,1]){
   own.scopes.wj_ty_own_pool=pool;
   for(const seat of [3,5])assert.equal(r.check(triggers.WJ_ty_new_ai_portfolio.children,own.author,own.scopes,{SEAT:seat}),Boolean(pool)===(seat===3));
  }
 }
}
// Native voluntary law helpers propose exactly one step. Simulate immediate approval to expose cascading-if errors.
{
 const native=defs('common/scripted_effects/10_dlc_tgp_scripted_effects.txt');
 const routed=Object.fromEntries(['change_bureaucracy_laws_increase_effect','change_bureaucracy_laws_decrease_effect'].map(n=>[n,native[n]]));
 const rr=runner({effects:routed,triggers:{},values:{},primitives:{has_realm_law:(c,s,n)=>c.laws.has(n.value)},onEffect(n,c,s,p){
  if(n.key==='WJ_ty_law_native_single'){const law=one(n,'LAW').value;c.proposals.push(law);c.laws=new Set([law]);return true;}
  if(n.key==='change_realm_law_level'){c.nativeChanges++;return true;}
 }});
 for(const [name,old,next] of [['increase',0,1],['increase',2,3],['decrease',3,2],['decrease',1,0]]){
  const c={vars:{},laws:new Set(['celestial_bureaucracy_'+old]),proposals:[],nativeChanges:0};c['title:h_china']={holder:c};
  rr.run('change_bureaucracy_laws_'+name+'_effect',c,{hegemon:c});assert.deepEqual(c.proposals,['celestial_bureaucracy_'+next]);assert.equal(c.nativeChanges,0);
  c['title:h_china'].holder={};rr.run('change_bureaucracy_laws_'+name+'_effect',c,{hegemon:c});assert.equal(c.nativeChanges,1,'foreign court retains the original helper');
 }
 const ix=defs('common/character_interactions/zzzzz_WJ_regency_and_capital_interactions.txt').declare_me_regent_interaction;
 const c={vars:{},laws:new Set(),titles:[],proposals:[]},h={holder:c};c['title:h_china']=h;
 assert(!rr.check(one(ix,'is_shown').children,c,{actor:c,recipient:c}),'retired Han regent request is hidden');
 const office={};c['title:e_minister_grand_marshal']=office;c.titles=[office];
 rr.execute(one(ix,'on_accept').children,c,{actor:c,recipient:c});assert.deepEqual(c.proposals,['grand_marshal_law'],'old queued request cannot appoint directly');
}

// Regressions from the seven live screenshots: use native applicability/effects, one classified entry and one final proposal action.
{
 const w=world();assert(!r.check(triggers.WJ_ty_law_legal_confederate_partition_succession_law.children,w.emperor,w.scopes),'celestial court must reject partition potential');
 w.author.vars.wj_ty_law_kind=3;w.emperor.laws.add('WJ_grand_chengxiang_law');w.run('WJ_ty_law_capture_before');assert.equal(w.author.vars.wj_ty_law_before,'flag:WJ_grand_chengxiang_law','current regency law is shown even when it is not an ordinary selectable appointment');
 assert(w.check('WJ_ty_law_previous_current'));
 const gui=read('gui/WJ_tingyi.gui');
 const tree=parse(gui.replace(/\btypes\s+\w+\s*\{/g,'types = {').replace(/\btype\s+(\w+)\s*=\s*\w+\s*\{/g,'$1 = {').replace(/\b(blockoverride|block)\s+"([^"]+)"\s*\{/g,'$1_$2 = {'));
 const walk=n=>[n,...(n.children||[]).flatMap(walk)],prop=(n,k)=>n.children?.find(x=>x.key===k),named=n=>walk(tree).find(x=>prop(x,'name')?.value==='"'+n+'"');
 assert.match(prop(named('WJ_ty_fixed_object'),'visible').value,/Not\(Or\(EqualTo_CFixedPoint.*CFixedPoint\)8.*CFixedPoint\)19/);
 const lawPane=named('WJ_ty_law_draft');
 const xy=(n,k)=>prop(n,k).children.map(x=>Number(x.key));
 const panePos=xy(lawPane,'position'),paneSize=xy(lawPane,'size'),mainSize=xy(named('WJ_ty_main_page'),'size');
 for(let axis=0;axis<2;axis++)assert(panePos[axis]>=0&&paneSize[axis]>0&&panePos[axis]+paneSize[axis]<=mainSize[axis],'law pane stays within the current main page');
 const effectsViewport=walk(lawPane).find(n=>prop(n,'name')?.value==='"WJ_ty_native_law_effects_1"');
 assert(effectsViewport,'native law effects retain a scrolling viewport');
 for(let axis=0;axis<2;axis++)assert(xy(effectsViewport,'position')[axis]>=0&&xy(effectsViewport,'position')[axis]+xy(effectsViewport,'size')[axis]<=paneSize[axis],'the effects viewport fits the law pane');
 assert(walk(lawPane).some(x=>prop(x,'text')?.value.includes('.GetEffectDescription')));assert(!walk(lawPane).some(x=>prop(x,'text')?.value.includes('WJ_ty_gui_law_preview')),'internal legal validation is never the effect body');
 for(const name of ['confederate_partition_succession_law','partition_succession_law','high_partition_succession_law'])assert(!walk(lawPane).some(n=>prop(n,'text')?.value===name));
 for(const [text,sg] of [['WJ_ty_district_matters','WJ_ty_gui_district'],['WJ_ty_middle_matters','WJ_ty_gui_middle_command']]){
  const sidebar=walk(tree).find(x=>prop(x,'text')?.value===text&&prop(x,'position')?.children[0]?.key==='0');assert(sidebar,text);assert(prop(sidebar,'onclick')?.value.includes("GetScriptedGui('"+sg+"').Execute"));
 }
 for(let role=0;role<7;role++){
  const calls=named('WJ_ty_portfolio_'+role).children.flatMap(n=>(n.children||[]).filter(x=>x.key==='onclick').map(x=>/GetScriptedGui\('([^']+)'\)\.Execute/.exec(x.value)?.[1]).filter(x=>x&&x!=='WJ_ty_gui_catalog_close'));
  assert.equal(calls.length,new Set(calls).size,'no duplicate effective proposal in portfolio '+role);
 }
 for(const [id,law] of Object.entries(laws))if(guis['WJ_ty_gui_route_law_'+id]&&prop(law,'ai_will_do'))assert.equal(r.number(prop(law,'ai_will_do'),w.emperor,w.scopes),0,'native autonomous Han law change stays behind proposal AI: '+id);
 const nativeGui=read('gui/window_change_law.gui'),footer=nativeGui.indexOf('name = "WJ_ty_native_law_file"');assert(footer>nativeGui.indexOf('name ="close_button"'),'proposal replaces bottom confirmation, not the top header');
 const nativeTree=parse(nativeGui.replace(/\btypes\s+\w+\s*\{/g,'types = {').replace(/\btemplate\s+(\w+)\s*\{/g,'template_$1 = {').replace(/\btype\s+(\w+)\s*=\s*\w+\s*\{/g,'$1 = {').replace(/\b(blockoverride|block)\s+"([^"]+)"\s*\{/g,'$1_$2 = {'));
 const fileButton=walk(nativeTree).find(n=>prop(n,'name')?.value==='"WJ_ty_native_law_file"');assert(prop(fileButton,'tooltip').value.includes('IsValidTooltip'),'proposal tooltip must match the real-sovereign legal gate, not immediate-enact authority');

 for(const [id,law] of Object.entries(laws))if(guis['WJ_ty_gui_route_law_'+id])assert(!JSON.stringify(prop(law,'can_pass')).includes('WJ_ty_law_route_required'),'keep native legal conditions for '+id);
 const publicFee=walk(defs('common/scripted_effects/WJ_gs_effects.txt').WJ_gs_filing_cost).find(n=>n.key==='if'&&JSON.stringify(n).includes('wj_ty_memorial')&&JSON.stringify(n).includes('add_prestige'));assert(publicFee,'military base charges are public-only');
}

// Live follow-up: no obsolete controller overrides, only Cancel + File for managed laws, and all options visible without scrolling.
{
 const norm=s=>s.replace(/\btypes\s+\w+\s*\{/g,'types = {').replace(/\btemplate\s+(\w+)\s*\{/g,'template_$1 = {').replace(/\btype\s+(\w+)\s*=\s*\w+\s*\{/g,'$1 = {').replace(/\b(blockoverride|block)\s+"([^"]+)"\s*\{/g,'$1_$2 = {');
 const walk=n=>[n,...(n.children||[]).flatMap(walk)],p=(n,k)=>n.children?.find(x=>x.key===k),named=(t,name)=>walk(t).find(n=>p(n,'name')?.value==='"'+name+'"');
 assert.equal(parse(read('gui/window_succession_change_law.gui')).children.length,0,'the old SuccessionLawChangeWindow controller must not shadow current law widgets');
 const source=read('gui/window_change_law.gui'),tree=parse(norm(source)),file=named(tree,'WJ_ty_native_law_file');
 const parent=walk(tree).find(n=>n.children?.includes(file));const h={},other={};assert.equal(p(parent,'ignoreinvisible').value,'yes','hidden native actions must not reserve footer space');
 for(const han of [true,false])for(const vote of [true,false]){
  const group={GetKey:'grand_secretariat_laws'},env={GetScriptedGui:()=>({IsShown:()=>false}),GuiScope:{SetRoot:()=>({})},GetPlayer:{GetTopLiege:{Self:han?h:other}},GetTitleByKey:()=>({GetHolder:{Self:h}}),LawChangeWindow:{GetSelectedLaw:{GetLaw:{GetLawGroup:group}},ChangeWithVotingSession:vote},And:(a,b)=>a&&b,Or:(a,b)=>a||b,Not:a=>!a,ObjectsEqual:(a,b)=>a===b,EqualTo_string:(a,b)=>a===b};
  const visible=n=>!p(n,'visible')||p(n,'visible').value==='yes'||(p(n,'visible').value!=='no'&&require('node:vm').runInNewContext(JSON.parse(p(n,'visible').value).slice(1,-1),env));
  const buttons=parent.children.filter(n=>['button_primary','button_standard'].includes(n.key)).filter(visible);
  assert.equal(buttons.length,2,'exactly Cancel plus one final action');assert.equal(buttons.includes(file),han);
 }
 for(const name of ['grand_chancellor_law','grand_marshal_law','grand_censor_law','WJ_grand_taiwei_law']){
  assert(!JSON.stringify(one(laws[name],'can_pass')).includes('WJ_regency_authority_three'));
  assert(!JSON.stringify(triggers['WJ_ty_law_legal_'+name]).includes('WJ_regency_authority_three'));
 }
 assert(read('common/scripted_triggers/WJ_regency_manual_triggers.txt').includes('has_realm_law = celestial_bureaucracy_2'),'the shared edict authority rule is not globally removed');
 const t=parse(norm(read('gui/WJ_tingyi.gui')));
 for(let kind=1;kind<10;kind++){
  const pane=named(t,'WJ_ty_law_case_'+kind),choices=pane.children.filter(n=>p(n,'text')?.value in laws);
  assert(choices.length>0);assert(!choices.some(n=>!p(n,'position')));assert(!pane.children.some(n=>n.key==='scrollbox'&&!p(n,'name')),'law choices must not be hidden inside a scrolling viewport');
  for(const c of choices){const [x,y]=one(c,'position').children.map(n=>+n.key),[w,h]=one(c,'size').children.map(n=>+n.key);assert(w<=180&&h===36);assert(x>=12&&x+w<=572);assert(y+h<=(kind===2?156:124),'at most two complete rows');}
 }
 for(const f of ['gui/window_change_law.gui','gui/window_treasury_budget_change.gui','gui/WJ_district_military.gui'])assert(!read(f).includes(".HasTitle(GetTitleByKey('h_china'))"),'invalid Title argument must not remain in '+f);
}

// The parent remains selectable for a real duke even with both actions gated.
{
 const gui=defs('common/scripted_guis/WJ_ty_peerage_guis.txt').WJ_ty_gui_peer_tab_2;
 const a={vars:{},is_alive:true,is_adult:true,is_male:true,session:true,titles:[],dynasty:{}},emperor={dynasty:{}};a['title:h_china']={holder:emperor};a.vars.wj_ty_proposer=a;
 let action=null;
 const q=runner({effects:{},triggers:{WJ_ty_no_attached_self:triggers.WJ_ty_no_attached_self,WJ_ty_peer_advanced_available:triggers.WJ_ty_peer_advanced_available,WJ_ty_peer_advance_allowed:defs('common/scripted_triggers/WJ_ty_peerage_triggers.txt').WJ_ty_peer_advance_allowed},values:{},primitives:{always:(c,s,n)=>n.value==='yes',
 WJ_ty_peer_advance_actor:()=>true,is_diarch_valid_trigger:c=>c.is_diarch_valid!==false,WJ_ty_session:c=>c.session,WJ_ty_duke_candidate:c=>!!c.duke,WJ_ty_peer_fief_holder:c=>!!c.fief,WJ_rf_has_fief:c=>!!c.fief,WJ_peer_valid:c=>!!c.marquis},onEffect(n,c,sc,p){if(n.key==='WJ_ty_peer_prepare'){action=+one(n,'ACTION').value;return true;}}});
 const scopes={root:a},allowed=()=>q.check(one(gui,'is_valid').children,a,scopes),click=()=>q.execute(one(gui,'effect').children,a,scopes);
 assert(!allowed(),'unqualified person sees disabled advancement tab');click();assert.equal(action,null,'a direct disabled callback cannot change the draft');
 for(const key of ['duke','fief']){
  for(const k of ['duke','fief'])a[k]=false;a[key]=true;action=null;assert(allowed());click();assert.equal(action,0,'open the advancement page and leave the specific action unselected');assert.equal(a.vars.wj_ty_peer_tab,2);
 }
 a.duke=a.fief=false;a.session=false;action=null;click();assert.equal(action,null,'closed session cannot dispatch');
}

// Live regression: localized flag names are not law database keys; real law descriptions stay native.
{
 const vm=require('node:vm'),gui=read('gui/WJ_tingyi.gui'),loc=read('localization/simp_chinese/WJ_ty_new_matters_l_simp_chinese.yml');
 const flag={GetFlagKey:'province_border_law_1',GetFlagName:'豪右方得'},law={GetName:'原法律名称链接',GetEffectDescription:'原生法律后果与概念链接'};
 const env={Scope:{Var:()=>flag},GetPlayer:{MakeScope:{Var:()=>flag}},GetLaw:key=>{assert.equal(key,flag.GetFlagKey,'lookup needs raw flag key, never translated name');return law;}};
 const expressions=[...gui.matchAll(/GetLaw\(GetPlayer\.MakeScope\.Var\('wj_ty_law_[^']+'\)\.\w+\)\.GetEffectDescription/g),...loc.matchAll(/GetLaw\(Scope\.Var\('wj_ty_law_[^']+'\)\.\w+\)\.GetName/g)];
 const consequencePanes=new Set([...gui.matchAll(/name\s*=\s*"(WJ_ty_native_law_effects_[^"]+)"/g)].map(m=>m[1]));
 assert(consequencePanes.size>0,'actual native consequence panes must exist');
 assert.equal(expressions.length,consequencePanes.size+2,'every current native consequence pane plus both actual law names must use raw keys');
 for(const [expr] of expressions)assert(vm.runInNewContext(expr,env));
 assert(!/(?:wj_ty_law_|wj_ty_budget_)[^\n]*GetFlagName/.test(gui+'\n'+loc),'selection highlight and budget labels also use the raw key');
 assert.equal(vm.runInNewContext("GetPlayer.MakeScope.Var('wj_ty_law_selected').GetFlagKey === 'province_border_law_1'",env),true);
}
// Every law belongs to the sovereign. A regency nominee is a distinct, frozen affected party.
{
 const w=world({kind:3}),a=w.author;w.emperor.diarch=w.supervisor;a.vars.wj_ty_law_selected='flag:grand_chancellor_law';a.vars.wj_ty_target=w.member;
 w.run('WJ_ty_law_bind_subject');assert.equal(a.vars.wj_ty_target,undefined,'a law never selects an ordinary character');assert.equal(a.vars.wj_ty_law_candidate,w.target);assert.equal(a.vars.wj_ty_law_regent,w.supervisor);
 const walk=n=>[n,...(n.children||[]).flatMap(walk)];
 const gate=walk(triggers.WJ_ty_law_ready).find(n=>n.key==='trigger_if'&&one(n,'limit').children.some(x=>x.key==='var:wj_ty_law_kind'&&x.value==='3'));
 assert(gate);assert(r.check(gate.children.filter(x=>x.key!=='limit'),a,w.scopes));
 a['title:e_minister_chancellor'].holder=w.member;assert(!r.check(gate.children.filter(x=>x.key!=='limit'),a,w.scopes),'changing the officeholder invalidates the recorded nominee');
 a['title:e_minister_chancellor'].holder=w.target;
 assert(walk(effects.WJ_ty_law_prepare).some(n=>n.key==='remove_variable'&&n.value==='wj_ty_target'));
 assert(!walk(effects.WJ_ty_law_prepare).some(n=>n.key==='set_variable'&&one(n,'name').value==='wj_ty_target'));
 a.vars.wj_ty_law_kind=5;w.run('WJ_ty_law_bind_subject');assert.equal(a.vars.wj_ty_target,undefined,'a law never selects an ordinary character');assert.equal(a.vars.wj_ty_law_candidate,undefined);assert.equal(a.vars.wj_ty_law_regent,undefined);
 w.run('WJ_ty_law_draft_clear');assert.equal(a.vars.wj_ty_law_candidate,undefined);
 const details=read('gui/shared/WJ_tingyi_attitude.gui');
 assert(details.includes("'wj_ty_law_candidate', 'wj_ty_target'"));assert(details.includes("'wj_ty_law_regent', 'wj_ty_target'"),'beneficiary and displaced incumbent detail labels must follow the actual affected parties');
}

console.log('PASS: production budget draft/store/cancel, owner binding, zero task fees, no-cost refusal, stale laws, atomic native execution and duplicate guard; military create/jie/middle grant/revoke preserving offices; six de-jure duchies and ten portfolios. Native APIs, rendering and callbacks remain live-engine checks.');

// Selected legal failures remain real native gates and expose only the selected law's reasons.
{
 const chosen='province_war_law_3',calls=[],a={vars:{wj_ty_topic:8,wj_ty_law_kind:5,wj_ty_law_selected:'flag:'+chosen}},emperor={vars:{}};a.vars.wj_ty_emperor=emperor;
 const q=runner({effects:{},triggers:{review:triggers.WJ_ty_law_review_conditions},values:{},primitives:{['WJ_ty_law_legal_'+chosen]:()=>{calls.push(chosen);return false;},has_realm_law:()=>false}});
 assert(!q.check(triggers.WJ_ty_law_review_conditions.children,a,{root:a}));assert.deepEqual(calls,[chosen],'review explains one selected native law rather than all law alternatives');
 const norm=s=>s.replace(/\btypes\s+\w+\s*\{/g,'types = {').replace(/\btype\s+(\w+)\s*=\s*\w+\s*\{/g,'$1 = {').replace(/\b(blockoverride|block)\s+"([^"]+)"\s*\{/g,'$1_$2 = {');
 const walk=n=>[n,...(n.children||[]).flatMap(walk)],prop=(n,k)=>n.children?.find(x=>x.key===k),tree=parse(norm(read('gui/WJ_tingyi.gui')));
 const nav=walk(tree).filter(n=>n.key==='WJ_ty_button'&&['160 49','160 51'].includes(prop(n,'size')?.children.map(n=>n.key).join(' ')));
 for(const action of ['war','route','era']){
  const entries=nav.filter(n=>prop(n,'onclick')?.value.includes("GetScriptedGui('WJ_ty_gui_"+action+"').Execute"));
  assert.equal(entries.length,1,'one portfolio navigation entry for '+action);
 }
 for(const n of nav){assert.equal(prop(n,'texture').value,'"gfx/interface/illustrations/WJ_tingyi/matter_button_black.dds"','matter art is a literal valid texture, not a dynamic path');if(prop(n,'onclick'))assert(prop(n,'down'),'selected artwork follows actual matter state');}
 const art='"gfx/interface/illustrations/WJ_tingyi/matter_button_black.dds"';
 const shared=prop(prop(tree,'types'),'WJ_ty_button');
 const main=walk(tree).find(n=>prop(n,'name')?.value==='"WJ_tingyi_window"');
 assert.equal(prop(shared,'texture').value,art);
 assert.deepEqual(['upframe','downframe','disableframe'].map(k=>prop(shared,k).value),['1','4','7']);
 const options=walk(main).filter(n=>{
  if(n.key!=='WJ_ty_button')return false;
  const text=prop(n,'text')?.value??'';
  return /^(?:WJ_ty_(?:office_\d+|dismiss_(?:outer|inner)|tier_[123]|peer_(?:tab|option)_\d+|inheritance_tab_\d+|new_[67]_\d+|crime_grade_\d+|arrest_action_\d+|pardon_tier_\d+|royal_action_\d+)|WJ_dd_choose_[a-z]+)$/.test(text)||Boolean(prop(n,'down')&&prop(n,'onclick')&&!text.startsWith('WJ_ty_role_'));
 });
 assert(options.length>90,'covers sidebar and nested options including multiline buttons');
 for(const n of options){
  const label=prop(n,'text')?.value;
  assert.equal((prop(n,'texture')??prop(shared,'texture')).value,art,label+' must inherit or use the shared frames');
  if(prop(n,'onclick'))assert(prop(n,'down')?.value.includes('GetPlayer.MakeScope.Var'),label+' must stay highlighted from the draft state');
  assert(!/SelectLocalization\('[^']+'\)/.test(prop(n,'tooltip')?.value??''),label+' must use Localize for a single key');
 }
 assert(!walk(main).some(n=>n.key==='WJ_ty_button'&&prop(n,'text')?.value==='WJ_ty_confirm'&&prop(n,'down')),'confirm is an action, not an option');
 require('node:child_process').execFileSync('python',['-c',"from pathlib import Path; from PIL import Image; p=Path('gfx/interface/illustrations/WJ_tingyi'); a=Image.open(p/'matter_button.dds').convert('RGBA'); b=Image.open(p/'button.dds').convert('RGBA'); c=Image.open(p/'court_button.dds').convert('RGBA'); assert a.size==(1764,80); assert a.crop((0,0,252,80)).tobytes()==b.crop((0,0,252,80)).tobytes(); assert all(a.crop((i*252,0,(i+1)*252,80)).tobytes()==c.crop((0,0,252,80)).tobytes() for i in (3,4,5)); assert a.crop((1512,0,1764,80)).tobytes()==c.crop((0,480,252,560)).tobytes()"],{encoding:'utf8'});
 const laws=Object.entries(guis).filter(([k,v])=>k.startsWith('WJ_ty_gui_law_')&&JSON.stringify(v).includes('WJ_ty_law_legal_'));
 for(const [key,g]of laws)assert(!JSON.stringify(one(g,'is_valid')).includes('WJ_ty_law_native_ready_tt'),'native failure reasons must not be hidden under a generic wrapper: '+key);
 const route=guis.WJ_ty_gui_route_law_province_war_law_3;assert(JSON.stringify(one(route,'is_valid')).includes('WJ_ty_law_legal_province_war_law_3'),'native entry still enforces original legality after the user correction');
}
console.log('PASS: consistent matter state art and native selected-law failure reasons; native entry gates remain closed.');

// Confirmation must expose the exact native resource checks and each independent stale-snapshot gate.
{
 const core=defs('common/scripted_triggers/WJ_tingyi_triggers.txt'),walk=n=>[n,...(n.children||[]).flatMap(walk)];
 assert(!JSON.stringify(core.WJ_ty_draft_valid).includes('WJ_ty_law_scheme_ready_tt'),'no one-line mask over all readiness failures');
 const ready=triggers.WJ_ty_law_ready,raw=JSON.stringify(ready);
 for(const key of ['WJ_ty_law_before_current_tt','WJ_ty_law_candidate_current_tt','WJ_ty_law_regent_current_tt','WJ_ty_law_sovereign_current_tt'])assert(raw.includes(key),key);
 assert(ready.children.some(n=>n.key==='trigger_if'&&n.children.some(n=>n.key==='WJ_ty_law_funds_ready')),'numeric funding requirements are not hidden inside a generic custom tooltip');
 for(const resource of ['gold','prestige','piety','influence','treasury'])assert(walk(triggers.WJ_ty_law_funds_ready).some(n=>n.key===resource&&n.op==='>='),'native numeric '+resource+' condition stays visible');
 const key='celestial_bureaucracy_1',native='WJ_ty_law_legal_'+key,nativeLegal=triggers[native];delete triggers[native];primitives[native]=c=>c.nativeLawAllowed!==false;primitives.has_character_modifier=()=>false;primitives.has_cultural_parameter=()=>false;primitives.rite_has_parameter=()=>false;
 const w=world({kind:1}),a=w.author,e=w.emperor;Object.assign(a.vars,{wj_ty_law_selected:'flag:'+key,wj_ty_law_before:'flag:celestial_bureaucracy_0'});e.laws.add('celestial_bureaucracy_0');e.learning=8;e.sub_realm_size=0;e.realm_size=0;e.culture={vars:{}};e.rite={vars:{}};
 // Native county iteration stays an engine boundary: 20 counties contribute 200 before the real native cost formula.
 const nativeRealmSize=values.subrealm_size_modifier;values.subrealm_size_modifier=()=>200;
 const required=r.number(values.WJ_ty_law_cost_prestige,a,w.scopes);assert.equal(required,0,'the deliberation task itself no longer charges prestige');
 e.prestige=0;assert(w.check('WJ_ty_law_ready'),'zero prestige is sufficient when all unchanged hard conditions hold');
 e.nativeLawAllowed=false;assert(!w.check('WJ_ty_law_ready'),'funds cannot replace native eligibility');e.nativeLawAllowed=true;
 e.laws.delete('celestial_bureaucracy_0');assert(!w.check('WJ_ty_law_ready'),'changed current law has its own failing guard');e.laws.add('celestial_bureaucracy_0');
 a.vars.wj_ty_law_kind=5;assert(!w.check('WJ_ty_law_ready'),'a mismatched law and matter stays rejected');a.vars.wj_ty_law_kind=1;
 w.h.holder=w.member;assert(!w.check('WJ_ty_law_ready'),'a changed sovereign stays rejected');w.h.holder=e;
 values.subrealm_size_modifier=nativeRealmSize;triggers[native]=nativeLegal;delete primitives[native];delete primitives.has_character_modifier;delete primitives.has_cultural_parameter;delete primitives.rite_has_parameter;
 console.log('PASS: zero law fees leave original-law eligibility, current-law snapshot, correct topic and sovereign checks intact.');
}

// Fee-free tasks still display the real treasury transfer for a gold award.
{
 const cost=defs('common/customizable_localization/WJ_tingyi_tooltips.txt').WJ_ty_current_expense;
 const selection=w=>one(cost.children.filter(n=>n.key==='text').find(n=>!n.children.some(x=>x.key==='trigger')||r.check(one(n,'trigger').children,w.author,w.scopes)),'localization_key').value;
 const w=world();for(const topic of [1,2,3,4,5,6,7,8])for(const memorial of [false,true]){w.author.vars.wj_ty_topic=topic;if(memorial)w.author.vars.wj_ty_memorial=1;else delete w.author.vars.wj_ty_memorial;assert.equal(selection(w),memorial?({1:'WJ_ty_expense_filing',2:'WJ_ty_expense_gold_filing',3:'WJ_ty_expense_personnel_memorial',4:'WJ_ty_expense_personnel_memorial',5:'WJ_ty_expense_peer',6:'WJ_ty_expense_military'}[topic]||'WJ_ty_expense_free'):(topic===2?'WJ_ty_expense_gold':'WJ_ty_expense_free'));}
 assert(!JSON.stringify(cost).includes('set_variable')&&!JSON.stringify(cost).includes('add_prestige'));
 console.log('PASS: fee display distinguishes public base fees, free deliberation and real award spending and changes no state.');
}

// Crown-authority circles use a direct Enact path, not the ordinary law-change dialog.
{
 let source=read('gui/window_my_realm.gui').replace(/\r\n/g,'\n');
 const native=read('E:/SteamLibrary/steamapps/common/Crusader Kings III/game/gui/window_my_realm.gui').replace(/\r\n/g,'\n');
 const genderRows=source.split('\n').filter(line=>line.includes('visible =')&&line.includes('WJ_qin_gui_gender_fixed'));
 assert.equal(genderRows.length,2);
 const genderSuffix=", Not(And(GetScriptedGui('WJ_qin_gui_gender_fixed').IsShown(GuiScope.SetRoot(GetPlayer.MakeScope).End), GuiLawGroup.GetLawGroup.HasFlag('succession_gender_laws'))))]";
 for(const row of genderRows){
  const expression=/visible = "(\[.+\])"/.exec(row)[1];
  assert(expression.startsWith('[And(')&&expression.endsWith(genderSuffix));
  const original='['+expression.slice(5,-genderSuffix.length)+']';
  assert(native.includes(original),'preserve the original law-group visibility inside the gender guard');
  source=source.replace(expression,original);
 }
 const norm=s=>s.replace(/\btypes\s+\w+\s*\{/g,'types = {').replace(/\btemplate\s+(\w+)\s*\{/g,'template_$1 = {').replace(/\btype\s+(\w+)\s*=\s*\w+\s*\{/g,'$1 = {').replace(/\b(blockoverride|block)\s+"([^"]+)"\s*\{/g,'$1_$2 = {');
 const tree=parse(norm(source)),walk=n=>[n,...(n.children||[]).flatMap(walk)],p=(n,k)=>n.children?.find(x=>x.key===k),named=name=>walk(tree).find(n=>p(n,'name')?.value==='"'+name+'"');
 const root=named('WJ_ty_authority_route'),original=named('WJ_ty_authority_native'),managed=named('WJ_ty_authority_deliberation');assert(root&&original&&managed);assert.deepEqual(one(root,'size').children.map(n=>+n.key),[55,55]);
 assert(!p(root,'onclick'));assert(!p(original,'onclick'),'fallback inherits the exact native Enact and native tooltip');assert.equal(managed.key,'WJ_ty_authority_law_button');const managedType=walk(tree).find(n=>n.key==='WJ_ty_authority_law_button'&&!p(n,'name'));assert(managedType);assert(!one(managedType,'onclick').value.includes('.Enact'),'managed type cannot inherit the native Enact handler');assert(!p(managed,'onclick'));const effective={children:[...managed.children,...managedType.children]};const nativeType=walk(tree).find(n=>n.key==='button_realm_law'&&!p(n,'name'));const art=n=>JSON.stringify(n.children.filter(n=>!['onclick','enabled'].includes(n.key)),(k,v)=>['start','end','openEnd','closeStart'].includes(k)?undefined:v);assert(art(managedType)===art(nativeType),'reuse the exact native icon, tooltip, state and geometry body');
 const marker='\t'.repeat(7),start=source.indexOf(marker+'# Crown authority has a direct Enact path'),end=source.indexOf('\n'+marker+'}',start)+marker.length+2;assert(start>=0&&end>start);
 const typeStart=source.indexOf('\ttype WJ_ty_authority_law_button = icon_button_decorative {');assert(typeStart>=0);let typeEnd=source.indexOf('{',typeStart)+1,depth=1;while(depth){if(source[typeEnd]==='{')depth++;else if(source[typeEnd]==='}')depth--;typeEnd++;}const withoutItem=source.slice(0,start)+marker+'button_realm_law = {}'+source.slice(end);const ts=withoutItem.indexOf('\ttype WJ_ty_authority_law_button = icon_button_decorative {'),te=ts+(typeEnd-typeStart);const lawPanel=ui=>ui.split('type mandala_laws = vbox {')[0];
 assert.equal(lawPanel(withoutItem.slice(0,ts-2)+withoutItem.slice(te)),lawPanel(native),'the native authority panel is preserved after removing the managed route');
 const vm=require('node:vm');
 for(const han of [true,false])for(const group of ['celestial_bureaucracy','crown_authority','tribal_authority','celestial_army_liege_law'])for(let level=0;level<4;level++)for(const can of [true,false])for(const valid of [true,false]){
  const emperor={},player=han?emperor:{},key=(group==='celestial_bureaucracy'?group:'other')+'_'+level,calls=[],scope={};
  const env={GetPlayer:{Self:player,MakeScope:scope},GetTitleByKey:()=>({GetHolder:{Self:emperor}}),GuiLaw:{CanEnact:can,GetLaw:{GetKey:key,GetLawGroup:{GetKey:group}}},GuiScope:{SetRoot:x=>{assert.equal(x,scope);return {End:scope}}},
   ObjectsEqual:(a,b)=>a===b,EqualTo_string:(a,b)=>a===b,And:(a,b)=>a&&b,Not:a=>!a,Concatenate:(a,b)=>a+b,
   GetScriptedGui:id=>{assert.equal(id,'WJ_ty_gui_route_law_'+key);return {IsValid:()=>valid,Execute:()=>calls.push(id)}}};
  const value=(n,k)=>vm.runInNewContext(JSON.parse(one(n,k).value).slice(1,-1),env),expect=han&&group==='celestial_bureaucracy';
  assert.equal(value(managed,'visible'),expect);assert.equal(value(original,'visible'),!expect);
  if(expect){assert.equal(value(effective,'enabled'),can&&valid);if(can&&valid){value(effective,'onclick');assert.deepEqual(calls,['WJ_ty_gui_route_law_'+key]);}}
 }
 console.log('PASS: all four Han authority circles dispatch the clicked law into its proposal; native non-cost eligibility / route validity gate the click, other realms and law groups retain the original action.');
}

// Revoke-middle AI submits the same scored case; it cannot remove offices or force a failed vote.
for(const motive of ['rival','hostile','ambitious-emperor','prisoner','friendly','self','wrong-portfolio','opposed-manager']){
 const w=world({manager:motive!=='opposed-manager'}),a=w.author,t=w.target;a.is_ai=true;
 Object.assign(a.vars,{wj_ty_new_ai:1,wj_ty_seat_0:w.emperor,wj_ty_seat_1:w.supervisor,wj_ty_seat_3:a});
 t.traits.push('WJ_zhongwai');t.vars.wj_zw_emperor=w.emperor;t.levels.WJ_huangyue=1;w.emperor.vars.wj_zw_holder=t;
 if(['rival','opposed-manager'].includes(motive))a.rivals=[t];
 if(motive==='hostile')a.opinions=new Map([[t,-60]]);
 if(motive==='ambitious-emperor'){a.vars.wj_ty_emperor=a;a['title:h_china'].holder=a;a.vassals=[t];a.players=[a];t.top_liege=t.liege=a;t.vars.wj_zw_emperor=a;a.vars.wj_zw_holder=t;a.traits.push('ambitious');}
 if(motive==='prisoner')t.is_imprisoned=true;
 if(motive==='self'){t.traits=[];a.traits.push('WJ_zhongwai');a.rivals=[t];}
 if(motive==='wrong-portfolio'){w.scopes.wj_ty_own_pool=1;a.vars.wj_ty_seat_3=w.supervisor;a.rivals=[t];}
 const titles=[...t.titles],before=a.prestige;w.run('WJ_ty_new_ai_revoke_middle');assert.equal(a.prestige,before);if(w.scopes.pendingCase)docket.hear(r,a,w.scopes);
 const submitted=['rival','hostile','ambitious-emperor','prisoner','opposed-manager'].includes(motive),passed=submitted&&motive!=='opposed-manager';
 assert.equal(a.prestige,before,motive+' has no filing charge');
 if(motive!=='self')assert.equal(t.traits.includes('WJ_zhongwai'),!passed,motive+' obeys the existing deliberation result');
 assert.deepEqual(t.titles,titles,motive+' never dismisses the chancellor or strips offices');
 if(passed){w.run('WJ_ty_new_ai_revoke_middle');assert.equal(a.prestige,before,'no payment after cleanup');}
}
{
 const norm=s=>s.replace(/\btypes\s+\w+\s*\{/g,'types = {').replace(/\btemplate\s+(\w+)\s*\{/g,'template_$1 = {').replace(/\btype\s+(\w+)\s*=\s*\w+\s*\{/g,'$1 = {').replace(/\b(blockoverride|block)\s+"([^"]+)"\s*\{/g,'$1_$2 = {');
 const tree=parse(norm(read('gui/window_treasury_budget_change.gui'))),walk=n=>[n,...(n.children||[]).flatMap(walk)],p=(n,k)=>n.children?.find(x=>x.key===k),named=name=>walk(tree).find(n=>p(n,'name')?.value==='"'+name+'"');
 const footer=named('WJ_ty_budget_footer_actions'),button=named('WJ_ty_budget_file');assert(footer&&button&&footer.children.includes(button),'filing belongs in the bottom action row');assert.equal(one(footer,'ignoreinvisible').value,'yes');
 assert(!walk(tree).filter(n=>n.key==='vbox_changes_desc').some(n=>walk(n).includes(button)),'no action hidden inside consequence components');
 assert.deepEqual(button.children.filter(n=>n.key==='onclick').map(n=>n.value),["\"[GetScriptedGui('WJ_ty_gui_budget_store').Execute(GuiScope.SetRoot(GetPlayer.MakeScope).AddScope('budget_owner', TreasuryBudgetChangeWindow.GetTitle.GetHolder.MakeScope).End)]\"",'"[TreasuryBudgetChangeWindow.Close]"'],'file the exact draft, then close only the budget window');
 assert(!one(button,'enabled').value.includes('TreasuryBudgetChangeWindow.CanEnact'),'member filing is not sovereign enactment');assert(one(button,'enabled').value.includes('WJ_ty_gui_budget_store'));assert(one(button,'tooltip').value.includes('IsValidTooltip'),'show real filing conditions, not the engine owner restriction');
 const owner={},other={};
 for(const han of [true,false]){const env={TreasuryBudgetChangeWindow:{GetTitle:{GetHolder:{Self:han?owner:other}}},GetTitleByKey:()=>({GetHolder:{Self:owner}}),ObjectsEqual:(a,b)=>a===b,Not:a=>!a};const visible=n=>!p(n,'visible')||p(n,'visible').value==='yes'||(p(n,'visible').value!=='no'&&require('node:vm').runInNewContext(JSON.parse(p(n,'visible').value).slice(1,-1),env));assert.equal(footer.children.filter(n=>['button_primary','button_standard'].includes(n.key)&&visible(n)).length,2,'only Cancel plus File / native Enact');assert.equal(visible(button),han);}
 const root=tree.children.find(n=>n.key==='window');assert(root.children.some(n=>n.key==='state'&&one(n,'name').value==='_show'&&one(n,'on_start').value.includes('WJ_ty_gui_budget_page_open')),'every native entry prepares the same budget case');
 const main=parse(norm(read('gui/WJ_tingyi.gui'))),controls=walk(main).filter(n=>p(n,'text')?.value==='WJ_ty_district_matters');assert.equal(controls.length,2,'one sidebar and one catalogue family entry');
 for(const key of ['WJ_ty_dd_create_button','WJ_ty_new_6_2'])assert.equal(walk(main).filter(n=>p(n,'text')?.value===key).length,1,'create / expand remains one inner tab each');
 const military=defs('common/scripted_guis/WJ_ty_military_matters_guis.txt');for(const [key,topic]of [['WJ_ty_gui_district',6],['WJ_ty_gui_middle_command',7]])assert(JSON.stringify(military[key]).includes('"value":"'+topic+'"'),'shared family entry keeps its current subpage');
}
console.log('PASS: revoke-middle motives, scored refusal, no office removal, no self / off-portfolio attempt; single family entries and bottom budget filing with native eligibility.');

// Every actual non-budget enactment and notice uses the same frozen identity, for a vassal player or AI.
{
 const routes=Object.entries(guis).filter(([n])=>n.startsWith('WJ_ty_gui_route_law_'));
 const apply=effects.WJ_ty_law_apply_selected.children.filter(n=>n.key==='if');
 const old=triggers.WJ_ty_law_ready;delete triggers.WJ_ty_law_ready;primitives.WJ_ty_law_ready=c=>c.session;
 for(const ai of [false,true])for(const item of apply){
  const id=Number(one(one(item,'limit'),'scope:wj_ty_law_notice_id').value),key=one(item,'add_realm_law').value;
  const routeGui=guis['WJ_ty_gui_route_law_'+key];
  const walk=n=>[n,...(n.children||[]).flatMap(walk)];
  const prepare=routeGui&&walk(routeGui).find(n=>n.key==='WJ_ty_law_prepare');
  const kind=prepare?Number(one(prepare,'KIND').value):1;
  const w=world({kind});w.author.is_ai=ai;w.author.vars.wj_ty_law_selected='flag:'+key;
 if(key==='WJ_grand_chengxiang_law')w.emperor['title:e_WJ_minister_cheng_xiang']={holder:w.target};
  // Native conditions are covered separately; here exercise the actual capture/dispatch/notice/cleanup chain.
  w.run('WJ_ty_law_submit');assert.equal(w.scopes.wj_ty_law_notice_id,id,key);
  const fixedGender=id>=11&&id<=15;
  assert.equal(w.emperor.laws.has(key),!fixedGender,key+' respects the fixed hegemon gender policy');
  assert.equal(w.author.messages.at(-1).request,'WJ_ty_law_result_'+key,key+' never claims a budget');
  assert.equal(w.author.messages.at(-1).result,fixedGender?'incomplete':'executed',key);
 }
 delete primitives.WJ_ty_law_ready;triggers.WJ_ty_law_ready=old;
 const restored=world({kind:3});
 restored.author.vars.wj_ty_law_selected='flag:WJ_grand_chengxiang_law';
 restored.author['title:e_WJ_minister_cheng_xiang']=restored.emperor['title:e_WJ_minister_cheng_xiang']={holder:restored.target};
 restored.emperor.diarch=restored.supervisor;
 restored.run('WJ_ty_law_bind_subject');
 assert.equal(restored.author.vars.wj_ty_law_candidate,restored.target);
 restored.scopes.wj_ty_law_notice_id=54;restored.scopes.wj_ty_law_kind=3;
 restored.emperor.laws.add('WJ_grand_chengxiang_law');
 assert(!restored.check('WJ_ty_law_result_applied'),'law alone cannot prove handoff');
 restored.emperor.diarch=restored.target;
 assert(restored.check('WJ_ty_law_result_applied'));
 const w=world();w.plan();w.emperor.prestige=0;w.run('WJ_ty_law_submit');assert.equal(w.author.messages.at(-1).request,'WJ_ty_budget_result');assert.equal(w.emperor.prestige,0);
 const same=world();same.run('WJ_ty_budget_begin_edit');same.run('WJ_ty_budget_store');same.emperor.prestige=0;same.run('WJ_ty_law_submit');assert.equal(same.emperor.budgetRuns,1);assert.equal(same.emperor.prestige,0,'unchanged allocation recalculation is also free');
 console.log('PASS: permitted non-budget enactments and descriptions for player-vassal/AI, fixed hegemon gender-law execution denied even with readiness bypassed, and budget-only recalculation.');
}

// The native cost field is zero only for Han; keep foreign formula bodies intact.
{
 const strip=n=>Array.isArray(n)?n.map(strip):n&&typeof n==='object'?Object.fromEntries(Object.entries(n).filter(([k])=>!['start','end','openEnd','closeStart'].includes(k)).map(([k,v])=>[k,strip(v)])):n;
 const keys=new Set(Object.keys(guis).filter(k=>k.startsWith('WJ_ty_gui_route_law_')).map(k=>k.slice('WJ_ty_gui_route_law_'.length))),seen=new Set();let resourceFields=0,foreignBodies=0;
 for(const file of ['00_realm_laws','00_succession_laws','02_admininistrative_laws','WJ_grand_secretariat_laws']){
  const tree=defs('common/laws/'+file+'.txt'),native=file==='WJ_grand_secretariat_laws'?{}:defs('E:/SteamLibrary/steamapps/common/Crusader Kings III/game/common/laws/'+file+'.txt');
  for(const key of keys){if(!tree[key])continue;seen.add(key);const cost=tree[key].children.find(x=>x.key==='pass_cost');if(!cost)continue;
   for(const field of cost.children){resourceFields++;const yes=one(field,'if'),no=one(field,'else');assert.equal(one(one(yes,'limit'),'has_title').value,'title:h_china');assert.equal(one(yes,'value').value,'0');
    const w=world();assert.equal(r.number(field,w.emperor,w.scopes),0,key+' is free for Han');
    if((key.startsWith('budget_allocation_')||key.startsWith('celestial_bureaucracy_'))&&native[key]){const original=one(one(native[key],'pass_cost'),field.key);assert.deepEqual(strip(no.children),strip(original.children||[{key:'value',op:'=',value:original.value}]),key+' foreign formula unchanged');foreignBodies++;}
   }
  }
 }
 assert.equal(seen.size,104);assert.equal(resourceFields,96);assert.equal(foreignBodies,65,'all existing authority / budget cost bodies; Beta salary20 was already cost-free');
 for(const p of ['common/on_action/WJ_ty_reward_ai_on_actions.txt','common/on_action/WJ_ty_personnel_ai_on_actions.txt','common/on_action/WJ_ty_peerage_ai_on_actions.txt'])assert(/WJ_ty_reward_ai_can_open|WJ_ty_reward_ai_gold_actor|WJ_ty_inner/.test(read(p)),'fee-free seats and charged public petitions are distinguished in AI scheduling');
 console.log('PASS:104 routed law keys,96 resource fields free only for Han, foreign authority / budget formulas retained, public-only AI filing reserves.');
}

// Native law files must carry exactly one leading BOM: JS whitespace parsing alone missed the live regression.
{
 const bom=Buffer.from([0xef,0xbb,0xbf]),folder='common/laws';
 for(const file of fs.readdirSync(folder).filter(f=>f.endsWith('.txt'))){const raw=fs.readFileSync(folder+'/'+file),first=raw.indexOf(bom);assert(first<0||first===0,file+' contains an embedded BOM');if(first===0)assert.equal(raw.indexOf(bom,3),-1,file+' has repeated BOMs rejected by the CK3 loader');}
 for(const file of ['00_realm_laws.txt','00_succession_laws.txt','02_admininistrative_laws.txt'])assert(fs.readFileSync(folder+'/'+file).subarray(0,3).equals(bom),file+' carries one native UTF-8 BOM');
 const w=world({kind:1});for(const n of ['WJ_ty_law_previous_current',...['salary','ministry','military'].flatMap(k=>['WJ_ty_budget_'+k+'_valid','WJ_ty_budget_'+k+'_previous_current'])])assert(!w.check(n),n+' has no invented snapshot before selection');
 console.log('PASS: no repeated or embedded BOM in law definitions; empty law / budget snapshots return false without fetching absent flags. Native reload is still required.');
}

// Public military filing retains its established base fee; the same seated proposal stays free.
{
 const w=world({manager:false}),a=w.author;a.seated=false;a.local=true;a.primary_title=w.core;a.titles=[w.core];w.core.holder=a;
 Object.assign(a.vars,{wj_ty_memorial:1,wj_ty_topic:6,wj_ty_tier:1,wj_ty_jie:1,wj_ty_dd_rank:43,wj_ty_target:a,wj_ty_dd_head_title:w.core});
 a.prestige=199;a.influence=30;assert(!w.check('WJ_ty_military_ready'),'public filing needs its base prestige');a.prestige=200;a.influence=29;assert(!w.check('WJ_ty_military_ready'),'public filing needs its base influence');a.influence=30;assert(w.check('WJ_ty_military_ready'));
 docket.file(r,a,w.scopes);assert.equal(a.prestige,0);assert.equal(a.influence,0);a.vars.wj_gs_resolving=w.scopes.pendingCase;w.run('WJ_ty_military_submit');assert.equal(a.prestige,0);assert.equal(a.influence,0);assert(a.vars.wj_ty_memorial_cooldown);assert.equal(a.messages.at(-1).result,'manager_refused');assert.equal(a.toasts?.length||0,0,'dispatch cannot charge a second time');w.run('WJ_ty_military_submit');assert.equal(a.prestige,0,'no second public filing debit');
}
// Audit every legal mirror against all native adoption fields, including title-specific conditions.
{
 const clean=n=>Array.isArray(n)?n.map(clean):n&&typeof n==='object'?Object.fromEntries(Object.entries(n).filter(([k])=>!['start','end','openEnd','closeStart'].includes(k)).map(([k,v])=>[k,clean(n.key==='subject'&&k==='value'&&v==='root'?'this':v)])):n;
 let checked=0;const groups={};
 for(const name of Object.keys(guis).filter(k=>k.startsWith('WJ_ty_gui_route_law_'))){const key=name.slice('WJ_ty_gui_route_law_'.length),law=laws[key],group=one(law,'law_group_type').value;groups[group]=(groups[group]||0)+1;
 if(key==='WJ_grand_chengxiang_law')for(const prefix of ['WJ_ty_gui_law_','WJ_ty_gui_route_law_']){const gui=guis[prefix+key];for(const stage of ['is_valid','effect'])assert(JSON.stringify(one(gui,stage)).includes('WJ_ty_chancellor_regent_available'),prefix+stage);}
  const expected=['potential','can_have','can_pass'].flatMap(k=>law.children.find(x=>x.key===k)?.children||[]),title=law.children.find(n=>n.key==='can_title_have');if(title)expected.push({key:'primary_title',op:'=',children:title.children});
  const conditions=triggers['WJ_ty_law_legal_'+key].children;
  const fixedImperialOrder=n=>n.key==='WJ_inner_emperor_trigger'&&n.value==='no';
  if(group==='succession_order_laws')assert(conditions.some(fixedImperialOrder),'imperial identity blocks replacement');
  const rules=nodes=>nodes.flatMap(n=>n.key==='custom_tooltip'?rules(n.children.filter(c=>c.key!=='text')):[n]);
  assert.deepEqual(clean(rules(conditions.filter(n=>!fixedImperialOrder(n)))),clean(rules(expected)),key+' preserves all current adoption conditions');checked++;
 }
 assert.equal(checked,117);assert.equal(Object.keys(groups).length,17); // Includes the three land laws and the incumbent chancellor route.
 const gui=read('gui/WJ_tingyi.gui');assert.equal((gui.match(/GetEffectDescription/g)||[]).length,13,'all current non-budget panes keep native law consequences');assert(gui.includes('name = "WJ_ty_footer_expense"')&&gui.includes('text = WJ_ty_current_expense'),'the cost display component remains');assert(read('gui/window_treasury_budget_change.gui').includes('GetBudgetEnactEffectDescription'),'budget keeps the real native effect preview');
 console.log('PASS:117 complete legal mirrors across 17 groups, incumbent chancellor route, all 13 native effect panes and the retained cost widget; public military fee is paid once.');
}
