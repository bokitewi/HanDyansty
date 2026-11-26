const assert = require('node:assert/strict');
const fs = require('node:fs');
const {parse, runner} = require('./helpers/ck3_effect_harness');
const file = 'common/character_interactions/zzzz_WJ_district_acceptance_00_tributary_interactions.txt';
const text = fs.readFileSync(file, 'utf8');
const interaction = parse(text).children.find(n => n.key === 'offer_courtier_interaction');
const acceptance = interaction.children.find(n => n.key === 'ai_accept');
const matches = acceptance.children.filter(n => n.key === 'modifier' && n.children.some(x => x.key === 'desc' && x.value === 'WJ_offer_courtier_puppet_acceptance'));
assert.equal(matches.length, 1);
assert.equal(matches[0].children.find(n => n.key === 'add').value, '50');
const conditions = matches[0].children.filter(n => !['add','desc'].includes(n.key));
const engine = runner({effects:{},triggers:{},values:{},primitives:{puppeteer:(c,s)=>c.puppeteer === s.actor}});
const actor = {};
for (const [recipient, expected] of [[{puppeteer:actor},true],[{},false],[{puppeteer:{}},false]]) {
 assert.equal(engine.check(conditions, actor, {actor,recipient}), expected);
}
const base = Number(acceptance.children.find(n => n.key === 'base').value);
assert.equal(base + 50, 40);
for (const language of ['simp_chinese','english']) assert(fs.readFileSync(`localization/${language}/interactions/WJ_interactions_l_${language}.yml`,'utf8').includes('WJ_offer_courtier_puppet_acceptance:0'));
console.log('PASS: +50 only for actor-controlled recipient; baseline -10 becomes +40. Engine UI NOT_RUN.');

for (const language of ['simp_chinese','english']) {
 const text = fs.readFileSync(`localization/${language}/interactions/WJ_interactions_l_${language}.yml`,'utf8');
 const line = text.split('\n').find(x => x.includes('WJ_offer_courtier_puppet_acceptance:0'));
 assert(line.includes('$VALUE|=+0$'), 'Acceptance reason must display signed colored engine value');
}
