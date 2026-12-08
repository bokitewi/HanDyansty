'use strict';
// Regression checks for the reported post-independence firing and notice errors.
// Native council vacancy selection and native independence remain engine boundaries.
const assert = require('node:assert/strict');
const { read, parse, byName, one, runner } = require('./helpers/ck3_effect_harness');
const definitions = file => byName(parse(read(file)));
const effects = {
  hd_li_jue_han_breakup_effect: definitions('common/scripted_effects/zz_hd_dong_aftermath_effects.txt').hd_li_jue_han_breakup_effect,
  destroy_and_fire_minister_effect: definitions('common/scripted_effects/10_dlc_tgp_scripted_effects.txt').destroy_and_fire_minister_effect,
};

function world() {
  const references = {};
  const person = extra => Object.assign(Object.create(references), {
    is_alive: true, is_independent_ruler: false, titles: [], flags: [], treasury: 0,
  }, extra);
  const crown = person({ is_independent_ruler: true });
  const office = { tier: 5, holder: undefined };
  const minister = person({ liege: crown, councilOwner: crown, treasury: 25, titles: [office, { tier: 2 }] });
  office.holder = minister;
  const ordinary = person({ liege: minister, titles: [{ tier: 2 }] });
  const spared = person({ liege: crown, flags: ['hd_lbx_defeated_at_changan'], titles: [{ tier: 2 }] });
  const officeOnly = person({ liege: crown, councilOwner: crown, titles: [{ tier: 5 }] });
  const liJue = person({ liege: crown, titles: [{ tier: 2 }] });
  Object.assign(references, { 'title:h_china': { holder: crown }, 'title:e_minister_of_personnel': office, 'character:li_jue': liJue });
  const people = [minister, ordinary, spared, officeOnly, liJue];
  const scopes = { globals: {}, lists: {}, calls: [] };
  let engine;
  const belongsTo = (subject, owner) => {
    for (let current = subject.liege; current; current = current.liege) {
      if (current === owner) return true;
    }
    return false;
  };
  engine = runner({
    effects,
    primitives: {
      game_start_date: (_, __, node) => node.value === '190.1.1',
      liege: (subject, state, node) => subject.liege === engine.resolve(node.value, subject, state),
      has_global_variable: (_, state, node) => Object.hasOwn(state.globals, node.value),
      is_councillor_of: (subject, state, node) => subject.councilOwner === engine.resolve(node.value, subject, state),
      any_held_title: (subject, state, node) => subject.titles.some(title => engine.check(node.children, title, { ...state, prev: subject })),
    },
    onEffect(node, subject, state) {
      if (node.key === 'save_temporary_scope_as') {
        state[node.value] = subject;
      } else if (node.key === 'set_global_variable') {
        state.globals[node.value] = true;
      } else if (node.key === 'debug_log') {
        // The check observes actual mutations below.
      } else if (node.key === 'add_to_temporary_list') {
        (state.lists[node.value] ||= []).push(subject);
      } else if (node.key === 'every_vassal_or_below' || node.key === 'every_in_list') {
        const items = node.key === 'every_vassal_or_below'
          ? people.filter(candidate => belongsTo(candidate, subject))
          : [...(state.lists[one(node, 'list').value] || [])];
        const limit = one(node, 'limit');
        const body = node.children.filter(child => child !== limit && child.key !== 'list');
        for (const candidate of items) {
          const childState = { ...state, prev: subject };
          if (engine.check(limit.children, candidate, childState)) engine.execute(body, candidate, childState);
        }
      } else if (node.key === 'always_fire_councillor') {
        const candidate = engine.resolve(node.value, subject, state);
        assert.equal(candidate.liege, subject, 'the native firing effect requires the actual liege');
        assert.equal(candidate.councilOwner, subject);
        state.calls.push('fire');
        delete candidate.councilOwner;
        engine.run('destroy_and_fire_minister_effect', candidate, { ...state, councillor_liege: subject }, { MINISTER: 'e_minister_of_personnel' });
      } else if (node.key === 'add_treasury') {
        subject.treasury += engine.number(node, subject, state);
      } else if (node.key === 'destroy_title') {
        const title = engine.resolve(node.value, subject, state);
        const holder = title.holder;
        if (holder) holder.titles = holder.titles.filter(item => item !== title);
        delete title.holder;
        state.calls.push('destroy');
      } else if (node.key === 'create_title_and_vassal_change') {
        state[one(node, 'save_scope_as').value] = { subject };
      } else if (node.key === 'becomes_independent') {
        engine.resolve(one(node, 'change').value, subject, state).independence = true;
      } else if (node.key === 'resolve_title_and_vassal_change') {
        const change = engine.resolve(node.value, subject, state);
        assert(change.independence);
        delete subject.liege;
        subject.is_independent_ruler = true;
        state.calls.push('independent');
        // Reproduce the old stale council relationship during the title callback.
        if (subject.councilOwner === crown) {
          engine.run('destroy_and_fire_minister_effect', subject, { ...state, councillor_liege: crown }, { MINISTER: 'e_minister_of_personnel' });
        }
      } else {
        return false;
      }
      return true;
    },
  });
  return { crown, office, minister, ordinary, spared, officeOnly, liJue, scopes, engine, person };
}

{
  const sample = world();
  sample.engine.run('hd_li_jue_han_breakup_effect', sample.crown, sample.scopes);
  assert.deepEqual(sample.scopes.calls.slice(0, 3), ['fire', 'destroy', 'independent']);
  assert(sample.minister.is_independent_ruler);
  assert(sample.ordinary.is_independent_ruler);
  assert.equal(sample.spared.liege, sample.crown);
  assert.equal(sample.officeOnly.councilOwner, sample.crown);
  assert.equal(sample.liJue.liege, sample.crown);
  assert.equal(sample.crown.treasury, 25);
  assert.equal(sample.office.holder, undefined);
  const count = sample.scopes.calls.length;
  sample.engine.run('hd_li_jue_han_breakup_effect', sample.crown, sample.scopes);
  assert.equal(sample.scopes.calls.length, count, 'the historical settlement still executes once');
}
{
  const sample = world();
  delete sample.minister.liege;
  sample.minister.is_independent_ruler = true;
  const state = { ...sample.scopes, councillor_liege: sample.crown };
  sample.engine.run('destroy_and_fire_minister_effect', sample.minister, state, { MINISTER: 'e_minister_of_personnel' });
  assert.deepEqual(state.calls, ['destroy'], 'a stale council relationship cannot fire after independence');
  sample.engine.run('destroy_and_fire_minister_effect', sample.minister, state, { MINISTER: 'e_minister_of_personnel' });
  assert.equal(sample.crown.treasury, 25, 'repeated cleanup cannot collect the old treasury again');
}
{
  const sample = world();
  const successor = sample.person({ titles: [sample.office] });
  sample.office.holder = successor;
  sample.minister.titles = sample.minister.titles.filter(item => item !== sample.office);
  delete sample.minister.councilOwner;
  sample.engine.run('destroy_and_fire_minister_effect', sample.minister,
    { ...sample.scopes, councillor_liege: sample.crown }, { MINISTER: 'e_minister_of_personnel' });
  assert.equal(sample.office.holder, successor, 'a stale departure cannot destroy a successor office');
  assert.equal(sample.crown.treasury, 0);
}
const notice = definitions('events/WJ_real_fief_events.txt')['WJ_rf.9'];
const optional = new Set(['scope:wj_kept_office', 'scope:wj_restored_regency', 'scope:wj_new_chancellor']);
function checkNoticeGuards(node) {
  const children = node.children || [];
  for (let index = 0; index < children.length; index++) {
    const child = children[index];
    if (optional.has(child.key)) {
      assert(children.slice(0, index).some(entry => entry.key === 'exists' && entry.value === child.key),
        child.key + ' must be guarded before its optional result is read');
    }
    checkNoticeGuards(child);
  }
}
checkNoticeGuards(notice);
console.log('PASS native council departure before Changan independence, stale/repeated cleanup, successor protection, historical exceptions and optional handoff notices. Engine callbacks remain pending.');
