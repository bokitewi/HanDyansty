'use strict';
// Run: node tests/tingyi_new_laws.cjs. Native on_pass/rendering still need CK3.
const assert = require('node:assert/strict');
const {parse,read,byName,one,runner} = require('./helpers/ck3_effect_harness');
const defs = file => byName(parse(read(file)));
const effects = {...defs('common/scripted_effects/WJ_ty_law_matters_effects.txt'),...defs('common/scripted_effects/WJ_pq_effects.txt')};
effects.WJ_ty_note_recent=defs('common/scripted_effects/WJ_tingyi_effects.txt').WJ_ty_note_recent;
effects.WJ_ty_law_record_success = defs('common/scripted_effects/WJ_tingyi_effects.txt').WJ_ty_law_record_success;
const triggers = defs('common/scripted_triggers/WJ_ty_law_matters_triggers.txt');
triggers.WJ_regency_authority_three=defs('common/scripted_triggers/WJ_regency_manual_triggers.txt').WJ_regency_authority_three;
triggers.WJ_ty_no_selected_target=defs('common/scripted_triggers/WJ_tingyi_triggers.txt').WJ_ty_no_selected_target;
triggers.WJ_chengxiang_court_active=defs('common/scripted_triggers/WJ_court_context_triggers.txt').WJ_chengxiang_court_active;
const values = {...defs('common/script_values/WJ_ty_law_matters_values.txt'),
 WJ_ty_manager_index:defs('common/script_values/WJ_ty_new_matters_values.txt').WJ_ty_manager_index,
 ...defs('common/script_values/zz_hd_yizu_policy_values.txt'),
 ...defs('common/script_values/zz_hd_tax_law_values.txt'),
 ...defs('common/script_values/zz_hd_guanshang_values.txt')};
const personalities={11:['compassionate'],12:[],13:['greedy']};
const guis = defs('common/scripted_guis/WJ_ty_law_matters_guis.txt');
const groups = [
 [11,2,'hd_yizu_policy_law','hd_yizu_policy',3,'zz_hd_yizu_policy_laws'],
 [12,2,'hd_tax_law','hd_tax_law',5,'zz_hd_tax_laws'],
 [13,2,'hd_guanshang_law','hd_guanshang',2,'zz_hd_guanshang_laws'],
];
let r;
r = runner({effects,triggers,values,primitives:{
 tgp_has_access_to_ministry_trigger:()=>true,
 has_council_position:(c,s,n)=>c.job===n.value,
 is_councillor_of:(c,s,n,p)=>c.employer===r.resolve(n.value,c,s,p),
 is_diarch_valid_trigger:c=>!!c.fit,
 WJ_ty_session:c=>c.session, WJ_ty_roster_current:c=>c.current,
 has_realm_law:(c,s,n)=>c.laws.has(n.value),
 has_trait:(c,s,n)=>(c.traits||[]).includes(n.value),
 WJ_ty_manager_seat_ready:(c,s,n)=>Number(one(n,'SEAT').value)===c.manager,
 WJ_ty_actual_seat:c=>c.seat!=null,
 WJ_ty_new_ai_portfolio:(c,s,n)=>Number(one(n,'SEAT').value)===2&&c.reconsider,
},onEffect(n,c,s){
 if(n.key==='WJ_ty_reward_capture_votes') {
  s.wj_ty_manager_allowed=c.managerAllowed?1:0;
  s.wj_ty_final_score=c.score; s.wj_ty_final_threshold=650;
 } else if(n.key==='add_realm_law') {
  if(!c.reject) { c.laws=new Set([n.value]); c.applied.push(n.value); }
  // The on_pass handoff is native. Simulate both outcomes and check the production result trigger.
  if(n.value==='WJ_grand_chengxiang_law'&&c.install)c.diarch=c['title:e_WJ_minister_cheng_xiang'].holder;
 } else if(n.key==='WJ_ty_law_notice') {
  c.notices.push({result:one(n,'RESULT').value,id:s.wj_ty_law_notice_id});
 } else if(n.key==='WJ_ty_law_prepare') {
  c.vars.wj_ty_law_kind=Number(one(n,'KIND').value);
 } else if(n.key==='WJ_ty_new_ai_finish') c.aiSubmitted=true;
 else if(n.key==='WJ_ty_finish_case') c.finished=true;
 else return false;
 return true;
}});
let count=0;
for(const install of [false,true]){
 const emperor={vars:{},is_ai:false,gold:0,prestige:0,piety:0,influence:0,treasury:0,laws:new Set(['grand_marshal_law','celestial_bureaucracy_2']),applied:[],governmentFlags:['government_is_celestial'],diarch:{},install};
 const author={is_ai:false,vars:{wj_ty_emperor:emperor,wj_ty_topic:8,wj_ty_law_kind:3,wj_ty_tier:1},session:true,current:true,score:750,managerAllowed:true,notices:[]};
 author.vars.wj_ty_proposer=author;
 const seat={holder:null},office='title:e_WJ_minister_cheng_xiang';
 const minister={is_alive:true,employer:emperor,liege:emperor,job:'WJ_minister_cheng_xiang',fit:true};
 author[office]=emperor[office]=seat;
 author['title:h_china']=emperor['title:h_china']={holder:emperor,vars:{}};
 emperor.titles=[author['title:h_china']];
 const scopes={root:author};
 const canChoose=()=>r.check(one(guis.WJ_ty_gui_law_WJ_grand_chengxiang_law,'is_valid').children,author,scopes);
 assert(!canChoose(),'vacant');
 seat.holder=minister;assert(canChoose());
 minister.fit=false;assert(!canChoose());minister.fit=true;
 delete minister.job;assert(!canChoose(),'title without seat');minister.job='WJ_minister_cheng_xiang';
 emperor.laws.delete('celestial_bureaucracy_2');assert(!canChoose());emperor.laws.add('celestial_bureaucracy_2');
 author.vars.wj_ty_law_selected='flag:WJ_grand_chengxiang_law';
 r.run('WJ_ty_law_bind_subject',author,scopes);r.run('WJ_ty_law_capture_before',author,scopes);
 assert.equal(author.vars.wj_ty_law_candidate,minister);
 const ready=()=>r.check(triggers.WJ_ty_law_ready.children,author,scopes);
 assert(ready());seat.holder={...minister};assert(!ready(),'replacement invalidates the draft');seat.holder=minister;
 r.run('WJ_ty_law_submit',author,scopes);
 assert.deepEqual(emperor.applied,['WJ_grand_chengxiang_law']);
 assert.deepEqual(author.notices.at(-1),{id:54,result:install?'executed':'incomplete'});
}

// Run the production draft initializer instead of the simplified AI fixture below.
// BuildTooltip skips writes; it must also skip reads that depend on those writes.
const initEffects={...effects};
for(const key of ['WJ_ty_peer_land_clear','WJ_ty_new_matters_clear','WJ_ty_appointment_clear','WJ_ty_removal_clear','WJ_ty_invalidate'])
 initEffects[key]={children:[]};
const initValues=byName(parse('WJ_ty_manager_index = { value = 2 }'));
for(const readOnly of [true,false]) {
 const init=runner({effects:initEffects,values:initValues,readOnly,
  primitives:{has_realm_law:(c,s,n)=>c.laws.has(n.value)}});
 for(const [kind,prefix] of [[12,'hd_tax_law'],[13,'hd_guanshang']]) {
  const emperor={vars:{},laws:new Set([prefix+'_0'])};
  const author={vars:readOnly?{}:{wj_ty_emperor:emperor}};
  init.run('WJ_ty_law_prepare',author,{root:author},{KIND:kind});
  if(readOnly) assert.deepEqual(author.vars,{},'hover never reads a not-yet-created draft');
  else {
   assert.equal(author.vars.wj_ty_law_kind,kind);
   assert.equal(author.vars.wj_ty_law_before,'flag:'+prefix+'_0');
  }
 }
}
for(const [kind,seat,group,prefix,length,file] of groups) {
 const native=defs('common/laws/'+file+'.txt');
 for(let i=0;i<length;i++) {
  const key=prefix+'_'+i,old=prefix+'_'+((i+1)%length);
  const emperor={vars:{},laws:new Set([old]),applied:[],is_ai:false,gold:0,prestige:0,piety:0,influence:0,treasury:0,
   governmentFlags:['government_is_celestial'],is_independent_ruler:true,titles:[]};
  const author={vars:{wj_ty_topic:8,wj_ty_law_kind:kind,wj_ty_emperor:emperor,wj_ty_law_selected:'flag:'+key},
   session:true,current:true,manager:seat,managerAllowed:true,score:650,notices:[]};
  author.vars.wj_ty_proposer=author;
  author['title:h_china']={holder:emperor,vars:{}};
  emperor['title:h_china']=author['title:h_china'];
  const scopes={root:author};
  r.run('WJ_ty_law_capture_before',author,scopes);
  assert.equal(author.vars.wj_ty_law_before,'flag:'+old);
  assert(r.check(triggers.WJ_ty_law_ready.children,author,scopes),key+' is a complete legal case');
  assert.equal(r.resolve('WJ_ty_manager_index',author,scopes),seat);
  assert(r.check(triggers.WJ_ty_law_manager_ready.children,author,scopes));
  if(kind===12){
   author.manager=5;
   assert(!r.check(triggers.WJ_ty_law_manager_ready.children,author,scopes),'tax law uses the new supervisor');
   author.manager=seat;
  }
  emperor.vars.admin_law_cooldown=1;
  assert(r.check(triggers.WJ_ty_law_ready.children,author,scopes),key+' Han waiting time is replaced by political resistance');
  delete emperor.vars.admin_law_cooldown;
  emperor.laws=new Set([key]);
  assert(!r.check(triggers.WJ_ty_law_previous_current.children,author,scopes),'changed original law invalidates the snapshot');
  emperor.laws=new Set([old]);
  author.score=649; r.run('WJ_ty_law_submit',author,scopes);
  assert.equal(emperor.applied.length,0); assert.equal(author.notices.at(-1).result,'refused');
  assert.deepEqual(author['title:h_china'].vars,{},'a refused proposal creates no change history');
  author.score=650; author.managerAllowed=false; r.run('WJ_ty_law_submit',author,scopes);
  assert.equal(emperor.applied.length,0); assert.equal(author.notices.at(-1).result,'manager_refused');
  author.managerAllowed=true; emperor.reject=true; r.run('WJ_ty_law_submit',author,scopes);
  assert.equal(author.notices.at(-1).result,'incomplete');
  assert.deepEqual(author['title:h_china'].vars,{},'failed execution creates no change history');
  assert.deepEqual(emperor.flags||[],[],'no mark on refusal or failed execution');
  emperor.reject=false; r.run('WJ_ty_law_submit',author,scopes);
  assert.deepEqual(emperor.applied,[key]);
  assert.deepEqual(emperor.flags,['wj_ty_recent_law_'+kind],'successful real change records only its own law group');
  assert.equal(author.notices.at(-1).result,'executed');
  assert.equal(author.notices.at(-1).id,41+count);
  assert.equal(emperor.prestige,0); assert.equal(author.vars.wj_ty_target,undefined);
  assert(guis['WJ_ty_gui_law_'+key]); assert(guis['WJ_ty_gui_route_law_'+key]);
  assert(one(native[key],'on_pass').children.length,'reuse native execution callback');
  const ai=one(native[key],'ai_will_do'),foreign={...emperor,titles:[],traits:personalities[kind]};
  const han={...foreign,titles:[author['title:h_china']], 'title:h_china':author['title:h_china']};
  const formula=r.number(ai,foreign,scopes);
  assert.equal(r.number(ai,han,scopes),0,'Han autonomous AI may not bypass Tingyi');
  assert.equal(formula,Number((kind===11&&i===2)||(kind===12&&i===3)||(kind===13&&i===1)),
   'other courts retain native preference weights');
  count++;
 }
}
const norm=s=>s.replace(/\btypes\s+\w+\s*\{/g,'types = {').replace(/\btemplate\s+(\w+)\s*\{/g,'template_$1 = {').replace(/\btype\s+(\w+)\s*=\s*\w+\s*\{/g,'$1 = {').replace(/\b(blockoverride|block)\s+"([^"]+)"\s*\{/g,'$1_$2 = {');
const tree=parse(norm(read('gui/WJ_tingyi.gui'))),p=(n,k)=>n.children?.find(x=>x.key===k);
function checkLayout(n) {
 const size=p(n,'size')?.children?.map(x=>Number(x.key));
 for(const child of n.children||[]) {
  if(child.key==='WJ_ty_button'&&/^WJ_ty_law_kind_(11|12|13)$/.test(p(child,'text')?.value)) {
   const at=p(child,'position').children.map(x=>Number(x.key));
   const button=p(child,'size').children.map(x=>Number(x.key));
   assert(at[0]+button[0]<=size[0]&&at[1]+button[1]<=size[1],'new law buttons fit their original panels');
  }
  checkLayout(child);
 }
}
checkLayout(tree);
const councilUi=read('gui/WJ_tingyi.gui');
// Check the actual two menus, including the common and memorial variants.
const walk=n=>[n,...(n.children||[]).flatMap(walk)], allNodes=walk(tree);
const xy=(n,key)=>one(n,key).children.map(v=>Number(v.key));
const namedAgenda=id=>allNodes.find(n=>p(n,'name')?.value==='"'+id+'"');
const column=n=>n.children.filter(x=>x.key==='WJ_ty_button');
const menus=allNodes.filter(n=>n.key==='widget'&&p(n,'visible')?.value.includes("Var('wj_ty_role')")&&p(n,'scrollbox'));
assert.equal(menus.length,7);
assert(!/WJ_ty_catalog_TY(20|31)\b|WJ_ty_pending\b/.test(councilUi));
let nextY=0;
for (const [role,panel] of menus.entries()) {
  assert(!p(panel,'visible').value.includes('wj_ty_memorial'));
  assert.equal(one(one(panel,'text_single'),'text').value,'WJ_ty_role_'+role);
  const left=one(one(one(panel,'scrollbox'),'blockoverride_scrollbox_content'),'widget');
  const group=namedAgenda('WJ_ty_catalog_group_'+role),grid=namedAgenda('WJ_ty_portfolio_'+role);
  for(const n of [left,group,grid])assert(!p(n,'visible'));
  const sidebar=column(left), catalog=column(grid);
  assert.equal(sidebar.length,[7,4,12,3,5,5,1][role]);
  if(role===2)for(const k of [12,14])assert(sidebar.some(b=>one(b,'text').value==='WJ_ty_law_kind_'+k));
  const titles=sidebar.flatMap(n=>one(n,'text').value==='WJ_ty_royal_title'
    ? [12,13,14,15].map(id=>'WJ_ty_catalog_TY'+id) : [one(n,'text').value]);
  assert.deepEqual(catalog.map(n=>one(n,'text').value),titles);
  const height=48*Math.ceil(catalog.length/3);
  assert.deepEqual(xy(left,'size'),[161,57*sidebar.length]);
  assert.deepEqual(xy(grid,'size'),[1004,height]);
  assert.deepEqual(xy(group,'position'),[0,nextY]);
  assert.deepEqual(xy(group,'size'),[1028,height+58]);
  nextY+=height+58+16;
  for(const buttons of [sidebar,catalog])for(const [i,n] of buttons.entries()){
    assert(!p(n,'visible'),'availability must disable the matter, never hide it');
    assert.deepEqual(xy(n,'position'),buttons===sidebar?[0,57*i]:[338*(i%3),48*Math.floor(i/3)]);
    assert.deepEqual(xy(n,'size'),buttons===sidebar?[160,51]:[328,42]);
    const gate=one(n,'enabled').value;
    assert(gate.includes('.IsValid(')&&p(n,'tooltip'));
    assert.equal(p(n,'onclick').value,gate.replace('.IsValid(','.Execute('));
    if(one(n,'text').value==='WJ_ty_catalog_TY23')assert(gate.includes("'WJ_ty_gui_appointment'"));
    if(/^WJ_ty_law_kind_(12|14)$/.test(one(n,'text').value))assert.equal(role,2);
  }
}
const listContainer=one(one(namedAgenda('WJ_ty_catalog_scroll'),'blockoverride_scrollbox_content'),'widget');
assert.deepEqual(xy(listContainer,'size'),[1028,nextY]);
assert.equal((councilUi.match(/text = WJ_ty_law_kind_12\b/g)||[]).length,3,'one sidebar, one catalog and one heading');

const aiEntry=defs('common/scripted_effects/WJ_ty_new_matters_ai_effects.txt').WJ_ty_new_ai_consider;
const outer=one(aiEntry,'if');
const cases=one(defs('common/scripted_effects/WJ_ty_new_matters_ai_effects.txt').WJ_ty_governance_pick,'random_list').children;
for(const [kind,key] of [[11,'hd_yizu_policy_2'],[12,'hd_tax_law_3'],[13,'hd_guanshang_1']]){
 const branch=cases.find(b=>b.children?.some(n=>n.key==='WJ_ty_law_prepare'&&Number(one(n,'KIND').value)===kind));
 assert(branch);
 const modifiers=branch.children.filter(n=>n.key==='modifier');
 const draft=branch.children.filter(n=>n.key!=='modifier');
 for(const [seat,is_ai,reconsider,eligible] of [[0,true,true,true],[0,true,false,false],[0,false,true,false],[1,true,true,true],[2,true,true,true],[5,true,true,true]]){
  const author={is_ai,is_alive:true,is_imprisoned:false,seat,reconsider,vars:{},laws:new Set(),gold:0,traits:personalities[kind]};
  author['title:h_china']={holder:seat===0?author:{laws:new Set(),traits:[],gold:0}};
  author.vars.wj_ty_emperor=author['title:h_china'].holder;
  const s={root:author};
  const participates=r.check(one(outer,'limit').children,author,s)&&
   !modifiers.some(m=>Number(one(m,'factor').value)===0&&r.check(m.children.filter(n=>n.key!=='factor'),author,s));
  assert.equal(participates,eligible,'AI initiating seat for law kind '+kind);
  if(participates){
   r.execute(draft,author,s);
   assert.equal(author.vars.wj_ty_law_selected,'flag:'+key);
   assert(author.aiSubmitted,'the case enters the common scoring and submission path');
   if(kind===12)for(const [gold,traits,tier] of [[-1,[],4],[501,['generous'],2],[501,['generous','compassionate'],1]]){
    Object.assign(author,{gold,traits});
    r.execute(draft,author,s);
    assert.equal(author.vars.wj_ty_law_selected,'flag:hd_tax_law_'+tier);
   }
  }
 }
}
parse(norm(read('gui/window_change_law.gui')));
console.log('PASS 10 new laws: legal gates, stale/cooldown, supervisor/score refusal, exact execution/result, portfolio and panel bounds, emperor-only AI gate and actual preference formulas. CK3 callbacks/rendering NOT_RUN.');
