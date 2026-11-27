'use strict';
// Native iterators, scope promotion and localization are explicit fixtures; rendering is NOT_RUN.
const assert=require('node:assert/strict'),vm=require('node:vm');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=p=>byName(parse(read(p))),walk=n=>[n,...(n.children||[]).flatMap(walk)];
const effects=defs('common/scripted_effects/WJ_military_transfer_effects.txt');
assert(effects.WJ_mt_prepare_unit_tooltip);
const cache=effects.WJ_mt_prepare_unit_tooltip;
assert(!walk(cache).some(n=>/^(set_variable|change_variable|create_|destroy_|transfer_|change_maa)/.test(n.key)),'store native references only, never copied counts or troop changes');
assert(!walk(cache).some(n=>n.key==='WJ_mt_source_regiment'),'protected office troops must remain visible in a composition');
let engine;
engine=runner({effects,values:{},triggers:{},onEffect(n,c,s,p){
 if(n.key==='save_temporary_scope_as'){s[n.value]=c;return true;}
 if(n.key==='clear_variable_list'){c.lists[n.value]=[];return true;}
 if(n.key==='add_to_variable_list'){(c.lists[one(n,'name').value]||=[]).push(engine.resolve(one(n,'target').value,c,s,p));return true;}
 const source=n.key==='every_maa_regiment'?c.maa:n.key==='every_held_title'?c.titles:n.key==='every_owned_title_maa_regiment'?c.regiments:null;
 if(source){for(const item of source){const prev=s.prev;s.prev=c;engine.execute(n.children,item,s,p);s.prev=prev;}return true;}
 return false;
}});
const regiment=(name,current,max,personal,title,owner)=>({
 IsValid:true,current,max,
 get IsPersonal(){assert(this.IsValid,'must not access a destroyed regiment');return personal;},
 GetOwner:owner,GetMenAtArmsTypeNameNoTooltip:name,GetOwningTitle:{IsValid:!personal,GetNameNoTooltip:title,GetHolder:owner},
 get BuildCurrentRegimentCountString(){return this.current+'/'+this.max;}
});
const makePerson=id=>({id,vars:{},lists:{},maa:[],titles:[],GetUIName:id,
 GetCurrentMilitaryStrength:470,GetMaxMilitaryStrength:600,
 GetSkillWithLevel:k=>id+'-'+k,GetModifierDescription:k=>'direct-'+id+'-'+k});
const a=makePerson('same-name-A'),b=makePerson('same-name-B'),player=makePerson('player');
for(const c of [a,b,player]){c.Self=c;c.MakeScope={GetList:key=>(c.lists[key]||[]).map(Regiment=>({Regiment}))};}
const privateA=regiment('archers',72,100,true,'',a),protectedA=regiment('guard',398,500,false,'Grand Marshal office',a);
const privateB=regiment('pikes',32,100,true,'',b);
// An engine may expose a controlled title regiment in the character iterator as well.
a.maa=[privateA,protectedA];a.titles=[{regiments:[protectedA]}];b.maa=[privateB];
for(const c of [a,b,player])engine.run('WJ_mt_prepare_unit_tooltip',c,{root:c});
assert.deepEqual(a.lists.wj_mt_detail_personal,[privateA,protectedA]);
assert.deepEqual(a.lists.wj_mt_detail_titles,[protectedA]);
assert.deepEqual(b.lists.wj_mt_detail_personal,[privateB]);
assert.equal(a.lists.wj_mt_detail_personal[0],privateA,'keep live references, not a snapshot of the troop count');
const loc={};
for(const line of read('localization/simp_chinese/hd_baiguan_l_simp_chinese.yml').split(/\r?\n/)){
 const m=/^ (WJ_mt_[A-Za-z0-9_]+):\s*(.+)$/.exec(line);if(m)loc[m[1]]=JSON.parse(m[2]);
}
function render(key,ctx){
 assert(Object.hasOwn(loc,key),'missing real production localization '+key);
 return loc[key].replace(/\[([^\[\]]+)\]/g,(_,expression)=>{
  const code=expression.replace(/\|(?:0|E)$/,'');
  if(/^[a-z_]+\|E$/.test(expression))return code;
  return String(vm.runInNewContext(code,ctx));
 });
}
const skillNames=['diplomacy','martial','stewardship','intrigue','learning'];
function item(person,label){
 const out={GetCharacter:person,GetMilitaryStrengthTooltip:'native-'+label+'-'+person.id};
 for(const skill of skillNames){
  const cap=skill[0].toUpperCase()+skill.slice(1);
  out['Get'+cap+'Skill']={GetSkillBreakdownTooltip:label+'-'+person.id+'-'+skill,GetSkillEffects:'effects-'+person.id+'-'+skill};
 }
 return out;
}
function context(target,powerful=[],regular=[],court=[]){
 const ctx={Character:target,GetPlayer:player,GetPlayerArmyComposition:{GetArmyCompositionTooltip:'native-player-composition'},
  ObjectsEqual:(x,y)=>x?.id===y?.id,Not:x=>!x,And:(x,y)=>x&&y,StringIsEmpty:s=>s.length===0,IsDataModelEmpty:a=>a.length===0,
  Select_CString:(q,x,y)=>q?x:y,
  AccessMyRealmWindow:{GetPowerfulVassals:{GetList:powerful},GetRegularVassals:{GetList:regular}},
  AccessCourtWindow:{GetCourt:{GetList:court}}};
 ctx.SelectLocalization=(q,x,y)=>render(q?x:y,ctx);
 ctx.DataModelJoinList=(items,key,separator)=>items.map(value=>{
  const child={...ctx,...(value.Regiment?{Scope:value}:{CharacterListItem:value})};
  child.SelectLocalization=(q,x,y)=>render(q?x:y,child);
  return render(key,child);
 }).join(render(separator,ctx));
 return ctx;
}
for(const [p,r,c,label]of [
 [[item(b,'wrong'),item(a,'powerful')],[item(a,'regular')],[item(a,'court')],'powerful'],
 [[item(b,'wrong')],[item(a,'regular')],[item(a,'court')],'regular'],
 [[],[],[item(b,'wrong'),item(a,'court')],'court'],
]){
 const ctx=context(a,p,r,c);
 assert.equal(render('WJ_mt_military_detail_tooltip',ctx),'native-'+label+'-'+a.id);
 for(const skill of skillNames){
  const value=render('WJ_mt_'+skill+'_detail_tooltip',ctx);
  assert(value.includes(label+'-'+a.id+'-'+skill)&&value.includes('effects-'+a.id+'-'+skill));
  assert(!value.includes(b.id),'a shared name cannot substitute another card');
 }
}
assert.equal(render('WJ_mt_military_detail_tooltip',context(player)),'native-player-composition');
const missing=context(a,[item(b,'wrong')]);
let detail=render('WJ_mt_military_detail_tooltip',missing);
assert(detail.includes('archers')&&detail.includes('72/100')&&detail.includes('398/500'));
assert.equal((detail.match(/Grand Marshal office/g)||[]).length,1,'a protected title is listed once, despite overlapping native ownership iterators');
assert(!detail.includes('pikes')&&!detail.includes(b.id));
privateA.GetOwner=b;
assert(!render('WJ_mt_military_detail_tooltip',missing).includes('archers'),'live ownership prevents a transferred private regiment staying on the old card');
privateA.GetOwner=a;
protectedA.GetOwningTitle.GetHolder=b;
assert(!render('WJ_mt_military_detail_tooltip',missing).includes('Grand Marshal office'),'a changed title holder invalidates the old card immediately');
protectedA.GetOwningTitle.GetHolder=a;
privateA.current=60;
assert(render('WJ_mt_military_detail_tooltip',missing).includes('60/100'),'refresh native counts from the same live regiment');
protectedA.IsValid=false;
assert(!render('WJ_mt_military_detail_tooltip',missing).includes('Grand Marshal office'),'removed/stale regiments do not produce dangling rows');
assert(render('WJ_mt_military_detail_tooltip',context(b)).includes('pikes'));
privateA.IsValid=false;
assert(render('WJ_mt_military_detail_tooltip',missing).includes('尚无兵士军团'),'all invalid references produce a real empty state without dereferencing their fields');
a.maa=[];a.titles=[];engine.run('WJ_mt_prepare_unit_tooltip',a,{root:a});
assert.deepEqual(a.lists.wj_mt_detail_personal,[]);assert.deepEqual(a.lists.wj_mt_detail_titles,[]);
assert(render('WJ_mt_military_detail_tooltip',context(a)).includes('尚无兵士军团'));
for(const skill of skillNames)assert(render('WJ_mt_'+skill+'_detail_tooltip',context(a)).includes('direct-'+a.id+'-'+skill));
function prepares(tree,seen=new Set()){
 for(const n of walk(tree)){
  if(n.key==='WJ_mt_prepare_unit_tooltip')return true;
  if(effects[n.key]&&!seen.has(n.key)){seen.add(n.key);if(prepares(effects[n.key],seen))return true;}
 }
 return false;
}
for(const path of ['common/scripted_guis/WJ_military_transfer_guis.txt','common/scripted_guis/WJ_district_guis.txt']){
 const ast=parse(read(path));
 assert(prepares(ast),'cache must be populated by the actual opening path, including the unified district opener');
 for(const rule of walk(ast).filter(n=>['is_valid','is_shown'].includes(n.key)))assert(!walk(rule).some(n=>n.key==='WJ_mt_prepare_unit_tooltip'),'presentation collection cannot become a qualification gate');
}
console.log('PASS: production native-tooltip localization, exact-person/pool priority, native player composition, live personal/title regiment references, protected title inclusion, overlap/stale guards, per-card separation and empty refresh. Native scope promotion/localization/rendering remain engine assumptions; levy and hired troops are not fabricated.');
