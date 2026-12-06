'use strict';
const assert=require('node:assert/strict');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=p=>byName(parse(read(p)));
const triggers=defs('common/scripted_triggers/WJ_regency_manual_triggers.txt');

// Gate both the acting regent and the ruler targeted by the native coup.
{
 const decision=defs('common/decisions/00_diarchy_decisions.txt').diarch_attempt_to_overthrow_liege;
 const offer=defs('common/character_interactions/00_diarch_interactions.txt').diarch_coup_liege_interaction;
 const approval=one(one(offer,'on_accept'),'if');
 const events=defs('events/diarchy_events/diarchy_events.txt');
 const recruit=events['diarchy.9031'];
 const attempt=events['diarchy.9032'];
 const region=defs('common/scripted_triggers/WJ_tingyi_memorial_triggers.txt').WJ_ty_memorial_in_realm;
 const coup=runner({triggers:{WJ_ty_memorial_in_realm:region,...triggers},primitives:{
  is_diarch_of_target:(c,s,n)=>c.liege===coup.resolve(n.value,c,s)&&c.is_diarch,
  diarch_coup_attempt_is_valid_trigger:c=>c.is_diarch&&c.hasSupport,
  diarch_coup_attempt_is_valid_showing_failure_only_trigger:c=>c.is_alive,
  has_diarchy_active_parameter:()=>false,
  is_powerful_vassal_or_house_head_trigger:c=>c.powerful,
 },onEffect:(node,ctx,scopes)=>{
  if(node.key==='diarch_clean_up_conspiracy_variables_effect'){
   delete ctx.conspirators;
   return true;
  }
  if(node.key==='trigger_event'){
   (scopes.queued ||= []).push(node.value);
   return true;
  }
  return false;
 }});
 const han={is_landed:true,highest_held_title_tier:6,governmentFlags:['government_is_celestial']},title={holder:han};
 Object.assign(han,{titles:[title],'title:h_china':title,top_liege:han});
 const imperialDuke={titles:[],is_landed:true,'title:h_china':title,top_liege:han,highest_held_title_tier:3,governmentFlags:[]};
 const independentEmperor={titles:[],is_landed:true,'title:h_china':title,highest_held_title_tier:6,governmentFlags:[]};
 independentEmperor.top_liege=independentEmperor;
 // The affected ruler can be in Han even when the regent's own current scope does not identify Han.
 for(const is_ai of [false,true])for(const realm of ['han','indirect','imperial-courtier','han-target','han-indirect-target','independent','unheld']){
  const hanRegent=['han','indirect','imperial-courtier'].includes(realm);
  const atHan=hanRegent||realm==='han-target'||realm==='han-indirect-target';
  const liege=['han','han-target'].includes(realm)?han:atHan?imperialDuke:independentEmperor;
  const root={
   is_ai,is_designated_diarch:true,is_diarch:true,is_alive:true,hasSupport:true,
   'title:h_china':realm==='unheld'?{}:title,
   is_landed:realm!=='imperial-courtier',liege,top_liege:hanRegent?han:independentEmperor,
  };
  if(realm==='imperial-courtier'){root.top_liege=null;root.court_owner=imperialDuke;}
  const s={root,actor:root,recipient:liege,secondary_recipient:{liege,powerful:true}};
  for(const phase of ['is_shown','is_valid'])assert.equal(coup.check(one(decision,phase).children,root,s),!atHan,realm+' decision '+phase);
  for(const phase of ['is_shown','can_send'])assert.equal(coup.check(one(offer,phase).children,root,s),!atHan,realm+' invitation '+phase);
  assert.equal(coup.check(one(approval,'limit').children,root,s),!atHan,realm+' delayed reply');
  if(realm==='independent'){
   const redirected={...s,recipient:han};
   assert(!coup.check(one(offer,'can_send').children,root,redirected));
   assert(!coup.check(one(approval,'limit').children,root,redirected));
  }
  if(is_ai){
   assert.equal(coup.check(one(recruit,'trigger').children,root,s),!atHan,realm+' AI recruitment');
   assert.equal(coup.check(one(attempt,'trigger').children,root,s),!atHan,realm+' queued AI attempt');
   root.conspirators=['old supporter'];
   coup.execute(one(attempt,'on_trigger_fail').children,root,s);
   assert.equal(root.conspirators,undefined,realm+' old conspiracy cleanup');
   assert.deepEqual(s.queued||[],atHan?[]:['diarchy.9031'],realm+' fallback retry');
  }
  if(!atHan){
   assert(coup.check(one(decision,'is_valid_showing_failures_only').children,root,s));
   root.hasSupport=false;
   assert(!coup.check(one(decision,'is_valid').children,root,s),'ordinary native support is still required');
  }
 }
 const court={liege:independentEmperor,top_liege:independentEmperor,is_landed:true,'title:h_china':title};
 assert(coup.check(triggers.WJ_regency_native_coup_allowed.children,court,{root:court},{LIEGE:'root.liege'}));
 independentEmperor.governmentFlags=['government_is_celestial'];
 assert(!coup.check(triggers.WJ_regency_native_coup_allowed.children,court,{root:court},{LIEGE:'root.liege'}));
 const effect=one(decision,'effect');
 const ruler=effect.children.findLast(node=>node.key==='liege');
 assert.deepEqual(ruler.children.map(node=>one(node,'trigger_event').value),['diarchy.9001','diarchy.9011','diarchy.9021']);
 for(const key of ['diarch_coup_preamble_effects_effect','diarch_finalise_conspirators_for_overthrow_list_effect'])assert.equal(one(effect,key).value,'yes');
 assert.equal(one(one(decision,'widget'),'show_from_start').value,'yes');
 assert.equal(one(decision,'ai_check_interval').value,'0');
 assert.equal(one(one(decision,'ai_potential'),'always').value,'no');
}
console.log('PASS: Han coup decision, invitations, AI recruitment and queued attempts are blocked; failed attempts clean up, and eligible outside courts retain the native routes.');
