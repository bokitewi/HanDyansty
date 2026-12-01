'use strict';
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=f=>byName(parse(read(f)));
const interactions=defs('common/character_interactions/WJ_peerage_interactions.txt');
const effects=defs('common/scripted_effects/WJ_edict_effects.txt');
const triggers={...defs('common/scripted_triggers/WJ_peerage_triggers.txt'),...defs('common/scripted_triggers/WJ_ty_peerage_triggers.txt'),...defs('common/scripted_triggers/WJ_edict_triggers.txt')};
const dynasty={},house={};
const crown={is_alive:true,is_independent_ruler:true,primary_title:{localEmpire:true},highest_held_title_tier:5,governmentFlags:['government_is_celestial'],dynasty,house,vars:{},titles:[],gold:1000,prestige:1500,influence:500};
crown.top_liege=crown;
const candidate={is_alive:true,is_male:true,is_female:false,top_liege:crown,dynasty,house,vars:{},traits:[],titles:[]};
// An independent court exercises the same personal royal-grant path as Han relatives;
// ordinary Han marquisates keep their separate Tingyi route.
const hanTitle={holder:{}};
for(const c of [crown,candidate])c['title:h_china']=hanTitle;
const engine=runner({effects,triggers,values:defs('common/script_values/WJ_peerage_values.txt'),primitives:{
 WJ_inner_emperor_trigger:(c,s,n)=>(c===crown&&c.is_alive&&c.top_liege===c)===(n.value==='yes'),
 WJ_cr_crowned_king:(c,_,n)=>Boolean(c.crownedKing)===(n.value==='yes'),WJ_cr_emperor:c=>!c.crownedKing,
 WJ_cr_local_empire_title:t=>t.localEmpire,WJ_rf_has_fief:()=>false,
 is_landed:(c,_,n)=>Boolean(c.is_landed)===(n.value==='yes'),
 WJ_ty_can_open:()=>false,WJ_ty_memorial_can_open:()=>false,
 has_realm_law:(c,s,n)=>c===crown&&!c.noRevokeLaw&&n.value==='celestial_bureaucracy_1',
 puppeteer:(c,s,n)=>c.puppeteer===s.actor,
 has_trait:(c,s,n)=>c.traits.includes(n.value),
 custom_description:(c,s,n,p)=>engine.check(n.children.filter(x=>x.key!=='text'),c,s,p),
 always:(c,s,n)=>n.value==='yes'
},onEffect(n,c){
 if(['WJ_peer_maintain_all','WJ_peer_end_workflow'].includes(n.key))return true;
 if(n.key==='trigger_event'){c.lastEvent=n.value;return true;}
 if(n.key==='WJ_peer_clear'){c.revoked=true;return true;}
 return false;
}});
function context(id,recipient,actor=crown,secondary){
 const s={actor,recipient};if(secondary)s.secondary_actor=secondary;
 engine.execute(one(interactions[id],'redirect').children,actor,s);
 // Native redirect carries these five character roles. No custom named scope
 // is preinjected into the later menu/confirmation phase (native .info:317-325).
 return Object.fromEntries(['actor','recipient','secondary_actor','secondary_recipient','intermediary'].filter(k=>s[k]).map(k=>[k,s[k]]));
}
const check=(id,part,s)=>engine.check(one(interactions[id],part).children,s.actor,s);
const grant='WJ_royal_peer_grant_interaction',revoke='WJ_royal_peer_revoke_interaction';
const directGrant='WJ_peer_grant_interaction',directRevoke='WJ_peer_revoke_interaction';
let s=context(grant,candidate);
const shown=(id,target)=>check(id,'is_shown',{actor:crown,recipient:target});
assert.equal(s.secondary_actor,crown,'native redirect preserves the actual crown');
assert(shown(grant,candidate));assert(check(grant,'is_valid_showing_failures_only',s));
assert(!shown(directGrant,candidate),'royal awards are reserved for the card');
assert(!shown(revoke,candidate),'untitled relative has no revocation');
engine.execute(one(interactions[grant],'on_accept').children,crown,s);
assert.equal(crown.vars.wj_peer_target,candidate);
assert.equal(crown.vars.wj_peer_crown,crown);
assert.equal(crown.lastEvent,'WJ_peer.002');
delete crown.vars.wj_peer_target;

const nonRoyal={...candidate,dynasty:{},house:{},vars:{wj_peer_rank:2},court_owner:crown};
assert(shown(directRevoke,nonRoyal),'independent imperial ordinary grants retain their revocation');
assert(!shown(revoke,nonRoyal),'ordinary honor is never a clan-card action');
assert(engine.check([{key:'WJ_peer_revoke_allowed',op:'=',value:'yes'}],crown,{actor:crown,recipient:nonRoyal,wj_edict_emperor:crown}));
crown.crownedKing=true;
assert(!shown(directRevoke,nonRoyal));
crown.crownedKing=false;

hanTitle.holder=crown;
crown.highest_held_title_tier=6;
crown.titles.push(hanTitle);
for(const id of [directGrant,directRevoke,grant,revoke]){
 assert(!shown(id,nonRoyal));
 const staged=context(id,nonRoyal);
 assert(!check(id,'is_valid_showing_failures_only',staged));
 engine.execute(one(interactions[id],'on_accept').children,crown,staged);
 assert(!crown.vars.wj_peer_target&&!nonRoyal.revoked,'a stale Han action cannot bypass deliberation');
}
assert(!engine.check([{key:'WJ_peer_revoke_allowed',op:'=',value:'yes'}],crown,{actor:crown,recipient:nonRoyal,wj_edict_emperor:crown}));
assert.equal(one(interactions[grant],'name').value,'WJ_peer_appoint_royal');
candidate.court_owner=crown;candidate.top_liege={};
for(const female of [false,true]){
 candidate.is_female=female;
 candidate.is_male=!female;
 delete candidate.vars.wj_peer_rank;
 delete candidate.vars.wj_peer_princess;
 assert(shown(grant,candidate));
 assert(check(grant,'is_valid_showing_failures_only',context(grant,candidate)));
 candidate.vars.wj_peer_rank=female?3:4;
 if(female)candidate.vars.wj_peer_princess=1;
 assert(!shown(grant,candidate));
 assert(shown(revoke,candidate),'the actual court owner suffices for an unlanded royal');
 s=context(revoke,candidate);
 crown.noRevokeLaw=true;
 assert(shown(revoke,candidate),'ineligible because of law still has an explainable entry');
 assert(!check(revoke,'is_valid_showing_failures_only',s));
 delete candidate.revoked;
 engine.execute(one(interactions[revoke],'on_accept').children,crown,s);
 assert(!candidate.revoked);
 crown.noRevokeLaw=false;
 assert(check(revoke,'is_valid_showing_failures_only',s));
 assert.deepEqual(Object.fromEntries(one(interactions[revoke],'cost').children.map(n=>[n.key,engine.number(n,crown,s)])),
  female?{prestige:500,gold:300,influence:100}:{prestige:800,gold:500,influence:200});
 engine.execute(one(interactions[revoke],'on_accept').children,crown,s);
 assert.equal(candidate.revoked,true);
 assert.equal(candidate.lastEvent,'WJ_peer.022');
}
candidate.court_owner={top_liege:{}};
assert(!shown(revoke,candidate));
candidate.court_owner=crown;
candidate.vars={wj_peer_rank:2};
assert(!shown(revoke,candidate),'a same-dynasty marquis is not a princess or king');

// Both the category rows and native More Interactions use this shared row rule.
const menuRow=read('gui/interaction_templates.gui').match(/name = "interaction_widget"[^]*?visible = "\[([^\r\n]+)\]"/)[1];
const bindings=Object.fromEntries([...read('data_binding/WJ_baiguan_menu_filters.txt').matchAll(/definition = "(WJPeerage\w+)"\s+replace_with = "([^\r\n]+)"/g)].map(([,name,expression])=>[name,expression]));
const rowPredicate=menuRow.replace('WJPeerageMenuAllowsEntry',bindings.WJPeerageMenuAllowsEntry)
 .replaceAll('WJPeerageClanMenuOpen',bindings.WJPeerageClanMenuOpen);
const peerageMenus=['wj_clan_card','wj_palace_management','wj_nobles_card'];
for(const menu of ['',...peerageMenus,'wj_district_management','wj_harem_card','wj_mufu_management']){
 const visible=id=>vm.runInNewContext(rowPredicate,{
  CharacterInteractionMenuWindow:{IsFiltered:!!menu,GetCharacter:candidate},
  InteractionItem:{IsCharacterInteraction:true,GetCharacterInteraction:id},
  GetCharacterInteraction:key=>key, WJBaiguanCardOnly:()=>false,
  IsInteractionMenuOpenForCharacterWithFilter:(character,filter)=>character===candidate&&filter===menu,
  ObjectsEqual:(a,b)=>a===b, And:(a,b)=>a&&b, Or:(a,b)=>a||b, Or3:(a,b,c)=>a||b||c, Not:a=>!a
 });
 for(const cardId of [grant,revoke]){
  assert.equal(visible(cardId),menu==='wj_clan_card',menu);
  assert(one(interactions[cardId],'filter_tags').children.every(n=>n.key==='wj_clan_card'));
 }
 assert(visible('gift_interaction'),menu);
}
console.log('PASS royal-only clan card, landless royal, unchanged law and fee, independent versus Han ordinary routes, and stale interaction guards. Native menu rendering NOT_RUN.');
