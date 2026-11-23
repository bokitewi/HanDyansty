'use strict';
// Production permissions, event routing and copy/verify/delete transaction.
// Native regiment iteration/creation/randomness are fixtures; this is not engine acceptance.
const assert=require('node:assert/strict');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=p=>byName(parse(read(p)));
const triggers={...defs('common/scripted_triggers/WJ_military_transfer_triggers.txt'),WJ_mr_has_rank:defs('common/scripted_triggers/WJ_military_rank_names.txt').WJ_mr_has_rank};
const effects=defs('common/scripted_effects/WJ_military_transfer_effects.txt');
const values={...defs('common/script_values/WJ_military_transfer_values.txt'),...defs('common/script_values/WJ_military_unit_values.txt')};
const guis=defs('common/scripted_guis/WJ_military_transfer_guis.txt');
const events=defs('events/WJ_military_transfer_events.txt');
const body=(n,skip=[])=>n.children.filter(x=>!['limit',...skip].includes(x.key));
const yes=(v,n)=>Boolean(v)===(n.value==='yes');
let engine;
engine=runner({effects,triggers,values,primitives:{
 is_maa_type:(c,s,n)=>c.type===n.value,
 custom_tooltip:(c,s,n,p)=>engine.check(body(n,['text']),c,s,p),
 WJ_zw_valid:(c,s,n)=>yes(c.zhongwai,n),
 WJ_zw_realm_taken_over:(c,s,n)=>yes(c.top_liege.taken,n),
 WJ_inner_emperor_trigger:(c,s,n)=>yes(c.emperor,n),
 WJ_dd_head_trigger:(c,s,n)=>yes(c.local,n),
 WJ_dasima_retention_trigger:(c,s,n)=>yes(c.dasimaValid,n),
 WJ_contract_sanjie_visible_trigger:(c,s,n)=>yes(c.military,n),
 WJ_dd_member_trigger:(c,s,n)=>yes(!!c.district,n),
 WJ_dd_member_of_core_trigger:(c,s,n,p)=>c.district===engine.resolve(one(n,'CORE').value,c,s,p),
 WJ_zw_huangyue_valid:(c,s,n)=>yes(c.huangyue,n),
 WJ_mufu_member_valid:(c,s,n)=>n.value==='no',
 vassal_contract_has_flag:(c,s,n)=>c.contracts.includes(n.value),
 is_at_war_with:()=>false,
 has_trait:(c,s,n)=>c.traits.includes(n.value),
 has_court_position:(c,s,n)=>!!c.courtPositions?.[n.value],
 is_court_position_employer:(c,s,n,p)=>c.courtPositions?.[one(n,'court_position').value]===engine.resolve(one(n,'who').value,c,s,p),
 any_court_position_holder:(c,s,n,p)=>(c.descendants||[]).some(v=>v.courtPositions?.[one(n,'type').value]===c&&engine.check(body(n,['type']),v,{...s,prev:c},p)),
 any_vassal_or_below:(c,s,n,p)=>(c.descendants||[]).some(v=>engine.check(n.children,v,{...s,prev:c},p)),
 has_realm_law:(c,s,n)=>(c.laws||[]).includes(n.value),
 ...Object.fromEntries(['best_friend','friend','disciple','rival','nemesis'].map(k=>['has_relation_'+k,()=>false])),
 is_target_in_variable_list:(c,s,n,p)=>(c.lists[one(n,'name').value]||[]).includes(engine.resolve(one(n,'target').value,c,s,p)),
 variable_list_size:(c,s,n,p)=>{
  const a=(c.lists[one(n,'name').value]||[]).length,b=engine.number(one(n,'value'),c,s,p);
  return one(n,'value').op==='>'?a>b:a===b;
 },
 any_in_list:(c,s,n,p)=>(c.lists[one(n,'variable').value]||[]).every(r=>engine.check(body(n,['variable','count']),r,{...s,prev:c},p)),
},onEffect(n,c,s,p){
 if(n.key==='save_temporary_scope_as'){s[n.value]=c;return true;}
 if(n.key==='clear_saved_scope'){delete s[n.value];return true;}
 if(n.key==='clear_variable_list'){c.lists[n.value]=[];return true;}
 if(n.key==='remove_list_variable'){const key=one(n,'name').value,target=engine.resolve(one(n,'target').value,c,s,p);c.lists[key]=(c.lists[key]||[]).filter(x=>x!==target);return true;}
 if(n.key==='add_to_variable_list'){(c.lists[one(n,'name').value]||=[]).push(engine.resolve(one(n,'target').value,c,s,p));return true;}
 if(['every_held_title','random_held_title','every_maa_regiment','every_owned_title_maa_regiment','every_in_list','every_vassal_or_below'].includes(n.key)){
  let list=n.key==='every_vassal_or_below'?(c.descendants||[]):n.key.includes('held_title')?c.titles:n.key==='every_in_list'?c.lists[one(n,'variable').value]||[]:
   n.key==='every_maa_regiment'?c.regiments:c.holder.regiments.filter(r=>r.regiment_owning_title===c);
  if(n.key==='random_held_title')list=list.filter(x=>engine.check(one(n,'limit').children,x,{...s,prev:c},p)).slice(0,1);
  for(const item of [...list]){const old=s.prev;s.prev=c;
   if(engine.check(n.children.find(x=>x.key==='limit')?.children||[],item,s,p))engine.execute(body(n,['variable']),item,s,p);
   s.prev=old;
  }return true;
 }
 if(n.key==='create_maa_regiment'){
  if(s.failCopy||s.failForReceiver===c)return true;
  const old=s.wj_mt_original,t=n.children.find(x=>x.key==='title');
  regiment(c,t&&engine.resolve(t.value,c,s,p),1,100,old.type);return true;
 }
 if(n.key==='change_maa_regiment_size'){c.maa_size+=engine.number(n,c,s,p);return true;}
 if(n.key==='change_maa_troops_count'){c.maa_current_troops_count+=engine.number(n,c,s,p);if(s.badStrength||s.badStrengthReceiver===c.regiment_owner)c.maa_current_troops_count--;return true;}
 if(n.key==='destroy_maa_regiment'){c.regiment_owner.regiments=c.regiment_owner.regiments.filter(x=>x!==c);c.destroyed=true;return true;}
 if(n.key==='random'){const side=one(n,'chance').value.endsWith('_b')?'b':'a';if(s.accept!==false&&s.refuseSide!==side)engine.execute(body(n,['chance']),c,s,p);return true;}
 if(n.key==='add_treasury'||n.key==='add_gold'){c[n.key==='add_gold'?'gold':'treasury']+=engine.number(n,c,s,p);return true;}
 if(n.key==='send_interface_message'){(c.messages||=[]).push(one(n,'title').value);return true;}
 if(n.key==='add_character_modifier'){(c.modifiers||=[]).push(one(n,'modifier').value);return true;}
 if(n.key==='trigger_event'){(c.events||=[]).push(n.value);return true;}
 return false;
}});
function character(tier=4){
 const c={is_alive:true,is_ai:false,is_landed:true,is_at_war:false,martial:0,governmentFlags:['government_is_celestial'],
  highest_held_title_tier:tier,min_title_maa_tier:3,vars:{},lists:{},traits:[],contracts:[],regiments:[],gold:0,treasury:1000,
  'vassal_contract_obligation_level:WJ_sanjie':3,'vassal_contract_obligation_level:celestial_ministry_obligations':0,
  ...Object.fromEntries(['e_minister_grand_marshal','e_WJ_military_piaoqi','e_WJ_military_cheqi','e_WJ_military_wei'].map(id=>['title:'+id,{}]))};
 c.primary_title={tier,is_noble_family_title:false,holder:c,vars:{},'title:e_minister_grand_marshal':c['title:e_minister_grand_marshal']};c.titles=[c.primary_title];return c;
}
function zw(c,active){c.zhongwai=active;c.traits=c.traits.filter(t=>t!=='WJ_zhongwai');if(active)c.traits.push('WJ_zhongwai');}
function dasima(c,owner,active){c.dasimaValid=active;c.courtPositions=active?{WJ_dasima_court_position:owner}:{};}
function realm(){
 const emperor=character(6);emperor.emperor=true;emperor.top_liege=emperor;emperor.taken=true;
 const op=character(5);zw(op,true);op.top_liege=emperor;
 const other=character();other.military=true;other.traits=['WJ_mr_xiaowei_huqiang'];other.top_liege=emperor;
 emperor.diarch=op;emperor.descendants=[op,other];for(const c of [emperor,op,other])c['title:h_china']=emperor.primary_title;
 for(const c of [op,other])for(const id of ['e_minister_grand_marshal','e_WJ_military_piaoqi','e_WJ_military_cheqi','e_WJ_military_wei'])c['title:'+id]=emperor['title:'+id];
 const s={root:op,wj_mt_emperor:emperor};return {emperor,op,other,s};
}
function regiment(owner,title,size=3,troops=231,type='archers'){
 const r={regiment_owner:owner,regiment_owning_title:title,is_title_maa_regiment:!!title,
  is_regular_maa_regiment:!title,is_raised:false,maa_size:size,maa_current_troops_count:troops,type,
  get maa_max_troops_count(){return this.maa_size*(['armored_horsemen','cataphracts'].includes(this.type)?50:100);}};owner.regiments.push(r);return r;
}
const check=(k,c,s,p)=>engine.check(triggers[k].children,c,s,p);
function open(r,give,mode,military){
 const {op,emperor,s}=r;op.contracts=military?['celestial_military_appointment']:[];
 // New entry chooses only the mode; an already-open old .2 event may retain its orientation.
 if(give)s.wj_mt_give=true;
 const choice=events[give?'WJ_mt.2':'WJ_mt.1'].children.filter(n=>n.key==='option')[mode===1?0:1];
 engine.execute(body(choice,['name']),op,s);
 assert.equal(op.vars.wj_mt_a,give?op:emperor);assert.equal(op.vars.wj_mt_b,give?emperor:op);
 assert(op.vars.wj_mt_open);assert.equal(Boolean(op.vars.wj_mt_private_destination),!give&&!military);
}
for(const give of [false,true])for(const mode of [1,2])for(const military of [false,true])for(const fail of ['none','missing','strength']){
 const r=realm(),{op,emperor,s}=r;const source=give?op:emperor,destination=give?emperor:op;
 const original=regiment(source,mode===1?source.primary_title:null),existing=regiment(destination,null,2,175,'spears');
 // Previous A/B choices must not influence the locked event.
 op.vars.wj_mt_title_source=r.other;op.vars.wj_mt_private_receiver=r.other;
 open(r,give,mode,military);
 assert(check('WJ_mt_free_authority',op,s),'Zhongwai also uses the shared selectors');
 if(mode===1)engine.execute(one(guis.WJ_mt_ui_title_a,'effect').children,op,{...s,title:source.primary_title});
 engine.run('WJ_mt_preview_all',op,s);assert(check('WJ_mt_order_valid',op,s));
 assert.equal(op.vars.wj_mt_count,1);assert.equal(op.vars.wj_mt_cost,mode===2?60:0);
 Object.assign(s,{failCopy:fail==='missing',badStrength:fail==='strength'});
 engine.run('WJ_mt_commit',op,s);
 assert.equal(Boolean(original.destroyed),fail==='none');assert(!existing.destroyed);
 assert.equal(destination.regiments.length,fail==='none'?2:1);
 assert.equal(op.treasury,fail==='none'&&mode===2?940:1000);
 assert.equal(source.gold,fail==='none'&&mode===2?60:0);
 if(fail==='none'){
  const copied=destination.regiments.find(x=>x!==existing);
  assert.equal(copied.is_title_maa_regiment,give||military);
  assert.equal(copied.maa_size,3);assert.equal(copied.maa_current_troops_count,231);assert.equal(copied.type,'archers');
 }
 assert(!op.vars.wj_mt_open);assert(!op.vars.wj_mt_zw_order);assert(!op.vars.wj_mt_private_destination);
}
for(const invalid of ['pair','office','contract','raised']){
 const r=realm(),{op,emperor,other,s}=r,original=regiment(emperor,null);
 open(r,false,2,false);engine.run('WJ_mt_preview_all',op,s);
 if(invalid==='pair')op.vars.wj_mt_b=other;
 if(invalid==='office')zw(op,false);
 if(invalid==='contract')op.contracts=['celestial_military_appointment'];
 if(invalid==='raised')original.is_raised=true;
 engine.run('WJ_mt_commit',op,s);assert(!original.destroyed);assert.equal(op.treasury,1000);assert(!op.vars.wj_mt_open);
}
// A chancellor can retain a local military flag without native title-MaA permission.
// Receiving emperor troops must use private regiments, never fabricate a military contract.
for(const mode of [1,2]){
 const r=realm(),{op,emperor,s}=r;
 op.contracts=['celestial_military_appointment'];
 op['vassal_contract_obligation_level:celestial_ministry_obligations']=1;
 const original=regiment(emperor,mode===1?emperor.primary_title:null);
 engine.run('WJ_mt_open_locked',op,{...s,wj_mt_give:false},{MODE:mode});
 assert(op.vars.wj_mt_private_destination);
 if(mode===1)op.vars.wj_mt_title_a=emperor.primary_title;
 engine.run('WJ_mt_preview_all',op,s);assert(check('WJ_mt_order_valid',op,s));
 engine.run('WJ_mt_commit',op,s);
 assert(original.destroyed);assert.equal(op.regiments.length,1);assert(!op.regiments[0].is_title_maa_regiment);
 assert.equal(op['vassal_contract_obligation_level:celestial_ministry_obligations'],1);
 assert.deepEqual(op.contracts,['celestial_military_appointment']);
 op.contracts=['celestial_minister_obligation','celestial_grand_marshal_obligation'];
 op['vassal_contract_obligation_level:celestial_ministry_obligations']=2;
 assert(check('WJ_mt_receives_title',op,s),'the native grand-marshal contract already permits title troops');
}
const r=realm(),{op,emperor,other,s}=r;
zw(op,false);dasima(op,emperor,true);emperor.vars.wj_dasima_holder=op;
assert(check('WJ_mt_free_authority',op,s));
assert(!check('WJ_mt_source_person_allowed',emperor,s,{OP:op}));
assert(!check('WJ_mt_person_allowed',emperor,s,{OP:op}),'Dasima cannot redirect central troops in either direction');
assert(check('WJ_mt_source_person_allowed',other,s,{OP:op}));
other.military=false;other.traits=[];assert(!check('WJ_mt_source_person_allowed',other,s,{OP:op}),'Do not expand to civilians');other.military=true;other.traits=['WJ_mr_xiaowei_huqiang'];
assert(!engine.check(one(guis.WJ_mt_ui_native_orders_allowed,'is_shown').children,op,{...s,person:other}),'Dasima alone gains no unrelated native Hire privilege');
const regimentA=regiment(other,other.primary_title);op.vars.wj_mt_title_source=other;op.vars.wj_mt_title_receiver=op;
engine.run('WJ_mt_open',op,s,{MODE:1});op.vars.wj_mt_title_a=other.primary_title;
engine.run('WJ_mt_preview_all',op,s);assert(check('WJ_mt_order_valid',op,s));engine.run('WJ_mt_commit',op,s);assert(regimentA.destroyed);
dasima(op,emperor,false);assert(!check('WJ_mt_authority',op,s),'Stale holder cache does not grant command');
zw(op,true);assert(engine.check(one(guis.WJ_mt_ui_native_orders_allowed,'is_shown').children,op,{...s,person:other}),'Original native Hire/Reassign path is unchanged');
zw(op,false);op.local=true;emperor.taken=false;op.contracts=['WJ_shichijie'];other.district=op.primary_title;
assert(check('WJ_mt_source_person_allowed',other,s,{OP:op}));other.district={};assert(!check('WJ_mt_source_person_allowed',other,s,{OP:op}));
console.log('PASS: locked directions/source types, title/private reception, unchanged fees and copy rollback; stale pair/office/contract/raised rejection; Dasima central/external separation, local/native permission separation');

// Shared acceptance: both source types, deleted lost-authority trait has no effect.
for(const mode of [1,2]){
 const r=realm();open(r,false,mode,true);
 r.emperor.traits=[];
 assert.equal(engine.number(values.WJ_mt_crown_score,r.op,r.s),0);
 const before=engine.number(values.WJ_mt_acceptance,r.op,r.s);r.emperor.traits=[];
 assert.equal(engine.number(values.WJ_mt_acceptance,r.op,r.s),before);
 r.emperor.traits=["loyal","content","generous","humble"];
 assert.equal(engine.number(values.WJ_mt_crown_score,r.op,r.s),0);
 assert.equal(engine.number(values.WJ_mt_acceptance,r.op,r.s),100);
 r.other.traits=[];r.op.vars.wj_mt_a=r.other;
 assert.equal(engine.number(values.WJ_mt_crown_score,r.op,r.s),0);
}
console.log("PASS: both source types use current willingness, 100% cap and no deleted-trait bonus.");

// The revised central page contains only the emperor and actual Zhongwai.
for(const mode of [1,2]){
 const r=realm(),{op,emperor,other,s}=r;
 zw(op,true);
 assert(check('WJ_mt_person_allowed',emperor,s,{OP:op}));
 other.traits=[];other.military=false;
 assert(!check('WJ_mt_source_person_allowed',other,s,{OP:op}),'a court title or civil office is not an external military rank');
}
console.log('PASS: no withdrawn court identities are reintroduced into the two-page permission model.');

// Execute both actual UI-open paths and commit under a real Zhongwai. Dasima
// and the local head retain parallel district rights; stale roles/cores fail.
for(const role of ['dasima','local'])for(const mode of [1,2])for(const stale of [false,true]){
 const r=realm(),{emperor,other}=r,head=character(4),ds=character(5);
 head.local=true;head.military=true;head.contracts=['WJ_shichijie','celestial_military_appointment'];
 for(const c of [head,ds]){c.top_liege=emperor;c['title:h_china']=emperor.primary_title;}
 dasima(ds,emperor,true);emperor.descendants.push(head,ds);
 other.district=head.primary_title;
 const actor=role==='dasima'?ds:head,s={root:actor};
 const source=regiment(other,mode===1?other.primary_title:null);
 const prefix=mode===1?'wj_mt_title':'wj_mt_private';actor.vars[prefix+'_source']=other;actor.vars[prefix+'_receiver']=actor;
 const ui=mode===1?'WJ_mt_ui_open_title':'WJ_mt_ui_open_private';
 assert(engine.check(one(guis[ui],'is_valid').children,actor,s),role+' can open while Zhongwai holds command');
 engine.execute(one(guis[ui],'effect').children,actor,s);assert(actor.vars.wj_mt_open);
 if(mode===1)actor.vars.wj_mt_title_a=other.primary_title;
 if(role==='local')actor.vars.wj_mt_title_b=head.primary_title;
 engine.run('WJ_mt_preview_all',actor,s);assert(check('WJ_mt_order_valid',actor,s));
 if(stale){if(role==='dasima')dasima(ds,emperor,false);else other.district={};}
 engine.run('WJ_mt_commit',actor,s);
 assert.equal(!!source.destroyed,!stale,'final commit rechecks the actual office / district');
 assert.equal(actor.regiments.length,stale?0:1);
 if(!stale){assert.equal(actor.regiments[0].is_title_maa_regiment,role==='local');assert.equal(actor.regiments[0].maa_current_troops_count,231);}
 assert.equal(actor.treasury,!stale&&mode===2?940:1000);
}
console.log('PASS: actual title/private open-to-commit for both district head and Dasima with Zhongwai present; civil Dasima receives private troops; changed office/core cancels without deleting units or charging.');

// Two-way exchange: both parties are original sources; neither incoming preview is a real move.
for(const mode of [1,2])for(const failure of ['none','second-copy','second-strength','second-refusal']){
 const r=realm(),{op,emperor:a,other:b,s}=r;
 b.contracts=['celestial_military_appointment'];
 const heavy=regiment(a,mode===1?a.primary_title:null,3,120,'armored_horsemen');
 const light=regiment(b,mode===1?b.primary_title:null,2,160,'light_footmen');
 op.vars[mode===1?'wj_mt_title_source':'wj_mt_private_source']=a;
 op.vars[mode===1?'wj_mt_title_receiver':'wj_mt_private_receiver']=b;
 engine.run('WJ_mt_open',op,s,{MODE:mode});
 engine.run('WJ_mt_preview_all',op,s);engine.run('WJ_mt_preview_all_b',op,s);
 assert.equal(op.vars.wj_mt_a,a);assert.equal(op.vars.wj_mt_b,b,'scoring orientation must be restored');
 assert.deepEqual(op.lists.wj_mt_pending,[heavy]);assert.deepEqual(op.lists.wj_mt_pending_b,[light]);
 assert.deepEqual(op.lists.wj_mt_display_a,[heavy,light]);assert.deepEqual(op.lists.wj_mt_display_b,[light,heavy],'both views show own and incoming units');
 assert(op.vars.wj_mt_value_a>op.vars.wj_mt_value_b,'heavy cavalry carries higher base value despite its smaller stack');
 assert(op.vars.wj_mt_balance_a<0&&op.vars.wj_mt_balance_b>0,'unequal counter-offer changes each owner separately');
 assert.equal(op.vars.wj_mt_cost,mode===2?100:0);assert(check('WJ_mt_order_valid',op,s));
 assert(!heavy.destroyed&&!light.destroyed);assert.equal(a.regiments.length,1);assert.equal(b.regiments.length,1,'preview never creates real regiments');
 if(failure==='second-copy')s.failForReceiver=a;
 if(failure==='second-strength')s.badStrengthReceiver=a;
 if(failure==='second-refusal')s.refuseSide='b';
 engine.run('WJ_mt_commit',op,s);
 if(failure==='none'){
  assert(heavy.destroyed&&light.destroyed);assert.equal(a.regiments.length,1);assert.equal(b.regiments.length,1);
  assert.equal(a.regiments[0].type,'light_footmen');assert.equal(b.regiments[0].type,'armored_horsemen');
  assert.equal(a.regiments[0].maa_current_troops_count,160);assert.equal(b.regiments[0].maa_current_troops_count,120);
  assert.equal(op.treasury,mode===2?900:1000);assert.equal(a.gold,mode===2?60:0);assert.equal(b.gold,mode===2?40:0);
 }else{
  assert(!heavy.destroyed&&!light.destroyed);assert.deepEqual(a.regiments,[heavy]);assert.deepEqual(b.regiments,[light],'second-leg failure must roll back the first leg');
  assert.equal(op.treasury,1000);assert.equal(a.gold,0);assert.equal(b.gold,0);
  if(failure==='second-refusal'){assert(b.modifiers.includes('WJ_dd_public_crime_modifier'));assert(!a.modifiers?.includes('WJ_dd_public_crime_modifier'));}
 }
 assert(!op.vars.wj_mt_open);assert.equal(op.lists.wj_mt_pending.length,0);assert.equal(op.lists.wj_mt_pending_b.length,0);
}
// Every legal held source title is visible, rather than silently limiting the source to one selected destination.
{
 const r=realm(),{op,emperor:a,other:b,s}=r;b.contracts=['celestial_military_appointment'];
 const secondary={tier:3,is_noble_family_title:false,holder:a,vars:{}};a.titles.push(secondary);
 regiment(a,a.primary_title,2,150,'bowmen');regiment(a,secondary,1,80,'light_footmen');regiment(b,b.primary_title,1,40,'armored_horsemen');
 op.vars.wj_mt_title_source=a;op.vars.wj_mt_title_receiver=b;engine.run('WJ_mt_open',op,s,{MODE:1});
 engine.run('WJ_mt_preview_all',op,s);engine.run('WJ_mt_preview_all_b',op,s);
 assert.equal(op.vars.wj_mt_count_a,2);assert.equal(op.vars.wj_mt_count_b,1);assert(check('WJ_mt_order_valid',op,s));
 a.regiments[0].maa_size++;engine.run('WJ_mt_commit',op,s);assert.equal(a.regiments.length,2);assert.equal(b.regiments.length,1,'value/size changed after preview must invalidate the order');
}
console.log('PASS: unequal native-base heavy/light counter-offers, both directions and fees, second-leg refusal/copy/strength rollback, multiple held source titles and stale value rejection. Native transactions/randomness remain fixtures.');

// Actual source/undo/destination/mode handlers, including disabled originals in the full inventory.
{
 const r=realm(),{op,emperor:a,other:b,s}=r;b.contracts=['celestial_military_appointment'];
 const ar=regiment(a,a.primary_title,3,120,'armored_horsemen'),br=regiment(b,b.primary_title,2,160,'light_footmen');
 const raised=regiment(a,a.primary_title,1,90,'bowmen');raised.is_raised=true;
 const ap=regiment(a,null,2,150,'bowmen'),bp=regiment(b,null,1,90,'light_footmen');
 op.vars.wj_mt_title_source=a;op.vars.wj_mt_title_receiver=b;engine.run('WJ_mt_open',op,s,{MODE:1});
 const valid=(id,unit)=>engine.check(one(guis[id],'is_valid').children,op,{...s,regiment:unit});
 const act=(id,extra={})=>engine.execute(one(guis[id],'effect').children,op,{...s,...extra});
 assert(op.lists.wj_mt_pool_a.includes(raised),'raised originals remain visible');
 assert(!valid('WJ_mt_ui_toggle_a',raised));assert(!valid('WJ_mt_ui_toggle_a',br),'the other side cannot be selected as own source');
 act('WJ_mt_ui_toggle_a',{regiment:ar});act('WJ_mt_ui_toggle_b',{regiment:br});
 assert.deepEqual(op.lists.wj_mt_pending,[ar]);assert.deepEqual(op.lists.wj_mt_pending_b,[br]);
 act('WJ_mt_ui_toggle_a',{regiment:ar});assert.equal(op.lists.wj_mt_pending.length,0);
 act('WJ_mt_ui_toggle_a',{regiment:ar});act('WJ_mt_ui_remove_b',{regiment:br});assert.equal(op.lists.wj_mt_pending_b.length,0);
 act('WJ_mt_ui_all_b');assert.deepEqual(op.lists.wj_mt_pending_b,[br]);
 const title={tier:3,is_noble_family_title:false,holder:a,vars:{}};a.titles.push(title);
 act('WJ_mt_ui_title_a',{title});assert.equal(op.vars.wj_mt_title_a,title);
 assert.deepEqual(op.lists.wj_mt_pending,[ar]);assert.deepEqual(op.lists.wj_mt_pending_b,[br],'destination changes never discard a counter-offer');
 act('WJ_mt_ui_mode_private');assert.equal(op.lists.wj_mt_pending.length,0);assert.equal(op.lists.wj_mt_pending_b.length,0);
 assert.deepEqual(op.lists.wj_mt_pool_a,[ap]);assert.deepEqual(op.lists.wj_mt_pool_b,[bp]);
 act('WJ_mt_ui_all');act('WJ_mt_ui_all_b');act('WJ_mt_ui_none');
 assert.equal(op.lists.wj_mt_pending.length,0);assert.equal(op.lists.wj_mt_pending_b.length,0);
 act('WJ_mt_ui_toggle_a',{regiment:ap});ap.is_raised=true;
 assert(valid('WJ_mt_ui_toggle_a',ap),'a stale selection can still be undone');act('WJ_mt_ui_toggle_a',{regiment:ap});
 act('WJ_mt_ui_close');assert(!op.vars.wj_mt_open);
 assert.deepEqual(a.regiments,[ar,raised,ap]);assert.deepEqual(b.regiments,[br,bp]);assert.equal(op.treasury,1000);
}
console.log('PASS: real two-party GUI handlers, complete read-only inventories, inverse-preview undo, reception changes, mode/cancel cleanup and stable ownership.');

{
 const r=realm(),{op,emperor:a,other:b,s}=r;b.contracts=['celestial_military_appointment'];
 a.traits=['ambitious'];b.traits=['loyal'];regiment(a,a.primary_title,3,120,'armored_horsemen');regiment(b,b.primary_title,2,160,'light_footmen');
 op.vars.wj_mt_title_source=a;op.vars.wj_mt_title_receiver=b;engine.run('WJ_mt_open',op,s,{MODE:1});
 engine.run('WJ_mt_preview_all',op,s);engine.run('WJ_mt_preview_all_b',op,s);
 for(const side of ['a','b']){const tips={...s,tooltips:[]};engine.execute(one(guis['WJ_mt_ui_chance_'+side],'effect').children,op,tips);
  assert(tips.tooltips.includes('WJ_mt_exchange_chance_'+side));assert(tips.tooltips.includes('WJ_mt_trait_'+(side==='a'?'ambitious':'loyal')+'_'+side));
  assert(!tips.tooltips.includes('WJ_mt_trait_'+(side==='a'?'loyal':'ambitious')+'_'+side));
 }
 assert.equal(op.vars.wj_mt_a,a);assert.equal(op.vars.wj_mt_b,b);assert.equal(op.treasury,1000);
}
console.log('PASS: actual side-aware tooltip effects, each owner’s native trait links and cached scores; no mutation of roles, troops or money.');

// One party is a civil Zhongwai: the two legs must independently choose private/title reception.
for(const mode of [1,2]){
 const r=realm(),{op,emperor:a,s}=r;
 const heavy=regiment(a,mode===1?a.primary_title:null,3,120,'armored_horsemen');
 const light=regiment(op,mode===1?op.primary_title:null,2,160,'light_footmen');
 open(r,false,mode,false);engine.run('WJ_mt_preview_all',op,s);engine.run('WJ_mt_preview_all_b',op,s);
 assert(op.vars.wj_mt_private_b&&!op.vars.wj_mt_private_a);assert(check('WJ_mt_order_valid',op,s));
 engine.run('WJ_mt_commit',op,s);assert(heavy.destroyed&&light.destroyed);
 assert.equal(a.regiments[0].type,'light_footmen');assert(a.regiments[0].is_title_maa_regiment);
 assert.equal(op.regiments[0].type,'armored_horsemen');assert(!op.regiments[0].is_title_maa_regiment);
 assert.equal(op.treasury,mode===2?900:1000);assert.equal(a.gold,mode===2?60:0);assert.equal(op.gold,mode===2?40:0);
}
console.log('PASS: simultaneous title/private reception respects each party’s own contract; civil commander receives private troops and self-compensation is paid once.');

// Unified chooser executes production GUI/effect/permission paths; fixtures only provide native iteration.
{
 const {op,emperor,other,s}=realm();
 Object.assign(op.vars,{wj_mt_realm:emperor,wj_ca_central_head:op,wj_ca_external_head:op});
 const civil=character();civil.top_liege=emperor;civil['title:h_china']=emperor.primary_title;emperor.descendants.push(civil);
 const click=(id,person)=>engine.execute(one(guis[id],'effect').children,op,{...s,person});
 click('WJ_mt_ui_entry_central');click('WJ_mt_ui_picker_a');
 assert.deepEqual(op.lists.wj_mt_picker_candidates,[emperor,op,other]);
 assert(!op.lists.wj_mt_picker_candidates.includes(civil),'ordinary civil office is not a candidate');
 click('WJ_mt_ui_picker_choose',emperor);
 assert.equal(op.vars.wj_mt_title_source,emperor);assert.equal(op.vars.wj_mt_private_source,emperor);
 assert(!op.vars.wj_mt_picker_open);assert.deepEqual(op.lists.wj_mt_picker_candidates,[]);
 click('WJ_mt_ui_entry_central');click('WJ_mt_ui_picker_b');
 assert(!engine.check(one(guis.WJ_mt_ui_picker_choose,'is_valid').children,op,{...s,person:emperor}),'same party disabled');
 click('WJ_mt_ui_picker_choose',emperor);assert(!op.vars.wj_mt_title_receiver);
 click('WJ_mt_ui_picker_choose',other);
 assert.equal(op.vars.wj_mt_title_receiver,other);assert.equal(op.vars.wj_mt_private_receiver,other);
 click('WJ_mt_ui_entry_central');click('WJ_mt_ui_open_pair');
 assert(op.vars.wj_mt_open);assert.equal(op.vars.wj_mt_a,emperor);assert.equal(op.vars.wj_mt_b,other);
 assert.equal(op.vars.wj_mt_mode,1);assert.equal(op.treasury,1000);assert.equal(other.gold,0,'opening a chooser never transfers money or troops');
 click('WJ_mt_ui_close');click('WJ_mt_ui_entry_external');click('WJ_mt_ui_picker_a');
 zw(op,false);click('WJ_mt_ui_picker_choose',other);
 assert.equal(op.vars.wj_mt_title_source,emperor,'office revoked while picker open cannot alter the pair');
 click('WJ_mt_ui_open_pair');assert(!op.vars.wj_mt_open,'submission rechecks current page military authority');
 click('WJ_mt_ui_picker_close');assert(!op.vars.wj_mt_picker_open);assert.deepEqual(op.lists.wj_mt_picker_candidates,[]);
}
{
 const {op,emperor,other,s}=realm();dasima(other,emperor,true);
 Object.assign(other.vars,{wj_mt_realm:emperor,wj_ca_central_head:op,wj_ca_external_head:op});
 const district=character(4);district.local=true;district.top_liege=emperor;district['title:h_china']=emperor.primary_title;
 other.vars.wj_dd_officers_view=district;
 const click=id=>engine.execute(one(guis[id],'effect').children,other,{root:other});
 click('WJ_mt_ui_entry_central');click('WJ_mt_ui_picker_a');assert(!other.vars.wj_mt_picker_open);
 click('WJ_mt_ui_entry_external');click('WJ_mt_ui_picker_a');assert(!other.vars.wj_mt_picker_open,'Dasima does not gain the current Zhongwai main page');
 click('WJ_mt_ui_entry_district');click('WJ_mt_ui_picker_a');assert(other.vars.wj_mt_picker_open,'existing district-view route supports parallel Dasima command');
 assert(!other.lists.wj_mt_picker_candidates.includes(emperor));assert(!other.lists.wj_mt_picker_candidates.includes(op));
 click('WJ_mt_ui_picker_close');delete other.vars.wj_dd_officers_view;other.vars.wj_mt_subordinate_head=district;
 click('WJ_mt_ui_entry_district');click('WJ_mt_ui_picker_a');assert(other.vars.wj_mt_picker_open,'both current district-window routes use the same permission guard');
}
console.log('PASS: unified pair chooser, real role-filtered pool, ordinary civil exclusion, both saved district views, Dasima/Zhongwai page guards, same-party block, paired legacy marks, stale office rejection and non-mutating native-window entry. Native picker input/rendering NOT_RUN.');

// Retained filtered card menu routes share the new pair setter, even with an unrelated outer root.
{
 const menu=defs('common/character_interactions/WJ_military_transfer_interactions.txt');
 for(const mode of ['title','private'])for(const side of ['source','receiver']){
  const {op,other}=realm();
  engine.execute(one(menu['WJ_mt_pick_'+mode+'_'+side],'on_accept').children,other,{root:other,actor:op,recipient:other});
  assert.equal(op.vars['wj_mt_title_'+side],other);assert.equal(op.vars['wj_mt_private_'+side],other);
  assert.equal(op.treasury,1000);assert.equal(other.gold,0);assert.deepEqual(other.regiments,[]);
 }
}
console.log('PASS: all four existing filtered-menu marks synchronize the same pair through the actual on_accept effects with explicit actor scope; no troop/money changes.');
