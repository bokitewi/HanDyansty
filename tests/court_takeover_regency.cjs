'use strict';
const assert = require('node:assert/strict');
const { read, parse, byName, one, runner } = require('./helpers/ck3_effect_harness');
const defs = file => byName(parse(read(file)));
const court = defs('common/scripted_effects/hd_court_regent_effects.txt');
const ministry = defs('common/scripted_effects/WJ_ministry_override_effects.txt');
const wartimeNominee = defs('common/scripted_triggers/WJ_chancellor_triggers.txt').WJ_cx_wartime_nominee.children;
const takeover = court.hd_court_takeover_effect.children;
const early = takeover.find(node => node.key === 'scope:hd_court_new_regent');
const final = takeover.find(node => node.children?.some(child => child.key === 'scope:hd_court_new_regent' &&
  child.children.some(effect => effect.key === 'WJ_install_secretariat_minister_effect')));
const physicalTransfers = takeover.filter(node => node.key === 'resolve_title_and_vassal_change');
assert(takeover.indexOf(early) > takeover.indexOf(physicalTransfers[0]));
assert(takeover.indexOf(final) > takeover.indexOf(physicalTransfers[1]));
const notification = one(one(final,'scope:hd_court_new_regent').children.find(n=>n.children?.some(x=>x.key==='every_player')), 'every_player');
assert.equal(one(notification, 'trigger_event').value, 'hd_court.0001');
const occupation = one(court.hd_court_occ_seize_effect, 'if');
assert.equal(one(one(one(occupation, 'else'), 'hd_court_takeover_effect'), 'MINIMUM_SWING').value, '60');

const law = 'WJ_grand_chengxiang_law';
const position = 'WJ_minister_cheng_xiang';
const hanKey = 'title:h_china';
const officeKey = 'title:e_WJ_minister_cheng_xiang';
const engine = runner({
  effects: { ...defs('common/scripted_effects/hd_dc_kit_ten_effects.txt'), ...defs('common/scripted_effects/WJ_abdication_effects.txt'), ...court, ...ministry, ...defs("common/scripted_effects/WJ_chancellor_lifecycle_effects.txt") },
  triggers: {
  WJ_fief_chancellor_successor: defs('common/scripted_triggers/WJ_real_fief_triggers.txt').WJ_fief_chancellor_successor,
    ...defs('common/scripted_triggers/WJ_chancellor_triggers.txt'),
    ...defs('common/scripted_triggers/hd_court_triggers.txt'),
    ...defs('common/scripted_triggers/WJ_regency_manual_triggers.txt'),
  },
  primitives: {
    has_council_position: (c, s, n) => c.position === n.value,
    is_councillor_of: (c, s, n) => c.councilOwner === engine.resolve(n.value, c, s),
    diarch: (c,s,n) => c.diarch === engine.resolve(n.value,c,s),
    is_diarch_of_target: (c, s, n) => engine.resolve(n.value, c, s).diarch === c,
    has_active_diarchy: c => Boolean(c.diarchy),
    has_diarchy_type: (c, s, n) => c.diarchy === n.value,
    has_realm_law: (c, s, n) => c.law === n.value,
    has_dlc_feature: () => true,
    is_diarch_valid_trigger: c => c.nativeEligibility,
    NAND: (c,s,n,p) => !engine.check(n.children,c,s,p),
    is_participant: (c,s,n)=>c.joined===engine.resolve(n.value,c,s),
    is_at_war_with: (c,s,n) => (c.wars||[]).includes(engine.resolve(n.value,c,s)),
    using_cb: (war, _, n) => war.cb === n.value,
    tier: (title, _, n) => title.tier === n.value,
    county_controller: (county, s, n) => county.controller === engine.resolve(n.value, county, s),
  },
  onEffect(node, c, s) {
    switch (node.key) {
      case 'add_defender': c.joined=engine.resolve(node.value,c,s);break;
      case 'trigger_event': c.queued=one(node,'id').value;break;
      case 'clear_puppet_status': delete c.puppeteer;break;
      case 'remove_puppet_modifiers_effect': c.cleaned=true;break;
      case 'destroy_title': {
        const office=engine.resolve(node.value,c,s);assert(office===c[officeKey]&&office.holder===c);
        delete office.holder;office.is_title_created=false;c.titles=c.titles.filter(t=>t!==office);break;
      }
      case 'set_puppet':
        const target = engine.resolve(one(node, 'target').value,c,s); c.attempts=(c.attempts||0)+1;
    if(target.is_ai)target.puppeteer=c; // native engine boundary
        break;
      case 'hd218_grant_chengxiang_effect':
        if (!c.titles.includes(c[officeKey])) c.titles.push(c[officeKey]);
        c[officeKey].holder = c; c[officeKey].is_title_created=true;
        break;
      case 'got_minister_position_effect':
        // Model the council accepting an already-landed title holder under the right liege.
        if (c.acceptsSeat && c[hanKey].holder === c.liege) {
          c.position = position;
          c.councilOwner = c.liege;
          engine.run('WJ_cx_take_control',c,s);
        }
        break;
      case 'try_start_diarchy': c.diarchy = node.value; break;
      case 'add_realm_law_skip_effects': c.law = node.value; break;
      case 'switch':
        engine.execute(one(node, c.law).children, c, s);
        break;
      case 'set_diarch': c.diarch = engine.resolve(node.value, c, s); break;
      case 'set_diarchy_swing': c.diarchy_swing = Number(node.value); break;
      case 'WJ_zw_grant_chancellor': c.militaryChecked = true; break;
      case 'add_character_flag': if (node.children) c.tenure = one(node, 'flag').value; else c.flags.push(node.value); break;
      case 'every_player': c.notified = true; break;
      case 'debug_log': c.diagnostic = node.value; break;
      default: return false;
    }
    return true;
  },
});

for (const [swing, acceptsSeat, isAi, nativeEligibility] of [[12, true, true, false], [87, true, true, false],
  [12, false, true, false], [12, true, false, false]]) {
  const gov = ['government_is_celestial'];
  const emperor = { is_ai: isAi, highest_held_title_tier: 6, governmentFlags: gov, diarchy_swing: swing };
  const han = { holder: emperor, vars: {} };
  const office = {};
  han[officeKey] = office;
  Object.assign(emperor, { [hanKey]: han, [officeKey]: office, titles: [han] });
  const incoming = {
    [hanKey]: han, [officeKey]: office, titles: [], governmentFlags: gov, acceptsSeat, nativeEligibility,
    is_alive: true, is_adult: true, is_imprisoned: false, is_incapable: false, liege: emperor, top_liege: emperor,
    flags: ['hd_court_installing_wartime_chancellor'],
  };
  const scope = { root: incoming, hd_court_new_regent: incoming, hd_court_emperor: emperor };
  // The lifetime regency also grants the real office, with no prior puppet required.
  const scripted = {...incoming, flags:[], titles:[]};
  const courtHolder={...emperor,vars:{}}, courtTitle={holder:courtHolder,vars:{hd_dc_ten_qjc_regent:scripted}};
  const seatTitle={is_title_created:false};
  Object.assign(courtHolder,{[hanKey]:courtTitle,[officeKey]:seatTitle,titles:[courtTitle]});
  Object.assign(scripted,{[hanKey]:courtTitle,[officeKey]:seatTitle,liege:courtHolder,top_liege:courtHolder,nativeEligibility:true});
  const appoint=defs('common/scripted_effects/hd_dc_kit_ten_effects.txt').hd_dc_kit_ten_install_regent_effect;
  engine.execute(appoint.children,courtHolder,{root:courtHolder});
  assert.equal(scripted.attempts||0,Number(acceptsSeat));
  assert.equal(courtHolder.puppeteer,acceptsSeat&&isAi?scripted:undefined);
  assert.equal(seatTitle.holder===scripted,acceptsSeat);
  assert(!scripted.flags.length);
  if (swing===12 && acceptsSeat && isAi) {
    // The next-day event may restore the law. It may not take a different controller's puppet.
    const replacement={};
    Object.assign(courtHolder,{puppeteer:replacement,law:'grand_chancellor_law',diarch:{},flags:[],is_alive:true});
    engine.run('hd_dc_kit_ten_regent_repair_check_effect',courtHolder,{root:courtHolder});
    assert.equal(courtHolder.queued,'hd_dc_ten.0032');
    const evt=defs('events/hd_dc_kit_ten_events.txt')[courtHolder.queued];
    engine.execute(one(evt,'immediate').children,courtHolder,{root:courtHolder});
    assert.equal(scripted.attempts,1); assert(courtHolder.puppeteer===replacement);
    assert(courtHolder.diarch===scripted && courtHolder.law===law);
    const swaps=defs('common/scripted_effects/zz_hd_253_history_effects.txt');
    for(const id of ['hd253_feifang_do_effect','hd253_swap_emperor_effect']){
      const fresh={...courtHolder,vars:{},diarch:undefined,puppeteer:undefined,law:undefined,diarchy_swing:0};
      courtTitle.holder=fresh;Object.assign(scripted,{liege:fresh,top_liege:fresh,councilOwner:fresh});
      const before=scripted.attempts;
      engine.execute([one(swaps[id],'hd_court_install_regency_effect')],scripted,{root:scripted});
      assert(scripted.attempts===before+1 && fresh.puppeteer===scripted && fresh.diarch===scripted,id);
    }
  }
  engine.execute([early], incoming, scope);
  assert(!emperor.puppeteer&&!incoming.attempts,'a title alone never takes control');
  assert.equal(office.holder, incoming);
  engine.execute([final], incoming, scope, { MINIMUM_SWING: 60 });
  assert.equal(emperor.diarch, acceptsSeat ? incoming : undefined);
 assert.equal(incoming.attempts||0,Number(acceptsSeat));
 assert.equal(emperor.puppeteer,acceptsSeat&&isAi?incoming:undefined);
  assert.equal(emperor.law, acceptsSeat ? law : undefined);
  assert.equal(emperor.diarchy_swing, acceptsSeat ? Math.max(swing, 60) : swing);
  assert.equal(incoming.tenure, acceptsSeat ? 'hd_court_regent_tenure' : undefined);
  assert.equal(han.vars.hd_court_regent===incoming,acceptsSeat&&isAi);
  if(acceptsSeat){
    incoming.is_landed=false;
    const onWar=defs('common/on_action/hd_court_on_actions.txt').hd_court_on_war_started;
    const ws={root:emperor,attacker:{},defender:emperor,war:{}};
    if(engine.check(one(onWar,'trigger').children,emperor,ws))engine.execute(one(onWar,'effect').children,emperor,ws);
    engine.run('hd_court_save_settle_target_effect',emperor,ws);
    assert.equal(ws.war.joined===incoming,isAi);assert.equal(ws.hd_court_settle===incoming,isAi);
    if(isAi){
      emperor.puppeteer={};
      assert(!engine.check(one(onWar,'trigger').children,emperor,ws),'a stale record grants no control');
    }
  }
  assert(incoming.militaryChecked);
  assert.equal(Boolean(incoming.notified), acceptsSeat);
  assert.equal(engine.check(wartimeNominee, incoming, scope),acceptsSeat);
  if(acceptsSeat&&!isAi){
    // Retry with a title callback that seats the nominee in an independent script chain.
    incoming.attempts=0;delete incoming.position;delete incoming.councilOwner;
    engine.execute([early],incoming,scope);
    incoming.position=position;incoming.councilOwner=emperor;
    engine.run('WJ_cx_take_control',incoming,{root:incoming});
    engine.execute([final],incoming,scope,{MINIMUM_SWING:60});
    assert.equal(incoming.attempts,1);assert(!incoming.flags.includes('wj_cx_control_pending'));
  }
  const cleanup=takeover.at(-1);
  assert.equal(cleanup.key,'scope:hd_court_new_regent');
  engine.execute([cleanup],incoming,scope);
  assert(!incoming.flags.includes('wj_cx_control_pending'));
  incoming.flags = [];
  assert(!engine.check(wartimeNominee, incoming, scope), 'ordinary appointments do not gain wartime eligibility');
}

// A deposition may preserve the controller's real office, including a non-chancellor.
{
  const archived=read('common/scripted_effects/zz_hd_ecp_effects.txt');
  assert(!byName(parse(archived)).hd_ecp_feili_resolve_effect);
  const change=byName(parse(archived.replace(/^# POL_OFF /gm,''))).hd_ecp_feili_resolve_effect;
  const before=change.children.slice(0,change.children.findIndex(n=>n.key==='random'));
  const walk=n=>[n,...(n.children||[]).flatMap(walk)];
  const resume=walk(change).find(n=>n.key==='if'&&n.children.some(x=>x.key==='scope:hd_ecp_fl_deposer'&&x.children?.some(y=>y.key==='hd_court_prepare_regency_effect')));
  for(const mode of ['continue','lostOffice','stale','refused']){
    const post={}, old={}, next={is_ai:mode!=='refused'}, realm={holder:old,vars:{}};
    const actor={is_landed:true,is_alive:true,governmentFlags:['government_is_celestial'],titles:[post],liege:old,[hanKey]:realm};
    const s={root:actor,hd_ecp_fl_deposer:actor};
    old.puppeteer=mode==='stale'?{}:actor;
    realm.vars={hd_court_regent:actor,hd_court_regent_title:post};
    engine.execute(before,actor,s);
    realm.holder=next;realm.vars={};actor.liege=next;
    if(mode==='lostOffice')actor.titles=[];
    engine.execute([resume],actor,s);
    assert.equal(actor.attempts||0,Number(mode==='continue'||mode==='refused'),mode);
    assert.equal(realm.vars.hd_court_regent_title,mode==='continue'?post:undefined,mode);
    assert.equal(realm.vars.hd_court_regent,next.puppeteer,mode);
  }
}

const courtTriggers = defs('common/scripted_triggers/hd_court_triggers.txt');
const capital = {};
const crown = { capital_county: capital };
const han = { holder: crown, vars: {}, title_capital_county: {} };
const besieger = { [hanKey]: han, titles: [], governmentFlags: ['government_is_celestial'],
  is_alive: true, is_landed: true, is_adult: true, is_independent_ruler: true, is_imprisoned: false, is_incapable: false };
capital.tier = 'tier_county';
capital.controller = besieger;
assert.equal(engine.run('hd_court_save_capital_effect', besieger, { root: besieger }).hd_court_capital, capital);
const war = { [hanKey]: han, primary_attacker: besieger, primary_defender: crown, vars: {}, cb: 'ordinary_cb' };
const siege = { root: besieger, hd_court_occ_war: war, hd_court_capital: capital, hd_court_emperor: crown };
const valid = () => engine.check(courtTriggers.hd_court_occ_still_valid_trigger.children, besieger, siege);
assert(valid(), 'an ordinary war can use the current capital without a registered capital variable');
capital.controller = crown;
assert(!valid(), 'a relieved siege cannot substitute a stale occupation');
capital.controller = besieger;
han.holder = {};
assert(!valid(), 'the war did not defeat the new emperor');
han.holder = crown;
war.cb = 'hd_li_jue_changan_cb';
assert(!valid(), 'the historical Li Jue war retains its own settlement');
war.cb = 'ordinary_cb';
war.vars.hd_tb_kind = 'flag:annex';
assert(!valid(), 'historical annexation retains its own settlement');

for (const loc of ['localization/simp_chinese/mechanisms/WJ_regency_manual_l_simp_chinese.yml',
  'localization/english/zz_hd_english_recovery_approved15_l_english.yml']) {
  const lines = read(loc).split(/\r?\n/);
  for (const [level, surcharge, action] of [[4, 'medium', loc.includes('english') ? 'depose the emperor' : 'WJ_ty_catalog_TY25'], [5, 'major', 'wj_rf_fief'],
    [6, 'massive', 'wj_ty_political_nine']]) {
    const entry = lines.find(line => line.startsWith(' WJ_regency_scale_tooltip_' + level + ':'));
    assert(entry.includes(action));
    assert(entry.includes('liege_pays_currency_surcharge_for_mundane_interactions_' + surcharge));
    assert(entry.includes('DIARCHY_WINDOW_POWER_LEVEL_STATUS_ACTIVE') && entry.includes('GetSwingChangeDescription'));
    assert(!entry.includes('regents_can_try_to_overthrow_present_lieges'));
    if (level === 4) assert(entry.includes('unlock_diarch_set_own_mandate_interaction'));
  }
}
assert.equal((read('gui/window_diarchy.gui').match(/WJ_regency_scale_tooltip_.*GetPowerLevelTooltip/g) || []).length, 2);
console.log('PASS: takeover order, fixed law, real regent, minimum and retained swing, player emperor, and 4–6 tooltip effects.');

