'use strict';

const assert = require('node:assert/strict');
const { read, parse, byName, one, runner } = require('./helpers/ck3_effect_harness');
const definitions = (file) => byName(parse(read(file)));
const effects = definitions('common/scripted_effects/WJ_life_memory_effects.txt');
const eraEffects = definitions('common/scripted_effects/WJ_tianjia_era_effects.txt');
for (const key of ['WJ_era_chronicle_ensure_name', 'WJ_era_chronicle_submit_label', 'WJ_era_chronicle_commit_label'])
  effects[key] = eraEffects[key];
effects.hd_fr_recommend_effect = definitions('common/scripted_effects/hd_fr_effects.txt').hd_fr_recommend_effect;
const mufu = definitions('common/scripted_effects/WJ_mufu_effects.txt');
effects.WJ_mufu_attach = mufu.WJ_mufu_attach;
effects.WJ_mufu_attach_validated = mufu.WJ_mufu_attach_validated;
const types = definitions('common/character_memory_types/WJ_life_memories.txt');
const siege = definitions('common/on_action/WJ_life_memory_on_actions.txt').WJ_life_county_siege;
const scriptedDeath = definitions('common/on_action/death.txt').on_death;
const nativeWriters={
  'common/on_action/child_birth_on_actions.txt':['child_born','twins_born'],
  'common/on_action/marriage_concubinage.txt':['married'],
  'common/on_action/war_on_actions.txt':['war_won','war_lost','offensive_war','defensive_war'],
  'common/on_action/dlc/bp2/bp2_hostage_on_actions.txt':['hostage_created_warden','hostage_returned_warden'],
  'events/title_events.txt':['lost_title_memory'],
};
for(const [file,kinds] of Object.entries(nativeWriters)){
  const found=new Set();
  const checkWriters=(nodes)=>nodes.forEach((node,i)=>{
    if(node.key==='create_character_memory'){
      const kind=one(node,'type').value;
      if(kinds.includes(kind)){
        found.add(kind);
        assert.equal(nodes[i+1]?.key,'WJ_life_stamp_court_era',file+' '+kind);
      }
    }
    if(node.children)checkWriters(node.children);
  });
  checkWriters(parse(read(file)).children);
  assert.equal(found.size,kinds.length,file);
}
const titleEvents = definitions('events/title_events.txt');
assert.match(read('common/script_values/00_memory_values.txt'), /memory_default_duration\s*=\s*10000/);
assert.match(read('common/defines/00_defines.txt'), /DEATH_MEMORY_RETENTION_YEARS_PER_TIER = \{ 0 0 0 0 0 0 0 \}/);
assert(definitions('common/scripted_effects/WJ_tianjia_era_effects.txt').remove_all_NianHao.children.some(
  node => node.key === 'remove_variable' && node.value === 'wj_life_era_label'),
  'Changing era must unconditionally clear the shared life-era label; sibling cleanup order is immaterial');
const cn = 'localization/simp_chinese/mechanisms/WJ_life_memory_l_simp_chinese.yml';
const en = 'localization/english/WJ_life_memory_l_english.yml';
const loc = (file) => Object.fromEntries([...read(file).matchAll(/^\s+([.\w]+):\d* "([^\r\n]*)"\s*$/gm)].map((row) => [row[1], row[2]]));
const zh = loc(cn);
const english = loc(en);

for (const type of Object.values(types)) {
  for (const language of [zh, english]) {
    assert.ok(language[type.key], type.key);
    for (const field of ['description', 'second_perspective_description', 'third_perspective_description']) {
      assert.ok(language[one(type, field).value], type.key + ' ' + field);
    }
  }
}
// The realm succession snapshot runs first. Summarize once before death cleanup.
const deathEffects = one(scriptedDeath, 'effect');
const lifeRecord = one(deathEffects, 'WJ_life_record_summary');
assert.equal(lifeRecord.value, 'yes');
assert(deathEffects.children.indexOf(lifeRecord) < deathEffects.children.indexOf(one(deathEffects, 'WJ_name_before_death')));
const loss = one(titleEvents['title_event.9901'], 'immediate');
assert.equal(one(loss, 'clear_variable_list').value, 'lost_titles');
assert.match(read('events/title_events.txt'), /WJ_life_annotate_appointment = yes/);

const tags = (kind) => types[kind] ? one(types[kind], 'categories').children.map((node) => node.key) : [];
const memory = (owner, kind, date, vars = {}) => ({ kind, memory_owner: owner, memory_creation_date: date, vars });
const ch = (options = {}) => ({ age: 66, vars: {}, is_alive: true, is_landed: false, is_independent_ruler: false, governmentFlags: ['government_is_celestial'], memories: [], ...options });
let day = 200;
const e = runner({
  effects,
  triggers: definitions('common/scripted_triggers/WJ_tianjia_era_triggers.txt'),
  values: {},
  primitives: {
    has_memory_type: (ctx, scopes, node) => ctx.kind === node.value,
    has_memory_category: (ctx, scopes, node) => tags(ctx.kind).includes(node.value),
    has_trait: (ctx, scopes, node) => (ctx.traits || []).includes(e.resolve(node.value, ctx, scopes) ?? node.value),
    has_trait_flag: (ctx, scopes, node) => ctx.flags.includes(node.value),
    any_memory: (ctx, scopes, node, params) => ctx.memories.some((m) => e.check(node.children, m, { ...scopes, prev: ctx }, params)),
    any_target_title: (ctx, scopes, node, params) => ctx.targets.some(t => e.check(node.children,t,{...scopes,prev:ctx},params)),
    tgp_is_minister_title: (ctx) => !!ctx.minister,
    is_councillor_of: (ctx, scopes, node) => ctx.employer === e.resolve(node.value, ctx, scopes),
    NAND: (ctx, scopes, node, params) => !e.check(node.children, ctx, scopes, params),
    WJ_mufu_request_valid: (ctx, scopes) => !!scopes.requestValid,
    WJ_mufu_selected_empty: (ctx, scopes) => !scopes.actor.vars.wj_mufu_slot_1,
    has_strong_hook: () => true,
    WJ_name_local_official_display_trigger: () => true,
    WJ_name_xiang_trigger: () => false,
    WJ_name_capital_prefect: () => false,
    WJ_name_pass_county_trigger: () => false,
    WJ_name_title_office_full: (ctx) => !!ctx.full,
  },
  onEffect(node, ctx, scopes, params) {
    if (node.key === 'change_first_name') {
      ctx.name = scopes.wj_era_record_sovereign.era;
      return true;
    }
    if (node.key === 'create_character') {
      scopes[one(node, 'save_scope_as').value] = ch();
      return true;
    }
    if (node.key === 'make_unprunable') return true;
    if (node.key === 'death') {
      ctx.is_alive = false;
      return true;
    }
    if (node.key === 'WJ_mufu_check_chain') {
      scopes.wj_chain_safe = 1;
      return true;
    }
    if (['WJ_mufu_index_edge', 'WJ_mufu_refresh_up', 'WJ_mufu_enter', 'WJ_mufu_sync_opinions'].includes(node.key)) return true;
    if (node.key === 'WJ_peer_clear') {
      if (!ctx.preventRevocation) delete ctx.vars.wj_peer_rank;
      return true;
    }
    if (/^WJ_grant_road_(xiaolian|maocai)_effect$/.test(node.key)) {
      if (ctx.governmentFlags.includes('government_is_celestial')) {
        const modifier = node.key.replace('grant_road_', '').replace('_effect', '_modifier');
        (ctx.modifiers ||= []).push(modifier);
      }
      return true;
    }
    if (node.key === 'create_character_memory') {
      const kind = one(node, 'type').value;
      assert.ok(types[kind], kind);
      const m = memory(ctx, kind, day++);
      const participants = node.children.find((x) => x.key === 'participants');
      m.participants = Object.fromEntries((participants?.children || []).map((x) => [x.key, e.resolve(x.value, ctx, scopes, params)]));
      assert.ok(Object.values(m.participants).every(Boolean));
      ctx.memories.push(m);
      scopes.new_memory = m;
      return true;
    }
    if (node.key === 'every_trait_in_category') {
      assert.equal(one(node, 'category').value, 'fame');
      for (const trait of scopes.fameTraits) {
        const local = { ...scopes, prev: ctx };
        if (e.check(one(node, 'limit').children, trait, local, params)) {
          scopes[one(node, 'save_temporary_scope_as').value] = trait;
        }
      }
      return true;
    }
    if (node.key === 'ordered_memory') {
      const order = one(node, 'order_by');
      const limit = one(node, 'limit');
      const available = ctx.memories.filter((m) => e.check(limit.children, m, { ...scopes, prev: ctx }, params));
      available.sort((a, b) => e.number(order, b, scopes, params) - e.number(order, a, scopes, params));
      const m = available[Number(one(node, 'position').value)];
      if (m) scopes[one(node, 'save_scope_as').value] = m;
      return true;
    }
    if (node.key === 'save_temporary_scope_as') {
      scopes[node.value] = ctx;
      return true;
    }
  },
});

const official = ch({ vars: { wj_kaoke_last_grade: 5, wj_kaoke_last_score: 112 } });
const scopes = { root: official };
const appointment = memory(official, 'ascended_throne_memory', 10);
const county = { tier: 2, is_noble_family_title: false, is_landless_type_title: false, prosperity_level: 20, full: true };
official.primary_title = county;
e.run('WJ_life_annotate_appointment', official, { ...scopes, new_memory: appointment, new_primary_title: county, real_transfer_type: 'flag:appointment' });
assert.equal(appointment.vars.wj_life_office, 'flag:WJ_native_full_county_magistrate');
county.prosperity_level = 2;
assert.equal(appointment.vars.wj_life_office, 'flag:WJ_native_full_county_magistrate');
official.memories.push(appointment, memory(official, 'wj_life_xiaolian', 2), memory(official, 'married', 11));

e.run('WJ_life_record_assessment', official, scopes);
assert.equal(official.memories.at(-1).vars.wj_life_score, 112);
official.vars.wj_kaoke_last_grade = 3;
const oldCount = official.memories.length;
e.run('WJ_life_record_assessment', official, scopes);
assert.equal(official.memories.length, oldCount);
official.vars.wj_kaoke_last_grade = 2;
official.vars.wj_kaoke_last_score = 42;
e.run('WJ_life_record_assessment', official, scopes);
const defeat = official.memories.at(-1);
assert.equal(defeat.vars.wj_life_score, 42);
assert.equal(defeat.vars.wj_life_grade, 'flag:WJ_kaoke_grade_cha');
const war = memory(official, 'war_won', 12);
const campaign = memory(official, 'battle_won_memory', 13);
const laterOffice = memory(official, 'wj_life_court_appointed', 14);
official.memories.push(war, campaign, laterOffice);

e.run('WJ_life_record_summary', official, scopes);
const summary = official.memories.at(-1);
assert.equal(summary.kind, 'wj_life_summary');
assert.equal(summary.vars.wj_life_age, 66);
assert.equal(summary.vars.wj_life_start.kind, 'wj_life_xiaolian');
assert.equal(summary.vars.wj_life_deed, war, 'a settled war outranks a recent routine review');
assert.equal(summary.vars.wj_life_turn, defeat);
assert.equal(summary.vars.wj_life_family.kind, 'married');
assert.equal(summary.vars.wj_life_later_office, laterOffice);
assert.equal(summary.vars.wj_life_campaign, campaign);
assert.equal(summary.vars.wj_life_proclamation, undefined);
assert.match(zh.wj_life_summary_later_office, /历官.*WJMemoryDate/);
assert.match(zh.wj_life_summary_campaign, /行阵.*WJMemoryDate/);
e.run('WJ_life_record_summary', official, scopes);
assert.equal(official.memories.filter((m) => m.kind === 'wj_life_summary').length, 1);
const observer = ch({ governmentFlags: [] });
e.run('WJ_life_record_summary', observer, { root: observer });
assert.equal(observer.memories.length, 0);

const siegeContext = { root: official, war: {}, county: {}, barony: { title_province: { is_county_capital: true } }, previous_controller: ch() };
const canRecord = () => e.check(one(siege, 'trigger').children, official, siegeContext);
assert.equal(canRecord(), false, 'no province');
const seat = siegeContext.county;
seat.kingdom = { title_capital_county: {} };
assert.equal(canRecord(), false, 'an ordinary county seat must not write a memory');
seat.kingdom.title_capital_county = seat;
assert.equal(canRecord(), true);
e.execute(one(siege, 'effect').children, official, siegeContext);
assert.equal(canRecord(), false);
siegeContext.war = {};
assert.equal(canRecord(), true);
siegeContext.barony.title_province.is_county_capital = false;
assert.equal(canRecord(), false);

// Exercise the production title filter, including two transfers on the same day.
const flatten = n => [n, ...(n.children || []).flatMap(flatten)];
const gain = definitions('common/on_action/title_on_actions.txt').on_title_gain;
const batch = flatten(gain).filter(n => n.children?.some(c => c.key === 'root' &&
  c.children?.some(a => a.key === 'trigger_event' && a.children?.some(t => t.value === 'title_event.9900'))));
assert.equal(batch.length, 1);
const admission = one(batch[0], 'limit').children;
const governor = ch({capital_county: seat});
const shouldQueue = (why, title, who = governor) =>
  e.check(admission,who,{root:who,title,transfer_type:'flag:'+why});
const commandery = { ...county, tier:3 }, province = { ...county, tier:4 };
for (const why of ['created','conquest','conquest_claim','conquest_holy_war','conquest_support','conquest_populist']) {
  assert.equal(shouldQueue(why, county), false);
  assert.equal(shouldQueue(why, commandery), false);
  assert.equal(shouldQueue(why, province), true);
}
for (const why of ['appointment','appointment_succession','stepped_down','granted','inheritance','abdication'])
  assert.equal(shouldQueue(why, county), true);
assert.equal(shouldQueue('conquest',county,ch()), true);
assert.equal(shouldQueue('conquest',county,ch({capital_county:county})), true);
assert.equal(shouldQueue('created',{...commandery,vars:{wj_rf_rank:1}}), true);
assert.equal(shouldQueue('created',{...commandery,is_landless_type_title:true}), true);
assert.equal(shouldQueue('created',commandery,ch({capital_county:seat,vars:{city_construction_is_castle:county}})),true);
assert.equal(shouldQueue('created',commandery,ch({capital_county:seat,governmentFlags:[]})),true);

// A late minor title or old county capture must not crowd out the offices and field battles.
const hero = ch();
const transfer = (date,landed_title,reason) => memory(hero,'ascended_throne_memory',date,
  {wj_life_hanjin_title:true,landed_title,reason:'flag:'+reason});
const tookProvince = transfer(100,province,'conquest');
const served = transfer(200,province,'appointment');
const triumph = memory(hero,'battle_won_memory',250);
const appointedFirst = transfer(1,county,'appointment');
hero.memories.push(appointedFirst,tookProvince,served,memory(hero,'battle_won_memory',225),triumph,
  transfer(300,county,'appointment'),transfer(340,county,'conquest'),transfer(345,commandery,'created'),
  memory(hero,'war_won',400),memory(hero,'wj_life_siege',405,{wj_life_land:seat}),
  memory(hero,'wj_life_siege',410,{wj_life_land:county}));
e.run('WJ_life_record_summary',hero,{root:hero});
const life = hero.memories.at(-1).vars;
assert.equal(life.wj_life_start,appointedFirst);
assert.equal(life.wj_life_deed,tookProvince);
assert.equal(life.wj_life_later_office,served);
assert.equal(life.wj_life_campaign,triumph);
const legacy = ch();
legacy.memories.push(memory(legacy,'wj_life_siege',5,{wj_life_land:county}),
  memory(legacy,'ascended_throne_memory',8,{wj_life_hanjin_title:true,reason:'flag:created',landed_title:commandery}));
e.run('WJ_life_record_summary',legacy,{root:legacy});
assert.equal(legacy.memories.length,2,'legacy minor captures alone must not create an empty biography');
const oldSeat = memory(legacy,'wj_life_siege',4,{wj_life_land:seat});
legacy.memories.push(oldSeat);
e.run('WJ_life_record_summary',legacy,{root:legacy});
assert.equal(legacy.memories.at(-1).vars.wj_life_campaign,oldSeat);

const rankTrait = { flags: ['WJ_mr_rank'], name: '征东将军' };
const titleGrantor = ch();
const ordinaryTrait = { flags: [] };
official.traits = [ordinaryTrait, rankTrait];
e.run('WJ_life_record_military_rank', official, { root: official, WJ_mr_reviewer: titleGrantor, fameTraits: [ordinaryTrait, rankTrait] });
const promotion = official.memories.at(-1);
assert.equal(promotion.vars.wj_life_rank_trait, rankTrait);
assert.equal(promotion.participants.grantor, titleGrantor);
official.traits = [];
assert.match(zh.wj_life_military_rank_desc.replace("[ROOT.Var('wj_life_rank_trait').Trait.GetNameNoTooltip(GetNullCharacter)]", promotion.vars.wj_life_rank_trait.name), /征东将军/);

const customLoc = definitions('common/customizable_localization/WJ_life_memory_loc.txt');
const nativeOverlays = loc('localization/simp_chinese/replace/WJ_life_memory_overrides_l_simp_chinese.yml');

function localizeBranch(custom, m) {
  const defs = customLoc[custom];
  assert.equal(one(defs, 'type').value, 'character_memory');
  for (const text of defs.children.filter((node) => node.key === 'text')) {
    const local = { root: m };
    const setup = text.children.find((node) => node.key === 'setup_scope');
    if (setup) e.execute(setup.children, m, local);
    const trigger = text.children.find((node) => node.key === 'trigger');
    if (!trigger || e.check(trigger.children, m, local)) {
      return { key: one(text, 'localization_key').value, local };
    }
  }
  assert.fail('No localization fallback for ' + custom);
}

const victory = definitions('common/on_action/war_on_actions.txt').on_war_won_attacker;
const result = flatten(victory).filter(n => n.key === 'if' && n.children.some(c =>
  c.key === 'scope:new_memory' && c.children.some(x => x.value === 'wj_life_won_target')));
assert.equal(result.length,1);
const won = (target, targets) => {
  const m = memory(hero,'war_won',400,target ? {war_title:target} : {});
  e.execute(result, hero,{new_memory:m,attacker:hero,war:{casus_belli:{targets}}});
  return m;
};
const land = {holder:hero}, allyLand = {holder:governor};
const settled = won(land,[land]);
land.holder = governor;
assert.equal(localizeBranch('WJ_MemoryVictoryResult',settled).key,'wj_life_victory_took');
assert.equal(localizeBranch('WJ_MemoryVictoryResult',won(allyLand,[allyLand])).key,'wj_life_victory_contested');
assert.equal(localizeBranch('WJ_MemoryVictoryResult',won({holder:hero},[allyLand])).key,'wj_life_victory_contested');
assert.equal(localizeBranch('WJ_MemoryVictoryResult',won(null,[])).key,'WJ_name_empty');
for (const perspective of ['', 'second_perspective_', 'third_perspective_'])
  assert.match(nativeOverlays['war_won_desc_'+perspective+'1'],/WJ_MemoryVictoryResult/);

const appointedMemory = memory(official, 'ascended_throne_memory', 20, { landed_title: { name: '大将军府' }, reason: 'flag:stepped_down' });
const vanishedTitle = memory(official, 'ascended_throne_memory', 21, { reason: 'flag:stepped_down' });
const vanishedGrant = memory(official, 'ascended_throne_memory', 22, { reason: 'flag:granted' });
assert.equal(localizeBranch('WJ_MemoryTitle', appointedMemory).key, 'wj_life_title_saved');
assert.equal(localizeBranch('WJ_MemoryTitle', vanishedTitle).key, 'wj_life_title_missing_office');
assert.equal(localizeBranch('WJ_MemoryTitle', vanishedGrant).key, 'wj_life_title_missing');
assert.equal(localizeBranch('WJ_MemoryFormerHolder', appointedMemory).key, 'WJ_name_empty');
appointedMemory['memory_participant:flavor_character'] = official;
assert.equal(localizeBranch('WJ_MemoryFormerHolder', appointedMemory).key, 'WJ_name_empty');
appointedMemory['memory_participant:flavor_character'] = { name: '董旻' };
const recordedFormerHolder = localizeBranch('WJ_MemoryFormerHolder', appointedMemory);
assert.equal(recordedFormerHolder.local.wj_life_former_holder.name, '董旻');
assert.equal(recordedFormerHolder.key, 'wj_life_memory_former_holder');

function renderTitle(key, entry) {
  const lookup = (custom) => nativeOverlays[localizeBranch(custom, entry).key] || '';
  return nativeOverlays[key]
    .replace(/\[Select_CString\(ObjectsEqual\(ROOT\.CharacterMemory\.Custom\('WJ_MemoryOfficeHandover'\), ''\), (.*), ROOT\.CharacterMemory\.Custom\('WJ_MemoryOfficeHandover'\)\)\]/, (_, fallback) => lookup('WJ_MemoryOfficeHandover') || fallback.replace(/^'(.*)'$/, '$1'))
    .replace(/\[?ROOT\.CharacterMemory\.Custom\('(WJ_Memory[A-Za-z]+)'\)\]?/g, (_, name) => {
      if (name === 'WJ_MemoryTitle' && entry.vars.landed_title) return entry.vars.landed_title.name;
      return lookup(name);
    });
}
const emperor = ch({ is_independent_ruler: true, era: '嘉平', vars: { data_nianhao_to_SG: true, SG_NianHao_data: 4 } });
const general = ch({ employer: emperor, top_liege: emperor });
const office = { name: '大将军府', minister: true, holder: general };
const granted = 'ascended_throne_memory_desc_intro_granted';
const titleGain = one(definitions('common/on_action/title_on_actions.txt').on_title_gain, 'effect');
const custodyGate = titleGain.children.flatMap((node) => node.children || []).find((node) => (
  node.key === 'else_if' && node.children.some((child) => child.key === 'limit' &&
  child.children.some((test) => test.key === 'NAND' && test.children.some((part) => part.key === 'scope:title')))
));
assert(custodyGate);
assert.equal(e.check(one(custodyGate, 'limit').children, emperor, { title: office }), false);
assert.equal(e.check(one(custodyGate, 'limit').children, general, { title: office }), true);
assert.equal(e.check(one(custodyGate, 'limit').children, emperor, { title: county }), true);
assert.equal(renderTitle('ascended_throne_memory_desc_intro_stepped_down', vanishedTitle), '我接掌了一项职任');
assert.equal(renderTitle(granted, vanishedGrant), '我获授一项头衔');
assert.equal(renderTitle(granted, memory(emperor, 'ascended_throne_memory', 30, { landed_title: office })), '我经手交接了大将军府');
assert.equal(renderTitle(granted, memory(emperor, 'ascended_throne_memory', 30, { landed_title: { name: '东郡' }, wj_life_independent_on_transfer: 1 })), '我取得了东郡');
assert.equal(renderTitle(granted, memory(emperor, 'ascended_throne_memory', 30, { landed_title: { name: '东郡' }, wj_life_independent_on_transfer: 0 })), '我获授东郡');
assert.equal(renderTitle('ascended_throne_memory_desc_intro', memory(emperor, 'ascended_throne_memory', 30, { reason: 'flag:returned', landed_title: { name: '东郡' } })), '我收回了东郡');
assert.equal(renderTitle('ascended_throne_memory_desc_intro', memory(emperor, 'ascended_throne_memory', 30)), '我取得了一项头衔');
e.run('WJ_life_record_ministry_issuer', general, { root: general, new_primary_title: office, real_transfer_type: 'flag:appointment' });
const appointmentNote = emperor.memories.at(-1);
assert.equal(appointmentNote.kind, 'wj_life_court_appointed_other');
assert.equal(appointmentNote.participants.nominee, general);
assert.equal(appointmentNote.vars.landed_title, office);
assert.equal(appointmentNote.vars.wj_life_era_label.name, '嘉平');
assert.equal(appointmentNote.vars.wj_life_era_year, 4);
emperor.vars.SG_NianHao_data = 23;
e.run('WJ_life_record_ministry_issuer', general, { root: general, new_primary_title: office, real_transfer_type: 'flag:appointment' });
assert.equal(emperor.memories.at(-1).vars.wj_life_era_label, appointmentNote.vars.wj_life_era_label);
assert.equal(emperor.memories.at(-1).vars.wj_life_era_year, 23);
emperor.era = '正元';
emperor.vars.SG_NianHao_data = 1;
delete emperor.vars.wj_era_name_label;
e.run('WJ_life_record_ministry_issuer', general, { root: general, new_primary_title: office, real_transfer_type: 'flag:appointment' });
assert.equal(emperor.memories.at(-1).vars.wj_life_era_label.name, '正元');
assert.equal(appointmentNote.vars.wj_life_era_label.name, '嘉平');
assert.match(nativeOverlays.MEMORIES_WINDOW_ENTRY, /WJMemoryDate/);
assert.match(nativeOverlays.WJ_life_memory_window_date, /WJMemoryDate\(CharacterMemory, 'column'\)/);
assert.match(nativeOverlays.MEMORIES_WINDOW_COPY_ENTRY, /WJMemoryDate\(CharacterMemory, 'date'\).*\$MEMORIES_WINDOW_ENTRY\$/);
assert.match(read('gui/window_memories.gui'), /text = "WJ_life_memory_window_date"/);
assert(!zh.wj_life_court_appointed_other_desc.includes('WJMemoryDate'), 'The common list prefix must print only once');

const host = ch({ is_ai: true, flags: ['wj_mufu_monthly_running'] });
const retainer = ch({ is_ai: true });
const recruitment = { root: host, actor: host, recipient: retainer, mufu_role_1: true, current_date: 30 };
e.run('WJ_mufu_attach', host, recruitment);
assert.equal(retainer.memories.length, 0);
recruitment.requestValid = true;
e.run('WJ_mufu_attach', host, recruitment);
e.run('WJ_mufu_attach', host, recruitment);
assert.equal(host.memories.length, 1);
assert.equal(host.memories[0].participants.counterpart, retainer);
assert.equal(retainer.memories[0].participants.counterpart, host);
assert.equal(retainer.vars.wj_mufu_owner, host);

const requestor = ch();
const recommender = ch();
const candidate = ch();
e.run('WJ_life_record_road_request', requestor, { root: requestor, actor: requestor, recipient: recommender, secondary_actor: candidate }, { ROAD: 'xiaolian' });
assert.equal(requestor.memories[0].participants.recommender, recommender);
assert.equal(recommender.memories[0].participants.requester, requestor);
assert.equal(recommender.memories[0].participants.candidate, candidate);
assert.equal(recommender.memories[0].vars.wj_life_road, 'flag:wj_life_road_xiaolian');
assert.equal(candidate.memories.length, 0);
const roadScopes = { root: requestor, recipient: recommender, secondary_actor: candidate };
const awardParams = { ROAD: 'xiaolian', CANDIDATE: 'scope:secondary_actor', RECOMMENDER: 'scope:recipient' };
e.run('WJ_life_award_road', requestor, roadScopes, awardParams);
e.run('WJ_life_award_road', requestor, roadScopes, awardParams);
assert.deepEqual(recommender.memories.map(m => m.kind), ['wj_life_road_request_received', 'wj_life_road_nominated']);
assert.deepEqual(candidate.memories.map(m => m.kind), ['wj_life_road_nominated_by']);
assert.equal(candidate.memories[0].participants.recommender, recommender);
assert.equal(candidate.memories[0].vars.wj_life_road, 'flag:wj_life_road_xiaolian');

const peer = ch({ vars: { wj_peer_rank: 2, wj_peer_name: { name: '郑' } } });
peer.preventRevocation = true;
e.run('WJ_life_revoke_peerage', peer, { root: peer });
assert.equal(peer.memories.length, 0);
peer.preventRevocation = false;
e.run('WJ_life_revoke_peerage', peer, { root: peer });
e.run('WJ_life_revoke_peerage', peer, { root: peer });
assert.equal(peer.memories.length, 1);
assert.equal(peer.memories[0].kind, 'wj_life_peer_revoked');
assert.equal(peer.memories[0].vars.wj_life_land.name, '郑');
assert.equal(peer.memories[0].vars.wj_life_rank, 'flag:WJ_peer_rank_2');
assert.equal(nativeOverlays.married_desc.replace('[spouse.GetFirstName]', '神爱'), '我与神爱成婚');
assert.equal(nativeOverlays.ascended_throne_memory_desc_granted, '');
assert.match(nativeOverlays.developed_crush_desc, /GetFirstName/);

for (const section of ['Start', 'Deed', 'Turn', 'Family']) {
  const accessor = 'WJ_MemorySummary' + section;
  assert.ok(zh.wj_life_summary_desc.includes(accessor));
  assert.ok(english.wj_life_summary_desc.includes(accessor));
  assert.equal(localizeBranch(accessor, summary).key, 'wj_life_summary_' + section.toLowerCase());
  assert.equal(localizeBranch(accessor, memory(official, 'wj_life_summary', 100)).key, 'WJ_name_empty');
  assert.match(zh['wj_life_summary_' + section.toLowerCase()], /CharacterMemory\.GetThirdPerspectiveDescription/);
}
assert.doesNotMatch(read('common/scripted_effects/WJ_life_memory_effects.txt'), /\bmemory_type\s*=/);
for (const [key, body] of Object.entries(nativeOverlays)) {
  if (key.includes('_desc')) assert.doesNotMatch(body, /SelectLocalization|GetTitledFirstName/);
}
console.log('PASS: memory scopes, title and missing-title sentences, relationship names, summary selection, exact military rank, siege deduplication');
