'use strict';
// Production selectors; Custom() deliberately receives no outer event scopes.
const assert=require('node:assert/strict'),fs=require('node:fs');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=byName(parse(read('common/customizable_localization/WJ_court_names.txt')));
const office=byName(parse(read('common/scripted_triggers/WJ_han_jin_office_triggers.txt')));
const engine=runner({effects:{},triggers:{WJ_langguan_real_emperor_trigger:office.WJ_langguan_real_emperor_trigger},values:{},primitives:{
 recent_history:(title,s,n)=>(title.histories||[title.history]).some(h=>h?.type===one(n,'type').value&&h.days<=Number(one(n,'days').value)),
}});
const file='localization/simp_chinese/replace/WJ_native_overrides_l_simp_chinese.yml',src=read(file);
const loc=Object.fromEntries([...src.matchAll(/^\s+([\w.]+):\d*\s+"(.*)"\s*$/gm)].map(m=>[m[1],JSON.parse('"'+m[2]+'"')]));
// This failed in the user's screenshot: character Custom() cannot borrow governor_title.
for(const key of ['WJ_governor_arrival_appointment','WJ_governor_arrival_conquest','WJ_governor_arrival_fief'])assert(!/governor_title|\$ep3_admin_events\.0002\.t\$/.test(loc[key]),key+' must use its own passed title, not an outer event scope');
assert.equal(one(defs.WJ_GovernorAppointmentText,'type').value,'landed_title');
assert.equal(loc['ep3_admin_events.0002.desc'],"[governor_title.Custom('WJ_GovernorAppointmentText')]");
function choose(name,c){const row=defs[name].children.filter(x=>x.key==='text').find(x=>!x.children.some(n=>n.key==='trigger')||engine.check(one(x,'trigger').children,c,{root:c}));assert(row,name);return one(row,'localization_key').value;}
function custom(name,object,kind){assert.equal(one(defs[name],'type').value,kind);return render(choose(name,object),object,kind);}
function render(key,obj,kind,active=[]){assert(!active.includes(key));assert.equal(typeof loc[key],'string',key);let s=loc[key].replace(/\$([\w.]+)\$/g,(_,k)=>render(k,obj,kind,[...active,key]));
 if(kind==='landed_title'){
  assert(!/\[governor_title\.|\[ROOT.Char\./.test(s),'Custom() leaked outer event/character context');
  s=s.replace("[ROOT.Title.GetHolder.Custom('WJ_GovernorHandoverText')]",()=>custom('WJ_GovernorHandoverText',obj.holder,'character'));
  s=s.replaceAll('[ROOT.Title.GetNameNoTierNoTooltip]',obj.stem).replaceAll('[ROOT.Title.GetName]',obj.name).replaceAll('[ROOT.Title.GetHolder.GetTitleAsNameNoTooltip]',obj.holder.rank).replaceAll('[ROOT.Title.GetHolder.GetCapitalLocation.GetBaronyNameExplicitly]',obj.holder.capital);
 }else{
  assert(!/\[governor_title\.|\[ROOT.Title\./.test(s),'character Custom() leaked the event/title');
  s=s.replace("[ROOT.Char.GetLiege.Custom('WJ_GetLinkedUIName')]",obj.liege?.display||'').replace('[ROOT.Char.GetCapitalLocation.GetBaronyNameExplicitly]',obj.capital);
 }
 assert(!s.includes('['),'unsupported fixture expression: '+s);return s;
}
function title(liege,extra={}){return {name:'泥阳县',stem:'泥阳',vars:{},holder:{rank:'长',capital:'泥阳',liege,primary_title:{name:'另一处旧任头衔'}},...extra};}
for(const name of ['漆垣郡太守阴威','豫州刺史刘某','荆州牧刘某']){const t=title({is_ruler:true,is_independent_ruler:false,highest_held_title_tier:4,display:name});const text=custom('WJ_GovernorAppointmentText',t,'landed_title');assert(text.includes('出任泥阳长，治理泥阳县'));assert(text.includes(name+'已命属吏'));assert(!text.includes('另一处旧任'));assert.equal((text.match(/除授文书/g)||[]).length,1);assert(!/ERROR|圣旨|钦点|家族.*统治/.test(text));}
for(const tier of [5,6]){const text=custom('WJ_GovernorAppointmentText',title({is_ruler:true,is_independent_ruler:true,highest_held_title_tier:tier,display:'天子'}),'landed_title');assert(text.includes('印绶与案籍已经交付'));assert(!text.includes('天子奉诏'));}
assert.doesNotThrow(()=>custom('WJ_GovernorAppointmentText',title(),'landed_title'));
const conquered=title(undefined,{history:{type:'conquest',days:1}});assert(custom('WJ_GovernorAppointmentText',conquered,'landed_title').includes('已接管泥阳县'));assert(!/除授文书|册命|尚待批准/.test(custom('WJ_GovernorAppointmentText',conquered,'landed_title')));
for(const type of ['appointment','appointment_succession'])assert(custom('WJ_GovernorAppointmentText',title(undefined,{history:{type,days:0}}),'landed_title').includes('除授文书'));
const fief=title(undefined,{vars:{wj_rf_rank:1}});assert(custom('WJ_GovernorAppointmentText',fief,'landed_title').includes('册命'));assert(!custom('WJ_GovernorAppointmentText',fief,'landed_title').includes('出任'));
assert.equal(choose('WJ_GovernorAppointmentText',{...fief,history:{type:'conquest',days:0}}),'WJ_governor_arrival_conquest');
assert.equal(choose('WJ_GovernorAppointmentText',title(undefined,{histories:[{type:'conquest',days:0},{type:'appointment',days:0}]})),'WJ_governor_arrival_appointment','native appointment history takes precedence over conquest');
for(const fragment of ['liege','house_dead','house_alive','dead','alive','new','house','appointment_succession','appointment','conquest'])assert.equal(loc['ep3_admin_events.0002.'+fragment],'');
assert(loc['ep3_admin_events.0001.intro'].includes('改制文书'));assert(loc['ep3_interactions_events.0005.desc'].includes('拟将'));assert(loc['ep3_interactions_events.0005.hereditary'].includes('列入候选'));assert(read('localization/simp_chinese/zz_hd_zs_l_simp_chinese.yml').includes('假传诏命'));
const keys=Object.keys(loc).filter(k=>/^ep3_admin_events\.0002\.|^ep3_admin_events\.0001\.intro$|^ep3_interactions_events\.0005\.(desc|hereditary|fallback|a|d)$|^WJ_governor_(arrival|handover)_/.test(k));assert.equal(keys.length,24);
const counts=new Map(keys.map(k=>[k,0]));function walk(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const p=dir+'/'+e.name;if(e.isDirectory())walk(p);else if(p.includes('simp_chinese')&&p.endsWith('.yml'))for(const m of read(p).matchAll(/^\s*([\w.]+):\d*\s+/gm))if(counts.has(m[1]))counts.set(m[1],counts.get(m[1])+1);}}walk('localization');for(const [key,count] of counts)assert.equal(count,1,key);
assert(fs.readFileSync(file).subarray(0,3).equals(Buffer.from([239,187,191])));
for(const name of ['WJ_GovernorAppointmentText','WJ_GovernorHandoverText'])assert(!/scope:|government_has_flag|set_variable|trigger_event/.test(JSON.stringify(defs[name])),'no external named scope or gameplay mutation in Custom()');
console.log('PASS: isolated title/character Custom contexts, screenshot case, actual passed title, local/imperial handover, conquest/fief, conversion wording and 24 unique keys');
console.log('NOT_RUN: native event rendering and real data formatter; prior real-engine failure remains recorded');
