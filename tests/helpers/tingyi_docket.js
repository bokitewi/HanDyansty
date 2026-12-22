'use strict';
// Focused matter tests supply a hearing separately. Real story storage, voting,
// refusal and re-entry are covered by tingyi_guoshi.cjs.
const assert = require('node:assert/strict');
const {read,parse,byName,one}=require('./ck3_effect_harness');
const gs=byName(parse(read('common/scripted_effects/WJ_gs_effects.txt')));
// Copy only fields on the production story allowlist. Preserve character/title identity.
function draft(c) {
  const out={vars:{},lists:{}};
  for(const node of gs.WJ_gs_copy.children){
    if(node.key==='if'){assert.equal(one(one(node,'limit'),'has_variable').value,'wj_gs_special');if(c.vars.wj_gs_special)out.vars.wj_gs_special=true;continue;}
    const k='wj_ty_'+one(node,'KEY').value;
    if(node.key==='WJ_gs_list'){
      if(c.lists?.[k])out.lists[k]=[...c.lists[k]];
    }else if(Object.hasOwn(c.vars,k))out.vars[k]=c.vars[k];
  }
  return out;
}
function restore(c,doc) {
  Object.assign(c.vars,doc.vars);
  if(c.lists)Object.assign(c.lists,doc.lists);
}
function file(r,c,s) {
  assert(!s.pendingCase,'duplicate filing');
  assert(c.vars.wj_ty_topic>0);
  c.vars.wj_ty_confirmed=1;
  s.pendingCase={story_owner:c,...draft(c)};
  r.execute(gs.WJ_gs_filing_cost.children,c,s);
  delete c.vars.wj_ty_confirmed;
}
function hear(r,c,s) {
  const doc=s.pendingCase;
  assert.equal(doc?.story_owner,c,'missing case or wrong operator');
  delete s.pendingCase;
  restore(c,draft(doc));
  c.vars.wj_gs_resolving=doc;
  s.wj_gs_case=doc;
  r.execute(gs.WJ_gs_dispatch.children,c,s);
  delete c.vars.wj_gs_resolving;
}
function playerHearing(r,c,s){
  r.run('WJ_ty_finish_case',c,s);
  assert(!c.vars.wj_ty_confirmed);
  const idle=draft(c);
  hear(r,c,s);
  r.execute(gs.WJ_gs_clear.children,c,s);
  restore(c,idle);
}
module.exports={file,hear,playerHearing};
