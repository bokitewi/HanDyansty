'use strict';
// Run: node tests/tingyi_new_laws.cjs. Native on_pass/rendering still need CK3.
const assert = require('node:assert/strict');
const {parse,read,byName,one,runner} = require('./helpers/ck3_effect_harness');
const defs = file => byName(parse(read(file)));
const effects = defs('common/scripted_effects/WJ_ty_law_matters_effects.txt');
effects.WJ_ty_law_record_success = defs('common/scripted_effects/WJ_tingyi_effects.txt').WJ_ty_law_record_success;
const triggers = defs('common/scripted_triggers/WJ_ty_law_matters_triggers.txt');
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
  emperor.reject=false; r.run('WJ_ty_law_submit',author,scopes);
  assert.deepEqual(emperor.applied,[key]);
  assert.deepEqual(Object.keys(author['title:h_china'].vars).sort(),[2,5,10].map(y=>'wj_ty_law_'+kind+'_recent_'+y).sort(),'successful real change records only its own law group');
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
const portfolio=role=>councilUi.indexOf('name = "WJ_ty_portfolio_'+role+'"');
const sidebar=role=>councilUi.indexOf("'(CFixedPoint)"+role+"')]\" text_single",councilUi.indexOf("wj_ty_role"));
const taxSide=councilUi.indexOf('position = { 0 342 } size = { 160 49 } text = WJ_ty_law_kind_12');
const taxCatalog=councilUi.indexOf('position = { 676 144 } size = { 328 42 } text = WJ_ty_law_kind_12');
assert(sidebar(2)>=0&&taxSide>sidebar(2)&&taxSide<sidebar(3));
assert(portfolio(2)>=0&&taxCatalog>portfolio(2)&&taxCatalog<portfolio(3));
assert.equal((councilUi.match(/text = WJ_ty_law_kind_12\b/g)||[]).length,3,'one sidebar, one catalog and one heading');

const aiEntry=defs('common/scripted_effects/WJ_ty_new_matters_ai_effects.txt').WJ_ty_new_ai_consider;
const outer=one(aiEntry,'if');
const cases=one(outer,'random_list').children;
for(const [kind,key] of [[11,'hd_yizu_policy_2'],[12,'hd_tax_law_3'],[13,'hd_guanshang_1']]){
 const branch=cases.find(b=>b.children?.some(n=>n.key==='WJ_ty_law_prepare'&&Number(one(n,'KIND').value)===kind));
 assert(branch);
 const modifiers=branch.children.filter(n=>n.key==='modifier');
 const draft=branch.children.filter(n=>n.key!=='modifier');
 for(const [seat,is_ai,reconsider,eligible] of [[0,true,true,true],[0,true,false,false],[0,false,true,false],[1,true,true,false],[2,true,true,false],[5,true,true,false]]){
  const author={is_ai,is_imprisoned:false,seat,reconsider,vars:{},laws:new Set(),gold:0,traits:personalities[kind]};
  author['title:h_china']={holder:seat===0?author:{}};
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
