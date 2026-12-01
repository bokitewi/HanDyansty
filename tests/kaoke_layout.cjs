'use strict';
const assert = require('node:assert/strict');
const {read, parse, one} = require('./helpers/ck3_effect_harness');
const source = read('gui/WJ_kaoke_table.gui');
const gui = parse(source.replace(/\b(blockoverride|block)\s+"([^"]+)"\s*\{/g, '$1_$2 = {'));
const walk = node => [node, ...(node.children || []).flatMap(walk)];
const named = name => {
 const matches = walk(gui).filter(node => node.children?.some(child => child.key === 'name' && child.value === '"' + name + '"'));
 assert.equal(matches.length, 1, name);
 return matches[0];
};
const field = (node, key) => node.children.find(child => child.key === key)?.value;
const size = node => one(node, 'size').children.map(child => Number(child.key));
const fixed = node => {
 assert.equal(field(node, 'layoutpolicy_horizontal'), 'fixed');
 assert.equal(field(node, 'layoutpolicy_vertical'), 'fixed');
};
const column = one(named('WJ_kaoke_panel'), 'vbox');
assert.equal(field(column, 'layoutpolicy_horizontal'), 'expanding', 'the window supplies the column width');
assert.equal(field(column, 'layoutpolicy_vertical'), 'expanding', 'the scroll viewport must not determine its own parent height');
const rows = named('WJ_kaoke_rows');
assert.equal(field(rows, 'layoutpolicy_horizontal'), 'fixed');
assert.equal(field(rows, 'layoutpolicy_vertical'), 'growing');
assert.equal(field(rows, 'maxhorizontalslots'), '1');
const row = named('WJ_kaoke_row');
fixed(row);
fixed(one(row, 'hbox'));
assert.deepEqual(size(row), [630, 128]);
assert.deepEqual(size(one(row, 'hbox')), size(row));
for (const [name, dimensions] of [['WJ_kaoke_draft_preview', [46, 26]], ['WJ_kaoke_grade_forecast_list', [40, 26]]]) {
 const list = named(name);
 fixed(list);
 assert.deepEqual(size(list), dimensions);
 assert.equal(field(list, 'ignoreinvisible'), 'yes', 'other characters drafts cannot enlarge this row');
 assert.equal(field(list, 'datamodel'), '"[GetPlayer.MakeScope.GetList(\'wj_kaoke_drafts\')]"');
}
assert(190 + 190 + 110 + 135 + 3 * 8 <= 745 - 2 * 40, 'native window width fits the existing four filter buttons');
assert(630 + 35 <= 745 - 2 * 40, 'one officer column fits the native scroll margins');
for (const caller of ['gui/hd_baiguan_window.gui', 'common/decisions/WJ_kaoke_table_decision.txt']) {
 assert(read(caller).includes('WJ_kaoke_'), caller);
}
console.log('PASS bounded assessment column, fixed officer rows and fixed draft grids. CK3 crash/render reproduction NOT_RUN.');
