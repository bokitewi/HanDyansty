'use strict';
// node tests/hbirth_spawn_param_calls.cjs [generated_effects_override]
// 2026-11-30 日志修复：历史出生生成脚本不得给无参数的 scripted effect 传参（hd_hb_spawn_new_effect 已暂停生成、不接受 ID）。
// 1) 静态：hbirth 生成/核心文件里所有带子块的 scripted effect 调用，被调定义须用到每个传入的 $KEY$。
// 2) 动态：每个旧档兜底效果（hd_hb_f_*）都从两个派发入口（年度补跑 hd_hb_c<年> / 月度排期 on_action hd_hb_o_*）可达，
//    人物已存在时沿用并写指针，不存在时不生成任何人（只接管已存在人物）。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {parse, byName, one, runner} = require('./helpers/ck3_effect_harness');
const read = f => fs.readFileSync(f, 'utf8').replace(/^﻿/, '');
const genPath = process.argv[2] || 'common/scripted_effects/zz_hd_hbirth_generated_effects.txt';
const corePath = 'common/scripted_effects/zz_hd_hbirth_core_effects.txt';
const onaPath = 'common/on_action/zz_hd_hbirth_generated_on_actions.txt';
const gen = byName(parse(read(genPath)));
const core = byName(parse(read(corePath)));
const effects = {...gen, ...core};
const rawText = {};
for (const [file, text] of [[genPath, read(genPath)], [corePath, read(corePath)]]) {
  // 顶层块原文（去注释），用于查定义里的 $KEY$
  const re = /^([A-Za-z0-9_]+) = \{\r?\n([\s\S]*?)^\}/gm;
  for (let m; (m = re.exec(text));) rawText[m[1]] = m[2].replace(/#.*$/gm, '');
}

// 1) 静态检查
const bad = [];
const walk = (n, owner) => {
  for (const c of n.children || []) {
    if (effects[c.key] && c.children && c.children.length) {
      const body = rawText[c.key] || '';
      for (const arg of c.children)
        if (!body.includes('$' + arg.key + '$')) bad.push(`${owner}: ${c.key} 传入 ${arg.key}，定义未使用 $${arg.key}$`);
    }
    walk(c, owner);
  }
};
for (const [name, node] of Object.entries(effects)) walk(node, name);
assert.equal(bad.length, 0, '带参调用无参定义：\n' + bad.slice(0, 20).join('\n') + (bad.length > 20 ? `\n…共 ${bad.length} 处` : ''));
assert(!/^\s*if = .*hd_hb_spawn_new_effect = \{ ID =/m.test(read(genPath)), '生成文件仍有未注释的 hd_hb_spawn_new_effect 带参调用');
const genSrc = read('tools/hd_hbirth/gen_hbirth.py');
assert(/f'\\t# if = \{\{ limit = [\s\S]{0,300}?spawn_new_effect = \{\{ ID = \{cid\}_late \}\}/.test(genSrc), '生成器 gen_hbirth.py 仍会输出未注释的 _late 生成调用');
console.log('PASS 静态：hbirth 生成/核心效果无带参调用无参定义；生成器同步输出注释行');

// 2) 动态：两个派发入口 × 人物存在/不存在
const fallbacks = Object.keys(gen).filter(k => /^hd_hb_f_.+_effect$/.test(k));
assert(fallbacks.length >= 16, '旧档兜底效果数量异常 ' + fallbacks.length);
const ona = byName(parse(read(onaPath)));
const yearly = Object.keys(gen).filter(k => /^hd_hb_c\d+_effect$/.test(k));
const callsOf = node => (node.children || []).map(c => c.key);
const dispatchNow = read(genPath).slice(read(genPath).indexOf('hd_hb_dispatch_now_effect = {'));
const SKIP = /^hd_hb_(s|m)_|^hd_hb_try_marry_effect$/;
let runs = 0;
for (const f of fallbacks) {
  const cid = f.replace(/^hd_hb_f_/, '').replace(/_effect$/, '');
  const y = yearly.find(k => callsOf(gen[k]).includes(f));
  assert(y, f + ' 不在年度补跑桶里');
  assert(dispatchNow.includes(y + ' = yes'), y + ' 未接入 hd_hb_dispatch_now_effect');
  const o = Object.keys(ona).find(k => callsOf(one(ona[k], 'effect')).includes(f));
  assert(o, f + ' 不在月度排期 on_action 里');
  for (const entry of ['now', 'schedule']) {
    for (const exists of [true, false]) {
      const globals = {};
      const world = {};
      const person = {name: cid, vars: {}, flags: [], is_alive: true};
      if (exists) world['character:' + cid] = person;
      const ctx = new Proxy({vars: {}}, {get: (t, k) => {
        if (typeof k === 'string' && k.startsWith('global_var:')) return globals[k.slice(11)];
        if (typeof k === 'string' && k.startsWith('character:')) return world[k];
        return t[k];
      }});
      let engine;
      engine = runner({effects, triggers: {}, values: {},
        primitives: {
          has_global_variable: (c, s, n) => Object.hasOwn(globals, n.value),
          game_start_date: () => false,
          is_alive: (c, s, n) => (c.is_alive === true) === (n.value === 'yes'),
        },
        onEffect: (n, c, s, p) => {
          if (n.key === 'create_character' || n.key === 'hd_hb_spawn_new_effect') assert.fail(`${f}/${entry}: 不得生成人物（${n.key}）`);
          if (SKIP.test(n.key)) return true;
          if (n.key === 'set_global_variable') {
            globals[one(n, 'name').value] = engine.resolve(one(n, 'value').value, c, s, p); return true;
          }
          if (n.key === 'add_character_flag') { (c.flags ||= []).push(n.value); return true; }
          // 沿用人物身上的普通改动（父母、家族、雇主、绰号、特质等）不影响本检查
          if (!effects[n.key] && /^(set_|give_|add_|remove_|change_|move_to_pool_at$)/.test(n.key)) return true;
        }});
      const scopes = {root: ctx};
      if (entry === 'now') engine.run(y, ctx, scopes);
      else engine.execute(one(ona[o], 'effect').children, ctx, scopes);
      if (exists) {
        assert.equal(globals['hd_hb_p_' + cid], person, `${f}/${entry}: 已存在人物应被沿用并写指针`);
        assert(person.flags.includes('hd_popclean_protect'), `${f}/${entry}: 沿用人物应加清理保护`);
      } else {
        assert(!Object.hasOwn(globals, 'hd_hb_p_' + cid), `${f}/${entry}: 人物不存在时不应写指针`);
      }
      runs++;
    }
  }
}
console.log(`PASS 动态：${fallbacks.length} 个旧档兜底效果 × 2 入口 × 存在/不存在 = ${runs} 次，只接管已存在人物、不生成`);
