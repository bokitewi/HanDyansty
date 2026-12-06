'use strict';
// Production branches and complete strings, with native getter results supplied below.
// This does not simulate engine link rendering or native flavorization precedence.
const assert=require('node:assert/strict');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=p=>byName(parse(read(p)));
const effects=defs('common/scripted_effects/WJ_tianjia_era_effects.txt');
const names=defs('common/customizable_localization/WJ_native_names.txt');
const loc=Object.fromEntries([
 'localization/simp_chinese/mechanisms/WJ_tianjia_era_l_simp_chinese.yml',
 'localization/simp_chinese/replace/WJ_native_overrides_l_simp_chinese.yml'
].flatMap(p=>[...read(p).matchAll(/^\s*([\w.]+):\d*\s*"(.*)"/gm)].map(m=>[m[1],m[2]])));
const people={wang_mang:'王莽',liu_xiu:'刘秀',liu_yang:'刘庄',liu_da:'刘炟',liu_zhao:'刘肇',
 liu_long:'刘隆',liu_hu:'刘祜',liu_yi_5:'刘懿',liu_bao:'刘保',liu_bing_2:'刘炳',
 imperial_han_12:'刘缵',liu_zhi:'刘志',liu_hong_3:'刘宏',liu_bian:'刘辩',liu_xie:'刘协'};
const actors=Object.fromEntries(Object.entries(people).map(([id,name])=>[id,{name,is_alive:false,vars:{}}]));
const switchNode=one(effects.WJ_era_chronicle_history_column,'switch');
const segments=switchNode.children.filter(n=>n.key!=='trigger').map(branch=>
 Object.fromEntries(one(branch,'WJ_era_chronicle_history_segment').children.map(n=>[n.key,n.value])));
const groups=Object.fromEntries(segments.map(p=>['global_var:wj_era_history_group_'+p.ERA,
 {vars:Object.fromEntries(Object.entries(actors).map(([id,c])=>['wj_era_actor_'+id,c]))}]));
const engine=runner({effects,triggers:{},values:Object.fromEntries(Object.entries({
 ...groups,'character:wang_mang':actors.wang_mang}).map(([key,value])=>[key,()=>value])),
 primitives:{has_dead_character_variable:(c,s,n)=>Object.hasOwn(c,'dead_var:'+n.value),
  'dead_var:wj_era_start_year':(c,s,n,p)=>c[n.key]===engine.resolve(n.value,c,s,p)},
 onEffect(n,c,s){if(n.key==='custom_tooltip'){s.printed=n.value;return true;}return false;}});
function custom(key,c,s){
 const option=names[key].children.find(n=>n.key==='text'&&engine.check(
  n.children.find(x=>x.key==='trigger')?.children||[],c,s));
 return render(one(option,'localization_key').value,s,c);
}
function render(key,s,c){
 assert(Object.hasOwn(loc,key),'missing localization: '+key);
 return loc[key].replace(/\$([\w]+)\$/g,(_,k)=>render(k,s,c)).replace(/\[([^\]]+)\]/g,(_,expr)=>{
  if(expr==='ROOT.Char.GetPrimaryTitle.GetBaseNameNoTierNoTooltip')return c.primary_title.name;
  if(expr==="ROOT.Char.GetPrimaryTitle.Custom('WJ_RealmSovereignRank')")return custom('WJ_RealmSovereignRank',c.primary_title,s);
  if(expr==="SCOPE.sTitle('wj_era_display_title').GetBaseNameNoTierNoTooltip")return s.wj_era_display_title.name;
  if(expr==="SCOPE.sTitle('wj_era_display_title').Custom('WJ_RealmSovereignRank')")return custom('WJ_RealmSovereignRank',s.wj_era_display_title,s);
  if(expr==="SCOPE.sC('wj_era_display_sovereign').GetFirstName")return s.wj_era_display_sovereign.name;
  assert.fail('unmodeled native getter: '+expr);
 });
}
// All 52 real historical reign segments retain a rank after losing every current title.
assert.equal(segments.length,52);
for(const p of segments){
 const s={wj_era_query_year:Number(p.START),wj_era_column:2};
 engine.run('WJ_era_chronicle_history_segment',{vars:{}},s,p);
 assert.equal(s.wj_era_display_sovereign,actors[p.PERSON]);
 assert.equal(render(s.printed,s),(p.PERSON==='wang_mang'?'新帝 ':'汉天子 ')+people[p.PERSON]);
}
// Current and closed actual records read their saved court, even after the ruler is deposed/dead.
for(const [tier,country,rank] of [[5,'楚','皇帝'],[6,'汉','天子'],[6,'晋','天子']]){
 const title={tier,name:country},c={name:'刘琦',primary_title:title};
 assert.equal(render('WJ_name_emperor_prefix',{},c),country+rank+' ');
 assert.equal(render('WJ_name_era_emperor_prefix',{},c),country+rank+' ');
 assert.equal(render('WJ_native_current_emperor_rank',{},c),rank);
 for(const is_alive of [true,false]){
  const record={'dead_var:wj_era_title':title,'dead_var:wj_era_sovereign':{name:'刘琦',is_alive},
   'dead_var:wj_era_base_year':1,'dead_var:wj_era_start_year':190,'dead_var:wj_era_start_month':1,'dead_var:wj_era_start_day':18};
  const s={wj_era_query_year:190,wj_era_column:2};engine.run('WJ_era_chronicle_column',record,s);
  assert.equal(s.wj_era_display_title,title);
  assert.equal(render(s.printed,s),country+rank+' 刘琦');
  assert.equal(render('WJ_era_chronicle_record_holder',s),'在位：'+country+rank+' 刘琦');
 }
}
// Preserve the native hegemony's static key; no changes to actual emperor eligibility or dead-name routing.
assert.equal(loc.WJ_native_emperor_rank,'天子');
for(const key of ['WJ_NativeKingRank','WJ_NativeOfficeRank']){
 const branch=names[key].children.find(n=>n.key==='text'&&n.children.find(x=>x.key==='trigger')?.children
  .some(x=>x.key==='WJ_name_actual_emperor_trigger'));
 assert.equal(one(branch,'localization_key').value,'WJ_native_current_emperor_rank');
}
const nativeTypes=read('C:/Users/Lenovo/Documents/Paradox Interactive/Crusader Kings III/logs/data_types/data_types_script.txt');
assert.match(nativeTypes,/TopScope.sTitle\( Arg0 \)/);
assert.match(read('C:/Users/Lenovo/Documents/Paradox Interactive/Crusader Kings III/logs/data_types/data_types_uncategorized.txt'),/Title.Custom\( Arg0 \)/);
console.log('PASS sovereign names: 52 historical reign strings; saved empire/hegemony court ranks, live/dead former rulers; native render NOT_RUN.');
