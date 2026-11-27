"use strict";
const assert=require('node:assert/strict');
const {parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const effects=byName(parse('side = { clear_variable_list = pool_$SIDE$ add_to_variable_list = { name = pool_$SIDE$ target = this } set_variable = { name = count_$SIDE$ value = 0 } change_variable = { name = count_$SIDE$ add = 1 } }'));
let e; e=runner({effects,triggers:{},values:{},onEffect(n,c,s,p){
 if(n.key==='clear_variable_list'){c.lists[n.value]=[];return true;}
 if(n.key==='add_to_variable_list'){(c.lists[one(n,'name').value]||=[]).push(c);return true;}
 return false;
}});
const c={vars:{},lists:{}};for(const side of ['a','b'])e.run('side',c,{root:c},{SIDE:side});
for(const side of ['a','b']){assert.deepEqual(c.lists['pool_'+side],[c]);assert.equal(c.vars['count_'+side],1);}
assert(!Object.keys(c.lists).some(k=>k.includes('$')));console.log('PASS: native-style macro interpolation reaches nested primitive fields and variable names independently for both sides.');
