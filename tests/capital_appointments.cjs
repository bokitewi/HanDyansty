// node tests/capital_appointments.cjs — actual pair candidate/snapshot/commit and dispatch.
// Parliament seat aggregation and native title-transaction behavior use the existing
// systems; the fixture supplies committee approval and models one atomic transaction.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=p=>byName(parse(read(p)));
const capital=defs('common/scripted_triggers/WJ_regency_and_capital_triggers.txt');
const ap=defs('common/scripted_triggers/WJ_tingyi_appointment_triggers.txt');
const ty=defs('common/scripted_triggers/WJ_tingyi_triggers.txt');
const effects={...defs('common/scripted_effects/WJ_capital_grant_effects.txt'),...defs('common/scripted_effects/WJ_tingyi_appointment_effects.txt'),...defs('common/scripted_effects/WJ_sili_effects.txt')};
effects.WJ_ty_removal_release_outer=defs('common/scripted_effects/WJ_tingyi_removal_effects.txt').WJ_ty_removal_release_outer;
effects.governor_resignation_title_transfer_effect=defs('common/scripted_effects/07_dlc_ep3_scripted_effects.txt').governor_resignation_title_transfer_effect;
effects.WJ_ty_invalidate=defs('common/scripted_effects/WJ_tingyi_effects.txt').WJ_ty_invalidate;
effects.WJ_ty_candidates=defs('common/scripted_effects/WJ_tingyi_effects.txt').WJ_ty_candidates;
effects.WJ_ty_add_candidate=defs('common/scripted_effects/WJ_tingyi_effects.txt').WJ_ty_add_candidate;
effects.WJ_ty_personnel_ai_nominate=defs('common/scripted_effects/WJ_ty_personnel_ai_effects.txt').WJ_ty_personnel_ai_nominate;
const triggers={...capital,...ap,...defs('common/scripted_triggers/WJ_sili_triggers.txt'),...defs('common/scripted_triggers/WJ_ministry_refusal_triggers.txt'),WJ_ty_execute_valid:ty.WJ_ty_execute_valid};
triggers.WJ_ty_candidate_for_draft=ty.WJ_ty_candidate_for_draft;
const nativeRoute=defs('common/scripted_triggers/WJ_ty_route_triggers.txt');
triggers.WJ_ty_route_native_0=nativeRoute.WJ_ty_route_native_0;
triggers.WJ_ty_route_native_5=nativeRoute.WJ_ty_route_native_5;
triggers.WJ_ty_route_native_changeable=nativeRoute.WJ_ty_route_native_changeable;
triggers.WJ_has_celestial_province_contract_trigger=defs('common/scripted_triggers/WJ_han_jin_office_triggers.txt').WJ_has_celestial_province_contract_trigger;
const levelFlags=one(defs('common/subject_contracts/contracts/zz_WJ_celestial_provinces.txt').celestial_provinces,'obligation_levels').children.map(level=>level.children.filter(n=>n.key==='flag').map(n=>n.value));
let r;const n=(node,key,c,s,p)=>r.number(one(node,key),c,s,p);
r=runner({effects,triggers,values:{...defs('common/script_values/WJ_tingyi_values.txt'),WJ_ty_total:(c)=>c.score,WJ_ty_threshold:650,WJ_ty_personnel_ai_candidate_value:c=>c.nominationScore||0},primitives:{
 always:(c,s,x)=>x.value==='yes',
 custom_tooltip:(c,s,x,p)=>r.check(x.children.filter(y=>y.key!=='text'),c,s,p),
 WJ_inner_emperor_trigger:c=>c===c['title:h_china'].holder,
 tgp_has_access_to_ministry_trigger:()=>true,
 WJ_rf_has_fief:c=>c.titles.some(t=>t.vars?.wj_rf_rank),
 WJ_tenure_free:c=>!c.tenure,
 WJ_chancellor_council_change_allowed:()=>true,
 WJ_ty_session:c=>!!c.session,
 WJ_ty_personnel_ai_replacement_wanted:()=>true, // Political motive is covered by personnel_ai; exercise selection here.
 has_council_position:(c,s,x)=>c.council_task?.position===x.value,
 is_councillor_of:(c,s,x,p)=>!!c.council_task&&c.liege_or_court_owner===r.resolve(x.value,c,s,p),
 has_title_law:(c,s,x)=>(c.laws||[]).includes(x.value),
 highest_held_title_tier:(c,s,x,p)=>{const a=Math.max(0,...c.titles.map(t=>t.tier)),b=r.resolve(x.value,c,s,p);return {'<':a<b,'=':a===b,'<=':a<=b}[x.op];},
 any_noble_family:(c,s,x,p)=>(c.noble_families||[]).some(t=>r.check(x.children,t,{...s,prev:c},p)),
 hd_holds_any_ministry_title_trigger:(c,s,x)=>c.titles.some(t=>t.minister)===(x.value==='yes'),
 WJ_ty_draft_valid:(c,s)=>c.session&&c.manager&&r.check(capital.WJ_ty_capital_ready.children,c,s),
 WJ_ty_manager_ready:c=>c.manager,
 hd_warlord_trigger:c=>!!c.primary_title?.vars?.hd_warlord,
 WJ_dd_contract_head_lock_trigger:c=>!!c.districtHead,
 NAND:(c,s,x,p)=>!r.check(x.children,c,s,p),
 has_realm_law:(c,s,x)=>(c.laws||[]).includes(x.value),
 vassal_contract_has_flag:(c,s,x)=>!c.provinceContractMissing&&((c.contract!==undefined||c.is_landed)?levelFlags[c.contract??0]||[]:[]).includes(x.value),
 has_trait:(c,s,x)=>c.traits.includes(x.value),
 is_vassal_or_below_of:(c,s,x,p)=>{const owner=r.resolve(x.value,c,s,p);for(let a=c.liege;a;a=a.liege)if(a===owner)return true;return false;},
 target_is_de_jure_liege_or_above:(c,s,x,p)=>{const target=r.resolve(x.value,c,s,p);for(let a=c.de_jure_liege;a;a=a.de_jure_liege)if(a===target)return true;return false;},
 is_de_jure_liege_or_above_target:(c,s,x,p)=>{for(let a=r.resolve(x.value,c,s,p)?.de_jure_liege;a;a=a.de_jure_liege)if(a===c)return true;return false;},
 any_in_list:(c,s,x,p)=>(c.lists[one(x,'variable').value]||[]).some(t=>r.check(x.children.filter(y=>y.key!=='variable'),t,{...s,prev:c},p)),
 any_de_jure_county:(c,s,x,p)=>(c.counties||[]).some(t=>r.check(x.children,t,{...s,prev:c},p)),
 any_vassal:(c,s,x,p)=>s.people.filter(t=>t.liege===c).some(t=>r.check(x.children,t,{...s,prev:c},p)),
 any_vassal_or_below:(c,s,x,p)=>s.people.filter(t=>{for(let a=t.liege;a;a=a.liege)if(a===c)return true;return false;}).some(t=>r.check(x.children,t,{...s,prev:c},p)),
 is_target_in_variable_list:(c,s,x,p)=>(c.lists[one(x,'name').value]||[]).includes(n(x,'target',c,s,p)),
},onEffect(x,c,s,p){
 const value=t=>r.resolve(t,c,s,p);
 if(x.key==='save_temporary_scope_as'){s[x.value]=c;return true;}
 if(x.key==='WJ_ty_picker_init'){s.pickerInitialized=true;return true;} // Display projection only.
 if(['ordered_courtier','ordered_vassal_or_below','ordered_noble_family'].includes(x.key)){
  const pool=x.key==='ordered_courtier'?c.courtiers||[]:x.key==='ordered_noble_family'?c.noble_families||[]:s.people.filter(t=>{for(let a=t.liege;a;a=a.liege)if(a===c)return true;return false;});
  const chosen=pool.filter(t=>r.check(one(x,'limit').children,t,{...s,prev:c},p)).sort((a,b)=>r.number(one(x,'order_by'),b,s,p)-r.number(one(x,'order_by'),a,s,p))[0];
  if(chosen){const prev=s.prev;s.prev=c;try{r.execute(x.children.filter(y=>!['limit','order_by','max','check_range_bounds'].includes(y.key)),chosen,s,p);}finally{s.prev=prev;}}
  return true;
 }
 if(x.key==='clear_variable_list'){delete c.lists[x.value];return true;}
 if(x.key==='add_to_variable_list'){const list=(c.lists[one(x,'name').value]||=[]),item=n(x,'target',c,s,p);if(!list.includes(item))list.push(item);return true;}
 if(['every_de_jure_county','every_vassal','every_in_list','every_courtier','every_vassal_or_below','every_noble_family'].includes(x.key)){
  const items=x.key==='every_de_jure_county'?c.counties||[]:x.key==='every_vassal'?s.people.filter(t=>t.liege===c):x.key==='every_courtier'?c.courtiers||[]:x.key==='every_noble_family'?c.noble_families||[]:x.key==='every_vassal_or_below'?s.people.filter(t=>{for(let a=t.liege;a;a=a.liege)if(a===c)return true;return false;}):c.lists[one(x,'variable').value]||[];
  for(const item of [...items]){const prev=s.prev;s.prev=c;try{if(r.check(x.children.find(y=>y.key==='limit')?.children||[],item,s,p))r.execute(x.children.filter(y=>!['variable','limit'].includes(y.key)),item,s,p);}finally{s.prev=prev;}}
  return true;
 }
 if(x.key==='fire_councillor'||x.key==='always_fire_councillor'){
  s.fired=(s.fired||0)+1;if(!s.refuseFire)delete value(x.value).council_task;return true;
 }
 if(x.key==='destroy_title'){const t=value(x.value);if(t.holder)t.holder.titles=t.holder.titles.filter(a=>a!==t);delete t.holder;s.destroyed=(s.destroyed||0)+1;return true;}
 if(x.key==='remove_character_modifier'){c.modifiers=c.modifiers.filter(a=>a!==x.value);return true;}
 if(x.key==='WJ_reconcile_contract_privileges_effect'||x.key==='WJ_sync_grand_secretariat_effect')return true;
 // Engine boundary documented in effects.log: only landed titles pass to heirs;
 // noble-family/titular titles remain. The production native leaf is executed.
 if(x.key==='force_step_down_landed_titles'){
  s.resigned=(s.resigned||0)+1;
  for(const t of [...c.titles])if(!t.is_noble_family_title&&!t.is_landless_type_title&&t.tier>=2){
   const heir=t.current_heir||c.top_liege;assert.notEqual(heir,c);c.titles=c.titles.filter(a=>a!==t);t.holder=heir;heir.titles.push(t);
   if(heir!==c.top_liege){heir.liege=c.liege;heir.top_liege=c.top_liege;heir.primary_title=t;}
  }
  c.primary_title=c.titles[0];return true;
 }
 if(x.key==='WJ_ty_appointment_settle_field_offices'){
  assert(c.liege===s.wj_ty_emperor&&c.contract===5,'field offices only settle after a confirmed capital appointment');
  assert(s.wj_ty_field_new_jurisdiction?.holder===c);
  for(const t of [...c.titles]){
   if(!t.current_heir)continue;
   let inside=false;for(let parent=t;parent;parent=parent.de_jure_liege)if(parent===s.wj_ty_field_new_jurisdiction)inside=true;
   if(inside)continue;
   c.titles=c.titles.filter(x=>x!==t);t.holder=t.current_heir;t.holder.titles.push(t);
   s.resigned=(s.resigned||0)+1;
  }
  return true;
 }
 if(x.key==='create_title_and_vassal_change'){assert.equal(one(x,'type').value,'granted');s.WJ_capital_title_change={titles:[],vassals:[]};s.started=(s.started||0)+1;return true;}
 if(x.key==='change_liege'){s.WJ_capital_title_change.vassals.push({who:c,owner:n(x,'liege',c,s,p)});return true;}
 if(x.key==='change_title_holder'){const holder=n(x,'holder',c,s,p);s.WJ_capital_title_change.titles.push({title:c,holder,governmentBase:x.children.find(y=>y.key==='government_base')?n(x,'government_base',c,s,p):undefined,wasUnlanded:!holder.is_landed});return true;}
 if(x.key==='resolve_title_and_vassal_change'){
  const tx=value(x.value),op=s.root;assert.deepEqual(tx.titles.map(x=>x.title),[op.vars.wj_ty_capital_kingdom,op.vars.wj_ty_capital_duchy,...op.lists.wj_ty_capital_counties||[]],'exactly the reviewed titles');
  if(s.refuseTitleChange)return true;
  assert.equal(new Set(tx.vassals.map(x=>x.who)).size,tx.vassals.length,'no duplicate liege changes');
  for(const change of tx.titles){if(change.title===s.refuseCounty)continue;if(change.title.holder)change.title.holder.titles=change.title.holder.titles.filter(t=>t!==change.title);change.title.holder=change.holder;if(!change.holder.titles.includes(change.title))change.holder.titles.push(change.title);if(change.governmentBase&&change.wasUnlanded)change.holder.governmentFlags=[...change.governmentBase.governmentFlags];}
  for(const change of tx.vassals)if(change.who!==s.refuseVassal){change.who.liege=change.owner;change.who.top_liege=change.owner.top_liege;}
  s.resolved=(s.resolved||0)+1;return true;
 }
 // Engine primitive enforces the real level-5 is_valid / uniqueness clauses.
 // Other level transitions remain the existing engine boundary, outside this regression.
 if(x.key==='vassal_contract_set_obligation_level'){
  const level=n(x,'level',c,s,p),contractScopes={...s,subject:c,liege:c.liege};
  (s.contractWrites||=[]).push({who:c,level,heldKingdom:c.titles.includes(s.root.vars.wj_ty_capital_kingdom)});
  if(level===0&&!r.check(triggers.WJ_ty_route_native_0.children,c,contractScopes))return true;
  if(level===3&&s.refuseMilitaryContract)return true;
  if(level===5&&(!r.check(triggers.WJ_ty_route_native_changeable.children,c,contractScopes)||!r.check(triggers.WJ_ty_route_native_5.children,c,contractScopes))){s.deniedCapitalContract=true;return true;}
  if(!s.refuseContract)c.contract=level;return true;
 }
 if(x.key==='add_realm_law_skip_effects'){(c.laws||=[]).push(x.value);return true;}
 if(x.key==='WJ_baiguan_refresh_display_effect'){s.refresh=(s.refresh||0)+1;return true;}
 if(x.key==='error_log'){(s.diagnostics||=[]).push(s.wj_ty_capital_failure_stage);(s.errorMessages||=[]).push(x.value);return true;}
 if(x.key==='error_log_scopes')return true;
}});
function setup({created=true}={}){
 const person=()=>({vars:{},lists:{},titles:[],traits:[],modifiers:[],flags:[],governmentFlags:['government_is_celestial'],is_ai:false,is_alive:true,is_adult:true,is_ruler:true,is_landless_ruler:false,is_independent_ruler:false,is_imprisoned:false,gold:0,prestige:0,appointment_timeout_days:0,get is_landed(){return this.titles.some(t=>t.tier>=2&&!t.is_noble_family_title&&!t.is_landless_type_title);},get WJ_ty_personnel_ai_candidate_value(){return this.nominationScore||0;}});
 const emperor=person(),operator=person(),nominee=person(),old=person(),foreign=person();
 const title=tier=>({vars:{},tier,is_leased_out:false,is_noble_family_title:false,is_landless_type_title:false});
 const kingdom=title(4),duchy=title(3),county=title(2),local=title(3),outside=title(4);duchy.de_jure_liege=kingdom;county.de_jure_liege=duchy;local.de_jure_liege=outside;
 county.kingdom=kingdom;county.duchy=duchy;county.holder=emperor;emperor.titles.push(county);
 if(created){kingdom.holder=emperor;duchy.holder=emperor;emperor.titles.push(kingdom,duchy);}
 const heir=person(),family=title(1);family.is_noble_family_title=true;family.is_landless_type_title=true;family.holder=nominee;
 for(const key of ['e_WJ_minister_cheng_xiang','e_minister_chancellor','e_minister_censor','e_minister_of_war','e_minister_grand_marshal','e_minister_of_personnel','e_minister_of_revenue','e_minister_of_justice','e_minister_of_rites','e_minister_of_works']){
  const office=title(5);office.minister=true;for(const c of [emperor,operator,nominee,old,heir])c['title:'+key]=office;
 }
 local.holder=nominee;local.current_heir=heir;nominee.titles.push(family,local);nominee.primary_title=local;
 for(const c of [emperor,operator,nominee,old]){c.top_liege=emperor;c.capital_county=county;c['title:h_china']={holder:emperor};}
 nominee.liege=old;old.liege=emperor;operator.liege=emperor;foreign.top_liege=foreign;emperor.is_independent_ruler=true;
 nominee.liege_or_court_owner=old;
 Object.assign(operator,{session:true,manager:true,score:900});Object.assign(operator.vars,{wj_ty_emperor:emperor,wj_ty_topic:3,wj_ty_office:18,wj_ty_target:nominee});
 kingdom.counties=[county];
 return {emperor,operator,nominee,old,foreign,heir,family,kingdom,duchy,county,local,outside,person,title,s:{root:operator,current_date:10000,people:[emperor,operator,nominee,old,foreign,heir]}};
}
const ready=f=>r.check(ap.WJ_ty_appointment_valid.children,f.operator,f.s);
const candidate=(f,c=f.nominee)=>r.check(capital.WJ_ty_capital_candidate.children,c,f.s,{OPERATOR:f.operator});
const snapshot=f=>r.run('WJ_ty_appointment_snapshot',f.operator,f.s);
const commit=f=>r.run('WJ_ty_appointment_commit',f.operator,f.s);
// Native macros substitute scope expressions, rather than eagerly binding JS
// objects like the generic fixture. Exercise the title->holder scope literally.
for(const field of ['wj_ty_capital_kingdom','wj_ty_capital_duchy']){
 const f=setup();f.kingdom.holder=f.duchy.holder=f.old;snapshot(f);
 assert(!f.old.vars.wj_ty_emperor,'the incumbent does not own the proposer draft');
 const raw=JSON.stringify(capital.WJ_ty_capital_title_valid).replaceAll('$TITLE$','var:'+field);
 const literal=JSON.parse(raw);assert(r.check(literal.children,f.operator,f.s),'same-court incumbent must pass literal native macro expansion');
 f.old.top_liege=f.foreign;assert(!r.check(literal.children,f.operator,f.s),'a true foreign holder remains blocked');
}
{
 const f=setup();delete f.operator.vars.wj_ty_target;r.run('WJ_ty_capital_select',f.operator,f.s);assert(!ready(f),'empty selection cannot confirm');assert.equal(f.s.started,undefined);
}
for(const created of [true,false]){
 const f=setup({created});assert(candidate(f));snapshot(f);assert(ready(f));
 assert.equal(f.kingdom.holder,created?f.emperor:undefined,'snapshot never grants');assert.equal(f.s.started,undefined);
 f.operator.vars.wj_ty_confirmed=1;commit(f);
 assert.equal(f.kingdom.holder,f.nominee);assert.equal(f.duchy.holder,f.nominee);assert.equal(f.county.holder,f.emperor,'capital county stays with the emperor');
 assert.equal(f.nominee.liege,f.emperor);assert.equal(f.nominee.contract,5);assert.equal(f.s.resolved,1);assert.equal(f.s.wj_ty_appointment_success,true);
 assert.equal(f.local.holder,f.heir,'old province follows its own succession, not an office swap');assert.equal(f.family.holder,f.nominee);assert.equal(f.s.resigned,1);
 assert.deepEqual([f.emperor.gold,f.emperor.prestige,f.operator.gold,f.nominee.gold],[0,0,0,0],'no creation or appointment fee');
 commit(f);assert.equal(f.s.resolved,1,'duplicate callback cannot grant again');assert.equal(f.s.resigned,1,'no second resignation');
}
// Capital de-jure ownership is no longer a candidate condition.
for(const kind of ['localCounty','localBarony','outsideDuke','king','indirect']){
 const f=setup();f.local.tier=kind==='localBarony'?1:kind==='king'?4:2;
 if(kind==='outsideDuke'){f.local.tier=3;f.local.de_jure_liege=f.outside;}
 if(kind==='indirect'){const middle=f.person();middle.liege=f.emperor;f.old.liege=middle;}
 assert(candidate(f),kind);
}
for(const kind of ['outsider','courtier','nonCelestial','empire','hegemony','dead','minor','captive','incapable','alreadyBoth','duke','king','tenure','refuses']){
 const f=setup();
 if(kind==='outsider')f.nominee.liege=f.foreign;
 if(kind==='courtier')f.nominee.liege=undefined;
 if(kind==='nonCelestial')f.nominee.governmentFlags=[];
 if(kind==='empire'||kind==='hegemony')f.nominee.titles.push(f.title(kind==='empire'?5:6));
 if(kind==='dead')f.nominee.is_alive=false;
 if(kind==='minor')f.nominee.is_adult=false;
 if(kind==='captive')f.nominee.is_imprisoned=true;
 if(kind==='incapable')f.nominee.traits.push('incapable');
 if(kind==='alreadyBoth')f.nominee.titles.push(f.kingdom,f.duchy);
 if(kind==='duke'||kind==='king')f.local.vars.wj_rf_rank=kind==='duke'?1:2;
 if(kind==='tenure')f.nominee.tenure=true;
 if(kind==='refuses')f.nominee.appointment_timeout_days=100;
 assert(!candidate(f),kind);
}
for(const stale of ['noConfirm','lowScore','manager','movedCapital','kingChanged','dukeChanged','nomineeChanged','foreignTitle','sourceTitleLost','emperorChanged','sourceJob','sourceEmployer','sourceTitle','newFief']){
 const f=setup();snapshot(f);f.operator.vars.wj_ty_confirmed=1;
 if(stale==='noConfirm')delete f.operator.vars.wj_ty_confirmed;
 if(stale==='lowScore')f.operator.score=0;
 if(stale==='manager')f.operator.manager=false;
 if(stale==='movedCapital')f.emperor.capital_county={kingdom:f.outside,duchy:f.duchy};
 if(stale==='kingChanged')f.kingdom.holder=f.old;
 if(stale==='dukeChanged')f.duchy.holder=f.old;
 if(stale==='nomineeChanged')f.operator.vars.wj_ty_target=f.old;
 if(stale==='foreignTitle')f.emperor.top_liege=f.foreign;
 if(stale==='sourceTitleLost'){f.nominee.titles=[f.family];f.nominee.primary_title=f.family;f.local.holder=f.heir;}
 if(stale==='emperorChanged')f.operator['title:h_china'].holder=f.old;
 if(stale==='sourceJob')f.nominee.council_task={position:'local_job',can_fire_position:true};
 if(stale==='sourceEmployer')f.nominee.liege_or_court_owner=f.emperor;
 if(stale==='sourceTitle')f.nominee.primary_title=f.family;
 if(stale==='newFief')f.local.vars.wj_rf_rank=1;
 commit(f);assert(!f.s.resolved,stale);assert.equal(f.county.holder,f.emperor,stale);assert.equal(f.s.wj_ty_appointment_success,false,stale);
}
// Existing non-imperial council job leaves before native local succession.
for(const refuses of [false,true]){
 const f=setup();f.nominee.council_task={position:'local_job',can_fire_position:true};snapshot(f);f.operator.vars.wj_ty_confirmed=1;f.s.refuseFire=refuses;commit(f);
 assert.equal(f.s.fired,1);assert.equal(!!f.s.resolved,!refuses);assert.equal(!!f.s.resigned,!refuses);
 if(refuses)assert.equal(f.local.holder,f.nominee,'native refusal cannot retire land');
}
// The newly requested sub-empire rank cap also rejects an empire-tier ministry holder.
{
 const f=setup(),t={vars:{},minister:true,holder:f.nominee,tier:5,is_noble_family_title:false,is_landless_type_title:true};
 for(const c of [f.nominee,f.emperor,f.operator])c['title:e_minister_chancellor']=t;
 f.nominee.titles.push(t);f.nominee.council_task={position:'councillor_chancellor',can_fire_position:true};f.nominee.liege_or_court_owner=f.emperor;
 snapshot(f);assert(!candidate(f));f.operator.vars.wj_ty_confirmed=1;commit(f);assert(!f.s.destroyed);assert(f.nominee.council_task);assert.equal(f.kingdom.holder,f.emperor);assert.equal(f.local.holder,f.nominee);
}
function landless(){
 const f=setup();f.nominee.titles=[f.family];f.nominee.primary_title=f.family;f.local.holder=f.heir;f.nominee.is_landless_ruler=true;delete f.nominee.liege;
 f.emperor.noble_families=[f.family];return f;
}
for(const foreign of [false,true]){
 const f=landless();if(foreign)f.emperor.noble_families=[];
 f.nominee.governmentFlags=['government_is_administrative'];
 assert.equal(candidate(f),!foreign,'the actual realm family list establishes membership');
 snapshot(f);assert.equal(ready(f),!foreign);f.operator.vars.wj_ty_confirmed=1;commit(f);
 assert.equal(f.kingdom.holder,foreign?f.emperor:f.nominee);assert.equal(f.family.holder,f.nominee);
 assert(!f.s.resigned,'a landless family head has no landed offices to resign');
 if(!foreign){assert(f.nominee.governmentFlags.includes('government_is_celestial'));assert.equal(f.nominee.contract,5,'the actual existing Sili effect grants the capital contract');}
}
{
 const f=landless();delete f.operator.vars.wj_ty_target;
 r.run('WJ_ty_candidates',f.operator,f.s);
 assert(f.operator.lists.wj_ty_candidates.includes(f.nominee),'native realm-family iterator finds a noble outside courtier/vassal lists');
 f.emperor.courtiers=[f.nominee];r.run('WJ_ty_candidates',f.operator,f.s);
 assert.equal(f.operator.lists.wj_ty_candidates.filter(c=>c===f.nominee).length,1,'courtier / family sources deduplicate');
 assert(f.s.pickerInitialized);
}
{
 const f=landless();delete f.operator.vars.wj_ty_target;f.nominee.nominationScore=100;f.operator.is_ai=true;
 r.run('WJ_ty_personnel_ai_nominate',f.operator,f.s);
 assert.equal(f.operator.vars.wj_ty_target,f.nominee,'AI compares the real noble-family candidate source with courtier / vassal sources');assert(ready(f));
}
// Replacing different local incumbents does not touch the emperor's capital county.
{
 const f=setup();f.kingdom.holder=f.old;f.duchy.holder=f.operator;f.old.titles.push(f.kingdom);f.operator.titles.push(f.duchy);snapshot(f);assert.equal(f.operator.vars.wj_ty_had_incumbent,1);assert(ready(f));f.operator.vars.wj_ty_confirmed=1;commit(f);assert.equal(f.kingdom.holder,f.nominee);assert.equal(f.duchy.holder,f.nominee);assert.equal(f.county.holder,f.emperor);
}
// Real jurisdiction fixture: production filters own the roster; native title /
// liege transaction and generation of a provincial heir are the engine boundary.
function jurisdiction(){
 const f=setup(),hold=(t,c)=>{if(t.holder)t.holder.titles=t.holder.titles.filter(x=>x!==t);t.holder=c;c.titles.push(t);return t;};
 hold(f.kingdom,f.old);hold(f.duchy,f.old);f.old.primary_title=hold(f.outside,f.old);
 const county=(owner,parent=f.duchy)=>{const t=hold(f.title(2),owner);t.de_jure_liege=parent;f.kingdom.counties.push(t);return t;};
 f.publicCounty=county(f.old);f.secondCounty=county(f.old);f.outsideCounty=county(f.old,f.outside);
 f.privateCounty=county(f.old);f.privateCounty.vars.wj_rf_capital_of=f.duchy;
 f.fief=f.title(3);f.fief.vars.wj_rf_rank=1;hold(f.fief,f.old);f.fief.de_jure_liege=f.kingdom;f.fiefCounty=county(f.old,f.fief);
 f.leasedCounty=county(f.old);f.leasedCounty.is_leased_out=true;
 const vassal=(parent=f.duchy)=>{const c=f.person();c.liege=f.old;c.top_liege=f.emperor;c.primary_title=county(c,parent);f.s.people.push(c);return c;};
 f.legal=vassal();f.unrelated=vassal(f.outside);f.privateVassal=vassal();f.privateVassal.primary_title.vars.wj_rf_rank=1;
 f.landless=vassal();f.landless.primary_title.is_landless_type_title=true;
 f.subvassal=vassal();f.subvassal.liege=f.legal;
 return f;
}
{
 const f=jurisdiction();snapshot(f);assert(ready(f));
 assert.deepEqual(f.operator.lists.wj_ty_capital_counties,[f.publicCounty,f.secondCounty]);
 assert.deepEqual(f.operator.lists.wj_ty_capital_vassals,[f.legal],'same kingdom/duchy holder collected once');
 assert.equal(r.resolve('WJ_ty_capital_county_count',f.operator,f.s),2);assert.equal(r.resolve('WJ_ty_capital_vassal_count',f.operator,f.s),1);
 f.operator.vars.wj_ty_confirmed=1;commit(f);assert.equal(f.s.wj_ty_appointment_success,true);
 for(const t of [f.kingdom,f.duchy,f.publicCounty,f.secondCounty])assert.equal(t.holder,f.nominee);
 for(const t of [f.outsideCounty,f.privateCounty,f.fiefCounty,f.leasedCounty,f.fief,f.outside])assert.equal(t.holder,f.old,'unrelated/private offices stay');
 assert.equal(f.county.holder,f.emperor);assert.equal(f.family.holder,f.nominee);
 assert.equal(f.legal.liege,f.nominee);assert.equal(f.subvassal.liege,f.legal,'sub-realm stays intact');
 for(const c of [f.unrelated,f.privateVassal,f.landless])assert.equal(c.liege,f.old);
 assert.equal(f.local.holder,f.heir,'outside office goes to its lawful successor');
 assert.equal(f.nominee.liege,f.emperor);assert.equal(f.s.resolved,1);
 r.run('WJ_ty_appointment_clear_snapshot',f.operator,f.s);assert(!f.operator.lists.wj_ty_capital_counties);assert(!f.operator.lists.wj_ty_capital_vassals);assert(!f.operator.vars.wj_ty_capital_jurisdiction_snapshot);
}
{
 const f=setup();f.local.tier=2;f.local.de_jure_liege=f.duchy;f.kingdom.counties.push(f.local);
 snapshot(f);assert(ready(f));f.operator.vars.wj_ty_confirmed=1;commit(f);
 assert.equal(f.s.wj_ty_appointment_success,true);
 assert.equal(f.local.holder,f.nominee,'the nominee retains an already-held public county inside the capital jurisdiction');
 assert.equal(f.s.resigned,undefined);
}
// Creating a vacant pair and mixed former holders have the same identity guard.
{
 const f=setup({created:false});snapshot(f);
 for(const c of [f.old,f.nominee,f.emperor])assert(!r.check(capital.WJ_ty_capital_previous_holder.children,c,f.s,{OPERATOR:f.operator}));
}
for(const field of ['wj_ty_capital_old_kingdom','wj_ty_capital_old_duchy']){
 const f=setup({created:false});snapshot(f);f.operator.vars[field]=f.old;
 assert(r.check(capital.WJ_ty_capital_previous_holder.children,f.old,f.s,{OPERATOR:f.operator}));
 assert(!r.check(capital.WJ_ty_capital_previous_holder.children,f.nominee,f.s,{OPERATOR:f.operator}));
}
{
 const f=jurisdiction();f.duchy.holder=f.operator;f.operator.titles.push(f.duchy);
 const c=f.person();c.liege=f.operator;c.primary_title=f.title(2);c.primary_title.de_jure_liege=f.duchy;f.s.people.push(c);
 snapshot(f);assert.deepEqual(f.operator.lists.wj_ty_capital_vassals,[f.legal,c]);f.operator.vars.wj_ty_confirmed=1;commit(f);assert.equal(c.liege,f.nominee);
}
// Emperor-owned public local counties can move; the imperial capital never does.
{
 const f=setup(),t=f.title(2);t.holder=f.emperor;t.de_jure_liege=f.duchy;f.emperor.titles.push(t);f.kingdom.counties.push(t);
 snapshot(f);assert.deepEqual(f.operator.lists.wj_ty_capital_counties,[t]);f.operator.vars.wj_ty_confirmed=1;commit(f);assert.equal(t.holder,f.nominee);assert.equal(f.county.holder,f.emperor);
}
// Jurisdiction is derived afresh at execution; preview lists are not authority.
for(const stale of ['countyOwner','countyDeJure','countyFief','countyLeased','addedCounty','vassalLiege','vassalPrimary','vassalFief','vassalDied','addedVassal']){
 const f=jurisdiction();snapshot(f);f.operator.vars.wj_ty_confirmed=1;
 if(stale==='countyOwner')f.publicCounty.holder=f.legal;
 if(stale==='countyDeJure')f.publicCounty.de_jure_liege=f.outside;
 if(stale==='countyFief')f.publicCounty.vars.wj_rf_capital_of=f.duchy;
 if(stale==='countyLeased')f.publicCounty.is_leased_out=true;
 if(stale==='addedCounty'){const t=f.title(2);t.holder=f.old;t.de_jure_liege=f.duchy;f.kingdom.counties.push(t);}
 if(stale==='vassalLiege')f.legal.liege=f.emperor;
 if(stale==='vassalPrimary')f.legal.primary_title=f.outside;
 if(stale==='vassalFief')f.legal.primary_title.vars.wj_rf_rank=1;
 if(stale==='vassalDied')f.legal.is_alive=false;
 if(stale==='addedVassal'){const c=f.person();c.liege=f.old;c.primary_title=f.publicCounty;f.s.people.push(c);}
 assert(ready(f),stale);commit(f);assert.equal(f.s.wj_ty_appointment_success,true,stale);
 if(['countyOwner','countyDeJure','countyFief','countyLeased'].includes(stale))assert(!f.operator.lists.wj_ty_capital_counties.includes(f.publicCounty),stale);
 if(['vassalLiege','vassalPrimary','vassalFief','vassalDied'].includes(stale))assert(!f.operator.lists.wj_ty_capital_vassals?.includes(f.legal),stale);
}
{
 const f=jurisdiction();snapshot(f);f.operator.vars.wj_ty_confirmed=1;
 // Reproduces the reported over-broad / stale preview data without granting it.
 f.operator.lists.wj_ty_capital_counties=[...f.kingdom.counties,f.outsideCounty,f.fief];f.operator.lists.wj_ty_capital_vassals=[...f.s.people];
 assert.equal(r.resolve('WJ_ty_capital_county_count',f.operator,f.s),2,'preview counts only currently eligible counties in an old broad list');
 assert.equal(r.resolve('WJ_ty_capital_vassal_count',f.operator,f.s),1,'preview excludes unrelated / protected people');
 assert(ready(f),'a poisoned old preview must not permanently disable confirmation');commit(f);assert.equal(f.s.wj_ty_appointment_success,true);
 assert.deepEqual(f.operator.lists.wj_ty_capital_counties,[f.publicCounty,f.secondCounty]);
 assert.equal(f.county.holder,f.emperor);for(const t of [f.privateCounty,f.outsideCounty,f.fiefCounty])assert.equal(t.holder,f.old);
}
for(const failed of ['refuseCounty','refuseVassal','refuseNomineeLiege','refuseContract']){
 const f=jurisdiction();snapshot(f);f.operator.vars.wj_ty_confirmed=1;
 if(failed==='refuseCounty')f.s.refuseCounty=f.publicCounty;
 else if(failed==='refuseContract')f.s.refuseContract=true;
 else f.s.refuseVassal=failed==='refuseVassal'?f.legal:f.nominee;
 commit(f);
 assert.equal(f.s.wj_ty_appointment_success,false,'partial native handover cannot report success');assert.equal(f.operator.vars.wj_ty_appointment_failed,1);
 const stage=failed==='refuseContract'?'flag:capital_contract':'flag:native_handoff';
 assert(f.s.diagnostics.includes(stage),'native failure is attributed to its actual stage');
 assert.equal(f.operator.vars.wj_ty_capital_failed_stage,stage,'the player can see the same failure stage');
 commit(f);assert.equal(f.s.resolved,1);assert.equal(f.s.resigned,undefined,'failed appointment cannot release the nominee from the old post');assert.equal(f.local.holder,f.nominee);
}
// Complete integration and closure checks; no event chooser or direct AI grant remains.
const ui=read('gui/WJ_tingyi.gui'),roster=read('gui/hd_baiguan_dragon_window.gui');
assert(ui.includes('name = "WJ_ty_public_appointment_tab"'));assert(ui.includes('name = "WJ_ty_capital_appointment_tab"'));assert(ui.includes('name = "WJ_ty_capital_result_preview"'));
assert(!roster.includes('WJ_capital_open_duchy'));assert(!fs.existsSync(require('node:path').join(__dirname,'../events/WJ_capital_grant_events.txt')));assert(!fs.existsSync(require('node:path').join(__dirname,'../gui/event_window_widgets/WJ_capital_selection.gui')));
const entry=defs('common/scripted_guis/WJ_capital_grant_guis.txt').WJ_capital_open_kingdom;assert(JSON.stringify(one(entry,'effect')).includes('WJ_ty_open'));assert(JSON.stringify(one(entry,'effect')).includes('WJ_ty_capital_select'));
const ordinary=defs('common/scripted_triggers/WJ_ty_personnel_ai_triggers.txt').WJ_ty_ordinary_office;assert(JSON.stringify(ordinary).includes('18'));
{const f=setup();assert(r.check(ordinary.children,f.operator,f.s));f.operator.vars.wj_ty_office=17;assert(!r.check(ordinary.children,f.operator,f.s));}
assert(JSON.stringify(defs('common/scripted_triggers/WJ_tingyi_memorial_triggers.txt').WJ_ty_memorial_session).includes('WJ_ty_ordinary_office'),'existing public memorial session uses the updated office whitelist');
assert(JSON.stringify(defs('common/scripted_effects/WJ_tingyi_memorial_effects.txt').WJ_ty_reward_notice_context).includes('WJ_ty_office_18'),'result captures the office name before cleanup');
const ai=defs('common/scripted_effects/WJ_ty_personnel_ai_effects.txt').WJ_ty_personnel_ai_choose_office;assert(JSON.stringify(ai).includes('WJ_ty_capital_environment'));
const bypass=defs('common/character_interactions/zzzzz_WJ_regency_and_capital_interactions.txt').WJ_grant_capital_titles_interaction;assert.equal(one(one(bypass,'is_shown'),'always').value,'no');assert(!bypass.children.some(x=>x.key==='on_accept'));
assert(read('localization/simp_chinese/replace/WJ_regency_and_capital_l_simp_chinese.yml').includes('WJ_capital_appoint_help: "任命"'));
for(const p of ['gui/WJ_tingyi.gui','gui/hd_baiguan_dragon_window.gui'])parse(read(p).replace(/\btypes\s+(\w+)\s*\{/g,'$1 = {').replace(/\btype\s+(\w+)\s*=\s*\w+\s*\{/g,'$1 = {').replace(/\b(?:blockoverride|block)\s+("[^"\n]+")\s*\{/g,'$1 = {'));
console.log('PASS capital Tingyi: expanded sub-empire celestial subjects / realm landless nobles; actual player picker and AI family selection; refresh poisoned/stale jurisdiction lists before commit; lawful counties / vassals and provincial heirs; imperial capital/private/fief/outside preservation; title/source/approval guards, native failure/no replay, cleanup/counts. Native succession/callbacks/layout pending.');

// Previous capital holder keeps level 5 until its one-day title-loss callback.
// Native level validation must still be enforced in the synchronous AI/player handoff.
for(const isAI of [false,true]){
 const f=setup();f.operator.is_ai=isAI;
 f.emperor.titles=f.emperor.titles.filter(t=>t!==f.kingdom&&t!==f.duchy);
 f.kingdom.holder=f.duchy.holder=f.old;f.old.titles.push(f.kingdom,f.duchy);f.old.contract=5;
 snapshot(f);assert(ready(f),'a real existing capital contract does not make the new nominee invalid');
 f.operator.vars.wj_ty_confirmed=1;commit(f);
 assert.equal(f.s.wj_ty_appointment_success,true,'synchronous handoff must release the old unique capital contract before assigning the new one');
 assert.equal(f.old.contract,3);assert.equal(f.nominee.contract,5);
 const release=f.s.contractWrites.find(write=>write.who===f.old&&write.level!==5);
 assert(release&&release.heldKingdom,'release the former capital contract while the former holder still owns the kingdom');
 assert(!f.s.deniedCapitalContract,'do not ignore native level validation to make the result green');
}
// Military contracts have their own native quota. A rejected fallback must not
// leave the unique Sili slot occupied or silently transfer the next holder's land.
for(const blocked of [false,true]){
 const f=setup();f.emperor.titles=f.emperor.titles.filter(t=>t!==f.kingdom&&t!==f.duchy);
 f.kingdom.holder=f.duchy.holder=f.old;f.old.titles.push(f.kingdom,f.duchy);f.old.contract=5;
 f.s.refuseMilitaryContract=true;f.old.districtHead=blocked;
 snapshot(f);assert(!f.s.contractWrites,'selection is read-only');f.operator.vars.wj_ty_confirmed=1;commit(f);
 if(blocked){
  assert.equal(f.s.wj_ty_appointment_success,false);
  assert(f.kingdom.holder===f.old&&f.duchy.holder===f.old,'do not grant titles while the old slot is blocked');
  assert(!f.s.started,'the title transaction must not start');
 }else{
  assert.equal(f.s.wj_ty_appointment_success,true);assert.equal(f.old.contract,0);assert.equal(f.nominee.contract,5);
 }
}
{
 const f=setup();f.emperor.titles=f.emperor.titles.filter(t=>t!==f.kingdom&&t!==f.duchy);
 f.kingdom.holder=f.duchy.holder=f.old;f.old.titles.push(f.kingdom,f.duchy);f.old.contract=5;f.s.refuseTitleChange=true;
 snapshot(f);f.operator.vars.wj_ty_confirmed=1;commit(f);
 assert.equal(f.s.wj_ty_appointment_success,false);
 assert(f.kingdom.holder===f.old&&f.duchy.holder===f.old);
 assert.equal(f.old.contract,5,'a refused title transfer returns the capital contract to its actual holder');
 assert.notEqual(f.nominee.contract,5);
}
{
 const f=setup();f.emperor.titles=f.emperor.titles.filter(t=>t!==f.kingdom&&t!==f.duchy);
 f.kingdom.holder=f.duchy.holder=f.old;f.old.titles.push(f.kingdom,f.duchy);f.old.contract=0;
 snapshot(f);commit(f);
 assert(!f.s.contractWrites,'an unapproved draft does not change any capital contract');
 assert.equal(f.old.contract,0);
}
console.log('PASS actual native capital-contract uniqueness, previous-holder cleanup, AI/player same transaction.');

// A nominal stale holder beyond the two reviewed offices is repaired by the
// same existing court reconciliation; foreign courts and current holders stay separate.
{
 const f=setup(),stale=f.person();stale.top_liege=f.emperor;stale.liege=f.emperor;stale.contract=5;f.s.people.push(stale);
 snapshot(f);f.operator.vars.wj_ty_confirmed=1;commit(f);
 assert.equal(f.s.wj_ty_appointment_success,true);assert.equal(stale.contract,3);assert.equal(f.nominee.contract,5);
}
{
 const f=setup();f.nominee.titles.push(f.kingdom);f.emperor.titles=f.emperor.titles.filter(t=>t!==f.kingdom);f.kingdom.holder=f.nominee;f.nominee.contract=5;
 snapshot(f);assert(ready(f));f.operator.vars.wj_ty_confirmed=1;commit(f);
 assert.equal(f.s.wj_ty_appointment_success,true);assert.equal(f.nominee.contract,5,'the actual new/current holder is not demoted');
}
{
 const f=setup();f.nominee.vars.hd_not_related=1;f.foreign.contract=5;
 snapshot(f);f.operator.vars.wj_ty_confirmed=1;commit(f);
 assert.equal(f.s.wj_ty_appointment_success,true);assert.equal(f.foreign.contract,5,'another court does not occupy the imperial slot');
}
console.log('PASS stale same-court slot cleanup, actual holder retention, foreign-court isolation.');

// The 190 story can use the native scripted move; the normal capital command then checks the timed flag.
{
  const story = defs('common/scripted_effects/zz_hd_palace_crisis_effects.txt').hd_move_dong_core_to_changan_effect;
  const holder = one(story, 'title:h_china.holder');
  const index = holder.children.findIndex(n => n.key === 'if' && n.children.some(x => x.key === 'set_realm_capital'));
  assert(index >= 0);
  const gate = one(defs('common/governments/00_government_types.txt').celestial_government, 'can_move_realm_capital').children;
  const changan = {}, luoyang = {};
  const runCapital = runner({
    effects: {}, triggers: {}, values: {},
    primitives: {
      game_start_date: (c, _, n) => c.start === n.value,
      has_title: c => c.owns,
      capital_county: (c, _, n) => n.op === '!=' ? c.capital_county !== changan : c.capital_county === changan,
    },
    onEffect(n, c) {
      if (n.key === 'set_realm_capital') {
        if (c.moveWorks) c.capital_county = changan;
        return true;
      }
      if (n.key === 'add_character_flag') {
        assert.equal(one(n, 'years').value, '1');
        c.flags.push(one(n, 'flag').value);
        return true;
      }
      return false;
    },
  });
  for (const [start, capital, moveWorks, locked] of [
    ['190.1.1', luoyang, true, true], ['190.1.1', luoyang, false, false],
    ['190.1.1', changan, true, false], ['184.1.1', luoyang, true, false],
  ]) {
    const ruler = { start, capital_county: capital, owns: true, moveWorks, flags: [] };
    runCapital.execute(holder.children.slice(index, index + 2), ruler, {});
    assert.equal(runCapital.check(gate, ruler, {}), !locked);
  }
  console.log('PASS: 190 story capital move starts one-year native command gate only after a real move');
}

// Diagnose only the post-transfer contract stage, using the actual subject state.
const failedCommit = effects.WJ_ty_capital_commit.children.find(entry => entry.key === 'if'
 && one(entry, 'limit').children.some(condition => condition.key === 'scope:wj_ty_appointment_success'));
const contractDiagnostics = failedCommit.children.find(entry => entry.key === 'if'
 && one(entry, 'limit').children.some(condition => condition.key === 'scope:wj_ty_capital_failure_stage'
  && condition.value === 'flag:capital_contract'));
assert.equal(one(contractDiagnostics, 'limit').children[0].value, 'flag:capital_contract');
for (const [kind, message] of [
 ['government', 'government is not celestial'],
 ['group', 'no celestial province contract group'],
 ['warlord', 'still holds the warlord primary title'],
 ['identity', 'no longer meets the actual capital-holder identity'],
 ['occupied', 'another subject still occupies the unique capital slot'],
 ['write', 'native obligation write did not take effect'],
]) {
 const sample = setup();
 sample.kingdom.holder = sample.nominee;
 sample.nominee.titles.push(sample.kingdom);
 sample.nominee.liege = sample.emperor;
 sample.nominee.contract = 0;
 Object.assign(sample.s, {
  wj_ty_target: sample.nominee,
  wj_ty_capital_failure_stage: 'flag:capital_contract',
 });
 if (kind === 'government') sample.nominee.governmentFlags = [];
 if (kind === 'group') sample.nominee.provinceContractMissing = true;
 if (kind === 'warlord') sample.nominee.primary_title.vars.hd_warlord = 1;
 if (kind === 'identity') sample.nominee.is_adult = false;
 if (kind === 'occupied') sample.old.contract = 5;
 r.execute([contractDiagnostics], sample.operator, sample.s);
 assert.equal(sample.s.errorMessages.length, 1);
 assert(sample.s.errorMessages[0].includes(message), kind);
 if (kind === 'occupied') assert.equal(sample.s.wj_ty_capital_other_sili, sample.old);
 assert.equal(sample.kingdom.holder, sample.nominee, 'diagnostics must not regrant a delivered title');
 assert.equal(sample.nominee.contract, 0, 'diagnostics must not bypass native contract validation');
}
console.log('PASS six actual post-transfer contract failure reasons; logging leaves granted titles and contract qualification intact.');
