'use strict';
const assert=require('node:assert/strict');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=file=>byName(parse(read(file)));
const effects=defs('common/scripted_effects/WJ_royal_roster_effects.txt');
effects.WJ_peer_bind_personal=defs('common/scripted_effects/WJ_peerage_effects.txt').WJ_peer_bind_personal;
const peerTriggers=defs('common/scripted_triggers/WJ_peerage_triggers.txt');
let engine;
engine=runner({effects,triggers:{...defs('common/scripted_triggers/WJ_tianjia_royal_triggers.txt'),...defs('common/scripted_triggers/WJ_harem_triggers.txt'),WJ_peer_valid:peerTriggers.WJ_peer_valid,WJ_peer_personal_valid:peerTriggers.WJ_peer_personal_valid,WJ_peer_realm_head:peerTriggers.WJ_peer_realm_head},values:{},primitives:{
 always:(c,s,n)=>n.value==='yes',
 has_trait:(c,s,n)=>(c.traits||[]).includes(n.value)===(n.op==='!='?false:true),
 WJ_inner_emperor_trigger:(c,s,n)=>!!c.emperor===(n.value==='yes'),
 WJ_harem_member:(c,s,n)=>(!!c.haremMember&&!!c.is_alive)===(n.value==='yes'),
 is_child_of:(c,s,n,p)=>[c.father,c.mother].includes(engine.resolve(n.value,c,s,p)),
 is_consort_of:(c,s,n,p)=>(engine.resolve(n.value,c,s,p)?.consorts||[]).includes(c),
 any_in_list:(c,s,n,p)=>(c.lists?.[one(n,'variable').value]||[]).some(v=>engine.check(n.children.filter(x=>x.key!=='variable'),v,{...s,prev:c},p)),
 WJ_rf_has_fief:(c,s,n)=>!!c.realFief===(n.value==='yes'),
 WJ_peer_family_valid:(c,s,n)=>!!c.familyValid===(n.value==='yes')
},onEffect(n,c,s,p){
 // Existing maintenance, harem and kinship behaviour are not reimplemented here.
 // Fixtures provide the already-maintained grants and engine iteration ranges.
 if(['WJ_waiqi_refresh_roster','WJ_peer_maintain_all'].includes(n.key))return true;
 if(n.key==='save_temporary_scope_as'){s[n.value]=c;return true;}
 if(n.key==='clear_variable_list'){(c.lists||={})[n.value]=[];return true;}
 if(n.key==='add_to_variable_list'){
  ((c.lists||={})[one(n,'name').value]||=[]).push(engine.resolve(one(n,'target').value,c,s,p));return true;
 }
 if(n.key==='add_trait'){(c.traits||=[]).push(n.value);return true;}
 if(n.key==='add_to_global_variable_list'){
  (s.globals[one(n,'name').value]||=[]).push(engine.resolve(one(n,'target').value,c,s,p));return true;
 }
 if(['every_in_global_list','every_in_list','every_child','every_vassal_or_below','every_sibling','every_consort','every_dynasty_member'].includes(n.key)){
  const variable=n.children.find(x=>x.key==='variable')?.value;
  const entries=n.key==='every_in_global_list'?s.globals[variable]:n.key==='every_in_list'?c.lists?.[variable]:n.key==='every_child'?c.children:n.key==='every_sibling'?c.siblings:n.key==='every_consort'?c.consorts:n.key==='every_dynasty_member'?c.members:c.vassals;
  const body=n.children.filter(x=>!['variable','limit'].includes(x.key)),limit=n.children.find(x=>x.key==='limit')?.children||[];
  for(const entry of entries||[]){
   const oldPrev=s.prev;s.prev=c;
   if(engine.check(limit,entry,s,p))engine.execute(body,entry,s,p);
   s.prev=oldPrev;
  }
  return true;
 }
 return false;
}});
const dynasty={members:[]},otherDynasty={members:[]};
const emperor={is_alive:true,is_male:true,is_female:false,emperor:true,dynasty,governmentFlags:['government_is_celestial'],vars:{},primary_title:{lists:{},vars:{}}};
emperor.top_liege=emperor;emperor.primary_title.holder=emperor;
const otherEmperor={...emperor,vars:{},primary_title:{lists:{},vars:{}}};
otherEmperor.top_liege=otherEmperor;otherEmperor.primary_title.holder=otherEmperor;
const scopes={root:emperor,globals:{wj_peer_personal_bearers:[],wj_peer_families:[]}};
function personal(rank,extra={}){
 const c={is_alive:true,is_male:true,is_female:false,dynasty:otherDynasty,top_liege:emperor,traits:[],vars:{wj_peer_personal:true,wj_peer_rank:rank,wj_peer_realm:emperor.primary_title,wj_peer_name:{vars:{}},wj_peer_food:{vars:{}}},...extra};
 if(c.is_female)c.vars.wj_peer_princess=true;
 if(rank!==4&&!c.is_female)c.vars.wj_peer_retired_emperor=true;
 engine.run('WJ_peer_bind_personal',c,scopes);return c;
}
// Royal uncle/cousin is not an emperor's child and need not own a noble-family title.
const royalKing=personal(4,{dynasty}),princess=personal(3,{is_male:false,is_female:true,dynasty});
const nonroyalKing=personal(4);
const retiredDuke=personal(3),retiredMarquis=personal(1);
const dead=personal(4,{is_alive:false}),revoked=personal(4);revoked.traits=[];
const left=personal(4,{top_liege:otherEmperor,dynasty}),wrongOwner=personal(4);wrongOwner.vars.wj_peer_food.vars.wj_peer_food_owner=royalKing;
const foreignGrant=personal(4,{top_liege:otherEmperor});foreignGrant.vars.wj_peer_realm=otherEmperor.primary_title;
const crownPrince=personal(4);crownPrince.traits.push('SanGong_Taizi');
const child={is_alive:true,is_male:true,is_female:false,vars:{},dynasty,traits:[],father:emperor,top_liege:emperor};
const daughter={...child,is_male:false,is_female:true};
const deadChild={...child,is_alive:false};emperor.children=[child,daughter,deadChild];
const brother={...child,father:null,top_liege:otherEmperor};
const sister={...daughter,father:null};const uncle={...brother};
const father={...brother},mother={...sister,dynasty:otherDynasty};
emperor.father=father;emperor.mother=mother;emperor.siblings=[brother,sister,brother];
const spouse={...mother,is_adult:true},palaceWoman={...spouse,haremMember:true,traits:['WJ_harem_cainv'],vars:{wj_harem_realm:emperor.primary_title}};
emperor.consorts=[spouse];emperor.primary_title.lists.wj_harem_members=[palaceWoman];
dynasty.members=[emperor,royalKing,left,princess,child,daughter,deadChild,brother,sister,uncle,father];
const realKing={is_alive:true,dynasty:otherDynasty,realFief:true,top_liege:emperor,vars:{},titles:[{vars:{wj_rf_rank:2}}]};
const realDuke={is_alive:true,dynasty:otherDynasty,realFief:true,top_liege:emperor,vars:{},titles:[{vars:{wj_rf_rank:1}}]};
emperor.vassals=[realKing,realDuke];
const hereditaryMarquis={is_alive:true,dynasty:otherDynasty,top_liege:emperor,vars:{wj_peer_rank:2}};
scopes.globals.wj_peer_families.push({familyValid:true,holder:hereditaryMarquis,vars:{wj_peer_realm:emperor.primary_title}});
for(let pass=0;pass<2;pass++){
 engine.run('WJ_royal_refresh_roster',emperor,scopes);
 // main 2026-10-24 keeps an existing personal royal grant after independence.
 // It still belongs to its granting court; foreign grants and revoked grants stay out.
 assert.deepEqual(emperor.lists.wj_roster_kings,[nonroyalKing,realKing]);
 assert.deepEqual(emperor.lists.wj_roster_princesses,[princess]);
 assert.deepEqual(emperor.lists.wj_roster_noble_dukes,[retiredDuke,realDuke]);
 assert.deepEqual(emperor.lists.wj_roster_marquises,[retiredMarquis,hereditaryMarquis]);
 assert.deepEqual(emperor.lists.wj_roster_sons,[child]);
 assert.deepEqual(emperor.lists.wj_roster_daughters,[daughter]);
 assert.deepEqual(emperor.lists.wj_roster_close_men,[brother,child]);
 assert.deepEqual(emperor.lists.wj_roster_parents,[father,mother]);
 assert.deepEqual(emperor.lists.wj_roster_close_women,[sister,daughter]);
 assert(!emperor.lists.wj_roster_close_women.includes(spouse),'consorts stay on harem pages');
 assert(!emperor.lists.wj_roster_close_men.includes(uncle));
 assert(emperor.lists.wj_roster_dynasty_men.includes(uncle)&&emperor.lists.wj_roster_dynasty_men.includes(left),'same dynasty includes distant and independent members');
 assert(!emperor.lists.wj_roster_dynasty_women.includes(mother),'spouse/parent can be immediate family without sharing the dynasty');
 assert(!emperor.lists.wj_roster_dynasty_men.includes(deadChild));
 assert.deepEqual(emperor.lists.wj_roster_prince_candidates,[child]);
 assert.deepEqual(emperor.lists.wj_roster_empress_candidates,[spouse,palaceWoman]);
 for(const name of ['kings','noble_dukes','marquises'])assert(emperor.lists['wj_roster_'+name].every(c=>c.dynasty!==dynasty),'nobles never repeat royal dynasty');
}
mother.haremMember=true;mother.traits=['SanGong_Taihou'];mother.is_adult=true;
emperor.primary_title.lists.wj_harem_members.push(mother);
engine.run('WJ_royal_refresh_roster',emperor,scopes);
assert.deepEqual(emperor.lists.wj_roster_parents,[father,mother]);
assert(!emperor.lists.wj_roster_dowagers.includes(mother),'the same mother is not repeated across respected sections');
uncle.is_alive=false;engine.run('WJ_royal_refresh_roster',emperor,scopes);
assert(!emperor.lists.wj_roster_dynasty_men.includes(uncle),'dead clan member disappears on refresh');
royalKing.traits=[];engine.run('WJ_royal_refresh_roster',emperor,scopes);
assert.deepEqual(emperor.lists.wj_roster_kings,[nonroyalKing,realKing],'refresh must remove a revoked personal king');
const present=defs('common/scripted_guis/hd_baiguan_scripted_guis.txt').hd_nobles_kings_present;
assert.equal(one(one(present,'is_shown'),'any_in_list').children.find(x=>x.key==='variable').value,'wj_roster_kings');
for(const file of ['gui/hd_nobles_secondary.gui','gui/WJ_royal_pages.gui']){
 const gui=read(file);
 const nobles=gui.slice(gui.indexOf(file.endsWith('hd_nobles_secondary.gui')?'name = "hd_nobles_roster"':"HasValue('WJ_baiguan_page', 'nobles')"));
 assert(nobles.includes("GetList('wj_roster_kings')"));assert(nobles.includes('WJ_royal_group_all_kings'));
}
for(const file of ['localization/simp_chinese/ui/WJ_royal_pages_l_simp_chinese.yml','localization/english/ui/zz_tr_WJ_royal_pages_l_english.yml'])assert(read(file).includes(' WJ_royal_group_all_kings:0 "'));
console.log('PASS: living dynasty, cadet/foreign/independent relatives, immediate-family deduplication, native appointment candidates, no royal nobles, refresh plus original royal grants including main retained independent kings, princesses, grant-court/ownership filters, real fiefs, refresh deduplication and both noble-page bindings');

for(const [file,keys]of [
 ['common/character_interactions/WJ_tianjia_royal_interactions.txt',['CeLi_taizi_interaction','FeiChu_taizi_interaction']],
 ['common/character_interactions/WJ_harem_interactions.txt',['SanGong_CeliHuanghou_interaction','SanGong_divorce_character_interaction']],
 ['common/character_interactions/WJ_peerage_interactions.txt',['WJ_royal_peer_grant_interaction','WJ_royal_peer_revoke_interaction']]
])for(const key of keys){const n=defs(file)[key];assert.equal(one(n,'hidden').value,key.startsWith('WJ_royal_peer_')?'no':'yes');assert(one(n,'is_shown'));assert(one(n,'on_accept'));}
const royalGui=read('gui/hd_royal_secondary.gui'),components=read('gui/WJ_baiguan_people.gui');
for(const key of ['WJ_royal_tab_family','WJ_royal_tab_dynasty','WJ_royal_vacancy','FeiChu_taizi_interaction','SanGong_divorce_character_interaction'])assert(royalGui.includes(key));
for(const action of [1,3])assert(components.includes("GetScriptedGui('WJ_ty_royal_ui_"+action+"').Execute"),'candidate buttons prepare the matching Han deliberation through the shared route');
assert(components.includes("ToggleFilteredCharacterInteractionMenu(Character.Self, WJBaiguanPersonMenuFilter)"));
assert(!components.includes('type WJ_royal_peer_actions'),'no duplicate grant/revoke footer');
assert(!components.includes('WJ_peer_finish')&&!components.includes('WJ_royal_install_prince_effect'),'UI does not bypass source settlement');
console.log('PASS: Han page controls prepare deliberation; independent court source interactions remain available; no direct page grants/fees. Native engine NOT_RUN.');

// Hidden aliases preserve source validation, sponsorship, costs/options and settlement.
{
 const all=defs('common/character_interactions/WJ_peerage_interactions.txt');
 const canonical=n=>({key:n.key,op:n.op,value:n.value,children:n.children?.map(canonical)});
 for(const action of ['grant','revoke']){
  const original=all['WJ_peer_'+action+'_interaction'],alias=all['WJ_royal_peer_'+action+'_interaction'];
  const sourceParts=original.children.filter(n=>!['is_shown','hidden','name','filter_tags'].includes(n.key));
  const aliasParts=alias.children.filter(n=>!['is_shown','hidden','name','filter_tags'].includes(n.key));
  assert(one(alias,'filter_tags').children.some(n=>n.key==='wj_palace_management'));
  assert.deepEqual(aliasParts.map(canonical),sourceParts.map(canonical),'alias cannot change validation, sponsorship, costs or settlement');
  assert(!original.children.some(n=>n.key==='hidden'),'ordinary noble menu entries stay available');
  const gate=one(one(original,'is_shown'),'AND');
  for(const crownScope of [false,true])for(const sameDynasty of [false,true]){
   const recipient={dynasty:sameDynasty?dynasty:otherDynasty},context={actor:emperor,recipient};
   if(crownScope)context.secondary_actor=emperor;
   assert.equal(engine.check(gate.children,emperor,context),!sameDynasty,'royal menu is hidden with and without redirect scope; ordinary nobles remain');
  }
 }
 console.log('PASS: royal-only hidden UI aliases preserve exact native flows; ordinary noble menus remain available.');
}

// Stable partition uses real, maintained grants/fiefs and never changes membership.
{
 const untitledA={...child,vars:{},traits:[]},untitledB={...child,vars:{},traits:[]};
 const first=personal(4,{dynasty}),second={...child,vars:{},traits:[],realFief:true};
 const third=personal(4,{dynasty});third.traits=[];
 emperor.lists.sample=[untitledA,first,untitledB,second,third];
 engine.run('WJ_royal_sort_titled_first',emperor,scopes,{LIST:'sample'});
 assert.deepEqual(emperor.lists.sample,[first,second,untitledA,untitledB,third]);
 assert.deepEqual(emperor.lists.wj_roster_sorted,[]);
 engine.run('WJ_royal_sort_titled_first',emperor,scopes,{LIST:'sample'});
 assert.deepEqual(emperor.lists.sample,[first,second,untitledA,untitledB,third],'refresh ordering is stable and duplicate-free');
 const calls=effects.WJ_royal_refresh_roster.children.filter(n=>n.key==='WJ_royal_sort_titled_first');
 assert.deepEqual(calls.map(n=>one(n,'LIST').value),['wj_roster_close_men','wj_roster_close_women','wj_roster_dynasty_men','wj_roster_dynasty_women']);
}
console.log('PASS: royal close-family/dynasty lists keep both sexes and stable titled-first ordering without grants or fees; heir/empress routes remain separate.');

{
 const defs=byName(parse(read('common/scripted_guis/WJ_ty_official_matters_guis.txt')));
 for(const [action,file,choice] of [[1,'gui/WJ_baiguan_people.gui','prince'],[3,'gui/hd_royal_secondary.gui','empress']]){
  const gui=read(file),route=defs['WJ_ty_royal_vacancy_'+action];
  assert(gui.includes("GetScriptedGui('WJ_ty_royal_vacancy_"+action+"').Execute(GuiScope.SetRoot(GetPlayer.MakeScope).AddScope('crown'"));
  assert(gui.includes("'', '"+choice+"'"),'independent royal pages keep their selection route');
  assert.equal(one(route,'saved_scopes').children[0].key,'crown');
  assert(JSON.stringify(one(route,'effect')).includes('"value":"'+action+'"'));
 }
 for(const action of [1,2,3,4])assert.equal(one(defs['WJ_ty_royal_ui_'+action],'saved_scopes').children[0].key,'candidate');
}
// Palace actions use the real household and revalidate when settled.
{
 const actions=defs('common/character_interactions/WJ_baiguan_card_interactions.txt');
 const palaceTriggers=defs('common/scripted_triggers/WJ_harem_triggers.txt');
 const emperor={vars:{},traits:[],flags:[],is_alive:true,is_adult:true,is_imprisoned:false};
 const realmTitle={holder:emperor};emperor.primary_title=realmTitle;emperor['title:h_china']=realmTitle;
 const consort={['title:h_china']:realmTitle,vars:{wj_harem_realm:realmTitle},traits:['WJ_harem_guiren'],flags:[],is_alive:true,is_female:true,is_adult:true,
  age:25,is_imprisoned:false,is_travelling:false,is_at_war:false,is_ruler:false,top_liege:emperor,employer:emperor,consortOf:emperor};
 const actor={...emperor,age:39,top_liege:emperor,hook:true,usable:true,is_travelling:false,is_at_war:false};
 const palaceScopes={root:emperor,actor:emperor,recipient:consort};
 let prisonRuns=0,tyranny=0,hooks=0;
 const runtime=runner({triggers:palaceTriggers,effects:{},values:{},primitives:{
  WJ_inner_emperor_trigger:(c,s,n)=>(c===emperor)===(n.value==='yes'),
  is_consort_of:(c,s,n,p)=>c.consortOf===runtime.resolve(n.value,c,s,p),
  is_courtier_of:(c,s,n,p)=>c.employer===runtime.resolve(n.value,c,s,p),
  has_imprisonment_reason:c=>Boolean(c.reason),
  has_trait:(c,s,n)=>c.traits.includes(n.value),
  is_imprisoned_by:(c,s,n,p)=>c.imprisoner===runtime.resolve(n.value,c,s,p),
  is_in_prison_type:(c,s,n)=>c.prisonType===n.value,
  has_strong_hook:c=>c.hook,has_usable_hook:c=>c.usable,
  is_close_family_of:c=>Boolean(c.close),
 },onEffect(n,c,s){
  if(n.key==='imprison'){prisonRuns++;consort.imprisoner=c;consort.is_imprisoned=true;consort.prisonType=one(n,'type').value;return true;}
  if(n.key==='release_from_prison'){consort.is_imprisoned=false;delete consort.imprisoner;delete consort.prisonType;return true;}
  if(n.key==='add_character_flag'){c.flags.push(n.value||one(n,'flag').value);return true;}
  if(n.key==='add_tyranny'){tyranny+=Number(n.value);return true;}
  if(n.key==='WJ_harem_assign_effect'){consort.traits=[one(n,'RANK').value];return true;}
  if(n.key==='use_hook'){hooks++;return true;}
  return ['had_sex_with_effect','add_stress'].includes(n.key);
 }});
 const shown=(name,s=palaceScopes)=>runtime.check(one(actions['WJ_harem_'+name+'_interaction'],'is_shown').children,s.actor,s);
 const use=(name,s=palaceScopes)=>runtime.execute(one(actions['WJ_harem_'+name+'_interaction'],'on_accept').children,s.actor,s);
 assert(shown('demote'));use('demote');assert.deepEqual(consort.traits,['WJ_harem_meiren']);
 use('demote');assert.deepEqual(consort.traits,['WJ_harem_gongren']);assert(shown('promote_meiren'));
 use('promote_meiren');assert.deepEqual(consort.traits,['WJ_harem_meiren']);
 assert(shown('cold_palace'));use('cold_palace');use('cold_palace');
 assert.equal(prisonRuns,1);assert.equal(tyranny,10);assert.equal(consort.employer,emperor);assert(consort.flags.includes('wj_harem_cold_palace'));
 assert(!shown('demote'));assert(shown('end_cold_palace'));use('end_cold_palace');assert(!consort.is_imprisoned);
 consort.flags=[];consort.traits=['SanGong_GongWei_1'];
 const pressureScopes={...palaceScopes,root:actor,actor};
 assert(!shown('pressure',pressureScopes));
 emperor.puppeteer=actor;assert(shown('pressure',pressureScopes));
 actor.usable=false;assert(!shown('pressure',pressureScopes));
 actor.usable=true;consort.age=17;assert(!shown('pressure',pressureScopes));
 consort.age=25;consort.close=true;assert(!shown('pressure',pressureScopes));
 consort.close=false;use('pressure',pressureScopes);assert.equal(hooks,1);
 assert(!shown('pressure',pressureScopes));use('pressure',pressureScopes);assert.equal(hooks,1);
 const filters=read('data_binding/WJ_baiguan_menu_filters.txt');
 for(const [id,tag] of Object.entries({
  WJ_royal_card_install_heir:'wj_clan_card',WJ_royal_card_depose_heir:'wj_clan_card',
  WJ_royal_card_crown_empress:'wj_harem_card',WJ_royal_card_depose_empress:'wj_harem_card',
  WJ_royal_card_military_merit:'wj_nobles_card'
 })){
  assert(one(actions[id],'filter_tags').children.some(n=>n.key===tag));assert(filters.includes(id));
 }
 const hud=read('gui/hd_baiguan_dragon_window.gui');
 assert(hud.includes('WJ_royal_waiqi_button'));
 const waiqi=royalGui.slice(royalGui.indexOf('name = "WJ_royal_waiqi_window"'));
 assert(waiqi.includes(".Var('wj_royal_waiqi_woman').Char.GetHouse"));
 assert(waiqi.includes('[DynastyHouse.GetAliveMembers]'));
 assert(!waiqi.includes('GetDynasty.'),'cadet houses are outside the roster');
}
console.log('PASS: palace promotions, custody and in-court release, unauthorized/stale pressure rejection, role-specific menu tags and own-house roster binding. Native execution and input NOT_RUN.');
