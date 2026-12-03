'use strict';
// Exercises the actual permission clauses, independent of engine war construction.
const assert = require('node:assert/strict');
const { read, parse, byName, one, runner } = require('./helpers/ck3_effect_harness');
const defs = path => byName(parse(read(path)));
const triggers = defs('common/scripted_triggers/WJ_ty_war_triggers.txt');
triggers.WJ_ty_no_selected_target = defs('common/scripted_triggers/WJ_tingyi_triggers.txt').WJ_ty_no_selected_target;
const effects = defs('common/scripted_effects/WJ_ty_war_effects.txt');
const actions = defs('common/on_action/WJ_ty_war_on_actions.txt');
const guis = defs('common/scripted_guis/WJ_ty_war_guis.txt');
const messages = defs('common/messages/WJ_tingyi_memorial_messages.txt');
const privateToast = messages.WJ_ty_war_requester_toast;
assert.equal(one(privateToast, 'display').value, 'toast');
assert.equal(one(privateToast, 'desc').value, 'event_message_text');
assert(!privateToast.children.some(node => node.key === 'message_filter_type'), 'outcome settings must not move the permit toast to the feed');
const throne = { vars: {} };
const character = () => ({ vars: {}, 'title:h_china': throne, is_ai: false, is_alive: true, is_imprisoned: false });
const emperor = character();
const puppeteer = character();
const minister = character();
const outsider = character();
throne.holder = emperor;

let score = 749, manager = 1;
const toasts = [];
const refusals = [];
const publicDeclarations = [];
const game = runner({
  effects, triggers, values: {},
  primitives: {
    WJ_ty_session: () => true,
    WJ_ty_inner: c => c === minister,
    WJ_ty_roster_current: () => true,
    WJ_ty_memorial_in_realm: c => c === minister,
    using_civil_war_cb_trigger: (war, _, node) => war.civil === (node.value === 'yes'),
  },
  onEffect(node, requester, scopes) {
    if (node.key === 'send_interface_toast') {
      assert.equal(one(node, 'type').value, 'WJ_ty_war_requester_toast');
      const title = one(node, 'title').value;
      assert.equal(scopes.wj_ty_emperor, emperor);
      if (title === 'WJ_ty_war_requester_refused_title') refusals.push(requester);
      else {
        assert.equal(title, 'WJ_ty_war_requester_granted_title');
        toasts.push(requester);
      }
      return true;
    }
    if (node.key === 'every_player') {
      if (game.check(one(node,'limit').children,minister,scopes))
        game.execute(node.children.filter(n=>n.key!=='limit'),minister,scopes);
      return true;
    }
    if (node.key === 'send_interface_message') {
      assert.equal(one(node,'title').value,'WJ_ty_war_declared_title');
      assert.equal(one(node,'type').value,'WJ_ty_proclamation_message');
      assert.equal(game.resolve(one(node,'left_icon').value,requester,scopes),emperor);
      assert.equal(game.resolve(one(node,'right_icon').value,requester,scopes),outsider);
      publicDeclarations.push(requester);
      return true;
    }
    if (node.key === 'WJ_ty_reward_capture_votes') {
      scopes.wj_ty_manager_allowed = manager;
      scopes.wj_ty_final_score = score;
      scopes.wj_ty_final_threshold = 750;
      return true;
    }
    return node.key === 'WJ_ty_finish_case';
  },
});
const check = (name, actor, scopes = {}) => game.check(triggers[name].children, actor, { root: actor, ...scopes });
const canOpen = actor => game.check(one(guis.WJ_ty_gui_war, 'is_valid').children, actor, { root: actor });
const isPermitted = (actor, scopes) => check('WJ_ty_war_permitted', actor, scopes);
const submit = actor => game.run('WJ_ty_war_submit', actor, { root: actor });
const consume = actor => game.run('WJ_ty_war_consume_permit', actor, { root: actor });
const action = (name, scopes) => {
  if (!game.check(one(actions[name], 'trigger').children, emperor, scopes)) return false;
  game.execute(one(actions[name], 'effect').children, emperor, scopes);
  return true;
};

assert(canOpen(emperor));
assert(canOpen(minister));
minister.vars.wj_ty_target=outsider;assert(!canOpen(minister),'carried person must be removed before war permission');delete minister.vars.wj_ty_target;assert(canOpen(minister));
assert(!canOpen(outsider));
assert(!isPermitted(emperor));
assert(isPermitted(minister), 'foreign and subordinate declarations retain their rules');
emperor.vars = { wj_ty_topic: 22, wj_ty_proposer: emperor, wj_ty_emperor: emperor };
submit(emperor);
assert.deepEqual(refusals, [emperor]);
assert.deepEqual(publicDeclarations, [], 'a failed vote has no public war notice');
assert.deepEqual(toasts, []);
score = 800;
manager = 0;
submit(emperor);
assert.deepEqual(refusals, [emperor, emperor]);
assert.deepEqual(publicDeclarations, [], 'a supervisor veto has no public war notice');
emperor.is_ai = true;
submit(emperor);
emperor.is_ai = false;
assert.deepEqual(refusals, [emperor, emperor], 'an AI rejection produces no private player toast');
assert.deepEqual(publicDeclarations, [], 'an AI rejection has no public war notice');
assert(!isPermitted(emperor));
manager = 1;
score = 750;
submit(emperor);
assert.deepEqual(publicDeclarations, [], 'granting permission has no public war notice');
assert.deepEqual(toasts, [emperor]);
assert(isPermitted(emperor));
assert(!check('WJ_ty_war_ready', emperor), 'no second permit');
consume(minister);
assert(isPermitted(emperor));
assert(action('WJ_ty_war_on_declaration',{attacker:emperor,defender:outsider,war:{civil:false}}));
assert(!isPermitted(emperor), 'the next declaration needs a fresh vote');
assert(!action('WJ_ty_war_on_declaration',{attacker:emperor,defender:outsider,war:{civil:false}}),'already consumed');
assert.deepEqual(publicDeclarations,[minister]);

emperor.puppeteer = puppeteer;
assert(canOpen(emperor));
assert(check('WJ_ty_war_emperor_entry', emperor));
assert(canOpen(puppeteer));
assert(canOpen(minister));
assert(!canOpen(outsider));
assert(!isPermitted(emperor, { actor: puppeteer, is_puppet_action: true }));
puppeteer.vars = { wj_ty_topic: 22, wj_ty_proposer: emperor, wj_ty_emperor: emperor };
submit(puppeteer);
assert.equal(toasts.at(-1), puppeteer);
assert(isPermitted(emperor), 'a controlled emperor uses the same permission as any emperor');
assert(isPermitted(emperor, { actor: puppeteer, is_puppet_action: true }));
assert(!action('WJ_ty_war_on_declaration', {}), 'absent engine scopes do nothing');
emperor.is_ai = true;
assert(!action('WJ_ty_war_on_declaration', { attacker: emperor, defender: outsider, war: { civil: true } }));
assert(action('WJ_ty_war_on_declaration', { attacker: emperor, defender: outsider, war: { civil: false } }));
assert(!isPermitted(emperor));
minister.vars = { wj_ty_topic: 22, wj_ty_proposer: minister, wj_ty_emperor: emperor };
submit(minister);
assert.deepEqual(toasts, [emperor, puppeteer, minister]);
assert(isPermitted(emperor), 'a seated minister can propose, and the permit belongs to the emperor');
throne.holder = minister;
assert(!isPermitted(minister));
assert(action('WJ_ty_war_reset_on_succession', { title: throne }));
throne.holder = emperor;
assert(!isPermitted(emperor), 'the old holder cannot recover the old permit on return');

const war = defs('common/character_interactions/00_war.txt').declare_war_interaction;
assert(!JSON.stringify(one(war, 'on_accept')).includes('"key":"WJ_ty_war_consume_permit"'));
const nativeGate = defs('common/scripted_triggers/00_war_and_peace_triggers.txt').allows_declaring_war_against_target_trigger;
assert.equal(one(nativeGate, 'WJ_ty_war_permitted').value, 'yes');
const ai = defs('common/scripted_effects/WJ_ty_new_matters_ai_effects.txt').WJ_ty_new_ai_finish;
assert(JSON.stringify(ai).includes('"key":"WJ_ty_war_submit"'));
const draft = defs('common/scripted_triggers/WJ_tingyi_triggers.txt');
const session = runner({
  effects: {}, values: {}, triggers: { ...triggers, WJ_ty_session: draft.WJ_ty_session },
  primitives: { WJ_ty_can_open: () => false, WJ_ty_inner: c => c === minister },
});
emperor.is_alive = true;
emperor.is_imprisoned = false;
emperor.puppeteer = puppeteer;
puppeteer.vars.wj_ty_open = 1;
assert(session.check(draft.WJ_ty_session.children, puppeteer, { root: puppeteer }),
  'a non-seated puppeteer can file a war permit in the emperor’s name');
emperor.is_ai = false;
emperor.vars.wj_ty_open = 1;
assert(session.check(draft.WJ_ty_session.children, emperor, { root: emperor }),
  'a controlled emperor can finish the war draft through the existing entry');
emperor.vars.wj_ty_topic = 24;
assert(!session.check(draft.WJ_ty_session.children, emperor, { root: emperor }),
  'the scoped war entry does not unlock other topics');
emperor.puppeteer = minister;
assert(!session.check(draft.WJ_ty_session.children, puppeteer, { root: puppeteer }),
  'losing control immediately removes the right to finish the draft');
const warManager = draft.WJ_ty_manager_ready.children.find(n => n.children?.find(c => c.key === 'limit')?.children?.some(c => c.key === 'var:wj_ty_topic' && c.value === '22'));
assert.equal(one(one(warManager, 'limit'), 'var:wj_ty_topic').value, '22');
assert.equal(one(one(warManager, 'WJ_ty_manager_seat_ready'), 'SEAT').value, '4');
const seekWar = one(one(one(actions.WJ_ty_war_ai_pulse, 'effect'), 'if'), 'ai_start_best_war');
assert.equal(one(one(seekWar, 'is_valid'), 'WJ_ty_war_permitted').value, 'yes');
assert(!seekWar.children.some(n=>n.key==='on_success'),'AI uses the same native on-war-start event');
assert.deepEqual(publicDeclarations,[minister,minister]);
assert.match(read('common/script_values/WJ_tingyi_values.txt'), /var:wj_ty_topic = 22 \} value = 750/);
console.log('PASS: Han-only permission, exact threshold and supervisor, puppet authority, one use, succession reset, AI pulse and native acceptance wiring. Engine autoplay and UI remain untested.');
