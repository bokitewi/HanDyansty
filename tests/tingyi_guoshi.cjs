'use strict';
// node tests/tingyi_guoshi.cjs — execute the production score and vote effects.
const assert = require('node:assert/strict');
const {parse, read, byName, runner} = require('./helpers/ck3_effect_harness');
const defs = p => byName(parse(read(p)));
const effects = defs('common/scripted_effects/WJ_gs_effects.txt');
const values = defs('common/script_values/WJ_gs_values.txt');
values.WJ_ty_recent_penalty=defs('common/script_values/WJ_tingyi_values.txt').WJ_ty_recent_penalty;
const triggers = defs('common/scripted_triggers/WJ_gs_triggers.txt');
const gui = defs('common/scripted_guis/WJ_gs_guis.txt');
// Use the game list primitives and keep the production seat partition and order.
function ballotLists(e,ctx) {
 if(e.key==='clear_variable_list'){ (ctx.lists ||= {})[e.value]=[]; return true; }
 if(e.key==='add_to_variable_list'){
  const key=e.children.find(n=>n.key==='name').value;
  const item=Number(e.children.find(n=>n.key==='target').value);
  ctx.lists[key].push(item); return true;
 }
}
const engine = runner({effects, values, triggers,onEffect:ballotLists});
const player = {vars: {}, is_ai:false}, regent = {vars:{}, is_ai:true, is_alive:true};
function docket() {
  const vars = {wj_gs_threshold:650,wj_gs_gate:0.5,wj_gs_manager:1,wj_gs_extra:0,wj_gs_portfolio:0};
  for (const [i,weight] of [100,550,100,100,100,40,40].entries()) {
    vars['wj_gs_weight_'+i]=weight;
    vars['wj_gs_stance_'+i]=[1,0,1,1,0,0,1][i];
    vars['wj_gs_raw_'+i]=[85,0,100,80,0,0,100][i];
  }
  Object.assign(vars,{wj_ty_seat_1:regent,wj_gs_voter_1:regent,wj_gs_voter_4:player,wj_gs_voter_5:player});
  const doc={vars};
  engine.run('WJ_gs_tally',doc);
  return doc;
}
const cast = (doc,who,v,mode) => engine.run('WJ_gs_cast',doc,{wj_gs_voice:who,wj_gs_request:v},{METHOD:mode});
for(const [raw,want] of [[-75,-1],[-74,-0.5],[-25,-0.5],[-24,0],[24,0],[25,0.5],[74,0.5],[75,1]])
  assert.equal(engine.resolve('WJ_gs_grade',{}, {wj_gs_raw:raw}),want);
// A signed petition adds one frozen bonus, even when all votes are recounted.
{
 const item=docket(), baseline=item.vars.wj_gs_score;
 item.vars.wj_ty_pq_bonus=1000;
 for(let i=0;i<3;i++){
  engine.run('WJ_gs_tally',item);
  assert.equal(item.vars.wj_gs_score,baseline+1000);
  assert.equal(item.vars.wj_gs_permitted,true,'petitions have no chair veto');
 }
 item.vars.wj_gs_stance_1=-1;
 engine.run('WJ_gs_tally',item);
 assert.equal(item.vars.wj_gs_score,baseline+1000-550,'chair still casts a weighted vote');
 const viewer={vars:{wj_gs_view:item,wj_gs_lobby:regent}};
 item.vars.wj_gs_chair_voice=viewer;
 for(let i=0;i<5;i++)assert.equal(engine.resolve('WJ_gs_gate_after_'+i,viewer),1);
 assert.equal(engine.resolve('WJ_gs_permission_preview',viewer),1);
 delete item.vars.wj_ty_seat_1;
 engine.run('WJ_gs_tally',item);
 assert.equal(item.vars.wj_gs_permitted,true,'vacant chair');
 delete item.vars.wj_ty_pq_bonus;
 engine.run('WJ_gs_tally',item);
 assert.equal(item.vars.wj_gs_permitted,undefined,'ordinary cases still require the chair');
}
const a=docket(), b=docket();
{
 const doc=docket(), viewer={vars:{wj_gs_view:doc}};
 doc.vars.wj_gs_voter_4=doc.vars.wj_gs_voter_5=viewer;
 const base=doc.vars.wj_gs_score;
 for(const [i,vote] of [1,0.5,0,-0.5,-1].entries()){
  assert.equal(engine.resolve('WJ_gs_vote_after_'+i,viewer),base+140*vote);
  assert.equal(engine.resolve('WJ_gs_gate_after_'+i,viewer),0,'the manager still has to agree');
 }
 delete doc.vars.wj_gs_chair_voice;
 assert.equal(engine.resolve('WJ_gs_gate_after_0',viewer),0,'a vacancy is never a yes');
 doc.vars.wj_gs_chair_voice=viewer;
 assert.equal(engine.resolve('WJ_gs_gate_after_1',viewer),1);
 assert.equal(engine.resolve('WJ_gs_gate_after_2',viewer),0);
 doc.vars.wj_gs_gate=0;
 assert.equal(engine.resolve('WJ_gs_gate_after_2',viewer),1);
}
assert.equal(a.vars.wj_gs_score,340);
assert.equal(a.vars.wj_gs_permitted,undefined);
cast(a,player,0,0);
assert.ok(a.vars.wj_gs_vote_4 && a.vars.wj_gs_vote_5);
assert.equal(a.vars.wj_gs_vote_0,undefined);
cast(a,player,0.5,0);
assert.equal(a.vars.wj_gs_score,410);
assert.equal(b.vars.wj_gs_score,340);
Object.assign(player.vars,{wj_gs_view:a,wj_gs_lobby:regent,wj_gs_dir:1,wj_gs_gold:true});
const predicted=engine.resolve('WJ_gs_forecast',player);
assert.equal(predicted,685);
assert.equal(a.vars.wj_gs_score,410);
cast(a,regent,30,1);
assert.equal(a.vars.wj_gs_score,predicted);
assert.ok(a.vars.wj_gs_permitted && a.vars.wj_gs_paid_1);
cast(b,player,1,0);
cast(b,player,0.5,3);
assert.equal(b.vars.wj_gs_raw_4,0);
assert.equal(b.vars.wj_gs_stance_4,0.5);
assert.ok(b.vars.wj_gs_lock_4 && b.vars.wj_gs_lock_5);
assert.equal(a.vars.wj_gs_lock_4,undefined);
const c=docket();
cast(c,player,-0.5,2);
assert.equal(c.vars.wj_gs_promise_5,-0.5);
assert.equal(c.vars.wj_gs_score,270);
cast(c,regent,-150,1);
assert.equal(c.vars.wj_gs_score,-280);
assert.equal(engine.resolve('WJ_gs_left',{vars:{wj_gs_until:130}},{current_date:120}),10);
// Exercise real case snapshots without simulating CK3 list storage.
const copy=runner({effects,values,triggers,primitives:{has_variable_list:()=>false}});
const author={vars:{wj_ty_target:player,wj_ty_topic:11,wj_ty_tier:2,wj_ty_seat_1:regent,wj_ty_memorial_cooldown:true}};
const first={vars:{}}, second={vars:{}};
author.vars.wj_ty_capital_failed_stage=3;
copy.run('WJ_gs_copy',author,{wj_gs_dest:first});
Object.assign(author.vars,{wj_ty_target:regent,wj_ty_topic:3,wj_ty_tier:1,wj_ty_office:2});
copy.run('WJ_gs_copy',author,{wj_gs_dest:second});
assert.equal(first.vars.wj_ty_target,player);
assert.equal(first.vars.wj_ty_capital_failed_stage,3);
assert.equal(first.vars.wj_ty_topic,11);
assert.equal(first.vars.wj_ty_tier,2);
assert.equal(first.vars.wj_ty_office,undefined);
assert.equal(first.vars.wj_ty_memorial_cooldown,undefined);
assert.equal(second.vars.wj_ty_target,regent);
assert.equal(second.vars.wj_ty_office,2);
const unvoted=docket();
assert.equal(engine.resolve('WJ_gs_mine',unvoted,{wj_gs_viewer:player}),-1.5);
cast(unvoted,player,0,0);
assert.equal(engine.resolve('WJ_gs_mine',unvoted,{wj_gs_viewer:player}),0);
assert.equal(engine.resolve('WJ_gs_mine',unvoted,{wj_gs_viewer:{}}),-2);
// Resolve a frozen case while another draft is already open.
// Only the world, roster, topic-specific eligibility, and delivery are supplied here.
function hearing({score=650,permission=true,valid=true,newEmperor=false,proposerAlive=true,manager=true,topic=3,lawCurrent=true,reason}={}) {
  const ruler={is_alive:true},court={holder:newEmperor?{}:ruler};
  const author={is_imprisoned:false,vars:{wj_ty_topic:11,wj_ty_target:player,wj_ty_open:true},is_alive:proposerAlive,'title:h_china':court};
  const doc={story_owner:author,'title:h_china':court,vars:{wj_ty_emperor:ruler,wj_ty_proposer:author,wj_ty_topic:topic,wj_ty_target:regent,wj_gs_gate:0.5,wj_gs_score:score,wj_gs_threshold:650}};
  if(permission) doc.vars.wj_gs_permitted=true;
  if(topic===8) Object.assign(doc.vars,{wj_ty_law_kind:9,wj_ty_law_before:'old',wj_ty_law_selected:'new'});
  const input={root:author,wj_gs_case:doc};
  let delivered=0,notices=0;
  const trial=runner({effects,values,triggers:{WJ_gs_stale:triggers.WJ_gs_stale,WJ_gs_proxy_case:triggers.WJ_gs_proxy_case,WJ_gs_proxy_lost:triggers.WJ_gs_proxy_lost},primitives:{has_variable_list:()=>false,WJ_gs_legal:()=>valid,
    WJ_gs_manager_present:(_,__,e)=>manager===(e.value==='yes'),WJ_ty_session:(_,__,e)=>e.value==='yes',WJ_ty_roster_current:(_,__,e)=>e.value==='yes',
    WJ_ty_law_previous_current:(_,__,e)=>lawCurrent===(e.value==='yes'),WJ_ty_law_review_conditions:(_,__,e)=>e.value==='yes'},onEffect(e,ctx,scope){
    switch(e.key) {
      case 'create_story': scope.wj_gs_buffer={vars:{}}; return true;
      case 'WJ_ty_close': ctx.vars={}; return true;
      case 'WJ_ty_commit':
        assert.equal(ctx.vars.wj_ty_topic,3); assert.equal(ctx.vars.wj_ty_target,regent);
        assert.equal(ctx.vars.wj_gs_resolving,doc); delivered++; return true;
      case 'WJ_gs_close_notice': notices++; return true;
      case 'remove_list_variable': case 'add_to_variable_list': case 'end_story':
      case 'WJ_ty_read_seats': case 'WJ_gs_roster': case 'trigger_event': return true;
    }
  }});
  trial.run('WJ_gs_resolve',author,input);
  trial.run('WJ_gs_resolve',author,input);
  assert.equal(notices,1);
  assert.equal(author.vars.wj_ty_topic,11);
  assert.equal(author.vars.wj_ty_target,player);
  assert.equal(author.vars.wj_gs_resolving,undefined);
  if(reason) assert.equal(doc.vars.wj_gs_reason,'flag:WJ_gs_why_'+reason);
  return [doc.vars.wj_gs_result,delivered];
}
assert.deepEqual(hearing({reason:'passed'}),[1,1]);
assert.deepEqual(hearing({score:800,topic:8,valid:false,lawCurrent:false,reason:'old_law'}),[3,0]);
assert.deepEqual(hearing({score:800,topic:8,valid:false,manager:false,reason:'vacant'}),[3,0]);
assert.deepEqual(hearing({score:800,newEmperor:true,reason:'crown'}),[3,0]);
assert.deepEqual(hearing({score:800,permission:false,reason:'gate'}),[2,0]);
assert.deepEqual(hearing({score:600,permission:false,reason:'both'}),[2,0]);
assert.deepEqual(hearing({score:600,reason:'score'}),[2,0]);
assert.deepEqual(hearing({score:649}),[2,0]);
assert.deepEqual(hearing({score:900,permission:false}),[2,0]);
for(const stale of [{newEmperor:true},{proposerAlive:false},{valid:false}]) assert.deepEqual(hearing(stale),[3,0]);
const remaining=(doc,who)=>engine.check(triggers.WJ_gs_free_voice.children,doc,{}, {WHO:who});
assert.equal(remaining(a,regent),false);
assert.equal(remaining(b,player),false);
assert.equal(remaining(c,player),true);
assert.equal(remaining(a,player),true);
assert.equal(remaining(c,{}),false);
// Old saves stop scheduling automatic punishments. A live docket keeps its original mandate.
const justice=runner({effects,values,triggers});
for (const stage of [1,2,3]) {
  const subject={vars:{wj_gs_stage:stage,wj_gs_stopped:true,wj_gs_wait:1,wj_gs_family:true}};
  justice.run('WJ_gs_month',subject);
  assert.deepEqual(subject.vars,{wj_gs_stage:1});
  subject.vars={wj_gs_stage:stage,wj_gs_pending:{},wj_gs_family:true};
  justice.run('WJ_gs_month',subject);
  assert.equal(subject.vars.wj_gs_stage,stage);
  assert.equal(subject.vars.wj_gs_family,true);
}
const code=read('common/scripted_effects/WJ_gs_effects.txt');
const ui=read('gui/WJ_guoshi.gui')+read('gui/WJ_tingyi.gui');
const widgets=read('gui/scripted_widgets/WJ_tingyi_widgets.txt');
for (const [,id] of read('gui/WJ_guoshi.gui').matchAll(/^window = \{\s*name = "([^"]+)"/gm))
  assert.ok(widgets.includes('gui/WJ_guoshi.gui = '+id),id);
const loc=read('localization/simp_chinese/WJ_guoshi_l_simp_chinese.yml');
for (const [,id] of ui.matchAll(/GetScriptedGui\('(WJ_gs_\w+)'/g)) assert.ok(gui[id],id);
assert.equal(Object.keys(gui).filter(k=>k.startsWith('WJ_gs_vote_')).length,5);
assert.doesNotMatch(loc,/随本心|随心意/);
for (let n=1;n<=25;n++) assert.match(loc,new RegExp(' WJ_gs_m_'+n+'_'));
for(const [,id] of code.matchAll(/flag:(WJ_gs_\w+)/g)) assert.ok(loc.includes(' '+id+':'),id);
assert.match(code,/id = WJ_guoshi\.0001 days = 30/);
assert.ok(code.indexOf('name = wj_gs_result value = 3') < code.indexOf('WJ_gs_dispatch = yes'));
assert.doesNotMatch(code,/WJ_ty_support_record_package|WJ_ty_support_reconsider|WJ_ty_fief_case_review/);
for(const family of ['new_matters','reward','personnel']) {
  const src=read('common/scripted_effects/WJ_ty_'+family+'_ai_effects.txt');
  assert.match(src,/WJ_gs_file = yes/);
  assert.doesNotMatch(src,/WJ_ty_support_ai_manager = \{ QUOTE/);
}
assert.doesNotMatch(read('common/scripted_triggers/WJ_ty_justice_triggers.txt')+read('common/scripted_effects/WJ_ty_justice_effects.txt'),/wj_ty_house_arrest_cooldown/);
// Only a number crosses the GUI boundary. Lookup uses the live court list, never a prebound story.
const block=(e,key)=>e.children.find(x=>x.key===key).children;
const court={holder:{},vars:{},lists:{wj_gs_cases:[]}};
const reader={vars:{wj_ty_open:true,wj_ty_topic:8},'title:h_china':court};
const nav=runner({effects,values,triggers:{...triggers,WJ_gs_reader:undefined},primitives:{
 WJ_gs_reader:viewer=>viewer===reader,
},onEffect(e,owner,s) {
 if(e.key==='every_in_list'){
  const list=e.children.find(n=>n.key==='variable').value;
  for(const item of owner.lists[list]){
   if(nav.check(block(e,'limit'),item,s))
    nav.execute(e.children.filter(n=>!['limit','variable'].includes(n.key)),item,s);
  }
  return true;
 }
 if(e.key==='add_to_variable_list'){
  const list=e.children.find(n=>n.key==='name').value;
  owner.lists[list].push(nav.resolve(e.children.find(n=>n.key==='target').value,owner,s));return true;
 }
}});
const assign=effects.WJ_gs_file.children.flatMap(n=>n.children||[]).find(n=>n.key==='title:h_china');
for(const doc of [a,b,c]){
 doc['title:h_china']=court;doc.vars.wj_ty_emperor=court.holder;
 nav.execute([assign],reader,{root:reader,wj_gs_case:doc});
}
assert.deepEqual(court.lists.wj_gs_cases.map(doc=>doc.vars.wj_gs_serial),[1,2,3]);
court.lists.wj_gs_cases.reverse();
function click(id,serial,who=reader){nav.execute(block(gui[id],'effect'),who,{root:who,wj_gs_pick:serial});}
// Clicking the pendant never creates a proposal, including while a draft exists.
for(const draft of [false,true]){
 reader.vars=draft?{wj_ty_open:true,wj_ty_topic:8}:{};
 click('WJ_gs_agenda');
 assert.deepEqual(reader.vars,draft?{wj_ty_open:true,wj_ty_topic:8,wj_gs_read_only:true}:{wj_gs_read_only:true});
 click('WJ_gs_agenda');
 assert(!reader.vars.wj_gs_read_only);
 click('WJ_gs_agenda');
 click('WJ_gs_dismiss_agenda');click('WJ_gs_dismiss_agenda');
 assert.deepEqual(reader.vars,draft?{wj_ty_open:true,wj_ty_topic:8}:{});
 click('WJ_gs_agenda');click('WJ_gs_read',a.vars.wj_gs_serial);
 click('WJ_gs_dismiss_agenda');
 assert.equal(reader.vars.wj_gs_view,a);assert(!reader.vars.wj_gs_read_only);
 click('WJ_gs_agenda');
 assert(!reader.vars.wj_gs_view && reader.vars.wj_gs_read_only);
 click('WJ_gs_agenda');
}
for (const item of [a,a,b,c]) {
 click('WJ_gs_read',item.vars.wj_gs_serial);
 assert.equal(reader.vars.wj_gs_view,item);
 click('WJ_gs_close');
 assert.deepEqual(reader.vars,{wj_ty_open:true,wj_ty_topic:8});
}
court.lists.wj_gs_cases.splice(1,1);
c.vars.wj_gs_result=1;
for(const invalid of [2,3,999,undefined]) {
 click('WJ_gs_read',invalid);
 assert.equal(reader.vars.wj_gs_view,undefined);
}
const outsider={vars:{},'title:h_china':court};
click('WJ_gs_read',1,outsider);
assert.equal(outsider.vars.wj_gs_view,undefined);
assert.deepEqual(a.lists.wj_gs_yes_seats,[1]);
assert.deepEqual(c.lists.wj_gs_other_seats,[0,2,3,4,5,6]);assert.deepEqual(c.lists.wj_gs_no_seats,[1]);
assert.equal(a.vars.wj_gs_lobby_add_1,30);
assert.equal(b.vars.wj_gs_lobby_add_4,undefined);
const guoshi=read('gui/WJ_guoshi.gui');
assert.doesNotMatch(ui+code+widgets,/wj_gs_results|WJ_gs_docket|wj_gs_show|WJ_gs_read_cases|WJ_gs_read_results/);
assert.match(ui,/WJ_gs_agenda_rows = \{ name = "WJ_ty_docket"/);
assert.match(guoshi,/AddScope\('wj_gs_pick', MakeScopeValue\(Scope.Var\('wj_gs_serial'\).GetValue\)\)/);
const docketRows=guoshi.split('type WJ_gs_agenda_rows = widget')[1].split('type WJ_gs_outcome_line')[0];
const compactRows=docketRows.split('widget = { size = { 248 74 } alwaystransparent = yes visible = ');
assert.equal(compactRows.length,3);
assert.match(compactRows[1],/Not\(Scope.Var\('wj_ty_pq_bonus'\).IsSet\)/);
for(const i of [1,2]){
 const row=compactRows[0]+compactRows[i];
 assert.equal((row.match(/WJ_gs_ink = \{ position/g)||[]).length,i===1?5:6);
 for(const key of ['WJ_gs_card_vote','WJ_gs_card_people','WJ_gs_card_score'])assert.equal(row.split('text = '+key).length,2);
 assert.equal(row.includes('WJ_pq_badge'),i===2);
}
assert.match(guoshi,/type WJ_gs_ink = text_single \{\s*default_format = "#light_background"/);
for (const scroll of guoshi.split(/(?:= scrollbox|scrollbox = )\s*\{/).slice(1))
 assert.match(scroll.slice(0,650),/blockoverride "scrollbox_content"/);
assert.match(guoshi,/flipdirection = yes datamodel_wrap = 2/);
assert.equal((guoshi.match(/portrait_head_small = \{/g)||[]).length,7);
assert.equal((guoshi.match(/blockoverride "coa" \{\}/g)||[]).length,7);
assert.equal((guoshi.match(/WJ_ty_attitude_breakdown_tooltip = \{/g)||[]).length,7);
const tip=read('gui/shared/WJ_tingyi_attitude.gui');
assert.match(tip,/block "agenda_scope" \{ datacontext = "\[GetPlayer.MakeScope\]" \}/);
assert.doesNotMatch(tip,/GetPlayer\.MakeScope\.Var|datacontext = "\[TopScope\.AddScope/);
assert.doesNotMatch(guoshi+tip,/GuiScope\.SetRoot\((?:GetPlayer\.MakeScope\.Var\(|Scope\.Self\))/);
assert.match(tip,/vbox = \{\s+set_parent_size_to_minimum = yes margin = \{ 8 8 \}\s+block "agenda_scope"[^}]+}\s+vbox = \{\s+datacontext = "\[GuiScope\.SetRoot\(GetPlayer\.MakeScope\)\.AddScope\('wj_ty_observer', Character\.MakeScope\)/);
assert.equal((guoshi.match(/blockoverride "agenda_scope" \{ datacontext = "\[GetPlayer\.MakeScope\.Var\('wj_gs_view'\)\]"/g)||[]).length,7);
assert.match(guoshi,/type WJ_gs_ballot_item = widget \{[^]*?Background_Frame_Gold/);
const hud=read('gui/hud.gui');
assert(hud.indexOf('widgetid = "suggestions_placer"') < hud.indexOf('name = "WJ_gs_reminder"'));
assert.match(hud,/name = "WJ_gs_reminder"[^]*?WJ_gs_agenda_button[^]*?WJ_gs_hud\b[^]*?WJ_gs_agenda_rows/);
assert.doesNotMatch(guoshi,/name = "WJ_gs_reminder"/);
const rows=runner({values:{...defs('common/script_values/WJ_tingyi_attitude_values.txt'),
 WJ_ty_member_agreement:(op,s)=>{assert.equal(s.wj_ty_score_context,op);return op.vars.score;},
 WJ_ty_controller_seat:()=>-1},primitives:{is_imprisoned:()=>false}});
const viewer={vars:{score:-351.8,wj_ty_proposer:player,wj_ty_emperor:player}};
const filed={vars:{score:100,wj_ty_proposer:regent,wj_ty_emperor:player}};
for(const open of [false,true,false]){
 if(open)viewer.vars.wj_gs_view=filed;else delete viewer.vars.wj_gs_view;
 const sc={wj_ty_observer:regent,wj_ty_operator:viewer};
 assert.equal(rows.resolve('WJ_ty_display_row_mode',viewer,sc),open?2:0);
 assert.equal(rows.resolve('WJ_ty_row_value',viewer,sc),open?100:-351.8);
 assert.equal(sc.wj_ty_operator,viewer,'a case hover cannot overwrite the permanent operator');
}
const scoreValues=defs('common/script_values/WJ_tingyi_values.txt');
const gains=runner({values:scoreValues});
for(let i=0;i<7;i++)for(const fn of ['WJ_ty_lobby_score_','WJ_ty_agreement_']){
 const owner={vars:{}},sc={wj_ty_operator:viewer};
 gains.resolve(fn+i,owner,sc);
 assert.equal(sc.wj_ty_score_context,owner);assert.equal(sc.wj_ty_operator,viewer);
}
for(const tier of [1,2,3])for(const old of [0,1,2,3]){
 const target={modifiers:old?['WJ_ty_merit_'+old]:[]};
 assert.equal(gains.resolve('WJ_ty_merit_cap_gain',{vars:{wj_ty_tier:tier,wj_ty_target:target}}),Math.max(0,tier-old));
}
const tyText=read('localization/simp_chinese/WJ_tingyi_l_simp_chinese.yml');
const lawText=read('localization/simp_chinese/WJ_ty_new_matters_l_simp_chinese.yml');
const previewLines=tyText.split('\n').filter(l=>/^ WJ_ty_\w+_filed:/.test(l));
assert.equal(previewLines.length,10);
for(const field of previewLines){
 assert.match(field,/GetPlayer\.MakeScope\.Var\('wj_gs_view'\)\./);
 assert.doesNotMatch(field,/GetPlayer\.MakeScope\.Var\('wj_ty_|(?<!Make)Scope\.Var\(/);
}
const plan=lawText.split('\n').find(l=>l.includes('WJ_ty_budget_chosen_plan:'));
for(const field of ['salary','ministry','military'])assert(plan.includes("Localize(Scope.Var('wj_ty_budget_"+field+"')"));
assert(!plan.includes('GetPlayer.'));
assert.match(tyText,/WJ_ty_merit_effect:.*Scope.ScriptValue\('WJ_ty_merit_cap_gain'\)/);
for(const index of [1,2])assert.equal(lawText.split('$province_border_law_'+index+'_effects_not_in_prev$').length,2);
const projection = field=>[...tip.matchAll(new RegExp('blockoverride "row_'+field+'" [^\\n]*?((?:TopScope|GuiScope)\\..+?)\\.ScriptValue\\(\\x27WJ_ty_row_value\\x27\\)','g'))].map(m=>m[1]);
assert.ok(projection('score').length>0);
assert.deepEqual(projection('score'),projection('visible'));
for(let i=0;i<7;i++) {
 assert.ok(guoshi.includes("Var('wj_gs_view').ScriptValue('WJ_ty_issue_subtotal_"+i+"')"));
 assert.ok(guoshi.includes('tooltip = WJ_gs_break_'+i));
 assert.ok(guoshi.includes("GetScriptedGui('WJ_gs_seek_"+i+"').Execute"));
 assert.doesNotMatch(loc.split('\n').find(row=>row.startsWith(' WJ_gs_line_'+i+':')),/%|×/);
}
const budget=runner({values:{...defs('common/script_values/WJ_ty_law_matters_values.txt'),...defs('common/script_values/WJ_tingyi_attitude_values.txt')}});
assert.equal(budget.resolve('WJ_ty_law_step',{vars:{wj_ty_law_kind:6,wj_ty_law_before:'flag:province_border_law_1'}}),0);
assert.equal(budget.resolve('WJ_ty_law_step',{vars:{wj_ty_law_kind:6,wj_ty_law_before:'flag:province_border_law_1',wj_ty_law_selected:'flag:province_border_law_2'}}),1);
for(const key of ['salary','ministry','military']){
 const id='WJ_ty_budget_'+key+'_delta';
 assert.equal(budget.resolve(id,{vars:{}}),0);
 const filled={vars:{['wj_ty_budget_'+key]:'flag:budget_allocation_'+key+'_35'}};
 budget.values['WJ_ty_budget_'+key+'_current']=20;
 assert.equal(budget.resolve(id,filled),15);
}
assert.doesNotMatch(ui,/GetScriptedGui\('WJ_ty_gui_(?:execute|memorial_submit|era|law_\w+)'\)\.BuildTooltip/);
assert.doesNotMatch(code+loc,/wj_gs_title\b|wj_gs_offer_(?:points|total)|所掌各席合计/);
// The base scrollbox renders debug_square if the content override is lost on a new subtype.
// All three columns share the same direct scrollbox. Empty seats stay in the middle.
assert.doesNotMatch(guoshi,/type\s+\w+\s*=\s*scrollbox\b/);
const wing=guoshi.split('type WJ_gs_seat_column =')[1].split('window =')[0];
assert.match(wing,/blockoverride "scrollbox_content"\s*\{\s*fixedgridbox/);
assert.match(wing,/item = \{ WJ_gs_ballot_item = \{\} \}/);
for (const [side,width] of [['yes',2],['other',1],['no',2]]) {
 const binding=guoshi.split('\n').find(line=>line.includes("GetList('wj_gs_"+side+"_seats')"));
 assert(binding.includes('blockoverride "seat_list"')&&binding.includes('datamodel_wrap = '+width));
}
const parent={...defs('common/scripted_effects/WJ_tingyi_effects.txt'),...defs('common/scripted_effects/WJ_pq_effects.txt')};
assert.ok(parent.WJ_ty_refresh_seats.children.some(x=>x.key==='WJ_ty_read_seats'));
assert.ok(parent.WJ_ty_read_seats);
assert.ok(read('common/story_cycles/WJ_guoshi.txt').includes('WJ_gs_refresh_seats = yes'));
assert.ok(read('common/scripted_guis/WJ_gs_guis.txt').includes('WJ_gs_refresh_seats = yes'));
assert.deepEqual(block(effects.WJ_gs_refresh_seats,'story_owner').map(n=>n.key),['WJ_gs_stow','WJ_ty_read_seats','WJ_gs_roster','WJ_gs_restore']);
assert.equal((guoshi.match(/tooltip = WJ_gs_score_tt\b/g)||[]).length,3);
assert.doesNotMatch(guoshi,/wj_gs_effect\b|WJ_gs_detail_appointment/);
for(const key of ['WJ_ty_appointment_summary','WJ_ty_removal_result_heading','WJ_ty_law_before_after','WJ_ty_peer_result_4','WJ_ty_budget_selected_preview','WJ_ty_era_preview','WJ_ty_nine_preview'])
 assert(guoshi.includes('text = '+key),key);
assert.match(guoshi,/GetScriptedGui\('WJ_gs_consequences'\)\.BuildTooltip/);
assert.doesNotMatch(guoshi,/GetScriptedGui\('WJ_gs_consequences'\)\.Execute/);
assert.doesNotMatch(loc,/主管/);
assert.match(loc,/WJ_gs_chair_no:0 .*主议未允/);
for(let i=0;i<7;i++){
 assert(loc.includes("WJ_gs_total_"+i+":0"));
 const chair=loc.split('\n').find(line=>line.startsWith(' WJ_gs_chair_'+i+':'));
 assert(chair.includes('$WJ_gs_seat_'+i+'$')&&chair.includes('wj_ty_seat_'+i));
}
{
 const notice=byName(defs('events/WJ_guoshi_events.txt')['WJ_guoshi.0003']);
 const author=block(effects.WJ_gs_notify,'var:wj_ty_proposer').find(n=>n.key==='save_scope_as').value;
 assert.equal(notice.left_portrait?.children.find(n=>n.key==='character')?.value,'scope:'+author,'show the proposer of this case');
 assert.equal(notice.right_portrait?.children.find(n=>n.key==='character')?.value,'root','show the notified player, including a relative of the target');
 const authorRole=block(effects.WJ_gs_notify,'scope:wj_gs_case');
 for(let seat=-1;seat<7;seat++){
  const doc=docket();
  const person={vars:{}};
  Object.assign(doc.vars,{wj_ty_proposer:person,wj_ty_topic:4,wj_ty_dismiss_kind:2});
  if(seat>=0)doc.vars['wj_ty_seat_'+seat]=person;
  engine.execute(authorRole,doc,{});
  assert.equal(!!doc.vars.wj_gs_from_outside,seat<0);
  doc.vars.wj_gs_portfolio=100;doc.vars.wj_gs_extra=100;
  for(let j=0;j<7;j++)doc.vars['wj_gs_stance_'+j]=1;
  engine.run('WJ_gs_tally',doc);
  assert.equal(engine.resolve('WJ_gs_max',doc),doc.vars.wj_gs_score);
 }
}
const locLine=key=>loc.split('\n').find(row=>row.startsWith(' '+key+':'));
for(const key of ['WJ_gs_letter','WJ_gs_notice_body','WJ_gs_closing'])
 assert.ok(locLine(key).includes("wj_gs_case.MakeScope.Var('wj_gs_caption').GetFlagName"),key);
assert.ok(locLine('WJ_gs_letter_effect_tt').includes("wj_gs_case.MakeScope.Var('wj_gs_effect').GetFlagName"));
assert.doesNotMatch(locLine('WJ_gs_letter'),/分|score|goal/);
for(const branch of effects.WJ_gs_caption.children) {
 const vars=Object.fromEntries(block(branch,'limit').map(n=>[n.key.slice(4),Number(n.value)]));
 const id=branch.children.find(x=>x.key==='set_variable').children.find(x=>x.key==='value').value;
 engine.run('WJ_gs_caption',{vars});
 assert.equal(vars.wj_gs_caption,id);
 assert.equal(vars.wj_gs_effect,id+'_desc');
 assert.ok(locLine(id.slice(5)) && locLine(id.slice(5)+'_desc'));
}
// Accepting an AI deal binds both seats on that case only. Exercise the interaction,
// then all five GUI commands, with only the outside eligibility/payment supplied.
const reply=defs('common/character_interactions/WJ_gs_interactions.txt').WJ_gs_support_interaction;
const previewLetter=(vars,withGift=true)=>{
 const fields=[];
 const doc={vars},terms={root:player,wj_gs_case:doc};
 if(withGift)terms.wj_ty_support_package=2;
 const preview=runner({readOnly:true,values:scoreValues,effects:{...effects,...defsForRemoval,...districtDefs,...chargeDefs},
  primitives:{has_variable_list:(ctx,s,e)=>!!ctx.vars[e.value]?.length,has_subject_contract_group:ctx=>!!ctx.contract,
   has_trait:(ctx,s,n)=>ctx.rank===n.value,WJ_contract_kaifu_eligible_trigger:ctx=>ctx.eligible,WJ_ty_court_position_employed:()=>true},onEffect(e,ctx,scopes){
  if(e.key==='every_in_list'){
   const list=e.children.find(n=>n.key==='variable').value;
   for(const member of ctx.vars[list])preview.execute(e.children.filter(n=>n.key!=='variable'),member,scopes);
   return true;
  }
  if(e.key==='revoke_court_position'){
   assert.equal(ctx,vars.wj_ty_emperor);
   assert.equal(scopes.wj_ty_target,vars.wj_ty_target);
   fields.push(scopes.wj_ty_rm_post);return true;
  }
  if(e.value==='WJ_ty_preview_dd_join')assert.equal(scopes.wj_ty_preview_title,scopes.wj_ty_preview_member.primary_title);
  if(e.value==='WJ_ty_preview_core_name')assert.equal(scopes.wj_ty_preview_core,vars.wj_ty_dd_head_title);
  if(e.key==='custom_tooltip'){
   if(/^WJ_gs_letter_(tt_|merit_effect|gold_effect)/.test(e.value))assert.equal(ctx,scopes.wj_gs_case,e.value);
   fields.push(e.value);
  }
  if(e.key==='every_held_title'){
   assert.equal(ctx,vars.wj_ty_target);
   for(const title of ctx.titles)if(!title.is_landless_type_title&&title.tier>1)
    preview.execute(e.children.filter(n=>n.key!=='limit'),title,scopes);
   return true;
  }
  return ['WJ_ty_support_package_describe','WJ_gs_pvp_terms','custom_tooltip','tgp_step_down_title_recipient_tooltip_effect'].includes(e.key);
 }});
 preview.execute(block(reply,'on_accept'),player,terms);
 assert.equal(fields.at(-1),withGift?'WJ_gs_contract_tt':'WJ_gs_promise_tt');
 return fields;
};
const defsForRemoval=defs('common/scripted_effects/WJ_tingyi_removal_effects.txt');
const districtDefs=defs('common/scripted_effects/WJ_ty_military_matters_effects.txt');
const chargeDefs=defs('common/scripted_effects/WJ_ty_justice_effects.txt');
const courtAppointments={wj_ty_topic:3,wj_ty_office:18,wj_ty_capital_kingdom:{},wj_ty_capital_duchy:{},wj_ty_appointment_destination_title:{}};
assert(previewLetter(courtAppointments).includes('WJ_gs_letter_capital'));
assert(!previewLetter({...courtAppointments,wj_ty_office:6}).includes('WJ_gs_letter_capital'));
assert(!previewLetter(courtAppointments).includes('WJ_gs_letter_detail_appointment_destination_title'));
const courtJobs={wj_ty_topic:4,wj_ty_dismiss_kind:1,wj_ty_target:regent,wj_ty_emperor:player,wj_ty_selected_court_positions:['postA','postB']};
for(const mode of [1,2]){
 const shown=previewLetter({...courtJobs,wj_ty_removal_mode:mode});
 assert(shown.includes(mode===1?'WJ_gs_letter_outer':'WJ_gs_letter_posts'));
 assert.deepEqual(shown.filter(x=>x.startsWith('post')),['postA','postB']);
}
const envoy={wj_ty_topic:8,wj_ty_law_kind:3,wj_ty_law_candidate:regent,wj_ty_law_regent:player};
assert.deepEqual(previewLetter(envoy).filter(x=>x.startsWith('WJ_gs_letter_law_')),['WJ_gs_letter_law_regent','WJ_gs_letter_law_candidate']);
assert(!previewLetter({...envoy,wj_ty_law_kind:1}).some(x=>x.startsWith('WJ_gs_letter_law_')));
// Run the real self-petition preparation and filing copy on either side of the AI cutoff.
const districtAI=runner({effects:{...districtDefs,...defs('common/scripted_effects/WJ_ty_new_matters_ai_effects.txt')},
 onEffect:e=>['WJ_ty_peer_land_clear','WJ_ty_new_matters_clear','WJ_ty_appointment_clear','WJ_ty_removal_clear',
 'WJ_ty_clear_reward_hooks','WJ_ty_invalidate','WJ_ty_new_ai_finish'].includes(e.key)});
for(const [size,rank] of [[39,1],[40,2]]){
 const official={is_ai:true,WJ_mr_current_rank:5,realm_size:size,primary_title:{},contract:false,vars:{wj_ty_memorial:true}};
 official.vars.wj_ty_proposer=official;
 districtAI.run('WJ_ty_new_ai_district',official,{},{ACTION:1});
 const stored={vars:{}};
 copy.run('WJ_gs_copy',official,{wj_gs_dest:stored});
 assert.equal(stored.vars.wj_ty_jie,rank);
 assert.equal(stored.vars.wj_ty_dd_head_title,official.primary_title);
 official.vars.wj_ty_jie=3;
 assert(previewLetter(stored.vars).includes('WJ_ty_dd_notice_jie_'+rank));
}
const prefect={WJ_mr_current_rank:5,contract:true,'vassal_contract_obligation_level:WJ_sanjie':0,'vassal_contract_obligation_level:WJ_kaifu':0,eligible:true};
const district={wj_ty_topic:6,wj_ty_tier:1,wj_ty_target:prefect,wj_ty_dd_head_title:{}};
for(const tier of [1,2,3]){
 const fields=previewLetter({...district,wj_ty_jie:tier});
 assert(fields.includes('WJ_ty_preview_core_name')&&fields.includes('WJ_ty_preview_jie_now_0'));
 assert.deepEqual(fields.filter(k=>k.startsWith('WJ_ty_dd_notice_jie_')),['WJ_ty_dd_notice_jie_'+tier]);
 assert(fields.includes('WJ_ty_preview_kaifu_grant'));
}
assert(previewLetter(district).includes('WJ_ty_dd_jie_required'));
prefect.eligible=false;
prefect.WJ_mr_current_rank=0;
const rankPreview=previewLetter({...district,wj_ty_dd_rank:43});
assert(rankPreview.includes('WJ_ty_dd_rank_43')&&rankPreview.includes('WJ_ty_preview_kaifu_grant'));
prefect.rank='WJ_mr_jiangjun_wuwei';
assert(previewLetter({...district,wj_ty_dd_rank:43}).includes('WJ_ty_dd_rank_keep'));
delete prefect.rank;
assert(previewLetter(district).includes('WJ_ty_preview_kaifu_not_eligible'));
prefect['vassal_contract_obligation_level:WJ_kaifu']=1;
prefect['vassal_contract_obligation_level:WJ_sanjie']=2;
assert(previewLetter(district).includes('WJ_ty_preview_kaifu_keep'));
assert(previewLetter(district).includes('WJ_ty_preview_jie_now_2'));
const governor={primary_title:{}};
const growth={...district,wj_ty_tier:2,wj_ty_dd_member:governor,wj_ty_dd_member_title:governor.primary_title};
assert.equal(previewLetter(growth).filter(k=>k==='WJ_ty_preview_dd_join').length,1);
assert.equal(previewLetter({...growth,wj_ty_dd_members:[governor,{primary_title:{}}]}).filter(k=>k==='WJ_ty_preview_dd_join').length,2);
for(let n=1;n<=9;n++)assert.deepEqual(previewLetter({wj_ty_topic:10,wj_ty_crime:n}).filter(k=>k.startsWith('WJ_ty_proposed_charge_')),['WJ_ty_proposed_charge_'+n]);
for(const k of ['WJ_ty_district_preview_lines','WJ_ty_charge_preview_line']){
 assert(read('common/scripted_guis/WJ_gs_guis.txt').includes(k+' = yes'));
 assert(read('common/scripted_effects/WJ_tingyi_effects.txt').includes(k+' = yes'));
}

for(const tier of [1,2,3]) {
 const vars={wj_ty_tier:tier,wj_ty_emperor:{treasury:325},wj_ty_target:player,wj_ty_proposer:regent};
 const merit=previewLetter({...vars,wj_ty_topic:1});
 assert(merit.includes('WJ_gs_letter_merit_effect'));
 for(const old of [0,1,2,3]){
  const who={modifiers:old?['WJ_ty_merit_'+old]:[]};
  const cap=previewLetter({...vars,wj_ty_topic:1,wj_ty_target:who},old%2===0);
  assert.deepEqual(cap.filter(k=>k.startsWith('WJ_gs_letter_tt_')),
   ['WJ_gs_letter_tt_merit_cap_'+(tier>old?'increase':'retained'),'WJ_gs_letter_tt_merit_career']);
 }
 assert(merit.includes(tier===3?'WJ_ty_tt_gold_relations_line':'WJ_ty_tt_reward_relations_'+tier));
 const gift=previewLetter({...vars,wj_ty_topic:2,wj_ty_proposer:player},false);
 assert(gift.includes('WJ_gs_letter_gold_effect')&&!gift.some(k=>k.includes('relations')));
 const amount=[0,500,1000,2000][tier];
 for(const treasury of [-1,0,325,amount,amount+50]){
  const doc={vars:{...vars,wj_ty_emperor:{treasury}}};
  const cost=Math.max(0,Math.min(treasury,amount));
  assert.equal(gains.resolve('WJ_ty_treasury_payment',doc),cost);
  assert.equal(gains.resolve('WJ_ty_private_payment',doc),amount-cost);
  for(const withGift of [true,false]){
   const lines=previewLetter({...doc.vars,wj_ty_topic:2},withGift).filter(k=>k.startsWith('WJ_gs_letter_tt_'));
   assert.deepEqual(lines,[cost>0&&'WJ_gs_letter_tt_treasury_payment',amount>cost&&'WJ_gs_letter_tt_private_payment'].filter(Boolean));
  }
 }
}
// The engine loses named interaction scopes when rendering a nested SelectLocalization key.
for(const [field,value] of Object.entries({merit_effect:'merit_amount',tt_merit_career:'merit_career_amount',
 tt_merit_cap_increase:'merit_cap_gain',gold_effect:'gold_amount',tt_private_payment:'private_payment',tt_treasury_payment:'treasury_payment'})){
 const line=locLine('WJ_gs_letter_'+field);
 assert(line.includes("[wj_gs_case.MakeScope.ScriptValue('WJ_ty_"+value+"')|"),field);
 assert.doesNotMatch(line,/SelectLocalization|GetPlayer|wj_gs_view/);
}
assert.match(locLine('WJ_gs_letter_tt_merit_cap_retained'),/贤望上限不变/);
const oldLaw={wj_ty_law_before:'flag:province_border_law_0',wj_ty_law_selected:'flag:province_border_law_1'};
for(let kind=1;kind<=13;kind++){
 const fields=previewLetter({...oldLaw,wj_ty_topic:8,wj_ty_law_kind:kind,wj_ty_law_selected:kind===6?'flag:province_border_law_2':'flag:test_law'});
 assert.equal(fields.includes('WJ_gs_letter_detail_law_selected'),kind!==10);
 assert.equal(fields.includes('WJ_ty_border_fixed'),kind===6);
 assert.equal(fields.includes('WJ_gs_letter_law_native'),kind!==6&&kind!==10);
}
assert(previewLetter({...oldLaw,wj_ty_topic:8,wj_ty_law_kind:6}).includes('WJ_ty_border_restricted'));
assert(!previewLetter({wj_ty_topic:8,wj_ty_law_kind:1}).includes('WJ_gs_letter_law_native'));
// Fields can survive in a saved draft. A budget must never resolve a stray law or office.
const mixed={...oldLaw,wj_ty_law_kind:10,wj_ty_budget_salary:'flag:budget_allocation_salary_30',
 wj_ty_budget_ministry:'flag:budget_allocation_ministry_30',wj_ty_budget_military:'flag:budget_allocation_military_20',
 wj_ty_era_draft_1:'flag:first',wj_ty_peer_capital:{},wj_ty_removal_title:{},wj_ty_incumbent:{},
 wj_ty_route_old_salary:1,wj_ty_route_new_salary:2,wj_ty_appointment_destination_title:{}};
for(let topic=1;topic<=24;topic++){
 const fields=previewLetter({...mixed,wj_ty_topic:topic});
 for(const [suffix,owner] of Object.entries({appointment_destination_title:3,removal_title:4,peer_capital:5,
  route_new_salary:23,era_draft_1:24}))
  assert.equal(fields.includes('WJ_gs_letter_detail_'+suffix),topic===owner,topic+' '+suffix);
 assert.equal(fields.includes('WJ_gs_letter_incumbent'),topic===3);
 assert(!fields.includes('WJ_gs_letter_detail_law_before'));
 assert.equal(fields.includes('WJ_gs_letter_budget_plan'),topic===8);
}
const proposed={...mixed,wj_ty_topic:8,wj_ty_budget_before_salary:'flag:budget_allocation_salary_25',wj_ty_budget_before_ministry:'flag:budget_allocation_ministry_35',wj_ty_budget_before_military:'flag:budget_allocation_military_20'};
assert.deepEqual(previewLetter(proposed),['WJ_gs_letter_effect_tt','WJ_gs_letter_budget_before','WJ_gs_letter_budget_plan','WJ_gs_contract_tt']);
for(const [k,v] of [['before','saved_basis'],['plan','chosen_plan']]){
 const body=lawText.split('\n').find(line=>line.startsWith(' WJ_ty_budget_'+v+':')).split('"')[1];
 assert(locLine('WJ_gs_letter_budget_'+k).includes(body.replaceAll('Scope.', 'wj_gs_case.MakeScope.')));
}
const storeBudget=defs('common/scripted_guis/WJ_ty_law_matters_guis.txt').WJ_ty_gui_budget_store;
const guards=runner({primitives:{WJ_ty_session:()=>true,WJ_ty_no_selected_target:()=>true}});
const validPlan={wj_ty_topic:8,wj_ty_law_kind:10,wj_ty_emperor:player,wj_ty_budget_editing:true,
 wj_ty_budget_work_salary:30,wj_ty_budget_work_ministry:30,wj_ty_budget_work_military:20};
function checkStore(vars,owner,ok) {
 const scopes={budget_owner:owner}, limit=block(block(storeBudget,'effect')[0],'limit');
 for(const check of [block(storeBudget,'is_valid'),limit])assert.equal(guards.check(check,{vars},scopes),ok);
}
checkStore(validPlan,player,true);checkStore(validPlan,regent,false);checkStore(validPlan,undefined,false);
for(const k of Object.keys(validPlan)){const partial={...validPlan};delete partial[k];checkStore(partial,player,false);}
for(const item of ['salary','military','ministry']){
 const partial={...proposed};delete partial['wj_ty_budget_'+item];
 const lines=previewLetter(partial);
 assert(lines.includes('WJ_ty_budget_incomplete')&&!lines.includes('WJ_gs_letter_budget_plan'));
}
const offices=previewLetter({wj_ty_topic:4,wj_ty_dismiss_kind:2,wj_ty_target:{titles:[{tier:2},{tier:3},{tier:1}]},wj_ty_removal_title:{}});
assert.equal(offices.filter(k=>k==='WJ_ty_preview_office_loss').length,2);
assert(!offices.includes('WJ_gs_letter_detail_removal_title'));
assert(locLine('WJ_gs_m_24_0_desc').includes('$WJ_ty_era_preview$'));
assert.equal(guoshi.match(/text = WJ_gs_live_reference\b/g).length,7);
const capital=defs('common/customizable_localization/WJ_tingyi_tooltips.txt');
for(const rank of ['kingdom','duchy']){
 const check=block(capital['WJ_ty_capital_'+rank+'_status'].children.find(n=>n.key==='text'),'trigger');
 const key='wj_ty_capital_'+rank;
 const viewer={vars:{[key]:{holder:regent},wj_ty_target:player}};
 assert(!engine.check(check,viewer,{}));
 viewer.vars.wj_gs_view={vars:{[key]:{holder:player},wj_ty_target:player}};
 assert(engine.check(check,viewer,{}));
 viewer.vars.wj_gs_view.vars.wj_ty_target=regent;
 assert(!engine.check(check,viewer,{}));
}
const packageValid=defs('common/scripted_triggers/WJ_ty_support_triggers.txt').WJ_ty_support_package_valid;
const voter=runner({effects,values,triggers:{...triggers,WJ_gs_reader:undefined,WJ_gs_active:undefined,WJ_ty_support_package_valid:packageValid},
 primitives:{WJ_gs_reader:()=>true,WJ_ty_inner:ctx=>!!ctx.seat,WJ_gs_active:()=>true,WJ_ty_support_reply_parties:()=>true,WJ_ty_roster_current:()=>true,
 WJ_ty_support_package_not_paid:()=>true,WJ_ty_support_package_recipient_valid:()=>true,
 WJ_ty_support_uses_artifact:()=>false,WJ_ty_support_personnel_package:()=>false},
 onEffect:(e,ctx)=>ballotLists(e,ctx)||['WJ_ty_support_package_commit','WJ_ty_support_discard_courtier'].includes(e.key)});
for(const level of [0.5,1]){
 const voted=docket();
 player.vars.wj_gs_view=voted;
 player.is_imprisoned=false;
 const sponsor={gold:500,prestige:500,influence:500};
 Object.assign(voted.vars,{wj_ty_proposer:sponsor,wj_gs_invited:player,wj_ty_topic:24,wj_ty_era_draft_1:'flag:first'});
 engine.run('WJ_gs_caption',voted);
 assert.equal(voted.vars.wj_gs_caption,'flag:WJ_gs_m_24_0');
 const terms={root:player,wj_ty_member:player,wj_ty_payer:sponsor,wj_gs_case:voted,wj_gs_request:level,
  wj_ty_support_package:2,wj_ty_package_id:2,wj_ty_support_gain:20,wj_ty_support_treasury_cost:0,
  wj_ty_support_gold_cost:0,wj_ty_support_prestige_cost:100,wj_ty_support_influence_cost:0};
 assert.equal(voter.check(packageValid.children,player,{...terms,wj_ty_package_id:1}),false);
 const fields=[];
 const preview=runner({readOnly:true,effects,values,primitives:{has_variable_list:()=>false},onEffect(e){
  if(e.key==='custom_tooltip') fields.push(e.value);
  return ['custom_tooltip','WJ_ty_support_package_describe'].includes(e.key);
 }});
 preview.execute(block(reply,'on_accept'),player,terms);
 assert.deepEqual(fields,['WJ_gs_letter_effect_tt','WJ_gs_letter_detail_era_draft_1','WJ_gs_contract_tt']);
 assert.equal(voted.vars.wj_gs_lock_4,undefined);
 voter.execute(block(reply,'on_accept'),player,terms);
 assert.equal(voter.check(triggers.WJ_gs_reply_valid.children,player,terms),false);
 assert.equal(voter.check(block(gui.WJ_gs_bound_voice,'is_shown'),player,{root:player}),true);
 for(let i=0;i<5;i++){
  const channel=gui['WJ_gs_vote_'+i];
  assert.equal(voter.check(block(channel,'is_valid'),player,{root:player}),false);
  voter.execute(block(channel,'effect'),player,{root:player});
 }
 for(const seat of [4,5]) assert.equal(voted.vars['wj_gs_stance_'+seat],level);
 assert.equal(remaining(a,player),true);
}
// Check the live seat initializer, including manual override, an empty seat and self-proposal.
const initVoter={is_ai:false,is_imprisoned:false,is_alive:true,vars:{}};
const initCase=docket(), origin={vars:{wj_ty_seat_0:initVoter}};
const initRead={root:origin,wj_ty_operator:origin,wj_gs_case:initCase};
const seated=runner({effects,triggers,primitives:{has_variable_list:()=>false},values:{...values,WJ_ty_row_mode:0,WJ_ty_agreement_0:36.7,
  WJ_ty_attitude_0:0.5,WJ_ty_weight_0:255},onEffect:ballotLists});
seated.run('WJ_gs_seat',origin,initRead,{I:0});
assert.equal(initCase.vars.wj_gs_stance_0,0.5);
assert.equal(initCase.vars.wj_gs_player_0,true);
cast(initCase,initVoter,-1,0);
assert.equal(initCase.vars.wj_gs_contribution_0,-255);
assert.equal(initCase.vars.wj_gs_vote_0,true);
seated.run('WJ_gs_seat',origin,initRead,{I:0});
assert.equal(initCase.vars.wj_gs_stance_0,-1);
initCase.vars.wj_ty_proposer=initVoter;
assert(!remaining(initCase,initVoter));
delete origin.vars.wj_ty_seat_0;
runner({effects,triggers,values:{WJ_ty_agreement_0:100,WJ_ty_attitude_0:1,WJ_ty_weight_0:100}})
  .run('WJ_gs_seat',origin,initRead,{I:0});
assert.equal(initCase.vars.wj_gs_raw_0,100);
assert.equal(initCase.vars.wj_gs_stance_0,1);
assert.equal(initCase.vars.wj_gs_vote_0,undefined);
const pricing=docket();
Object.assign(pricing.vars,{wj_gs_offer_base:620,wj_gs_offer_weight:0,wj_gs_stance_4:0.5,wj_gs_stance_5:-1});
for(let i=0;i<7;i++) engine.run('WJ_gs_offer_seat',pricing,{wj_gs_manager:player},{I:i});
assert.equal(pricing.vars.wj_gs_offer_base,610);
assert.equal(pricing.vars.wj_gs_offer_weight,140);
assert.equal(pricing.vars.wj_gs_offer_base+0.5*pricing.vars.wj_gs_offer_weight,680);
const selfProposal=docket();
selfProposal.vars.wj_ty_proposer=player;
player.vars.wj_gs_view=selfProposal;
for(let i=0;i<5;i++) assert(!voter.check(block(gui['WJ_gs_vote_'+i],'is_valid'),player,{root:player}));
const request=docket();
const sovereign={seat:true,is_alive:true,is_imprisoned:false,vars:{wj_gs_view:request}};
request.vars.wj_ty_proposer=sovereign;
regent.is_imprisoned=false;
assert(voter.check(block(gui.WJ_gs_seek_1,'is_valid'),sovereign,{root:sovereign}));
voter.execute(block(gui.WJ_gs_seek_1,'effect'),sovereign,{root:sovereign});
assert.equal(sovereign.vars.wj_gs_lobby,regent);
const realmChecks={
 is_vassal_or_below_of:(c,s,n)=>c.overlord===c['title:h_china'].holder&&n.value==='title:h_china.holder',
 is_tributary_of_suzerain_or_above:c=>!!c.tributary
};
const visitors=runner({triggers,primitives:{...realmChecks,WJ_ty_inner:c=>!!c.seat,WJ_ty_memorial_court:c=>!!c.court,WJ_ty_memorial_in_realm:c=>c.local}});
for (const tier of [2,3,4,5]){
 const official={court:true,is_alive:true,is_imprisoned:false,local:true,is_landed:true,overlord:sovereign,'title:h_china':{holder:sovereign},
  governmentFlags:['government_is_celestial'],highest_held_title_tier:tier,vars:{wj_gs_view:request}};
 const allowed=k=>visitors.check(triggers[k].children,official,{root:official});
 assert(allowed('WJ_gs_reader'));
 assert.equal(allowed('WJ_gs_can_lobby'),tier>=4);
 assert.equal(voter.check(block(gui.WJ_gs_seek_1,'is_valid'),official,{root:official}),tier>=4);
 assert(!voter.check(block(gui.WJ_gs_ballot_panel,'is_shown'),official,{root:official}));
 for(let n=0;n<5;n++)assert(!voter.check(block(gui['WJ_gs_vote_'+n],'is_valid'),official,{root:official}));
 const pvp={wj_gs_case:request,wj_ty_payer:official,wj_ty_member:regent,wj_gs_request:0.5};
 assert.equal(voter.check(triggers.WJ_gs_reply_valid.children,regent,pvp),tier>=4);
 official.local=false;assert(!allowed('WJ_gs_reader')&&!allowed('WJ_gs_can_lobby'));
 official.local=true;official.governmentFlags=[];assert(!allowed('WJ_gs_reader'));
 official.seat=true;assert(allowed('WJ_gs_can_lobby'));
 official.court=false;assert(!allowed('WJ_gs_reader'));
}
// A family title alone permits reading in this court, not lobbying or voting.
const familyReader=runner({triggers:{...triggers,...defs('common/scripted_triggers/WJ_tingyi_memorial_triggers.txt'),
 WJ_ty_inner:defs('common/scripted_triggers/WJ_tingyi_triggers.txt').WJ_ty_inner},primitives:{...realmChecks,WJ_ty_actual_seat:()=>false,always:(_,__,n)=>n.value==='yes'}});
const emperor={is_alive:true,highest_held_title_tier:6,governmentFlags:['government_is_celestial']};
const familyHead={is_alive:true,is_landed:false,highest_held_title_tier:1,governmentFlags:['government_is_celestial'],
 'title:h_china':{holder:emperor},top_liege:emperor,titles:[{is_noble_family_title:true}]};
const seesAgenda=()=>familyReader.check(block(gui.WJ_gs_agenda,'is_shown'),familyHead,{root:familyHead});
assert.deepEqual(block(gui.WJ_gs_allowed,'saved_scopes').map(n=>n.key),['wj_gs_reader']);
const seesPendant=reader=>familyReader.check(block(gui.WJ_gs_allowed,'is_shown'),{},{wj_gs_reader:reader});
assert(!seesPendant(undefined));
assert(seesPendant(familyHead));
assert(seesAgenda());
assert(!familyReader.check(triggers.WJ_gs_can_lobby.children,familyHead,{root:familyHead}));
familyHead.top_liege={};
assert(!seesAgenda());
assert(!seesPendant(familyHead));
familyHead.top_liege=emperor;
familyHead.tributary=true;assert(!seesAgenda()&&!seesPendant(familyHead));
familyHead.is_landed=true;assert(!seesAgenda()&&!seesPendant(familyHead));
familyHead.tributary=false;familyHead.overlord=emperor;assert(seesAgenda()&&seesPendant(familyHead));
emperor['title:h_china']={holder:emperor};assert(seesPendant(emperor));

// attachto positions an instance. Every custom HUD root needs exactly one startup registration.
const widgetDir=require('node:path').join(__dirname,'../gui/scripted_widgets');
const registrations=require('node:fs').readdirSync(widgetDir).filter(f=>f.endsWith('.txt'))
 .flatMap(f=>parse(read('gui/scripted_widgets/'+f)).children);
assert.match(hud,/^widget = \{\s*name = "WJ_gs_reminder"/m);
assert.deepEqual(registrations.filter(e=>e.value==='WJ_gs_reminder').map(e=>e.key),['gui/hud.gui']);
const pendant=hud.split('name = "WJ_gs_reminder"')[1].split('WJ_gs_agenda_rows_popup')[0];
for(const s of ['size = { 79 69 }','name = _mouse_enter','position = { 0 5 }','position = { 0 -5 }','next = shimmer','effect_shimmer.dds','Font_Size_Big','parentanchor = center','#color_yellow'])assert(pendant.includes(s),s);
assert.doesNotMatch(pendant,/badge\.dds|shortcut = "action_list"/);
// The pendant toggles its own agenda independently of the native suggestions list.
assert.match(pendant,/attachto = \{ widgetid = "WJ_gs_placer" \}\s+layer = hud_layer/);
assert.equal(hud.split('widgetid = "WJ_gs_placer"').length-1,2);
const popup=guoshi.split('type WJ_gs_agenda_rows_popup = widget {')[1].split('type WJ_gs_agenda_rows =')[0];
assert.doesNotMatch(pendant+popup,/ActionItemHandler|WJ_gs_fold_|WJ_gs_keep_native_closed/);
assert.deepEqual([...pendant.matchAll(/\bonclick\s*=\s*"([^"]+)"/g)].map(m=>m[1]),[
  "[GetScriptedGui('WJ_gs_agenda').Execute(GuiScope.SetRoot(GetPlayer.MakeScope).End)]"
]);
assert.match(popup,/^\s*visible = "\[GetPlayer\.MakeScope\.Var\('wj_gs_read_only'\)\.IsSet\]"/);
assert.match(popup,/name = "WJ_gs_close_agenda"[^]*?onclick = "\[GetScriptedGui\('WJ_gs_dismiss_agenda'\)\.Execute/);
assert.doesNotMatch(popup,/set_parent_size_to_minimum/);
assert.match(popup,/fixedgridbox = \{\s+parentanchor = top\|left addcolumn = 360 addrow = 100 maxhorizontalslots = 1/);
assert.match(popup,/button_standard = \{\s+size = \{ 360 96 \}[^]*?GetScriptedGui\('WJ_gs_read'\).Execute/);
assert.equal(popup.split("Min_float('(float)500', Multiply_float('(float)100', FixedPointToFloat(GetPlayer.MakeScope.ScriptValue('WJ_gs_count'))))").length-1,2);
const card=popup.split('button_standard = {')[1];
const fields=[...card.matchAll(/text_single = \{ position = \{ (\d+) (\d+) \} size = \{ (\d+) (\d+) \}.*alwaystransparent = yes/g)];
assert.equal(fields.length,6);
assert.match(card,/position = \{ 221 62 \}[^\n]+wj_ty_pq_bonus[^\n]+text = WJ_pq_badge/);
for(let i=0;i<fields.length;i++)for(const b of fields.slice(i+1)){
 const [,x,y,w,h]=fields[i].map(Number),[,u,v,a,c]=b.map(Number);
 assert(x+w<=u||u+a<=x||y+h<=v||v+c<=y,'agenda labels overlap');
}
for (const [,x,y,w,h] of fields) assert(+x + +w<=360 && +y + +h<=96);
const routes=guoshi.split('\n').filter(r=>r.includes("GetScriptedGui('WJ_gs_read').Execute")).map(r=>r.trim());
assert.equal(routes[0],routes[1]);
assert.equal(guoshi.split("GetScriptedGui('WJ_gs_read').Execute").length-1,2);
assert.match(guoshi,/Background_Letter_No_Frame[^]*Status_Suggestion/);
const laws7=defs('common/scripted_effects/WJ_ty_law_matters_effects.txt');
for (const [key,kind] of [['WJ_ty_law_prepare',10],['WJ_ty_law_bind_subject',3]]) {
 const branch=key==='WJ_ty_law_prepare'?block(laws7[key],'hidden_effect').find(e=>e.key==='if'):laws7[key].children.find(e=>e.key==='if');
 const conditions=block(branch,'limit');
 assert(conditions.findIndex(e=>e.value==='wj_ty_law_kind')>=0&&conditions.findIndex(e=>e.value==='wj_ty_law_kind')<conditions.findIndex(e=>e.key==='var:wj_ty_law_kind'));
 assert(!guards.check(conditions,{vars:{}}));
 assert(guards.check(conditions,{vars:{wj_ty_law_kind:kind,wj_ty_law_selected:'flag:x',wj_ty_emperor:player}}));
}

assert(!voter.check(block(gui.WJ_gs_seek_3,'is_valid'),sovereign,{root:sovereign}));
for(let i=0;i<7;i++){
 const button=guoshi.split('\n').find(row=>row.includes("GetScriptedGui('WJ_gs_seek_"+i+"').Execute"));
 assert.ok(button.includes('enabled =')&&button.includes('.IsValidTooltip('));
 assert.ok(!button.split('enabled =')[0].includes('.IsValid('));
 assert.ok(guoshi.includes('tooltip = WJ_gs_absent_'+i)&&guoshi.includes('tooltip = WJ_gs_chosen_'+i));
 assert.ok(!locLine('WJ_gs_chosen_'+i).includes('wj_gs_raw_'));
 assert(locLine('WJ_gs_chosen_'+i).includes('wj_gs_mode_'+i)&&locLine('WJ_gs_chosen_'+i).includes('WJ_gs_puppet_vote_'+i));
 assert(locLine('WJ_gs_puppet_vote_'+i).includes('wj_gs_voter_'+i));
}
assert.match(hud,/icons\/alerts\/WJ_guoshi\.dds/);
assert.doesNotMatch(hud.split('name = "WJ_gs_reminder"')[1].split('allow_outside')[0],/wj_ty_open|wj_gs_view/);
console.log('Guoshi: reopen, letter, locked AI agreement, score boundaries, 7 seats, draft isolation and expiry, parallel votes, preview, promises, 24 topics and entry references OK');


// Both drafts and stories must use the same timed marker, with no double charge at dispatch.
{
 const subjects=[
  'merit','gold','appointment','dismiss','village county revoke duke expand king',
  'district enlarge disband','command recall',Array.from({length:13},(_,i)=>'law_'+(i+1)).join(' '),
  'restore maocai','crime','arrest kin','censure','heir remove_heir empress remove_empress',
  'bar','seize','exile','depose','abdicate','amnesty','nine','pardon','war','route','era'
 ];
 const score=defs('common/script_values/WJ_tingyi_values.txt');
 const {WJ_ty_succession_completed}=defs('common/scripted_effects/WJ_ty_official_matters_effects.txt');
 const sim=runner({effects:{...parent,WJ_ty_succession_completed},values:score,onEffect(n,c){
  if(['WJ_ty_succession_context','WJ_ty_succession_notice','every_player'].includes(n.key))return true;
  // Verify calendar months as written. The harness only models expiry in years.
  if(n.key==='add_character_flag'&&n.children.some(x=>x.key==='months')){
   assert.deepEqual(n.children.map(x=>[x.key,x.value]),[['flag','wj_ty_recent_depose'],['months','3']]);
   (c.flags||=[]).push('wj_ty_recent_depose');return true;
  }
 }});
 for(const rawScore of [899,900]){
  const story=docket(),v=story.vars;
  Object.assign(v,{wj_ty_topic:24,wj_ty_emperor:{flags:['wj_ty_recent_era']},wj_gs_threshold:750,wj_gs_weight_1:rawScore-340,wj_gs_stance_1:1});
  engine.run('WJ_gs_tally',story);
  assert.equal(v.wj_gs_score,rawScore-150);
  assert(v.wj_gs_permitted);
  assert.equal(v.wj_gs_score>=v.wj_gs_threshold,rawScore===900);
  const lord={vars:{wj_gs_view:story,wj_gs_lobby:player,wj_gs_dir:1,wj_gs_gold:true}};
  const quote=engine.resolve('WJ_gs_forecast',lord);
  delete v.wj_ty_emperor.flags;engine.run('WJ_gs_tally',story);
  assert.equal(engine.resolve('WJ_gs_forecast',lord)-quote,150);
 }
 const raw=read('common/scripted_effects/WJ_gs_effects.txt');
 const producers=['WJ_tingyi','WJ_ty_justice','WJ_ty_official_matters','WJ_ty_military_matters','WJ_ty_war','WJ_ty_route','WJ_ty_peerage','WJ_tianjia_era'].map(file=>read('common/scripted_effects/'+file+'_effects.txt')).join('\n');
 assert(!raw.includes('WJ_ty_note_recent'));
 for(const [index,keys] of subjects.entries()){
  const topic=index+1,key=topic===3?'wj_ty_incumbent':[8,17,18,19,22,24].includes(topic)?'wj_ty_emperor':'wj_ty_target';
  for(const [i,name] of keys.split(' ').entries()){
   const person={is_alive:true,vars:{}},doc=docket(),slot=topic===8?'wj_ty_law_kind':'wj_ty_tier';
   Object.assign(doc.vars,{wj_ty_topic:topic,[slot]:i+1,[key]:person,wj_gs_extra:100,wj_gs_portfolio:100});
   if(topic===17||topic===18){
    const complete=()=>sim.run('WJ_ty_succession_completed',person,{current_date:10});
    person.vars.wj_ty_succ_kind=topic-16;
    person['title:h_china']={holder:person};
    complete();assert.equal(person.flags,undefined,'no transfer');
    person.vars.wj_ab_transferred=true;person['title:h_china'].holder={};
    complete();assert.equal(person.flags,undefined,'not the reigning emperor');
    person['title:h_china'].holder=person;
    complete();complete();assert.deepEqual(person.flags,['wj_ty_recent_'+name]);
    if(topic===17)assert.equal(person.expiry,undefined,'no three-year deposing flag');
   }else{
    assert(producers.includes('WJ_ty_note_recent = { TERM = '+name+' }'),name);
    sim.run('WJ_ty_note_recent',person,{current_date:10},{TERM:name});
   }
   if(topic!==17)assert.equal(person.expiry['wj_ty_recent_'+name],1105);
   assert.equal(sim.resolve('WJ_ty_recent_penalty',doc),-150,name);
   engine.run('WJ_gs_tally',doc);
   assert.equal(doc.vars.wj_gs_score,190,name);
   assert.equal(engine.resolve('WJ_gs_total_before_recent',doc),340);
   assert.equal(sim.resolve('WJ_ty_total',{vars:{wj_gs_resolving:doc}}),190);
   const ceiling=engine.resolve('WJ_gs_max',doc);
   cast(doc,player,-1,0);
   assert.equal(doc.vars.wj_gs_score,50);
   if(keys.includes(' ')){
    doc.vars[slot]=i?1:2;
    assert.equal(sim.resolve('WJ_ty_recent_penalty',doc),0);
    delete doc.vars[slot];
    assert.equal(sim.resolve('WJ_ty_recent_penalty',doc),0,'incomplete draft');
    doc.vars[slot]=i+1;
   }
   doc.vars[key]={vars:{}};
   assert.equal(sim.resolve('WJ_ty_recent_penalty',doc),0);
   delete doc.vars[key];
   assert.equal(sim.resolve('WJ_ty_recent_penalty',doc),0);
   doc.vars[key]=person;person.flags=[];
   engine.run('WJ_gs_tally',doc);
   assert.equal(doc.vars.wj_gs_score,200);
   assert.equal(engine.resolve('WJ_gs_max',doc),ceiling);
  }
 }
 assert(locLine('WJ_gs_case').includes('本议'));
 assert(locLine('WJ_gs_score_tt').includes('WJ_gs_recent_line'));
 assert(!read('localization/simp_chinese/WJ_tingyi_l_simp_chinese.yml').includes('WJ_ty_era_reconsider'));
 assert.match(read('common/scripted_effects/WJ_chancellor_lifecycle_effects.txt'),/WJ_ty_preview_chancellor_departure\s+hidden_effect\s*=\s*\{\s*always_fire_councillor\s*=\s*scope:wj_cx_departing/);
 console.log('PASS: 24 topics, 49 action/subject combinations, expiration, empty office and one deduction on dispatch.');
}

// Old cases are migrated only once. A paid AI vote keeps its bonus and a human keeps their exact choice.
{
 const member={vars:{},is_ai:false}, owner={vars:{wj_ty_seat_0:member}};
 const seat=runner({effects,values:{...values,WJ_ty_weight_0:100,WJ_ty_row_mode:0,WJ_ty_attitude_0:0.5,WJ_ty_agreement_0:40}});
 for(const choice of ['default','paid','manual','promise','lock']){
  const story={vars:{wj_ty_topic:24,wj_ty_seat_0:member,wj_gs_mode_0:0,wj_gs_extra:50,wj_gs_voter_0:member,wj_gs_raw_0:-150,wj_gs_stance_0:-1,wj_gs_military:-1}};
  const v=story.vars;
  if(choice!=='default')v.wj_gs_vote_0=true;
  if(choice==='paid'){v.wj_gs_lobby_add_0=50;v.wj_gs_paid_0=true;}
  if(choice==='promise')v.wj_gs_promise_0=-1;
  if(choice==='lock')v.wj_gs_lock_0=true;
  seat.run('WJ_gs_seat',owner,{wj_gs_case:story,wj_ty_operator:owner},{I:0});
  assert.equal(v.wj_gs_stance_0,choice==='default'?0.5:choice==='paid'?1:-1,choice);
  assert.equal(v.wj_gs_raw_0,choice==='paid'?90:40);
  if(choice==='promise')assert.equal(v.wj_gs_promise_0,-1);
  if(choice==='lock')assert(v.wj_gs_lock_0);
 }
 for(let i=0;i<7;i++)for(const requested of [-1,-.5,0,.5,1]){
  const story=docket(), master={vars:{}},j=(i+1)%7;
  Object.assign(story.vars,{['wj_gs_voter_'+i]:master,['wj_gs_voter_'+j]:master,['wj_gs_mode_'+j]:4});
  cast(story,master,requested,0);
  assert.equal(story.vars['wj_gs_stance_'+i],requested);
  assert.equal(story.vars['wj_gs_stance_'+j],requested);
  assert.equal(story.vars['wj_gs_mode_'+j],4);
 }
}

// Real filing and personnel commit effects, independently of the archived instant-submit fixtures.
{
 const fees=defs('common/script_values/WJ_ty_peerage_values.txt');
 const payer=runner({effects,values:fees,onEffect(n,c,s){
  const currency={add_prestige:'prestige',remove_short_term_gold:'gold',change_influence:'influence'}[n.key];
  if(!currency)return false;
  c[currency]+=(currency==='gold'?-1:1)*payer.number(n,c,s);
  return true;
 }});
 for(const [topic,tier,gold,prestige,influence] of [[5,1,0,100,20],[5,4,0,300,50],[9,1,10,20,0]]){
  const petitioner={gold:100,prestige:2000,influence:1000,vars:{wj_ty_topic:topic,wj_ty_tier:tier,wj_ty_memorial:true}};
  petitioner.vars.wj_ty_proposer=petitioner;
  payer.run('WJ_gs_filing_cost',petitioner,{});
  assert.deepEqual([petitioner.gold,petitioner.prestige,petitioner.influence],[100-gold,2000-prestige,1000-influence]);
  assert(!petitioner.flags);
 }
 const appoint=runner({effects:parent,onEffect:n=>['WJ_ty_political_after_personnel','WJ_ty_notice_success','trigger_event','WJ_ty_finish_case'].includes(n.key)});
 for(const mode of [1,2]){
  const official={vars:{},is_alive:true},incumbent={vars:{},is_alive:true};
  const actor={vars:{wj_ty_topic:3,wj_ty_office:2,wj_ty_target:official,wj_ty_incumbent:incumbent,wj_ty_appointment_mode:mode}};
  const sc={wj_ty_result_topic:3,wj_ty_target:official,current_date:22};
  appoint.run('WJ_ty_commit_success',actor,sc);
  assert.equal(official.expiry.wj_ty_recent_appointment,1117);
  assert.equal(!!incumbent.flags,mode===2);
  assert.equal(engine.resolve('WJ_ty_recent_penalty',actor),mode===2?-150:0);
  actor.vars.wj_ty_incumbent=official;
  assert.equal(engine.resolve('WJ_ty_recent_penalty',actor),-150);
  sc.current_date=200;appoint.run('WJ_ty_commit_success',actor,sc);
  assert.deepEqual(official.flags,['wj_ty_recent_appointment']);
  assert.equal(official.expiry.wj_ty_recent_appointment,1295);
 }
}
