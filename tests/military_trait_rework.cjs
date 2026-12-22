'use strict';
// Static native trait modifiers plus execution of the production replacement/clear exit.
// CK3's modifier propagation, combat, supply and tooltip rendering remain engine checks.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=f=>byName(parse(read(f))),walk=n=>[n,...(n.children||[]).flatMap(walk)];
const traits=defs('common/traits/WJ_military_rank_traits.txt');
const effects={...defs('common/scripted_effects/WJ_mingshi_effects.txt'),...defs('common/scripted_effects/WJ_military_rank_names.txt'),...defs('common/scripted_effects/WJ_military_rank_workflow.txt')};
const values=defs('common/script_values/WJ_military_rank_values.txt');
const structural=new Set(['category','icon','flag','monthly_prestige']);
const modifiers=id=>Object.fromEntries(traits[id].children.filter(n=>!structural.has(n.key)).map(n=>[n.key,Number(n.value)]));
const fields=new Set(),combinations=new Set(),descriptions=new Set(),loc={},counts={};
function files(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(path.join(dir,e.name)):[path.join(dir,e.name)]);}
for(const file of files('localization/simp_chinese').filter(f=>f.endsWith('.yml'))){
 for(const line of fs.readFileSync(file,'utf8').split(/\r?\n/)){
  const m=/^\s*(trait_WJ_mr_\w+_desc):\d* "(.*)"$/.exec(line);
  if(m){counts[m[1]]=(counts[m[1]]||0)+1;loc[m[1]]=m[2];}
 }
}
assert.equal(Object.keys(traits).length,287);
for(const [id,t]of Object.entries(traits)){
 const keys=t.children.map(n=>n.key);assert.equal(new Set(keys).size,keys.length,'duplicate trait property '+id);
 assert.equal(one(t,'category').value,'fame');assert.equal(one(t,'flag').value,'WJ_mr_rank');
 assert(fs.existsSync('gfx/interface/icons/traits/'+one(t,'icon').value.replaceAll('"','')));
 const m=modifiers(id);assert(Object.keys(m).length>=3&&Object.keys(m).length<=6,id+' needs a bounded, meaningful duty package');
 for(const [k,v]of Object.entries(m)){
  fields.add(k);assert(Number.isFinite(v)&&v!==0,id+' invalid value '+k);
  if(['martial','prowess','stewardship','learning','diplomacy'].includes(k))assert(Number.isInteger(v)&&v>=1&&v<=5);
  if(['men_at_arms_limit','knight_limit'].includes(k))assert(Number.isInteger(v)&&v>=1&&v<=2);
 }
 assert(!('monthly_county_control_growth_factor'in m),'obsolete modifier cannot return');
 combinations.add(JSON.stringify(Object.entries(m).sort()));
 const key='trait_'+id+'_desc',d=loc[key];assert.equal(counts[key],1,key+' must have exactly one Chinese authority');
 assert(d.startsWith('#weak [wj_military_rank|E] · '));assert(d.includes('\\n\\n'));
 assert(!/※|[一二三四五六七八九]品|WJ_mr_|\{名\}|\{向\}/.test(d),'old or unfinished prose '+id);
 assert(d.length>=65&&d.length<300,'bounded readable tooltip '+id);descriptions.add(d);
}
assert.equal(descriptions.size,287);assert(combinations.size>=100,'offices need more than rank-scaled copies');
assert(fields.size>=30,'duty diversity must survive consolidation');
// User-approved representative packages are independent expectations, not a generated fixture.
const expected={
 WJ_mr_xiaowei_huben:{prowess:2,knight_limit:1,knight_effectiveness_mult:.08},
 WJ_mr_xiaowei_shesheng:{martial:1,archers_damage_mult:.12,archers_maintenance_mult:-.05},
 WJ_mr_xiaowei_chengmen:{stewardship:1,garrison_size:.15,monthly_control_change_mult:.05},
 WJ_mr_xiaowei_diannong:{stewardship:2,men_at_arms_maintenance:-.08,supply_capacity_mult:.15},
 WJ_mr_xiaowei_canjun:{martial:2,learning:1,monthly_martial_lifestyle_xp_gain_mult:.1},
 WJ_mr_jiangjun_fenwu:{martial:3,prowess:4,knight_effectiveness_mult:.15,men_at_arms_limit:1},
 WJ_mr_jiangjun_polu:{martial:3,prowess:3,enemy_hard_casualty_modifier:.08,light_cavalry_pursuit_mult:.1},
 WJ_mr_jiangjun_youji:{martial:2,prowess:3,movement_speed:.05,light_cavalry_pursuit_mult:.15,retreat_losses:-.1},
 WJ_mr_jiangjun_fuyuan:{martial:2,diplomacy:2,monthly_control_change_mult:.1,supply_duration:.15},
 WJ_mr_jiangjun_hujun:{martial:4,stewardship:1,knight_limit:2,men_at_arms_limit:2,men_at_arms_maintenance:-.05}
};
for(const [id,m]of Object.entries(expected))assert.deepEqual(modifiers(id),m,id);
for(const group of ['zheng','zhen','ping','an']){
 const ids=['dong','nan','xi','bei'].map(dir=>'WJ_mr_jiangjun_'+group+dir);
 assert.equal(new Set(ids.map(id=>JSON.stringify(modifiers(id)))).size,4,group+' must not be the same package under four compass names');
}
// Every existing choice still replaces all rank traits and sends one result letter.
let engine;
engine=runner({effects,triggers:{},values,primitives:{WJ_mingshi_current_office:c=>c.traits.some(id=>traits[id]),has_trait:(c,s,n)=>c.traits.includes(n.value)},onEffect(n,c){
 if(n.key==='add_character_flag'){(c.flags??=[]).push(n.value);return true;}
 if(n.key==='remove_trait'){c.traits=c.traits.filter(t=>t!==n.value);return true;}
 if(n.key==='add_trait'){assert(!c.traits.includes(n.value));c.traits.push(n.value);return true;}
 if(n.key==='trigger_event'){c.notifications.push(n.value);return true;}
 if(n.key==='WJ_reconcile_contract_privileges_effect')return true;
 return false;
}});
const grants=walk(effects.WJ_mr_apply_selected_rank).filter(n=>n.key==='if'&&n.children.some(c=>c.key==='add_trait'));
const reserved='WJ_mr_jiangjun_fuhan';
assert.equal(one(defs('common/scripted_triggers/WJ_military_rank_names.txt')[reserved+'_available'],'always').value,'no');
assert.deepEqual(new Set(grants.map(n=>one(n,'add_trait').value)),new Set(Object.keys(traits).filter(k=>k!==reserved)));
assert.equal(grants.length,286);const choices=new Set();
for(const n of grants){
 const id=one(n,'add_trait').value,choice=Number(one(one(n,'limit'),'var:WJ_mr_choice').value);assert(!choices.has(choice));choices.add(choice);
 const c={traits:Object.keys(traits).filter(t=>t!==id),vars:{WJ_mr_choice:choice},primary_title:{},notifications:[]};c.top_liege=c;
 engine.run('WJ_mr_apply_selected_rank',c,{root:c});assert.deepEqual(c.traits,[id,'WJ_mingshi_trait']);assert.deepEqual(c.notifications,['WJ_mr.4']);
 assert.equal(engine.number(values.WJ_mr_current_rank,c),Number(one(traits[id],'monthly_prestige').value)*10,'existing rank is preserved');
 assert.deepEqual(c.traits.filter(t=>traits[t]).reduce((out,t)=>Object.assign(out,modifiers(t)),{}),modifiers(id),'no old rank remains to contribute modifiers');
 engine.run('WJ_mr_clear_rank',c);assert.deepEqual(c.traits,['WJ_mingshi_trait']);
}
const game=process.env.CK3_GAME_PATH||'E:/SteamLibrary/steamapps/common/Crusader Kings III/game';
if(fs.existsSync(game+'/common/modifier_definition_formats')){
 const formats=new Set();for(const file of files(game+'/common/modifier_definition_formats').filter(f=>f.endsWith('.txt')))
  for(const n of parse(fs.readFileSync(file,'utf8')).children)formats.add(n.key);
 const nativeTraits=fs.readFileSync(game+'/common/traits/00_traits.txt','utf8');
 for(const key of fields)assert(formats.has(key)||(key==='monthly_martial_lifestyle_xp_gain_mult'&&nativeTraits.includes(key+' =')),'missing native definition/example '+key);
 const concepts=new Set();for(const dir of [game+'/common/game_concepts','common/game_concepts'])for(const file of files(dir).filter(f=>f.endsWith('.txt')))
  for(const n of parse(fs.readFileSync(file,'utf8')).children)concepts.add(n.key);
 for(const d of Object.values(loc))for(const m of d.matchAll(/\[([a-zA-Z0-9_]+)\|E\]/g))assert(concepts.has(m[1]),'missing concept '+m[1]);
 console.log('PASS: native modifier formats/lifestyle examples and every inserted description concept verified against this installed game.');
}else console.log('SKIP: optional installed-game reference check; production assertions above still ran.');
console.log('PASS: 287 native fame traits, '+combinations.size+' distinct packages, '+fields.size+' modifier fields, unique descriptions and one Chinese authority each.');
console.log('PASS: ten approved prototypes, four compass families, all 286 regular production replacements/clear operations and single result letters. Native engine/rendering NOT_RUN.');
