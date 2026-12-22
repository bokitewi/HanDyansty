'use strict';
// Production puppet capacity, installation and release. Native daily timing requires CK3.
const assert = require('node:assert/strict');
const {read,parse,byName,one,runner} = require('./helpers/ck3_effect_harness');
const defs = f => byName(parse(read(f)));
const type = defs('common/puppets/types/pam_puppet_types.txt').external_ruler_puppet;
const effects = {...defs('common/scripted_effects/WJ_chancellor_lifecycle_effects.txt'),
  ...defs('common/scripted_effects/hd_court_regent_effects.txt')};
const puppet = 'puppet:external_ruler_puppet';
Object.assign(effects,{WJ_gs_revoke_proxy:defs('common/scripted_effects/WJ_gs_effects.txt').WJ_gs_revoke_proxy});
const e = runner({triggers:{},effects,values:{},primitives:{
 has_variable_list:()=>false,
  can_have_external_ruler_puppet_trigger:c=>!!c.nativeEligible,
  has_pam_dlc_trigger:c=>c.pam,
  hd_hw_chen_start_layout_trigger:()=>false,
  has_council_position:(c,s,n)=>c.seat===n.value,
  is_councillor_of:(c,s,n)=>c.employer===e.resolve(n.value,c,s),
},onEffect(n,c,s) {
  if(n.key==='add_character_flag') c.flags.push(n.value);
  else if(n.key==='set_puppet') {
    const target=e.resolve(one(n,'target').value,c,s);
    assert.equal(one(n,'type').value,'external_ruler_puppet');
    assert(e.check(one(type,'can_have').children,c,s),'actual install window');
    if(target.refuses) return true;
    c[puppet]=target;
    target.puppeteer=c;
  } else if(n.key==='send_interface_toast') {
    assert.equal(one(n,'title').value,'WJ_cx_control_lost');
    assert.equal(one(n,'desc').value,'WJ_cx_control_lost_desc');
    (c.freed||=[]).push(e.resolve(one(n,'left_icon').value,c,s));
  } else if(n.key==='clear_puppet_status') {
    delete c.puppeteer[puppet];
    delete c.puppeteer;
  } else if(n.key==='remove_puppet_modifiers_effect') c.cleaned=true;
  else return false;
  return true;
}});
for(const is_ai of [false,true]){
  const emperor={}, office={}, court={holder:emperor,vars:{}};
  const refs={'title:h_china':court,'title:e_WJ_minister_cheng_xiang':office};
  Object.assign(emperor,refs);
  const c={...refs,is_ai,is_alive:true,is_landed:false,pam:true,titles:[office],flags:[],
    seat:'WJ_minister_cheng_xiang',employer:emperor};
  const s={root:c}, allowed=actor=>e.check(one(type,'can_have').children,actor,s);
  assert(!allowed(c),'seat alone cannot install an arbitrary puppet');
  e.run('WJ_cx_take_control',c,s);
  assert.equal(emperor.puppeteer,c);
  assert.equal(court.vars.hd_court_regent,c);
  assert.equal(court.vars.hd_court_regent_title,office);
  assert(!c.flags.length && allowed(c),'retained after the temporary flag clears');
  for(const missing of [{pam:false},{titles:[]},{seat:null},{employer:{}},{[puppet]:{}},{[puppet]:null}])
    assert(!allowed({...c,...missing}),Object.keys(missing)[0]);
  assert(allowed({...c,titles:[],nativeEligible:true}),'ordinary native eligibility still works');
  e.run('hd_court_release_effect',c,s);
  assert(!emperor.puppeteer && !c[puppet] && emperor.cleaned && !court.vars.hd_court_regent);
  for(const refuses of [true,false]){
    const old={...refs,puppeteer:c};c[puppet]=old;emperor.refuses=refuses;
    court.vars.hd_court_regent=c;court.vars.hd_court_regent_title=office;
    e.run('WJ_cx_take_control',c,s);
    assert(!old.puppeteer && old.cleaned && c.freed.length===1 && c.freed.pop()===old);
    assert.equal(emperor.puppeteer,refuses?undefined:c);
    assert.equal(court.vars.hd_court_regent,emperor.puppeteer);
    assert.equal(court.vars.hd_court_regent_title,refuses?undefined:office);
    assert(!c.flags.length && !s.wj_cx_freed);
    if(!refuses)e.run('hd_court_release_effect',c,s);
  }
  emperor.cleaned=false;
  court.vars.hd_court_regent=c;
  emperor.puppeteer={};
  e.run('hd_court_release_effect',c,s);
  assert(emperor.puppeteer && !emperor.cleaned,'loss of office cannot release someone else’s puppet');
}
const provinces=defs('history/provinces/zz_uuii_generated_county_capitals.txt');
assert.equal(one(provinces['3642'],'holding').value,'castle_holding');
console.log('PASS: landless incumbent installs and retains the emperor, release respects the actual controller; 3642 castle. Engine daily timing requires game test.');
