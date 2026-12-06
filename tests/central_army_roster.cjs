"use strict";
// Execute production command/roster/grant predicates. Only native transactions,
// title iteration and contract/law mutations below are fixtures, not engine proof.
const assert=require('node:assert/strict');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=p=>byName(parse(read(p))),walk=n=>[n,...(n.children||[]).flatMap(walk)];
const triggers={...defs('common/scripted_triggers/WJ_military_transfer_triggers.txt'),...defs('common/scripted_triggers/WJ_military_rank_names.txt'),...defs('common/scripted_triggers/WJ_sili_triggers.txt'),WJ_has_celestial_province_contract_trigger:defs('common/scripted_triggers/WJ_han_jin_office_triggers.txt').WJ_has_celestial_province_contract_trigger};
const effects={...defs('common/scripted_effects/WJ_central_army_effects.txt'),...defs('common/scripted_effects/WJ_military_rank_names.txt'),...defs('common/scripted_effects/WJ_military_rank_workflow.txt'),...defs('common/scripted_effects/WJ_district_effects.txt'),...defs('common/scripted_effects/WJ_military_transfer_effects.txt')};
const values=defs('common/script_values/WJ_military_rank_values.txt'),guis={...defs('common/scripted_guis/WJ_military_transfer_guis.txt'),...defs('common/scripted_guis/WJ_central_army_guis.txt')};
const ids=['e_minister_grand_marshal'];
const body=n=>n.children.filter(x=>!['limit','variable','type','order_by','max','check_range_bounds'].includes(x.key));
const descendants=c=>(c.vassals||[]).flatMap(v=>[v,...descendants(v)]);
const positionHolders=(c,n)=>people.filter(v=>v.courtPositions?.[one(n,'type').value]===c);
const yes=(v,n)=>Boolean(v)===(n.value==='yes');
let engine,people,titles,transactions;
engine=runner({effects,triggers,values,primitives:{
 has_variable_list:(c,s,n)=>(c.lists[n.value]||[]).length>0,
 target_is_de_jure_liege_or_above:(c,s,n,p)=>{const target=engine.resolve(n.value,c,s,p);for(let t=c;t;t=t.de_jure_liege)if(t===target)return true;return false;},
 WJ_inner_emperor_trigger:(c,s,n)=>yes(c.emperor,n),
 WJ_zw_valid:(c,s,n)=>yes(c.zhongwai,n),
 WJ_dd_head_trigger:(c,s,n)=>yes(c.dudu,n),
 WJ_dd_member_trigger:(c,s,n)=>yes(c.districtMember,n),
 WJ_dd_member_of_core_trigger:(c,s,n,p)=>c.core===engine.resolve(one(n,'CORE').value,c,s,p),
 is_at_war_with:()=>false,
 WJ_contract_sanjie_visible_trigger:(c,s,n)=>yes(c.military,n),
 WJ_dasima_retention_trigger:(c,s,n)=>yes(c.dasimaValid,n),
 WJ_mr_starting_eligible:()=>false,
 has_trait:(c,s,n)=>c.traits.includes(n.value),
 has_court_position:(c,s,n)=>!!c.courtPositions?.[n.value],
 is_court_position_employer:(c,s,n,p)=>c.courtPositions?.[one(n,'court_position').value]===engine.resolve(one(n,'who').value,c,s,p),
 any_vassal_or_below:(c,s,n,p)=>descendants(c).some(v=>engine.check(n.children,v,{...s,prev:c},p)),
 any_court_position_holder:(c,s,n,p)=>positionHolders(c,n).some(v=>engine.check(body(n),v,{...s,prev:c},p)),
 vassal_contract_has_flag:(c,s,n)=>c.contracts.includes(n.value),
 has_title_law:(c,s,n)=>(c.laws||[]).includes(n.value),
 has_subject_contract_group:(c,s,n)=>n.value==='celestial_vassal',
 tgp_is_any_minister:(c,s,n)=>yes(c.nativeMinister,n),
 tgp_has_minister_title:(c,s,n)=>yes(c.nativeMinister,n),
 is_vassal_or_below_of:(c,s,n,p)=>{const owner=engine.resolve(n.value,c,s,p);for(let next=c.liege;next;next=next.liege)if(next===owner)return true;return false;},
 is_target_in_variable_list:(c,s,n,p)=>(c.lists[one(n,'name').value]||[]).includes(engine.resolve(one(n,'target').value,c,s,p)),
 variable_list_size:(c,s,n)=>{const value=one(n,'value');assert.equal(value.op,'>');return (c.lists[one(n,'name').value]||[]).length>Number(value.value);},
},onEffect(n,c,s,p){
 if(n.key==='trigger_event'){(c.events||=[]).push(n.value||one(n,'on_action')?.value);return true;}
 if(n.key==='save_temporary_scope_as'){s[n.value]=c;return true;}
 if(n.key==='clear_saved_scope'){delete s[n.value];return true;}
 if(n.key==='clear_variable_list'){c.lists[n.value]=[];return true;}
 if(n.key==='add_to_variable_list'){(c.lists[one(n,'name').value]||=[]).push(engine.resolve(one(n,'target').value,c,s,p));return true;}
 if(n.key==='remove_list_variable'){const k=one(n,'name').value,t=engine.resolve(one(n,'target').value,c,s,p);c.lists[k]=(c.lists[k]||[]).filter(x=>x!==t);return true;}
 if(['random_vassal_or_below','random_court_position_holder'].includes(n.key)){
  const source=n.key==='random_vassal_or_below'?descendants(c):positionHolders(c,n);
  const selected=source.find(v=>engine.check(n.children.find(x=>x.key==='limit')?.children||[],v,{...s,prev:c},p));
  if(selected){const prev=s.prev;s.prev=c;engine.execute(body(n),selected,s,p);s.prev=prev;}return true;
 }
 if(['every_held_title','every_vassal','ordered_vassal','every_vassal_or_below','ordered_vassal_or_below','every_in_list','every_maa_regiment','every_owned_title_maa_regiment'].includes(n.key)){
  const list=n.key==='every_held_title'?c.titles:['every_vassal_or_below','ordered_vassal_or_below'].includes(n.key)?descendants(c):['every_vassal','ordered_vassal'].includes(n.key)?c.vassals:n.key==='every_in_list'?c.lists[one(n,'variable').value]||[]:[];
  for(const x of [...list]){const prev=s.prev;s.prev=c;if(engine.check(n.children.find(x=>x.key==='limit')?.children||[],x,s,p))engine.execute(body(n),x,s,p);s.prev=prev;}return true;
 }
 if(n.key==='remove_trait'){c.traits=c.traits.filter(t=>t!==n.value);return true;}
 if(n.key==='add_title_law'){(c.laws||=[]).push(n.value);return true;}
 if(n.key==='vassal_contract_set_obligation_level'){
  const type=one(n,'type').value,level=Number(one(n,'level').value);c['vassal_contract_obligation_level:'+type]=level;
  if(type==='celestial_ministry_obligations'){c.contracts=c.contracts.filter(f=>f!=='celestial_grand_marshal_obligation');if(level===2)c.contracts.push('celestial_grand_marshal_obligation');}return true;
 }
 if(n.key==='create_title_and_vassal_change'){
  const t={type:one(n,'type').value,titles:[],lieges:[]};transactions.push(t);s[one(n,'save_scope_as').value]=t;return true;
 }
 if(n.key==='change_title_holder'){engine.resolve(one(n,'change').value,c,s,p).titles.push([c,engine.resolve(one(n,'holder').value,c,s,p)]);return true;}
 if(n.key==='change_liege'){engine.resolve(one(n,'change').value,c,s,p).lieges.push([c,engine.resolve(one(n,'liege').value,c,s,p)]);return true;}
 if(n.key==='resolve_title_and_vassal_change'){
  const t=engine.resolve(n.value,c,s,p);
  for(const [title,holder]of t.titles){if(title.holder)title.holder.titles=title.holder.titles.filter(x=>x!==title);title.holder=holder;title.is_title_created=true;holder.titles.push(title);}
  for(const [person,liege]of t.lieges){if(person.liege)person.liege.vassals=person.liege.vassals.filter(x=>x!==person);person.liege=liege;liege.vassals.push(person);person.is_independent_ruler=false;}
  return true;
 }
 if(n.key==='set_capital_county'){c.capital_county=engine.resolve(n.value,c,s,p);return true;}
 if(n.key==='set_primary_title_to'){c.primary_title=engine.resolve(n.value,c,s,p);c.highest_held_title_tier=c.primary_title.tier;return true;}
 return false;
}});
function make(id,tier=4,military=false){
 const c={id,is_alive:true,is_ai:false,is_adult:true,is_imprisoned:false,is_independent_ruler:false,is_landed:true,is_at_war:false,
 governmentFlags:['government_is_celestial'],is_ruler:true,military,contracts:[],traits:military?['WJ_mr_xiaowei_huqiang']:[],courtPositions:{},vars:{},lists:{},titles:[],vassals:[],highest_held_title_tier:tier,min_title_maa_tier:3,
 'vassal_contract_obligation_level:WJ_sanjie':3,'vassal_contract_obligation_level:celestial_ministry_obligations':0};
 c.primary_title={id:id+'-title',tier,holder:c,vars:{},lists:{},is_noble_family_title:false};c.titles.push(c.primary_title);people.push(c);link(c);link(c.primary_title);return c;
}
function link(c){for(const [id,t]of Object.entries(titles))c['title:'+id]=t;}
function child(c,liege){c.liege=liege;c.top_liege=liege.top_liege;liege.vassals.push(c);return c;}
function realm(){
 people=[];titles={};transactions=[];
 for(const id of ['h_china','k_capital',...ids])titles[id]={id,tier:id==='h_china'?6:id==='k_capital'?4:5,is_noble_family_title:false,is_title_created:false,vars:{},lists:{},laws:[]};
 Object.values(titles).forEach(link);
 const emperor=make('emperor',6);emperor.emperor=true;emperor.is_independent_ruler=true;emperor.top_liege=emperor;emperor.primary_title=titles.h_china;emperor.titles=[titles.h_china];titles.h_china.holder=emperor;titles.h_china.is_title_created=true;emperor.capital_county={id:'capital',kingdom:titles.k_capital};
 const viewer=child(make('viewer'),emperor),zw=child(make('zw'),emperor),dasima=child(make('dasima',4,false),emperor);zw.zhongwai=true;zw.traits=['WJ_zhongwai'];emperor.diarch=zw;dasima.dasimaValid=true;dasima.courtPositions.WJ_dasima_court_position=emperor;emperor.vars.wj_dasima_holder=dasima;
 return {emperor,viewer,zw,dasima};
}
const check=(name,c,s={root:c},p={})=>engine.check(triggers[name].children,c,s,p);
function hold(c,id){const t=titles[id];if(t.holder)t.holder.titles=t.holder.titles.filter(x=>x!==t);t.holder=c;t.is_title_created=true;c.titles.push(t);return t;}
function roster(viewer,owner){engine.run('WJ_ca_rebuild_roster',viewer,{root:viewer,person:owner});}
// Both real GUI callers are supported: explicit council owner and legacy top-liege fallback.
{
 const {emperor,viewer}=realm(),entry=one(guis.WJ_mt_ui_central,'effect').children;
 for(const scopes of [{root:viewer},{root:viewer,person:emperor}]){
  engine.execute(entry,viewer,scopes);assert.equal(viewer.vars.wj_mt_realm,emperor);
  assert.deepEqual(viewer.lists.wj_ca_emperor,[emperor]);
 }
 const before=viewer.lists.wj_ca_emperor;
 const invalid=child(make('not-an-emperor'),emperor);
 engine.execute(entry,viewer,{root:viewer,person:invalid});
 assert.equal(viewer.lists.wj_ca_emperor,before,'invalid explicit owner cannot rebuild via the fallback');
}
// Latest user design: Zhongwai > Dasima > emperor outside; Zhongwai > emperor inside.
for(const ds of [false,true])for(const z of [false,true])for(const shared of [false,true]){
 const {emperor,viewer,zw,dasima}=realm();
 zw.zhongwai=z;zw.traits=z?['WJ_zhongwai']:[];
 dasima.courtPositions=ds&&!shared?{WJ_dasima_court_position:emperor}:{};
 if(shared)zw.courtPositions=ds?{WJ_dasima_court_position:emperor}:{};
 const central=z?zw:emperor,external=z?zw:ds?(shared?zw:dasima):emperor;
 roster(viewer,emperor);
 assert.equal(viewer.vars.wj_ca_central_head,central);assert.equal(viewer.vars.wj_ca_external_head,external);
 assert.deepEqual(viewer.lists.wj_ca_emperor,[emperor],'one right-hand emperor even when personally commanding');
 for(const c of [emperor,zw,dasima,viewer]){
  assert.equal(check('WJ_ca_central_commander',c),c===central);
  assert.equal(check('WJ_ca_external_commander',c),c===external);
 }
 assert(!check('WJ_mt_authority',viewer),'display cache does not grant authority');
}
{
 const {emperor,viewer,zw,dasima}=realm();
 const head=child(make('district-head',4,true),emperor);head.dudu=true;head.districtMember=true;head.core=head.primary_title;
 const senior=child(make('senior',4,true),emperor);senior.traits=['WJ_mr_jiangjun_zhengdong'];
 const general=child(make('general',4,true),emperor);general.traits=['WJ_mr_jiangjun_yangwu'];
 const middle=child(make('indirect-middle',3,true),general);middle.traits=['WJ_mr_zhonglang_bei'];
 const colonel=child(make('indirect-colonel',2,true),middle);
 const member=child(make('same-tier-member',4,true),emperor);member.districtMember=true;member.core=head.primary_title;
 member.traits=['WJ_mr_jiangjun_zhendong'];member.military=true;
 const lowerMember=child(make('lower-member',2,true),member);lowerMember.districtMember=true;lowerMember.core=head.primary_title;
 const civil=child(make('civil-chancellor',5,false),emperor);civil.nativeMinister=true;
 const contractOnly=child(make('contract-only',3,true),emperor);contractOnly.traits=[];
 const sili=child(make('sili',4,true),emperor);sili.contracts=['WJ_celestial_province_sili'];
 roster(viewer,emperor);
 assert.deepEqual(viewer.lists.wj_ca_dudus,[head]);assert.deepEqual(viewer.lists.wj_ca_generals,[senior,general]);
 assert.deepEqual(viewer.lists.wj_ca_zhonglang,[middle]);assert.deepEqual(viewer.lists.wj_ca_xiaowei,[colonel,sili]);
 const main=[...viewer.lists.wj_ca_dudus,...viewer.lists.wj_ca_generals,...viewer.lists.wj_ca_officers];
 assert.equal(new Set(main).size,main.length);
 for(const p of [member,lowerMember,civil,contractOnly,emperor,zw,dasima])assert(!main.includes(p),'no civilian, district member, commander or extra emperor in outer roster');
 assert(!viewer.lists.wj_ca_courts.length&&!viewer.lists.wj_ca_sili.length,'retired court-title groups are empty');
 for(const p of [head,member,lowerMember])assert(!check('WJ_mt_person_allowed',p,{root:dasima},{OP:dasima}),'Dasima never gains district participants through his office');
 for(const p of [emperor,zw,senior])assert(!check('WJ_mt_person_allowed',p,{root:dasima},{OP:dasima}),'other external command follows current takeover order');
 head.contracts=[];head['vassal_contract_obligation_level:WJ_sanjie']=0;
 assert(check('WJ_mt_person_allowed',member,{root:head},{OP:head}),'same-tier district member is not required to be a direct vassal');
 assert(check('WJ_mt_person_allowed',lowerMember,{root:head},{OP:head}));
 assert(!check('WJ_mt_person_allowed',general,{root:head},{OP:head}),'local district cannot reach an unrelated officer');
 for(const [person,canOpen] of [[head,true],[zw,true],[dasima,false],[emperor,false]]){
  person.vars.wj_mt_subordinate_head=head;
  assert.equal(engine.check(one(guis.WJ_mt_ui_district_commander,'is_shown').children,person,{root:person}),canOpen);
 }
 zw.traits=[];
 assert(check('WJ_mt_person_allowed',general,{root:dasima},{OP:dasima}),'Dasima covers external forces only after Zhongwai is vacant');
 assert(!check('WJ_mt_person_allowed',lowerMember,{root:dasima},{OP:dasima}));
 zw.traits=['WJ_zhongwai'];
 viewer.vars.wj_mt_subordinate_head=head;
 assert(!engine.check(one(guis.WJ_mt_ui_district_commander,'is_shown').children,viewer,{root:viewer}));
 dasima.courtPositions={};assert(!check('WJ_mt_person_allowed',member,{root:dasima},{OP:dasima}),'office loss is checked beyond display cache');
 for(const p of [emperor,senior,middle,colonel,civil])assert(!check('WJ_ca_jurisdiction_head',p),'only real districts open jurisdiction');
 sili.districtMember=true;roster(viewer,emperor);assert(!viewer.lists.wj_ca_officers.includes(sili),'no former capital exception bypasses district filtering');
}
{
 const {emperor,viewer,zw,dasima}=realm(),civil=child(make('civil',5,false),emperor);
 emperor.vars.wj_dasima_holder=civil;civil.vars.wj_dasima_emperor=emperor;
 roster(viewer,emperor);assert.equal(viewer.vars.wj_ca_external_head,zw,'actual Zhongwai takes precedence; stale Dasima caches grant nothing');
 delete emperor.diarch;zw.zhongwai=false;roster(viewer,emperor);assert.equal(viewer.vars.wj_ca_central_head,zw,'identity comes from WJ_zhongwai trait');
 zw.traits=[];roster(viewer,emperor);assert.equal(viewer.vars.wj_ca_external_head,dasima);
 dasima.courtPositions={};civil.courtPositions.WJ_dasima_court_position=emperor;roster(viewer,emperor);
 assert.equal(viewer.vars.wj_ca_external_head,civil,'actual Dasima may be a civil court officer without military traits');
 assert(check('WJ_mt_dasima',civil));
 civil.courtPositions={};roster(viewer,emperor);assert.equal(viewer.vars.wj_ca_external_head,emperor);
 const foreign=make('foreign',6,false);foreign.top_liege=foreign;civil.courtPositions.WJ_dasima_court_position=foreign;
 assert(!check('WJ_mt_dasima',civil),'another employer is not the Han court appointment');
}
{
 const {emperor,zw}=realm();roster(zw,emperor);const gate=one(guis.WJ_ca_ui_central_commander,'is_shown');
 assert(engine.check(gate.children,zw,{root:zw}));
 const foreign=make('foreign',6);foreign.top_liege=foreign;roster(zw,foreign);
 assert(!engine.check(gate.children,zw,{root:zw}),'viewing another court never grants its toolbar');
 assert(check('WJ_ca_central_commander',zw));
}
const fs=require('node:fs');
for(const id of ['piaoqi','cheqi','wei'])assert(!read('common/landed_titles/01_landed_titles.txt').includes('e_WJ_military_'+id));
for(const f of ['events/WJ_central_army_events.txt','common/character_interactions/WJ_central_army_interactions.txt','common/on_action/WJ_central_army_on_actions.txt'])assert(!fs.existsSync(f),'withdrawn grant has no entry or startup hook');
assert(!read('common/scripted_effects/WJ_central_army_effects.txt').includes('change_title_holder'));
const names=defs('common/customizable_localization/WJ_central_army_loc.txt');
function selectedText(id,c){const n=names[id].children.filter(n=>n.key==='text').find(n=>!one(n,'trigger')||engine.check(one(n,'trigger').children,c,{root:c}));return one(n,'localization_key').value;}
{
 const {emperor,dasima,zw}=realm();
 assert.equal(selectedText('WJ_ca_left_external_name',dasima),'WJ_ca_dasima_name');
 assert.equal(selectedText('WJ_ca_left_central_name',zw),'WJ_ca_zhongwai_name');
 zw.courtPositions.WJ_dasima_court_position=emperor;
 assert.equal(selectedText('WJ_ca_left_external_name',zw),'WJ_ca_zhongwai_name','shared office follows Zhongwai priority');
 assert.equal(selectedText('WJ_ca_card_name',emperor),'WJ_ca_emperor_name');
}
console.log('PASS: live command priority, single emperor, actual trait/court-office roles, indirect military roster, district-only jurisdiction, generals separate from both junior ranks, exclusive and local district authority, stale/foreign roles and retired three-court grants. Native engine NOT_RUN.');

// Every real colonel trait reaches its own static UI list, including indirect officers.
{
 const rankOne=values.WJ_mr_current_rank.children.find(n=>n.key==='if'&&n.children.some(c=>c.key==='value'&&c.value==='1'));
 const allColonels=walk(rankOne).filter(n=>n.key==='has_trait').map(n=>n.value);assert.equal(allColonels.length,119);
 for(const trait of allColonels){
  const {emperor,viewer}=realm();const district=child(make('district',4,true),emperor);district.dudu=true;
  const parent=child(make('civil-intermediate',3,false),emperor);
  const officer=child(make(trait,2,true),parent);officer.traits=[trait];
  const member=child(make('district-'+trait,2,true),district);member.traits=[trait];member.districtMember=true;member.core=district.primary_title;
  roster(viewer,emperor);
  assert(viewer.lists.wj_ca_xiaowei.includes(officer),trait+' indirect non-district colonel is captured');
  assert(!viewer.lists.wj_ca_xiaowei.includes(member),trait+' district colonel is reserved for the district window');
  assert(!viewer.lists.wj_ca_zhonglang.includes(officer),trait+' cannot leak into the other tab');
 }
 console.log('PASS: all119 real colonel traits in the production roster; indirect officers included, district members excluded. CK3 native render NOT_RUN.');
}
