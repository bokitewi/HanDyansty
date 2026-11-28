'use strict';
// node tests/bookmark_han_clothes.cjs [HanJIn_Clothes directory]
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { parse, read, one } = require('./helpers/ck3_effect_harness');

const art = process.argv[2] || 'E:/SteamLibrary/steamapps/workshop/content/1158310/3797664499';
const accessories = 'gfx/portraits/accessories';
const installed = new Set();
for (const root of [path.join(art, accessories), accessories]) {
  if (!fs.existsSync(root)) continue;
  for (const file of fs.readdirSync(root).filter(file => file.endsWith('.txt'))) {
    for (const definition of parse(fs.readFileSync(path.join(root, file), 'utf8')).children) {
      installed.add(definition.key);
    }
  }
}

const genes = parse(read('common/genes/05_genes_special_accessories_clothes.txt'));
const clothes = one(one(one(genes, 'special_genes'), 'accessory_genes'), 'clothes');
const template = 'hd_eastern_han_nob_daily_zhiju_01';
const zhiju = one(clothes, template);
assert.equal(one(zhiju, 'index').value, '214');
assert.equal(one(zhiju, 'boy').value, 'male', 'Young Liu Xie uses the male robe list');
const male = one(zhiju, 'male').children;
assert(male.length > 0);
for (const { value } of male) assert(installed.has(value), 'Unregistered bookmark robe ' + value);

for (const id of ['cao_cao', 'dong_zhuo', 'liu_chong', 'liu_xie', 'sun_jian', 'yuan_shao', 'yuan_shu']) {
  const file = 'common/bookmark_portraits/bm_hd_190_' + id + '.txt';
  assert.match(read(file), new RegExp('clothes\\s*=\\s*\\{\\s*"' + template + '"\\s+255\\b'), id);
}
console.log('PASS: seven 190 bookmark portraits select registered East Han robes. Native rendering NOT RUN.');
