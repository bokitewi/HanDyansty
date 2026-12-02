'use strict';
const assert = require('node:assert/strict');
const {read,parse,byName,one,runner} = require('./helpers/ck3_effect_harness');
const defs = p => byName(parse(read(p)));
const effects = defs('common/scripted_effects/WJ_tianjia_era_effects.txt');
const triggers = defs('common/scripted_triggers/WJ_tianjia_era_triggers.txt');
const guis = defs('common/scripted_guis/WJ_tianjia_era_guis.txt');
const actions = defs('common/on_action/WJ_tianjia_era_on_actions.txt');
const globals={}, lists={}, rulers=[], players=[];
let date={year:190,month:1,day:1};
const character = name => ({vars:{},flags:[],is_alive:true,name,is_independent_ruler:true,
 highest_held_title_tier:5,governmentFlags:['government_is_celestial']});
const historyCharacters = Object.fromEntries([...read('common/scripted_effects/WJ_tianjia_era_effects.txt').matchAll(/PERSON = (\w+)/g)]
 .map(m=>['character:'+m[1],character(m[1])]));
const eraText = c => c.vars.wj_era_inherited_name?.name || c.era;
const king = (country,era,year=1) => {
 const c=character('ruler'); c.era=era; c.top_liege=c;
 c.primary_title={vars:{},name:country,holder:c};
 c.vars.data_nianhao_to_SG=true; c.vars.SG_NianHao_data=year;
 rulers.push(c); return c;
};
let e;
// Engine-bound primitives only: date, global lists, dead variables and native creation/name snapshots.
// Production code owns all selection, interval closure, math, deduplication and paging.
const iterate = (items,node,ctx,scopes,params) => {
 for(const item of [...items]) {
  const prev=scopes.prev; scopes.prev=ctx;
  if(e.check(node.children.find(n=>n.key==='limit')?.children||[],item,scopes,params))
   e.execute(node.children.filter(n=>!['variable','limit'].includes(n.key)),item,scopes,params);
  scopes.prev=prev;
 }
};
e=runner({effects,triggers,values:{
 current_year:()=>date.year,current_month:()=>date.month,current_day:()=>date.day,
 'global_var:wj_era_chronicle_start_year':()=>globals.wj_era_chronicle_start_year,
 ...Object.fromEntries(Object.entries(historyCharacters).map(([key,c])=>[key,()=>c])),
},primitives:{
 always:(_,__,n)=>n.value==='yes',
 government_has_flag:(c,_,n)=>c.governmentFlags.includes(n.value),
 WJ_cr_crowned_king:(_,__,n)=>n.value==='no',
 ...Object.fromEntries(['start_year','start_month','start_day','end_year','end_month','end_day','base_year','title','sovereign','name_label'].map(k=>['dead_var:wj_era_'+k,(c,s,n,p)=>{
  const a=c[n.key],b=e.resolve(n.value,c,s,p);
  if(a===undefined||b===undefined)return false;
  return {'=':a===b,'<=':a<=b,'>=':a>=b,'<':a<b,'>':a>b}[n.op];
 }])),
 has_global_variable:(_,__,n)=>Object.hasOwn(globals,n.value),
 has_dead_character_variable:(c,_,n)=>Object.hasOwn(c,'dead_var:'+n.value),
 any_in_global_list:(c,s,n,p)=>(lists[one(n,'variable').value]||[]).some(item=>
  e.check(n.children.filter(x=>x.key!=='variable'),item,{...s,prev:c},p)),
 is_target_in_global_variable_list:(c,s,n,p)=>(lists[one(n,'name').value]||[]).includes(e.resolve(one(n,'target').value,c,s,p)),
 is_target_in_variable_list:(c,s,n,p)=>(c.lists?.[one(n,'name').value]||[]).includes(e.resolve(one(n,'target').value,c,s,p)),
 any_in_list:(c,s,n,p)=>(c.lists?.[one(n,'variable').value]||[]).some(item=>
  e.check(n.children.filter(x=>x.key!=='variable'),item,{...s,prev:c},p)),
},onEffect(n,c,s,p){
 if(n.key==='switch'){
  const value=e.resolve(one(n,'trigger').value,c,s,p);
  const branch=n.children.find(x=>x.key!=='trigger'&&e.resolve(x.key,c,s,p)===value);
  if(branch)e.execute(branch.children,c,s,p);return true;
 }
 if(n.key==='create_character'){s[one(n,'save_scope_as').value]=character('label');return true;}
 if(n.key==='change_first_name'){
  if(n.value==='WJ_era_chronicle_frozen_era'){c.name=eraText(s.wj_era_record_sovereign);return true;}
  const owner=c.vars.wj_life_era_sovereign;
  c.name=owner.top_liege.primary_title.name+' · '+eraText(owner);return true;
 }
 if(n.key==='give_nickname')return true;
 if(n.key==='debug_log'){(s.debug||=[]).push(n.value);return true;}
 if(n.key==='make_unprunable'){assert.equal(c.is_alive,false,'Engine rejects unprunable on a living label');return true;}
 if(n.key==='death'){c.is_alive=false;return true;}
 if(n.key==='set_dead_character_variable'){
  assert(!c.is_alive);assert.equal(one(n,'years').value,'10000');
  c['dead_var:'+one(n,'name').value]=e.number(one(n,'value'),c,s,p);return true;
 }
 if(n.key==='set_global_variable'){
  globals[one(n,'name').value]=e.number(one(n,'value'),c,s,p);return true;
 }
 if(n.key==='add_to_global_variable_list'){
  const list=lists[one(n,'name').value]||=[];const item=e.resolve(one(n,'target').value,c,s,p);
  if(!list.includes(item))list.push(item);return true;
 }
 if(n.key==='clear_variable_list'){(c.lists||={})[n.value]=[];return true;}
 if(n.key==='add_to_variable_list'){
  const list=(c.lists||={})[one(n,'name').value]||=[];
  const value=e.resolve(one(n,'target').value,c,s,p);
  if(one(n,'name').value==='wj_era_page_years')assert(Number.isInteger(value));
  if(!list.includes(value))list.push(value);return true;
 }
 if(n.key==='while'){
  const count=e.number(one(n,'count'),c,s,p);
  for(let i=0;i<count&&e.check(one(n,'limit').children,c,s,p);i++)
   e.execute(n.children.filter(x=>!['limit','count'].includes(x.key)),c,s,p);
  return true;
 }
 if(n.key==='every_in_global_list'){iterate(lists[one(n,'variable').value]||[],n,c,s,p);return true;}
 if(n.key==='every_in_list'){iterate(c.lists?.[one(n,'variable').value]||[],n,c,s,p);return true;}
 if(n.key==='every_ruler'){iterate(rulers,n,c,s,p);return true;}
 if(n.key==='every_player'){iterate(players,n,c,s,p);return true;}
 if(n.key==='add_character_flag'){c.flags.push(n.value||one(n,'flag').value);return true;}
 if(['trigger_event','every_vassal_or_below'].includes(n.key))return true;
 if(n.key==='custom_tooltip'){
  (s.output||=[]).push({key:n.value,year:s.wj_era_row_year,name:s.wj_era_display_record?.name,
   eraName:s.wj_era_display_name?.name,
   sovereign:s.wj_era_display_sovereign,title:s.wj_era_display_title,
   start:[s.wj_era_row_start_month,s.wj_era_row_start_day],end:[s.wj_era_row_end_month,s.wj_era_row_end_day]});return true;
 }
 return false;
}});
const run=(name,c,s={})=>e.run(name,c,s);
const gui=(name,c,s={})=>e.execute(one(guis[name],'effect').children,c,s);
const records=()=>lists.wj_era_chronicle_records||[];
const pageYears=c=>Array.from({length:25},(_,i)=>c.vars['wj_era_year_'+(i+1)]).filter(y=>y>=1);
const project=y=>run('WJ_era_chronicle_project_year',character('viewer'),{wj_era_query_year:y}).output||[];
const rows=y=>project(y).filter(r=>['WJ_era_chronicle_record_first','WJ_era_chronicle_record_year'].includes(r.key));

const han=king('汉','初平'), other=king('晋','建元',7);
run('WJ_era_chronicle_initialize',character('rootless-fixture'));
assert.equal(globals.wj_era_chronicle_start_year,190);
assert.equal(records().length,2);
const historyFlags=[...lists.wj_era_history_xin,...lists.wj_era_history_han];
assert.equal(historyFlags.length,52);
assert.equal(new Set(historyFlags).size,52);
assert.equal(han.vars.SG_NianHao_data,1); // registration never resets the mechanism
run('WJ_era_chronicle_initialize',character('rootless-fixture'));
assert.equal(records().length,2);
assert.deepEqual(rows(190).map(r=>[r.name,r.year]),[['汉 · 初平',1],['晋 · 建元',7]]);
assert(!project(190).some(r=>r.key.includes('_hist_')));
// Immediately after startup, all AD 1..190 years are reachable, not only new gameplay records.
const openingViewer=character('opening-viewer'), openingYears=[];
gui('WJ_era_chronicle_open',openingViewer);
assert.equal(openingViewer.vars.wj_era_page_count,8);
for(let page=0;page<8;page++){
 openingYears.push(...pageYears(openingViewer));
 if(page<7)gui('WJ_era_chronicle_turn',openingViewer,{wj_era_direction:1});
}
assert.deepEqual(openingYears,Array.from({length:190},(_,i)=>190-i));
for(const year of openingYears){
 const entry=project(year);
 if(year<=8||year===24)assert(entry.some(r=>r.key==='WJ_era_chronicle_empty_year'));
 else if(year<190)assert(entry.some(r=>r.key.includes('_hist_')),'missing historical year '+year);
 else assert(entry.some(r=>r.name==='汉 · 初平'&&r.year===1));
}
assert(project(9).some(r=>r.key==='WJ_era_chronicle_hist_xin_shijian_first'));
assert(project(23).some(r=>r.key==='WJ_era_chronicle_hist_xin_dihuang'&&r.year===4));
assert(project(184).some(r=>r.key==='WJ_era_chronicle_hist_guanghe'&&r.year===7));
// Exercise the same flag model / visibility / column effects used by the native window.
const historyRows=y=>historyFlags.filter(flag=>e.check(one(guis.WJ_era_chronicle_history_row_shown,'is_shown').children,
 openingViewer,{wj_era_query_year:y,wj_era_history_segment:flag}));
const historyColumn=(y,flag,col)=>run('WJ_era_chronicle_history_column',openingViewer,
 {wj_era_query_year:y,wj_era_history_segment:flag,wj_era_column:col}).output[0];
assert.equal(historyRows(1).length,0);assert.equal(historyRows(24).length,0);
assert.equal(historyRows(190).length,0); // actual game-start records take over
assert.equal(historyRows(57).length,2);
assert.deepEqual(historyRows(57).map(flag=>historyColumn(57,flag,2).sovereign.name),['liu_xiu','liu_yang']);
assert(historyRows(57).every(flag=>historyColumn(57,flag,1).year===2));
assert.deepEqual(historyColumn(57,historyRows(57)[0],3).end,[3,29]);
assert.equal(historyColumn(57,historyRows(57)[1],3).key,'WJ_era_chronicle_history_from');
assert.equal(historyRows(106).length,2);assert.equal(historyRows(125).length,3);
assert.equal(historyRows(189).length,5);
for(const year of openingYears.filter(y=>y<190&&y>8&&y!==24)){
 assert(historyRows(year).length,'missing native history row '+year);
 for(const flag of historyRows(year))for(const col of [1,2,3]){
  const row=historyColumn(year,flag,col);assert(row&&row.year>=1);
  assert(row.sovereign,'missing actual historical character '+flag);
 }
}

// Freeze custom text and the country name. A later rename must not rewrite the old record.
han.primary_title.name='改名国';han.era='手写年号';
assert.equal(records()[0].name,'汉 · 初平');
date={year:194,month:6,day:1};
run('WJ_era_select_prepare',han);
run('GaiYuan_effect',han);
assert.equal(records().length,3);assert.equal(records()[0]['dead_var:wj_era_end_year'],194);
assert.equal(records()[0]['dead_var:wj_era_end_month'],6);
assert.equal(records()[1]['dead_var:wj_era_end_year'],undefined);
run('GaiYuan_effect',han);assert.equal(records().length,3);
assert.deepEqual(rows(194).map(r=>r.year),[5,11,1]);
assert.deepEqual(rows(195).map(r=>r.year),[12,2]);
const closed=project(194).find(r=>r.key==='WJ_era_chronicle_period_closed');
assert.deepEqual(closed.end,[6,1]); // explicitly worded exclusive end; no invented 365-day conversion

// A failed/rejected proclamation produces no records.
han.flags.push('wj_era_name_chosen','nianhao_off');
run('GaiYuan_effect',han);assert.equal(records().length,3);
han.flags=han.flags.filter(f=>f!=='wj_era_name_chosen');

// One court/era may have several sovereigns: inherited text/year continue without a proclamation.
date={year:195,month:1,day:1};han.is_alive=false;
const successor=character('successor');successor.top_liege=successor;
successor.primary_title=han.primary_title;successor.primary_title.holder=successor;rulers.push(successor);
han.vars={}; // native death clears living variables; continuation must read the stored dead record
const titleGain=c=>{
 const s={root:c,title:c.primary_title};
 if(e.check(one(actions.WJ_era_chronicle_title_transfer,'trigger').children,c,s))
  e.execute(one(actions.WJ_era_chronicle_title_transfer,'effect').children,c,s);
};
titleGain(successor);
assert.equal(records()[2]['dead_var:wj_era_end_year'],195);
assert.equal(rows(195).length,2); // first sovereign ended Jan 1; successor now owns its continuation
assert.equal(successor.vars.SG_NianHao_data,2);
assert.equal(successor.vars.wj_era_inherited_name.name,'手写年号');
assert.equal(records()[3]['dead_var:wj_era_sovereign'],successor);
assert.equal(records()[3]['dead_var:wj_era_name_label'],records()[2]['dead_var:wj_era_name_label']);
assert(!successor.flags.includes('wj_era_name_chosen'));
assert(!successor.flags.includes('gaiyuan_flag')); // no forced choice, reset or cooldown side effect
assert.equal(rows(194).length,3);
const beforeDuplicate=records().length;titleGain(successor);assert.equal(records().length,beforeDuplicate);
date={year:195,month:7,day:1};
const next=character('next sovereign');next.top_liege=next;next.primary_title=successor.primary_title;
next.primary_title.holder=next;successor.is_alive=false;successor.vars={};rulers.push(next);titleGain(next);
const sameEraRows=rows(195).filter(r=>r.title===next.primary_title);
assert.deepEqual(sameEraRows.map(r=>r.sovereign),[successor,next]);
assert(sameEraRows.every(r=>r.year===2));
assert.equal(next.vars.SG_NianHao_data,2);
assert(rows(195).some(r=>r.title===other.primary_title&&r.year===12)); // another independent court remains present
const thirdCourt=king('改名国','另一个年号',4);run('WJ_era_chronicle_record',thirdCourt);
assert.equal(new Set(rows(195).map(r=>r.title)).size,3); // same country label does not merge distinct titles
assert.equal(lists.wj_era_chronicle_courts.length,3);
assert.equal(next.primary_title.lists.wj_era_title_records.length,4);
assert(other.primary_title.lists.wj_era_title_records.includes(records()[1]));
// A same-day real succession is shown explicitly instead of dropping the short-lived sovereign.
const fourth=character('same-day sovereign');fourth.top_liege=fourth;fourth.primary_title=next.primary_title;
fourth.primary_title.holder=fourth;next.is_alive=false;next.vars={};rulers.push(fourth);titleGain(fourth);
assert(rows(195).some(r=>r.sovereign===next));
assert(project(195).some(r=>r.key==='WJ_era_chronicle_period_same_day'&&r.sovereign===next));
const column=(record,col)=>run('WJ_era_chronicle_column',record,{wj_era_query_year:195,wj_era_column:col}).output[0];
assert.equal(column(records()[3],1).eraName,'手写年号');
assert.equal(column(records()[3],1).year,2);
assert.equal(column(records()[3],2).sovereign,successor); // dead ruler, not today's title holder
assert.deepEqual(column(records()[3],3).end,[7,1]);
const sameDayRecord=records().find(r=>r['dead_var:wj_era_sovereign']===next);
assert.equal(column(sameDayRecord,3).key,'WJ_era_chronicle_period_same_day');
assert.equal(column(records().at(-1),3).key,'WJ_era_chronicle_column_now');
assert(e.check(one(guis.WJ_era_chronicle_court_shown,'is_shown').children,{},
 {wj_era_query_year:195,wj_era_display_title:fourth.primary_title}));
assert(!e.check(one(guis.WJ_era_chronicle_record_shown,'is_shown').children,records()[3],
 {wj_era_query_year:195,wj_era_display_title:other.primary_title}));
const countBeforeReindex=records().length;
const indexBefore=structuredClone(lists.wj_era_chronicle_courts);
gui('WJ_era_chronicle_open',openingViewer);gui('WJ_era_chronicle_open',openingViewer);
assert.equal(records().length,countBeforeReindex);
assert.equal(lists.wj_era_chronicle_courts.length,3);
assert.equal(fourth.primary_title.lists.wj_era_title_records.length,5);
assert.equal(indexBefore.length,lists.wj_era_chronicle_courts.length);

// Historical same-year changes, the restored Zhongping 6, actual initial year, and no future history.
assert(project(153).some(r=>r.key==='WJ_era_chronicle_hist_yuanjia'&&r.year===3));
assert(project(153).some(r=>r.key==='WJ_era_chronicle_hist_yongxing_first'&&r.year===1));
assert(project(189).some(r=>r.key==='WJ_era_chronicle_hist_zhongping_return'&&r.year===6));
assert.equal(project(189).filter(r=>r.key.includes('_hist_')).length,5);
assert(project(1).some(r=>r.key==='WJ_era_chronicle_empty_year'));
assert(project(24).some(r=>r.key==='WJ_era_chronicle_empty_year'));
assert(!project(196).some(r=>r.key.includes('_hist_')));

const p1=character('player1'),p2=character('player2');players.push(p1,p2);
gui('WJ_era_chronicle_open',p1);gui('WJ_era_chronicle_open',p2);
const p2Rows=p2.lists.wj_era_records_1.slice();
assert.deepEqual(pageYears(p1),Array.from({length:25},(_,i)=>195-i));
assert.equal(p1.vars.wj_era_page_count,8);
gui('WJ_era_chronicle_turn',p1,{wj_era_direction:1});
assert.deepEqual(pageYears(p1),Array.from({length:25},(_,i)=>170-i));
assert.equal(p2.vars.wj_era_year_1,195);
assert.deepEqual(p2.lists.wj_era_records_1,p2Rows);
gui('WJ_era_chronicle_first',p1);
assert.deepEqual(pageYears(p1),Array.from({length:20},(_,i)=>20-i));
assert.equal(p1.vars.wj_era_page_low,1);
assert(!e.check(one(guis.WJ_era_chronicle_turn,'is_valid').children,p1,{wj_era_direction:1}));
gui('WJ_era_chronicle_now',p1);
assert.equal(p1.vars.wj_era_page,0);
assert(!e.check(one(guis.WJ_era_chronicle_turn,'is_valid').children,p1,{wj_era_direction:-1}));
for(const year of [1,2,24,25,26,49,50,51,190,192,195,196,197,999,1000]){
 date.year=year;gui('WJ_era_chronicle_first',p1);
 assert.equal(p1.vars.wj_era_page_count,Math.ceil(year/25));
 assert.equal(p1.vars.wj_era_page_low,1);
 assert(p1.vars.wj_era_year_1>=1&&p1.vars.wj_era_year_1<=25);
 assert.equal(pageYears(p1).at(-1),1);
 assert(pageYears(p1).length<=25);
}
date.year=196;gui('WJ_era_chronicle_now',p1);
assert.deepEqual(pageYears(p1),Array.from({length:25},(_,i)=>196-i));
gui('WJ_era_chronicle_close_gui',p1);
assert(!p1.vars.wj_era_chronicle_open);assert(p2.vars.wj_era_chronicle_open);
assert(e.check(one(guis.WJ_era_chronicle_visible,'is_shown').children,p2,{hd_hud_player:p2}));
assert(!e.check(one(guis.WJ_era_chronicle_visible,'is_shown').children,{},{}));

// Actual source/GUI registration and text keys; structural checks do not prove engine pixels.
const ui=read('gui/WJ_tianjia_era_hud.gui');
const normalized=ui.replace(/\b(blockoverride|block)\s+"([^"]+)"\s*\{/g,'$1_$2 = {')
 .replace(/\btypes\s+(\w+)\s*\{/g,'types_$1 = {')
 .replace(/\btype\s+(\w+)\s*=\s*\w+\s*\{/g,'type_$1 = {');
const uiTree=parse(normalized);
const walk=nodes=>nodes.flatMap(n=>[n,...walk(n.children||[])]);
const widgets=walk(uiTree.children);
const guiValue=n=>n.value.startsWith('"')?JSON.parse(n.value):n.value;
// 2026-12-02 native failure: End returns TopScope, but it is a Function, not a
// Promote. A datacontext only accepts the latter; return type alone is insufficient.
const assertPromotedContext=value=>assert(!/\.End\]$/.test(value),'Function used as datacontext: '+value);
for(const n of widgets.filter(n=>n.key==='datacontext'))assertPromotedContext(guiValue(n));
for(const n of widgets.filter(n=>n.key==='datacontext'&&n.value.includes('.AddScope(')))
 assert(!/\bTopScope\./.test(guiValue(n)),'Native datacontext cannot read and write TopScope');
assert.throws(()=>assertPromotedContext("[GuiScope.SetRoot(GetPlayer.MakeScope).AddScope('wj_era_query_year', MakeScopeValue(Scope.GetValue)).End]"));
for(const n of widgets.filter(n=>n.key==='coa_title_tiny')){
 assert(!n.children.some(c=>c.key.startsWith('margin')),'Native button_group cannot receive layout margins');
}
for(const n of widgets.filter(n=>n.key==='vbox'&&n.children.some(c=>c.key==='datamodel'))){
 assert.equal(one(n,'ignoreinvisible').value,'yes','Hidden model rows must not reserve card height');
 assert.equal(one(n,'layoutpolicy_vertical').value,'shrinking','Model content must fit its visible children');
}
// Native GUI expressions are checked separately from CK3 braces.
for(const n of widgets.filter(n=>n.value?.startsWith('"['))) {
 const expr=guiValue(n).slice(1,-1);
 assert.doesNotThrow(()=>Function('return ('+expr+');'),n.key+': '+expr);
}
const types=Object.fromEntries(widgets.filter(n=>n.key.startsWith('type_')).map(n=>[n.key.slice(5),n]));
const parents=Object.fromEntries([...ui.matchAll(/type (\w+) = (\w+) \{/g)].map(m=>[m[1],m[2]]));
const inheritedBlocks=name=>!types[name]?[]:[...walk(types[name].children).filter(n=>n.key.startsWith('block_')).map(n=>n.key.slice(6)),...inheritedBlocks(parents[name])];
for(const [name,node] of Object.entries(types))for(const n of node.children.filter(n=>n.key.startsWith('blockoverride_')))
 assert(inheritedBlocks(parents[name]).includes(n.key.slice(14)),'Unknown inherited block '+name+' '+n.key);
function block(name,label,key){
 const definition=types[name];assert(definition,name);
 const found=walk(definition.children).find(n=>n.key==='blockoverride_'+label)||walk(definition.children).find(n=>n.key==='block_'+label);
 if(found)return one(found,key);
 return block(parents[name],label,key);
}
function direct(name,key){const d=types[name].children.find(n=>n.key===key);return d||direct(parents[name],key);}
assert(!ui.includes('TopScope.'),'No temporary TopScope is used as card data');
assert(!/datamodel = "\[GetGlobalList/.test(ui));
assert.equal((ui.match(/name = "era_year_card_\d+"/g)||[]).length,25);
assert.equal((ui.match(/scrollbox =/g)||[]).length,1);
assert(!one(guis.WJ_era_chronicle_open,'effect').children.some(n=>n.key==='WJ_era_chronicle_reindex'));
const raw=v=>v?.nativeScope?v.raw:v;
function scope(c,terminal='Function'){
 return {nativeScope:true,raw:c,terminal,Var:name=>scope(c?.vars?.[name],'Promote'),
  get GetValue(){return Number(c??0);},get Char(){return person(c);},get Title(){return title(c);},
  get GetFlagKey(){return String(c).replace(/^flag:/,'');},GetList:name=>c?.lists?.[name]||[]};
}
const person=c=>({MakeScope:scope(c)}),title=c=>({MakeScope:scope(c),GetNameNoTier:c?.name});
const fixed=v=>typeof v==='string'?Number(v.replace(/^\(CFixedPoint\)/,'')):v;
const ids=defs('common/script_values/WJ_tianjia_era_values.txt');
function queryContext(root,scopes={}){
 return {root,scopes,SetRoot:r=>queryContext(raw(r),scopes),
  AddScope:(key,v)=>{assert(v?.nativeScope&&v.terminal==='Function','Promote used as argument '+key);return queryContext(root,{...scopes,[key]:raw(v)});},
  get End(){return {root,scopes:{...scopes}};},
  GetScriptValueBreakdown:key=>{assert(ids[key],'Missing actual constant '+key);return {GetFixedPointValue:e.number(ids[key],root,scopes)};}
 };
}
const env={GetPlayer:person(openingViewer),GuiScope:queryContext(openingViewer),Concatenate:(a,b)=>a+b,
 MakeScopeValue:v=>scope(fixed(v)),MakeScopeFlag:v=>scope('flag:'+v),
 Not:v=>!v,And:(a,b)=>a&&b,IsDataModelEmpty:a=>a.length===0,
 GreaterThanOrEqualTo_CFixedPoint:(a,b)=>fixed(a)>=fixed(b),
 GetScriptedGui:name=>({IsShown:q=>e.check(one(guis[name],'is_shown').children,q.root||openingViewer,{...q.scopes}),
  BuildTooltip:q=>{const ss={...q.scopes};e.execute(one(one(guis[name],'effect'),'show_as_tooltip').children,q.root||openingViewer,ss);return ss.output||[];}})};
const binding=(node,extra={})=>{const vv={...env,...extra};return Function(...Object.keys(vv),'return ('+guiValue(node).slice(1,-1)+');')(...Object.values(vv));};
assert.throws(()=>queryContext(openingViewer).AddScope('bad',scope(openingViewer).Var('wj_era_year_1')),/Promote used/);
for(const y of [190,189,57,1,195]){
 date.year=y;gui('WJ_era_chronicle_now',openingViewer);
 for(let slot=1;slot<=25;slot++){
  const year=y-slot+1;
  assert.equal(binding(block('WJ_era_year_'+slot,'year_visible','visible')),year>=1);
  const heading=guiValue(block('WJ_era_year_'+slot,'year_heading','text'));
  assert.equal(heading,'WJ_era_chronicle_card_heading_'+slot);
  assert(read('localization/simp_chinese/mechanisms/WJ_tianjia_era_l_simp_chinese.yml').includes(heading+':0 "公元[GetPlayer.MakeScope.Var(\'wj_era_year_'+slot+'\').GetValue|0]年"'));
  assert.deepEqual(binding(block('WJ_era_year_'+slot,'court_model','datamodel')),openingViewer.lists['wj_era_courts_'+slot]);
  for(const prefix of ['live','history']){
   for(const [name,field] of [['era','era_text'],['holder','holder_text'],['holder','period_text']])
    assert(guiValue(block('WJ_era_'+prefix+'_'+name+'_'+slot,field,'text')).includes("Var('wj_era_year_"+slot+"').GetValue"),'A column reads another card year');
  }
 }
 const recordsHere=openingViewer.lists.wj_era_records_1,groups=[];
 for(const court of binding(block('WJ_era_year_1','court_model','datamodel'))){
  const tv={Title:title(court)};
  for(const first of binding(block('WJ_era_live_court_1','era_model','datamodel'),tv)){
   const cv={...tv,Character:person(first),Scope:scope(first)};
   if(!binding(direct('WJ_era_live_era_1','visible'),cv))continue;
   const name=binding(block('WJ_era_live_era_1','era_text','text'),cv)[0];assert(name?.eraName&&name.year>=1);
   const holders=[];
   for(const record of binding(block('WJ_era_live_era_1','holder_model','datamodel'),cv)){
    const rv={...cv,Scope:scope(record)};
    if(!binding(direct('WJ_era_live_holder_1','visible'),rv))continue;
    const person=binding(block('WJ_era_live_holder_1','holder_text','text'),rv)[0];
    const period=binding(block('WJ_era_live_holder_1','period_text','text'),rv)[0];
    assert.equal(person.sovereign,record['dead_var:wj_era_sovereign']);assert(period?.key);holders.push(record);
   }
   assert(holders.length);groups.push({court,name,holders});
  }
 }
 assert.equal(groups.flatMap(g=>g.holders).length,recordsHere.length);
 let historyCount=0;
 for(const era of [...openingViewer.lists.wj_era_xin_1,...openingViewer.lists.wj_era_han_1]){
  const id=binding(direct('WJ_era_history_era_1','datacontext'),{Scope:scope(era)});
  assert(id.GetFixedPointValue>=1&&id.GetFixedPointValue<=43);
  const ev={ValueBreakdown:id};
  const label=binding(block('WJ_era_history_era_1','era_text','text'),ev)[0];assert(label?.year>=1);
  const holders=[];
  for(const flag of binding(block('WJ_era_history_era_1','holder_model','datamodel'),ev)){
   const rv={...ev,Scope:scope(flag)};
   if(!binding(direct('WJ_era_history_holder_1','visible'),rv))continue;
   const person=binding(block('WJ_era_history_holder_1','holder_text','text'),rv)[0];
   const period=binding(block('WJ_era_history_holder_1','period_text','text'),rv)[0];
   assert(person.sovereign);assert(period?.key);holders.push(person.sovereign.name);historyCount++;
  }
  assert(holders.length);if(y===57)assert.deepEqual(holders,['liu_xiu','liu_yang']);
 }
 assert.equal(historyCount,openingViewer.lists.wj_era_history_1.length);
 if(y===190){assert.equal(groups.length,2);assert.equal(historyCount,0);}
 if(y===189)assert.equal(historyCount,5);
 if(y===57){assert.equal(openingViewer.lists.wj_era_han_1.length,1);assert.equal(historyCount,2);}
 if(y===1){assert.equal(groups.length,0);assert.equal(historyCount,0);}
 if(y===195){assert.equal(groups.length,3);assert(groups.some(g=>g.holders.length===3));}
}
const closedYear=p1.vars.wj_era_year_1;date={year:197,month:8,day:9};
const newCourt=king('后起朝廷','新元');run('WJ_era_chronicle_record',newCourt);
assert.equal(p1.vars.wj_era_year_1,closedYear);assert.equal(p2.vars.wj_era_year_1,197);
assert(p2.lists.wj_era_courts_1.includes(newCourt.primary_title));
assert(!p2.lists.wj_era_courts_2.includes(newCourt.primary_title));
date.month=10;date.day=2;run('WJ_era_select_prepare',newCourt);run('GaiYuan_effect',newCourt);
const repeated=p2.lists.wj_era_eras_1.filter(r=>r['dead_var:wj_era_title']===newCourt.primary_title);
assert.equal(repeated.length,2);assert.notEqual(repeated[0]['dead_var:wj_era_name_label'],repeated[1]['dead_var:wj_era_name_label']);
assert.match(read('gui/scripted_widgets/WJ_tianjia_era_hud.txt'),/gui\/WJ_tianjia_era_hud.gui = WJ_era_chronicle_window/);
// Every old forced/setup setter also reaches the one registrar, not only player/AI GaiYuan.
for(const name of require('node:fs').readdirSync(require('node:path').join(__dirname,'../common/scripted_effects')).filter(n=>n.startsWith('zz_hd_'))){
 const text=read('common/scripted_effects/'+name);
 if(!text.includes('set_variable = data_nianhao_to_SG'))continue;
 for(const n of parse(text).children){
  const source=text.slice(n.start,n.end);
  if(source.includes('set_variable = data_nianhao_to_SG'))assert.match(source,/add_character_flag = SanGong_NianHao_flag\s+WJ_era_chronicle_record = yes/,name+' '+n.key);
 }
}
const loc=read('localization/simp_chinese/mechanisms/WJ_tianjia_era_l_simp_chinese.yml');
const keys=[...loc.matchAll(/^\s+(WJ_era_chronicle_[\w]+):\d/gm)].map(m=>m[1]);
assert.equal(keys.length,new Set(keys).size);
for(const key of ui.match(/\bWJ_era_chronicle_(?:title|hint|range|pages|year|year_unit|ad|first|now|prev|next|open_tt)\b/g)||[])
 assert(keys.includes(key),key);
assert.match(loc,/WJ_era_chronicle_frozen_name:0 "\[SCOPE.sC\('wj_life_era_sovereign'\).GetTopLiege.GetPrimaryTitle.GetBaseNameNoTierNoTooltip\] · \[SCOPE.sC\('wj_life_era_sovereign'\).Custom\('SanGong_NianHao'\)\]"/);
assert(!loc.includes('[scope:wj_era_')&&!loc.includes('[scope:wj_life_era_sovereign'));
assert.match(loc,/\[SCOPE.GetValue\('wj_era_row_year'\)\|0\]/);
for(let i=1;i<=25;i++)assert(loc.includes('WJ_era_chronicle_card_year_'+i+':0 "[GetPlayer.MakeScope.Var(\'wj_era_year_'+i+'\').GetValue|0]"'));
const nativeTypes=read('C:/Users/Lenovo/Documents/Paradox Interactive/Crusader Kings III/logs/data_types/data_types_script.txt');
assert.match(nativeTypes,/Scope.Var\( Arg0 \)\r?\nDefinition type: Promote\r?\nReturn type: Scope/);
assert(!/Scope.Var\( Arg0 \)\r?\nDefinition type: Function/.test(nativeTypes));
for(const member of ['AddScope','SetRoot'])assert.match(nativeTypes,new RegExp('TopScope\\.'+member+'\\([^\\n]*\\)\\r?\\nDefinition type: Promote\\r?\\nReturn type: TopScope'));
assert.match(nativeTypes,/TopScope.GetFlagName\( Arg0 \)\r?\nDefinition type: Function\r?\nReturn type: CString/);
assert.match(nativeTypes,/MakeScopeValue\( Arg0 \)[\s\S]{0,90}Return type: Scope/);
assert.match(nativeTypes,/Scope.GetValue\r?\nDefinition type: Function\r?\nReturn type: CFixedPoint/);
assert.match(nativeTypes,/TopScope.sC\( Arg0 \)[\s\S]{0,90}Return type: Character/);
assert.match(nativeTypes,/TopScope.AddScope\( Arg0, Arg1 \)\r?\nDefinition type: Promote\r?\nReturn type: TopScope/);
assert.match(nativeTypes,/TopScope.End\r?\nDefinition type: Function\r?\nReturn type: TopScope/);
const nativeNames=read('C:/Users/Lenovo/Documents/Paradox Interactive/Crusader Kings III/logs/data_types/data_types_uncategorized.txt');
assert.match(nativeNames,/Character.GetFirstNameBase\r?\nDefinition type: Function\r?\nReturn type: CString/);
assert.match(loc,/wj_era_display_name'\).GetFirstNameBase/);
assert(!/wj_era_(?:display_name|inherited_name)[^\n]*GetFirstNameNoTooltip/.test(loc));
for(const label of ['wj_life_era_label','wj_era_name_label'])assert.match(read('common/scripted_effects/WJ_tianjia_era_effects.txt'),new RegExp('create_character = \\{[^\\n]*dynasty = none[^\\n]*save_scope_as = '+label));
console.log('PASS era chronicle: direct 25 saved years, page-only lists, native argument contract, history constant IDs, grouped holders and per-player refresh. native_render=NOT_RUN');

{
// The approved compact date uses native toolbar / pause controls, not a floating second HUD.
const hud=read('gui/hud.gui');
const hudTree=parse(hud.replace(/\b(blockoverride|block)\s+"([^"]+)"\s*\{/g,'$1_$2 = {')
 .replace(/\btypes\s+(\w+)\s*\{/g,'types_$1 = {')
 .replace(/\btype\s+(\w+)\s*=\s*\w+\s*\{/g,'type_$1 = {')
 .replace(/\btemplate\s+(\w+)\s*\{/g,'template_$1 = {'));
const hudWidgets=walk(hudTree.children);
const namedHud=name=>hudWidgets.find(n=>n.children?.some(c=>c.key==='name'&&guiValue(c)===name));
const query=namedHud('WJ_era_hud_query'), pause=namedHud('play_pause_button_tutorial_uses_this');
assert.equal(query.key,'button');
assert(!query.children.some(n=>n.key==='texture'),'no inherited opaque blank tile');
assert.equal(one(namedHud('timeline_widget'),'size').children.map(n=>n.key).join(' '),'721 65');
assert.match(guiValue(one(query,'onclick')),/WJ_era_chronicle_open/);
assert(!walk(query.children).some(n=>n.key==='onclick'&&guiValue(n).includes('OnPause')));
assert(hudWidgets.some(n=>n.children?.includes(query)&&n.children.includes(pause)),'query and pause must be siblings');
assert.equal(guiValue(one(pause,'tooltip')),'WJ_era_hud_date_tooltip');
assert.equal(guiValue(one(pause,'onclick')),'[OnPause]');
for(const [name,size,min] of [['WJ_era_hud_prefix',16,13],['WJ_era_hud_suffix',16,13],['WJ_era_hud_year',14,12]]) {
 const n=namedHud(name); assert.equal(Number(one(n,'fontsize').value),size); assert.equal(Number(one(n,'fontsize_min').value),min);
}
assert(!ui.includes('SanGong_NianHao_button'));
assert(!read('gui/scripted_widgets/WJ_tianjia_era_hud.txt').includes('SanGong_NianHao_button'));
const calendarLoc=read('localization/simp_chinese/mechanisms/WJ_era_calendar_l_simp_chinese.yml');
assert.match(calendarLoc,/WJ_era_hud_year:0 "\[GetCurrentDate.GetYear\]"/);
assert.match(calendarLoc,/WJ_era_hud_player_date:0 "\$WJ_era_hud_prefix\$\$WJ_era_hud_suffix\$"/);
assert.match(calendarLoc,/WJ_era_hud_suffix:0 .*Custom\('WJ_era_hud_month'\)\]月\[GetPlayer.Custom\('WJ_era_day'\)\]日/);
assert.match(calendarLoc,/WJ_era_hud_query_tt:0 "查看年号纪年表"/);
assert.match(calendarLoc,/WJ_era_hud_date_tooltip_with_era:0 .*\$SG_NIANHAO_GUI_Tootip\$.*\$CURRENT_DATE_TOOLTIP\$/);
const monthTexts=defs('common/customizable_localization/WJ_era_calendar.txt').WJ_era_hud_month.children.filter(n=>n.key==='text');
const savedMonth=date.month;
for(let month=1;month<=12;month++) {
 date.month=month;
 const selected=monthTexts.find(n=>!n.children.some(x=>x.key==='trigger')||e.check(one(n,'trigger').children,{},{}));
 assert.equal(one(selected,'localization_key').value,'WJ_era_hud_month_'+month);
 assert(calendarLoc.includes(' WJ_era_hud_month_'+month+':0 "'+['一','二','三','四','五','六','七','八','九','十','十一','十二'][month-1]+'"'));
}
date.month=savedMonth;
const yearTexts=defs('common/customizable_localization/WJ_era_calendar.txt').WJ_era_hud_regnal_year.children.filter(n=>n.key==='text');
const selectYear=c=>one(yearTexts.find(n=>!n.children.some(x=>x.key==='trigger')||e.check(one(n,'trigger').children,c,{})),'localization_key').value;
assert.equal(selectYear({vars:{SG_NianHao_data:1}}),'WJ_era_hud_year_one');
assert.equal(selectYear({vars:{SG_NianHao_data:3}}),'WJ_era_hud_year_number');
const switchDecision=defs('common/decisions/WJ_tianjia_era_decisions.txt').WJ_era_calendar_switch;
for(const player of [{is_ai:false},{is_ai:true}])for(const gate of ['is_shown','is_valid'])assert(!e.check(one(switchDecision,gate).children,player,{}));
const nativeCommon=read('C:/Users/Lenovo/Documents/Paradox Interactive/Crusader Kings III/logs/data_types/data_types_common.txt');
for(const getter of ['GetMonthOfYear','GetDayOfMonth','GetYear'])assert(nativeCommon.includes('Date.'+getter+'\n')||nativeCommon.includes('Date.'+getter+'\r\n'));
console.log('PASS compact HUD: independent flat query / pause, small year, Chinese month-day, year-one and Arabic regnal-year branches, merged native tooltip, switches hidden for player and AI. native_render=NOT_RUN');
}
