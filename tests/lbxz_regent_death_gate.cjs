'use strict';
// 入蜀 B 线留守者死亡钩子 hd_lbxz_regent_on_death 与 hd_lbxz_find_jing_regent_effect 的离线检查。
// 直接解析生产脚本，用一个只认本检查涉及语句的严格小解释器求值：
//   - 读取未设置的 global_var:* 记为一条“取变量失败”错误（对应 error.log 的
//     Failed to fetch variable ... due to not being set），并按空作用域处理；
//   - 遇到不认识的语句直接抛错，避免静默放过。
// 引擎原语（primary_heir、是否在世、hd_lbxz_retains_jing_estate_trigger）由夹具提供。
// 不能证明实机时序；须重启 CK3 后看下一轮 error.log。LIVE ENGINE: NOT RUN
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { parse } = require('./helpers/ck3_source_parser');

const mod = path.resolve(__dirname, '..');
const src = f => fs.readFileSync(path.join(mod, f), 'utf8').replace(/^﻿/, '');
const top = (ast, key) => {
  const a = ast.children.filter(n => n.key === key);
  assert.equal(a.length, 1, `应恰有一个 ${key}`);
  return a[0];
};
const child = (n, key) => n.children.find(c => c.key === key);

const onActions = parse(src('common/on_action/zz_hd_lbxz_death_on_actions.txt'));
const effects = parse(src('common/scripted_effects/zz_hd_lbxz_shu_b_effects.txt'));
const regentOnDeath = top(onActions, 'hd_lbxz_regent_on_death');
const findEffect = top(effects, 'hd_lbxz_find_jing_regent_effect');
const VARS = ['hd_lbxz_jing_regent', 'hd_lbxz_jing_regent_heir'];

// ---------- 解释器 ----------
function makeWorld(globals) {
  return { globals: { ...globals }, errors: [], tempScopes: {} };
}
function fetchVar(world, token) {
  const name = token.slice('global_var:'.length);
  if (!Object.hasOwn(world.globals, name)) {
    world.errors.push(`Failed to fetch variable for '${name}' due to not being set`);
    return null;
  }
  return world.globals[name];
}
function resolveScope(world, ctx, token) {
  if (token === 'this') return ctx;
  if (token === 'primary_heir') return ctx.primary_heir ?? null;
  if (token.startsWith('global_var:')) return fetchVar(world, token);
  throw new Error(`未支持的作用域 ${token}`);
}
function trig(world, ctx, nodes) {
  // 隐式 AND，短路；trigger_if/trigger_else 成对处理。
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (n.key === 'trigger_if') {
      const chain = [n];
      while (nodes[i + 1] && ['trigger_else_if', 'trigger_else'].includes(nodes[i + 1].key)) chain.push(nodes[++i]);
      let ok = true;
      for (const c of chain) {
        const lim = child(c, 'limit');
        if (c.key === 'trigger_else' || trig(world, ctx, lim.children)) {
          ok = trig(world, ctx, c.children.filter(x => x.key !== 'limit'));
          break;
        }
      }
      if (!ok) return false;
      continue;
    }
    if (!one(world, ctx, n)) return false;
  }
  return true;
}
function one(world, ctx, n) {
  switch (n.key) {
    case 'AND': return trig(world, ctx, n.children);
    case 'OR': return n.children.some(c => trig(world, ctx, [c]));
    case 'NOT': return !trig(world, ctx, n.children);
    case 'always': return n.value === 'yes';
    case 'has_global_variable': return Object.hasOwn(world.globals, n.value);
    case 'is_alive': return (ctx.alive !== false) === (n.value === 'yes');
    case 'hd_lbxz_retains_jing_estate_trigger': return (!!ctx.retains) === (n.value === 'yes');
    case 'this': {
      assert.ok(['=', '?='].includes(n.op));
      const right = resolveScope(world, ctx, n.value);
      return right !== null && right === ctx;
    }
  }
  if (n.children && /^(primary_heir|global_var:)/.test(n.key)) {
    const target = resolveScope(world, ctx, n.key);
    if (target === null) return false;
    return trig(world, target, n.children);
  }
  throw new Error(`未支持的触发语句 ${n.key}`);
}
function eff(world, ctx, nodes) {
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (n.key === 'if') {
      const chain = [n];
      while (nodes[i + 1] && ['else_if', 'else'].includes(nodes[i + 1].key)) chain.push(nodes[++i]);
      for (const c of chain) {
        const lim = child(c, 'limit');
        if (c.key === 'else' || trig(world, ctx, lim.children)) {
          eff(world, ctx, c.children.filter(x => x.key !== 'limit'));
          break;
        }
      }
      continue;
    }
    if (n.key === 'set_global_variable') {
      const name = child(n, 'name').value;
      world.globals[name] = resolveScope(world, ctx, child(n, 'value').value);
      continue;
    }
    if (n.key === 'save_temporary_scope_as') { world.tempScopes[n.value] = ctx; continue; }
    if (n.children && /^global_var:/.test(n.key)) {
      const target = resolveScope(world, ctx, n.key);
      if (target !== null) eff(world, target, n.children);
      continue;
    }
    throw new Error(`未支持的效果语句 ${n.key}`);
  }
}
function fireDeath(globals, dead) {
  const world = makeWorld(globals);
  if (trig(world, dead, child(regentOnDeath, 'trigger').children)) {
    eff(world, dead, child(regentOnDeath, 'effect').children);
  }
  return world;
}

// ---------- 结构断言：每次读取前都有同名 has_global_variable 闸门 ----------
// 规则：每个出现 global_var:<VAR> 的语句，必须处在某个 trigger_if/if 的主体中，
// 且该块 limit 里有 has_global_variable = <VAR>；或者处在 limit 内、并且同一 limit/AND 中
// 它前面已有 has_global_variable = <VAR>（且该链为 trigger_if 形式，确保缺失时不求值）。
function checkGated(root, label) {
  const problems = [];
  function walk(nodes, guarded) {
    for (const n of nodes) {
      const refs = [n.key, n.value].filter(t => typeof t === 'string' && t.startsWith('global_var:'))
        .map(t => t.slice(11)).filter(v => VARS.includes(v));
      for (const v of refs) if (!guarded.has(v)) problems.push(`${label}: global_var:${v} 读取前缺少 has_global_variable 闸门`);
      if (!n.children) continue;
      let inner = guarded;
      if (['trigger_if', 'trigger_else_if', 'if', 'else_if'].includes(n.key)) {
        const lim = child(n, 'limit');
        const lc = lim?.children ?? [];
        const gates = lc.filter(c => c.key === 'has_global_variable').map(c => c.value);
        // limit 里“trigger_if{has_global_variable=V ...} trigger_else{always=no}”同样保证主体执行时 V 已存在。
        lc.forEach((c, i) => {
          const els = lc[i + 1];
          if (c.key === 'trigger_if' && els?.key === 'trigger_else' && els.children.length === 1 &&
              els.children[0].key === 'always' && els.children[0].value === 'no')
            gates.push(...child(c, 'limit').children.filter(x => x.key === 'has_global_variable').map(x => x.value));
        });
        if (lim) walk(lim.children.filter(c => c.key !== 'has_global_variable'), guarded);
        inner = new Set([...guarded, ...gates]);
        walk(n.children.filter(c => c.key !== 'limit'), inner);
        continue;
      }
      walk(n.children, inner);
    }
  }
  walk(root.children, new Set());
  return problems;
}

const results = [];
function check(name, fn) {
  try { fn(); results.push(['PASS', name]); }
  catch (e) { results.push(['FAIL', name, e.message.split('\n')[0]]); }
}

const heir = () => ({ name: '继承人', alive: true });
function person(name, extra = {}) { return { name, alive: false, ...extra }; }

check('结构：on_death 两个比较分支各自有 has_global_variable 闸门', () => {
  const p = checkGated(child(regentOnDeath, 'trigger'), 'hd_lbxz_regent_on_death');
  const refs = JSON.stringify(regentOnDeath).match(/global_var:hd_lbxz_jing_regent(_heir)?"/g) ?? [];
  assert.ok(refs.length >= 2, '两个比较分支都应保留');
  assert.deepEqual(p, []);
});
check('结构：hd_lbxz_find_jing_regent_effect 读取前有闸门', () => {
  assert.deepEqual(checkGated(findEffect, 'hd_lbxz_find_jing_regent_effect'), []);
});

check('两变量都不存在：普通角色死亡不取变量、不写入', () => {
  const w = fireDeath({}, person('路人', { primary_heir: heir() }));
  assert.deepEqual(w.errors, []);
  assert.ok(!('hd_lbxz_jing_regent_heir' in w.globals));
});
check('只有留守者：普通角色死亡不取 heir 变量、不写入', () => {
  const regent = person('留守者');
  const w = fireDeath({ hd_lbxz_jing_regent: regent }, person('路人', { primary_heir: heir() }));
  assert.deepEqual(w.errors, []);
  assert.ok(!('hd_lbxz_jing_regent_heir' in w.globals));
});
check('只有留守者：留守者死亡、有在世继承人 → 写入 heir = primary_heir', () => {
  const h = heir();
  const regent = person('留守者', { primary_heir: h });
  const w = fireDeath({ hd_lbxz_jing_regent: regent }, regent);
  assert.deepEqual(w.errors, []);
  assert.equal(w.globals.hd_lbxz_jing_regent_heir, h);
});
check('两变量都在：继承人（heir）死亡、有在世继承人 → heir 改写为其继承人', () => {
  const h2 = heir();
  const regent = person('留守者');
  const h1 = person('第一继承人', { primary_heir: h2 });
  const w = fireDeath({ hd_lbxz_jing_regent: regent, hd_lbxz_jing_regent_heir: h1 }, h1);
  assert.deepEqual(w.errors, []);
  assert.equal(w.globals.hd_lbxz_jing_regent_heir, h2);
});
check('两变量都在：普通角色死亡不改写', () => {
  const regent = person('留守者'); const h1 = person('第一继承人');
  const w = fireDeath({ hd_lbxz_jing_regent: regent, hd_lbxz_jing_regent_heir: h1 }, person('路人', { primary_heir: heir() }));
  assert.deepEqual(w.errors, []);
  assert.equal(w.globals.hd_lbxz_jing_regent_heir, h1);
});
check('留守者死亡、无在世继承人 → 不写入', () => {
  const regent = person('留守者', { primary_heir: { name: '已死', alive: false } });
  const w = fireDeath({ hd_lbxz_jing_regent: regent }, regent);
  assert.deepEqual(w.errors, []);
  assert.ok(!('hd_lbxz_jing_regent_heir' in w.globals));
  const regent2 = person('留守者2');
  const w2 = fireDeath({ hd_lbxz_jing_regent: regent2 }, regent2);
  assert.deepEqual(w2.errors, []);
  assert.ok(!('hd_lbxz_jing_regent_heir' in w2.globals));
});
check('剧情清理（两变量已 remove）后原留守者再死/他人死亡 → 不取变量、不写入', () => {
  const regent = person('留守者', { primary_heir: heir() });
  for (const dead of [regent, person('路人', { primary_heir: heir() })]) {
    const w = fireDeath({}, dead);
    assert.deepEqual(w.errors, []);
    assert.ok(!('hd_lbxz_jing_regent_heir' in w.globals));
  }
});
check('find 效果：只有留守者且仍掌旧地 → 存为 active_regent，无取变量错误', () => {
  const regent = { name: '留守者', retains: true };
  const w = makeWorld({ hd_lbxz_jing_regent: regent });
  eff(w, {}, findEffect.children);
  assert.deepEqual(w.errors, []);
  assert.equal(w.tempScopes.hd_lbxz_active_regent, regent);
});
check('find 效果：留守者已失地且 heir 未设 → 不取 heir 变量', () => {
  const w = makeWorld({ hd_lbxz_jing_regent: { name: '留守者', retains: false } });
  eff(w, {}, findEffect.children);
  assert.deepEqual(w.errors, []);
  assert.ok(!('hd_lbxz_active_regent' in w.tempScopes));
});
check('find 效果：留守者失地、heir 仍掌旧地 → 存 heir', () => {
  const h = { name: '继承人', retains: true };
  const w = makeWorld({ hd_lbxz_jing_regent: { name: '留守者', retains: false }, hd_lbxz_jing_regent_heir: h });
  eff(w, {}, findEffect.children);
  assert.deepEqual(w.errors, []);
  assert.equal(w.tempScopes.hd_lbxz_active_regent, h);
});
check('find 效果：两变量都不存在 → 无错误、无结果', () => {
  const w = makeWorld({});
  eff(w, {}, findEffect.children);
  assert.deepEqual(w.errors, []);
  assert.ok(!('hd_lbxz_active_regent' in w.tempScopes));
});

for (const r of results) console.log(r[0], r[1], r[2] ? '— ' + r[2] : '');
const failed = results.filter(r => r[0] === 'FAIL').length;
console.log(`${results.length - failed}/${results.length} 通过。LIVE ENGINE: NOT RUN`);
process.exit(failed ? 1 : 0);
