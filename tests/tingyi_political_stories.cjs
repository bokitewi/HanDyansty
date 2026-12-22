'use strict';
// node tests/tingyi_political_stories.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { parse, read, byName, one, runner } = require('./helpers/ck3_effect_harness');
const mod = path.resolve(__dirname, '..');
const effects = 'common/scripted_effects/';
const active = file => read(file).replace(/^\uFEFF/, '').replace(/#.*/g, '');
// Exercise the previous routes only in memory. Keep LC_OFF lines inactive.
const beforePause = file => read(file).replace(/^.*# POL_GUARD\r?\n/gm,'').replace(/^# POL_OFF /gm,'');
const defs = file => byName(parse(beforePause(file)));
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
assert.equal(paused.size,198);
for (const ns of ['hd_ecp','hd_qc']) {
  assert.equal([...paused].filter(id=>id.startsWith(ns+'.')).length,ns==='hd_ecp'?90:89);
}
for (const f of all.filter(f => /^(common|events)\/.*\.txt$/.test(f))) {
  const s=active(f);
  for (const m of s.matchAll(/\b(hd\w+\.\d+)\b(?!\.)/g)) assert(!paused.has(m[1]),f+' still uses '+m[1]);
  assert.doesNotMatch(s,/\bhd_(?:ecp|qc)_\w+_effect\b|\bhdn_sd_shouchan_decision\b/,f);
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
console.log('270 paused events checked. Archived routes, petition handover, refusal and stale callbacks OK');
