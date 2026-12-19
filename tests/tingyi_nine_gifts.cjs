'use strict';
const assert=require('node:assert/strict');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=file=>byName(parse(read(file)));
const effects={
 ...defs('common/scripted_effects/WJ_pq_effects.txt'),
 ...defs('common/scripted_effects/WJ_ty_official_matters_effects.txt'),
 ...defs('common/scripted_effects/WJ_mufu_effects.txt'),
};
effects.WJ_ty_grant_gratitude=byName(parse(read('common/scripted_effects/WJ_tingyi_effects.txt'))).WJ_ty_grant_gratitude;
effects.WJ_ty_grant_grievance=byName(parse(read('common/scripted_effects/WJ_tingyi_effects.txt'))).WJ_ty_grant_grievance;
const triggers=defs('common/scripted_triggers/WJ_ty_official_matters_triggers.txt');
const values=defs('common/script_values/WJ_ty_new_matters_values.txt');
const events=defs('events/WJ_tingyi_events.txt');
const abdication=defs('common/scripted_triggers/WJ_abdication_triggers.txt');
const regency=defs('common/scripted_triggers/WJ_regency_manual_triggers.txt');
const {WJ_qin_gender_eligible}=defs('common/scripted_triggers/WJ_qin_succession_triggers.txt');
effects.WJ_ty_note_recent=byName(parse(read('common/scripted_effects/WJ_tingyi_effects.txt'))).WJ_ty_note_recent;
const r=runner({effects,triggers:{...triggers,...abdication,...regency,WJ_qin_gender_eligible},values,primitives:{
 is_councillor_of:(c,s,n)=>c.employer===r.resolve(n.value,c,s),
 has_council_position:(c,s,n)=>n.value===c.office,
 has_trait_xp:(c,s,n)=>one(n,'trait').value==='WJ_mingshi_trait' && one(n,'value').op==='>=' && c[one(n,'track').value]>=Number(one(n,'value').value),
 WJ_qin_hegemony_male_only:()=>false,
 is_diarch_of_target:(c,s,n)=>r.resolve(n.value,c,s)?.diarch===c,
 has_diarchy_type:(c,_,n)=>c.diarchy===n.value,
 NAND:(character,scopes,node)=>!r.check(node.children,character,scopes),
 has_character_modifier:(character,_,node)=>character.modifiers.has(node.value),
 WJ_ty_session:()=>true,WJ_ty_roster_current:()=>true,WJ_cr_emperor:()=>false,
 is_imprisoned:(ctx,_,node)=>Boolean(ctx.is_imprisoned)===(node.value==='yes'),
 is_available_adult:(ctx)=>ctx.is_available_adult===true,
 is_independent_ruler:(c,_,n)=>Boolean(c.independent)===(n.value==='yes'),
 tgp_is_any_minister:c=>Boolean(c.minister),
 WJ_name_office_councillor:c=>Boolean(c.councillor),
 is_diarch:c=>Boolean(c.diarch),
 WJ_contract_local_official_trigger:()=>false,
 tier:(ctx,_,node)=>ctx.tier===({tier_kingdom:4,tier_empire:5})[node.value],
 is_noble_family_title:(ctx,_,node)=>Boolean(ctx.is_noble_family_title)===(node.value==='yes'),
},onEffect(node,character,scopes){
 if(node.key==='add_opinion'){(character.gratitude||=new Map()).set(r.resolve(one(node,'target').value,character,scopes),one(node,'modifier').value);return true;}
 const changes={add_gold:'gold',remove_short_term_gold:'gold',remove_treasury:'treasury',add_prestige:'prestige',change_influence:'influence'};
 if(changes[node.key]){
  character[changes[node.key]]+=(node.key.startsWith('remove_')?-1:1)*r.number(node,character,scopes);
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
 const ruler={vars:{},gold,treasury,is_alive:true,has_active_diarchy:true,diarchy:'grand_secretariat',
  diarchy_swing:90,highest_held_title_tier:6,governmentFlags:['government_is_celestial']};
 const realm={holder:ruler},chancellery={tier:5};
 const recipient={vars:{},employer:ruler,office:'WJ_minister_cheng_xiang',jungong:0,zhengji:0,influence_level:0,prestige_level:0,is_alive:true,is_ai:false,top_liege:ruler,prestige:0,influence:0,
  guard:0,gifts:[],flags:[],modifiers:new Set(),titles:[chancellery]};
 ruler.diarch=recipient;
 const proposer=recipient;
 Object.assign(proposer.vars,{wj_ty_topic:20,wj_ty_tier:1,wj_ty_emperor:ruler,wj_ty_target:recipient,wj_ty_proposer:proposer});
 for(const character of [ruler,recipient]){
  character['title:h_china']=realm;
  character['title:e_WJ_minister_cheng_xiang']=chancellery;
  for(const office of ['e_minister_grand_marshal','e_minister_chancellor','e_minister_censor','e_minister_of_war']){
   character['title:'+office]={tier:5};
  }
 }
 ruler.titles=[realm];ruler.top_liege=ruler;realm.tier=5;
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
 assert.equal(w.recipient.gifts.length,0);
 assert(!offer(w));
 assert(!r.check(triggers.WJ_ty_nine_rites_complete.children,w.recipient,w.scopes));
 const timeline=[
  {id:3,itemCount:2,guard:0,gate:false},
  {id:4,itemCount:3,guard:1,gate:false},
  {id:5,itemCount:4,guard:1,gate:true},
 ];
 for(const {id,itemCount,guard,gate} of timeline){
  const event=events['WJ_tingyi.'+id];
  assert.equal(w.recipient.pending,'WJ_tingyi.'+id);
  for(let repeat=0;repeat<2;repeat++)r.execute(one(event,'immediate').children,w.recipient,w.scopes);
  assert.equal(w.recipient.gifts.length,itemCount);
  assert.equal(w.recipient.gratitude?.get(w.proposer),undefined,'the applicant does not thank themself');
  for(const portrait of event.children.filter(n=>n.key==='artifact')){
   const gift=r.resolve(one(portrait,'target').value,w.recipient,w.scopes);
   assert(w.recipient.gifts.includes(gift),'option reads the same owned object as the event sidebar');
  }
  assert.equal(w.recipient.guard,guard);
  assert.equal(r.check(triggers.WJ_ty_nine_rites_complete.children,w.recipient,w.scopes),gate);
  assert.equal(r.check(abdication.WJ_ab_real_successor.children,w.recipient,w.scopes),gate);
  assert.equal(w.recipient.modifiers.has('WJ_mufu_zhuhu_modifier'),gate);
  if(id<5)r.execute(one(one(event,'option'),'hidden_effect').children,w.recipient,w.scopes);
 }
 assert(w.recipient.gifts.every(gift=>gift.rarity==='illustrious'));
}
{
 const w=court();assert(offer(w));run('WJ_ty_nine_decline',w);
 assert(!w.recipient.flags.includes('wj_ty_nine_received'));assert(offer(w));run('WJ_ty_nine_decline',w);
 assert.deepEqual([w.recipient.prestige,w.recipient.influence],[200,100]);
 assert.deepEqual([w.ruler.treasury,w.ruler.gold],[800,500]);assert(offer(w));run('WJ_ty_nine_accept',w);
 w.recipient.is_ai=true;run('WJ_ty_nine_rite_first',w);run('WJ_ty_nine_rite_second',w);run('WJ_ty_nine_rite_third',w);
 assert.equal(w.recipient.gifts.length,4);
}
for(const invalidate of [w=>w.realm.holder={},w=>w.ruler.treasury=400,w=>w.recipient.top_liege={},w=>w.recipient.titles=[],w=>w.ruler.diarchy_swing=89,w=>w.ruler.diarch={}]){
 const w=court();assert(offer(w));invalidate(w);
 run('WJ_ty_nine_accept',w);assert(!w.recipient.gifts.length);assert.equal(w.recipient.guard,0);
}
{
 const w=court();w.scopes.score=799;assert(!offer(w));w.scopes.score=800;w.proposer.vars.wj_ty_memorial=1;assert(!offer(w));
}
for (const [track,maximum] of Object.entries({jungong:100,zhengji:100,influence_level:5,prestige_level:5})) {
 const w=court();w.ruler.diarch={};w.recipient[track]=maximum-1;assert(!offer(w),track+' below maximum');
 w.recipient[track]=maximum;assert(offer(w));w.recipient[track]--;
 run('WJ_ty_nine_accept',w);assert(!w.recipient.flags.includes('wj_ty_nine_received'));
 assert.deepEqual([w.ruler.treasury,w.ruler.gold],[800,500]);
 const land=court();land.recipient.titles=[];land.recipient[track]=maximum;
 assert(!offer(land),'rank alone must not replace a high office');
}
for(const office of ['e_WJ_minister_cheng_xiang','e_minister_grand_marshal','e_minister_chancellor','e_minister_censor','e_minister_of_war']){
 const w=court();
 w.recipient.titles=[w.recipient['title:'+office]];
 w.recipient.office=null;
 assert(!offer(w),'title without the office');
 w.recipient.office={"e_WJ_minister_cheng_xiang":"WJ_minister_cheng_xiang","e_minister_grand_marshal":"minister_grand_marshal","e_minister_chancellor":"councillor_chancellor","e_minister_censor":"councillor_spymaster","e_minister_of_war":"councillor_marshal"}[office];
 w.ruler.diarchy_swing=89;
 assert(!offer(w),office+' at level 5');
 w.ruler.diarchy_swing=90;
 assert(offer(w),office+' at level 6');
}
{
 const w=court();
 w.proposer.vars.wj_ty_proposer=w.ruler;
 assert(offer(w),'the emperor may nominate a qualified recipient');
 const other=court();other.proposer.vars.wj_ty_proposer={};assert(!offer(other),'another minister cannot nominate a recipient');
}
{
 const w=court();
 w.recipient.titles=[{vars:{wj_rf_rank:2},tier:5}];
 assert(!offer(w),'a royal fief cannot substitute for a senior office');
 w.recipient.flags=['wj_ty_nine_received'];
 assert(r.check(abdication.WJ_ab_real_successor.children,w.recipient,w.scopes),'completed rites survive the later loss of office');
 w.recipient.vars.wj_ty_nine_rite_stage=2;
 assert(!r.check(abdication.WJ_ab_real_successor.children,w.recipient,w.scopes),'an incomplete ceremony cannot qualify a former officeholder');
}
console.log('PASS nine gifts: five offices, one of five distinctions and funding gates, refusal, repeat offer after decline, one award, unchanged money during voting, stale offer revalidation, and the same flag activating Zhuhu.');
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
 assert(!r.check(eligible,w.recipient,w.scopes));
 for(const stage of ['first','second','third'])run('WJ_ty_nine_rite_'+stage,w);
 w.recipient.minister=true;
 assert(r.check(eligible,w.recipient,w.scopes),'finishing the rites adds 加九锡 to an active officer');
 w.recipient.minister=false;
 assert(!r.check(eligible,w.recipient,w.scopes),'an unemployed fief holder immediately loses the style');
 w.recipient.minister=true;
 w.recipient.independent=true;
 assert(!r.check(eligible,w.recipient,w.scopes),'an independent ruler immediately loses the style');
 assert.equal(w.recipient.gifts.length,4);
 w.recipient.independent=false;
 w.recipient.is_alive=false;
 assert(!r.check(eligible,w.recipient,w.scopes),'dead name formats use their own titles');
 const attire=defs('gfx/portraits/portrait_modifiers/WJ_ty_nine_attire.txt');
 for(const [group,variant,gene,template,asset] of [
  ['hair','dragon_topknot','hairstyles','tgp_chinese_hairstyles','m_hair_tgp_chinese_03'],
  ['headgear','mianguan','headgear','hd_huaxia_emperor_mianliu','m_headgear_hd_huaxia_emperor_mianliu'],
  ['clothing','robe','clothes','tgp_chinese_imperial_clothes','m_clothes_sec_tgp_chinese_imp_02'],
 ]){
  const spec=one(attire['WJ_ty_nine_ceremonial_'+group],'WJ_ty_nine_'+variant);
  const accessory=one(one(spec,'dna_modifiers'),'accessory');
  assert.equal(one(accessory,'gene').value,gene);
  assert.equal(one(accessory,'template').value,template);
  assert.equal(one(accessory,'accessory').value,asset);
  assert(one(one(one(spec,'weight'),'modifier'),'has_character_flag').value==='wj_ty_nine_received');
 }
 for(const path of ['localization/simp_chinese/custom_localization/WJ_names_l_simp_chinese.yml','localization/simp_chinese/replace/WJ_native_overrides_l_simp_chinese.yml']){
  assert(read(path).includes("[ROOT.Char.Custom('WJ_NameNineGifts')]"));
 }
 console.log('PASS nine gifts titles and the three screenshot accessory IDs use the accepted-award flag.');
}

{
 const w=court();
 assert(offer(w));run('WJ_ty_nine_accept',w);
 const rites={};
 const attendee=(fields={})=>({is_available_adult:true,titles:[],...fields});
 const taichang=attendee({titles:[rites],'title:e_minister_of_rites':rites});
 w.ruler['cp:councillor_court_chaplain']=taichang;
 run('WJ_ty_nine_rite_people',w);
 assert.equal(w.scopes.wj_ty_nine_attending_crown,w.ruler);
 assert.equal(w.scopes.wj_ty_nine_taichang,taichang);
 taichang.is_available_adult=false;
 run('WJ_ty_nine_rite_people',w);
 assert(!w.scopes.wj_ty_nine_taichang);
 w.ruler.titles=[];
 w.realm.holder=attendee();
 w.recipient.vars.wj_ty_nine_rite_stage=3;
 delete w.scopes.wj_ty_nine_crown;
 r.execute(one(events['WJ_tingyi.5'],'immediate').children,w.recipient,w.scopes);
 assert(!w.scopes.wj_ty_nine_attending_crown);
 assert.equal(w.scopes.wj_ty_nine_crown,w.ruler,'final result still uses the author even when not attending');

 const zh=read('localization/simp_chinese/WJ_ty_official_matters_l_simp_chinese.yml');
 const en=read('localization/english/WJ_ty_late_boundaries_l_english.yml');
 const cameraSource=read('gfx/portraits/cameras/WJ_ty_nine_cameras.txt');
 const cameras=byName(parse(cameraSource.replaceAll('cylindrical {','{')));
 for(const [key,yaw,fov] of [['reader',10,33],['recipient',-60,45]]){
  const camera=one(cameras['WJ_ty_nine_'+key+'_camera'],'camera');
  assert.deepEqual(one(camera,'position').children.map(n=>Number(n.key)),[270,0,yaw]);
  assert.equal(Number(one(camera,'fov').value),fov);
 }
 for(const [id,stage,rites] of [
  [3,'first',['attire','axe','bows']],
  [4,'second',['chariots','music','guard']],
  [5,'third',['wine','steps','zhuhu']],
 ]){
  const event=events['WJ_tingyi.'+id];
  assert.equal(one(one(event,'override_background'),'reference').value,'courtyard_location');
  const personScopes=['wj_ty_nine_attending_crown','wj_ty_nine_taichang'];
  const descriptions=one(event,'desc').children.filter(node=>node.key==='triggered_desc');
  assert.deepEqual(descriptions.map(node=>one(one(node,'trigger'),'exists').value),personScopes.map(scope=>'scope:'+scope));
  for(const [portrait,scope] of ['left_portrait','center_portrait'].map((key,i)=>[key,personScopes[i]])){
   assert.equal(one(one(event,portrait),'character').value,'scope:'+scope);
   assert.equal(one(one(one(event,portrait),'trigger'),'exists').value,'scope:'+scope);
  }
  assert.equal(one(one(event,'right_portrait'),'character').value,'root');
  assert.deepEqual(event.children.filter(n=>n.key.endsWith('_portrait')&&one(n,'animation').value==='holding_hu').map(n=>n.key),['left_portrait']);
  assert(!one(event,'left_portrait').children.some(n=>n.key==='camera'),'keep the emperor’s framing');
  const reader=one(event,'center_portrait');
  assert.equal(one(reader,'camera').value,'WJ_ty_nine_reader_camera');
  assert.equal(one(reader,'stacking_order').value,'1');
  assert.equal(one(one(event,'right_portrait'),'camera').value,'WJ_ty_nine_recipient_camera');
  assert(!event.children.some(n=>n.key.startsWith('lower_')),'no additional character portraits');
  const immediate=one(event,'immediate');
  assert.equal(one(one(immediate,'hidden_effect'),'WJ_ty_nine_rite_'+stage).value,'yes');
  assert.deepEqual(immediate.children.map(n=>n.key),['hidden_effect'],'hide automatic effect text for already granted gifts');
  const receipts=one(event,'option').children.filter(n=>n.key==='custom_tooltip');
  assert.deepEqual(receipts.map(n=>n.value),rites.map(rite=>'WJ_ty_nine_received_'+rite+'_tt'));
  const artifactPortraits=event.children.filter(n=>n.key==='artifact');
  assert.deepEqual(artifactPortraits.map(n=>one(n,'position').value),id===3?['lower_left_portrait','lower_center_portrait']:['lower_left_portrait']);
  const giftScopes=artifactPortraits.map(n=>{
   const target=one(n,'target').value;
   assert.equal(one(one(n,'trigger'),'exists').value,target,'omit the slot if there is no live artifact');
   return target;
  });
  for(const rite of rites){
   const isArtifact=giftScopes.includes('scope:wj_ty_nine_'+rite);
   const link='[wj_ty_nine_'+rite+(isArtifact?'.GetName]':'|E]');
   for(const loc of [zh,en]){
    const row=loc.match(new RegExp('^ WJ_ty_nine_received_'+rite+'_tt:.*$','m'))?.[0];
    assert(row?.includes(link));
    if(isArtifact){
     for(const level of ['a','b'])assert(loc.includes('WJ_ty_nine_'+rite+'_bonus_'+level+':'));
    }
   }
  }
 }
 console.log('PASS nine rites cast: two attendants, missing Taichang, changed sovereign, balanced framing, artifact-only sidebar, and three named rewards per option.');
}
