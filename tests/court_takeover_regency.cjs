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
const notification = one(one(one(final, 'scope:hd_court_new_regent'), 'if'), 'every_player');
assert.equal(one(notification, 'trigger_event').value, 'hd_court.0001');
const occupation = one(court.hd_court_occ_seize_effect, 'if');
assert.equal(one(one(one(occupation, 'else'), 'hd_court_takeover_effect'), 'MINIMUM_SWING').value, '60');

const law = 'WJ_grand_chengxiang_law';
const position = 'WJ_minister_cheng_xiang';
const hanKey = 'title:h_china';
const officeKey = 'title:e_WJ_minister_cheng_xiang';
const engine = runner({
  effects: { ...defs('common/scripted_effects/WJ_abdication_effects.txt'), ...court, ...ministry },
  triggers: {
    ...defs('common/scripted_triggers/WJ_chancellor_triggers.txt'),
    ...defs('common/scripted_triggers/hd_court_triggers.txt'),
    ...defs('common/scripted_triggers/WJ_regency_manual_triggers.txt'),
  },
  primitives: {
    has_council_position: (c, s, n) => c.position === n.value,
    is_councillor_of: (c, s, n) => c.councilOwner === engine.resolve(n.value, c, s),
    is_diarch_of_target: (c, s, n) => engine.resolve(n.value, c, s).diarch === c,
    has_active_diarchy: c => Boolean(c.diarchy),
    has_diarchy_type: (c, s, n) => c.diarchy === n.value,
    has_realm_law: (c, s, n) => c.law === n.value,
    has_dlc_feature: () => true,
    is_diarch_valid_trigger: c => c.nativeEligibility,
    using_cb: (war, _, n) => war.cb === n.value,
    tier: (title, _, n) => title.tier === n.value,
    county_controller: (county, s, n) => county.controller === engine.resolve(n.value, county, s),
  },
  onEffect(node, c, s) {
    switch (node.key) {
      case 'set_puppet':
        engine.resolve(one(node, 'target').value, c, s).puppeteer = c;
        break;
      case 'hd218_grant_chengxiang_effect':
        if (!c.titles.includes(c[officeKey])) c.titles.push(c[officeKey]);
        c[officeKey].holder = c;
        break;
      case 'got_minister_position_effect':
        // Model the council accepting an already-landed title holder under the right liege.
        if (c.acceptsSeat && c[hanKey].holder === c.liege) {
          c.position = position;
          c.councilOwner = c.liege;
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
      case 'add_character_flag': c.tenure = one(node, 'flag').value; break;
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
  engine.execute([early], incoming, scope);
  assert.equal(emperor.puppeteer, isAi ? incoming : undefined, 'AI puppet established at the first title grant');
  assert.equal(office.holder, incoming);
  engine.execute([final], incoming, scope, { MINIMUM_SWING: 60 });
  assert.equal(emperor.diarch, acceptsSeat ? incoming : undefined);
  assert.equal(emperor.law, acceptsSeat ? law : undefined);
  assert.equal(emperor.diarchy_swing, acceptsSeat ? Math.max(swing, 60) : swing);
  assert.equal(incoming.tenure, acceptsSeat ? 'hd_court_regent_tenure' : undefined);
  assert(incoming.militaryChecked);
  assert.equal(Boolean(incoming.notified), acceptsSeat);
  assert(engine.check(wartimeNominee, incoming, scope));
  incoming.flags = [];
  assert(!engine.check(wartimeNominee, incoming, scope), 'ordinary appointments do not gain wartime eligibility');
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

