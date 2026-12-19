'use strict';
// Production AST, not a second implementation of eligibility or rewards.
// Fixtures model native participant/army/employer iterators; engine callback timing is NOT_RUN.
const assert=require('node:assert/strict');
const {parse,read,byName,one,runner}=require('./helpers/ck3_effect_harness');
const effects={...byName(parse(read('common/scripted_effects/WJ_mingshi_effects.txt'))),...byName(parse(read('common/scripted_effects/WJ_military_rank_workflow.txt')))};
const triggers={...byName(parse(read('common/scripted_triggers/WJ_han_jin_office_triggers.txt'))),...byName(parse(read('common/scripted_triggers/WJ_court_context_triggers.txt')))};
triggers.WJ_mr_has_rank=byName(parse(read('common/scripted_triggers/WJ_military_rank_names.txt'))).WJ_mr_has_rank;
const actions=byName(parse(read('common/on_action/WJ_mingshi_on_actions.txt')));
const formal=triggers.WJ_mingshi_has_formal_court_office.children[0].children.map(x=>one(x,'POSITION').value);
assert.equal(formal.length,24);
const person=(extra={})=>({is_alive:true,is_ruler:false,is_independent_ruler:false,highest_held_title_tier:0,titles:[],governmentFlags:[],flags:[],modifiers:[],traits:new Set(),xp:{},jobs:{},...extra});
const veteran=extra=>person({traits:new Set(['WJ_mingshi_trait']),...extra});
const defs=f=>byName(parse(read(f+'.txt')));
Object.assign(actions,defs('common/on_action/zz_hdl_jg_on_actions'));
Object.assign(effects,defs('common/scripted_effects/zz_hdl_jg_effects'));
triggers.WJ_kaoke_xp_reward_available_trigger=defs('common/scripted_triggers/WJ_kaoke_triggers').WJ_kaoke_xp_reward_available_trigger;
const listKey=e=>one(e,'name').value;
const battleSide=(c,w)=>c===w.primary_attacker||w.attackers?.includes(c)?'attacker':c===w.primary_defender||w.defenders?.includes(c)?'defender':null;
let r;
r=runner({effects,triggers,values:{'"has_trait_xp(WJ_qingtan_trait)"':c=>c.xp.qingtan_bank||0},
 primitives:{
  always:(c,s,e)=>e.value==='yes',
  has_trait_xp:(c,s,e)=>(c.xp[one(e,'track').value]||0)<Number(one(e,'value').value),
  is_attacker:(w,s,e)=>battleSide(r.resolve(e.value,w,s),w)==='attacker',
  is_defender:(w,s,e)=>battleSide(r.resolve(e.value,w,s),w)==='defender',
  is_attacker_in_war:(c,s,e)=>battleSide(c,r.resolve(e.value,c,s))==='attacker',
  is_defender_in_war:(c,s,e)=>battleSide(c,r.resolve(e.value,c,s))==='defender',
  war_contribution:(w,s,e)=>w.scores.get(r.resolve(one(e,'target').value,w,s))>Number(one(e,'value').value),
  is_target_in_variable_list:(w,s,e)=>(w.variableLists?.[listKey(e)]||[]).includes(r.resolve(one(e,'target').value,w,s)),
  hd_peace_is_scripted_war_trigger:w=>!!w.scripted,
  hdl_active_trigger:(c,s)=>!!s.war.history,hdl_jg_feat_eligible_trigger:c=>!!c.ladder,
  is_vassal_or_below_of:(c,s,e)=>c.liege===r.resolve(e.value,c,s),using_cb:()=>false,
  has_trait:(c,s,e)=>c.traits.has(e.value),
  WJ_mufu_member_valid:c=>!!c.mufu,
  WJ_cr_crowned_king:(c,s,e)=>!!c.crownedKing===(e.value==='yes'),
  WJ_cr_local_empire_title:c=>!!c.localEmpire,
  WJ_name_baron_trigger:c=>false,
  tgp_is_any_minister:c=>!!c.minister,
  is_noble_family_title:(c,s,e)=>!!c.family===(e.value==='yes'),
  is_landless_type_title:(c,s,e)=>!!c.landless===(e.value==='yes'),
  has_council_position:(c,s,e)=>c.council===e.value,
  is_councillor:c=>!!c.council,
  has_court_position:(c,s,e)=>!!c.jobs[e.value],
  any_court_position_employer:(c,s,e)=>Object.values(c.jobs).some(owner=>r.check(e.children,owner,{...s,prev:c})),
  is_court_position_employer:(c,s,e)=>c.jobs[one(e,'court_position').value]===r.resolve(one(e,'who').value,c,s),
  is_in_list:(c,s,e)=>(s.lists?.[e.value]||[]).includes(c),
  is_participant_in_war:(c,s,e)=>!!battleSide(c,r.resolve(e.value,c,s))||(c.wars||[]).includes(r.resolve(e.value,c,s)),
  is_at_war_with:(c,s,e)=>(c.enemies||[]).includes(r.resolve(e.value,c,s)),
 },onEffect(e,c,s,p){
  if(e.key==='add_to_variable_list'){
   ((c.variableLists||={})[listKey(e)]||=[]).push(r.resolve(one(e,'target').value,c,s));return true;
  }
  if(['debug_log','debug_log_scopes'].includes(e.key))return true;
  if(e.key==='trigger_event'&&e.children?.some(x=>x.value==='hdl_jg.0001')){
   assert.equal(one(e,'days').value,'5');
   (s.delayed||=[]).push([c,{root:c,hdl_jg_feat_lord:s.hdl_jg_feat_lord,hdl_jg_feat_loser:s.hdl_jg_feat_loser,wj_mingshi_war_credit:s.wj_mingshi_war_credit}]);
   return true;
  }
  if(e.key==='every_in_list'&&e.children.some(n=>n.key==='variable')||['every_war_participant','every_courtier','every_vassal'].includes(e.key)){
   const field=e.key==='every_in_list'?one(e,'variable').value:({every_courtier:'courtiers',every_vassal:'vassals',every_war_participant:'participants'})[e.key];
   const items=e.key==='every_in_list'?c.variableLists?.[field]:c[field];
   for(const item of items||[])if(r.check(e.children.find(x=>x.key==='limit')?.children||[],item,s,p))
    r.execute(e.children.filter(x=>!['variable','limit'].includes(x.key)),item,s,p);
   return true;
  }
  if(e.key==='add_character_flag'){if(!c.flags.includes(e.value))c.flags.push(e.value);return true;}
  if(e.key==='add_trait'){c.traits.add(e.value);return true;}
  if(e.key==='remove_trait'){c.traits.delete(e.value);return true;}
  if(e.key==='add_trait_xp'){const track=e.children.find(x=>x.key==='track')?.value||'qingtan_bank';c.xp[track]=(c.xp[track]||0)+r.number(one(e,'value'),c,s,p);return true;}
  if(e.key==='save_temporary_scope_as'){s[e.value]=c;return true;}
  if(['every_side_commander','every_side_knight','every_army_in_location','every_knight'].includes(e.key)){
   const field={every_side_commander:'commanders',every_side_knight:'knights',every_army_in_location:'armies',every_knight:'knights'}[e.key];
   for(const item of c[field]||[]){const prev=s.prev;s.prev=c;try{if(r.check(e.children.find(x=>x.key==='limit')?.children||[],item,s,p))r.execute(e.children.filter(x=>x.key!=='limit'),item,s,p);}finally{s.prev=prev;}}return true;
  }
  // Unchanged rank cleanup/contract/mail belong to their own regression suites.
  if(e.key==='trigger_event'){if(e.children)(s.queue||=[]).push({action:one(e,'on_action').value,days:Number(one(e,'days').value)});return true;}
  if(['WJ_mr_clear_rank','WJ_reconcile_contract_privileges_effect'].includes(e.key))return true;
  return false;
 }});
function fire(k,root,scopes={}){scopes.root=root;const a=actions[k];if(r.check(a.children.find(x=>x.key==='trigger')?.children||[],root,scopes))r.execute(one(a,'effect').children,root,scopes);return scopes;}
const celestial=person({governmentFlags:['government_is_celestial'],titles:[{tier:6}],highest_held_title_tier:6,is_ruler:true,is_landed:true,is_independent_ruler:true});
// Genuine local holdings and ministers need no road modifier; trials and virtual titles do not qualify.
for(const tier of [1,2,3,4]){const c=person({governmentFlags:celestial.governmentFlags,titles:[{tier,family:false,landless:false}]});r.run('WJ_mingshi_on_formal_office',c);assert(c.traits.has('WJ_mingshi_trait'));}
for(const c of [person(),person({governmentFlags:celestial.governmentFlags,titles:[{tier:4,family:false,landless:true}]}),person({governmentFlags:celestial.governmentFlags,titles:[{tier:2,family:false,landless:false}],modifiers:['WJ_temp_official_modifier']}),person({council:'councillor_spouse',liege:celestial})]){r.run('WJ_mingshi_on_formal_office',c);assert(!c.traits.has('WJ_mingshi_trait'));}
for(const c of [person({minister:true,governmentFlags:celestial.governmentFlags}),person({mufu:true}),person({council:'councillor_chancellor',liege:celestial})]){r.run('WJ_mingshi_on_formal_office',c);assert(c.traits.has('WJ_mingshi_trait'));}
for(const job of formal){const c=person({jobs:{[job]:celestial}});r.run('WJ_mingshi_on_formal_office',c);assert(c.traits.has('WJ_mingshi_trait'),job);}
for(const jobs of [{wet_nurse_court_position:celestial},{chief_eunuch_court_position:person()},{chief_eunuch_court_position:person(),wet_nurse_court_position:celestial},{bodyguard_court_position:person({governmentFlags:['government_is_celestial'],highest_held_title_tier:1})}]){const c=person({jobs});r.run('WJ_mingshi_on_formal_office',c);assert(!c.traits.has('WJ_mingshi_trait'));}
for(const rank of ['WJ_mr_jiangjun_zhengdong','WJ_mr_zhonglang_dong','WJ_mr_xiaowei_huqiang']){const c=person({traits:new Set([rank]),governmentFlags:celestial.governmentFlags});r.run('WJ_mingshi_on_formal_office',c);assert(c.traits.has('WJ_mingshi_trait'));}
// Accession/proclamation alone gives no trait, while prior service and banked Qingyi survive.
for(const tier of [5,6]){const c=person({is_ruler:true,is_independent_ruler:true,highest_held_title_tier:tier,governmentFlags:celestial.governmentFlags,titles:[{tier:2,family:false,landless:false}]});r.run('WJ_mingshi_on_formal_office',c);assert(!c.traits.has('WJ_mingshi_trait'));c.flags.push('wj_mingshi_served');c.traits.add('WJ_qingtan_trait');c.xp.qingtan_bank=19;r.run('WJ_mingshi_on_formal_office',c);r.run('WJ_mingshi_on_formal_office',c);assert(c.traits.has('WJ_mingshi_trait'));assert(!c.traits.has('WJ_qingtan_trait'));assert.equal(c.xp.qingtan,19);}
// Title callbacks can precede the separate trial on_action. Recheck after it settles.
const pendingLocal=person({governmentFlags:celestial.governmentFlags,titles:[{tier:2,family:false,landless:false}]});
const pendingScope=fire('WJ_mingshi_office_changed',pendingLocal);assert.deepEqual(pendingScope.queue,[{action:'WJ_mingshi_office_settled',days:1}]);assert(!pendingLocal.traits.has('WJ_mingshi_trait'));
pendingLocal.modifiers.push('WJ_temp_official_modifier');fire('WJ_mingshi_office_settled',pendingLocal);assert(!pendingLocal.traits.has('WJ_mingshi_trait'));
pendingLocal.modifiers=[];fire('WJ_mingshi_office_settled',pendingLocal);assert(pendingLocal.traits.has('WJ_mingshi_trait'));
// Every actual grant shares the same exit; not only the public interaction.
for(const choice of [1,82,163]){const c=person({vars:{WJ_mr_choice:choice},governmentFlags:celestial.governmentFlags,top_liege:person({primary_title:{}})});r.run('WJ_mr_apply_selected_rank',c);assert(c.traits.has('WJ_mingshi_trait'));}
for(const file of ['common/court_positions/types/00_celestial_court_positions.txt','common/court_positions/types/00_court_positions.txt','common/court_positions/types/WJ_dasima_court_position.txt'])for(const v of parse(read(file)).children.filter(x=>formal.includes(x.key))){const received=one(v,'on_court_position_received');assert(received.children.some(x=>x.key==='scope:employee'&&x.children.some(y=>y.key==='WJ_mingshi_on_formal_office')));}
// Winning commanders take precedence; no award for absent rulers, defeated sides, raids or non-trait holders.
const war={},commander=veteran(),knight=veteran(),outsider=person(),absent=veteran();
const side={combat:{combat_war:war},commanders:[commander,commander,outsider],knights:[commander,knight,knight,outsider]};
const bs=fire('WJ_mingshi_battle_won',side);assert.equal(commander.xp.jungong,2);assert.equal(knight.xp.jungong,1);assert.equal(absent.xp.jungong,undefined);assert.equal(outsider.xp.jungong,undefined);assert.equal(bs.lists.wj_mingshi_military_participants.length,0);
fire('WJ_mingshi_battle_won',{commanders:[commander],knights:[knight]});assert.equal(commander.xp.jungong,2);
assert(actions.on_combat_end_loser&&!actions.on_liberation_siege_completion);
// Real fortified target, actual friendly armies/knights only; commander priority across armies.
for(const [fort,want] of [[1,1],[3,1],[4,2],[5,2],[6,3],[20,3]]){
 const target={},owner=person({knights:[]}),friend=person({wars:[war],knights:[]}),enemy=person({wars:[war],enemies:[owner],knights:[]}),neutral=person({knights:[]});
 const leader=veteran({is_commanding_army:true,location:{barony:target}}),a={army_owner:owner},b={army_owner:friend,army_commander:leader},e={army_owner:enemy},z={army_owner:neutral},empty={army_owner:owner};a.army_commander=leader;
 const k=veteran({knight_army:a}),fk=veteran({knight_army:b}),ek=veteran({knight_army:e}),nk=veteran({knight_army:z}),home=veteran(),blank=person({knight_army:a});leader.knight_army=a;
 owner.knights=[leader,k,home,blank,k];friend.knights=[fk];enemy.knights=[ek];neutral.knights=[nk];target.title_province={fort_level:fort,armies:[a,b,e,z,empty]};
 const sc=fire('WJ_mingshi_siege_won',owner,{war,barony:target,occupied_baronies:[{},{}]});
 assert.equal(leader.xp.jungong,want);for(const c of [k,fk])assert.equal(c.xp.jungong,1);for(const c of [owner,ek,nk,home,blank])assert.equal(c.xp.jungong,undefined);assert.equal(sc.lists.wj_mingshi_siege_armies.length,0);assert.equal(sc.lists.wj_mingshi_military_participants.length,0);
}
const zeroLeader=veteran({is_commanding_army:true}),zero={title_province:{fort_level:0,armies:[{army_owner:celestial,army_commander:zeroLeader}]}};zeroLeader.location={barony:zero};fire('WJ_mingshi_siege_won',celestial,{war,barony:zero});assert.equal(zeroLeader.xp.jungong,undefined);
// No entry-road modifier is required. Paid once by the all-character pulse, never by a title callback.
function pulse(parent,c,s={}){
 const children=one(actions[parent],'on_actions').children;
 assert.equal(children.length,1);return fire(children[0].key,c,s);
}
const local=(tier,extra={})=>veteran({governmentFlags:celestial.governmentFlags,titles:[{tier}],...extra});
const year=c=>pulse('random_yearly_everyone_pulse',c);
for(const [c,want] of [
 [local(1),1],[local(2),2],[local(3),3],[local(4),4],[local(2,{minister:true}),5],
 [local(2,{titles:[{tier:2},{tier:3},{tier:4,family:true},{tier:5,landless:true}]}),3],
 [veteran({council:'councillor_chancellor',liege:celestial}),1],
 [veteran({governmentFlags:celestial.governmentFlags,traits:new Set(['WJ_mingshi_trait','WJ_mr_jiangjun_zhengdong'])}),1],
 [veteran({mufu:true}),1],[veteran({jobs:{[formal[0]]:celestial}}),1],
 [veteran({council:'councillor_spouse',liege:celestial}),0],[veteran(),0],
 [local(4,{modifiers:['WJ_temp_official_modifier']}),0],[local(4,{titles:[{tier:4,family:true}]}),0],
 [local(4,{is_ruler:true,is_independent_ruler:true,highest_held_title_tier:5}),0]
]){year(c);assert.equal(c.xp.zili||0,want);}
const career=local(2);
for(let i=0;i<30;i++)year(career);
career.titles=[];year(career);assert.equal(career.xp.zili,60);
career.titles=[{tier:4}];year(career);assert.equal(career.xp.zili,64);
for(const trial of [false,true]){
 const c=local(2,{modifiers:trial?['WJ_temp_official_modifier']:[],vars:{wj_kaoke_last_trial:0,wj_kaoke_last_military_award:0}});
 r.run('WJ_ziwang_zhiji_xp_effect',c,{root:c},{VALUE:6});assert.equal(c.xp.zhengji||0,trial?0:3);
 const eligible=()=>r.check(triggers.WJ_kaoke_xp_reward_available_trigger.children,c,{root:c});
 assert.equal(eligible(),!trial);c.modifiers=[];c.vars.wj_kaoke_last_trial=1;assert(!eligible());
}
// Whole-war credit is separate from immediate battle/fort XP. Use the real victory callbacks.
const fighter=extra=>veteran({vars:{},is_landed:true,highest_held_title_tier:3,...extra});
const conflict=(a,d,allies=[],extra={})=>({
 primary_attacker:a,primary_defender:d,participants:[a,d,...allies],attackers:allies,
 vars:{hd_peace_signed_nonce:1},scores:new Map([[a,1],[d,1],...allies.map(c=>[c,2])]),...extra
});
const finish=(w,result='won_attacker')=>pulse('on_war_'+result,w.primary_attacker,{war:w,attacker:w.primary_attacker,defender:w.primary_defender});
const fight=(w,owner,won,commanders,knights)=>pulse(won?'on_combat_end_winner':'on_combat_end_loser',{combat:{combat_war:w},side_primary_participant:owner,commanders,knights});
const xp=(...cs)=>cs.map(c=>c.xp.jungong||0);
{
 const a=fighter(),d=fighter(),ally=fighter(),idle=fighter(),officer=fighter(),k=fighter(),dead=fighter(),foe=fighter();
 const w=conflict(a,d,[ally,idle,person()]),other=conflict(d,a,[],{vars:{},scripted:true});
 w.scores.set(idle,0);
 fight(w,ally,false,[a,ally],[officer,k,dead]);fight(w,a,false,[officer],[officer,k]);
 fight(other,a,false,[],[officer]);dead.is_alive=false;
 assert.deepEqual(xp(a,ally,officer,k),[0,0,0,0]);
 fight(w,d,true,[foe],[]);
 finish(w);finish(w);
 assert.deepEqual(xp(a,ally,idle,d,officer,k,dead,foe),[5,3,0,0,3,1,0,2]);
 finish(other,'won_defender');assert.deepEqual(xp(a,officer,k),[10,4,1]);
}
{
 const a=fighter(),d=fighter(),chief=fighter({is_commanding_army:true}),w=conflict(a,d);
 const barony={title_province:{fort_level:4,armies:[{army_owner:d,army_commander:chief}]}};
 chief.location={barony};pulse('on_siege_completion',d,{war:w,barony});
 assert.deepEqual(xp(chief),[2]);finish(w,'won_defender');assert.deepEqual(xp(d,chief),[5,5]);
 finish(conflict(a,d),'white_peace');finish(conflict(a,d,[],{vars:{}}));
 assert.deepEqual(xp(a,d),[0,5]);
}
// The existing AI feat must total 10/20 even if victory already paid 3/5. Copy only saved event scopes.
const review=defs('events/zz_hdl_jg_events')['hdl_jg.0001'];
const points=defs('common/script_values/zz_hdl_jg_values');
Object.assign(r.values,{hdl_jg_feat_points_1:points.hdl_jg_feat_points_1,hdl_jg_feat_points_2:points.hdl_jg_feat_points_2,current_year:200});
for(const delayed of [false,true]){
 const v=fighter({ladder:true,is_commanding_army:true}),a=fighter({ladder:true,vassals:[v]}),d=fighter({highest_held_title_tier:delayed?4:3});
 a.top_liege=a;d.top_liege=d;v.liege=a;
 const w=conflict(a,d,[],{history:true});fight(w,a,false,[v],[]);
 const s=finish(w);
 if(delayed){
  assert.deepEqual(xp(a,v),[5,3]);assert.equal(s.delayed.length,2);
  d.is_landed=false;
  for(const [c,saved] of s.delayed){
   assert(r.check(one(review,'trigger').children,c,saved));
   r.execute(one(review,'immediate').children,c,saved);
  }
  assert.deepEqual(xp(a,v),[20,20]);
 }else assert.deepEqual(xp(a,v),[5,10]);
 assert(!finish(w).delayed);assert.equal(v.vars.hdl_jg_feat_count,1);
}
for(const result of ['won_defender','white_peace']){
 const d=fighter({ladder:true}),a=fighter({liege:d}),k=fighter();
 const w=conflict(a,d,[],{history:true});fight(w,d,false,[],[k]);
 finish(w,result);
 assert.deepEqual(xp(a,d,k),[0,20,result==='won_defender'?1:0]);
 assert.equal(d.vars.hdl_jg_feat_count,1);
}
console.log('PASS war contribution, both sides, parallel wars, siege roster, de-duplication and delayed feats');
console.log('PASS annual service, highest genuine job, trial and governance gates');
console.log('PASS: production career grants, actual employer/job, virtual/private/spouse/trial exclusions, rank exits, emperor retention, Qingyi transfer, battle/siege XP and de-duplication');
console.log('NOT_RUN: engine callback timing, live battles/sieges and actual GUI crash reproduction');
