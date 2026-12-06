'use strict';
// Verify exact pre-optimization AI source restoration while preserving the military tooltip.
const assert=require('node:assert/strict'),fs=require('node:fs'),cp=require('node:child_process');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=f=>byName(parse(read(f))),base='814aecee5acc91af666e9029dd9dbe8579d54300';
const historical=f=>cp.execFileSync('git',['show',base+':'+f],{encoding:'utf8'});
const shape=n=>({key:n.key,op:n.op,value:n.value,children:n.children?.map(shape)});
const interactions='common/character_interactions/WJ_military_rank_interactions.txt';
const originalReplies=read(interactions).replace(/WJ_mr_reply_failure = \{ REASON = (?:unresolved|rejected|blocked) \}/g,'WJ_mr_reply_failure = yes');
assert.equal(originalReplies,historical(interactions),'only result notices may differ from the restored AI interaction');
const sili='common/scripted_effects/WJ_sili_effects.txt';
assert.equal(read(sili),historical(sili),'exact original file: '+sili);
for(const [file,keys] of [
 ['common/scripted_effects/WJ_military_rank_workflow.txt',['WJ_mr_find_local_reviewer','WJ_mr_begin','WJ_mr_commit','WJ_mr_reconcile']],
 ['common/scripted_triggers/WJ_military_rank_workflow.txt',['WJ_mr_can_request']]
]){
 const current=defs(file),prior=byName(parse(historical(file)));
 for(const key of keys)assert.deepEqual(shape(current[key]),shape(prior[key]),'original definition: '+key);
}
const retired=/WJ_mr_(?:needs_promotion|promotion_available|ai_can_seek_rank|is_promotion_choice|select_promotion|try_ai_promotion|queue_ai_rank_request|promotion_changed|promote_after_change|fast_request_queued)/;
for(const f of ['common/character_interactions/WJ_military_rank_interactions.txt','common/scripted_effects/WJ_military_rank_workflow.txt','common/scripted_triggers/WJ_military_rank_workflow.txt','common/on_action/WJ_military_rank_on_actions.txt','common/scripted_effects/WJ_sili_effects.txt'])assert(!retired.test(read(f)),'retired AI path remains: '+f);
assert(defs('common/scripted_triggers/WJ_military_rank_workflow.txt').WJ_mr_starting_eligible,'retain pre-optimization startup qualification');
const gui=read('gui/shared/00_WJ_military_trait_tooltip.gui');
const expression="[Select_CString( Trait.HasFlag( 'WJ_mr_rank' ), Localize( 'WJ_mr_trait_category_label' ), Trait.GetTraitCategoryLabel )]";
assert(gui.includes('template character_trait_tooltip {'));
assert.equal(gui.split(expression).length-1,1);
const nativePath='E:/SteamLibrary/steamapps/common/Crusader Kings III/game/gui/shared/cooltip.gui';
if(fs.existsSync(nativePath)) {
  const native=read(nativePath), start=native.indexOf('template character_trait_tooltip {');
  const original=native.slice(start,native.indexOf('\ncontainer = {',start)).trim();
  assert.equal(gui.slice(gui.indexOf('template character_trait_tooltip {')).trim(),
    original.replace('[Trait.GetTraitCategoryLabel]',expression).replace('[Trait.GetNameNoTooltipWithDefault( Character.Self )]',"[Select_CString( Or( Trait.HasFlag( 'WJ_peer_memorial_name' ), Trait.HasFlag( 'WJ_trait_use_context_name' ) ), Trait.GetNameNoTooltip( Character.Self ), Trait.GetNameNoTooltipWithDefault( Character.Self ) )]"),'preserve native tooltip apart from military category and memorial-name-only title');
}
const loc=read('localization/simp_chinese/mechanisms/WJ_military_and_districts_l_simp_chinese.yml');
assert.equal((loc.match(/^ WJ_mr_trait_category_label:/gm)||[]).length,1);
assert(loc.includes("[Concept('wj_military_rank', '军职特质')|E]"));
assert(!loc.includes(' WJ_mr_ai_rank_needed_tt:')); 
const traits=Object.values(defs('common/traits/WJ_military_rank_traits.txt'));
assert.equal(traits.length,286);
for(const t of traits) {
  assert.equal(one(t,'category').value,'fame','military offices must not enter the native commander category');
  assert(t.children.some(n=>n.key==='flag'&&n.value==='WJ_mr_rank'));
}


// Evaluate the production notice/cleanup path with existing eligibility trigger results supplied as fixtures.
const rankEffects=defs('common/scripted_effects/WJ_military_rank_workflow.txt');
const notices=[];
const engine=runner({effects:rankEffects,triggers:{},values:{},primitives:{
 WJ_mr_eligible:(c,s,n)=>c.eligible===(n.value==='yes'),
 WJ_mr_pending_valid:(c,s,n)=>c.pendingValid===(n.value==='yes'),
 WJ_mr_reviewer_valid:(c,s,n)=>c.reviewerValid===(n.value==='yes'),
 WJ_mr_choice_valid:(c,s,n)=>c.choiceValid===(n.value==='yes'),
},onEffect(n,c,s){
 if(n.key!=='send_interface_toast')return false;
 notices.push({recipient:c,target:s.WJ_mr_target,reason:one(n,'title').value,description:one(n,'custom_tooltip').value});
 return true;
}});
function petition(){
 const alive={is_alive:true,is_ai:false};
 const realm={primary_title:{}};
 const asker={...alive},reviewer={...alive};
 const target={...alive,eligible:true,pendingValid:true,reviewerValid:true,choiceValid:true,top_liege:realm,
  vars:{WJ_mr_asker:asker,WJ_mr_reviewer:reviewer,WJ_mr_realm:realm.primary_title,WJ_mr_choice:9,WJ_mr_serial:2}};
 return {asker,reviewer,target,scopes:{WJ_mr_serial:2}};
}
function expectNotice(p,reason,recipients){
 assert.deepEqual(notices.map(x=>x.recipient),recipients);
 for(const n of notices){
  assert.equal(n.target,p.target);
  assert.equal(n.reason,'WJ_mr_failure_'+reason);
  assert.equal(n.description,n.reason+'_desc');
  assert(loc.includes(' '+n.reason+':0 '));
  assert(loc.includes(' '+n.description+':0 '));
 }
 assert(!Object.hasOwn(p.target.vars,'WJ_mr_asker'));
 assert.equal(p.target.vars.WJ_mr_serial,2);
}
for(const [reason,change] of [
 ['reviewer_replaced',p=>{p.target.reviewerValid=false;p.target.pendingValid=false;}],
 ['proposer_ineligible',p=>{p.target.pendingValid=false;}],
 ['realm_changed',p=>{p.target.top_liege={primary_title:{}};}],
 ['target_ineligible',p=>{p.target.eligible=false;}],
 ['rank_unavailable',p=>{p.target.choiceValid=false;}],
 ['rank_unselected',p=>{delete p.target.vars.WJ_mr_choice;}],
 ['unresolved',p=>{delete p.target.vars.WJ_mr_realm;}],
]){
 notices.length=0;
 const p=petition();change(p);
 engine.run('WJ_mr_failure',p.target,p.scopes);
 expectNotice(p,reason,[p.asker,p.target,p.reviewer]);
 engine.run('WJ_mr_failure',p.target,p.scopes);
 assert.equal(notices.length,3,'a second callback cannot notify after closing the request');
}
for(const person of ['target','reviewer','asker']){
 notices.length=0;
 const p=petition();p.scopes.WJ_mr_deceased=p[person];
 engine.run('WJ_mr_failure',p.target,p.scopes);
 expectNotice(p,{target:'target_died',reviewer:'reviewer_died',asker:'proposer_died'}[person],[p.asker,p.target,p.reviewer]);
}
for(const callback of ['on_accept','on_decline','on_blocked_effect']){
 notices.length=0;
 const p=petition();
 const definition=one(defs(interactions).WJ_mr_submit,callback);
 const reply=callback==='on_accept'?one(one(definition,'else'),'scope:secondary_recipient'):one(definition,'scope:secondary_recipient');
 // A prior serial leaves this newer request untouched.
 engine.execute(reply.children,p.target,{WJ_mr_serial:1});
 assert.equal(notices.length,0);assert.equal(p.target.vars.WJ_mr_asker,p.asker);
 engine.execute(reply.children,p.target,p.scopes);
 expectNotice(p,{on_accept:'unresolved',on_decline:'rejected',on_blocked_effect:'blocked'}[callback],[p.asker,p.target,p.reviewer]);
}
notices.length=0;
const p=petition();p.target.vars.WJ_mr_asker=p.target;p.reviewer.is_ai=true;
engine.run('WJ_mr_reply_failure',p.target,p.scopes,{REASON:'rejected'});
expectNotice(p,'rejected',[p.target]);

console.log('PASS: original AI interaction/approval/selection/cleanup definitions restored; failure reasons, stale replies and notification deduplication verified; military category UI and all 286 underlying traits retained. Native engine NOT_RUN.');
