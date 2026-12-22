'use strict';
// 2026-11-30 日志修复（空作用域／失败结算／崩溃前路径）离线检查。
// 六项：议和 GUI 玩家/战争守卫、推广文化无文化郡、军援候选人作用域名、
// 郡治男爵领交接、典籍 scope:owner、头衔销毁后行政政体切换。
// 生产脚本用 ck3_source_parser 解析、ck3_effect_harness 执行；引擎原语由夹具提供。
// LIVE ENGINE: NOT RUN —— 须重启 CK3 看下一轮日志。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { read, parse, byName, one, runner } = require('./helpers/ck3_effect_harness');
const root = path.resolve(__dirname, '..');
const results = [];
function test(name, fn) {
  try { fn(); results.push(['PASS', name]); }
  catch (e) { results.push(['FAIL', name, e.message.split('\n')[0]]); }
}
const defs = p => byName(parse(read(p)));
const find = (nodes, pred) => { for (const n of nodes || []) { if (pred(n)) return n; const x = find(n.children, pred); if (x) return x; } return null; };

// ---------------------------------------------------------------- 1. 议和 GUI
// 只模拟本检查关心的 GUI 求值：祖先 visible 为假时子控件绑定不求值。
function guiBlocks(src) {
  // 返回每个含 ScriptedGui/GetPlayer.MakeScope 绑定的行，及其祖先块头与祖先 visible。
  const lines = src.split(/\r?\n/); const stack = []; const out = [];
  const pending = [];
  for (const line of lines) {
    // 按出现顺序处理大括号与属性，单行块 `x = { visible = "..." }` 的属性归内层块；
    // 引号内的 # 与括号不算注释/结构（如 default_format = "#high"）。
    for (const m of line.matchAll(/([A-Za-z_]+)\s*=\s*"([^"]*)"|"[^"]*"|#.*$|\{|\}/g)) {
      if (m[0].startsWith('#')) break;
      if (m[0].startsWith('"')) continue;
      if (m[0] === '{') { stack.push({}); continue; }
      if (m[0] === '}') { stack.pop(); continue; }
      const top = stack[stack.length - 1]; if (!top) continue;
      const [, key, val] = m;
      if (key === 'datacontext') { const g = /^\[GetScriptedGui\('([a-z_0-9]+)'\)\]$/.exec(val); if (g) top.gui = g[1]; }
      if (['enabled', 'onclick', 'tooltip', 'visible'].includes(key) && /^\[ScriptedGui\.[^"]*GetPlayer\.MakeScope/.test(val))
        pending.push({ prop: key, expr: val, self: top, ancestors: stack.slice(0, -1) });
      else if (key === 'visible') top.visible = val;
    }
  }
  for (const p of pending) out.push({ ...p, gui: p.self.gui, ancestors: p.ancestors.map(s => s.visible).filter(Boolean) });
  return out;
}
function evalGui(expr, env) {
  expr = expr.replace(/^\[|\]$/g, '').trim();
  const call = /^([A-Za-z_]+)\((.*)\)$/s.exec(expr);
  const args = s => { const a = []; let d = 0, cur = ''; for (const c of s) { if (c === '(') d++; if (c === ')') d--; if (c === ',' && d === 0) { a.push(cur); cur = ''; } else cur += c; } a.push(cur); return a.map(x => x.trim()); };
  if (call && call[1] === 'And') return args(call[2]).every(x => evalGui(x, env));
  if (call && call[1] === 'Not') return !evalGui(call[2], env);
  if (expr === 'GetPlayer.IsValid') return env.player;
  if (expr === 'WarOverviewWindow.GetWar.IsValid') return env.war;
  if (/^GetVariableSystem\.Exists/.test(expr)) return false;
  if (/^ScriptedGui\./.test(expr)) {
    env.calls.push(expr);
    if (/GetPlayer\.MakeScope/.test(expr) && !env.player) env.errors.push('(no character) ' + expr.slice(0, 40));
    if (/GetWar\.MakeScope/.test(expr) && !env.war) env.errors.push('(no war) ' + expr.slice(0, 40));
    return true;
  }
  throw Error('GUI 夹具不支持表达式 ' + expr);
}
function runGui(binds, env) {
  // 祖先 visible 为假时整组不求值；控件自身 visible（含脚本 GUI 的 IsShown）先求，为假则其余绑定不求。
  for (const self of new Set(binds.map(b => b.self))) {
    const group = binds.filter(b => b.self === self);
    if (!group[0].ancestors.every(v => evalGui(v, env))) continue;
    if (self.visible && !evalGui(self.visible, env)) continue;
    const vis = group.find(b => b.prop === 'visible');
    if (vis) { env.byGui[vis.gui] = (env.byGui[vis.gui] || 0) + 1; if (!evalGui(vis.expr, env)) continue; }
    for (const b of group.filter(b => b.prop !== 'visible')) { env.byGui[b.gui] = (env.byGui[b.gui] || 0) + 1; evalGui(b.expr, env); }
  }
}
test('议和：打开和约按钮四入口（启用/点击/提示）在无玩家或战争失效时不求值', () => {
  const src = read('gui/window_war_overview.gui');
  const binds = guiBlocks(src).filter(b => b.gui === 'hd_peace_open_treaty_gui');
  assert.ok(binds.length >= 3, '找不到 hd_peace_open_treaty_gui 绑定');
  assert.deepEqual([...new Set(binds.map(b => b.prop))].sort(), ['enabled', 'onclick', 'tooltip']);
  for (const [player, war] of [[false, true], [true, false], [false, false]]) {
    const env = { player, war, calls: [], errors: [], byGui: {} };
    runGui(binds, env);
    assert.deepEqual(env.errors, [], `player=${player} war=${war} 仍把空作用域传给脚本 GUI`);
  }
  const ok = { player: true, war: true, calls: [], errors: [], byGui: {} };
  runGui(binds, ok);
  assert.equal(ok.byGui.hd_peace_open_treaty_gui, binds.length, '有效战争时普通议和分支须照常求值');
});
test('议和：脚本结算按钮显示/启用/点击在无玩家或战争失效时不求值，有效时走脚本结算分支', () => {
  const src = read('gui/hd_peace_routing.gui');
  const binds = guiBlocks(src).filter(b => b.gui === 'hd_peace_scripted_settle_gui');
  assert.deepEqual([...new Set(binds.map(b => b.prop))].sort(), ['enabled', 'onclick', 'visible']);
  for (const [player, war] of [[false, true], [true, false], [false, false]]) {
    const env = { player, war, calls: [], errors: [], byGui: {} };
    runGui(binds, env);
    assert.deepEqual(env.errors, [], `player=${player} war=${war} 仍把空作用域传给脚本 GUI`);
  }
  const ok = { player: true, war: true, calls: [], errors: [], byGui: {} };
  runGui(binds, ok);
  assert.equal(ok.byGui.hd_peace_scripted_settle_gui, binds.length, '有效战争时脚本结算分支须照常求值');
  assert.ok(!ok.byGui.hd_peace_open_treaty_gui, '两分支不串');
});

// ---------------------------------------------------------------- 2. 推广文化
test('推广文化：各郡郡治省份均有文化（history/provinces）', () => {
  const counties = {};
  const walk = nodes => { for (const n of nodes || []) { if (!n.children) continue;
    if (/^c_/.test(n.key)) { const b = n.children.find(x => /^b_/.test(x.key) && x.children); const p = b && b.children.find(x => x.key === 'province'); if (p) counties[n.key] = p.value; }
    walk(n.children); } };
  const dir = path.join(root, 'common/landed_titles');
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.txt'))) walk(parse(read(path.join(dir, f))).children);
  const cult = new Set();
  const pdir = path.join(root, 'history/provinces');
  for (const f of fs.readdirSync(pdir).filter(f => f.endsWith('.txt')))
    for (const n of parse(read(path.join(pdir, f))).children)
      if (/^\d+$/.test(n.key) && n.children && find(n.children, x => x.key === 'culture')) cult.add(n.key);
  const miss = Object.entries(counties).filter(([, p]) => !cult.has(p)).map(([c, p]) => c + '(' + p + ')');
  assert.ok(Object.keys(counties).length > 1000);
  assert.deepEqual(miss, [], '郡治省份缺文化');
});
const steward = defs('common/council_tasks/00_steward_tasks.txt');
const cultureRef = n => (n.key === 'culture' || /(^|\.)culture$/.test(n.key) || /scope:county\.culture/.test(n.key + ' ' + (n.value || '')) || n.value === 'steward_promote_culture_contextual_bonuses');
// 在无文化之郡上按语句顺序求值，遇到未守卫的文化读取即报错（CK3 触发器按序短路）。
function walkNoCulture(nodes, guarded, where, inCounty) {
  for (const n of nodes || []) {
    if (n.key === 'exists' && (n.value === 'culture' && inCounty || n.value === 'scope:county.culture')) return 'stop';
    if (['if', 'else_if'].includes(n.key)) {
      const lim = n.children.find(x => x.key === 'limit');
      if (walkNoCulture(lim.children, guarded, where, inCounty) === 'stop') continue; // limit 为假，分支不执行
      if (walkNoCulture(n.children.filter(x => x.key !== 'limit'), guarded, where, inCounty) === 'stop') return 'stop';
      continue;
    }
    if (n.key === 'add' && n.value === 'steward_promote_culture_contextual_bonuses') throw Error(where + ' 未守卫读取 steward_promote_culture_contextual_bonuses');
    if (inCounty && n.key === 'culture') throw Error(where + ' 未守卫读取 culture');
    if (/scope:county\.culture/.test(n.key + ' ' + (n.value || ''))) throw Error(where + ' 未守卫读取 scope:county.culture');
    if (n.children && n.key !== 'desc') {
      const sub = walkNoCulture(n.children, guarded, where, n.key === 'scope:county' ? true : (/^(scope:councillor|culture|any_|scope:councillor_liege)/.test(n.key) ? false : inCounty));
      if (sub === 'stop' && ['scope:county', 'AND', 'limit'].includes(n.key)) return 'stop';
    }
  }
}
for (const task of ['task_promote_culture', 'task_accept_culture']) {
  test(`推广文化：${task} 选县遇无文化之郡先拒绝`, () => {
    const pc = one(steward[task], 'potential_county');
    const sc = one(pc, 'scope:county');
    assert.equal(walkNoCulture(sc.children, false, task + ':potential_county', true), 'stop', task + ' 选县未拒绝无文化郡');
  });
}
test('推广文化：进度计算在无文化之郡不读文化加成', () => {
  const prog = one(steward.task_promote_culture, 'progress');
  walkNoCulture(prog.children, false, 'task_promote_culture:progress', false);
});

// ---------------------------------------------------------------- 3. 军援候选人
test('军援：候选人临时作用域不与调用方 joining_governor 撞名且引用一致', () => {
  const trg = defs('common/scripted_triggers/zzzz_WJ_central_aid_officer_triggers.txt').tgp_celestial_military_governor_can_join_war_trigger;
  const saves = []; const refs = new Set();
  const w = ns => { for (const n of ns || []) { if (n.key === 'save_temporary_scope_as') saves.push(n.value); for (const t of [n.key, n.value]) { const m = /^scope:([a-z_0-9]+)$/.exec(t || ''); if (m) refs.add(m[1]); } w(n.children); } };
  w(trg.children);
  assert.equal(saves.length, 1);
  assert.notEqual(saves[0], 'joining_governor', '临时候选人仍叫 joining_governor');
  assert.deepEqual([...refs], [saves[0]], '触发器内引用须全部指向新名');
  // 调用方（区内军援互动）存的 joining_governor 在求值触发器后保持原值
  const tr = defs('common/scripted_triggers/zzzz_WJ_central_aid_officer_triggers.txt');
  const e = runner({ triggers: tr, effects: {}, values: {}, primitives: {
    highest_held_title_tier: () => true, vassal_contract_has_flag: () => true, has_title: () => false,
    any_war_ally: () => false, is_at_war_with: () => false, any_war_enemy: () => false,
  } });
  const caller = { id: 'caller_saved' }, cand = { id: 'cand' }, tgt = { id: 'tgt' }, mow = { id: 'mow' };
  const scopes = { joining_governor: caller };
  const okc = e.check(tr.tgp_celestial_military_governor_can_join_war_trigger.children, cand, scopes, { TARGET_GOVERNOR: tgt, MINISTER_OF_WAR: mow });
  assert.equal(okc, true);
  assert.equal(scopes.joining_governor, caller, '调用方 joining_governor 被候选人覆盖');
});

// ---------------------------------------------------------------- 4. 郡治男爵领交接
function titleFixture(holder, baroniesFirst = true) {
  const prov = cap => ({ is_county_capital: cap });
  const county = (id) => ({ id, tier: 2, holder });
  const c1 = county('c1'), c2 = county('c2');
  const b1cap = { id: 'b1cap', tier: 1, holder, county: c1, title_province: prov(true) };
  const b1 = { id: 'b1', tier: 1, holder, county: c1, title_province: prov(false) };
  const b2cap = { id: 'b2cap', tier: 1, holder, county: c2, title_province: prov(true) };
  c1.capital = b1cap; c2.capital = b2cap;
  const k = { id: 'k', tier: 4, holder };
  // 引擎 every_held_title 顺序不保证：默认让男爵领排在所属郡之前（最坏情况）
  const list = baroniesFirst ? [k, b1cap, b1, c1, b2cap, c2] : [k, c1, b1cap, b1, c2, b2cap];
  return { list, c1, c2, b1cap, b1, b2cap, k };
}
function transferEngine(log) {
  return (title, newHolder) => {
    if (title.tier === 1 && title.title_province?.is_county_capital) throw Error('Trying to change ownership of a capital barony: ' + title.id);
    log.push(title.id); title.holder = newHolder;
    if (title.tier === 2 && title.capital) title.capital.holder = newHolder; // 郡治随郡
  };
}
const transferPrims = e => ({
  NAND: (c, s, n, p) => !e().check(n.children, c, s, p),
  tier: (c, s, n, p) => c.tier === e().resolve(n.value, c, s, p),
  holder: (c, s, n, p) => c.holder === e().resolve(n.value, c, s, p),
  is_county_capital: (c, s, n) => (c.is_county_capital === true) === (n.value === 'yes'),
  is_alive: (c) => c.is_alive !== false,
});
test('郡治交接：刘备继承陶谦遗产按郡结算郡治、普通男爵领照转、每郡一次（含重复调用）', () => {
  const eff = defs('common/scripted_effects/zz_hd_liu_bei_aftermath_effects.txt').hd_lb_commit_bequest_effect;
  const loop = find(eff.children, n => n.key === 'every_in_list' && n.children.some(x => x.key === 'list' && x.value === 'hd_lb_ceded_titles'));
  assert.ok(loop);
  const tao = { id: 'tao' }, lb = { id: 'liu_bei' };
  const f = titleFixture(tao); const log = []; const move = transferEngine(log);
  let e; const E = () => e;
  e = runner({ triggers: {}, effects: {}, values: {}, primitives: transferPrims(E), onEffect(n, c, s, p) {
    if (n.key === 'change_title_holder_include_vassals') { move(c, E().resolve(one(n, 'holder').value, c, s, p)); return true; }
  } });
  const scopes = { lists: { hd_lb_ceded_titles: f.list }, hd_lb_bequest_change: {} };
  const chars = { liu_bei: lb };
  e.resolve = (orig => (t, c, s, p) => t === 'character:liu_bei' ? chars.liu_bei : orig(t, c, s, p))(e.resolve);
  e.execute([loop], {}, scopes, {});
  assert.deepEqual(log.sort(), ['b1', 'c1', 'c2', 'k']);
  assert.ok(f.list.every(t => t.holder === lb), '全部头衔（含郡治）应归刘备');
  e.execute([loop], {}, scopes, {}); // 重复调用：同一持有者再转为无害，不触发郡治错误
});
test('郡治交接：公孙线冀州交接按郡结算郡治，已失效（非韩馥持有）不转，重复调用不重转', () => {
  const eff = defs('common/scripted_effects/zzzzzz_hd4_gongsun_effects.txt').hd4_jizhou_handover_effect;
  const loops = [];
  const w = ns => { for (const n of ns || []) { if (n.key === 'every_in_list' && n.children.some(x => x.key === 'variable' && x.value === 'hd4_han_titles') && find(n.children, x => x.key === 'change_title_holder')) loops.push(n); w(n.children); } };
  w(eff.children);
  assert.equal(loops.length, 2, '冀州交接应有两段转头衔循环（王国级与其余）');
  const hanfu = { id: 'han_fu' }, ys = { id: 'yuan_shao' }, other = { id: 'other' };
  for (const baroniesFirst of [true, false]) {
  const f = titleFixture(hanfu, baroniesFirst); f.list.push({ id: 'lost', tier: 2, holder: other });
  const log = []; const move = transferEngine(log);
  let e; const E = () => e;
  e = runner({ triggers: {}, effects: {}, values: {}, primitives: transferPrims(E), onEffect(n, c, s, p) {
    if (n.key === 'change_title_holder') { move(c, E().resolve(one(n, 'holder').value, c, s, p)); return true; }
    if (n.key === 'every_in_list') {
      for (const t of [...f.list]) if (E().check(n.children.find(x => x.key === 'limit')?.children || [], t, s, p))
        E().execute(n.children.filter(x => !['variable', 'limit'].includes(x.key)), t, s, p);
      return true;
    }
  } });
  e.resolve = (orig => (t, c, s, p) => ({ 'character:han_fu': hanfu, 'character:yuan_shao': ys }[t] ?? orig(t, c, s, p)))(e.resolve);
  for (const l of loops) e.execute([l], {}, { hd4_han_rank_change: {}, hd4_han_realm_change: {} }, {});
  assert.deepEqual(log.sort(), ['b1', 'c1', 'c2', 'k']);
  assert.equal(f.list.find(t => t.id === 'lost').holder, other, '已失效头衔不应被转');
  const before = log.length;
  for (const l of loops) e.execute([l], {}, { hd4_han_rank_change: {}, hd4_han_realm_change: {} }, {});
  assert.equal(log.length, before, '重复调用不应重转');
  }
});

// ---------------------------------------------------------------- 5. 典籍 scope:owner
test('典籍：创建时 scope:owner 为实际持有者，作者独立（有作者/无作者/持有者已死）', () => {
  const effs = defs('common/scripted_effects/zz_hd_bk_artifacts_effects.txt');
  for (const withCreator of [true, false]) {
    const holder = { id: 'holder', is_alive: true, vars: {} }, author = { id: 'author', is_alive: true, vars: {} };
    const seen = [];
    let e;
    e = runner({ triggers: {}, effects: effs, values: {}, primitives: {}, onEffect(n, c, s) {
      if (n.key === 'create_artifact') {
        // 原版 book_subject_* 权重：有 owner.var:book_artifact_author 用作者，否则用 scope:owner
        assert.ok(s.owner, 'create_artifact 时缺 scope:owner');
        const subj = s.owner.vars.book_artifact_author ?? s.owner;
        seen.push({ owner: s.owner, author: s.author, subj });
        s.newly_created_artifact = { vars: {} };
        return true;
      }
      if (['set_global_variable', 'debug_log', 'hd_bk_toast_effect'].includes(n.key)) return true;
    } });
    const scopes = withCreator ? { hd_bk_creator: author } : {};
    e.execute(effs.hd_bk_make_artifact_effect.children, {}, scopes, { OWNER: holder, KEY: 'k', RARITY: 'r', TYPE: 'book', VIS: 'book', W: 1 });
    assert.equal(seen.length, 1);
    assert.equal(seen[0].owner, holder, 'scope:owner 须为实际持有者');
    assert.equal(seen[0].author, withCreator ? author : holder, '作者作用域保持原逻辑');
    assert.equal(seen[0].subj, withCreator ? author : holder, '主题按作者（有）或持有者（无）算');
  }
  const dead = { id: 'dead', is_alive: false, vars: {} };
  let made = 0;
  const e2 = runner({ triggers: {}, effects: effs, values: {}, onEffect(n) { if (n.key === 'create_artifact') made++; return ['create_artifact', 'set_global_variable', 'debug_log', 'hd_bk_toast_effect'].includes(n.key) || undefined; } });
  e2.execute(effs.hd_bk_make_artifact_effect.children, {}, {}, { OWNER: dead, KEY: 'k', RARITY: 'r', TYPE: 'book', VIS: 'book', W: 1 });
  assert.equal(made, 0, '持有者已死不创建');
});
test('典籍：生成器源码含同款修补（save_scope_as = owner、book_artifact_author）', () => {
  const path='tools/hd_bk_artifacts/gen_bk_artifacts.py';
  const gen=read(path)||require('node:child_process').execFileSync('git',['show','HEAD:'+path],{cwd:root,encoding:'utf8'});
  assert.match(gen, /\\t\\t\\tsave_scope_as = owner\n|\t\t\tsave_scope_as = owner\r?\n/, '生成器未同步');
  assert.match(gen, /name = book_artifact_author value = scope:hd_bk_creator days = 1/);
});

// ---------------------------------------------------------------- 6. 崩溃前路径
const onTitle = defs('common/on_action/title_on_actions.txt').on_title_destroyed;
const adminEff = defs('common/scripted_effects/07_dlc_ep3_scripted_effects.txt').admin_change_government_effect;
test('崩溃前路径：头衔销毁后只对仍为统治者的行政独立君主切换政体（有效/已失效/重复调用）', () => {
  const first = one(onTitle, 'effect').children.find(n => n.key === 'if' && n.children.some(x=>x.key==='admin_change_government_effect'));
  const limit = one(first, 'limit');
  assert.ok(find(first.children, n => n.key === 'admin_change_government_effect'));
  const landed = { id: 'e_dead', tier: 5 };
  let e;
  e = runner({ triggers: {}, effects: {}, values: {}, primitives: {
    is_ruler: (c, s, n) => (c.titles.length > 0) === (n.value === 'yes'),
    government_has_mechanic: (c, s, n) => c.gov === 'administrative' && n.value === 'administrative',
    top_liege: (c) => c.liege == null,
    administrative_counts_can_be_independent: (c, s, n) => n.value === 'no',
    any_held_title: (c, s, n, p) => c.titles.some(t => e.check(n.children, t, { ...s, prev: c }, p)),
    title_tier: (c, s, n, p) => c.tier >= e.resolve(n.value, c, s, p),
    is_noble_family_title: (c, s, n) => (c.family === true) === (n.value === 'yes'),
  } });
  const check = ch => e.check(limit.children, ch, { landed_title: landed }, {});
  // 有效：仍持有王国以下头衔的行政独立君主 → 切换
  const valid = { titles: [{ id: 'd', tier: 3 }], gov: 'administrative', liege: null };
  assert.equal(check(valid), true, '有效统治者应切换政体');
  // 已失效：最后头衔已销毁、非统治者 → 跳过
  const gone = { titles: [], gov: 'administrative', liege: null };
  assert.equal(check(gone), false, '非统治者仍会调用政体切换');
  // 重复调用：已切出行政政体后再次销毁头衔 → 跳过
  const again = { titles: [{ id: 'd', tier: 3 }], gov: 'feudal', liege: null };
  assert.equal(check(again), false, '重复调用仍切换');
});
test('崩溃前路径：政体切换日本封建分支在无领主时不读取 liege', () => {
  const branch = adminEff.children.find(n => n.key === 'else_if' && find(n.children, x => x.key === 'change_government' && x.value === 'japan_feudal_government'));
  const limit = one(branch, 'limit');
  const e = runner({ triggers: {}, effects: {}, values: {}, primitives: {
    tgp_can_become_japanese_feudal_trigger:c=>{assert(c.liege);return true;},
    is_independent_ruler: (c, s, n) => (c.independent === true) === (n.value === 'yes'),
    government_has_flag: c => !!c.feudal,
  } });
  const noLiege = { independent: false, liege: undefined };
  assert.equal(e.check(limit.children, noLiege, {}, {}), false);
  const withLiege = { independent: false, liege: { id: 'l' } };
  assert.equal(e.check(limit.children, withLiege, {}, {}), false); // 领主非日本封建，正常不入分支
  withLiege.liege.feudal=true;assert(e.check(limit.children,withLiege,{},{}));
});

let fail = 0;
for (const r of results) { if (r[0] === 'FAIL') fail++; console.log(r.join(' | ')); }
console.log(`${results.length - fail}/${results.length} passed. LIVE ENGINE: NOT RUN`);
process.exitCode = fail ? 1 : 0;
