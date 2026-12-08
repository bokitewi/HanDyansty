'use strict';
const assert=require('node:assert/strict');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=f=>byName(parse(read(f)));
const effects={...defs('common/scripted_effects/WJ_peerage_shihao_effects.txt'),...defs('common/scripted_effects/WJ_life_memory_effects.txt')};
const triggers=defs('common/scripted_triggers/WJ_peerage_shihao_triggers.txt');
const events=defs('events/WJ_peerage_shihao_events.txt');
const names=defs('common/customizable_localization/WJ_peerage_shihao_names.txt');
const loc=Object.fromEntries([...read('localization/simp_chinese/mechanisms/WJ_peerage_shihao_l_simp_chinese.yml').matchAll(/^ ([\w.]+):0 \"(.*)\"$/gm)].map(m=>[m[1],m[2]]));
let e,opened=[];
e=runner({effects,triggers,values:{},primitives:{
 has_trait:(c,s,n)=>(c.traits||[]).includes(n.value),
 has_dead_character_variable:(c,s,n)=>Object.hasOwn(c.dead||{},n.value),
 WJ_peer_family_valid:(c,s,n)=>!!c.validFamily===(n.value==='yes'),
 WJ_name_actual_emperor_trigger:(c,s,n)=>!!c.is_independent_ruler===(n.value==='yes'),
},onEffect(n,c,s,p){
 if(n.key==='create_character_memory'){
  assert.equal(c.is_alive,false);
  const grantor=one(one(n,'participants'),'grantor').value;
  const memory={type:one(n,'type').value,grantor:e.resolve(grantor,c,s,p),vars:{}};
  (c.memories||=[]).push(memory);s.new_memory=memory;return true;
 }
 if(n.key==='debug_log'){(c.trace||=[]).push(n.value);return true;}
 if(n.key==='clear_saved_scope'){delete s[n.value];return true;}
 if(n.key==='trigger_event'){opened.push({id:n.value,actor:c,scopes:{...s,root:c}});return true;}
 if(n.key==='set_dead_character_variable'){
  assert.equal(c.is_alive,false);const k=one(n,'name').value,v=e.resolve(one(n,'value').value,c,s,p);(c.dead||={})[k]=v;c['dead_var:'+k]=v;return true;
 }
 if(n.key==='send_interface_toast'){c.toasts=(c.toasts||0)+1;return true;}
}});
function make({tier=6,minister=true,foreign=false,independent=false,familyValid=true,legacy=false}={}){
 const title={holder:null},crown={is_alive:true,is_ai:false,highest_held_title_tier:tier,is_independent_ruler:true,vars:{},titles:[]};crown.top_liege=crown;
 const officer={is_alive:true,is_ai:true,top_liege:foreign?{}:crown,titles:[title],vars:{}};title.holder=minister?officer:undefined;
 crown['title:e_minister_of_rites']=title;officer['title:e_minister_of_rites']=title;
 const heir={is_alive:true,is_ai:false,top_liege:{},titles:[],vars:{},'title:e_minister_of_rites':title};
 const corpse={is_alive:false,traits:['WJ_peer_memorial_trait'],age:50,martial:8,stewardship:8,learning:8,diplomacy:8,vars:{},dead:legacy?{}:{wj_peer_memorial_parts:1}};
 const family={validFamily:familyValid,holder:heir};
 const s={root:crown,wj_peer_deceased:corpse,wj_peer_death_label:{nickname:'郑'}};
 if(independent)s.wj_peer_shihao_family=family;
 else{ s.wj_peer_shihao_realm={holder:crown};s.wj_peer_shihao_successor_title=family; }
 return {title,crown,officer,heir,corpse,family,s};
}
function dispatch(f,{advance=true}={}){
 opened=[];
 e.run('WJ_peer_dispatch_shihao',f.crown,f.s);
 const notice=opened[0];
 if(notice?.id==='WJ_peer.111'&&advance) proceed(notice);
 return opened.at(-1);
}
function proceed(notice){
 const page=events['WJ_peer.111'];
 const options=page.children.filter(node=>node.key==='option');
 assert.equal(options.length,1);
 e.execute(options[0].children.filter(node=>node.key!=='name'),notice.actor,notice.scopes);
}
for(const tier of [5,6]){
 const f=make({tier,minister:false}),notice=dispatch(f,{advance:false});
 assert.equal(notice.id,'WJ_peer.111');
 assert.equal(notice.actor,f.crown);
 assert(e.check(one(events[notice.id],'trigger').children,notice.actor,notice.scopes));
 assert(opened.every(event=>event.id!=='WJ_peer.104'));
 proceed(notice);
 assert.equal(opened.at(-1).id,'WJ_peer.104');
}

const slots=['chancellor','steward','marshal','spymaster','court_chaplain'].map(name=>'cp:councillor_'+name);
const local=make({tier:5});
for(const slot of slots) local.crown[slot]={is_alive:true};
for(const slot of slots){
 const expected=local.crown[slot];
 const selected=dispatch(local,{advance:false});
 assert.equal(selected.id,'WJ_peer.104');
 assert.equal(selected.actor,expected);
 assert(e.check(triggers.WJ_peer_shihao_valid.children,expected,selected.scopes));
 delete local.crown[slot];
 assert.equal(e.check(triggers.WJ_peer_shihao_valid.children,expected,selected.scopes),false);
}
const openNotice=dispatch(local,{advance:false});
local.crown[slots[0]]={is_alive:false};
local.crown[slots[1]]={is_alive:true};
proceed(openNotice);
assert.equal(opened.at(-1).id,'WJ_peer.104');
assert.equal(opened.at(-1).actor,local.crown[slots[1]]);
assert(Object.hasOwn(loc,'WJ_peer_shihao_crown_hegemony_desc'));
assert(Object.hasOwn(loc,'WJ_peer_shihao_crown_empire_desc'));
for(const [options,who]of[[{},'officer'],[{minister:false},'crown'],[{tier:5},'crown'],[{foreign:true},'crown'],[{independent:true},'heir']]){
 const f=make(options),ev=dispatch(f);assert.equal(ev.id,'WJ_peer.104');assert.equal(ev.actor,f[who]);
 assert(e.check(one(events[ev.id],'trigger').children,ev.actor,ev.scopes));
 e.run('WJ_peer_settle_shihao',ev.actor,ev.scopes,{CODE:2});
 assert.equal(f.corpse.dead.wj_peer_shihao,2);assert.equal(f.corpse.dead.wj_peer_shihao_done,1);
 assert.equal(f.crown.dead,undefined);assert.equal(f.officer.dead,undefined);
 const notices=opened.filter(event=>event.id==='WJ_peer.110');
 assert.equal(notices.length, options.independent?0:1);
 if(notices.length){
  assert.equal(notices[0].actor,f.heir);
  assert(e.check(one(events['WJ_peer.110'],'trigger').children,f.heir,notices[0].scopes));
 }
 const toasts=(f.crown.toasts||0)+(f.officer.toasts||0)+(f.heir.toasts||0);
 e.run('WJ_peer_settle_shihao',ev.actor,ev.scopes,{CODE:1});assert.equal(f.corpse.dead.wj_peer_shihao,2);assert.equal((f.crown.toasts||0)+(f.officer.toasts||0)+(f.heir.toasts||0),toasts,'no second notification');
}
for(const minister of [true,false]){
 const f=make({minister});f.crown.is_ai=true;
 const ev=dispatch(f);
 e.run('WJ_peer_settle_shihao',ev.actor,ev.scopes,{CODE:2});
 e.run('WJ_peer_settle_shihao',ev.actor,ev.scopes,{CODE:2});
 assert.deepEqual(f.corpse.memories,[{type:'wj_life_posthumous',grantor:ev.actor,vars:{}}]);
}
const none=make(),n=dispatch(none);e.run('WJ_peer_settle_shihao',n.actor,n.scopes,{CODE:0});assert.equal(none.corpse.dead.wj_peer_shihao,undefined);assert.equal(none.corpse.dead.wj_peer_shihao_done,1);assert(!opened.some(event=>event.id==='WJ_peer.110'));
const lost=make(),old=dispatch(lost);lost.officer.titles=[];lost.title.holder=undefined;
assert.equal(e.check(triggers.WJ_peer_shihao_valid.children,old.actor,old.scopes),false);
e.run('WJ_peer_settle_shihao',old.actor,old.scopes,{CODE:2});assert.equal(lost.corpse.dead.wj_peer_shihao_done,undefined);
const forwarded=dispatch(lost);assert.equal(forwarded.actor,lost.crown);e.run('WJ_peer_settle_shihao',forwarded.actor,forwarded.scopes,{CODE:0});
const imperial=make();assert.equal(e.check(triggers.WJ_peer_shihao_valid.children,imperial.crown,imperial.s),false,'emperor is fallback, cannot bypass a current Taichang');
assert.equal(dispatch(make({legacy:true})),undefined,'old completed memorials receive no retroactive review');
assert.equal(dispatch(make({independent:true,familyValid:false})),undefined,'no valid actual peer heir means no review');
// Native event option and AI weighting primitives are modelled here; all conditions/effects are production AST.
const options=id=>events[id].children.filter(n=>n.key==='option');
function option(id,key){const o=options(id).find(n=>one(n,'name').value===key);assert(o,key);return o;}
function choose(o,ev){assert(e.check(one(o,'trigger').children,ev.actor,ev.scopes));e.execute(o.children.filter(n=>!['name','trigger','ai_chance'].includes(n.key)),ev.actor,ev.scopes);}
function weight(o,ev){
 const a=one(o,'ai_chance');let w=e.resolve(one(a,'base').value,ev.actor,ev.scopes);
 for(const m of a.children.filter(n=>n.key==='modifier')){
  const cond=m.children.filter(n=>!['add','factor'].includes(n.key));
  if(e.check(cond,ev.actor,ev.scopes)){
   const add=m.children.find(n=>n.key==='add'),factor=m.children.find(n=>n.key==='factor');
   if(add)w+=Number(add.value);if(factor)w*=Number(factor.value);
  }
 }return w;
}
function custom(name,c,s){
 for(const t of names[name].children.filter(n=>n.key==='text')){
  const test=t.children.find(n=>n.key==='trigger');if(test&&!e.check(test.children,c,s))continue;
  const key=one(t,'localization_key').value;assert(Object.hasOwn(loc,key),key);return loc[key];
 }throw Error('Missing name '+name);
}
function preview(key,ev){return loc[key]
 .replace(/\[SCOPE.sC\('wj_peer_deceased'\).Custom\('WJ_ShihaoPlace'\)\]/g,ev.scopes.wj_peer_death_label.nickname)
 .replace(/\[ROOT.Char.Custom\('WJ_peer_proposed_shihao'\)\]/g,custom('WJ_peer_proposed_shihao',ev.actor,ev.scopes))
 .replace(/\[SCOPE.sC\('wj_peer_deceased'\).Custom\('WJ_ShihaoRank'\)\]/g,'侯');}
const seen=new Set();
for(const [page,count] of [[105,18],[106,6],[107,10]]){
 const opts=options('WJ_peer.'+page).filter(n=>n.children.some(x=>x.key==='WJ_peer_nominate_shihao'));
 assert.equal(opts.length,count);
 for(const o of opts){
  const code=Number(one(one(o,'WJ_peer_nominate_shihao'),'CODE').value);assert(!seen.has(code));seen.add(code);
  const f=make(),ev=dispatch(f);choose(o,ev);
  const confirm=opened.at(-1);assert.equal(confirm.id,'WJ_peer.108');assert.equal(confirm.scopes.wj_peer_shihao_code,code);
  assert.equal(f.corpse.dead.wj_peer_shihao,undefined,'nomination does not name the deceased');
  assert.equal(f.corpse.dead.wj_peer_shihao_done,undefined);
  const text=preview('WJ_peer_shihao_confirm_preview',confirm);assert(!text.includes('['));
  assert.equal(text,'身后称号改记为：郑'+custom('WJ_peer_proposed_shihao',confirm.actor,confirm.scopes)+'侯。');
  assert.equal(loc['WJ_peer_shihao_preview_'+code].match(/郑/),null); // source must use a dynamic place, never a literal test place
  choose(option('WJ_peer.108','WJ_peer_shihao_confirm'),confirm);
  assert.equal(f.corpse.dead.wj_peer_shihao,code);assert.equal(f.corpse.dead.wj_peer_shihao_done,1);
  assert.equal(custom('WJ_peer_memorial_shihao',f.corpse,confirm.scopes),custom('WJ_peer_proposed_shihao',confirm.actor,confirm.scopes));
 }
}
assert.equal(seen.size,34);
const reasons=new Set();
for(const code of seen){
 const f=make(),ev=dispatch(f);
 e.run('WJ_peer_settle_shihao',ev.actor,ev.scopes,{CODE:code});
 const notice=opened.find(event=>event.id==='WJ_peer.110');
 assert(notice);
 reasons.add(custom('WJ_PeerShihaoHeirReason',f.corpse,notice.scopes));
}
assert.equal(reasons.size,34,'one distinct explanation per name');
assert.equal(opened.filter(event=>event.id==='WJ_peer.110').length,1);
for(const id of ['WJ_peer.104','WJ_peer.105','WJ_peer.106','WJ_peer.107'])assert(option(id,'WJ_peer_shihao_none'));
// Return/revise does not commit a name. Minister replacement between nomination and confirmation cannot commit it either.
const pending=make(),pv=dispatch(pending);choose(option('WJ_peer.105','WJ_peer_shihao_choose_wu'),pv);
const pc=opened.at(-1);choose(option('WJ_peer.108','WJ_peer_shihao_back'),pc);assert.equal(pending.corpse.dead.wj_peer_shihao_done,undefined);
pending.officer.titles=[];pending.title.holder=undefined;
e.run('WJ_peer_settle_shihao',pc.actor,pc.scopes,{CODE:2});assert.equal(pending.corpse.dead.wj_peer_shihao_done,undefined);
// Same minister, two simultaneous cases: the proposed characters stay with their own event chain.
const multi=make(),mv=dispatch(multi);choose(option('WJ_peer.105','WJ_peer_shihao_choose_wu'),mv);const first=opened.at(-1);
const other={...mv.scopes,wj_peer_deceased:{...multi.corpse,dead:{wj_peer_memorial_parts:1}},wj_peer_death_label:{nickname:'赵'}};
e.run('WJ_peer_nominate_shihao',mv.actor,other,{CODE:25});const second=opened.at(-1);
choose(option('WJ_peer.108','WJ_peer_shihao_confirm'),second);choose(option('WJ_peer.108','WJ_peer_shihao_confirm'),first);
assert.equal(first.scopes.wj_peer_deceased.dead.wj_peer_shihao,2);assert.equal(second.scopes.wj_peer_deceased.dead.wj_peer_shihao,25);
// No uniform lottery: objective deceased traits/abilities select categories and strongly favour matching names.
function assessed(traits=[],stats={}){const f=make();f.corpse.traits.push(...traits);Object.assign(f.corpse,stats);return dispatch(f);}
const ordinary=assessed(),scholar=assessed(['diligent'],{learning:24}),soldier=assessed(['brave'],{martial:24}),loyal=assessed(['loyal']);
const cruel=assessed(['sadistic','murderer']),child=assessed(['sadistic','loyal'],{age:10});
const category=(key,ev)=>weight(option('WJ_peer.104','WJ_peer_shihao_'+key),ev);
assert.equal(category('evil',ordinary),0);assert.equal(category('consider',ordinary),0);
assert(category('consider',scholar)>category('consider',ordinary));assert(category('evil',cruel)>0);
assert.equal(category('evil',child),0);assert.equal(category('consider',child),0);assert(category('neutral',child)>category('neutral',ordinary));
assert(weight(option('WJ_peer.105','WJ_peer_shihao_choose_wen'),scholar)>weight(option('WJ_peer.105','WJ_peer_shihao_choose_wu'),scholar)*10);
assert(weight(option('WJ_peer.105','WJ_peer_shihao_choose_wu'),soldier)>weight(option('WJ_peer.105','WJ_peer_shihao_choose_wen'),soldier)*10);
assert(weight(option('WJ_peer.105','WJ_peer_shihao_choose_zhong'),loyal)>weight(option('WJ_peer.105','WJ_peer_shihao_choose_wu'),loyal)*10);
assert.equal(weight(option('WJ_peer.107','WJ_peer_shihao_choose_bao'),ordinary),0);
assert(weight(option('WJ_peer.107','WJ_peer_shihao_choose_bao'),cruel)>0);
assert.equal(weight(option('WJ_peer.106','WJ_peer_shihao_choose_chong'),ordinary),0);
assert(weight(option('WJ_peer.106','WJ_peer_shihao_choose_chong'),child)>0);
for(const [traits,stats] of [[['disloyal'],{}],[['arbitrary','wrathful'],{}],[['lazy','gluttonous'],{}],[['paranoid','arbitrary'],{}],[['murderer'],{}]]){
 const ev=assessed(traits,stats);assert(category('evil',ev)>0);assert(options('WJ_peer.107').filter(o=>o.children.some(n=>n.key==='WJ_peer_nominate_shihao')).reduce((n,o)=>n+weight(o,ev),0)>0);
}
const unbiased=category('evil',cruel);cruel.actor.traits=['compassionate'];assert(category('evil',cruel)<unbiased);cruel.actor.traits=['just'];assert(category('evil',cruel)>unbiased);
// No borrowing imperial name mutations, dynasty-wide uniqueness locks or temple titles.
assert(!/give_nickname|remove_nickname|Tianzi_|SanGong_|dynasty\s*=/u.test(read('events/WJ_peerage_shihao_events.txt')+read('common/scripted_effects/WJ_peerage_shihao_effects.txt')));
// Every visible page uses the already working imperial UI, including entry and final result.
for(let id=104;id<=109;id++)assert.equal(one(events['WJ_peer.'+id],'window').value,'WJ_miaoshi_selection_window');
const ui=read('gui/event_windows/WJ_miaoshi_selection_window.gui');
assert(ui.includes('EventWindowData.GetOptions'));assert(!ui.includes('XianDi'),'shared UI must not bind the imperial deceased instead of this case');
assert.equal(loc.WJ_peer_shihao_back, '返回首页');
assert.equal(loc.WJ_peer_shihao_recorded_title, '谥号已定');
assert(!options('WJ_peer.104').some(o=>one(o,'name').value==='WJ_peer_shihao_back'));
for(const page of [105,106,107]){
 const f=make(),ev=dispatch(f);
 choose(option('WJ_peer.'+page,'WJ_peer_shihao_back'),ev);
 assert.equal(opened.at(-1).id,'WJ_peer.104');
 assert.equal(f.corpse.dead.wj_peer_shihao_done,undefined);
}
for(const page of [104,105,106,107]){
 const f=make();f.officer.is_ai=false;
 const ev=dispatch(f),count=opened.length;
 choose(option('WJ_peer.'+page,'WJ_peer_shihao_none'),ev);
 assert.equal(opened.length,count,'declining closes the case without another event');
 assert.equal(f.corpse.dead.wj_peer_shihao,undefined);
 assert.equal(f.corpse.dead.wj_peer_shihao_done,1);
 assert.equal(f.officer.toasts||0,0);assert.equal(f.crown.toasts||0,0);
 assert(!e.check(one(events['WJ_peer.109'],'trigger').children,ev.actor,ev.scopes));
}
for(const code of [2,25]){
 const f=make();f.officer.is_ai=false;const ev=dispatch(f);
 e.run('WJ_peer_nominate_shihao',ev.actor,ev.scopes,{CODE:code});
 const confirm=opened.at(-1);choose(option('WJ_peer.108','WJ_peer_shihao_confirm'),confirm);
 const completed=opened.find(event=>event.id==='WJ_peer.109');assert(completed);assert.equal(completed.actor,f.officer);
 assert(e.check(one(events['WJ_peer.109'],'trigger').children,completed.actor,completed.scopes));
 assert.equal(f.officer.toasts||0,0);
 assert.equal(f.crown.toasts,1,'a different player emperor still receives the compact result');
 const written=JSON.stringify(f.corpse.dead),count=opened.length;
 e.execute(option('WJ_peer.109','WJ_peer_shihao_recorded_acknowledge').children.filter(n=>n.key!=='name'),completed.actor,completed.scopes);
 assert.equal(JSON.stringify(f.corpse.dead),written);assert.equal(opened.length,count);
 e.run('WJ_peer_settle_shihao',ev.actor,ev.scopes,{CODE:code});assert.equal(opened.length,count,'no second completion event');

 const back=option('WJ_peer.109','WJ_peer_shihao_back');
 e.execute(back.children.filter(n=>n.key!=='name'),completed.actor,completed.scopes);
 const home=opened.at(-1);
 assert.equal(home.id,'WJ_peer.104');
 assert(e.check(one(events[home.id],'trigger').children,home.actor,home.scopes));
 const available=options(home.id).filter(o=>e.check(one(o,'trigger').children,home.actor,home.scopes));
 assert.deepEqual(available.map(o=>one(o,'name').value),['WJ_peer_shihao_recorded_acknowledge']);
 choose(available[0],home);
 assert.equal(opened.length,count+1);assert.equal(JSON.stringify(f.corpse.dead),written);
 assert.equal(f.crown.toasts,1,'returning home must not award or notify again');
}
// In a not-yet-named/no-shihao case, stop before evaluating an absent dead variable.
const emptyRow=names.WJ_peer_memorial_shihao.children.find(n=>n.key==='text');
const f=make();assert(e.check(one(emptyRow,'trigger').children,f.corpse,f.s));assert.equal(one(emptyRow,'localization_key').value,'WJ_name_empty');
const emptyProposal=names.WJ_peer_proposed_shihao.children.find(n=>n.key==='text');
assert(e.check(one(emptyProposal,'trigger').children,f.officer,f.s));assert.equal(one(emptyProposal,'localization_key').value,'WJ_name_empty');
assert(!/add_gold|add_prestige|change_influence|add_dynasty_prestige|add_trait/.test(read('common/scripted_effects/WJ_peerage_shihao_effects.txt')),'honorary naming only, no material payout or trait grants');
console.log('PASS: peer authority/once-only settlement plus 18 good, 6 neutral, 10 adverse nominations, confirmation/back/concurrency, final labels, trait/age/ability-based AI weights, all visible pages use imperial UI, return from all subpages, read-only granted result, immediate close when declined, optional-value guards, no material or imperial naming effects. Engine event/layout acceptance pending.');
