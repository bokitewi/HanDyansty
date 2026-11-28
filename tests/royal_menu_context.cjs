'use strict';
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=f=>byName(parse(read(f)));
const interactions=defs('common/character_interactions/WJ_peerage_interactions.txt');
const effects=defs('common/scripted_effects/WJ_edict_effects.txt');
const triggers={...defs('common/scripted_triggers/WJ_peerage_triggers.txt'),...defs('common/scripted_triggers/WJ_ty_peerage_triggers.txt'),...defs('common/scripted_triggers/WJ_edict_triggers.txt')};
const dynasty={},house={};
const crown={is_alive:true,is_independent_ruler:true,highest_held_title_tier:6,governmentFlags:['government_is_celestial'],dynasty,house,vars:{},titles:[],gold:1000,prestige:1500,influence:500};
crown.top_liege=crown;
const candidate={is_alive:true,is_male:true,is_female:false,top_liege:crown,dynasty,house,vars:{},traits:[],titles:[]};
// An independent court exercises the same personal royal-grant path as Han relatives;
// ordinary Han marquisates keep their separate Tingyi route.
const hanTitle={holder:{}};
for(const c of [crown,candidate])c['title:h_china']=hanTitle;
const engine=runner({effects,triggers,values:defs('common/script_values/WJ_peerage_values.txt'),primitives:{
 WJ_inner_emperor_trigger:(c,s,n)=>(c===crown&&c.is_alive&&c.top_liege===c)===(n.value==='yes'),
 WJ_cr_crowned_king:()=>false,WJ_rf_has_fief:()=>false,
 WJ_ty_can_open:()=>false,WJ_ty_memorial_can_open:()=>false,
 has_realm_law:(c,s,n)=>c===crown&&n.value==='celestial_bureaucracy_1',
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
let s=context(grant,candidate);
assert.equal(s.secondary_actor,crown,'redirect must preserve the issuing crown in a native interaction role');
assert(check(grant,'is_shown',s));assert(check(grant,'is_valid_showing_failures_only',s));
assert(!check(revoke,'is_shown',context(revoke,candidate)),'untitled relative has no revoke entry');
engine.execute(one(interactions[grant],'on_accept').children,crown,s);
assert.equal(crown.vars.wj_peer_target,candidate);assert.equal(crown.vars.wj_peer_crown,crown);
assert.equal(crown.lastEvent,'WJ_peer.002');delete crown.vars.wj_peer_target;
candidate.vars.wj_peer_rank=4;
s=context(revoke,candidate);
assert(!check(grant,'is_shown',context(grant,candidate)),'existing royal peer has no grant entry');
assert(check(revoke,'is_shown',s));assert(check(revoke,'is_valid_showing_failures_only',s));
assert.deepEqual(Object.fromEntries(one(interactions[revoke],'cost').children.map(n=>[n.key,engine.number(n,crown,s)])),{prestige:800,gold:500,influence:200});
engine.execute(one(interactions[revoke],'on_accept').children,crown,s);
assert.equal(candidate.revoked,true);assert.equal(candidate.lastEvent,'WJ_peer.022');
candidate.is_alive=false;assert(!check(revoke,'is_valid_showing_failures_only',context(revoke,candidate)));candidate.is_alive=true;
candidate.top_liege={};assert(!check(revoke,'is_valid_showing_failures_only',context(revoke,candidate)));candidate.top_liege=crown;
const outsider={...crown,top_liege:crown,titles:[]};
assert(!check(revoke,'is_valid_showing_failures_only',context(revoke,candidate,outsider,crown)),'redirect never grants an unauthorized actor imperial authority');
// The old synchronous edict option still uses its custom crown context.
assert(engine.check([{key:'WJ_peer_revoke_allowed',op:'=',value:'yes'}],crown,{actor:crown,recipient:candidate,wj_edict_emperor:crown}));
// Han royal men and princesses use the same direct path, not ordinary marquis Tingyi.
hanTitle.holder=crown;
for(const female of [false,true]){
 candidate.is_female=female;candidate.is_male=!female;delete candidate.vars.wj_peer_rank;
 assert(check(grant,'is_shown',context(grant,candidate)));assert(check(grant,'is_valid_showing_failures_only',context(grant,candidate)));
 candidate.vars.wj_peer_rank=female?3:4;
 assert(!check(grant,'is_shown',context(grant,candidate)));assert(check(revoke,'is_valid_showing_failures_only',context(revoke,candidate)));
}
const proxy={...outsider,vars:{}};crown.puppeteer=proxy;
assert.equal(context(revoke,candidate,proxy,crown).secondary_actor,crown);
assert(check(revoke,'is_valid_showing_failures_only',context(revoke,candidate,proxy,crown)),'existing authorized puppet operator remains valid');
delete crown.puppeteer;

// Both the category rows and native More Interactions use this shared row rule.
const menuRow=read('gui/interaction_templates.gui').match(/name = "interaction_widget"[^]*?visible = "\[([^\r\n]+)\]"/)[1];
const bindings=Object.fromEntries([...read('data_binding/WJ_baiguan_menu_filters.txt').matchAll(/definition = "(WJPeerage\w+)"\s+replace_with = "([^\r\n]+)"/g)].map(([,name,expression])=>[name,expression]));
const rowPredicate=menuRow.replace('WJPeerageMenuAllowsEntry',bindings.WJPeerageMenuAllowsEntry)
 .replaceAll('WJPeerageCardMenuOpen',bindings.WJPeerageCardMenuOpen);
const peerageMenus=['wj_palace_management','wj_clan_card','wj_nobles_card'];
for(const menu of ['',...peerageMenus,'wj_district_management','wj_harem_card','wj_mufu_management']){
 const visible=id=>vm.runInNewContext(rowPredicate,{
  CharacterInteractionMenuWindow:{IsFiltered:!!menu,GetCharacter:candidate},
  InteractionItem:{IsCharacterInteraction:true,GetCharacterInteraction:id},
  GetCharacterInteraction:key=>key, WJBaiguanCardOnly:()=>false,
  IsInteractionMenuOpenForCharacterWithFilter:(character,filter)=>character===candidate&&filter===menu,
  ObjectsEqual:(a,b)=>a===b, And:(a,b)=>a&&b, Or:(a,b)=>a||b, Or3:(a,b,c)=>a||b||c, Not:a=>!a
 });
 for(const [cardId,normalId] of [[grant,'WJ_peer_grant_interaction'],[revoke,'WJ_peer_revoke_interaction']])
  assert.deepEqual([cardId,normalId].filter(visible),[peerageMenus.includes(menu)?cardId:normalId],menu);
 assert(visible('gift_interaction'),menu);
}
console.log('PASS: redirect -> native role-only context -> royal grant/revoke visibility, validation, original costs and guarded execution; dead/foreign/unauthorized targets fail. CK3 NOT_RUN.');
