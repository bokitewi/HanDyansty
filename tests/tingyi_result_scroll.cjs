'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { parse } = require('./helpers/ck3_source_parser');

const source = fs.readFileSync(path.join(__dirname, '../gui/WJ_tingyi.gui'), 'utf8');
// Reuse the source parser for structural checks, not native GUI validation.
// Keep offsets so named GUI blocks and error locations still refer to production.
const normalized = source
 .replace(/\btypes\s+\w+\s*\{/g, m => 'root = {'.padEnd(m.length))
 .replace(/\btype\s+(\w+)\s*=\s*\w+\s*\{/g, (m, n) => `${n} = {`.padEnd(m.length))
 .replace(/\b(blockoverride|block)\s+"[^"]+"\s*\{/g, (m, n) => `${n} = {`.padEnd(m.length));
const tree = parse(normalized);
// Declaration normalization preserves child offsets but moves the opening brace
// within a padded header; inspect actual GUI headers rather than normalized openEnd.
const header = n => source.slice(n.start, source.indexOf('{', n.start) + 1);
const lists = fs.readFileSync(path.join(__dirname, '../gui/shared/lists.gui'), 'utf8');
const nativeStart = lists.indexOf('type scrollbox = scrollarea');
assert.ok(nativeStart >= 0, 'resolve the actual Beta scrollbox base type');
const nativeScrollbox = lists.slice(nativeStart, lists.indexOf('\n\t}', nativeStart) + 4);
assert.match(nativeScrollbox, /scrollbar_vertical\s*=\s*\{\s*using\s*=\s*Scrollbar_Vertical/);
assert.match(nativeScrollbox, /scrollwidget\s*=\s*\{\s*block\s+"scrollbox_replace_vbox"/);
const prop = (n, k) => n.children?.find(c => c.key === k);
const value = (n, k) => prop(n, k)?.value;
const vector = (n, k) => prop(n, k)?.children?.map(c => Number(c.key));
const field = (n, k) => {
 const p = prop(n, k);
 return p && source.slice(p.start, p.end).replace(/^\w+\s*=\s*/, '');
};
const walk = (n, f, parents = []) => {
 f(n, parents);
 for (const child of n.children || []) walk(child, f, [...parents, n]);
};
const all = (n, f) => {
 const out = [];
 walk(n, (c, a) => { if (f(c, a)) out.push(c); });
 return out;
};
const named = name => {
 const nodes = all(tree, n => value(n, 'name') === JSON.stringify(name));
 assert.equal(nodes.length, 1, `unique component ${name}`);
 return nodes[0];
};
const isPane = n => n.key === 'widget' && vector(n, 'position')?.[0] === 484
 && [427, 561].includes(vector(n, 'position')?.[1]) && vector(n, 'size')?.[1] >= 248;
const panes = all(tree, isPane).filter(n => value(n, 'name') !== '"WJ_ty_empty_issue"');
const topics = new Set();
const viewports = new Set();
for (const pane of panes) {
 for (const m of (value(pane, 'visible') || '').matchAll(/Var\('wj_ty_topic'\)\.GetValue, '\(CFixedPoint\)(\d+)'/g)) topics.add(Number(m[1]));
 const scrolls = all(pane, n => n.key === 'scrollbox');
 assert.ok(scrolls.length, `result pane has scrolling: ${value(pane, 'name') || pane.start}`);
 for (const scroll of scrolls) viewports.add(scroll);
 walk(pane, (n, parents) => {
  if (n.key !== 'text_multi' || parents.some(p => p.key === 'scrollbox')) return;
  // The peerage empty-state prompt is not an enacted consequence.
  assert.match(value(n, 'text'), /WJ_ty_choose_submatter_first.*WJ_ty_peer_choose_action/,
   `unscrolled body at source offset ${n.start}`);
 });
}
assert.deepEqual([...topics].sort((a, b) => a - b), Array.from({ length: 24 }, (_, i) => i + 1));
assert.equal(viewports.size, 46, 'all current Tingyi/memorial result and explanation viewports');
for (const scroll of viewports) {
 const name = value(scroll, 'name');
 assert.ok(name, 'result viewport has a unique inspectable name');
 named(JSON.parse(name));
 for (const anchor of ['parentanchor', 'widgetanchor']) assert.equal(value(scroll, anchor), 'top|left', `${name}: ${anchor}`);
 assert.equal(value(scroll, 'scrollbarpolicy_vertical'), 'as_needed', name);
 assert.equal(value(scroll, 'scissor'), 'yes', name);
 assert.equal(value(scroll, 'layoutpolicy_vertical'), 'fixed', name);
 assert.equal(field(scroll, 'maximumsize'), field(scroll, 'size'), `${name}: bounded viewport`);
 const root = scroll.children.find(n => n.key === 'blockoverride'
  && header(n).includes('"scrollbox_replace_vbox"'));
 assert.ok(root, `${name}: replace the inherited content root, not only a child inside its constrained vbox`);
 assert.equal(root.children.length, 1, `${name}: one measured scrollwidget content root`);
 assert.equal(root.children[0].key, 'vbox', `${name}: direct native scrollwidget flow root`);
 assert.ok(!prop(root.children[0], 'size') && !prop(root.children[0], 'layoutpolicy_vertical'), `${name}: unconstrained content height`);
 assert.ok(!scroll.children.some(n => n.key === 'blockoverride'
  && /"scrollbox_(?:content|margins)"/.test(header(n))), `${name}: no orphan overrides from the replaced root`);
 assert.equal(all(scroll, n => n.key === 'scrollbox').length, 1, `${name}: no nested scroll areas`);
 walk(scroll, (n, parents) => {
  assert.notEqual(value(n, 'text'), 'WJ_ty_confirm', `${name}: confirmation remains outside scrolling`);
  if (!['text_multi', 'WJ_ty_opinion_consequences'].includes(n.key)) return;
  assert.ok(!prop(n, 'size'), `${name}: no fixed text height inside the scroll content`);
  assert.equal(value(n, 'autoresize'), 'yes', name);
  assert.ok(Number(value(n, 'max_width')) > 0, `${name}: text wraps to a bounded width`);
  assert.ok(!prop(n, 'layoutpolicy_vertical'), `${name}: native text height must not shrink to the viewport`);
  if (n.key === 'text_multi') assert.ok(n.children.some(child => child.key === 'using' && child.value === 'Font_Size_Medium'), name);
  if (['vbox', 'hbox'].includes(parents.at(-1)?.key)) assert.ok(!prop(n, 'position'), `${name}: flow text has no absolute offset`);
 });
 // Fixed button rectangles must never be covered by a result viewport.
 const pane = panes.find(p => all(p, n => n === scroll).length);
 const rect = vector(scroll, 'position'), size = vector(scroll, 'size');
 if (rect && size) {
  for (const button of all(pane, n => n.key === 'WJ_ty_button' && value(n, 'text') === 'WJ_ty_confirm')) {
   const b = vector(button, 'position'), z = vector(button, 'size');
   if (b && z) assert.ok(rect[0] + size[0] <= b[0] || b[0] + z[0] <= rect[0]
    || rect[1] + size[1] <= b[1] || b[1] + z[1] <= rect[1], `${name}: confirmation overlap`);
  }
 }
}
for (const kind of [1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13]) {
 const scroll = named(`WJ_ty_native_law_effects_${kind}`);
 assert.equal(all(scroll, n => value(n, 'text') === 'WJ_ty_law_before_after').length, 1);
 const effect = all(scroll, n => /GetEffectDescription/.test(value(n, 'text') || ''));
 assert.equal(effect.length, 1, 'keep native law consequence, not a rewritten summary');
 assert.match(value(effect[0], 'visible'), /wj_ty_law_selected/, 'guard absent draft law on the text itself');
 assert.ok(!prop(scroll, 'visible'), 'current law remains readable before a draft is chosen');
}
for (let tier = 1; tier <= 6; tier++) assert.equal(all(named('WJ_ty_peerage_results'), n => value(n, 'text') === `WJ_ty_peer_result_${tier}`).length, 1);
for (const mode of ['province', 'division', 'treasury', 'salary', 'kaifu']) {
 for (const state of ['old', 'new']) assert.equal(all(named('WJ_ty_route_opinion_result'), n => value(n, 'text') === `WJ_ty_route_${state}_${mode}`).length, 1);
}
const opinion = all(tree, n => n.key === 'WJ_ty_opinion_consequences' && prop(n, 'text'))[0];
assert.ok(opinion.children.some(child => child.key === 'using' && child.value === 'Font_Size_Medium'));
assert.ok(opinion.children.filter(n => n.key === 'format_override').every(n => n.children.length === 2));
console.log(`PASS result scrolling: all 24 topic IDs, ${viewports.size} viewports, law/subitem/native data coverage, readable growing text and fixed confirmations (static source checks; native rendering remains pending).`);
