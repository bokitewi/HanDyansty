'use strict';
const assert=require('node:assert/strict');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=file=>byName(parse(read(file)));
const effects={
 ...defs('common/scripted_effects/WJ_ty_official_matters_effects.txt'),
 ...defs('common/scripted_effects/WJ_mufu_effects.txt'),
};
const triggers=defs('common/scripted_triggers/WJ_ty_official_matters_triggers.txt');
const values=defs('common/script_values/WJ_ty_new_matters_values.txt');
const r=runner({effects,triggers,values,primitives:{
 NAND:(character,scopes,node)=>!r.check(node.children,character,scopes),
 has_character_modifier:(character,_,node)=>character.modifiers.has(node.value),
 WJ_ty_session:()=>true,WJ_ty_roster_current:()=>true,
},onEffect(node,character,scopes){
 const changes={add_gold:'gold',remove_treasury:'treasury',add_prestige:'prestige',change_influence:'influence'};
 if(changes[node.key]){
  character[changes[node.key]]+=(node.key==='remove_treasury'?-1:1)*r.number(node,character,scopes);
 }else if(node.key==='add_character_flag'){
  character.flags.push(node.value);
 }else if(node.key==='add_character_modifier'){
  character.modifiers.add(one(node,'modifier').value);
 }else if(node.key==='create_artifact'){
  const gift={vars:{},rarity:one(node,'rarity').value,modifier:one(node,'modifier').value};
  character.gifts.push(gift);scopes[one(node,'save_scope_as').value]=gift;
 }else if(node.key==='create_maa_regiment'){
  character.guard+=Number(one(node,'size').value);
 }else if(node.key==='trigger_event'){
  character.pending=node.value;
 }else if(node.key==='WJ_ty_reward_capture_votes'){
  scopes.wj_ty_manager_allowed=1;scopes.wj_ty_final_score=scopes.score;scopes.wj_ty_final_threshold=800;
 }else if(!['random_list','every_player','send_interface_toast','WJ_ty_finish_case'].includes(node.key)){
  return false;
 }
 return true;
}});
function court(treasury=800,gold=500){
 const ruler={vars:{},gold,treasury,is_alive:true};
 const realm={holder:ruler};
 const recipient={vars:{},is_alive:true,is_ai:false,top_liege:ruler,prestige:0,influence:0,
  guard:0,gifts:[],flags:[],modifiers:new Set(),titles:[{vars:{wj_rf_rank:1},tier:4}]};
 const proposer={vars:{wj_ty_topic:20,wj_ty_tier:1,wj_ty_emperor:ruler,wj_ty_target:recipient}};
 for(const character of [ruler,recipient,proposer])character['title:h_china']=realm;
 const scopes={root:proposer,score:800};
 return {ruler,recipient,proposer,realm,scopes};
}
const run=(id,w,character=w.recipient)=>r.run(id,character,w.scopes);
function offer(w){run('WJ_ty_nine_submit',w,w.proposer);return w.recipient.vars.wj_ty_nine_offer;}
{
 const w=court();assert.equal(offer(w),w.ruler);assert.equal(w.recipient.pending,'WJ_tingyi.2');
 assert.equal(offer(w),w.ruler,'duplicate proposal leaves the pending offer intact');
 assert.deepEqual([w.ruler.treasury,w.ruler.gold],[800,500]);
 run('WJ_ty_nine_accept',w);run('WJ_ty_nine_accept',w);
 assert.deepEqual([w.ruler.treasury,w.ruler.gold],[0,300]);
 assert.equal(w.recipient.gifts.length,4);assert(w.recipient.gifts.every(gift=>gift.rarity==='illustrious'));
 assert.equal(w.recipient.guard,1);assert(w.recipient.modifiers.has('WJ_mufu_zhuhu_modifier'));
 assert(w.recipient.flags.includes('wj_ty_nine_received'));assert(!offer(w));
 assert.equal(w.recipient.pending,'WJ_tingyi.3');
 const events=defs('events/WJ_tingyi_events.txt');
 for(const id of [3,4]){
  const event=events[w.recipient.pending];
  assert(r.check(one(event,'trigger').children,w.recipient,w.scopes));
  r.execute(one(one(event,'option'),'hidden_effect').children,w.recipient,w.scopes);
  assert.equal(w.recipient.pending,'WJ_tingyi.'+(id+1));
 }
 assert.equal(w.recipient.gifts.length,4);
 assert.equal(one(events['WJ_tingyi.5'],'option').children.length,1);
}
{
 const w=court();assert(offer(w));run('WJ_ty_nine_decline',w);
 assert(!w.recipient.flags.includes('wj_ty_nine_received'));assert(offer(w));run('WJ_ty_nine_decline',w);
 assert.deepEqual([w.recipient.prestige,w.recipient.influence],[200,100]);
 assert.deepEqual([w.ruler.treasury,w.ruler.gold],[800,500]);assert(offer(w));run('WJ_ty_nine_accept',w);
 assert.equal(w.recipient.gifts.length,4);
}
for(const invalidate of [w=>w.realm.holder={},w=>w.ruler.treasury=400,w=>w.recipient.top_liege={},w=>w.recipient.titles=[]]){
 const w=court();assert(offer(w));invalidate(w);
 run('WJ_ty_nine_accept',w);assert(!w.recipient.gifts.length);assert.equal(w.recipient.guard,0);
}
{
 const w=court();w.scopes.score=799;assert(!offer(w));w.scopes.score=800;w.proposer.vars.wj_ty_memorial=1;assert(!offer(w));
}
console.log('PASS nine gifts: real-fief and funding gates, refusal, repeat offer after decline, one award, unchanged money during voting, stale offer revalidation, and the same flag activating Zhuhu.');
/** Event callbacks can rebuild the source from the pending author after a save/load. */
{
 const w=court();assert(offer(w));delete w.scopes.wj_ty_nine_crown;
 run('WJ_ty_nine_decline',w);assert.equal(w.recipient.prestige,200);assert.equal(w.recipient.influence,100);
 assert(!w.recipient.vars.wj_ty_nine_offer);
}

{
 const lookup=defs('common/customizable_localization/WJ_name_fragments.txt').WJ_NameNineGifts;
 const namedHonor=lookup.children.find(n=>n.key==='text'&&n.children.some(child=>child.key==='trigger'));
 const eligible=one(namedHonor,'trigger').children;
 const w=court();
 assert(!r.check(eligible,w.recipient,w.scopes));
 assert(offer(w));run('WJ_ty_nine_accept',w);
 assert(r.check(eligible,w.recipient,w.scopes),'the actual acceptance flag adds 加九锡');
 w.recipient.is_alive=false;
 assert(!r.check(eligible,w.recipient,w.scopes),'dead name formats use their own titles');
 const attire=defs('gfx/portraits/portrait_modifiers/WJ_ty_nine_attire.txt');
 for(const [group,variant,template,asset] of [
  ['headgear','mianguan','hd_huaxia_emperor_mianliu','m_headgear_hd_huaxia_emperor_mianliu'],
  ['clothing','robe','tgp_korean_imperial_clothes','m_clothes_sec_tgp_korean_imp_02'],
 ]){
  const spec=one(attire['WJ_ty_nine_ceremonial_'+group],'WJ_ty_nine_'+variant);
  const accessory=one(one(spec,'dna_modifiers'),'accessory');
  assert.equal(one(accessory,'template').value,template);
  assert.equal(one(accessory,'accessory').value,asset);
  assert(one(one(one(spec,'weight'),'modifier'),'has_character_flag').value==='wj_ty_nine_received');
 }
 for(const path of ['localization/simp_chinese/custom_localization/WJ_names_l_simp_chinese.yml','localization/simp_chinese/replace/WJ_native_overrides_l_simp_chinese.yml']){
  assert(read(path).includes("[ROOT.Char.Custom('WJ_NameNineGifts')]"));
 }
 console.log('PASS nine gifts titles and the two screenshot accessory IDs use the accepted-award flag.');
}
