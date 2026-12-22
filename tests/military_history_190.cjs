'use strict';
// Offline: title tiers, contracts, native trait operations and bookmark date are fixtures.
const assert=require('node:assert/strict'),fs=require('node:fs');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=f=>byName(parse(read(f))),walk=n=>[n,...(n.children||[]).flatMap(walk)];
const traits=defs('common/traits/WJ_military_rank_traits.txt');
const triggers=defs('common/scripted_triggers/WJ_military_rank_names.txt');
const effects={...defs('common/scripted_effects/WJ_military_rank_names.txt'),...defs('common/scripted_effects/WJ_military_rank_workflow.txt')};
const values=defs('common/script_values/WJ_military_rank_values.txt');
const custom=defs('common/customizable_localization/WJ_military_rank_loc.txt');
const events=defs('events/WJ_military_rank_events.txt');
const loc={};for(const line of read('localization/simp_chinese/traits/WJ_traits_l_simp_chinese.yml').split(/\r?\n/)){
 const m=/^ ([\w.]+):\d* "(.*)"$/.exec(line);if(m)loc[m[1]]=m[2];
}
let engine;
engine=runner({triggers,values,effects,primitives:{
 has_trait:(c,s,n)=>c.traits.includes(n.value),
 WJ_contract_sanjie_visible_trigger:c=>c.military,
 WJ_mr_starting_eligible:()=>false,
 geographical_region:(c,s,n)=>c.regions.includes(n.value),
 game_start_date:(c,s,n)=>s.start===n.value,
 any_tributary:(c,s,n,p)=>(c.tributaries||[]).some(v=>engine.check(n.children,v,{...s,prev:c},p)),
 any_vassal_or_below:(c,s,n,p)=>c.descendants.some(v=>engine.check(n.children,v,{...s,prev:c},p)),
},onEffect(n,c,s){
 if(n.key==='add_trait'){if(!c.traits.includes(n.value))c.traits.push(n.value);return true;}
 if(n.key==='remove_trait'){c.traits=c.traits.filter(t=>t!==n.value);return true;}
 if(n.key==='trigger_event'){(c.notifications||=[]).push(n.value);return true;}
 if(n.key==='WJ_mingshi_on_formal_office'){c.formalOffice=true;return true;}
 if(n.key==='WJ_reconcile_contract_privileges_effect')return true;
 return false;
}});
function person(trait,tier=3){
 const c={is_alive:true,is_independent_ruler:false,military:true,traits:trait?[trait]:[],flags:[],vars:{},governmentFlags:['government_is_celestial'],
  primary_title:{tier},capital_county:{title_province:{regions:['wj_jh_east_region']}},descendants:[]};c.top_liege=c;return c;
}
function render(name,c){
 const n=custom[name],entry=n.children.filter(n=>n.key==='text').find(n=>!n.children.some(n=>n.key==='trigger')||engine.check(one(n,'trigger').children,c,{root:c}));
 const key=one(entry,'localization_key').value;if(key==='WJ_name_empty')return '';
 assert(key in loc,'missing '+key);
 return loc[key].replace(/\[ROOT.Char.Custom\('([^']+)'\)\]/g,(_,next)=>render(next,c));
}
const newRanks=[['WJ_mr_jiangjun_cheqi',283,5,4],['WJ_mr_duwei_qi',284,3,3],['WJ_mr_zhonglang_generic',285,3,3],['WJ_mr_zhonglang_pingnan',286,3,3]];
for(const [trait,choice,rank,tier]of newRanks){
 assert(traits[trait]);assert(fs.existsSync('gfx/interface/icons/traits/'+one(traits[trait],'icon').value.replaceAll('"','')));
 const c=person('WJ_mr_xiaowei_dianjun',tier);c.vars.WJ_mr_choice=choice;
 assert(engine.check(triggers.WJ_mr_choice_valid.children,c));
 assert.equal(engine.number(values.WJ_mr_selected_rank,c),rank);
 engine.run('WJ_mr_apply_selected_rank',c,{root:c});
 assert.deepEqual(c.traits,[trait]);assert.deepEqual(c.notifications,['WJ_mr.4']);
 assert.equal(engine.number(values.WJ_mr_current_rank,c),rank);
 assert.equal(render('WJMRChoice',c),loc['trait_'+trait]);
 assert.equal(render('WJMRName',c),loc['trait_'+trait]);
 const options=Object.values(events).flatMap(e=>e.children||[]).filter(o=>o.key==='option'&&o.children.some(n=>n.key==='name'&&n.value==='trait_'+trait));
 assert(options.length>=2,'both combined and leaf menus need '+trait);
 for(const opt of options)assert(walk(opt).some(n=>n.key==='set_variable'&&one(n,'name').value==='WJ_mr_choice'&&one(n,'value').value===String(choice)));
 engine.run('WJ_mr_clear_rank',c);assert.deepEqual(c.traits,[]);
}
// Name display consumes the real rank and actual eligibility, never draft or occupancy.
const c=person('WJ_mr_jiangjun_fenwu',2);c.vars.WJ_mr_choice=1;
assert.equal(render('WJMRName',c),'行奋武将军');
c.primary_title.tier=3;assert.equal(render('WJMRName',c),'奋武将军');
c.primary_title.tier=2;assert.equal(render('WJMRName',c),'行奋武将军');
c.traits=['WJ_mr_jiangjun_zhengdong'];c.primary_title.tier=4;
assert.equal(render('WJMRName',c),'征东将军');
c.capital_county.title_province.regions=['wj_jh_west_region'];assert.equal(render('WJMRName',c),'征东将军','display follows title tier, not region');
c.capital_county.title_province.regions=['wj_jh_east_region'];
c.descendants=[person('WJ_mr_jiangjun_zhengdong',4)];assert.equal(render('WJMRName',c),'征东将军','occupancy cannot turn an otherwise qualified holder into an acting officer');
c.is_alive=false;assert.equal(render('WJMRName',c),'');c.is_alive=true;c.governmentFlags=[];assert.equal(render('WJMRName',c),'');
c.governmentFlags=['government_is_celestial'];c.traits=[];assert.equal(render('WJMRName',c),'');
for(const [trait,n]of Object.entries(traits)){
 assert(triggers[trait+'_eligible']);assert(triggers[trait+'_available']);assert(loc['trait_'+trait]);assert(loc['trait_'+trait+'_desc']);
 assert(walk(custom.WJMRBaseName).some(n=>n.key==='has_trait'&&n.value===trait));
 assert(walk(effects.WJ_mr_clear_rank).some(n=>n.key==='remove_trait'&&n.value===trait));
}
const changes=[['east_asian_yuzhou_180_200.txt','cao_cao','WJ_mr_jiangjun_fenwu'],['00_youzhou.txt','gong_sun_zan','WJ_mr_jiangjun_fenwu'],
 ['east_asian_yanzhou_180_200.txt','bao_xin','WJ_mr_jiangjun_polu'],['00_yuzhou.txt','yuan_shao','WJ_mr_jiangjun_cheqi'],
 ['00_bingzhou.txt','lv_bu','WJ_mr_duwei_qi'],['east_asian_han_180_200.txt','xu_rong','WJ_mr_zhonglang_generic'],
 ['east_asian_jizhou_180_200.txt','zhang_yan_7','WJ_mr_zhonglang_pingnan'],['00_liangzhou.txt','huang_fu_song','WJ_mr_xiaowei_chengmen'],
 ['east_asian_han_180_200.txt','zhu_juan',null],['east_asian_youzhou_180_200.txt','lu_zhi',null]];
for(const [file,id,expected]of changes){
 const h=defs('history/characters/'+file)[id],dated=one(h,'190.1.1');
 if(expected===null){
  const rank=id==='lu_zhi'?'WJ_mr_zhonglang_bei':'WJ_mr_zhonglang_you';
  assert.equal(one(one(h,'184.1.1'),'trait').value,rank);
  assert.equal(one(dated,'remove_trait').value,rank);
  const c=person(rank);engine.execute(dated.children,c,{root:c});
  assert.deepEqual(c.traits,[],id);
  continue;
 }
 const body=one(dated,'effect').children;
 for(const start of ['89.1.30','184.1.1','190.1.1','218.1.1']){
  const c=person(null);c.traits=h.children.filter(n=>n.key==='trait').map(n=>n.value);const before=c.traits.slice();
  engine.execute(body,c,{root:c,start});
  const ranks=c.traits.filter(t=>t in traits);
  if(start==='190.1.1')assert.deepEqual(ranks,[expected],id);
  else assert.deepEqual(c.traits,before,id+' must preserve other bookmarks');
  assert(!c.notifications,'history data does not launch grant events');
 }
}
// Existing accepted historic ranks remain in their existing dated history nodes.
assert(one(defs('history/characters/00_yuzhou.txt').yuan_shu,'189.1.1').children.some(n=>n.key==='trait'&&n.value==='WJ_mr_jiangjun_hou'));
assert(one(defs('history/characters/00_yangzhou.txt').sun_jian,'190.1.1').children.some(n=>n.key==='trait'&&n.value==='WJ_mr_jiangjun_polu'));
assert(one(defs('history/characters/east_asian_liangzhou_180_200.txt').dong_min,'190.1.1').children.some(n=>n.key==='trait'&&n.value==='WJ_mr_jiangjun_zuo'));
console.log('PASS: four real rank additions across grant/clear/choice/menus/icons/name/value chains; dynamic acting title follows actual tier only.');
console.log('PASS: eight 190-only corrections, two dated removals, other bookmark guards, and three previously accepted history posts preserved. Native engine NOT_RUN.');
