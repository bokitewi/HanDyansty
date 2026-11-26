'use strict';
const assert = require('node:assert/strict');
const {read, parse, byName, one, runner} = require('./helpers/ck3_effect_harness');
const defs = f => byName(parse(read(f)));
const effects = defs('common/scripted_effects/WJ_peerage_effects.txt');
const triggers = defs('common/scripted_triggers/WJ_peerage_triggers.txt');
const values = defs('common/script_values/WJ_peerage_values.txt');
const event = defs('events/WJ_peerage_events.txt')['WJ_peer.100'];
// Native grant validity is supplied by a fixture; production reservation, choice,
// yearly ledger, target selection and reward branches are executed unchanged.
delete triggers.WJ_peer_valid;
values.current_year = (c,s) => s.year;
const e = runner({effects,triggers,values,primitives:{WJ_peer_valid:c=>c.validGrant},onEffect(n,c,s,p){
 if(n.key==='clear_saved_scope'){delete s[n.value];return true;}
 if(n.key==='trigger_event'){s.eventId=n.value;s.opened={...s};return true;}
 if(n.key==='add_gold'){c.gold+=e.number(n,c,s,p);return true;}
 if(n.key==='add_prestige'){c.prestige=(c.prestige||0)+e.number(n,c,s,p);return true;}
 if(n.key==='add_dynasty_prestige'){c.renown=(c.renown||0)+e.number(n,c,s,p);return true;}
 if(n.key==='remove_county_modifier'){delete c.modifiers[n.value];return true;}
 if(n.key==='add_county_modifier'){c.modifiers[one(n,'modifier').value]=e.number(one(n,'years'),c,s,p);return true;}
 if(n.key==='add_opinion'){(c.opinions ||= []).push({target:e.resolve(one(n,'target').value,c,s,p),modifier:one(n,'modifier').value});return true;}
 if(n.key==='send_interface_toast'){c.toasts++;return true;}
}});
function setup({ai=false,personal=false,barony=false,official=true,fallback=true,self=false,outside=false,noHolder=false}={}){
 const minister={is_alive:true,vars:{}};
 const local={is_alive:true,vars:{}};
 const emperor={vars:{}};
 emperor.top_liege=emperor;local.top_liege=outside?{}:emperor;
 if(fallback)emperor['cp:councillor_steward']=minister;
 const county={tier:2,development_level:20,provinces:[{combined_building_level:5}],modifiers:{}};county.title_province={combined_building_level:5,county};
 const food=barony?{tier:1,title_province:{combined_building_level:5,county},county}:county;
 const family={vars:{wj_peer_last_paid:190}};
 const c={is_alive:true,is_ai:ai,validGrant:true,gold:100,prestige:0,dynasty:{renown:0},toasts:0,vars:{wj_peer_rank:barony?1:2,wj_peer_food:food,wj_peer_realm:{holder:emperor},wj_peer_last_paid:190}};
 c.top_liege=emperor;
 if(personal)c.vars.wj_peer_personal=true;else c.vars.wj_peer_family=family;
 if(!noHolder)food.holder=official?(self?c:local):{is_alive:false,top_liege:emperor};
 const s={root:c,year:191};
 e.run('WJ_peer_pay',c,s);
 const opened=s.opened;
 if(opened&&s.eventId==='WJ_peer.100')e.execute(one(event,'immediate').children,c,opened);
 return {c,s,opened,food,county,family,local,minister};
}
function choose(f,share,result){e.run('WJ_peer_resolve_income',f.c,f.opened,{SHARE:share,RESULT:result});}
for(const personal of [false,true])for(const barony of [false,true])for(const share of [1,.5,0]){
 const f=setup({personal,barony});
 assert.equal(f.c.gold,100,'opening must not pay');
 const annual=barony?8:16;assert.equal(f.c.vars.wj_peer_amount,annual);
 assert.equal(f.opened.wj_peer_income_county,f.county);
 assert.equal(f.opened.wj_peer_income_official,f.local);
 e.run('WJ_peer_pay',f.c,f.s);
 assert.equal(f.c.gold,100,'pending event blocks annual re-entry');
 choose(f,share,share===1?'full':share===.5?'half':'relief');
 assert.equal(f.c.gold,100+annual*share);
 assert.equal(f.c.toasts,1);
 const forgone=annual*(1-share);assert.equal(f.c.prestige,forgone?Math.min(500,Math.max(50,forgone*15)):0);assert.equal(f.c.dynasty.renown,forgone?Math.min(200,Math.max(30,forgone*10)):0);
 assert.equal(Object.keys(f.county.modifiers).length,share===1?0:1);
 if(share<1)assert.equal(f.county.modifiers[share===0?'WJ_peer_full_relief_modifier':'WJ_peer_half_relief_modifier'],1);
 assert.equal(f.local.opinions?.length||0,share===0?1:0);
 choose(f,share,'full');
 assert.equal(f.c.gold,100+annual*share,'stale click cannot pay twice');
 assert.equal(f.c.toasts,1);
 e.run('WJ_peer_pay',f.c,f.s);
 assert.equal(f.c.gold,100+annual*share,'same-year pulse cannot repay');
 f.s.year=192;e.run('WJ_peer_pay',f.c,f.s);
 assert.equal(f.c.vars.wj_peer_income_pending,192,'next year opens a new choice');
}
for(const opts of [{official:false},{self:true}]){
 const f=setup(opts);assert.equal(f.opened.wj_peer_income_official,f.minister);
 choose(f,0,'relief');assert.equal(f.minister.opinions.length,1);
}
const noOfficial=setup({official:false,fallback:false});
assert.equal(noOfficial.opened.wj_peer_income_official,undefined);
choose(noOfficial,0,'relief');assert.equal(noOfficial.county.modifiers.WJ_peer_full_relief_modifier,1);
for(const invalidate of [f=>{f.c.validGrant=false},f=>{f.c.vars.wj_peer_food={}},f=>{delete f.c.vars.wj_peer_income_pending},f=>{f.opened.wj_peer_income_year=190}]){
 const f=setup();invalidate(f);choose(f,0,'relief');
 assert.equal(f.c.gold,100);assert.equal(f.c.toasts,0);assert.deepEqual(f.county.modifiers,{});
}
const ai=setup({ai:true});assert.equal(ai.opened,undefined);assert.equal(ai.c.gold,116);
e.run('WJ_peer_pay',ai.c,ai.s);assert.equal(ai.c.gold,116);
for(const personal of [false,true])for(const barony of [false,true])for(const ai of [false,true]){
 const f=setup({personal,barony,ai,outside:true});
 assert.equal(f.c.gold,100,'foreign fief never pays AI or player');
 assert.equal(f.c.validGrant,true,'loss of fiscal control does not revoke the grant');
 assert.equal(f.c.vars.wj_peer_income_pending,undefined);
 assert.equal(f.s.eventId,ai?undefined:'WJ_peer.101');
 assert.equal(f.c.vars.wj_peer_last_paid,191);
 f.local.top_liege=f.c.vars.wj_peer_realm.holder;
 e.run('WJ_peer_pay',f.c,f.s);assert.equal(f.c.gold,100,'no second settlement after same-year recovery');
 f.s.year=192;e.run('WJ_peer_pay',f.c,f.s);
 assert.equal(f.c.gold,ai?(barony?108:116):100,'recovered fief resumes next year');
}
const missingHolder=setup({noHolder:true});assert.equal(missingHolder.s.eventId,'WJ_peer.101');
const staleRealm=setup();staleRealm.local.top_liege={};
choose(staleRealm,0,'relief');assert.equal(staleRealm.c.gold,100);assert.equal(staleRealm.c.prestige,0);
assert.deepEqual(staleRealm.county.modifiers,{});assert.equal(staleRealm.c.toasts,0);
const unavailable=event.children.find(n=>n.key==='option'&&one(n,'name').value==='WJ_peer_income_unavailable_accept');
assert(e.check(one(unavailable,'trigger').children,staleRealm.c,staleRealm.opened));
e.execute(unavailable.children.filter(n=>!['name','trigger'].includes(n.key)),staleRealm.c,staleRealm.opened);
assert.equal(staleRealm.c.vars.wj_peer_income_pending,undefined);
const visiting=setup();visiting.c.top_liege={};choose(visiting,1,'full');
assert.equal(visiting.c.gold,116,'recipient residence must not redefine the granting court');
for(const [amount,share,prestige,renown] of [[0,0,0,0],[.1,.5,50,30],[100,.5,500,200],[100,0,500,200],[100,1,0,0]]){const f=setup();f.c.vars.wj_peer_amount=amount;choose(f,share,'half');assert.equal(f.c.prestige,prestige);assert.equal(f.c.dynasty.renown,renown);choose(f,share,'half');assert.equal(f.c.prestige,prestige,'no duplicate prestige');assert.equal(f.c.dynasty.renown,renown,'no duplicate renown');}
for(const [rank,amount] of [[1,8],[2,16],[3,20],[4,24]]){const f=setup();f.c.vars.wj_peer_rank=rank;assert.equal(e.number({value:'WJ_peer_annual_gold'},f.c,f.s),amount);}
const inherited=setup();choose(inherited,1,'full');
const heir={...inherited.c,gold:0,vars:{...inherited.c.vars,wj_peer_last_paid:190}};
e.run('WJ_peer_pay',heir,{root:heir,year:191});assert.equal(heir.gold,0,'family ledger prevents inheritance re-payment');
const refresh=setup();refresh.county.modifiers.WJ_peer_full_relief_modifier=1;
choose(refresh,.5,'half');assert.deepEqual(refresh.county.modifiers,{WJ_peer_half_relief_modifier:1});
assert.equal(one(one(event,'override_background'),'reference').value,'tgp_tavern_asia');
for(const file of ['common/modifiers/WJ_peerage_modifiers.txt','common/opinion_modifiers/WJ_peerage_opinions.txt','common/game_concepts/WJ_peerage_concepts.txt'])parse(read(file));
assert(!read('localization/simp_chinese/replace/zzzz_WJ_review_fixes_l_simp_chinese.yml').includes('WJ_peer_income_desc:'));
const denied=defs('events/WJ_peerage_events.txt')['WJ_peer.101'];
assert.equal(denied.children.filter(n=>n.key==='option').length,1);
assert(!/add_gold|add_prestige|add_dynasty_prestige|add_county_modifier|add_opinion/.test(read('events/WJ_peerage_events.txt').split('WJ_peer.101 =')[1]));
console.log('PASS: annual reservation, 3 settlements, inheritance ledger, out-of-realm player/AI denial, stale-window guard, recovery, residence, target fallback and no denial rewards. Engine display still pending.');
