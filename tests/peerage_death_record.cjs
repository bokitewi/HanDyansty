'use strict';
// Native nickname parsing is a supplied engine primitive; this tests production payload routing,
// frozen-label use, mutation isolation and concurrency, not the engine's nickname cache itself.
const assert=require('node:assert/strict');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=f=>byName(parse(read(f)));
const effects=defs('common/scripted_effects/WJ_peerage_effects.txt');
const event=defs('events/WJ_peerage_events.txt')['WJ_peer.102'];
const trait=defs('common/traits/WJ_peerage_memorial_traits.txt').WJ_peer_memorial_trait;
const names={...defs('common/customizable_localization/WJ_name_death_details.txt'),...defs('common/customizable_localization/WJ_peerage_shihao_names.txt')};
const peerLoc=Object.fromEntries(['localization/simp_chinese/mechanisms/WJ_peerage_shihao_l_simp_chinese.yml','localization/simp_chinese/mechanisms/WJ_peerage_l_simp_chinese.yml','localization/simp_chinese/custom_localization/WJ_names_l_simp_chinese.yml','localization/simp_chinese/events/WJ_abdication_l_simp_chinese.yml','localization/simp_chinese/replace/WJ_native_overrides_l_simp_chinese.yml'].flatMap(f=>[...read(f).matchAll(/^\s+([\w.]+):\d*\s+"(.*)"\s*$/gm)].map(m=>[m[1],m[2]])));
let e,queue=[],labels=[];
e=runner({effects,triggers:{WJ_peer_death_identity:defs('common/scripted_triggers/WJ_peerage_triggers.txt').WJ_peer_death_identity},values:{},primitives:{
 has_trait:(c,s,n)=>c.traits.includes(n.value),
 has_variable:(c,s,n)=>{assert(c.is_alive,'no live-variable read on deceased');return Object.hasOwn(c.vars,n.value);},
 has_dead_character_variable:(c,s,n)=>Object.hasOwn(c.dead||{},n.value),
 'dead_var:wj_peer_shihao':(c,s,n)=>c.dead?.wj_peer_shihao===Number(n.value),
},onEffect(n,c,s,p){
 if(n.key==='clear_saved_scope'){delete s[n.value];return true;}
 if(n.key==='trigger_event'){assert(['WJ_peer.102','WJ_peer.103'].includes(one(n,'id').value));queue.push({host:c,scopes:{...s,root:c}});return true;}
 if(n.key==='create_character'){const label={is_alive:true,traits:[],vars:{}};s[one(n,'save_scope_as').value]=label;labels.push(label);return true;}
 if(n.key==='give_nickname'){
  assert.equal(n.value,'WJ_peer_frozen_place_name');const peer=c;
  assert.notEqual(peer,s.wj_peer_deceased,'nickname resolves Character, not an event alias');
  assert.equal(peer.vars.wj_peer_name,s.wj_peer_death_name,'copy name before parsing nickname');
  assert.equal(peer.vars.wj_peer_rank,s.wj_peer_death_rank);
  assert(peer.is_alive,'freeze text before death cleanup');
  c.nickname=peer.vars.hd263_guiming?'归命':peer.vars.wj_peer_name.name;return true;
 }
 if(n.key==='make_unprunable'){c.unprunable=true;return true;}
 if(n.key==='death'){c.is_alive=false;return true;}
 if(n.key==='debug_log'){(c.trace||=[]).push(n.value);return true;}
 if(n.key==='remove_list_global_variable')return true;
 if(n.key==='add_trait'){assert(!c.is_alive);c.traits.push(n.value);return true;}
 if(n.key==='remove_trait'){c.traits=c.traits.filter(t=>t!==n.value);return true;}
 if(n.key==='set_dead_character_variable'){
  assert(!c.is_alive);assert(one(n,'years').value>0);
  const key=one(n,'name').value,value=e.resolve(one(n,'value').value,c,s,p);
  (c.dead||={})[key]=value;c['dead_var:'+key]=value;c.writes=(c.writes||0)+1;return true;
 }
}});
// Native _custom_loc.info: only setup_scope publishes bindings into localization.
function select(def,c,s){
 for(const n of def.children.filter(n=>n.key==='text')){
  const locScope={...s},setup=n.children.find(x=>x.key==='setup_scope');
  if(setup)e.execute(setup.children,c,locScope);
  // Trigger-only temporary scopes must not leak into the rendered text.
  if(!n.children.some(t=>t.key==='trigger')||e.check(one(n,'trigger').children,c,{...locScope})){
   Object.assign(s,locScope);return one(n,'localization_key').value;
  }
 }
 throw Error('No custom localization row matched');
}
function renderPeer(custom,c,s={root:c}){
 const key=select(names[custom],c,s);assert(Object.hasOwn(peerLoc,key),key);
 const text=peerLoc[key].replace(/\[SCOPE.sC\('([^']+)'\).GetNicknameNoTooltip\]/g,(_,k)=>s[k].nickname)
  .replace(/\[ROOT.Char.Custom\('([^']+)'\)\]/g,(_,name)=>renderPeer(name,c,s));
 assert(!text.includes('['),'unresolved peer text '+text);return text;
}
function prepare(rank,princess=false,retired=false,heirFallback=false,host={is_alive:true,traits:[],vars:{}},place='济北',special){
 const source={name:place,vars:{}},food={vars:{}},c={is_alive:true,is_independent_ruler:false,traits:['WJ_peerage_trait'],nickname:'原有昵称',vars:{wj_peer_rank:rank,wj_peer_name:source,wj_peer_food:food}};
 if(heirFallback)c.primary_heir=host;else c.vars.wj_peer_realm={holder:host};
 if(princess)c.vars.wj_peer_princess=1;if(retired)c.vars.wj_peer_retired_emperor=1;
 if(special)c.vars[special]=true;
 if(rank===4||princess||retired){c.vars.wj_peer_personal=true;source.vars.wj_peer_name_owner=c;food.vars.wj_peer_food_owner=c;}
 const start=queue.length;e.run('WJ_peer_before_death',c,{root:c});
 const callbacks=queue.slice(start),label=labels.at(-1),expected=label.nickname;
 assert.equal(callbacks.length,2);assert(callbacks.every(q=>q.host===host&&q.scopes.wj_peer_deceased===c));
 assert.equal(label.is_alive,false);assert(label.unprunable);assert.equal(c.nickname,'原有昵称');
 c.is_alive=false;c.vars={};source.name='继承后改名';food.holder={};host.vars.wj_peer_rank=4;
 return {c,source,host,callbacks,label,expected};
}
function finish(f){for(const q of f.callbacks)e.execute(one(event,'immediate').children,q.host,q.scopes);}
for(const fallback of [false,true])for(const [rank,princess,retired,rankKey,icon]of[
 [1,false,false,'WJ_peer_rank_1','WJ_peer_marquis.dds'],[2,false,false,'WJ_peer_rank_2','WJ_peer_marquis.dds'],
 [3,false,false,'WJ_peer_rank_3','WJ_peer_king.dds'],[4,false,false,'WJ_peer_rank_4','WJ_peer_king.dds'],
 [2,true,false,'WJ_peer_princess_name','WJ_peer_marquis.dds'],[3,true,false,'WJ_peer_princess_name','WJ_peer_marquis.dds'],
 [1,false,true,'WJ_ab.village_duke','WJ_peer_king.dds'],
]){
 const f=prepare(rank,princess,retired,fallback);finish(f);const c=f.c;
 assert.deepEqual(c.traits,['WJ_peer_memorial_trait']);assert.deepEqual(f.host.traits,[]);
 assert.equal(c.dead.wj_peer_frozen_label,f.label);assert.equal(c.dead.wj_peer_name,undefined,'new names must not retain the mutable source title');
 assert.equal(c.dead.wj_peer_rank,rank);assert.equal(c.writes,princess||retired?5:4,'retry must not rewrite records');
 const s={root:c};assert.equal(select(names.WJ_LastPeerage,c,s),'WJ_peer_memorial_parts_name');
 assert.equal(s.wj_memorial_peer_label.nickname,f.expected);assert(!f.expected.includes('改名'));
 assert.equal(select(names.WJ_LastPeerRank,c,s),rankKey);assert.equal(c.nickname,'原有昵称');
 assert.equal(renderPeer('WJ_LastPeerage',c).trim(),'济北'+(princess?'公主':retired?'乡公':['','亭侯','侯','公','王'][rank]));
 c.dead.wj_peer_shihao=2;c['dead_var:wj_peer_shihao']=2;
 assert.equal(renderPeer('WJ_LastPeerage',c).trim(),'济北武'+(princess?'公主':retired?'乡公':['','亭侯','侯','公','王'][rank]));
 const row=one(one(trait,'icon'),'first_valid').children.find(n=>n.key==='desc'||e.check(one(n,'trigger').children,c,s));
 assert.equal((row.children?one(row,'desc').value:row.value).replaceAll('"',''),icon);
 assert(!trait.children.some(n=>/monthly_|opinion|stress/.test(n.key)));
}
const host={is_alive:true,traits:[],vars:{}},a=prepare(4,false,false,false,host,'甲'),b=prepare(2,false,false,false,host,'乙');
finish(b);finish(a);assert.equal(a.c.dead.wj_peer_frozen_label.nickname,'甲');assert.equal(b.c.dead.wj_peer_frozen_label.nickname,'乙');assert.notEqual(a.label,b.label);
for(const [index,word]of[...'文武忠恭贞靖桓惠成康献襄宣肃敬定明懿怀悼闵哀隐冲厉幽炀灵荒戾缪躁荡暴'].entries()){const code=index+1;a.c.dead.wj_peer_shihao=code;a.c['dead_var:wj_peer_shihao']=code;assert.equal(renderPeer('WJ_LastPeerage',a.c).trim(),'甲'+word+'王');}
for(const [rank,place,special,expected]of[[1,'武乡','hd_zgl_wuxiang','武乡武侯'],[2,'原爵源','hd263_guiming','归命武侯']]){
 const f=prepare(rank,false,false,false,undefined,place,special);finish(f);f.c.dead.wj_peer_shihao=2;f.c['dead_var:wj_peer_shihao']=2;assert.equal(renderPeer('WJ_LastPeerage',f.c).trim(),expected);
}
const oldPending={is_alive:false,vars:{},traits:['WJ_peerage_trait']},oldHost={is_alive:true,vars:{}},oldLabel={nickname:'旧侯'};
e.run('WJ_peer_write_dead_memorial',oldHost,{root:oldHost,wj_peer_deceased:oldPending,wj_peer_death_label:oldLabel,wj_peer_death_rank:2});
assert.equal(oldPending.dead.wj_peer_memorial_parts,undefined);assert.equal(renderPeer('WJ_LastPeerage',oldPending).trim(),'旧侯','pre-update queued payload is still a full name');
const count=queue.length;const revoked={is_alive:true,traits:[],vars:{}};e.run('WJ_peer_before_death',revoked,{root:revoked});assert.equal(queue.length,count);
const orphan={is_alive:true,is_independent_ruler:false,traits:['WJ_peerage_trait'],vars:{wj_peer_rank:4,wj_peer_name:{}}};e.run('WJ_peer_before_death',orphan,{root:orphan});assert.equal(queue.length,count);
assert.equal(one(event,'hidden').value,'yes');
const loc=read('localization/simp_chinese/mechanisms/WJ_peerage_l_simp_chinese.yml');
assert(loc.includes('WJ_peer_frozen_juehao:0 "[Character.Custom(\'WJ_PeerName\')]"'));
assert(loc.includes('WJ_peer_memorial_frozen_name:0 "[SCOPE.sC(\'wj_memorial_peer_label\').GetNicknameNoTooltip] "'));
for(const key of ['WJ_peer_frozen_juehao','WJ_peer_memorial_frozen_name','WJ_peer_memorial_frozen_log','WJ_peer_memorial_stored_log']){
 const line=loc.split('\n').find(s=>s.trimStart().startsWith(key+':'));
 assert(line&&!/\[wj_/.test(line),'never use bare event aliases in these non-event localization contexts: '+key);
}
// Replay already-stored records without any death event; covers both king and marquis.
for(const name of ['齐王','弘农王','郿侯']){
 const label={is_alive:false,nickname:name},c={is_alive:false,vars:{},dead:{wj_peer_frozen_label:label},'dead_var:wj_peer_frozen_label':label};
 const s={root:c};assert.equal(select(names.WJ_LastPeerage,c,s),'WJ_peer_memorial_frozen_name');
 assert.equal(s.wj_memorial_peer_label.nickname,name,'setup_scope must supply text renderer');
}
const legacyTitle={name:'旧爵源'},legacy={is_alive:false,vars:{},dead:{wj_peer_rank:2},'dead_var:wj_peer_name':legacyTitle};
const legacyScopes={root:legacy};assert.equal(select(names.WJ_LastPeerage,legacy,legacyScopes),'WJ_peer_memorial_name');assert.equal(legacyScopes.wj_memorial_peer_title,legacyTitle);
console.log('PASS: 14 production frozen-name relays + concurrent reverse delivery; source rename, heir rank mutation, original nickname, no mutable title in new name record, one label per death and idempotency. Native nickname freezing/rendering remains untested.');
