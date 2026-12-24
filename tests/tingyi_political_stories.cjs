'use strict';
// node tests/tingyi_political_stories.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { parse, read, byName, one, runner } = require('./helpers/ck3_effect_harness');
const mod = path.resolve(__dirname, '..');
const effects = 'common/scripted_effects/';
const active = file => read(file).replace(/^\uFEFF/, '').replace(/#.*/g, '');
// 仅在排查已淘汰的接口时读取暂停稿，运行检查直接使用生效定义。
const beforePause = file => read(file).replace(/^.*# POL_GUARD\r?\n/gm,'').replace(/^# POL_OFF /gm,'');
const defs = file => byName(parse(read(file)));
const oldCode = file => beforePause(file).replace(/#.*/g,'');
const all = ['common', 'events', 'localization'].flatMap(dir =>
  fs.readdirSync(path.join(mod, dir), {recursive:true}).map(f => dir + '/' + f.replaceAll('\\','/')));
const archived = all.filter(f => /\/zz_hd_lc.*\.(txt|yml)$/.test(f));
assert.equal(archived.length, 23);
let count = 0;
for (const f of archived) {
  assert.equal(active(f).replace('l_simp_chinese:', '').trim(), '', f);
  count += (read(f).match(/^# LC_OFF hd_lc\.\d+ = \{/gm) || []).length;
}
assert.equal(count,72);
const paused = new Set();
for (const f of all.filter(f => /^events\/.*\.txt$/.test(f))) {
  for (const m of read(f).matchAll(/^# POL_OFF ([\w]+\.\d+)\s*=\s*\{/gm)) paused.add(m[1]);
}
assert.equal(paused.size,107);
assert.equal([...paused].filter(id=>id.startsWith('hd_qc.')).length,88);
const paths = defs(effects+'zz_hd_ecp_effects.txt');
const events = new Set();
for (const f of all.filter(f => /^events\/zz_hd_ecp_.*\.txt$/.test(f))) {
  const file=parse(read(f));
  assert.equal(one(file,'namespace').value,'hd_ecp');
  for (const {key} of file.children.filter(n=>n.key.startsWith('hd_ecp.'))) {
    assert(!events.has(key),key);
    events.add(key);
  }
}
assert.equal(events.size,90);
assert(defs('events/zz_hd_qc_core_events.txt')['hd_qc.5013']);
assert(defs(effects+'zz_hd_qc_ending_effects.txt').hd_qc_taocuan_wars_effect);
const omens=one(defs('common/on_action/zz_hd_ecp_on_actions.txt').hd_ecp_omen_pulse,'random_events');
assert.equal(omens.children.length,8);
for (const {value} of omens.children) assert(events.has(value),value);
for (const f of all.filter(f => /^(common|events)\/.*\.txt$/.test(f))) {
  const s=active(f);
  for (const m of s.matchAll(/\b(hd\w+\.\d+)\b(?!\.)/g)) assert(!paused.has(m[1]),f+' still uses '+m[1]);
  assert.doesNotMatch(s,/\bhd_qc_(?!taocuan_wars_effect\b)\w+_effect\b|\bhdn_sd_shouchan_decision\b/,f);
  for (const m of s.matchAll(/\bhd_ecp\.\d+\b(?!\.)/g)) assert(events.has(m[0]),f+' missing '+m[0]);
}
assert.match(active(effects+'zz_hd_ec_effects.txt'),/hd_ec_collapse_effect\s*=\s*yes/);
assert.match(active(effects+'zz_hdl_zq_effects.txt'),/id\s*=\s*hdl_zq\.\$NEXT\$/);
assert.match(active(effects+'zz_hd_smy_effects.txt'),/hd_smy_check_henei_ai_effect\s*=\s*yes/);
const depose=byName(parse(read('events/hd_dc_kit_ten_events.txt')))['hd_dc_ten.0051'];
assert(one(one(depose,'trigger'),'NOT').children.some(n=>n.key==='title:h_china.holder'&&n.value==='scope:target'));
for (const f of all.filter(f => /\/zz_hd_(qc|ecp).*\.txt$/.test(f))) {
  assert.doesNotMatch(oldCode(f), /\b(?:story_hd_lc|hd_lc[._]\w+|hd_ecp_lc_active_trigger|hd_qc_lord_in_succession_strife_trigger|hd_ecp_grant_zhoumu_effect|hd_qc_jiuxi_issue_effect|hd_ecp_wj_shanrang_begin_effect|hd_ecp_wj_offer_jiuxi_effect|hd_ecp_end_shanrang_effect)\b/, f);
  parse(read(f));
}
const qc = defs(effects+'zz_hd_qc_effects.txt');
const ecp = defs(effects+'zz_hd_ecp_ending_effects.txt');
const opts = defs('events/zz_hd_ecp_p1_events.txt');
const walk = n => [n,...(n.children||[]).flatMap(walk)];
function has(n,k) { assert(walk(n).some(p=>p.key===k), n.key+' must call '+k); }
const quarter = defs(effects+'zz_hd_ec_effects.txt').hd_ec_quarterly_effect;
has(quarter,'hd_ecp_quarterly_effect');
has(quarter,'hd_ecp_collapse_deferred_effect');
has(paths.hd_ecp_quarterly_effect,'hd_ecp_st_try_enter_effect');
assert(walk(paths.hd_ecp_quarterly_effect).some(n=>n.value==='hd_ecp_omen_pulse'));
for (let i=1;i<=5;i++) {
  const first=i*1000+1;
  const entry=walk(paths.hd_ecp_st_try_enter_effect).find(n=>n.key==='hd_ecp_st_enter_effect'&&one(n,'PATH').value==='p'+i);
  assert.equal(Number(one(entry,'FIRST').value),first);
  assert(paths['hd_ecp_pick_actor_p'+i+'_effect']);
  assert(walk(paths.hd_ecp_st_fire_node_effect).some(n=>n.value==='hd_ecp.'+first));
}
// 1013 由自立结局直接送达。其余主线节点都要由推进器发出，且事件须接受同一编号。
{
  const sent=[];
  const r=runner({effects:paths,triggers:{},values:{hd_ecp_now_value:1920},
    primitives:{hd_ecp_alien_to_trigger:()=>true},onEffect(n,ctx){
      if(n.key!=='trigger_event') return n.key==='debug_log'||n.key==='debug_log_date';
      sent.push([n.value,ctx]);
      return true;
    }});
  for(let i=1;i<=5;i++) {
    const route=defs('events/zz_hd_ecp_p'+i+'_events.txt');
    for(const id of Object.keys(route).filter(k=>k.startsWith('hd_ecp.'+i)&&k!=='hd_ecp.1013')) {
      const step=Number(id.split('.')[1]);
      assert(walk(route[id]).some(n=>n.key==='hd_ecp_event_ok_trigger'&&Number(one(n,'STEP').value)===step),id);
      const scopes={hd_ecp_actor:{},hd_ecp_emperor:{},hd_ecp_hu:{}};
      const story={vars:{hd_ecp_step:step}};
      r.run('hd_ecp_st_fire_node_effect',story,scopes);
      assert.equal(story.vars.hd_ecp_step,-step);
      assert.deepEqual(sent.map(([event])=>event),[id]);
      const [,recipient]=sent.pop();
      if(step===4013||step===4014) {
        assert.equal(recipient,scopes.hd_ecp_hu);
        scopes.hd_ecp_p4_hu_keep={is_alive:true,is_landed:true};
        story.vars.hd_ecp_step=step;
        r.run('hd_ecp_st_fire_node_effect',story,scopes);
        assert.equal(sent.pop()[1],scopes.hd_ecp_p4_hu_keep);
      }
    }
  }
}
// 用给定的候选分数执行实际选路、冷却、平息与崩解判断。
{
  const triggers=defs('common/scripted_triggers/zz_hd_ecp_triggers.txt');
  const out=[], values={}, primitives={};
  const r=runner({effects:paths,triggers:{hd_ecp_st_cd_ok_trigger:triggers.hd_ecp_st_cd_ok_trigger},
    values,primitives,onEffect(n,ctx,scopes,params){
      if(n.key==='save_temporary_scope_value_as') return r.check([n],ctx,scopes,params);
      if(n.key==='hd_ecp_st_enter_effect') out.push(one(n,'PATH').value);
      else if(n.key==='hd_ecp_st_finish_effect') out.push(one(n,'RESULT').value);
      else if(n.key==='hd_ec_collapse_effect'||n.key==='hd_ecp_st_calm_effect') out.push(n.key);
      else return n.key==='debug_log';
      return true;
    }});
  function choose(scores,vars={}) {
    scores.forEach((score,i)=>{
      values['hd_ecp_p'+(i+1)+'_score_value']=score;
      primitives['hd_ecp_st_p'+(i+1)+'_possible_trigger']=()=>score!=null;
    });
    r.run('hd_ecp_st_try_enter_effect',{vars,current_year:160});
    return out.splice(0);
  }
  for(let i=0;i<5;i++) {
    const scores=Array(5).fill(65);
    scores[i]=80;
    assert.deepEqual(choose(scores),['p'+(i+1)]);
  }
  assert.deepEqual(choose(Array(5).fill(null)),[]);
  const cd={};
  for(const i of [2,1,3,4,5]) {
    assert.deepEqual(choose(Array(5).fill(70),cd),['p'+i]);
    cd['hd_ecp_cd_p'+i]=161;
  }
  assert.deepEqual(choose(Array(5).fill(70),cd),[]);
  for(const [checks,caps,force] of [[4,2,false],[7,2,false],[8,0,true],[0,3,true]]) {
    r.run('hd_ecp_collapse_deferred_effect',{vars:{hd_ec_doom_checks:checks},hd_ec_capped_count_value:caps});
    assert.deepEqual(out.splice(0),force?['backstop','hd_ec_collapse_effect']:[]);
  }
  const vars={hd_ecp_calm_since:1,hd_ec_court:44,hd_ec_unrest:44,hd_ec_fiscal:44,hd_ec_frontier:44};
  for(const months of [8,9]) {
    r.run('hd_ecp_st_calm_check_effect',{vars,hd_ecp_calm_months_value:months});
    assert.deepEqual(out.splice(0),months===9?['hd_ecp_st_calm_effect']:[]);
  }
  vars.hd_ec_court=45;
  r.run('hd_ecp_st_calm_check_effect',{vars,hd_ecp_calm_months_value:9});
  assert(!('hd_ecp_calm_since' in vars));
  assert.deepEqual(out,[]);
}
function option(id,suffix) { const ev='hd_ecp.'+id; return opts[ev].children.find(n=>n.key==='option'&&one(n,'name').value===ev+'.'+suffix); }
for (const [id,topic] of [[1006,20],[1009,18]]) {
  const n=walk(option(id,'a')).find(n=>n.key==='hd_ecp_submit_court_effect');
  assert.equal(Number(one(n,'TOPIC').value),topic);
  assert.equal(Number(one(n,'STEP').value),id);
}
assert(walk(option(1003,'a')).some(n=>n.key==='trigger_event'&&n.value==='hd_ecp.0314'));
has(option('0314','a'),'hd_story_petition_effect');
has(qc.hd_story_petition_effect,'WJ_pq_draft_ok');
has(qc.hd_story_petition_effect,'WJ_pq_register');
has(qc.hd_story_court_effect,'WJ_gs_file');
has(qc.hd_story_court_effect,'WJ_gs_restore');
has(qc.hd_story_court_effect,'WJ_ty_route_prepare');
for (const f of ['zz_hd_ecp_ending_effects','zz_hd_qc_effects','zz_hd_qc_ending_effects'])
  assert.doesNotMatch(oldCode(effects+f+'.txt'), /name\s*=\s*wj_ty_(?:nine_offer|succ_kind|succ_author|succ_emperor|succ_crown)|hd_ecp_shanrang_exec_effect\s*=\s*\{\s*LEVEL\s*=\s*2/);
const guo = defs('common/story_cycles/WJ_guoshi.txt');
for(const type of ['WJ_gs_case','WJ_pq_request'])has(one(guo[type],'on_end'),'hd_ecp_docket_closed_effect');
const rites = defs(effects+'WJ_ty_official_matters_effects.txt');
for(const which of ['succession_submit','nine_submit']) has(rites['WJ_ty_'+which],'hd_ecp_bind_rite_effect');
for(const which of ['succession_clear','nine_decline','nine_expire','nine_rite_third'])has(rites['WJ_ty_'+which],'hd_ecp_rite_end_effect');
has(defs(effects+'WJ_abdication_effects.txt').WJ_ab_transfer,'hd_ecp_rite_end_effect');
assert.doesNotMatch(oldCode(effects+'zz_hd_ecp_ending_effects.txt'),/vassal_contract_set_obligation_level\s*=\s*\{.*celestial_provinces.*level\s*=\s*7/);

// Run the actual link, rejection and ritual branches, substituting only the outside effects.
function fixture(step) {
  const crown={}, person=()=>({vars:{},'title:h_china':crown});
  const old=crown.holder=person(), actor=person(), docket=person(), story=person(), out=[];
  story.story_owner=old;
  Object.assign(story.vars,{hd_ecp_actor:actor,hd_ecp_step:-step,hd_ecp_path:'flag:p1',hd_ecp_docket:docket});
  docket.vars.hd_ecp_origin=story;
  docket.vars.wj_ty_target=actor;
  docket.vars.wj_ty_topic=step===1003?17:step===1006?20:18;
  const s={root:old,wj_gs_case:docket,wj_ab_old_emperor:old};
  const r=runner({effects:ecp,triggers:{},values:{},onEffect(n){
    switch(n.key){
      case 'hd_ecp_st_finish_effect':out.push(one(n,'RESULT').value);break;
      case 'hd_ecp_goto_effect':case 'hd_ecp_goto_soon_effect':out.push(Number(one(n,'STEP').value));break;
      case 'hd_ecp_st_abort_effect':out.push('abort');break;
      case 'trigger_event':out.push(one(n,'id').value);break;
      case 'hd_ecp_wj_fief_prompt_effect':case 'hd_ec_change_effect':case 'hd_ec_transfer_effect':
      case 'hd_ec_story_add_effect':case 'hd_ecp_bloc_ascend_effect':case 'hd_ecp_bloc_fall_loyalists_effect':out.push(n.key);break;
      default:return false;
    }
    return true;
  }});
  const p={KIND:step===1006?'nine':'throne',STEP:step};
  return {crown,old,actor,story,docket,out,s,
    close:()=>r.run('hd_ecp_docket_closed_effect',docket,s),
    send:()=>r.run('hd_ecp_bind_rite_effect',actor,s,p),
    done:ok=>r.run('hd_ecp_rite_end_effect',actor,s,{...p,SUCCESS:ok?'yes':'no'})};
}
for(const [step,end] of [[1003,1004],[1006,1007],[1009,'abort']]){
  const w=fixture(step);w.close();w.close();assert.deepEqual(w.out,[end]);
  const stale=fixture(step);stale.story.vars.hd_ecp_docket={};stale.close();assert.deepEqual(stale.out,[]);
}
for(const step of [1006,1009])for(const ok of [false,true]){
  const w=fixture(step);w.send();w.close();assert.deepEqual(w.out,[]);
  if(ok&&step===1009)w.crown.holder=w.actor;
  w.done(ok);w.done(ok);
  if(step===1006)assert.deepEqual(w.out,ok?['hd_ecp_wj_fief_prompt_effect','hd_ec_change_effect',1007]:[1007]);
  else assert.deepEqual(w.out,ok?['hd_ecp_bloc_ascend_effect','hd_ecp_bloc_fall_loyalists_effect','hd_ecp.0020','shanrang']:['abort']);
}
{
  const w=fixture(1009);w.send();w.done(true);assert.deepEqual(w.out,['abort'],'no settlement before actual handover');
}
{
  const w=fixture(1003);w.crown.holder=w.actor;
  Object.assign(w.actor.vars,{wj_ty_succ_kind:1,wj_ab_transferred:true,wj_pq_throne:w.docket});
  w.close();w.close();assert.deepEqual(w.out,['hd_ec_transfer_effect','hd_ec_story_add_effect','feili']);
}
// Delayed regicide belongs to the same currently-owned story, victim and route node.
{
  const triggers=defs('common/scripted_triggers/zz_hd_ecp_triggers.txt');
  const core=defs('events/zz_hd_ecp_core_events.txt');
  const pending='hd_ecp_regicide_pending_trigger', judgment='hd_ecp_regicide_judgment_valid_trigger';
  const runLog=[];
  let r;
  r=runner({effects:paths,triggers,values:{},
    primitives:{
      any_owned_story:(ctx,s,n)=>ctx.stories.some(st=>r.check(n.children,st,s)),
      story_type:(ctx,s,n)=>ctx.kind===n.value,
      is_imprisoned_by:(ctx,s)=>ctx.imprisoner===s.hd_ecp_rg_killer,
    },
    onEffect(n){runLog.push(n.key);return true;}
  });
  function fixture(path) {
    const crown={}, victim={is_alive:true,is_imprisoned:path===4,'title:h_china':crown},
      killer={is_alive:true,is_imprisoned:false,'title:h_china':crown};
    crown.holder=victim;
    if(path===4) victim.imprisoner=killer;
    const story={kind:'story_hd_empire_crisis',story_owner:victim,vars:{
      hd_ecp_path:'flag:p'+path,hd_ecp_step:path===4?-4014:-5007,hd_ecp_actor:killer
    }};
    victim.stories=[story];
    const scopes={hd_ecp_rg_story:story,hd_ecp_rg_victim:victim,hd_ecp_rg_killer:killer,hd_ecp_rg_fail_step:path===4?4009:5009};
    const check=()=>r.check(triggers[pending].children,victim,scopes);
    return {victim,killer,crown,story,scopes,check};
  }
  for(const path of [4,5]) {
    assert(fixture(path).check(),'valid path '+path);
    for(const change of [
      f=>f.crown.holder={}, f=>f.victim.is_alive=false, f=>f.killer.is_alive=false,
      f=>f.killer.is_imprisoned=true, f=>f.victim.stories=[],
      f=>f.story.vars.hd_ecp_step=999, f=>f.story.vars.hd_ecp_path='flag:p1',
      f=>f.story.vars.hd_ec_ending=1, f=>f.story.vars.hd_ec_handover=1,
      f=>delete f.scopes.hd_ecp_rg_killer, f=>delete f.scopes.hd_ecp_rg_story,
      f=>f.scopes.hd_ecp_rg_fail_step=1,
      ...(path===4?[f=>f.victim.imprisoner={}]:[f=>f.story.vars.hd_ecp_actor={},
                                             f=>delete f.story.vars.hd_ecp_actor])
    ]){
      const f=fixture(path);change(f);assert(!f.check());
      runLog.length=0;r.run('hd_ecp_regicide_resolve_effect',f.victim,f.scopes);
      assert.deepEqual(runLog,['debug_log'],'stale event must not perform any mutation');
    }
  }
  for(const [id,g,num] of [['hd_ecp.0301',pending,6],['hd_ecp.0302',judgment,3]]){
    const options=core[id].children.filter(n=>n.key==='option');
    assert.equal(options.length,num+1);
    assert(walk(one(core[id],'trigger')).some(n=>n.key===g&&n.value==='yes'));
    for(const op of options.slice(0,num)){
      assert(walk(one(op,'trigger')).some(n=>n.key===g&&n.value==='yes'));
      assert(walk(one(one(op,'if'),'limit')).some(n=>n.key===g&&n.value==='yes'));
    }
    assert.equal(one(options[num],'name').value,'OK_BUTTON');
    assert(walk(one(options[num],'trigger')).some(n=>n.key===g&&n.value==='no'));
  }
  const zuiji=walk(ecp.hd_ecp_end_zuiji_effect).find(n=>n.key==='add_character_modifier');
  assert.equal(one(zuiji,'modifier').value,'hd_authority_crisis_minor_modifier');
  assert.equal(one(zuiji,'years').value,'10');
  const penalty=defs('common/modifiers/hd_cycle_modifiers.txt').hd_authority_crisis_minor_modifier;
  assert.equal(Number(one(penalty,'monthly_prestige_gain_mult').value),-.25);
  assert.equal(Number(one(penalty,'monthly_influence_mult').value),-.25);
}
console.log('帝国危机五条路线、征兆、请愿交接、拒绝与过期回调检查通过。');
