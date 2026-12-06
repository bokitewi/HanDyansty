'use strict';
// Native _custom_loc.info: first matching text, then parent variant suffix.
// This checks the production selection/data; engine rendering remains a game test.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {parse, byName, one, read, runner} = require('./helpers/ck3_effect_harness');
const game = process.env.CK3_GAME || 'E:/SteamLibrary/steamapps/common/Crusader Kings III/game';
const locFile = 'localization/simp_chinese/replace/WJ_nickname_flavour_l_simp_chinese.yml';
const entries = text => [...text.matchAll(/^\s*([A-Za-z0-9_.]+):(?:\d+)?\s*"((?:\\.|[^"\\])*)"/gm)].map(m => [m[1], m[2]]);
const pairs = entries(read(locFile)), loc = Object.fromEntries(pairs);
assert.equal(pairs.length, Object.keys(loc).length, 'duplicate localization key');
assert.equal(read(locFile).charCodeAt(0), 0xfeff, 'localization needs BOM');
const native = Object.fromEntries(entries(fs.readFileSync(path.join(game, 'localization/simp_chinese/nicknames_l_simp_chinese.yml'), 'utf8')));
const followAlias = (dictionary, text) => {
  const seen = new Set();
  for (let key = /^\$([\w]+)\$$/.exec(text)?.[1]; key && dictionary[key] && !seen.has(key);
       key = /^\$([\w]+)\$$/.exec(text)?.[1]) {
    seen.add(key);
    text = dictionary[key];
  }
  return text;
};
const combined = {...native,...loc};
const custom = byName(parse(read('common/customizable_localization/WJ_nickname_flavour.txt')));
const style = custom.WJ_NicknameCultureStyle;
const engine = runner({effects:{}, values:{}, triggers:byName(parse(read('common/scripted_triggers/WJ_name_style_triggers.txt'))),
  primitives:{has_cultural_pillar:(c,s,e) => c.pillars.includes(e.value)}});
const keys = Object.keys(loc).filter(k => k.startsWith('nick_') && !k.endsWith('_desc'));
assert(keys.length >= 200, 'the reviewed generic nickname set was truncated');
for (const is_alive of [true, false]) for (const government of ['celestial_government','landless_adventurer_government',null]) {
  for (const han of [true,false]) {
    const character = {is_alive, government, titles:[], culture:{pillars:[han?'heritage_chinese':'heritage_west_germanic']}};
    const choice = style.children.filter(n => n.key === 'text').find(n => engine.check(n.children.find(c => c.key === 'trigger')?.children || [], character));
    const prefix = one(choice,'localization_key').value;
    assert.equal(prefix, han?'WJ_nickname_han':'WJ_nickname_native');
    for (const key of keys) for (const suffix of ['', '_desc']) {
      const full = key + suffix, entry = custom['WJ_'+full];
      assert.equal(loc[full], `[CHARACTER.Custom('WJ_${full}')]`);
      assert.equal(one(entry,'parent').value,'WJ_NicknameCultureStyle');
      const tail = one(entry,'suffix').value.replace(/^"|"$/g,'');
      // 1.21.1 uses an explicit sibling for the silent nickname's description.
      assert.equal(tail,full === 'nick_the_silent_desc' ? '_nick_the_silent_explain' : '_'+full);
      const text = loc[prefix+tail];
      assert(text, `missing variant ${prefix+tail}`);
      if (!han) {
        const expected = native[full] ?? '$DEFAULT_NICKNAME_DESC$';
        assert.equal(followAlias(combined,text),followAlias(native,expected),'foreign wording changed: '+full);
      }
      else assert(/[\u3400-\u9fff]/u.test(text) && !text.includes('MakeScope.Var'), 'Han text must not depend on transient character variables');
    }
  }
}
assert.equal(loc.WJ_nickname_han_nick_the_brave,'万夫雄');
assert.equal(loc.WJ_nickname_han_nick_the_diplomat,'折冲');
assert.equal(loc.WJ_nickname_han_nick_the_greedy,'钱癖');
assert.notEqual(loc.WJ_nickname_han_nick_the_bald,loc.WJ_nickname_han_nick_the_bald_ironic);
assert.match(loc.WJ_nickname_han_nick_the_bald_ironic_desc,/冠冕/);
assert.match(loc.WJ_nickname_han_nick_the_naysayer_desc,/婚礼.*婚约/);
assert.match(loc.WJ_nickname_han_nick_the_vanquisher_desc,/较量/);
assert.doesNotMatch(loc.WJ_nickname_han_nick_the_vanquisher_desc,/战阵|军队/);
assert.doesNotMatch(loc.WJ_nickname_han_nick_the_rich_desc,/无爵|未有封爵/);
assert(!Object.entries(loc).some(([key, value]) => key.startsWith('WJ_nickname_han_nick_')
  && ['卧龙', '凤雏', '冢虎'].includes(value)), 'The 190 epithets must not leak into the generic pool');

const birthdays = byName(parse(read('common/on_action/zz_hd_184_new_setup.txt')));
const birthdayAction = one(birthdays.on_birthday,'on_actions');
assert(birthdayAction.children.some(n => n.key === 'hd_190_historical_nicknames'));
assert(!('on_birthday_adulthood' in birthdays));
const historical = birthdays.hd_190_historical_nicknames;
const eventSource = read('events/zz_hd_historical_nickname_events.txt');
assert.equal(eventSource.charCodeAt(0), 0xfeff, 'CK3 event files must carry a UTF-8 BOM');
const scripts = byName(parse(eventSource));
const nicknames = byName(parse(read('common/nicknames/zz_hd_184_nicknames.txt')));
const cases = [
  ['hd_historical_nickname.0001', 'zhu_ge_liang', 26, 'nick_hd_wolong'],
  ['hd_historical_nickname.0002', 'pang_tong', 26, 'nick_hd_fengchu'],
  ['hd_historical_nickname.0003', 'si_ma_yi', 29, 'nick_hd_zhonghu'],
  ['hd_historical_nickname.0004', 'cao_cao', 36, 'nick_hd_jianxiong'],
  ['hd_historical_nickname.0005', 'guan_yu', 28, 'nick_hd_meirangong'],
  ['hd_historical_nickname.0006', 'guan_yu', 33, 'nick_hd_wusheng'],
  ['hd_historical_nickname.0007', 'lv_bu', 34, 'nick_hd_feijiang'],
  ['hd_historical_nickname.0008', 'zhang_fei', 28, 'nick_hd_wanrendi'],
  ['hd_historical_nickname.0009', 'zhao_yun', 25, 'nick_hd_huwei'],
  ['hd_historical_nickname.0010', 'xun_yu_2', 28, 'nick_hd_wangzuo'],
  ['hd_historical_nickname.0011', 'guo_jia', 26, 'nick_hd_guicai'],
  ['hd_historical_nickname.0012', 'zhou_yu', 21, 'nick_hd_zhoulang'],
  ['hd_historical_nickname.0013', 'sun_ce', 20, 'nick_hd_xiaobawang'],
  ['hd_historical_nickname.0014', 'gong_sun_zan', 38, 'nick_hd_baima'],
  ['hd_historical_nickname.0015', 'gan_ning', 22, 'nick_hd_jinfan'],
  ['hd_historical_nickname.0016', 'ma_liang', 21, 'nick_hd_baimei'],
  ['hd_historical_nickname.0017', 'hua_tuo', 46, 'nick_hd_shenyi'],
  ['hd_historical_nickname.0018', 'gao_shun', 31, 'nick_hd_xianzhen'],
  ['hd_historical_nickname.0019', 'cai_yan', 18, 'nick_hd_bianxian'],
  ['hd_historical_nickname.0020', 'hd218_xu_chu', 27, 'nick_hd_huchi'],
  ['hd_historical_nickname.0021', 'si_ma_de_cao', 35, 'nick_hd_shuijing'],
];
const aliasIds = new Set(['zhu_ge_liang','si_ma_yi','guo_jia','zhou_yu','sun_ce']);
assert.deepEqual(one(historical,'events').children.map(n => n.key), cases.map(c => c[0]));
const historyEngine = runner({effects:{}, triggers:{}, values:{},
  primitives: {
    game_start_date: (ctx, scope, e) => ctx.start === e.value,
    this: (ctx, scope, e) => e.value === 'character:' + ctx.id || scope[e.value] === ctx.id,
    exists: (ctx, scope, e) => Object.hasOwn(scope,e.value),
    age: (ctx, scope, e) => e.op === '<' ? ctx.age < Number(e.value) : ctx.age >= Number(e.value),
    is_alive: (ctx, scope, e) => ctx.alive === (e.value === 'yes'),
    is_ai: (ctx, scope, e) => ctx.ai === (e.value === 'yes'),
    has_any_nickname: (ctx, scope, e) => Boolean(ctx.nickname) === (e.value === 'yes'),
    has_nickname: (ctx, scope, e) => ctx.nickname === e.value,
  },
  onEffect: (e, ctx) => {
    if (['name','trigger','ai_chance'].includes(e.key)) return true;
    if (e.key === 'give_nickname') { ctx.nickname = e.value; return true; }
    if (e.key === 'add_character_flag') { ctx.flags.push(e.value); return true; }
    return false;
  },
});
const validOptions = (options, person) => options.filter(option => {
  const trigger = option.children.find(n => n.key === 'trigger');
  return !trigger || historyEngine.check(trigger.children, person);
});
const languageFiles = {
  simp_chinese: 'WJ_names_l_simp_chinese.yml',
  english: 'zz_tr_WJ_names_l_english.yml',
  japanese: 'WJ_names_l_japanese.yml',
  korean: 'WJ_names_l_korean.yml',
};
const outer = Object.fromEntries(entries(read('localization/simp_chinese/replace/WJ_native_overrides_l_simp_chinese.yml')));
assert.match(outer.CHARACTER_VIEW_NAME,/Character.Custom\('WJ_GetUIName'\)/);
for (const [language, file] of Object.entries(languageFiles)) {
  const prefix = 'localization/' + language + '/';
  const nameLoc = Object.fromEntries(entries(read(prefix + 'custom_localization/' + file)));
  assert.match(nameLoc.WJ_name_nickname,/\[ROOT\.Char\.GetNickname\]/);
  assert.match(nameLoc.WJ_name_full,/WJ_NameNickname/);
  const titleLoc = Object.fromEntries(entries(read(prefix + 'zz_hd_184_new_l_' + language + '.yml')));
  const eventLoc = Object.fromEntries(entries(read(prefix + 'zz_hd_historical_nickname_l_' + language + '.yml')));
  for (const [eventId, , , nick] of cases) {
    const nickLoc = {...titleLoc,...eventLoc};
    assert(nickLoc[nick] && nickLoc[nick + '_desc']);
    assert(!(titleLoc[nick] && eventLoc[nick]), 'Duplicate nickname text: ' + nick);
    for (const suffix of ['t', 'desc', 'a']) assert(eventLoc[eventId + '.' + suffix]);
  }
  assert(eventLoc['hd_historical_nickname.keep']);
  assert(eventLoc['hd_historical_nickname.sun_ce_realm.t']);
  assert(eventLoc['hd_historical_nickname.sun_ce_realm.desc']);
}
for (const [eventId, id, age, nick] of cases) {
  assert(nicknames[nick]);
  assert(one(historical,'events').children.some(n => n.key === eventId));
  const event = scripts[eventId];
  const check = (node, person, scopes) => historyEngine.check(one(node,'trigger').children, person, scopes);
  const root = {id, age, alive:true, ai:false, flags:[], start:'190.1.1'};
  assert(check(historical, root));
  assert(check(event, root));
  assert(!check(historical, {...root,start:'218.1.1'}));
  assert(!check(historical, {...root,id:'unrelated'}));
  assert(!check(event, {...root,age:age-1}));
  assert(!check(event, {...root,alive:false}));
  assert(!check(event, {...root,nickname:nick}));
  const shownFlag = one(one(event,'immediate'),'add_character_flag').value;
  if (nick !== 'nick_hd_meirangong') assert(!check(historical, {...root,flags:[shownFlag]}));
  assert(!check(event, {...root,flags:[shownFlag]}));
  const options = event.children.filter(n => n.key === 'option');
  assert.equal(options.length,2);
  const [accept, keep] = options;
  assert.equal(one(accept,'give_nickname').value,nick);
  assert(Number(one(one(accept,'ai_chance'),'base').value) > 0);
  assert.deepEqual(validOptions(options,root),[accept]);
  const player = {...root,flags:[],nickname:'nick_the_brave'};
  const npc = {...player,flags:[],ai:true};
  assert.deepEqual(validOptions(options,player),[accept,keep]);
  assert.deepEqual(validOptions(options,npc),[accept]);
  for (const [person,option,expected] of [[player,keep,player.nickname],[npc,accept,nick]]) {
    historyEngine.execute(one(event,'immediate').children,person);
    historyEngine.execute(option.children,person);
    assert.equal(person.nickname,expected);
    assert(!check(event,person),'the birthday must not offer the same decision again');
  }
  assert(check(event,{...root,age:age+8}) === (nick !== 'nick_hd_meirangong'), 'old-save catch-up window');

  if (aliasIds.has(id)) {
    const alternate = {...root,id:'fallback_' + id};
    const globals = {['global_var:wj_hchar_' + id]:alternate.id};
    assert(check(historical, alternate, globals));
    assert(check(event, alternate, globals));
  }
}
const gong = scripts['hd_historical_nickname.0005'];
const saint = scripts['hd_historical_nickname.0006'];
const guanYu = {id:'guan_yu',age:33,alive:true,ai:false,flags:['hd_historical_nickname_beard_heard'],nickname:'nick_hd_meirangong'};
assert(!historyEngine.check(one(gong,'trigger').children,guanYu));
assert(historyEngine.check(one(saint,'trigger').children,guanYu), 'Beard epithet must not block the later title');
const sunCeEvent = byName(parse(read('events/zz_hd_sun_ce_bawang_events.txt')))['hd_sc_bawang.0001'];
const sunCeEffects = one(sunCeEvent,'immediate');
const oldEpithet = sunCeEffects.children.find(n => n.key === 'if' && n.children.some(e => e.key === 'give_nickname'));
assert(oldEpithet);
const checkLegacy = (start) => historyEngine.check(one(oldEpithet,'limit').children,{start});
assert(!checkLegacy('190.1.1') && checkLegacy('218.1.1'), '190 birthday and realm rewards must not both award the nickname');
assert.equal(one(one(one(sunCeEffects,'spawn_army'),'men_at_arms'),'men').value, '3000');
assert.equal(one(sunCeEffects,'add_prestige').value,'1500');
assert.equal(one(sunCeEffects,'add_dread').value,'30');
assert.equal(one(sunCeEffects,'add_prestige_level').value,'1');
console.log('PASS: ' + keys.length + ' generic nicknames and descriptions, intact native fallbacks, ' + cases.length + ' birthday stories, four language hover formatters and Sun Ce reward split. Engine rendering pending.');
