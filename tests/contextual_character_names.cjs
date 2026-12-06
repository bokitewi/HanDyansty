'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const { read, parse, byName, one } = require('./helpers/ck3_effect_harness');

const game = process.env.CK3_GAME || 'E:/SteamLibrary/steamapps/common/Crusader Kings III/game';
const locales = ['simp_chinese', 'english', 'japanese', 'korean'];
const fields = {
  GetUIName: 'WJ_death_named_person',
  GetShortUIName: 'WJ_death_named_person_short',
  GetUINamePossessive: 'WJ_death_named_person_possessive',
};
const localizations = file => Object.fromEntries(Array.from(
  read(file).matchAll(/^[ \t]+([\w.]+):\d*\s+"([^\r\n]*)"\s*$/gm), ([, key, text]) => [key, text]
));
const getter = /\[TARGET_CHARACTER\.(Get(?:ShortUIName|UIName(?:Possessive)?))\]/g;
const memoryName = /\[(duel_winner|duel_loser|victim|host)\.(GetTitledFirstName(?:Possessive)?)\]/g;
const memoryFamily = /^(?:(?:lost|won)_duel_desc|murder_feast_(?:solo_kill|massacre|goh_survivor)_)/;

const gate = byName(parse(read('common/scripted_guis/WJ_merit_road_scripted_guis.txt'))).WJ_uses_contextual_character_name;
assert.equal(one(gate, 'scope').value, 'character');
const valid = one(gate, 'is_shown');
assert.equal(one(valid, 'exists').value, 'this');
assert.equal(one(one(valid, 'OR'), 'WJ_name_ui_enabled_trigger').value, 'yes');
assert.equal(one(one(valid, 'OR'), 'WJ_has_miaoshi_trigger').value, 'yes');
const baseGui = 'gui/window_war_declared_overview.gui';
const normalize = source => source.replace(/\r\n/g, '\n');
assert.equal(normalize(read(baseGui)), normalize(read(path.join(game, baseGui)))
  .replace('text = "[Character.GetUINameNoTooltip]"', 'text = "WJ_UI_NAME_WITH_PLAYER"'));
assert.match(read('gui/window_war_overview.gui'), /text = "WJ_UI_NAME_WITH_PLAYER"/);

for (const locale of locales) {
  const dir = 'localization/' + locale;
  const file = dir + '/replace/zz_WJ_contextual_character_names_l_' + locale + '.yml';
  assert(read(file).startsWith('\uFEFF'));
  const loc = localizations(file);
  const native = name => localizations(path.join(game, dir, name + '_l_' + locale + '.yml'));
  const causes = native('death_reasons');
  const patched = Object.keys(loc).filter(key => key.startsWith('death_'));
  assert.deepEqual(patched, Object.keys(causes).filter(key => causes[key].search(getter) >= 0), 'only named stock reasons change');
  for (const key of patched) {
    assert.equal(loc[key], causes[key].replace(getter, (_, field) => '$' + fields[field] + '$'), key);
  }
  assert(!Object.hasOwn(loc, 'death_murder'));
  assert(!Object.hasOwn(loc, 'CHARACTER_DEAD_TOOLTIP_HIDE_KILLER'));
  for (const [field, key] of Object.entries(fields)) {
    assert.match(loc[key], /Not\( TARGET_CHARACTER.IsPlayer \).*TARGET_CHARACTER.MakeScope/);
    assert.equal(loc[key + '_native'], '[TARGET_CHARACTER.' + field + ']');
    assert.match(loc[key + '_linked'], /TARGET_CHARACTER.Custom\('WJ_GetLinked(?:Compact)?UIName'\)/);
  }
  assert.equal(loc.CHARACTER_FINDER_NAME, '$WJ_UI_NAME_WITH_PLAYER|U$');
  assert.match(loc.WJ_UI_NAME_WITH_PLAYER_VALID, /'WJ_UI_FULL_NAME_VALID', 'WJ_UI_NAME_WITH_PLAYER_NATIVE'/);
  assert.match(loc.CHARACTER_FINDER_NAME_RELATION, /WJ_GetShortUIName.*GetShortUINameNoTooltip.*GetRelationToString/);
  const memories = native('memories');
  const memoryKeys = Object.keys(memories).filter(key => memoryFamily.test(key) && memories[key].search(memoryName) >= 0);
  for (const key of memoryKeys) {
    const [, person, method] = memories[key].match(new RegExp(memoryName.source));
    const name = person + ".Custom('WJ_GetLinkedUIName')";
    assert(loc[key].includes(name), key);
    assert(loc[key].includes(person + '.' + method), key);
    assert(loc[key].includes(person + '.MakeScope'), key);
  }
  assert(!Object.hasOwn(loc, 'married_desc'));
}
const zh = localizations('localization/simp_chinese/replace/zz_WJ_contextual_character_names_l_simp_chinese.yml');
const example = '京兆太守 吕布“飞将”';
assert.equal(zh.death_murder_killer.replace('$WJ_death_named_person$', example), '被京兆太守 吕布“飞将”谋杀');
assert.equal(zh.death_execution_killer.replace('$WJ_death_named_person_possessive$', example), '被京兆太守 吕布“飞将”下令处决');
console.log('PASS contextual names across death reasons, unmodified hidden killer cases, finder, war and duel/feast memory entry points.');
