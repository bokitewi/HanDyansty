'use strict';

// Run: node tests/tingyi_peerage.cjs
// Existing seven-seat mechanics are covered by tingyi_basic; this executes the
// new production boundary, fees, approvals, original爵册 commit/clear and notices.
// Native event UI, family creation and real title transactions remain engine tests.
const assert=require('node:assert/strict');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=f=>byName(parse(read(f)));
const effects={
 ...defs('common/scripted_effects/WJ_pq_effects.txt'),...defs('common/scripted_effects/WJ_ty_peerage_land_effects.txt'),...defs('common/scripted_effects/WJ_ty_peerage_effects.txt'),...defs('common/scripted_effects/WJ_peerage_effects.txt'),...defs('common/scripted_effects/WJ_real_fief_effects.txt'),...defs('common/scripted_effects/WJ_life_memory_effects.txt')};
effects.WJ_gs_filing_cost=defs('common/scripted_effects/WJ_gs_effects.txt').WJ_gs_filing_cost;
effects.WJ_ty_note_recent=defs('common/scripted_effects/WJ_tingyi_effects.txt').WJ_ty_note_recent;
effects.WJ_ty_send_case_result=defs('common/scripted_effects/WJ_tingyi_memorial_effects.txt').WJ_ty_send_case_result;
Object.assign(effects,defs('common/scripted_effects/WJ_tingyi_appointment_effects.txt'),defs('common/scripted_effects/WJ_tingyi_removal_effects.txt'),defs('common/scripted_effects/WJ_tingyi_native_routes.txt'));
for(const key of ['WJ_ty_invalidate'])effects[key]=defs('common/scripted_effects/WJ_tingyi_effects.txt')[key];
effects.WJ_ty_clear_reward_hooks=defs('common/scripted_effects/WJ_tingyi_memorial_effects.txt').WJ_ty_clear_reward_hooks;
effects.WJ_ty_reward_capture_votes=defs('common/scripted_effects/WJ_tingyi_memorial_effects.txt').WJ_ty_reward_capture_votes;
for(const key of ['WJ_ty_finish_case','WJ_ty_return_idle','WJ_ty_leave_law'])effects[key]=defs('common/scripted_effects/WJ_tingyi_effects.txt')[key];
effects.WJ_ty_grant_gratitude=byName(parse(read('common/scripted_effects/WJ_tingyi_effects.txt'))).WJ_ty_grant_gratitude;
effects.WJ_ty_grant_grievance=byName(parse(read('common/scripted_effects/WJ_tingyi_effects.txt'))).WJ_ty_grant_grievance;
const triggers={...defs('common/scripted_triggers/WJ_ty_peerage_land_triggers.txt'),...defs('common/scripted_triggers/WJ_ty_peerage_triggers.txt'),...defs('common/scripted_triggers/WJ_peerage_triggers.txt')};
triggers.WJ_life_uses_han_calendar=defs('common/scripted_triggers/WJ_tianjia_era_triggers.txt').WJ_life_uses_han_calendar;
triggers.WJ_has_crown_heir_trait=defs('common/scripted_triggers/WJ_tianjia_royal_triggers.txt').WJ_has_crown_heir_trait;
triggers.WJ_ty_no_attached_self=defs('common/scripted_triggers/WJ_ty_military_matters_triggers.txt').WJ_ty_no_attached_self;
triggers.WJ_ty_memorial_session=defs('common/scripted_triggers/WJ_tingyi_memorial_triggers.txt').WJ_ty_memorial_session;
// Native office qualification is tested independently in tingyi_ai_boundaries.
delete triggers.WJ_ty_peer_advance_actor;
const values={...defs('common/script_values/WJ_ty_peerage_values.txt'),WJ_ty_threshold:defs('common/script_values/WJ_tingyi_values.txt').WJ_ty_threshold,
 WJ_ty_ai_case_bonus:defs('common/script_values/WJ_tingyi_values.txt').WJ_ty_ai_case_bonus,
 WJ_ty_total:(c)=>c.score,WJ_ty_max:c=>c.maximum};
triggers.WJ_edict_operator_for=defs('common/scripted_triggers/WJ_edict_triggers.txt').WJ_edict_operator_for;
effects.WJ_ab_cleanup=defs('common/scripted_effects/WJ_abdication_effects.txt').WJ_ab_cleanup;
const successionEffects=defs('common/scripted_effects/WJ_ty_official_matters_effects.txt');
for(const key of ['context','completed','clear'])effects['WJ_ty_succession_'+key]=successionEffects['WJ_ty_succession_'+key];
let r;
const primitive={
 tier:(c,s,n,p)=>c.tier===r.number(n,c,s,p),
 this:(c,s,n,p)=>(r.resolve(n.value,c,s,p)===c)===(n.op!=='!='),
 is_landed:(c,s,n)=>Boolean(c.is_landed)===(n.value==='yes'),
 'holder.top_liege':(c,s,n,p)=>c.holder?.top_liege===(r.resolve(n.value,c,s,p)??(n.value==='title:h_china.holder'?s.root['title:h_china'].holder:undefined)),
 WJ_ty_peer_duchy_valid:()=>true,WJ_ty_peer_duchy_touches:()=>true,
 WJ_ty_peer_advance_actor:c=>c.centralOffice===true,
 WJ_ty_can_open:c=>c.seat===true&&!c.is_ai,
 is_close_family_of:(c,s,n)=>(c.family||[]).includes(r.resolve(n.value,c,s)),
 has_relation_friend:(c,s,n)=>{const other=r.resolve(n.value,c,s);return (c.friend||[]).includes(other)||(other?.friend||[]).includes(c)},
 has_relation_disciple:(c,s,n)=>(c.disciple||[]).includes(r.resolve(n.value,c,s)),
 has_relation_rival:(c,s,n)=>(c.rival||[]).includes(r.resolve(n.value,c,s)),
 opinion:(c,s,n,p)=>{const actual=c.opinions?.get(r.resolve(one(n,'target').value,c,s,p))||0,term=one(n,'value'),wanted=r.number(term,c,s,p);return term.op==='<='?actual<=wanted:actual>=wanted},
 is_target_in_global_variable_list:(c,s,n,p)=>(s.globalLists?.[one(n,'name').value]||[]).includes(r.resolve(one(n,'target').value,c,s,p)),
 is_target_in_variable_list:(c,s,n,p)=>(c.lists[one(n,'name').value]||[]).includes(r.resolve(one(n,'target').value,c,s,p)),
 tgp_is_minister_title:(c,s,n)=>!!c.isMinister===(n.value==='yes'),
 is_noble_family_title:(c,s,n)=>Boolean(c.is_noble_family_title)===(n.value==='yes'),
 custom_description:(c,s,n,p)=>r.check(n.children.filter(x=>x.key!=='text'),c,s,p),
 WJ_ty_session:c=>c.session===true,WJ_ty_roster_current:c=>c.current!==false,
 WJ_ty_memorial_can_open:c=>c.publicEligible===true,
 WJ_ty_reward_ai_can_open:c=>c.is_ai&&c.seat===true,
 WJ_ty_reward_ai_gold_actor:c=>c.is_ai&&c.seat===true,
 WJ_ty_manager_ready:c=>c.manager===true,
 hd_gx_range_valid_trigger:()=>true,
 WJ_gs_unique:(c,s,n)=>n.value==='yes',
 has_relation_disciple:()=>false,
 WJ_ty_memorial_in_realm:(c,s)=>c.top_liege===s.wj_ty_emperor,
 WJ_rf_has_fief:c=>(c.titles||[]).some(t=>t.vars?.wj_rf_rank),
 has_trait:(c,s,n)=>c.traits.includes(n.value),
 has_trait_xp:(c,s,n)=>c.xp[one(n,'track').value]>=Number(one(n,'value').value),
 has_game_rule:()=>false,government_allows:(c,s,n)=>c.allowances.includes(n.value),
 WJ_inner_emperor_trigger:c=>c.emperor===true,
 WJ_cr_crowned_king:(c,s,n)=>Boolean(c.crownedKing)===(n.value==='yes'), WJ_cr_emperor:c=>c.emperor===true,
 any_direct_de_jure_vassal_title:(c,s,n,p)=>(c.children||[]).some(x=>r.check(n.children,x,{...s,prev:c},p)),
 any_de_jure_county:(c,s,n,p)=>(c.counties||[]).some(x=>r.check(n.children,x,{...s,prev:c},p)),
 always:(c,s,n,p)=>r.resolve(n.value,c,s,p),
};
r=runner({effects,triggers,values,primitives:primitive,onEffect(n,c,s,p){
 if(n.key==='WJ_life_record_peerage')return true; // Grant memory is covered by its own suite.
 if(n.key==='create_character_memory'){
  const memory={type:one(n,'type').value,vars:{}};
  (c.memories||=[]).push(memory);
  s.new_memory=memory;return true;
 }
 if(n.key==='save_temporary_scope_as'){s[n.value]=c;return true;}
 if(n.key==='add_opinion'){(c.gratitude||=new Map()).set(r.resolve(one(n,'target').value,c,s,p),{modifier:one(n,'modifier').value,years:r.number(one(n,'years'),c,s,p)});return true;}
 if(['WJ_ty_ai_lobby_begin','WJ_ty_ai_lobby_commit'].includes(n.key))return true;
 if(n.key==='WJ_ty_memorial_open'){c.vars.wj_ty_memorial=1;if(!c.is_ai)c.vars.wj_ty_open=1;return true;}
 if(n.key==='add_character_flag'&&n.children&&!n.children.some(v=>v.key==='years')){(c.flags||=[]).push(one(n,'flag').value);return true;}
 if(n.key==='WJ_ty_refresh_seats')return true;
 if(n.key==='random_list'&&n.children.some(x=>x.children.some(t=>t.key==='WJ_ty_peer_draft_marquis'))){
  const pick=n.children.find(x=>x.key===(c.chooseVillage?'3':'1'));r.execute(pick.children,c,s,p);return true;
 }
 if(n.key==='WJ_gs_file'){
  assert(c.vars.wj_ty_peer_food&&c.vars.wj_ty_peer_name===c.vars.wj_ty_peer_food);
  assert(!c.vars.wj_peer_rank,'nothing granted before the vote');
  c.proposed=c.vars.wj_ty_peer_food;
  fileAndResolve(c,s);return true;
 }
 if(n.key==='remove_character_modifier'){c.modifiers=(c.modifiers||[]).filter(x=>x!==n.value);return true;}
 if(n.key==='random_in_list'){const item=(c.lists[one(n,'variable').value]||[]).find(x=>r.check(one(n,'limit').children,x,{...s,prev:c},p));if(item){const previous=s.prev;s.prev=c;r.execute(n.children.filter(x=>!['limit','variable'].includes(x.key)),item,s,p);s.prev=previous;}return true;}
 if(n.key==='random_vassal_or_below'){const item=(c.vassals||[]).find(x=>r.check(one(n,'limit').children,x,{...s,prev:c},p));if(item){const previous=s.prev;s.prev=c;r.execute(n.children.filter(x=>x.key!=='limit'),item,s,p);s.prev=previous;}return true;}
 if(n.key==='WJ_ty_close'||n.key==='WJ_ty_open'){delete c.vars.wj_ty_topic;delete c.vars.wj_ty_peer_ai;if(n.key==='WJ_ty_close'){delete c.vars.wj_ty_memorial;delete c.vars.wj_ty_open;}else c.vars.wj_ty_open=1;return true;}
 if(n.key==='WJ_ty_succession_notice')return true;
 if(n.key==='every_player'){
  for(const player of (s.wj_ty_emperor.players||[]))if(r.check(one(n,'limit').children,player,s,p))r.execute(n.children.filter(x=>x.key!=='limit'),player,{...s,prev:c},p);
  return true;
 }
 if(n.key==='send_interface_message'){(c.messages||=[]).push({result:p.RESULT,action:s.wj_ty_peer_action,form:s.wj_ty_peer_form,author:s.wj_ty_proposer,target:s.wj_ty_target,name:s.wj_ty_peer_name,food:s.wj_ty_peer_food,fief:s.wj_ty_peer_fief});return true;}
 if(n.key==='WJ_ty_mem_payment_toast'){c.payments=(c.payments||0)+1;return true;}
 if(['add_prestige','change_influence'].includes(n.key)){c[n.key==='add_prestige'?'prestige':'influence']+=r.number(n,c,s,p);return true;}
 if(n.key==='trigger_event'){const id=n.children?one(n,'id').value:n.value;(c.events||=[]).push(id);if(id==='WJ_ty_peerage.6')(c.peerReceipts||=[]).push({decider:s.wj_ty_peer_decider,office:s.wj_ty_peer_decider_office});if(id==='WJ_ty_peerage.1'||id==='WJ_ty_peerage.3')r.execute(one(defs('events/WJ_ty_peerage_events.txt')[id],'immediate').children,c,{...s,root:c},p);return true;}
 if(n.key==='clear_saved_scope'){delete s[n.value];return true;}
 if(n.key==='clear_variable_list'){delete c.lists[n.value];return true;}
 if(n.key==='add_to_variable_list'){(c.lists[one(n,'name').value]||=[]).push(r.resolve(one(n,'target').value,c,s,p));return true;}
 if(['every_held_title','every_sub_realm_county','every_direct_de_jure_vassal_title'].includes(n.key)){
  const xs=n.key==='every_held_title'?c.titles:n.key==='every_sub_realm_county'?c.counties:c.children;
  for(const x of xs||[]){const previous=s.prev;s.prev=c;if(r.check(n.children.find(z=>z.key==='limit')?.children||[],x,s,p))r.execute(n.children.filter(z=>z.key!=='limit'),x,s,p);s.prev=previous;}return true;
 }
 if(['add_trait','remove_trait'].includes(n.key)){if(n.key==='add_trait'){if(!c.traits.includes(n.value))c.traits.push(n.value)}else c.traits=c.traits.filter(t=>t!==n.value);return true;}
 if(['add_to_global_variable_list','remove_list_global_variable'].includes(n.key)){const key=one(n,'name').value,item=r.resolve(one(n,'target').value,c,s,p),list=((s.globalLists||={})[key]||=[]);if(n.key==='add_to_global_variable_list'){if(!list.includes(item))list.push(item)}else s.globalLists[key]=list.filter(x=>x!==item);return true;}
}});
function fileAndResolve(author,s){
 assert(r.check(triggers.WJ_ty_peer_ready.children,author,s));
 r.run('WJ_gs_filing_cost',author,s);
 author.vars.wj_gs_resolving={};
 r.run('WJ_ty_peer_submit',author,s);
 delete author.vars.wj_gs_resolving;
}
function fixture({action=1,memorial=false,manager=true,score=2000}={}){
 const make=name=>({name,centralOffice:true,house:{},vars:{},lists:{},traits:[],titles:[],xp:{jungong:100,zhengji:100},governmentFlags:['government_is_celestial'],allowances:['noble_families'],is_alive:true,is_adult:true,is_male:true,is_female:false,is_imprisoned:false,is_ai:false,prestige:2000,influence:1000,gold:3000,events:[],messages:[]});
 const crown=make('天子'),author=make('提议者'),target=make('功臣'),h={holder:crown,vars:{}};
 crown.top_liege=crown;crown.emperor=true;author.top_liege=target.top_liege=crown;
 crown.dynasty={};author.dynasty={};target.dynasty={};target.house={house_head:target};target.traits.push('WJ_mingshi_trait');
 author.titles.push({holder:author,is_noble_family_title:true,vars:{},traits:[],governmentFlags:[]});
 const family={holder:target,is_noble_family_title:true,vars:{},traits:[],governmentFlags:[]};target.titles.push(family);
 const kingdom={name:'州',tier:4,vars:{},counties:[]},duchy={name:'郡',tier:3,vars:{},de_jure_liege:kingdom},county={name:'县',tier:2,vars:{},holder:target,kingdom,children:[]},barony={name:'亭',tier:1,vars:{},holder:target,kingdom,county};county.children=[barony];county.de_jure_liege=duchy;barony.de_jure_liege=county;kingdom.kingdom=kingdom;duchy.kingdom=kingdom;kingdom.children=[duchy];duchy.children=[county];kingdom.counties=[county];crown.counties=[county];
 author.session=true;author.current=true;author.manager=manager;author.score=score;author.maximum=1200;author.publicEligible=memorial;author.seat=!memorial;
 author.vars={wj_ty_peer_name:action===1?barony:county,wj_ty_peer_food:action===1?barony:county,wj_ty_topic:5,wj_ty_tier:action,wj_ty_proposer:author,wj_ty_emperor:crown,wj_ty_target:target};if(memorial)author.vars.wj_ty_memorial=1;
 for(const c of [crown,author,target])c['title:h_china']=h;crown.players=[author,crown];
 if(action===4){
  // Advanced player proposals are self-only; geography validity is a supplied engine primitive here.

 }
 const s={root:author,current_date:0};
 function addPeer(rank=1){
  Object.assign(family.vars,{wj_peer_rank:rank,wj_peer_name:barony,wj_peer_food:barony,wj_peer_realm:h,wj_peer_bearer:target,wj_peer_last_paid:0});
  Object.assign(target.vars,{wj_peer_rank:rank,wj_peer_family:family,wj_peer_name:barony,wj_peer_food:barony,wj_peer_realm:h});target.traits.push('WJ_peerage_trait');
  barony.vars.wj_peer_name_family=barony.vars.wj_peer_food_family=family;
 }
 return {crown,author,target,family,kingdom,county,barony,s,addPeer,check:key=>r.check(triggers[key].children,author,s),run:key=>r.run(key,author,s)};
}
{
 const f=fixture(),candidate=f.target,crownScope={root:candidate,crown:f.crown};
 const eligible=()=>r.check(triggers.WJ_peer_base_candidate.children,candidate,crownScope,{EMPEROR:f.crown});
 assert(eligible());
 const imperial={tier:5,vars:{},is_noble_family_title:false};
 candidate.titles.push(imperial);assert(!eligible(),'a territorial emperor cannot receive a peerage');
 imperial.isMinister=true;assert(eligible(),'a ministry seat of imperial tier is not a territorial empire');
}
for(const action of [1,2]){
 const f=fixture({action});f.target.xp={jungong:0,zhengji:0};
 f.target.traits=f.target.traits.filter(x=>x!=='WJ_mingshi_trait');
 assert(f.check('WJ_ty_peer_ready'),'Han marquis filing requires no former merit track or fame trait');
 f.run('WJ_ty_peer_submit');assert.equal(f.target.vars.wj_peer_rank,action,'native grant must not reintroduce the removed merit threshold');
 assert.equal(f.target.gratitude.get(f.author).modifier,'WJ_ty_recommended_gratitude','actual completed marquis award thanks its proposer');
}
for(const action of [1,2,3]){
 const f=fixture({action});if(action>=3)f.addPeer();
 assert.equal(f.check('WJ_ty_peer_ready'),true,'actual eligibility action '+action);
 assert.equal(r.number(values.WJ_ty_threshold,f.author,f.s),[400,500,700,1160][action-1]);
 const amount=r.number(values.WJ_ty_peer_fee_prestige,f.author,f.s);assert.equal(amount,0);f.author.prestige=0;assert(f.check('WJ_ty_peer_ready'),'a fee-free matter still uses the full qualification checks');
 assert(f.check('WJ_ty_peer_ready'));f.author.current=false;assert(!f.check('WJ_ty_peer_ready'));
}
{const f=fixture({action:3,memorial:true});f.addPeer();assert(!f.check('WJ_ty_peer_ready'),'no public confiscation');}
for(const action of [1,2])for(const reason of ['refused','manager_refused']){
 const f=fixture({action,memorial:true,score:reason==='refused'?0:2000,manager:reason!=='manager_refused'});
 fileAndResolve(f.author,f.s);assert.equal(f.author.prestige,1900);assert.equal(f.author.influence,980);
 assert(f.author.vars.wj_ty_memorial_cooldown);assert.equal(f.author.messages.at(-1).result,reason);assert.equal(f.crown.events.length,0);assert(!f.target.vars.wj_peer_rank);
 f.run('WJ_ty_peer_submit');assert.equal(f.author.prestige,1900,'closing retains the abolished fee');
}
for(const action of [1,2]){
 const f=fixture({action,memorial:true});const place=action===1?f.barony:f.county;
 fileAndResolve(f.author,f.s);
 assert.equal(f.target.vars.wj_peer_rank,action,'player preselects exact place before approval');
 assert.equal(f.family.vars.wj_peer_rank,action);assert.equal(f.target.vars.wj_peer_food,place);
 assert.equal(f.author.messages.at(-1).result,'granted');assert.equal(f.author.messages.at(-1).form,1);
 assert.equal(f.author.messages.at(-1).name,place);assert(!f.crown.vars.wj_ty_award_author);
 assert(!f.crown.events.includes('WJ_peer.010'),'no post-vote picker for player case');
 assert.equal(f.crown.events.filter(id=>id==='WJ_ty_peerage.6').length,1,'ordinary marquis grant also reports to the emperor');
 const paid=f.author.prestige;f.run('WJ_ty_peer_submit');assert.equal(f.author.prestige,paid,'closed case cannot charge twice');
}
// Selection writes the draft only; cancelling a fresh picker leaves its last complete choice.
{
 const f=fixture(),a=f.author;a.vars.wj_ty_peer_drafting=1;
 Object.assign(a.vars,{wj_peer_crown:f.crown,wj_peer_target:f.target,wj_peer_pending_rank:1,wj_peer_pending_name:f.barony,wj_peer_pending_food:f.barony,wj_peer_ticket:1,wj_peer_flow_version:2});
 const cs={...f.s,wj_peer_ticket:1};r.run('WJ_peer_commit',a,cs);
 assert.equal(a.vars.wj_ty_peer_food,f.barony);assert(!f.target.vars.wj_peer_rank);assert(!a.vars.wj_peer_target);
 a.vars.wj_ty_peer_drafting=1;r.run('WJ_peer_end_workflow',a,cs);assert.equal(a.vars.wj_ty_peer_food,f.barony);
 delete a.vars.wj_ty_peer_food;assert(!f.check('WJ_ty_peer_ready'),'missing land blocks player filing');
}

{
 const f=fixture({action:3});f.addPeer();const privateGold=f.target.gold;f.run('WJ_ty_peer_submit');assert(!f.target.vars.wj_peer_rank);assert(!f.family.vars.wj_peer_rank);assert(!f.barony.vars.wj_peer_food_family);assert.equal(f.target.gold,privateGold);assert.equal(f.author.messages.at(-1).result,'revoked');
}
{
 const f=fixture({action:4});f.addPeer();assert(!f.check('WJ_ty_peer_ready'),'player cannot nominate another person for self advancement');
 f.author.maximum=1450;assert.equal(r.number(values.WJ_ty_threshold,f.author,f.s),1410);
}

for(const action of [1,2]){
 const f=fixture({action}),c=f.crown;c.vars={wj_peer_crown:c,wj_peer_target:f.target,wj_peer_pending_rank:action,wj_peer_ticket:1,wj_peer_flow_version:2,wj_peer_pending_name:f.barony,wj_peer_pending_food:f.barony};
 assert(!r.check(triggers.WJ_peer_commit_valid.children,c,{root:c,wj_peer_ticket:1}),'old Han male marquis workflow cannot bypass the vote');
}
for(const memorial of [false,true]){
 const f=fixture({memorial}),a=f.author;a.is_ai=true;a.vars.wj_ty_peer_ai=1;a.vars.wj_ty_seat_5=a;
 assert.equal(defs('common/script_values/WJ_tingyi_values.txt').WJ_ty_ai_reward_supervision,undefined,'no gifted votes');
}
const namingFlags = one(effects.WJ_ty_peer_workflow_result, 'if').children
 .find(branch => branch.key === 'if' && one(branch, 'limit').children.some(term => term.value === 'wj_ty_award_naming_office'));
assert.deepEqual(namingFlags.children.filter(branch => ['if','else_if'].includes(branch.key)).map(branch => {
 const flag = one(one(branch, 'limit'), 'var:wj_ty_award_naming_office').value;
 const save = one(branch, 'save_scope_value_as');
 assert.equal(one(save, 'name').value, 'wj_ty_peer_decider_office');
 assert.equal(one(save, 'value').value, flag);
 return flag;
}), ['flag:situ','flag:taichang','flag:emperor']);
// A seated or outside proposal always retains its own land, even with the old officers available.
for(const mode of ['situ','taichang','emperor','jailed-situ','busy-taichang']){
 const f=fixture({action:2,memorial:true});
 const situ={is_imprisoned:mode==='jailed-situ',events:[],vars:{}},rites={events:[],vars:{}};
 if(mode==='busy-taichang') rites.vars.wj_ty_award_author=f.author;
 f.crown['title:e_minister_chancellor']={holder:mode.includes('situ')?situ:undefined};
 f.crown['title:e_minister_of_rites']={holder:mode==='emperor'?undefined:rites};
 f.author.is_ai=true;f.author.vars.wj_ty_peer_ai=1;
 fileAndResolve(f.author,f.s);
 assert.equal(f.target.vars.wj_peer_food,f.county);
 assert.equal(f.author.messages.filter(m=>m.result==='granted').length,1);
 assert(!f.author.messages.some(m=>m.result==='approved'));
 assert.deepEqual(f.crown.peerReceipts,[{decider:undefined,office:undefined}]);
 for(const owner of [situ,rites,f.crown])assert(!owner.events.some(id=>['WJ_ty_peerage.3','WJ_peer.010'].includes(id)));
}
// Execute the actual AI preset, not only an AI flag on a hand-prepared case.
for(const memorial of [false,true]){
 const f=fixture({memorial}),a=f.author;f.crown.is_ai=true;a.is_ai=true;a.traits.push('WJ_mingshi_trait');a.house.house_head=a;
 f.run('WJ_ty_peer_ai_consider');
 assert.equal(a.vars.wj_peer_rank,2,'AI still seeks and receives its own legitimate marquisate');assert.equal(a.prestige,2000-(memorial?100:0));assert.equal(a.influence,1000-(memorial?20:0));assert(!a.vars.wj_ty_peer_ai);
 assert.equal(a.messages.at(-1).form,memorial?1:0);assert.equal(a.messages.at(-1).food,f.county,'unchanged AI pipeline still reports actual food and name');
 assert.equal(f.crown.events.filter(id=>id==='WJ_ty_peerage.6').length,1,'AI memorial and seated grant both notify the crown');
}
{
 const f=fixture(),a=f.crown;a.is_ai=true;a.seat=true;a.session=true;a.manager=true;a.score=2000;a.maximum=1200;a.friend=[f.target];a.vassals=[f.target];
 a.vars={wj_ty_topic:5,wj_ty_tier:1,wj_ty_proposer:a,wj_ty_emperor:a};
 r.run('WJ_ty_peer_ai_consider',a,{root:a});assert(f.target.vars.wj_peer_rank===2,'emperor AI may reward a qualified friend, not itself');
}
{
 const f=fixture(),a=f.author;a.is_ai=true;a.vars.wj_ty_open=1;
 f.run('WJ_ty_peer_ai_consider');assert(!f.crown.vars.wj_ty_award_author,'AI cannot overwrite an existing player draft');assert.equal(a.prestige,2000);
}
for(const action of [1,2]){const f=fixture({action,memorial:true});f.crown.is_ai=true;f.run('WJ_ty_peer_submit');assert.equal(f.target.vars.wj_peer_rank,action,'AI crown picks a real available title and settles the original爵册');assert.equal(f.author.messages.at(-1).result,'granted');assert(!f.crown.vars.wj_ty_award_author);}
{
 const f=fixture({action:3});f.addPeer();
 Object.assign(f.crown,{is_independent_ruler:true,highest_held_title_tier:6});
 f.crown.titles.push(f.crown['title:h_china']);
 const scopes={root:f.crown,actor:f.crown,recipient:f.target,secondary_actor:f.crown};
 const interactions=defs('common/character_interactions/WJ_peerage_interactions.txt');
 for(const id of ['WJ_peer_revoke_interaction','WJ_royal_peer_revoke_interaction']){
  const interaction=interactions[id];
  assert(!r.check(one(interaction,'is_shown').children,f.crown,scopes));
  assert(!r.check(one(interaction,'is_valid_showing_failures_only').children,f.crown,scopes));
  r.execute(one(interaction,'on_accept').children,f.crown,scopes);
  assert.equal(f.target.vars.wj_peer_rank,1,'a bypass cannot directly clear a Han marquisate');
 }
 assert(f.check('WJ_ty_peer_ready'),'the real deliberation remains available');
}
for(const rank of [3,4]){
 const f=fixture();f.target.vars.wj_peer_rank=rank;
 assert(!r.check(triggers.WJ_ty_managed_marquis.children,f.author,{...f.s,recipient:f.target,wj_edict_emperor:f.crown}),'existing non-marquis ranks stay on their own routes');
}
{
 const f=fixture();f.target.is_male=false;f.target.is_female=true;
 assert(!r.check(triggers.WJ_ty_managed_marquis.children,f.author,{...f.s,recipient:f.target,wj_edict_emperor:f.crown}),'princess grants stay outside');
}
// An unavailable recorded place must block filing, never switch to a random replacement.
{
 const f=fixture();f.barony.holder.top_liege={};assert(!f.check('WJ_ty_peer_ready'));
}
// The shared old fief entry also covers queued former regent-request replies.
for(const seated of [true,false]){
 const f=fixture({action:4});f.addPeer();f.author.seat=seated;delete f.author.vars.wj_ty_topic;
 r.run('WJ_rf_begin',f.author,{...f.s,wj_rf_recipient:f.target});
 assert.equal(Boolean(f.author.vars.wj_ty_topic===5),seated);
 if(seated){assert.equal(f.author.vars.wj_ty_tier,4);assert.equal(f.author.vars.wj_ty_target,f.author);}
 assert(!f.author.vars.wj_rf_target,'an old request cannot open an unapproved fief picker');assert.equal(f.author.prestige,2000);
}
for(const file of ['common/scripted_effects/WJ_ty_peerage_effects.txt','common/on_action/WJ_ty_peerage_ai_on_actions.txt','common/scripted_guis/WJ_ty_peerage_guis.txt']){
 const walk=n=>{if(n.key==='triggered_desc')assert(n.children.every(c=>['trigger','desc'].includes(c.key)));for(const c of n.children||[])walk(c)};walk(parse(read(file)));
}
// Family entry is idle and retains its compatible target; the grant child rejects an already titled person.
{
 const guis=defs('common/scripted_guis/WJ_ty_peerage_guis.txt'),f=fixture();
 assert(r.check(one(guis.WJ_ty_gui_peer_family,'is_valid').children,f.author,f.s));
 r.execute(one(guis.WJ_ty_gui_peer_family,'effect').children,f.author,f.s);
 assert.equal(f.author.vars.wj_ty_tier,0);assert.equal(f.author.vars.wj_ty_target,f.target);assert(!f.check('WJ_ty_peer_ready'));
 r.execute(one(guis.WJ_ty_gui_peer_tab_0,'effect').children,f.author,f.s);
 assert.equal(f.author.vars.wj_ty_peer_tab,1);assert.equal(f.author.vars.wj_ty_tier,0);assert(!f.check('WJ_ty_peer_ready'),'a grant page waits for the player to choose the rank');
 r.execute(one(guis.WJ_ty_gui_peer_2,'effect').children,f.author,f.s);
 assert.equal(f.author.vars.wj_ty_tier,2);assert.equal(f.author.vars.wj_ty_peer_tab,undefined);
 f.author.vars.wj_ty_target=f.target;f.addPeer();assert(!r.check(one(guis.WJ_ty_gui_peer_tab_0,'is_valid').children,f.author,f.s));
 const before=f.author.vars.wj_ty_tier;r.execute(one(guis.WJ_ty_gui_peer_tab_0,'effect').children,f.author,f.s);assert.equal(f.author.vars.wj_ty_tier,before);
}
{
 const guis=defs('common/scripted_guis/WJ_ty_peerage_guis.txt'),f=fixture({memorial:true});
 r.execute(one(guis.WJ_ty_gui_peer_family,'effect').children,f.author,f.s);assert.equal(f.author.vars.wj_ty_tier,0);
 assert(!r.check(one(guis.WJ_ty_gui_peer_tab_1,'is_valid').children,f.author,f.s),'public petition cannot enter the forbidden revocation child and invalidate its session');
 r.execute(one(guis.WJ_ty_gui_peer_tab_1,'effect').children,f.author,f.s);assert.equal(f.author.vars.wj_ty_tier,0,'stale callback is equally forbidden');
 for(const id of ['09','39','40','41','26','27','46','32','08','10','11','42'])assert(!read('gui/WJ_tingyi.gui').includes('text = WJ_ty_catalog_TY'+id),'removed duplicate or out-of-scope catalog entry '+id);
}
console.log('PASS: live marquis/public eligibility with public-only base fees, 400/500/700/max-40, declined cases, approved exact-rank original title/food settlement, cancellation and duplicate prevention, actual family revocation, duke entity gates, legacy bypass protection, scoped matter-specific AI bonus, idle family entry and titled-person rejection. Engine rendering/title transactions NOT_RUN.');

{
 const f=fixture(),c=f.crown;c.is_ai=true;
 Object.assign(c.vars,{wj_ty_succ_kind:1,wj_ty_succ_crown:c['title:h_china'],wj_ty_succ_emperor:f.target,wj_ty_succ_author:f.author,
  wj_ab_emperor:f.target,wj_ab_transferred:true,wj_ab_placement:true,
  wj_peer_target:f.target,wj_peer_crown:c,wj_peer_pending_rank:1,wj_peer_ticket:1,wj_peer_flow_version:2});
 f.target.vars.wj_ab_successor=c;
 const s={root:c,wj_peer_ticket:1,current_date:0};
 r.run('WJ_peer_build_choices',c,s);r.run('WJ_ty_peer_ai_pick_name',c,s);
 assert.equal(f.target.vars.wj_peer_rank,1,'AI retirement uses the real native territorial selection and award');
 assert(f.target.vars.wj_peer_retired_emperor);assert(!c.vars.wj_ab_placement);assert(!c.vars.wj_ty_succ_kind);assert(!f.target.vars.wj_ab_successor);
}
console.log('PASS authorized AI successor completes the native retired-emperor personal peerage and cleans the original succession workflow.');

{
 const f=fixture(),capital={name:'Capital'},second={name:'Second'};
 Object.assign(f.author.vars,{wj_rf_capital:capital,wj_rf_second:second,wj_ty_peer_third:{name:'Prior third'}});
 r.run('WJ_ty_peer_fief_show_selection',f.author,f.s);
 assert.equal(f.author.vars.wj_ty_peer_capital,capital);
 assert.equal(f.author.vars.wj_ty_peer_second,second);
 assert.equal(f.author.vars.wj_ty_peer_third,undefined,'a new three-duchy draft must not carry the previous third duchy');
 delete f.author.vars.wj_rf_second;
 r.run('WJ_ty_peer_fief_show_selection',f.author,f.s);
 assert.equal(f.author.vars.wj_ty_peer_second,undefined,'going back removes the withdrawn duchy from the preview');
}

// The same source restriction protects player drafts, AI choices and final grants.
for(const rank of [1,2])for(const blocked of ['barony','county','duchy','fief','royal-fief']){
 const f=fixture({action:rank}),duchy=f.county.de_jure_liege;
 f.county.county=f.county;f.county.duchy=f.barony.duchy=duchy;duchy.holder=f.target;
 if(blocked==='barony')f.barony.holder=f.crown;
 if(blocked==='county')f.county.holder=f.crown;
 if(blocked==='duchy')duchy.holder=f.crown;
 if(blocked==='fief')f.kingdom.vars.wj_rf_rank=1;
 if(blocked==='royal-fief')f.county.empire=f.barony.empire={vars:{wj_rf_rank:2}};
 // A county marquis does not consume an individually held barony below someone else's county.
 if(rank===2&&blocked==='barony')continue;
 const land=rank===1?f.barony:f.county;
 const nativeRoot={vars:{wj_peer_crown:f.crown,wj_peer_pending_rank:rank}};
 assert(!r.check(triggers.WJ_peer_place_available.children,land,{root:nativeRoot}),blocked+' picker');
 assert(!f.check('WJ_ty_peer_land_ready'),blocked+' recorded draft');
 assert(!r.check(triggers.WJ_peer_place_available.children,f.kingdom,{root:nativeRoot}),blocked+' directory');
 const before=f.author.prestige;f.run('WJ_ty_peer_submit');
 assert.equal(f.author.prestige,before,'invalid draft must not charge a memorial fee');
 assert(!f.target.vars.wj_peer_rank);
 // Even an approved AI case cannot grant a newly forbidden source.
 f.author.is_ai=f.crown.is_ai=true;f.author.vars.wj_ty_peer_ai=1;
 f.run('WJ_ty_peer_submit');assert(!f.target.vars.wj_peer_rank,blocked+' AI/final grant');
}
{
 const f=fixture();f.crown.capital_county=f.county;
 // No extra capital ban when the actual county/duchy is no longer held by the crown.
 assert(f.check('WJ_ty_peer_land_ready'));
 f.kingdom.name='周国';assert(f.check('WJ_ty_peer_land_ready'),'fief identity is a real marker, not a name');
}
for(const action of [4,5,6])for(const ai of [false,true]){
 const f=fixture({action,memorial:true});f.author.is_ai=ai;
 if(!ai)f.author.vars.wj_ty_open=1;
 assert(r.check(triggers.WJ_ty_memorial_session.children,f.author,f.s),'an obsolete draft retains its UI session so the player can return to marquisate requests');
 assert(!f.check('WJ_ty_peer_ready'),'no stale advancement draft');
 if(ai)assert(!f.check('WJ_ty_peer_ai_session'),'AI memorial cannot bypass the restriction');
 f.run('WJ_ty_peer_submit');assert.equal(f.author.prestige,2000);assert.equal(f.crown.events.length,0);
 if(!ai){
  const gui=defs('common/scripted_guis/WJ_ty_peerage_guis.txt').WJ_ty_gui_peer_family;
  r.execute(one(gui,'effect').children,f.author,f.s);
  assert.equal(f.author.vars.wj_ty_tier,0);assert.equal(f.author.vars.wj_ty_target,f.target);
  assert(r.check(triggers.WJ_ty_memorial_session.children,f.author,f.s),'old public drafts can return to ordinary marquis selection');
 }
}
{
 const guis=defs('common/scripted_guis/WJ_ty_peerage_guis.txt'),f=fixture({memorial:true});
 for(const id of ['tab_2','4','5','6']){
  const gui=guis['WJ_ty_gui_peer_'+id];assert(!r.check(one(gui,'is_valid').children,f.author,f.s));
  r.execute(one(gui,'effect').children,f.author,f.s);assert.equal(f.author.vars.wj_ty_tier,1);
 }
}
console.log('PASS crown-held duchies/counties and marked fief interiors excluded from player/AI grants; memorial advancement blocked at UI, AI session and submission without trapping an old player draft.');
{
 const f=fixture();f.addPeer();
 Object.assign(f.crown.vars,{wj_ty_award_author:f.author,wj_ty_award_target:f.target,wj_ty_award_action:4,wj_ty_award_form:0,wj_rf_target:f.target});
  assert(!r.check(triggers.WJ_ty_duke_workflow_authorized.children,f.crown,{root:f.crown}),'a regent cannot complete a ducal grant to another person');
  f.crown.vars.wj_ty_award_author=f.target;
  assert(r.check(triggers.WJ_ty_duke_workflow_authorized.children,f.crown,{root:f.crown}),'qualified self-advancement remains authorized');
 f.crown.vars.wj_ty_award_form=1;
 assert(!r.check(triggers.WJ_ty_duke_workflow_authorized.children,f.crown,{root:f.crown}),'queued memorial cannot grant a fief');
}
for(const ai of [false,true]){
  const f=fixture({action:4});f.addPeer();f.author.is_ai=ai;
  if(ai)f.author.vars.wj_ty_peer_ai=1;
  f.target.centralOffice=false;
  assert(!r.check(triggers.WJ_ty_duke_candidate.children,f.target,f.s),'non-regent cannot be a ducal candidate');
  assert(!r.check(triggers.WJ_ty_peer_candidate_for.children,f.target,f.s,{OPERATOR:f.author,ACTION:4}),'AI and player candidate routes reject another recipient');
  f.target.centralOffice=true;
  f.author.vars.wj_ty_proposer=f.target;
  assert(r.check(triggers.WJ_ty_peer_candidate_for.children,f.target,f.s,{OPERATOR:f.author,ACTION:4}),'the qualified regent remains a self-advancement candidate');
}

{
 const f=fixture(),c=f.crown;Object.assign(c.vars,{wj_ty_award_author:f.author,wj_ty_award_target:f.target,wj_ty_award_action:5,wj_ty_award_form:0});
 r.run('WJ_rf_end',c,{root:c});assert.equal(f.author.messages.at(-1).result,'incomplete');assert(!c.vars.wj_ty_award_author,'cancelled/no-choice expansion releases the crown award slot');
 const n=f.author.messages.length;r.run('WJ_rf_end',c,{root:c});assert.equal(f.author.messages.length,n);
}

// New behavior: run the production AI stage traversal, snapshot and acknowledgement.
// Geography and the unchanged native title-transaction endpoints are supplied below;
// existing real_fief_reseat covers the land restrictions / expansion implementation.
{
 const eventDefs=defs('events/WJ_ty_peerage_events.txt'),event=eventDefs['WJ_ty_peerage.5'];
 const options=event.children.filter(n=>n.key==='option');assert.equal(options.length,1);
 assert.equal(one(options[0],'name').value,'WJ_ty_peer_fief_confirmation_accept');
 const ack=one(options[0],'hidden_effect').children;
 for(const [action,reseat] of [[4,false],[5,false],[5,true],[6,false]])for(const aiCrown of [false,true]) {
  const f=fixture({action}),c=f.crown,a=f.author;
  c.is_ai=aiCrown;a.is_ai=true;
  const local={...a,top_liege:c,is_ai:false},foreign={...local,top_liege:{}};
  const players=[...(aiCrown?[]:[c]),local,foreign];
  const land=name=>({name,vars:{},tier:3}),capital=land('核心郡'),second=land('第二郡'),third=land('第三郡'),added=land('扩封郡'),fief={name:'旧封国',holder:a,vars:{wj_rf_rank:1}};
  added.de_jure_liege=f.kingdom;
  const cs={root:c},queue=[];let grants=0,settlements=0;
  Object.assign(c.vars,{wj_ty_award_author:a,wj_ty_award_target:a,wj_ty_award_action:action,wj_ty_award_form:0});
  if(action>=5)c.vars.wj_ty_award_fief=fief;
  let t;
  t=runner({effects,triggers,values:{},primitives:{
   this:(x,s,n,p)=>x===t.resolve(n.value,x,s,p),
   WJ_rf_fixed_capital_available:()=>false,WJ_rf_needs_reseat:()=>reseat,
   WJ_ty_peer_draft_picker:()=>false,
   WJ_ty_memorial_in_realm:(x,s)=>x.top_liege===s.wj_ty_emperor,
   WJ_rf_flow_valid:x=>!!x.vars.wj_rf_target,
   WJ_rf_option_available:()=>true,
   WJ_rf_choice_valid:(x,s)=>!!s.wj_rf_choice&&x.lists.wj_rf_choices.includes(s.wj_rf_choice),
   any_held_title:(x,s,n,p)=>x.titles.some(title=>t.check(n.children,title,s,p)),
  },onEffect(n,x,s,p){
   if(n.key==='clear_variable_list'){delete x.lists[n.value];return true;}
   if(n.key==='clear_saved_scope'){delete s[n.value];return true;}
   if(n.key==='WJ_rf_collect_pool')return true; // unchanged native geography
   if(n.key==='WJ_rf_build_choices'){
    x.lists.wj_rf_choices=action===4?[[f.kingdom],[capital],[second],[third]][x.vars.wj_rf_stage]:x.vars.wj_rf_stage===0?[f.kingdom]:[added];return true;
   }
   if(n.key==='random_in_list'){
    const choice=x.lists[one(n,'variable').value].find(y=>t.check(one(n,'limit').children,y,{...s,prev:x},p));
    if(choice)t.execute(n.children.filter(z=>!['variable','limit'].includes(z.key)),choice,{...s,prev:x},p);
    // Native saved scopes persist outside an iterator.
    if(choice)s.wj_rf_choice=choice;return true;
   }
   if(n.key==='WJ_rf_commit'||n.key==='WJ_rf_expand'){
    if(action===4){assert.equal(x.vars.wj_rf_capital,capital);assert.equal(x.vars.wj_rf_second,second);assert.equal(x.vars.wj_rf_third,third);}
    else {assert.equal(x.vars.wj_rf_fief,fief);assert.equal(s.wj_rf_choice,added);}
    grants++;settlements++;t.run('WJ_ty_peer_workflow_result',x,s,{RESULT:'granted'});t.run('WJ_rf_end',x,s);return true;
   }
   if(n.key==='WJ_rf_promote'){assert.equal(x,a);grants++;a.titles.push({vars:{wj_rf_rank:2}});return true;}
   if(n.key==='WJ_ty_peer_workflow_result'){settlements++;return false;}
   if(n.key==='WJ_ty_peer_notice'||n.key==='WJ_ty_grant_gratitude')return true;
   if(n.key==='every_player'){
    for(const who of players){
     if(t.check(one(n,'limit').children,who,s,p))t.execute(n.children.filter(x=>x.key!=='limit'),who,s,p);
    }
    return true;
   }
   if(n.key==='trigger_event'){
    const id=n.value;
    if(id==='WJ_ty_peerage.2')t.execute(one(eventDefs[id],'immediate').children,x,{...s,root:x},p);
    else queue.push({id,who:x,scopes:{...s,root:x}});
    return true;
   }
  }});
  if(action===4)Object.assign(c.vars,{wj_ty_award_capital:capital,wj_ty_award_second:second,wj_ty_award_third:third});
  if(action===5)c.vars.wj_ty_award_land=added;
  t.run('WJ_ty_peer_start_award',c,cs);
  assert.equal(grants,1,'the original legal grant completes automatically');
  assert.equal(settlements,1);
  const receivers=queue.filter(e=>e.id==='WJ_ty_peerage.6').map(e=>e.who);
  assert.equal(receivers.length,action===5?1:2);
  assert.equal(receivers.filter(who=>who===c).length,1);
  assert.equal(receivers.includes(local),action!==5);
  assert(!receivers.includes(foreign));
  assert(!queue.some(e=>e.id==='WJ_rf.1'),'no cancellable advancement picker sent to either emperor');
  assert(!c.vars.wj_ty_award_author);assert(!c.vars.wj_rf_target);
  const result=eventDefs['WJ_ty_peerage.6'],replies=result.children.filter(n=>n.key==='option');
  assert.equal(replies.length,1);assert.equal(one(replies[0],'name').value,'WJ_peer_ack');
  assert(!replies[0].children.some(n=>n.key==='hidden_effect'||n.key==='is_cancel_option'),'receipt cannot veto or execute the grant again');
  t.run('WJ_ty_peer_workflow_result',c,cs,{RESULT:'granted'});assert.equal(queue.length,receivers.length,'cleared case cannot send duplicate receipt');

 }
 console.log('PASS AI advancement 4/5/6: automatic legal selection and grant, one ceremony for human/AI emperor, no veto or repeated grant. Native title transactions remain separate.');
}
