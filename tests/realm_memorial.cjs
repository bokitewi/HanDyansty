'use strict';
const assert=require('node:assert/strict');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=f=>byName(parse(read(f)));
const fx={...defs('common/scripted_effects/WJ_realm_memorial_effects.txt'),...defs('common/scripted_effects/WJ_name_memorial_storage.txt'),...defs('common/scripted_effects/WJ_tianjia_miaoshi_effects.txt'),WJ_qin_ensure_law:defs('common/scripted_effects/WJ_qin_succession_effects.txt').WJ_qin_ensure_law};
const cr=defs('common/on_action/WJ_chinese_coronation_on_actions.txt').WJ_cr_inherit_king;
const events=defs('events/WJ_realm_memorial_events.txt'),names=defs('common/customizable_localization/WJ_real_fief_miaoshi.txt');
const triggers={
 WJ_cr_inherited_king_choice_valid:defs('common/scripted_triggers/zz_WJ_chinese_coronation_triggers.txt').WJ_cr_inherited_king_choice_valid,
 WJ_qin_hegemony_male_only:defs('common/scripted_triggers/WJ_qin_succession_triggers.txt').WJ_qin_hegemony_male_only,
};
const nickLoc=Object.fromEntries(['localization/simp_chinese/custom_localization/WJ_names_l_simp_chinese.yml','localization/simp_chinese/replace/zz_WJ_real_fief_miaoshi_l_simp_chinese.yml'].flatMap(f=>[...read(f).matchAll(/^\s+(\w+):\d*\s+"(.*)"\s*$/gm)].map(m=>[m[1],m[2]])));
function fullRank(c){
 const row=names.WJ_rf_miaoshi_full_rank.children.find(n=>n.key==='text'&&(!n.children.some(x=>x.key==='trigger')||e.check(one(n,'trigger').children,c,{root:c})));
 return nickLoc[one(row,'localization_key').value];
}
let e,queue=[];
function realmText(c){
 const scopes={root:c};
 for(const n of names.WJ_rf_dead_realm.children.filter(n=>n.key==='text')){
  const local={...scopes},setup=n.children.find(x=>x.key==='setup_scope');if(setup)e.execute(setup.children,c,local);
  if(e.check(one(n,'trigger').children,c,{...local})){
   assert.equal(one(n,'localization_key').value,'WJ_realm_frozen_display');
   return local.wj_realm_memorial_label.nickname;
  }
 }
 throw Error('No frozen realm display');
}
e=runner({effects:fx,triggers,values:{},primitives:{
 always:(c,s,n,p)=>e.resolve(n.value,c,s,p)===true,
 has_trait:(c,s,n)=>(c.traits||[]).includes(n.value),
 has_dead_character_variable:(c,s,n)=>Object.hasOwn(c.dead||{},n.value),
 WJ_has_miaoshi_trigger:(c,s,n)=>!!c.namedPosthumously===(n.value==='yes'),
 WJ_rf_has_fief:(c,s,n)=>!!c.kind?.startsWith('fief')===(n.value==='yes'),
 WJ_name_actual_emperor_trigger:(c,s,n)=>(c.kind==='emperor')===(n.value==='yes'),
 WJ_cr_crowned_king:(c,s,n)=>(!!c.is_alive&&!!c.is_independent_ruler&&c.highest_held_title_tier===5&&!!c.vars.wj_cr_independent_king)===(n.value==='yes'),
 WJ_cr_local_empire_title:(c,s,n)=>(c.tier===5)===(n.value==='yes'),
 WJ_inner_emperor_trigger:c=>c.is_independent_ruler&&c.highest_held_title_tier===5&&!c.vars.wj_cr_independent_king,
 has_realm_law:(c,s,n)=>c.orderLaw===n.value,
},onEffect(n,c,s,p){
 if(n.key==='add_realm_law_skip_effects'){c.orderLaw=n.value;return true;}
 if(n.key==='clear_saved_scope'){delete s[n.value];return true;}
 if(n.key==='create_character'){s[one(n,'save_scope_as').value]={is_alive:true,vars:{},traits:[]};return true;}
 if(n.key==='make_unprunable'){c.unprunable=true;return true;}
 if(n.key==='death'){c.is_alive=false;c.vars={};return true;}
 if(n.key==='give_nickname'){
  if(n.value==='WJ_realm_frozen_name'){assert(c.is_alive);assert(c.vars.wj_realm_source_title);assert.equal(c.vars.wj_realm_source_is_fief,s.wj_realm_dead.kind.startsWith('fief')?1:0,'old fief metadata must not override current independent royal country name');c.nickname=c.vars.wj_realm_source_title.name;}
  else if(n.value==='WJ_rf_miaoshi_base')c.nickname=realmText(c);
  else {
   assert(nickLoc[n.value]);
   c.nickname=nickLoc[n.value].replace('[Character.GetNicknameNoTooltip]',c.nickname||'').replace("[Character.Custom('WJ_rf_miaoshi_full_rank')]",fullRank(c));
   assert(!c.nickname.includes('['),'final posthumous nickname must resolve');
  }return true;
 }
 if(n.key==='remove_nickname'){delete c.nickname;return true;}
 if(n.key==='trigger_event'){queue.push({id:n.value||one(n,'id').value,host:c,scopes:{...s,root:c}});return true;}
 if(n.key==='set_dead_character_variable'){
  assert.equal(c.is_alive,false);const k=one(n,'name').value,v=e.resolve(one(n,'value').value,c,s,p);(c.dead||={})[k]=v;c['dead_var:'+k]=v;c.writes=(c.writes||0)+1;return true;
 }
 if(['add_legitimacy','add_prestige','add_dynasty_prestige'].includes(n.key)){const key=n.key.slice(4);c[key]=(c[key]||0)+e.number(n,c,s,p);return true;}
 if(n.key==='change_influence'){c.influence=(c.influence||0)+e.number(n,c,s,p);return true;}
 if(n.key==='WJ_title_style_reconcile'||n.key==='WJ_miaoshi_initialize_effect'||n.key==='WJ_miaoshi_record_founder')return true;
}});
function renderedFief(c, office){
 const prefix=names.WJ_rf_dead_name_prefix.children.find(n=>n.key==='text'&&(!n.children.some(x=>x.key==='trigger')||e.check(one(n,'trigger').children,c,{root:c})));
 const designation=nickLoc[one(prefix,'localization_key').value]
  .replace("[ROOT.Char.Custom('WJ_rf_dead_realm')]",realmText(c))
  .replace('[ROOT.Char.GetNicknameNoTooltip]',c.nickname||'');
 return nickLoc.WJ_rf_dead_full_name
  .replace("[ROOT.Char.Custom('WJ_rf_dead_name_prefix')]",designation)
  .replace("[ROOT.Char.Custom('WJ_LastOffice')]",office+' ')
  .replace('[ROOT.Char.GetDynasty.GetBaseNameNoTooltip]',c.dynasty.name)
  .replace('[ROOT.Char.GetOriginalFirstName]',c.firstName);
}
function fixture(kind,heir=true){
 const rank=kind==='fief_duke'?1:2,title={name:'旧国',tier:kind==='fief_duke'?4:5,vars:{}};
 if(kind.startsWith('fief'))title.vars.wj_rf_rank=rank;
 const successor={is_alive:true,is_independent_ruler:!kind.startsWith('fief'),highest_held_title_tier:title.tier,primary_title:title,governmentFlags:['government_is_celestial'],vars:{},dynasty:{},traits:[],orderLaw:'single_heir_succession_law'};
 if(heir)title.current_heir=successor;
 const dead={kind,is_alive:true,is_independent_ruler:!kind.startsWith('fief'),highest_held_title_tier:title.tier,primary_title:title,vars:{},traits:[],dynasty:{vars:{},name:'刘'},firstName:'甲'};title.holder=dead;
 if(kind==='king')dead.vars.wj_cr_independent_king=true;
 if(kind.startsWith('fief'))dead.vars.wj_rf_owned_title=title;
 return {dead,title,successor};
}
for(const kind of ['fief_duke','fief_king','king','emperor']){
 queue=[];const {dead,title,successor}=fixture(kind),scopes={root:dead};
 e.run('WJ_realm_before_death',dead,scopes);
 if(kind==='emperor'){
  assert.equal(queue.length,0,'imperial cases are handled only by the imperial death callback');
  Object.assign(scopes,{wj_realm_dead:dead,wj_realm_origin_title:title,wj_realm_death_rank:0,wj_realm_source_is_fief:0});
  e.run('WJ_realm_capture_name_label',dead,scopes);
 }else{
  assert.equal(queue.length,2);
  assert(queue.every(q=>q.host===successor&&q.scopes.wj_realm_dead===dead));
 }
 dead.is_alive=false;dead.vars={};title.holder=successor;title.name='继承后新国';
 if(kind==='emperor') e.run('WJ_realm_store_dead_name',dead,scopes);
 const inheritedScopes={root:successor,title};
 if(e.check(one(cr,'trigger').children,successor,inheritedScopes))e.execute(one(cr,'effect').children,successor,inheritedScopes);
 for(const q of queue.filter(q=>q.id==='WJ_realm_memorial.1'))e.execute(one(events[q.id],'immediate').children,q.host,q.scopes);
 if(kind.startsWith('fief')){
  const office=kind==='fief_duke'?'相国':'大将军';
  assert.equal(renderedFief(dead,office),'旧国'+(kind==='fief_duke'?'公':'王')+' '+office+' 刘甲');
 }
 assert.equal(realmText(dead),'旧国');assert.equal(dead.writes,kind==='emperor'?1:2,'second delivery must be idempotent');
 assert.equal(dead.dead.wj_rf_miaoshi_rank,kind==='emperor'?undefined:kind==='fief_duke'?1:2,'heir emperor title must not rewrite predecessor rank');
 e.run('SanGong_HuangDi_GuoHao_effect',successor,{root:successor,XianDi:dead});assert.equal(dead.nickname,'旧国');
 e.run(kind==='emperor'?'Tianzi_ShiHao_Han_effect':'WJ_rf_shihao_first_effect',dead,{root:successor,XianDi:dead},{ShiHao:'nick_SanGong_Shihao_han_pin_2_01'});
 const expected='旧国文'+(kind==='emperor'?'皇帝':kind==='fief_duke'?'公':'王');
 assert.equal(dead.nickname,expected,'actual production posthumous loc must keep predecessor realm and rank');
 if(kind.startsWith('fief')){
  dead.namedPosthumously=true;
  const office=kind==='fief_duke'?'相国':'大将军';
  assert.equal(renderedFief(dead,office),expected+' '+office+' 刘甲');
 }
 const final=nickLoc.WJ_name_historical_miaoshi.replace('[ROOT.Char.GetNicknameNoTooltip]',dead.nickname).replace('[ROOT.Char.GetDynasty.GetBaseNameNoTooltip]',dead.dynasty.name).replace('[ROOT.Char.GetOriginalFirstName]',dead.firstName);
 assert.equal(final,expected+' 刘甲','final displayed text, not merely variable/key presence');
 if(kind==='king'){
  assert.equal(successor.vars.wj_cr_independent_king,true,'king status survives until player choice');
  assert.equal(queue.filter(q=>q.id==='WJ_realm_memorial.2').length,1);
  e.run('WJ_cr_resolve_inherited_kingship',successor,inheritedScopes,{EMPEROR:false});
  assert.equal(successor.vars.wj_cr_independent_king,true);assert.equal(successor.prestige,undefined);
  assert.equal(successor.orderLaw,'single_heir_succession_law','continuing to reign as king keeps the former law');
 } else assert.equal(queue.filter(q=>q.id==='WJ_realm_memorial.2').length,0,'no king choice for fiefs or emperor succession');
}
const f=fixture('king'),c=f.successor;f.title.holder=c;f.title.vars.wj_cr_succession_as_king=true;
e.execute(one(cr,'effect').children,c,{root:c,title:f.title});
e.run('WJ_cr_resolve_inherited_kingship',c,{root:c},{EMPEROR:true});
assert.equal(c.orderLaw,'WJ_qin_succession_law','proclaiming upon inheritance replaces the former law');
assert.equal(c.vars.wj_cr_independent_king,undefined);assert.equal(c.legitimacy,50);assert.equal(c.influence,100);assert.equal(c.prestige,300);assert.equal(c.dynasty.dynasty_prestige,150);
e.run('WJ_cr_resolve_inherited_kingship',c,{root:c},{EMPEROR:true});assert.equal(c.prestige,300,'no repeated accession reward');
const stale=fixture('king');stale.title.holder=stale.successor;stale.successor.vars={wj_cr_independent_king:true,wj_cr_king_choice_title:stale.title};stale.successor.is_independent_ruler=false;
e.run('WJ_cr_resolve_inherited_kingship',stale.successor,{root:stale.successor},{EMPEROR:true});assert.equal(stale.successor.prestige,undefined);
queue=[];const orphan=fixture('king',false);e.run('WJ_realm_before_death',orphan.dead,{root:orphan.dead});assert.equal(queue.length,0);assert.equal(orphan.title.vars.wj_cr_succession_as_king,undefined);
for(const kind of ['king','emperor']){const oldFief=fixture(kind);oldFief.title.vars.wj_rf_rank=1;oldFief.title.vars.wj_rf_name_code=10;e.run('WJ_realm_before_death',oldFief.dead,{root:oldFief.dead});}
assert(read('common/on_action/death.txt').includes('WJ_realm_before_death = yes'));
assert.equal(events['WJ_realm_memorial.2'].children.filter(n=>n.key==='option').length,2);
console.log('PASS: four non-hegemonic ruler snapshots, frozen realm feeds existing posthumous chain, rank isolation from heir, independent-king succession choices, exact rewards once, no-reward decline, stale-vassal denial and no-heir skip. Native engine remains untested.');
