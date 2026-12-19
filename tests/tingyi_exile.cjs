'use strict';
// node tests/tingyi_exile.cjs — production eligibility, crime grade, submit and native resignation leaf.
// The native title succession / camp creation primitives are fixture boundaries.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {r,effects,triggers,world,ready,run}=require('./tingyi_royal_penalties.cjs');
const {read,parse,byName}=require('./helpers/ck3_effect_harness');
const gs=byName(parse(read('common/scripted_triggers/WJ_gs_triggers.txt')));
for(const name of ['WJ_gs_heavy','WJ_gs_convicted'])triggers[name]=gs[name];
const interested=w=>r.check(triggers.WJ_ty_ai_penalty_interest.children,w.target,w.s);
for(const charge of [4,5,6,7,8,9]){
 const w=world(16);w.king.reasons=[];w.author.is_ai=true;
 w.target.modifiers=charge%2?[]:['WJ_ty_disbarred_modifier'];
 w.target.vars['wj_ty_charge_'+charge]=1;w.target.traits=['WJ_ty_infamy_'+charge];
 assert(ready(w)&&interested(w),'a convicted prisoner needs no office or entry road: '+charge);
 w.target.vars.wj_gs_reject_exile=1;assert(!interested(w));delete w.target.vars.wj_gs_reject_exile;
 w.target.reserved=true;assert(!interested(w));w.target.reserved=false;
 w.target.councilOwner=w.king;assert(!interested(w));delete w.target.councilOwner;
 run(w);assert(w.target.is_landless_adventurer&&!w.target.is_imprisoned);
}
{
 const w=world(16);w.target.modifiers=[];w.king.reasons=[];w.target.vars.wj_ty_charge_1=1;
 assert(ready(w));w.author.is_ai=true;assert(!interested(w),'a minor charge alone does not prompt AI exile');
 w.author.vars.wj_ty_tier=2;assert(!ready(w),'obsolete execution variant of exile stays disabled');
}
// Actual disbarment strips the entry road. The marshal can still find the same prisoner later.
{
 const w=world(14);
 w.target.vars.wj_ty_charge_6=1;w.target.traits=['WJ_ty_infamy_6'];
 run(w);assert(w.target.modifiers.includes('WJ_ty_disbarred_modifier')&&!w.target.modifiers.includes('WJ_xiaolian_modifier'));
 w.king.reasons=[];w.author.is_ai=true;
 Object.assign(w.target,{is_imprisoned:true,jailer:w.justice});
 w.justice.prisoners=[{...w.target,reserved:true},w.target];
 delete w.author.vars.wj_ty_target;
 r.run('WJ_ty_ai_pick_penalty',w.author,w.s,{TOPIC:16});
 assert.equal(w.author.vars.wj_ty_target,w.target);
 assert(ready(w)&&w.target.is_imprisoned&&!w.target.is_landless_adventurer);
 run(w);assert(w.target.is_landless_adventurer&&!w.target.is_imprisoned);
}
function landed(tier=4){
 const w=world(16);w.target.is_landed=true;w.target.is_landless_ruler=false;w.target.highest_held_title_tier=tier;
 w.heir=w.make('合法继任者');w.heir.top_liege=w.king;
 w.office={vars:{},tier,holder:w.target,current_heir:w.heir,is_noble_family_title:false,is_landless_type_title:false,tgp_is_minister_title:false};
 w.family={vars:{},tier:1,holder:w.target,is_noble_family_title:true,is_landless_type_title:true,tgp_is_minister_title:false};
 w.target.titles=[w.family,w.office];return w;
}
for(const tier of [2,3,4,5]){
 const w=landed(tier);assert(ready(w),'no public-office rank cap: '+tier);run(w);
 assert.equal(w.office.holder,w.heir,'native succession receives the former office');
 assert(w.target.is_landless_adventurer);assert(!w.target.is_imprisoned);assert.equal(w.target.top_liege,w.target);
 assert.deepEqual(w.s.exileOrder,['retire','camp']);assert.equal(w.target.gold,100,'no automatic confiscation');
 assert(w.family.destroyed,'old family title is cleared only after actual camp creation');assert.equal(w.author.notices[0],'granted');
 const calls=w.s.exileOrder.length;run(w);assert.equal(w.s.exileOrder.length,calls,'no duplicate retirement or exile');
}
for(const charge of [1,4,6]){
 const w=world(16);w.king.reasons=[];w.target.vars['wj_ty_charge_'+charge]=1;
 assert(ready(w),'the existing minor / medium / heavy classification is reused');run(w);assert(w.target.is_landless_adventurer);
}
for(const kind of ['innocent','centralCouncil','ministerTitle','imperialCourtPost','notInJusticePrison','royal','minor','adventurer','foreign']){
 const w=landed();
 if(kind==='innocent')w.king.reasons=[];
 if(kind==='centralCouncil')w.target.councilOwner=w.king;
 if(kind==='ministerTitle')w.target.titles.push({tier:5,tgp_is_minister_title:true,is_noble_family_title:false});
 if(kind==='imperialCourtPost'){w.target.posts=['favored'];w.target.courtEmployers=[w.king];}
 if(kind==='notInJusticePrison')delete w.target.jailer;
 if(kind==='royal')w.target.dynasty=w.king.dynasty;
 if(kind==='minor')w.target.is_adult=false;
 if(kind==='adventurer')w.target.is_landless_adventurer=true;
 if(kind==='foreign')w.target.top_liege=w.target;
 assert(!ready(w),kind);run(w);assert(!w.s.exileOrder,kind);assert.equal(w.office.holder,w.target,kind);
}
{
 const w=world(16);w.target.councilOwner=w.king;assert(!ready(w));delete w.target.councilOwner;
 assert(ready(w),'dismissed official retains an entry road and may be exiled');run(w);assert.deepEqual(w.s.exileOrder,['camp']);
}
{
 const w=world(16);w.target.courtEmployers=[w.justice];assert(ready(w),'a subordinate public court is not the imperial court');
}
{
 const w=landed();w.s.failStepDown=true;run(w);assert.equal(w.office.holder,w.target);assert(w.target.is_imprisoned);
 assert(!w.target.is_landless_adventurer);assert.equal(w.king.tyranny,0);assert.deepEqual(w.author.notices,['incomplete']);
}
{
 const w=landed();w.s.failCamp=true;run(w);assert(!w.family.destroyed,'failed camp creation does not destroy the old family title');assert.deepEqual(w.author.notices,['incomplete']);
}
// Exile runs the same native send/accept leaves once, with the emperor as
// expeller after the recipient's top liege has become the recipient itself.
{
 const w=landed(),inside={task_contract_location:{county:{holder:w.king}}},outsideLord=w.make('境外君主');outsideLord.top_liege=outsideLord;
 const outside={task_contract_location:{county:{holder:outsideLord}}},active={};w.target.taskContracts=[inside,outside];w.target.activeContracts=[active];w.target.kejiangLord=w.king;
 run(w);assert.equal(w.target.vars.adventurer_expeller,w.king);assert.equal(w.target.top_liege,w.target);
 assert(w.target.opinionModifiers.get(w.king).includes('demanded_eviction_opinion'));
 assert(inside.invalidated);assert(!outside.invalidated);assert(active.invalidated);assert(!w.target.kejiangLord);
 assert.equal(w.target.toasts,1);assert.deepEqual(w.target.events,['ep3_interactions_events.0500','ep3_interactions_events.0501']);
 assert.deepEqual(w.target.scheduled.map(e=>[e.id,e.days,e.months]),[['ep3_interactions_events.0500','1',undefined],['ep3_interactions_events.0501',undefined,'3']]);
 assert(w.target.scheduled.every(e=>e.actor===w.king&&e.puppet===w.king&&e.recipient===w.target));
 run(w);assert.equal(w.target.toasts,1);assert.equal(w.target.events.length,2,'no duplicate native eviction');
}
for(const failure of ['failStepDown','failCamp']){
 const w=landed();w.s[failure]=true;run(w);assert(!w.target.vars.adventurer_expeller);assert(!w.target.events);assert(!w.target.toasts);
}
// Native interaction still uses the same phase leaves; no menu, AI weight,
// cooldown, auto-accept or delayed event logic was replaced.
{
 const interaction=byName(parse(read('common/character_interactions/06_ep3_laamp_interactions.txt'))).evict_adventurer_interaction;
 for(const [phase,key] of [['on_send','WJ_laamp_eviction_send_effect'],['on_accept','WJ_laamp_eviction_accept_effect']]){
  const callback=interaction.children.find(x=>x.key===phase);assert.equal(callback.children.length,1);assert.equal(callback.children[0].key,key);assert(effects[key]);
 }
 assert(!JSON.stringify(effects.WJ_ty_exile_apply).includes('remove_laamp_from_exiled_county_automatically_effect'),'ordinary eviction owns the native AI stay/leave choice');
}
// Obsolete modifier is removed across all loaded runtime definitions and tests;
// the surviving disbarment / restoration route uses one existing -99 modifier.
const removed='mod_'+['yongbuluyong','1'].join('_');
for(const dir of ['common','events','localization','gui','tests']){
 for(const f of fs.readdirSync(path.join(__dirname,'..',dir),{recursive:true}))if(/\.(txt|yml|gui|cjs)$/.test(f)){
  assert(!fs.readFileSync(path.join(__dirname,'..',dir,f),'utf8').includes(removed),'obsolete reference: '+dir+'/'+f);
 }
}
const modifiers=byName(parse(read('common/modifiers/WJ_zhaoshu_modifiers.txt')));
assert(!modifiers[removed]);assert(modifiers.WJ_ty_disbarred_modifier);
const w=world(16);w.target.modifiers=['WJ_ty_disbarred_modifier'];assert(r.check(triggers.WJ_ty_official_disbarred.children,w.target,w.s));
for(const file of ['common/character_interactions/WJ_huangdi_zhaoshu_interactions.txt','common/scripted_triggers/WJ_edict_triggers.txt'])assert(read(file).includes('has_character_modifier = WJ_ty_disbarred_modifier'));
assert(JSON.stringify(effects.WJ_ty_official_apply).includes('WJ_ty_disbarred_modifier'));
console.log('PASS exile: no rank / landed exclusion, real crime grades without office requirements, central-office denial / dismissal, custody and existing protections; native office succession precedes camp creation, failure and replay checks; obsolete modifier absent, one disbarment remains. LIVE ENGINE NOT_RUN.');
