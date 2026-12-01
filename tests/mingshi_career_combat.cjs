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
let r;
r=runner({effects,triggers,values:{'"has_trait_xp(WJ_qingtan_trait)"':c=>c.xp.qingtan_bank||0},
 primitives:{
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
  is_participant_in_war:(c,s,e)=>(c.wars||[]).includes(r.resolve(e.value,c,s)),
  is_at_war_with:(c,s,e)=>(c.enemies||[]).includes(r.resolve(e.value,c,s)),
 },onEffect(e,c,s,p){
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
assert(!actions.on_combat_end_loser&&!actions.on_liberation_siege_completion);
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
const unrelatedTrack=one(effects.WJ_ziwang_shili_xp_effect,'if');assert(one(unrelatedTrack,'limit').children.some(x=>x.key==='WJ_has_entry_road_trigger'));
console.log('PASS: production career grants, actual employer/job, virtual/private/spouse/trial exclusions, rank exits, emperor retention, Qingyi transfer, battle/siege XP and de-duplication');
console.log('NOT_RUN: engine callback timing, live battles/sieges and actual GUI crash reproduction');
