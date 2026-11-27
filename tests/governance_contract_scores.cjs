'use strict';
const assert=require('node:assert/strict');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const walk=n=>[n,...(n.children||[]).flatMap(walk)];
const e=byName(parse(read('common/scripted_effects/WJ_kaoke_effects.txt')));
let engine=runner({effects:e,triggers:{},values:{},primitives:{WJ_kaoke_eligible_trigger:c=>!!c.eligible},onEffect(n){if(n.key==='WJ_kaoke_reconcile_effect')return true;}});
const fileNames=['admin_contracts','tgp_admin_contracts','tgp_admin_military_contracts','tgp_admin_contracts_tova','tgp_natural_disaster_contracts'];let tested=0;
for(const file of fileNames)for(const contract of parse(read('common/task_contracts/'+file+'.txt')).children){
 const rewards=contract.children?.find(n=>n.key==='task_contract_reward');if(!rewards)continue;
 for(const reward of rewards.children){
  if(!reward.children.some(n=>n.key==='visible'&&n.value==='no'))continue;
  const hook=walk(reward).filter(n=>n.key==='WJ_kaoke_contract_result_effect');assert.equal(hook.length,1,contract.key+':'+reward.key);assert.equal(one(reward,'should_print_on_complete').value,'yes');
  const points=Number(one(hook[0],'POINTS').value),person={eligible:true,vars:{wj_kaoke_civil_count:0,wj_kaoke_civil_points:0}},ctx={vars:{},task_contract_taker:person};
  engine.execute(hook,ctx,{root:ctx});assert.equal(person.vars.wj_kaoke_civil_points,points);assert.equal(person.vars.wj_kaoke_civil_count,1);engine.execute(hook,ctx,{root:ctx});assert.equal(person.vars.wj_kaoke_civil_count,1);
  const none={vars:{}};engine.execute(hook,none,{root:none});assert(!none.vars.wj_kaoke_contract_recorded);
  tested++;
 }
}
const bandits=byName(parse(read('common/task_contracts/admin_contracts.txt'))).rampant_bandits;
for(const [k,p]of [['bandit_pardon',0],['bandit_execute',20]]){const r=one(bandits,'task_contract_reward').children.find(n=>n.key===k);assert.equal(one(walk(r).find(n=>n.key==='WJ_kaoke_contract_result_effect'),'POINTS').value,String(p));}
const tr=byName(parse(read('common/scripted_triggers/WJ_kaoke_triggers.txt'))),g=runner({effects:{},triggers:tr,values:{}});
for(const role of ['civil','military'])for(const flag of ['celestial_civil_appointment','celestial_military_appointment']){const c={governmentFlags:['government_is_celestial'],contractFlags:[flag]};/* Native contract flag is fixture-driven below. */const x=runner({effects:{},triggers:tr,values:{},primitives:{vassal_contract_has_flag:(c,s,n)=>c.contractFlags.includes(n.value)}});assert.equal(x.check(tr['WJ_governance_'+role+'_contract_trigger'].children,c),flag==='celestial_'+role+'_appointment');}
console.log('PASS: '+tested+' actual hidden rewards / score, once-only and absent-taker guards; pardon0/execute20 and military/civil contract matrix. Engine reward callbacks/score UI: NOT RUN.');
