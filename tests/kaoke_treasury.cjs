const assert=require('node:assert/strict');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=file=>byName(parse(read(file)));
const effects=defs('common/scripted_effects/zz_hd_hanfl_effects.txt');
const annual=defs('common/on_action/WJ_kaoke_duties_on_actions.txt').WJ_kaoke_duties_yearly_dispatch;
const events=Object.assign({},...['WJ_kaoke_duties_events','zz_hd_hanfl_kaoke_events','WJ_kaoke_military_events'].map(name=>defs('events/'+name+'.txt')));
const active=one(annual,'random_events').children;
function walk(myNodes, fn, scope='root', expanded=new Set()){
 for(const n of myNodes){
  fn(n,scope);
  if(n.children){
   const nested=n.key==='root'?'root':/^(scope:|var:|title:)|^(liege|top_liege|prev)$/.test(n.key)?n.key:scope;
   walk(n.children,fn,nested,expanded);
  } else if(n.value==='yes'&&/^WJ_duty_.*settle_effect$/.test(n.key)&&!expanded.has(n.key)){
   walk(effects[n.key].children,fn,scope,new Set([...expanded,n.key]));
  }
 }
}
// Two options split their total among payees. The levy audit can spend less on failure.
const costsByOption = {
 'hd_hanfl.1005.e': ['40','60'],
 'hd_hanfl.1008.a': ['20','80'],
 'hd_hanfl.1011.d': ['130','30'],
};
let nOptions=0;
for(const {value:id} of active){
 const event=events[id];
 assert(event,id);
 for(const opt of event.children.filter(n=>n.key==='option')){
  const key=one(opt,'name').value;
  const debits=new Set(),checks=new Set();
  walk(opt.children,(n,scope)=>{
   if(scope!=='root')return;
   if(n.key==='remove_treasury')debits.add(n.value);
   if(n.key==='treasury'&&n.op==='>=')checks.add(n.value);
   assert(!['remove_short_term_gold','pay_short_term_gold'].includes(n.key),key+' '+n.key);
   assert(!(n.key==='add_gold'&&Number(n.value)<0),key);
   assert(n.key!=='gold'||n.op!=='>=',key);
  });
  if(!debits.size&&!checks.size)continue;
  nOptions++;
  assert.deepEqual([...debits],costsByOption[key]??[...checks],key);
  const trigger=one(opt,'trigger');
  assert(trigger.children.some(n=>n.key==='has_treasury'&&n.value==='yes'),key);
  assert(opt.children.some(n=>n.key==='show_as_unavailable'),key);
  const execute=one(one(opt,'if'),'limit');
  assert(execute.children.some(n=>n.key==='has_treasury'&&n.value==='yes'),key);
  assert.equal(one(execute,'treasury').value,one(trigger,'treasury').value,key);
 }
}
assert.equal(active.length,23);
assert.equal(nOptions,46);
console.log('PASS: all '+active.length+' annual events and '+nOptions+' treasury options, including their shared settlement effects.');

const aid = events['hd_hanfl.1026'].children.find(n=>n.key==='option'&&one(n,'name').value==='hd_hanfl.1026.a');
const production = runner({
 effects, triggers: {}, values: {},
 primitives: {
   has_treasury: (person, _, node) => person.hasTreasury === (node.value==='yes'),
   WJ_duty_military_valid_trigger: (_, scopes) => scopes.wj_duty_extra_open === 1,
 },
 onEffect(node, person) {
  if(node.key==='remove_treasury') person.treasury-=Number(node.value);
  else if(node.key==='add_gold') person.gold+=Number(node.value);
  else if(!['WJ_duty_people_finish_effect','WJ_kaoke_choice_effect','add_courtier','add_opinion','add_stewardship_lifestyle_xp','send_interface_toast','WJ_duty_extra_lapsed_effect'].includes(node.key)) return false;
  return true;
 },
});
const wounded = {gold:10};
const official = {hasTreasury:true,treasury:49,gold:900};
const scopes = {root:official,wj_duty_person:wounded,wj_duty_military_case:1026,wj_duty_extra_open:1};
const gate = one(aid,'trigger').children;
const select = aid.children.filter(n=>n.key==='if'||n.key==='else');
assert.equal(production.check(gate,official,scopes),false);
production.execute(select,official,scopes);
assert.deepEqual([official.treasury,official.gold,wounded.gold],[49,900,10]);
official.treasury=50;
official.hasTreasury=false;
assert.equal(production.check(gate,official,scopes),false);
official.hasTreasury=true;
official.gold=0;
assert.equal(production.check(gate,official,scopes),true);
production.execute(select,official,scopes);
assert.deepEqual([official.treasury,official.gold,wounded.gold],[0,0,60]);
production.execute(select,official,scopes);
assert.deepEqual([official.treasury,official.gold,wounded.gold],[0,0,60]);
console.log('PASS: gold cannot substitute for treasury, one debit with an equal private payment to the original recipient, and stale re-entry is inert.');

