'use strict';
// Execute the production presentation effects; CK3 iterators and membership are explicit fixtures.
const assert=require('node:assert/strict');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=p=>byName(parse(read(p))),walk=n=>[n,...(n.children||[]).flatMap(walk)];
const guis=defs('common/scripted_guis/WJ_military_transfer_guis.txt');
const effects={...defs('common/scripted_effects/WJ_district_ui_effects.txt'),...defs('common/scripted_effects/WJ_central_army_effects.txt'),...defs('common/scripted_effects/WJ_district_people_effects.txt'),...defs('common/scripted_effects/WJ_military_transfer_effects.txt')};
const triggers={...defs('common/scripted_triggers/WJ_military_transfer_triggers.txt'),...defs('common/scripted_triggers/WJ_military_rank_names.txt')};
const values=defs('common/script_values/WJ_military_rank_values.txt');
let engine;
const fields=['limit','list','variable','max','order_by','check_range_bounds'];
const body=n=>n.children.filter(x=>!fields.includes(x.key));
engine=runner({triggers,values,effects,primitives:{
 has_variable_list:(c,s,n)=>(c.lists?.[n.value]||[]).length>0,
 has_trait:(c,s,n)=>c.traits.includes(n.value),
 has_court_position:()=>false,
 any_court_position_holder:()=>false,
 vassal_contract_has_flag:(c,s,n)=>(c.contracts||[]).includes(n.value),
 WJ_dd_member_trigger:(c,s,n)=>!!c.core===(n.value==='yes'),
 WJ_dd_head_trigger:(c,s,n)=>!!c.dudu===(n.value==='yes'),
 WJ_zw_valid:(c,s,n)=>!!c.zhongwai===(n.value==='yes'),
 WJ_dasima_retention_trigger:(c,s,n)=>!!c.dasimaValid===(n.value==='yes'),
 WJ_inner_emperor_trigger:(c)=>c.emperor===true,
 has_title:(c,s,n)=>c.titles.includes(n.value),
 WJ_contract_sanjie_visible_trigger:(c,s,n)=>c.military===(n.value==='yes'),
 WJ_dd_member_of_core_trigger:(c,s,n,p)=>c.core===engine.resolve(one(n,'CORE').value,c,s,p),
 custom_tooltip:(c,s,n,p)=>engine.check(n.children.filter(x=>x.key!=='text'),c,s,p),
 any_vassal_or_below:(c,s,n,p)=>c.descendants.some(x=>engine.check(n.children,x,{...s,prev:c},p)),
 variable_list_size:(c,s,n)=>{const v=one(n,'value');assert.equal(v.op,'>');return (c.lists[one(n,'name').value]||[]).length>Number(v.value);},
},onEffect(n,c,s,p){
 if(n.key==='clear_saved_scope'){delete s[n.value];return true;}
 if(['random_vassal_or_below','random_court_position_holder'].includes(n.key)){
  const selected=(n.key==='random_vassal_or_below'?c.descendants:[]).find(x=>engine.check(one(n,'limit').children,x,{...s,prev:c},p));
  if(selected){const prev=s.prev;s.prev=c;engine.execute(body(n),selected,s,p);s.prev=prev;}return true;
 }
 if(n.key==='save_temporary_scope_as'){s[n.value]=c;return true;}
 if(n.key==='clear_variable_list'){(c.lists||={})[n.value]=[];return true;}
 if(n.key==='add_to_variable_list'){
  (c.lists[one(n,'name').value]||=[]).push(engine.resolve(one(n,'target').value,c,s,p));return true;
 }
 if(n.key==='add_to_list'){(s[n.value]||=[]).push(c);return true;}
 if(n.key==='remove_from_list'){s[n.value]=(s[n.value]||[]).filter(x=>x!==c);return true;}
 // Roster fixtures have no troops; the live-reference cases are in military_tooltips.cjs.
 if(['every_maa_regiment','every_held_title','every_owned_title_maa_regiment'].includes(n.key)){
  const list=n.key==='every_maa_regiment'?c.maa||[]:n.key==='every_held_title'?c.titles||[]:c.regiments||[];
  for(const item of list){
   // Older roster fixtures store title IDs; native held-title iterators yield Title scopes.
   const titleScope=typeof item==='string'?((c.titleScopes||={})[item]||={id:item,lists:{},regiments:[]}):item;
   const prev=s.prev;s.prev=c;engine.execute(n.children,titleScope,s,p);s.prev=prev;
  }return true;
 }
 if(['ordered_vassal_or_below','every_vassal_or_below','every_vassal','ordered_vassal','every_in_list','ordered_in_list'].includes(n.key)){
  const list=['every_vassal','ordered_vassal'].includes(n.key)?c.vassals||[]:n.key.includes('vassal')?c.descendants:
   n.children.some(x=>x.key==='list')?s[one(n,'list').value]||[]:c.lists[one(n,'variable').value]||[];
  for(const x of [...list]){
   const prev=s.prev;s.prev=c;
   if(engine.check(n.children.find(x=>x.key==='limit')?.children||[],x,s,p))engine.execute(body(n),x,s,p);
   s.prev=prev;
  }
  return true;
 }
 return false;
}});
function person(trait,tier=2,military=true){
 const c={is_alive:true,is_at_war:false,governmentFlags:['government_is_celestial'],military,traits:trait?[trait]:[],titles:[],highest_held_title_tier:tier,vars:{},lists:{},descendants:[]};
 c.primary_title={vars:{},lists:{}};return c;
}
const traits=Object.keys(defs('common/traits/WJ_military_rank_traits.txt'));
let cases=0;
for(const trait of traits)for(const tier of [2,3,4,5]){
 const realm=person(null,6),actor=person(null),head=person(null),c=person(trait,tier),outsider=person(trait,tier);
 for(const x of [realm,actor,head,c,outsider])x.top_liege=realm;
 head.dudu=true;head.core=head.primary_title;c.core=head.primary_title;outsider.core={};head.descendants=[];realm.descendants=[head,c,outsider];
 const s={root:actor,person:head,wj_dd_people_batch_viewer:actor,wj_dd_people_candidates:[outsider]};
 assert(engine.check(one(guis.WJ_mt_ui_subordinates,'is_valid').children,actor,s));
 engine.execute(one(guis.WJ_mt_ui_subordinates,'effect').children,actor,s);
 const general=engine.number(values.WJ_mr_current_rank,c,{root:actor})>=4;
 assert.deepEqual(actor.lists.wj_mt_subordinates,[c]);
 assert.deepEqual(actor.lists[general?'wj_mt_subordinate_generals':'wj_mt_subordinate_officers'],[c]);
 assert.deepEqual(actor.lists[general?'wj_mt_subordinate_officers':'wj_mt_subordinate_generals'],[]);
 c.core=head.primary_title;
 engine.run('WJ_dd_refresh_district_people_effect',head,{root:head});
 assert.deepEqual(head.primary_title.lists.wj_dd_ui_officers,[c]);
 assert.deepEqual(head.primary_title.lists[general?'wj_dd_ui_general_cards':'wj_dd_ui_officer_tiles'],[c]);
 assert.deepEqual(head.primary_title.lists[general?'wj_dd_ui_officer_tiles':'wj_dd_ui_general_cards'],[]);
 engine.execute(one(guis.WJ_mt_ui_subordinates_close,'effect').children,actor,s);
 assert(!actor.vars.wj_mt_subordinate_head);assert.deepEqual(actor.lists.wj_mt_subordinate_generals,[]);
 cases++;
}
// No trait gate is added to either original pool. A contract-only officer stays visible.
const emperor=person(null,6),actor=person(null),head=person(null),unranked=person(null);
for(const c of [actor,head,unranked,emperor])c.top_liege=emperor;
head.dudu=true;head.core=head.primary_title;head.descendants=[];emperor.descendants=[head,unranked];unranked.core=head.primary_title;
engine.execute(one(guis.WJ_mt_ui_subordinates,'effect').children,actor,{root:actor,person:head});
assert.deepEqual(actor.lists.wj_mt_subordinate_officers,[unranked]);
engine.run('WJ_dd_refresh_district_people_effect',head,{root:head});assert.deepEqual(head.primary_title.lists.wj_dd_ui_officer_tiles,[unranked]);
for(const invalid of ['civilian','foreign','dead']){
 const a=person(null),h=person(null);a.top_liege=emperor;h.top_liege=emperor;h.dudu=true;
 if(invalid==='civilian'){h.dudu=false;h.descendants=[person(null,2,false)];}
 if(invalid==='foreign'){h.descendants=[unranked];h.top_liege={};}
 if(invalid==='dead'){h.descendants=[unranked];h.is_alive=false;}
 assert(!engine.check(one(guis.WJ_mt_ui_subordinates,'is_valid').children,a,{root:a,person:h}));
 engine.execute(one(guis.WJ_mt_ui_subordinates,'effect').children,a,{root:a,person:h});
 assert(!a.vars.wj_mt_subordinate_head,'guard is rechecked at execution');
}
const emptyHead=person(null);emptyHead.dudu=true;emptyHead.top_liege=emperor;
assert(engine.check(one(guis.WJ_mt_ui_subordinates,'is_valid').children,actor,{root:actor,person:emptyHead}),'a real empty district still opens');
engine.execute(one(guis.WJ_mt_ui_subordinates,'effect').children,actor,{root:actor,person:emptyHead});
assert.deepEqual(actor.lists.wj_mt_subordinates,[]);
assert.equal(actor.vars.wj_mt_subordinate_head,emptyHead);
const districtRefresh=defs('common/scripted_effects/WJ_district_people_effects.txt').WJ_dd_refresh_district_people_effect;
assert(walk(districtRefresh).some(n=>n.key==='WJ_dd_member_of_core_trigger'),'reuse the actual district membership provider');
assert(walk(districtRefresh).some(n=>n.key==='WJ_mr_current_rank'&&n.op==='>='&&n.value==='4'),'ordinary generals join the half-body group');
assert(walk(one(guis.WJ_mt_ui_subordinates,'effect')).some(n=>n.key==='WJ_mt_open_subordinates'));
console.log(`PASS: ${traits.length} real rank traits / ${cases} rank-title cases in both production lists; separate membership scopes, no duplicate primary, rank-0 military-contract fallback, real empty district / stale opening guard, and cleanup. Native engine NOT_RUN.`);

// Main-page filtering now excludes district membership, not ordinary indirect officers.
// Mixed senior/junior, Sili and indirect cases execute in central_army_roster.cjs.
const centralSource=read('common/scripted_guis/WJ_military_transfer_guis.txt');
assert(!centralSource.includes('councillor:minister_grand_marshal'),'do not use the invalid parameterized councillor link');
const realm=person(null,6),viewer=person(null,2,false),general=person('WJ_mr_jiangjun_huwei'),officer=person('WJ_mr_xiaowei_huqiang'),nested=person(null);
for(const c of [realm,viewer,general,officer,nested])c.top_liege=realm;
realm.emperor=true;realm.titles=['title:h_china'];realm.vassals=[general,officer];realm.descendants=[general,officer,nested];general.descendants=[nested];
for(const c of [viewer,general,officer])c.liege=realm;nested.liege=general; // Native vassal iteration always supplies this relation.
const generalUnit={id:'general-unit'},officerUnit={id:'officer-unit'};
general.maa=[generalUnit];officer.maa=[officerUnit];
engine.execute(one(guis.WJ_mt_ui_central,'effect').children,viewer,{root:viewer});
assert.deepEqual(viewer.lists.wj_mt_generals,[general]);
assert.deepEqual(viewer.lists.wj_mt_officials,[officer]);
assert(!Object.values(viewer.lists).some(list=>list.includes(nested)),'an unranked contract alone is not an actual military trait');
assert.deepEqual(general.lists.wj_mt_detail_personal,[generalUnit]);
assert.deepEqual(officer.lists.wj_mt_detail_personal,[officerUnit]);
assert.equal(viewer.vars.wj_mt_viewer,viewer);assert.equal(viewer.vars.wj_mt_realm,realm);
console.log('PASS: direct central opening, recursive subordinate lists and live troop references; no invalid councillor link.');
