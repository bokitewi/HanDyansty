'use strict';
const assert = require('node:assert/strict');
const {read,parse,byName,one,runner} = require('./helpers/ck3_effect_harness');
const defs = p => byName(parse(read(p)));
const effects = {
 ...defs('common/scripted_effects/WJ_tianjia_era_effects.txt'),
 ...defs('common/scripted_effects/WJ_life_memory_effects.txt'),
};
const triggers = defs('common/scripted_triggers/WJ_tianjia_era_triggers.txt');
const guis = defs('common/scripted_guis/WJ_tianjia_era_guis.txt');
const actions = defs('common/on_action/WJ_tianjia_era_on_actions.txt');
const heightValues = defs('common/script_values/WJ_tianjia_era_values.txt');
const globals={}, lists={}, rulers=[], players=[];
const archive=[];
let date={year:190,month:1,day:1};
const character = name => ({vars:{},flags:[],is_alive:true,name,is_independent_ruler:true,
 highest_held_title_tier:5,governmentFlags:['government_is_celestial']});
const historyCharacters = Object.fromEntries([...read('common/scripted_effects/WJ_tianjia_era_effects.txt').matchAll(/PERSON = (\w+)/g)]
 .map(m=>['character:'+m[1],{...character(m[1]),is_alive:m[1]==='liu_xie'}]));
const historyEras=[...new Set([...read('common/scripted_effects/WJ_tianjia_era_effects.txt').matchAll(/ERA = (\w+)/g)].map(m=>m[1]))];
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
 ...Object.fromEntries(historyEras.map(key=>['global_var:wj_era_history_group_'+key,()=>globals['wj_era_history_group_'+key]])),
},primitives:{
 always:(_,__,n)=>n.value==='yes',
 government_has_flag:(c,_,n)=>c.governmentFlags.includes(n.value),
 has_cultural_pillar:(c,_,n)=>c.heritage===n.value,
 has_diarchy_type:(c,_,n)=>c.diarchy===n.value,
 WJ_ty_memorial_court:()=>true,
 WJ_ty_inner:()=>true,
 WJ_ty_actual_seat:(_,__,n)=>n.value==='yes',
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
 if(n.key==='hd_dc_select_record_keeper_effect'){s.hd_dc_keeper=rulers.find(x=>x.is_alive);return true;}
 if(n.key==='create_story'){
  assert(c.is_alive);const story={vars:{},owner:c,kind:'story'};
  s[one(n,'save_scope_as').value]=story;archive.push(story);return true;
 }
 if(n.key==='make_story_owner'){c.owner=e.resolve(n.value,c,s,p);return true;}
 if(n.key==='change_first_name'){
  if(n.value==='WJ_era_chronicle_frozen_era'){c.name=eraText(s.wj_era_record_sovereign);return true;}
  const owner=c.vars.wj_life_era_sovereign;
  c.name=owner.top_liege.primary_title.name+' · '+eraText(owner);return true;
 }
 if(n.key==='give_nickname')return true;
 if(n.key==='save_temporary_scope_as'){s[n.value]=c;return true;}
 if(n.key==='create_character_memory'){
  s.new_memory={kind:one(n,'type').value,vars:{},date:{...date}};
  (c.memories||=[]).push(s.new_memory);
  return true;
 }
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
 if(n.key==='trigger_event'){
  if(n.children?.some(x=>x.key==='on_action'))
   (s.queued ||= []).push([c,one(n,'on_action').value,one(n,'days').value]);
  return true;
 }
 if(n.key==='random_councillor'){
  const candidate=(c.councillors||[]).find(x=>e.check(one(n,'limit').children,x,s,p));
  if(candidate)e.execute(n.children.filter(x=>x.key!=='limit'),candidate,s,p);
  return true;
 }
 if(n.key==='set_diarchy_swing'){c.diarchy_swing=e.number(n,c,s,p);return true;}
 if(n.key==='every_vassal_or_below')return true;
 if(n.key==='custom_tooltip'){
  (s.output||=[]).push({key:n.value,year:s.wj_era_row_year,name:s.wj_era_display_record?.name,
   eraName:s.wj_era_display_name?.name, hanDate:s.wj_memory_han_date,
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
assert.equal(archive.length,43);assert(archive.every(s=>s.kind==='story'));
const historyFlags=[...lists.wj_era_history_xin,...lists.wj_era_history_han];
assert.equal(historyFlags.length,52);
assert.equal(new Set(historyFlags).size,52);
assert.equal(han.vars.SG_NianHao_data,1); // registration never resets the mechanism
run('WJ_era_chronicle_initialize',character('rootless-fixture'));
assert.equal(records().length,2);
assert.equal(archive.length,43,'Historical records are created once, not once per year/page');
assert.deepEqual(rows(190).map(r=>[r.name,r.year]),[['汉 · 初平',1],['晋 · 建元',7]]);
assert(!project(190).some(r=>r.key.includes('_hist_')));
const annualEraPulse=()=>e.execute(one(actions.SanGong_NianHao_add_action,'effect').children,null,{});
annualEraPulse();
assert.equal(han.vars.SG_NianHao_data,1,'The January pulse must not advance a freshly initialized era');
assert.equal(other.vars.SG_NianHao_data,7,'A bookmark can start with an already running era');
date={year:190,month:1,day:6};
annualEraPulse();
assert.equal(han.vars.SG_NianHao_data,1);
date={year:191,month:1,day:1};
const legacyRuler=king('旧存档','旧号',9);
annualEraPulse();
assert.equal(legacyRuler.vars.SG_NianHao_data,10,'An unregistered legacy era retains its old pulse');
rulers.pop();
annualEraPulse();
assert.deepEqual([han.vars.SG_NianHao_data,other.vars.SG_NianHao_data],[2,8]);
assert.deepEqual(rows(191).map(row=>row.year),[2,8]);
date={year:190,month:1,day:1};
annualEraPulse();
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
assert.equal(han.memories[0].kind,'wj_life_era_proclaimed');
assert.equal(records()[1]['dead_var:wj_era_end_year'],undefined);
run('GaiYuan_effect',han);assert.equal(records().length,3);
assert.equal(han.memories.length,1);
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
annualEraPulse();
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
assert(!ui.includes('ValueBreakdown'),'Historical identity must come from its persistent record');
assert(!ui.includes('GetFlagKey'),'Pass the raw flag name, as in native flag comparisons');
assert(!/datamodel = "\[GetGlobalList/.test(ui));
assert.equal((ui.match(/name = "era_year_card_\d+"/g)||[]).length,25);
assert.equal((ui.match(/scrollbox =/g)||[]).length,1);
assert(!/WJ_era_chronicle_(?:range|hint|history_tag|court_tier|column_(?:coa|court|era|holder|period))\b/.test(ui));
for(const mode of ['live','history'])for(const group of ['court','era','holder']){
 const row=types['WJ_era_'+mode+'_'+group+'_row'];
 for(const cell of row.children.filter(n=>n.key==='widget'||n.key==='vbox')){
  assert.equal(one(cell,'layoutpolicy_vertical').value,group==='holder'?'fixed':'expanding');
  for(const divider of cell.children.filter(n=>n.key==='icon'))
   assert.equal(one(divider,'widgetanchor').value,one(divider,'parentanchor').value);
 }
}
assert(!one(guis.WJ_era_chronicle_open,'effect').children.some(n=>n.key==='WJ_era_chronicle_reindex'));
const raw=v=>v?.nativeScope?v.raw:v;
function scope(c,terminal='Function'){
 return {nativeScope:true,raw:c,terminal,Var:name=>scope(c?.vars?.[name],'Promote'),
  get GetValue(){return Number(c??0);},get Char(){return person(c);},get Title(){return title(c);},
  get Story(){return {MakeScope:scope(c)};},
  get GetFlagName(){return String(c).replace(/^flag:/,'');},
  get GetFlagKey(){throw Error('Do not assume GetFlagKey is interchangeable with raw GetFlagName');},GetList:name=>c?.lists?.[name]||[]};
}
const person=c=>({MakeScope:scope(c)}),title=c=>({MakeScope:scope(c),GetNameNoTier:c?.name});
const fixed=v=>typeof v==='string'?Number(v.replace(/^\(CFixedPoint\)/,'')):v;
const float=v=>typeof v==='string'?Number(v.replace(/^\(float\)/,'')):v;
function queryContext(root,scopes={}){
 return {root,scopes,SetRoot:r=>queryContext(raw(r),scopes),
  AddScope:(key,v)=>{assert(v?.nativeScope&&v.terminal==='Function','Promote used as argument '+key);return queryContext(root,{...scopes,[key]:raw(v)});},
  get End(){return {root,scopes:{...scopes}};},
  ScriptValue:key=>{assert(heightValues[key],'Missing actual height '+key);return e.number(heightValues[key],root,scopes);}
 };
}
const env={GetPlayer:person(openingViewer),GuiScope:queryContext(openingViewer),Concatenate:(a,b)=>a+b,
 FixedPointToFloat:float, Multiply_float:(a,b)=>float(a)*float(b),
 FloatToCVector2f:(w,h)=>[float(w),float(h)],
 MakeScopeValue:v=>scope(fixed(v)),MakeScopeFlag:v=>scope('flag:'+v),
 Not:v=>!v,And:(a,b)=>a&&b,IsDataModelEmpty:a=>a.length===0,
 GreaterThanOrEqualTo_CFixedPoint:(a,b)=>fixed(a)>=fixed(b),
 GetScriptedGui:name=>({IsShown:q=>e.check(one(guis[name],'is_shown').children,q.root||openingViewer,{...q.scopes}),
  BuildTooltip:q=>{const ss={...q.scopes};e.execute(one(one(guis[name],'effect'),'show_as_tooltip').children,q.root||openingViewer,ss);return ss.output||[];}})};
const binding=(node,extra={})=>{const vv={...env,...extra};return Function(...Object.keys(vv),'return ('+guiValue(node).slice(1,-1)+');')(...Object.values(vv));};
// CK3 binds a dynamic size as a single CVector2f expression. A quoted
// height inside a literal size list is not a native dimension binding.
function rowHeight(name,extra={},label='row_size'){
 const size=block(name,label,'size');
 assert(!size.children,'Dynamic size must bind the complete vector: '+name);
 assert.match(guiValue(size),/^\[FloatToCVector2f\(/);
 const [width,height]=binding(size,extra);
 assert.equal(width,/^WJ_era_(?:live|history)_era_\d+$/.test(name)?600:846);
 assert(Number.isFinite(height)&&height>=0);
 return height;
}
assert.throws(()=>queryContext(openingViewer).AddScope('bad',scope(openingViewer).Var('wj_era_year_1')),/Promote used/);
for(const y of [191,190,189,57,1,195]){
 date.year=y;gui('WJ_era_chronicle_now',openingViewer);
 for(let slot=1;slot<=25;slot++){
  const year=y-slot+1;
  assert.equal(binding(block('WJ_era_year_'+slot,'year_visible','visible')),year>=1);
  const heading=guiValue(block('WJ_era_year_'+slot,'year_heading','text'));
  assert.equal(heading,'WJ_era_chronicle_card_heading_'+slot);
  assert(read('localization/simp_chinese/mechanisms/WJ_tianjia_era_l_simp_chinese.yml').includes(heading+':0 "公元[GetPlayer.MakeScope.Var(\'wj_era_year_'+slot+'\').GetValue|0]年"'));
  assert.deepEqual(binding(block('WJ_era_year_'+slot,'court_model','datamodel')),openingViewer.lists['wj_era_courts_'+slot]);
  const rows=openingViewer.lists['wj_era_records_'+slot].length+openingViewer.lists['wj_era_history_'+slot].length;
  assert.equal(rowHeight('WJ_era_year_'+slot),38+64*rows+(rows?0:48));
  assert.equal(rowHeight('WJ_era_year_'+slot,{},'live_body_size'),64*openingViewer.lists['wj_era_records_'+slot].length);
  assert.equal(rowHeight('WJ_era_history_court_'+slot),64*openingViewer.lists['wj_era_history_'+slot].length);
  for(const prefix of ['live','history']){
   for(const [name,field] of [['era','era_text'],['holder','holder_text'],['holder','period_text']])
    assert(guiValue(block('WJ_era_'+prefix+'_'+name+'_'+slot,field,'text')).includes("Var('wj_era_year_"+slot+"').GetValue"),'A column reads another card year');
  }
 }
 const recordsHere=openingViewer.lists.wj_era_records_1,groups=[];
 for(const court of binding(block('WJ_era_year_1','court_model','datamodel'))){
  const tv={Title:title(court)};
  assert.equal(rowHeight('WJ_era_live_court_1',tv),64*recordsHere.filter(r=>r['dead_var:wj_era_title']===court).length);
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
   assert(holders.length);assert.equal(rowHeight('WJ_era_live_era_1',cv),holders.length*64);groups.push({court,name,holders});
  }
 }
 assert.equal(groups.flatMap(g=>g.holders).length,recordsHere.length);
 let historyCount=0;
 for(const era of [...openingViewer.lists.wj_era_xin_1,...openingViewer.lists.wj_era_han_1]){
  assert.equal(era.kind,'story');
  const story=binding(direct('WJ_era_history_era_1','datacontext'),{Scope:scope(era)});
  const ev={Story:story};
  const label=binding(block('WJ_era_history_era_1','era_text','text'),ev)[0];assert(label?.year>=1);
  const holders=[];
  for(const flag of binding(block('WJ_era_history_era_1','holder_model','datamodel'),ev)){
   const rv={...ev,Scope:scope(flag)};
   if(!binding(direct('WJ_era_history_holder_1','visible'),rv))continue;
   const person=binding(block('WJ_era_history_holder_1','holder_text','text'),rv)[0];
   const period=binding(block('WJ_era_history_holder_1','period_text','text'),rv)[0];
   assert(person.sovereign);assert(period?.key);holders.push(person.sovereign.name);historyCount++;
  }
  assert(holders.length);assert.equal(rowHeight('WJ_era_history_era_1',ev),holders.length*64);
  if(y===57)assert.deepEqual(holders,['liu_xiu','liu_yang']);
 }
 assert.equal(historyCount,openingViewer.lists.wj_era_history_1.length);
 if(y===190){assert.equal(groups.length,2);assert.equal(historyCount,0);}
 if(y===189){
  assert.equal(historyCount,5);
  assert.equal(rowHeight('WJ_era_history_court_1'),320);
  assert.equal(rowHeight('WJ_era_year_1'),358);
 }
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
// Actual historical IDs already belong to h_china's history; never create substitutes.
const titleHistory=defs('history/titles/00_uuii_184_start.txt').h_china;
const titleHolders=new Set(walk(titleHistory.children).filter(n=>n.key==='holder').map(n=>n.value));
for(const id of Object.keys(historyCharacters))assert(titleHolders.has(id.slice(10)),'Historical person absent from h_china: '+id);
const zhongyuan=globals.wj_era_history_group_zhongyuan;
assert.equal(zhongyuan.vars.wj_era_actor_liu_xiu,historyCharacters['character:liu_xiu']);
assert.equal(zhongyuan.vars.wj_era_actor_liu_xiu.is_alive,false);
assert.equal(archive.length,43,'Opening, paging and succession do not recreate history storage');
const archiveTypes=defs('common/story_cycles/WJ_tianjia_era_history.txt');
assert.deepEqual(archiveTypes.WJ_era_history_group.children.map(n=>n.key),['visible','on_owner_death']);
const historicalIdentity=zhongyuan.vars.wj_era_history_key;
e.execute(one(archiveTypes.WJ_era_history_group,'on_owner_death').children,zhongyuan,{});
assert.equal(zhongyuan.vars.wj_era_history_key,historicalIdentity);
assert.equal(zhongyuan.vars.wj_era_actor_liu_xiu,historyCharacters['character:liu_xiu']);
assert(zhongyuan.owner.is_alive,'Only the neutral archive keeper changes');
for(const name of ['WJ_era_year_card','WJ_era_live_court_row','WJ_era_live_era_row','WJ_era_history_court_row','WJ_era_history_era_row'])
 assert.equal(one(types[name],'layoutpolicy_vertical').value,'fixed',name+' must not infer its row height');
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
console.log('PASS era chronicle: 25 direct years, persistent real historical actors including dead rulers, exact row/group heights, keeper lifecycle and per-player refresh. native_render=NOT_RUN');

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
assert.match(calendarLoc,/WJ_era_hud_suffix:0 "\[GetPlayer.GetTopLiege.Custom\('SanGong_NianHao_data'\)\]年/);
assert.match(calendarLoc,/WJ_era_hud_date_tooltip_with_era:0 "\$WJ_era_hud_player_date\$/);
const yearTexts=defs('common/customizable_localization/WJ_tianjia_era_names.txt').SanGong_NianHao_data.children.filter(n=>n.key==='text');
const yearLoc=read('localization/simp_chinese/custom_localization/WJ_names_l_simp_chinese.yml');
const dateRuler=character('date ruler');
dateRuler.top_liege=dateRuler;
for(const [year,label] of [[1,'元'],[2,'二'],[3,'三'],[4,'四'],[10,'十'],[21,'二十一'],[101,'百余']]) {
 dateRuler.vars.SG_NianHao_data=year;
 const selected=yearTexts.find(n=>e.check(one(n,'trigger').children,dateRuler,{}));
 assert(yearLoc.includes(' '+one(selected,'localization_key').value+':0 "'+label+'"'),String(year));
}
const switchDecision=defs('common/decisions/WJ_tianjia_era_decisions.txt').WJ_era_calendar_switch;
for(const player of [{is_ai:false},{is_ai:true}])for(const gate of ['is_shown','is_valid'])assert(!e.check(one(switchDecision,gate).children,player,{}));
const nativeCommon=read('C:/Users/Lenovo/Documents/Paradox Interactive/Crusader Kings III/logs/data_types/data_types_common.txt');
for(const getter of ['GetMonthOfYear','GetDayOfMonth','GetYear'])assert(nativeCommon.includes('Date.'+getter+'\n')||nativeCommon.includes('Date.'+getter+'\r\n'));
console.log('PASS compact HUD: independent flat query / pause, small year, Chinese regnal year and month-day, merged native tooltip, switches hidden for player and AI. native_render=NOT_RUN');
}

// Native list reads the memory's date, even when the court has since changed era.
{
 const first = han.primary_title.lists.wj_era_title_records[0];
 const second = {
  ...first,
  'dead_var:wj_era_name_label': {name:'建安'},
  'dead_var:wj_era_start_year': 190, 'dead_var:wj_era_start_month': 4, 'dead_var:wj_era_start_day': 3,
  'dead_var:wj_era_base_year': 1,
 };
 for (const field of ['year','month','day']) delete second['dead_var:wj_era_end_'+field];
 const title = {lists:{wj_era_title_records:[{
  ...first, 'dead_var:wj_era_end_year':190, 'dead_var:wj_era_end_month':4, 'dead_var:wj_era_end_day':3,
 }, second]}};
 const subject = {...character('memory owner'),culture:{heritage:'heritage_chinese'},is_landed:true,top_liege:{primary_title:title}};
 const liveRecords=lists.wj_era_chronicle_records;
 const reign=title.lists.wj_era_title_records;
 for (const segment of reign) segment['dead_var:wj_era_sovereign']=subject;
 lists.wj_era_chronicle_records=[...reign];
 const eraWords=read('localization/simp_chinese/custom_localization/WJ_names_l_simp_chinese.yml');
 const dayWords=read('localization/simp_chinese/mechanisms/WJ_era_calendar_l_simp_chinese.yml');
 const memoryText=read('localization/simp_chinese/replace/WJ_life_memory_overrides_l_simp_chinese.yml');
 const word=(source,key)=>{
  const match=source.match(new RegExp('^ '+key+':0 "([^"\\r\\n]*)"','m'));
  assert(match,key);
  return match[1];
 };
 const projectDate = (y,m,d,{owner=subject,format='prefix',vars={}}={}) => {
  const scopes = {wj_era_query_year:y,wj_memory_month:m,wj_memory_day:d,wj_memory_entry:{vars},wj_memory_date_format:'flag:'+format};
  const projection = one(one(guis.WJ_life_memory_dated_era,'effect'),'show_as_tooltip');
  e.execute(projection.children,owner,scopes);
  assert((scopes.output||[]).length<=1);
  const row=scopes.output?.[0];
  if(!row)return '';
  if(row.key==='WJ_life_memory_dated_gregorian')return word(memoryText,row.key)
   .replace("[SCOPE.GetValue('wj_era_query_year')|0]",y).replace("[SCOPE.GetValue('wj_memory_month')|0]",m).replace("[SCOPE.GetValue('wj_memory_day')|0]",d);
  const year=word(memoryText,'WJ_life_memory_dated_year')
   .replace(/\[AddTextIf\(.+?\)\]/,row.hanDate?'汉纪·':'')
   .replace("[SCOPE.sC('wj_era_display_name').GetFirstNameBase]",row.eraName)
   .replace("[WJMemoryEraYear(SCOPE.GetValue('wj_era_row_year'))]",word(eraWords,'SanGong_NianHao_data_'+(row.year>100?'other':row.year)));
  return word(memoryText,row.key).replace('$WJ_life_memory_dated_year$',year)
   .replace('$WJ_life_memory_dated_month_day$',word(memoryText,'WJ_life_memory_dated_month_day'))
   .replace(/\[Localize\(Concatenate\('SanGong_months_data_'.+?\)\]/,word(eraWords,'SanGong_months_data_'+m))
   .replace(/\[Localize\(Concatenate\('WJ_era_day_'.+?\)\]/,word(dayWords,'WJ_era_day_'+d));
 };
 assert.equal(projectDate(190,4,2),'初平元年，');
 assert.equal(projectDate(190,4,3),'建安元年，');
 assert.equal(projectDate(191,1,1),'建安二年，');
 assert.equal(projectDate(200,8,14,{format:'date'}),'建安十一年八月十四日');
 assert.equal(projectDate(200,12,8,{format:'column'}),'腊月初八日');
 assert.equal(projectDate(189,12,31,{format:'column'}),'189年12月31日');
 assert.equal(projectDate(212,5,11),'建安二十三年，');
 assert.equal(projectDate(189,12,31),'');
 assert.equal(projectDate(189,12,31,{format:'date'}),'189年12月31日');
 const snapshot={wj_life_era_label:{name:'宣威'},wj_life_era_year:4};
 assert.equal(projectDate(200,8,14,{format:'date',vars:snapshot}),'宣威四年八月十四日');
 assert.equal(projectDate(200,8,14,{format:'column',vars:snapshot}),'八月十四日');
 const oldStamp={wj_life_era_label:first,wj_life_era_year:2};
 assert.equal(projectDate(200,8,14,{vars:oldStamp}),'初平二年，');
 subject.is_alive=false;
 subject.is_landed=false;
 subject.governmentFlags=[];
 subject.top_liege=king('取代原廷的新主','无关年号');
 assert.equal(projectDate(200,8,14,{format:'date'}),'建安十一年八月十四日');
 delete subject.top_liege;
 assert.equal(projectDate(200,8,14,{format:'date'}),'建安十一年八月十四日');
 const noCourt={...character('late official'),governmentFlags:[],culture:{heritage:'heritage_chinese'},is_alive:false,'title:h_china':title};
 assert.equal(projectDate(191,1,1,{owner:noCourt}),'汉纪·建安二年，');
 assert.equal(projectDate(191,1,1,{owner:{...noCourt,culture:undefined},format:'date'}),'191年1月1日');
 // New entries hold the issuer's era and year even if the owner and court change.
 const issuer=king('故廷','宣威',4);
 issuer.is_landed=true;
 const owner={...character('courtier'),top_liege:issuer};
 const memory={vars:{}};
 run('WJ_life_stamp_court_era',owner,{new_memory:memory});
 assert.equal(projectDate(200,8,14,{owner,format:'date',vars:memory.vars}),'宣威四年八月十四日');
 const formerLabel=memory.vars.wj_life_era_label;
 issuer.era='新号';
 delete issuer.vars.wj_era_name_label;
 issuer.vars.SG_NianHao_data=1;
 run('WJ_life_stamp_court_era',owner,{new_memory:memory});
 assert.equal(memory.vars.wj_life_era_label,formerLabel);
 owner.top_liege=undefined;
 owner.governmentFlags=[];
 assert.equal(projectDate(200,8,14,{owner,format:'date',vars:memory.vars}),'宣威四年八月十四日');
 const hanIssuer=king('汉','承裕',7);
 const hanMemory={vars:{}};
 owner.culture={heritage:'heritage_chinese'};
 owner['title:h_china']={holder:hanIssuer};
 run('WJ_life_stamp_court_era',owner,{new_memory:hanMemory});
 delete owner['title:h_china'];
 assert.equal(projectDate(200,12,8,{owner,format:'prefix',vars:hanMemory.vars}),'汉纪·承裕七年，');
 lists.wj_era_chronicle_records=liveRecords;
 console.log('PASS fixed memory dates: actual labels survive court and sovereign loss; old reign recovered without the current title; fallback stays marked as Han dating.');
}

// The on-title-gain callback can run before the successor has installed the throne as primary.
{
 const depose=defs('common/scripted_effects/WJ_ty_official_matters_effects.txt').WJ_ty_depose_apply.children[0].children;
 const success=depose.find(n=>n.key==='if'&&n.children.some(x=>x.key==='set_primary_title_to')).children;
 const capture=depose.find(n=>n.key==='scope:wj_ab_old_emperor'&&n.children.some(x=>x.key==='save_scope_value_as'));
 const descendants=n=>[n,...(n.children||[]).flatMap(descendants)];
 const restore=descendants(defs('common/scripted_effects/WJ_fief_power_succession_effects.txt').WJ_fief_restore_seat)
  .find(n=>n.key==='if'&&n.children.some(x=>x.key==='save_scope_value_as'&&one(x,'name').value==='wj_restored_regency'));
 assert(!success.some(n=>descendants(n).some(x=>x.key==='set_diarchy_swing')));
 assert(depose.findIndex(n=>n.key==='WJ_era_capture_throne_handoff')<depose.findIndex(n=>descendants(n).some(x=>x.key==='WJ_qin_try_abdication')));
 assert(success.findIndex(n=>n.key==='WJ_era_finish_throne_handoff')>success.findIndex(n=>n.key==='set_primary_title_to'));
 const transfer=defs('common/scripted_effects/WJ_abdication_effects.txt').WJ_ab_transfer.children.find(n=>n.key==='else_if').children;
 assert(transfer.some(n=>n.key==='WJ_era_capture_throne_handoff'));
 assert(transfer.some(n=>n.children?.some(x=>x.key==='WJ_era_finish_throne_handoff')));
 const nameSelectors=defs('common/customizable_localization/WJ_tianjia_era_names.txt');
 const inheritedLine=loc.split('\n').find(line=>line.includes('WJ_era_chronicle_inherited_name:'));
 const source=/\[SCOPE\.sC\('([^']+)'\)\.GetFirstNameBase\]/.exec(inheritedLine);
 assert(source,'the inherited name cannot assume a Character data context');
 for(const [oldSwing,newSwing,aiActor] of [[0,20,'regent'],[64,84,'minister'],[85,100,'regent'],[97,100,'new'],[100,100,'independent']]){
  date={year:201,month:12,day:31};
  const era=oldSwing===97?'手写年号':'初平';
  const old=king('汉廷',era,6), title=old.primary_title;
  const fresh=id=>Object.assign(character(id),{is_ai:aiActor===id,is_imprisoned:false});
  const sovereign=fresh('new'), regent=fresh('regent'), minister=fresh('minister');
  const crown=aiActor==='independent'?{vars:{},holder:character('other sovereign')}:title;
  for(const c of [sovereign,regent,minister])c['title:h_china']=crown;
  Object.assign(old,{diarch:regent,diarchy_swing:oldSwing});
  Object.assign(sovereign,{diarch:regent,diarchy:'grand_secretariat',diarchy_swing:0,councillors:[minister]});
  const scopes={wj_ab_old_emperor:old,wj_ab_successor:sovereign,wj_ab_throne:title};
  title.vars.wj_ty_era_recent_emperor=old;
  if(oldSwing)run('WJ_era_chronicle_record',old); // also check a legacy era with no active record
  date={year:202,month:1,day:1};
  e.execute([capture],sovereign,scopes);
  run('WJ_era_capture_throne_handoff',sovereign,scopes);
  assert.equal(title.vars.wj_ty_era_recent_emperor,old);
  title.holder=sovereign;
  Object.assign(sovereign,{top_liege:sovereign,primary_title:{vars:{}}});
  const early={root:sovereign,title};
  const clearFormer=actions.WJ_ty_era_clear_former_emperor;
  if(e.check(one(clearFormer,'trigger').children,sovereign,early))
   e.execute(one(clearFormer,'effect').children,sovereign,early);
  if(e.check(one(actions.WJ_era_chronicle_title_transfer,'trigger').children,sovereign,early))
   e.execute(one(actions.WJ_era_chronicle_title_transfer,'effect').children,sovereign,early);
  Object.assign(sovereign,{primary_title:title,highest_held_title_tier:aiActor==='independent'?5:6});
  scopes.wj_fief_successor=regent;
  e.execute([restore],sovereign,scopes);
  assert.equal(sovereign.diarchy_swing,newSwing);
  run('WJ_era_finish_throne_handoff',sovereign,scopes);
  for(const id of ['SanGong_NianHao','SanGong_NianHao_tt']){
   const branch=nameSelectors[id].children.find(row=>row.key==='text');
   assert.equal(one(branch,'localization_key').value,'WJ_era_chronicle_inherited_name');
   const textScopes={};
   e.execute(one(branch,'setup_scope').children,sovereign,textScopes);
   assert(e.check(one(branch,'trigger').children,sovereign,textScopes));
   assert.equal(textScopes[source[1]]?.name,era,'render the actual stored title or custom era name');
   const noEra=character('sovereign with no inherited name'), emptyScopes={};
   e.execute(one(branch,'setup_scope').children,noEra,emptyScopes);
   assert(!e.check(one(branch,'trigger').children,noEra,emptyScopes));
  }
  assert.equal(sovereign.vars.SG_NianHao_data,oldSwing?7:6);
  assert.equal(title.vars.wj_era_active_record['dead_var:wj_era_sovereign'],sovereign);
  assert(!sovereign.flags.includes('wj_era_name_chosen'));
  if(aiActor==='independent'){
   assert.equal(title.vars.wj_ty_era_recent_emperor,old);
   assert(!scopes.queued);
  } else {
   const actor={new:sovereign,regent,minister}[aiActor];
   assert.deepEqual(scopes.queued,[[actor,'WJ_ty_era_ai_pulse','1']]);
   const pulse=one(actions.WJ_ty_era_ai_pulse,'trigger').children;
   assert(e.check(pulse,actor,{}));
   assert.equal(title.vars.wj_ty_era_recent_emperor,undefined);
   sovereign.is_ai=true;
   title.vars.wj_ty_era_recent_emperor=sovereign;
   assert(!e.check(pulse,actor,{}));
  }
  sovereign.diarch=minister;
  sovereign.diarchy_swing=2;
  e.execute([restore],sovereign,scopes);
  assert.equal(sovereign.diarchy_swing,2);
 }
 console.log('PASS living throne transfer: early native callback, name and year continuation, swing cap, and a fresh attitude for the new emperor.');
}

// Two proclamations before the first announcement arrives keep both records.
{
 const issuer=king('同日改元示例','初定');
 run('WJ_era_select_prepare',issuer);
 const first=run('GaiYuan_effect',issuer);
 const firstLabel=issuer.vars.wj_era_name_label;
 const announcement=one(defs('events/WJ_tianjia_era_events.txt')['SG_Nianhao_event.001'],'trigger');
 assert.equal(issuer.memories[0].vars.wj_life_era_label,firstLabel);
 assert.equal(first.wj_era_proclamation_label,firstLabel);
 assert(e.check(announcement.children,issuer,first));
 issuer.era='再定';
 run('WJ_era_select_prepare',issuer);
 const latest=run('GaiYuan_effect',issuer);
 assert.equal(latest.wj_era_proclamation_label,issuer.vars.wj_era_name_label);
 assert.notEqual(latest.wj_era_proclamation_label,firstLabel);
 assert(!e.check(announcement.children,issuer,first));
 assert(e.check(announcement.children,issuer,latest));
 assert(e.check(announcement.children,issuer,{wj_era_author:issuer}),'old queued announcement can still be read');
 assert.equal(issuer.primary_title.lists.wj_era_title_records.length,2);
 assert.deepEqual(issuer.memories.map(m=>m.vars.wj_life_era_label.name),['初定','再定']);
 assert(issuer.memories.every(m=>m.kind==='wj_life_era_proclaimed'&&m.vars.wj_life_era_year===1));
 console.log('PASS same-day changes keep both chronicle segments and suppress only the superseded proclamation.');
}
