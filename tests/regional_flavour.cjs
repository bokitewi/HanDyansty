'use strict';

const assert = require('node:assert/strict');
const { byName, one, parse, read, runner } = require('./helpers/ck3_effect_harness');
const rules = parse(read('common/flavorization/WJ_regional_flavour_titles.txt')).children;
const triggers = byName(parse(read('common/scripted_triggers/WJ_regional_flavour_triggers.txt')));
const council = byName(parse(read('common/council_positions/00_council_positions.txt')));
const court = byName(parse(read('common/court_positions/types/00_court_positions.txt')));
const zh = read('localization/simp_chinese/mechanisms/WJ_regional_flavour_l_simp_chinese.yml');
const en = read('localization/english/WJ_regional_flavour_l_english.yml');
const native = read('localization/replace/simp_chinese/WJ_190_court_ranks_l_simp_chinese.yml');
const loc = source => Object.fromEntries([...source.matchAll(/^ +(\w+): "([^"]*)"/gm)].map(match => match.slice(1)));
const texts = { ...loc(zh), ...loc(native) };
assert.deepEqual(Object.keys(loc(zh)).sort(), Object.keys(loc(en)).sort());
for (const region of ['default', 'west']) {
  const key = 'WJ_rf_feudal_' + region + '_duchy_';
  assert.equal(loc(zh)[key + 'holder'], '王');
  assert.equal(loc(zh)[key + 'land'], '王国');
  assert.equal(loc(en)[key + 'holder'], 'King');
  assert.equal(loc(en)[key + 'land'], 'Kingdom');
}
assert.equal(new Set(rules.map(n => n.key)).size, rules.length);

const value = (node, key) => node.children?.find(n => n.key === key)?.value;
const list = (node, key) => node.children?.find(n => n.key === key)?.children?.map(n => n.key);
function tierName(ctx, type = 'character') {
  const found = rules.filter(rule => {
    const policy = one(rule, 'flavourization_rules');
    if (value(rule, 'type') !== type || value(rule, 'tier') !== ctx.tier) return false;
    if (!list(rule, 'governments').includes(ctx.government)) return false;
    if (list(rule, 'heritages') && !list(rule, 'heritages').includes(ctx.culture.heritage)) return false;
    if (list(rule, 'titles') && !list(rule, 'titles').includes(ctx.title)) return false;
    if (list(rule, 'religions') && !list(rule, 'religions').includes(ctx.faith?.religion)) return false;
    if (value(rule, 'gender') && value(rule, 'gender') !== ctx.gender) return false;
    if (value(policy, 'only_independent') === 'yes' && !ctx.independent) return false;
    if (value(rule, 'flag') && !(ctx.flags || []).includes(value(rule, 'flag'))) return false;
    return true;
  }).sort((a, b) => Number(value(b, 'priority')) - Number(value(a, 'priority')));
  for (const rule of found) assert.ok(texts[rule.key], rule.key);
  return texts[found[0]?.key];
}
const actor = (government, heritage, extra = {}) => ({
  government, culture: { heritage }, governmentFlags: [], independent: true, tier: 'duchy', ...extra
});
for (const [heritage, ruler, land] of [
  ['heritage_uuii_kucha', '王', '王国'],
  ['heritage_goguryeo', '部君', '部'],
  ['heritage_samhan', '邦君', '邦'],
  ['heritage_wa', '国主', '小国'],
  ['heritage_donghu', '部君', '部']
]) {
  const ctx = actor('feudal_government', heritage);
  assert.equal(tierName(ctx), ruler);
  assert.equal(tierName(ctx, 'title'), land);
}
assert.equal(tierName(actor('celestial_government', 'heritage_goguryeo')), undefined);
assert.equal(tierName(actor('nomad_government', 'heritage_qiang')), '部帅');
assert.equal(tierName(actor('tribal_government', 'heritage_samhan')), '臣智');
assert.equal(tierName(actor('tribal_government', 'heritage_uuii_xiongnu', { title: 'd_xihe' })), '南单于');
assert.equal(tierName(actor('feudal_government', 'heritage_ancient_greek', { title: 'd_dawan' })), '王');
assert.equal(tierName(actor('feudal_government', 'heritage_ancient_greek', { title: 'd_dawan', independent: false })), '王');
assert.equal(tierName(actor('nomad_government', 'heritage_ancient_greek', { title: 'd_dawan', gender: 'female' })), '女王');
assert.equal(tierName(actor('theocracy_government', 'heritage_wa', { tier: 'county', faith: { religion: 'buddhism_religion' } })), '寺主');
assert.equal(tierName(actor('theocracy_government', 'heritage_wa', { tier: 'county', faith: { religion: 'shamanism_religion' } })), undefined);
assert.equal(tierName(actor('merchant_government', 'heritage_chinese', { tier: 'county' })), '商主');

const engine = runner({ triggers, effects: {}, values: {}, primitives: {
  has_government: (ctx, _, node) => ctx.government === node.value,
  has_cultural_pillar: (ctx, _, node) => ctx.heritage === node.value
} });
function councilName(role, ctx) {
  const variations = one(one(council['councillor_' + role], 'name'), 'first_valid');
  const options = variations.children.filter(n => value(n, 'desc')?.startsWith('WJ_rf_council_'));
  return texts[value(options.find(n => engine.check(one(n, 'trigger').children, ctx)) || {}, 'desc')];
}
assert.equal(councilName('steward', actor('feudal_government', 'heritage_samhan')), '典赋');
assert.equal(councilName('steward', actor('feudal_government', 'heritage_uuii_kucha')), '典仓');
assert.equal(councilName('steward', actor('feudal_government', 'heritage_goguryeo')), '掌仓');
assert.equal(councilName('steward', actor('feudal_government', 'heritage_wa')), '仓司');
assert.equal(councilName('steward', actor('feudal_government', 'heritage_donghu')), '掌牧');
assert.equal(councilName('court_chaplain', actor('tribal_government', 'heritage_samhan')), '天君');
assert.equal(councilName('chancellor', actor('celestial_government', 'heritage_goguryeo')), undefined);
for (let i = 1; i <= 4; i++) {
  const definition = council['councillor_kurultai_' + i];
  assert.ok(one(definition, 'valid_position'));
  assert.ok(one(one(definition, 'name'), 'first_valid').children.some(n => value(n, 'desc') === 'WJ_rf_grass_council_west'));
}
function hasCourtName(type, key, expected, accepted, wrongOwner) {
  const asset = court[type].children.findLast(n =>
    n.key === 'court_position_asset' && value(n, 'localization_key') === key);
  assert.ok(asset, key);
  assert.equal(texts[key], expected);
  assert.equal(engine.check(one(asset, 'trigger').children, accepted), true);
  assert.equal(engine.check(one(asset, 'trigger').children, wrongOwner), false);
}
hasCourtName('bodyguard_court_position', 'WJ_rf_post_bodyguard_wa', '亲从',
  actor('feudal_government', 'heritage_wa'), actor('celestial_government', 'heritage_wa'));
hasCourtName('bodyguard_court_position', 'WJ_rf_post_bodyguard_steppe', '帐卫',
  actor('nomad_government', 'heritage_donghu'), actor('feudal_government', 'heritage_samhan'));
assert.equal(texts.partner_court_position, '合股商人');
assert.equal(texts.quartermaster_camp_officer, '掌粮');
assert.equal(texts.game_concept_kurultai, '诸部议事');
// Characters keep the native independent-county holder rule; title names are tested end to end separately.
for (const independent of [true, false]) {
 const ctx = actor('republic_government', 'heritage_chinese', {independent, tier: 'county'});
 assert.equal(tierName(ctx), independent ? '豪帅' : '市长');
}
for (const [tier, holder, land] of [['barony', '市长', '市镇'], ['duchy', '诸城理事', '城盟']]) {
 const ctx = actor('republic_government', 'heritage_chinese', {tier});
 assert.equal(tierName(ctx), holder); assert.equal(tierName(ctx, 'title'), land);
}
// Native common concepts feed both the tab and assigned/unassigned group captions.
const junguozhi = read('localization/simp_chinese/replace/WJ_junguozhi_base_l_simp_chinese.yml');
assert.match(junguozhi, /^ game_concept_circuit:0 "郡国"/m);
assert.match(junguozhi, /^ game_concept_circuits:0 "\$game_concept_circuit\$"/m);
assert.match(junguozhi, /^ game_concept_circuit_administration:0 "郡国行政"/m);
assert.equal('马鸣阁' + tierName(actor('republic_government', 'heritage_chinese', {tier: 'county'})), '马鸣阁豪帅');
console.log('PASS: regional precedence, historic titles, scope exclusions, 5+4 council branches and employer-specific court names.');
console.log('PASS: independent republican county holder names; vassals and other tiers preserved; native circuit name singular/plural aligned. Title readout has a separate production-chain check. Native rendering pending.');
