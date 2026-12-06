'use strict';

const assert = require('node:assert/strict');
const { read, parse, byName, one } = require('./helpers/ck3_effect_harness');

const view = read('gui/hd_fb_blocs_tab.gui');
const tabStart = view.indexOf('type vbox_hd_fb_blocs_tab = vbox');
const tab = view.slice(tabStart, view.indexOf('type vbox_hd_fb_bloc_item', tabStart));
const refresh = tab.match(/state = \{\s*name = hd_fb_ui_refresh\b[\s\S]*?\n\t\t\}/)?.[0];
assert(refresh);
const state = one(parse(refresh), 'state');
const when = one(state, 'trigger_when').value;
for (const condition of [
  "IsGameViewOpen( 'government_administration' )",
  'IsDefaultGUIMode',
  "GetVariableSystem.Exists( 'hd_fb_blocs' )",
  "GetScriptedGui( 'hd_fb_ui_tab_gui' ).IsShown",
  "Not( GetVariableSystem.HasValue( 'hd_fb_ui_date', GetCurrentDate.GetString ) )",
  "GetPlayer.MakeScope.Var( 'hd_fb_ui_dirty' ).IsSet",
]) assert(when.includes(condition), condition);
assert.doesNotMatch(refresh, /\bnext\s*=|trigger_on_create/);
assert.match(tab, /name = _show\s+on_start = .*Clear\( 'hd_fb_ui_date' \)/);
assert.equal((tab.match(/using = Font_Size_Medium/g) || []).length, 2);
assert.doesNotMatch(view, /HD_FB_UI_REFRESH/);
assert.doesNotMatch(read('gui/window_government_administration.gui'), /hd_fb_ui_rebuild_gui/);

const hooks = byName(parse(read('common/on_action/hd_fb_on_actions.txt')));
for (const name of ['on_confederation_join', 'on_confederation_leave', 'on_became_house_head']) {
  assert.equal(one(one(hooks[name], 'on_actions'), 'hd_fb_ui_on_membership_changed').op, null);
}
const notify = one(one(hooks.hd_fb_ui_on_membership_changed, 'effect'), 'every_player');
assert.equal(one(one(notify, 'limit'), 'top_liege').value, 'scope:hd_fb_ui_changed_realm');
assert.equal(one(notify, 'set_variable').value, 'hd_fb_ui_dirty');
const guis = byName(parse(read('common/scripted_guis/hd_fb_guis.txt')));
assert.deepEqual(one(guis.hd_fb_ui_rebuild_gui, 'effect').children.map(n => [n.key, n.value]), [
  ['remove_variable', 'hd_fb_ui_dirty'],
  ['hd_fb_ui_rebuild_effect', 'yes'],
]);
console.log('PASS house bloc refresh is gated by the visible tab and date or same-realm changes.');
