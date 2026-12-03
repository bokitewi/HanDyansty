'use strict';
// Production permissions, event routing and copy/verify/delete transaction.
// Native regiment iteration/creation/randomness are fixtures; this is not engine acceptance.
const assert=require('node:assert/strict');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=p=>byName(parse(read(p)));
const triggers={...defs('common/scripted_triggers/WJ_military_transfer_triggers.txt'),
 hd_military_colony_contract_trigger:defs('common/scripted_triggers/hd_special_military_contract_triggers.txt').hd_military_colony_contract_trigger,WJ_mr_has_rank:defs('common/scripted_triggers/WJ_military_rank_names.txt').WJ_mr_has_rank};
const effects=defs('common/scripted_effects/WJ_military_transfer_effects.txt');
const values={...defs('common/script_values/WJ_military_transfer_values.txt'),...defs('common/script_values/WJ_military_unit_values.txt')};
const guis=defs('common/scripted_guis/WJ_military_transfer_guis.txt');
const events=defs('events/WJ_military_transfer_events.txt');
const stories=defs('common/story_cycles/WJ_military_transfer_story.txt');
// CK3 rejects surplus scripted-effect/trigger macro arguments, even if this runner ignores them.
const nodes=n=>[n,...(n.children||[]).flatMap(nodes)];
const macros={...effects,...triggers};
for(const definition of Object.values({...macros,...guis,...stories}))for(const call of nodes(definition)){
 if(call===definition||!call.children||!macros[call.key])continue;
 const accepted=new Set([...JSON.stringify(macros[call.key]).matchAll(/\$([A-Z_]+)\$/g)].map(m=>m[1]));
 for(const arg of call.children)assert(accepted.has(arg.key),`${call.key}: unknown macro argument ${arg.key}`);
}
const body=(n,skip=[])=>n.children.filter(x=>!['limit',...skip].includes(x.key));
const yes=(v,n)=>Boolean(v)===(n.value==='yes');
let engine;
engine=runner({effects,triggers,values,primitives:{
 always:(_c,_s,n)=>n.value==='yes', is_maa_type:(c,s,n)=>c.type===n.value,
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
 has_hook:(c,s,n,p)=>(c.hooks||[]).some(h=>h.target===engine.resolve(n.value,c,s,p)),
 has_usable_hook:(c,s,n,p)=>(c.hooks||[]).some(h=>h.target===engine.resolve(n.value,c,s,p)&&h.usable!==false),
 has_trait:(c,s,n)=>c.traits.includes(n.value),
 has_court_position:(c,s,n)=>!!c.courtPositions?.[n.value],
 is_court_position_employer:(c,s,n,p)=>c.courtPositions?.[one(n,'court_position').value]===engine.resolve(one(n,'who').value,c,s,p),
 any_court_position_holder:(c,s,n,p)=>(c.descendants||[]).some(v=>v.courtPositions?.[one(n,'type').value]===c&&engine.check(body(n,['type']),v,{...s,prev:c},p)),
 any_vassal_or_below:(c,s,n,p)=>(c.descendants||[]).some(v=>engine.check(n.children,v,{...s,prev:c},p)),
 any_owned_title_maa_regiment:(c,s,n,p)=>c.holder.regiments.some(r=>r.regiment_owning_title===c&&engine.check(n.children,r,{...s,prev:c},p)),
 has_realm_law:(c,s,n)=>(c.laws||[]).includes(n.value),
 ...Object.fromEntries(['best_friend','friend','disciple','rival','nemesis'].map(k=>['has_relation_'+k,()=>false])),
 is_target_in_variable_list:(c,s,n,p)=>(c.lists[one(n,'name').value]||[]).includes(engine.resolve(one(n,'target').value,c,s,p)),
 variable_list_size:(c,s,n,p)=>{
  const a=(c.lists[one(n,'name').value]||[]).length,b=engine.number(one(n,'value'),c,s,p);
  return one(n,'value').op==='>'?a>b:a===b;
 },
 any_in_list:(c,s,n,p)=>{
  const items=c.lists[one(n,'variable').value]||[],test=r=>engine.check(body(n,['variable','count']),r,{...s,prev:c},p);
  return n.children.some(x=>x.key==='count'&&x.value==='all')?items.every(test):items.some(test);
 },
},onEffect(n,c,s,p){
 if(n.key==='ordered_in_list'){
  const inner=item=>({...s,prev:c});
  const items=(c.lists[one(n,'variable').value]||[]).filter(item=>engine.check(one(n,'limit').children,item,inner(item),p));
  const score=item=>engine.number(one(n,'order_by'),item,inner(item),p);
  const max=engine.number(one(n,'max'),c,s,p);
  for(const item of items.sort((a,b)=>score(b)-score(a)).slice(0,max))engine.execute(body(n,['variable','max','check_range_bounds','order_by']),item,inner(item),p);
  return true;
 }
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
 if(n.key==='create_story'){
  const story={story_owner:c,vars:{},lists:{},kind:n.value};(c.stories||=[]).push(story);
  engine.execute(one(stories[n.value],'on_setup').children,story,{...s,root:story,story},p);return true;
 }
 if(n.key==='end_story'){c.ended=true;c.story_owner.stories=c.story_owner.stories.filter(x=>x!==c);return true;}
 if(n.key==='create_maa_regiment'){
  if(s.failCopy||s.failForReceiver===c)return true;
  const old=s.wj_mt_original,t=n.children.find(x=>x.key==='title');
  regiment(c,t&&engine.resolve(t.value,c,s,p),1,100,old.type);return true;
 }
 if(n.key==='change_maa_regiment_size'){c.maa_size+=engine.number(n,c,s,p);return true;}
 if(n.key==='change_maa_troops_count'){c.maa_current_troops_count+=engine.number(n,c,s,p);if(s.badStrength||s.badStrengthReceiver===c.regiment_owner)c.maa_current_troops_count--;return true;}
 if(n.key==='destroy_maa_regiment'){c.regiment_owner.regiments=c.regiment_owner.regiments.filter(x=>x!==c);c.destroyed=true;return true;}
 if(n.key==='random'){const side=one(n,'chance').value.endsWith('_b')?'b':'a';if(s.accept!==false&&s.refuseSide!==side)engine.execute(body(n,['chance']),c,s,p);return true;}
 if(['add_treasury','add_gold','add_prestige','change_influence'].includes(n.key)){c[{add_treasury:'treasury',add_gold:'gold',add_prestige:'prestige',change_influence:'influence'}[n.key]]+=engine.number(n,c,s,p);return true;}
 if(n.key==='add_hook'){c.hooks.push({target:engine.resolve(one(n,'target').value,c,s,p),type:one(n,'type').value,usable:true});return true;}
 if(n.key==='use_hook'){const target=engine.resolve(n.value,c,s,p),h=c.hooks.find(x=>x.target===target&&x.usable!==false);assert(h,'usable hook');if(h.type==='strong_favor_hook')h.usable=false;else c.hooks=c.hooks.filter(x=>x!==h);return true;}
 if(n.key==='send_interface_message'){(c.messages||=[]).push(one(n,'title').value);return true;}
 if(n.key==='add_character_modifier'){(c.modifiers||=[]).push(one(n,'modifier').value);return true;}
 if(n.key==='trigger_event'){(c.events||=[]).push(n.value);return true;}
 return false;
}});
function character(tier=4){
 const c={is_alive:true,is_ai:false,is_landed:true,is_at_war:false,diplomacy:0,martial:0,stewardship:0,intrigue:0,learning:0,prowess:0,age:30,current_military_strength:0,faith:'tao',culture:'han',governmentFlags:['government_is_celestial'],
  highest_held_title_tier:tier,min_title_maa_tier:3,vars:{},lists:{},traits:[],contracts:[],regiments:[],gold:0,treasury:1000,prestige:1000,influence:1000,hooks:[],
  'vassal_contract_obligation_level:WJ_sanjie':3,'vassal_contract_obligation_level:celestial_ministry_obligations':0,
  ...Object.fromEntries(['e_minister_grand_marshal','e_WJ_military_piaoqi','e_WJ_military_cheqi','e_WJ_military_wei'].map(id=>['title:'+id,{}]))};
 c.primary_title={tier,is_noble_family_title:false,holder:c,vars:{},'title:e_minister_grand_marshal':c['title:e_minister_grand_marshal']};c.titles=[c.primary_title];return c;
}
function zw(c,active){c.zhongwai=active;c.traits=c.traits.filter(t=>t!=='WJ_zhongwai');if(active)c.traits.push('WJ_zhongwai');}
function dasima(c,owner,active){c.dasimaValid=active;c.courtPositions=active?{WJ_dasima_court_position:owner}:{};}
function realm(){
 const emperor=character(6);emperor.emperor=true;emperor.top_liege=emperor;emperor.taken=true;emperor.traits=['loyal'];
 const op=character(5);zw(op,true);op.huangyue=true;op.top_liege=emperor;
 const other=character();other.military=true;other.traits=['WJ_mr_xiaowei_huqiang','loyal'];other.top_liege=emperor;
 emperor.diarch=op;emperor.descendants=[op,other];for(const c of [emperor,op,other])c['title:h_china']=emperor.primary_title;
 for(const c of [op,other])for(const id of ['e_minister_grand_marshal','e_WJ_military_piaoqi','e_WJ_military_cheqi','e_WJ_military_wei'])c['title:'+id]=emperor['title:'+id];
 const s={root:op,wj_mt_emperor:emperor};return {emperor,op,other,s};
}
function regiment(owner,title,size=3,troops=231,type='bowmen'){
 const r={regiment_owner:owner,regiment_owning_title:title,is_title_maa_regiment:!!title,
  is_regular_maa_regiment:!title,is_raised:false,maa_size:size,maa_current_troops_count:troops,type,
  get maa_max_troops_count(){return this.maa_size*(['armored_horsemen','cataphracts'].includes(this.type)?50:100);}};owner.regiments.push(r);return r;
}
const check=(k,c,s,p)=>engine.check(triggers[k].children,c,s,p);

const act=(r,id,extra={})=>engine.execute(one(guis[id],'effect').children,r.op,{...r.s,...extra});
const valid=(r,id,extra={})=>engine.check(one(guis[id],'is_valid').children,r.op,{...r.s,...extra});
function start(mode=1){const r=realm();r.other.contracts=['celestial_military_appointment'];r.op.vars.wj_mt_title_source=r.emperor;r.op.vars.wj_mt_title_receiver=r.other;r.op.vars.wj_mt_private_source=r.emperor;r.op.vars.wj_mt_private_receiver=r.other;engine.run('WJ_mt_open',r.op,r.s,{MODE:mode});return r;}
function select(r,side,u){act(r,'WJ_mt_ui_v6_unit_'+side,{regiment:u});}
function bank(r,side,kind){act(r,'WJ_mt_ui_bank_'+kind+'_'+side);}
const entries=r=>r.op.lists.wj_mt_entries||[];
function row(r,side,title){return r.op.lists['wj_mt_rows_'+side].find(x=>x.vars.wj_mt_title===title);}

// The bulk indicator reflects the selected bank's actual draft, including manual undo.
for(const [side,id] of [['a','WJ_mt_ui_all'],['b','WJ_mt_ui_all_b']]){
 const r=start(),{op,s}=r,owner=side==='a'?r.emperor:r.other;
 const shown=()=>engine.check(one(guis[id],'is_shown').children,op,s);
 assert(!shown(),'an empty bank is not marked complete');
 const first=regiment(owner,owner.primary_title);regiment(owner,owner.primary_title);
 engine.run('WJ_mt_refresh',op,s);
 assert(valid(r,id)&&!shown());
 select(r,side,first);
 assert(valid(r,id)&&!shown(),'partially staged stays unselected');
 act(r,id);
 assert(!valid(r,id)&&shown(),'all eligible units are staged');
 bank(r,side,'private');assert(!shown(),'the other bank has its own state');
 bank(r,side,'title');assert(shown(),'switching back restores the actual draft state');
 select(r,side,first);
 assert(valid(r,id)&&!shown(),'undoing one unit clears the highlight');
 act(r,'WJ_mt_ui_none');assert(!shown());
}

// Four source/destination combinations execute the actual create/copy/verify/delete path.
for(const sourceKind of ['title','private'])for(const destinationKind of ['title','private'])for(const fail of ['none','missing','strength']){
 const r=start(),{op,emperor:a,other:b,s}=r;const u=regiment(a,sourceKind==='title'?a.primary_title:null),existing=regiment(b,null,2,175,'spears');
 bank(r,'a',sourceKind);bank(r,'b',destinationKind);select(r,'a',u);
 assert.equal(entries(r).length,1);assert.equal(op.vars.wj_mt_cost,0,'unchecked optional gold is free');assert(check('WJ_mt_order_valid',op,s));
 Object.assign(s,{failCopy:fail==='missing',badStrength:fail==='strength'});engine.run('WJ_mt_commit',op,s);
 assert.equal(!!u.destroyed,fail==='none');assert(!existing.destroyed);assert.equal(op.treasury,1000);
 if(fail==='none'){const copy=b.regiments.find(x=>x!==existing);assert.equal(copy.is_title_maa_regiment,destinationKind==='title');assert.equal(copy.type,u.type);assert.equal(copy.maa_size,3);assert.equal(copy.maa_current_troops_count,231);assert(!op.vars.wj_mt_open);assert.equal(op.stories.length,0);}
 else{assert.deepEqual(a.regiments,[u]);assert.deepEqual(b.regiments,[existing]);assert(op.vars.wj_mt_open,'failed copy retains draft for repair');assert.equal(entries(r).length,1);}
}
console.log('PASS: four conversion pairs, source preserved on copy/strength failure, no mandatory fee, all ephemeral records cleaned on success.');

// One draft holds all four conversions and multiple destination titles, independent of the current view.
{
 const r=start(),{op,emperor:a,other:b,s}=r,second={tier:3,is_noble_family_title:false,holder:b,vars:{},lists:{}};b.titles.push(second);
 const at=regiment(a,a.primary_title),ap=regiment(a,null),bt=regiment(b,b.primary_title),bp=regiment(b,null);
 bank(r,'a','title');bank(r,'b','private');select(r,'a',at);
 bank(r,'a','private');bank(r,'b','title');select(r,'a',ap);select(r,'b',bt);
 bank(r,'b','private');bank(r,'a','title');select(r,'b',bp);
 const before=[...entries(r)];assert.equal(before.length,4);assert.equal(op.vars.wj_mt_count_a,2);assert.equal(op.vars.wj_mt_count_b,2);
 const dests=before.map(x=>[x.vars.wj_mt_to_kind,x.vars.wj_mt_to_title]);
 act(r,'WJ_mt_ui_title_b',{title:second});bank(r,'a','private');bank(r,'b','private');
 assert.deepEqual(entries(r),before);assert.deepEqual(before.map(x=>[x.vars.wj_mt_to_kind,x.vars.wj_mt_to_title]),dests);
 assert.equal(row(r,'b',b.primary_title).vars.wj_mt_in,1);assert.equal(row(r,'a',a.primary_title).vars.wj_mt_out,1);
 assert.equal(op.vars.wj_mt_out_1_a,1);assert.equal(op.vars.wj_mt_out_2_a,1);assert.equal(op.vars.wj_mt_in_1_a,1);assert.equal(op.vars.wj_mt_in_2_a,1);
 // A further private regiment goes to an empty, different title without rerouting the earlier one.
 const extra=regiment(a,null,1,50,'light_footmen');bank(r,'b','title');select(r,'a',extra);
 assert.equal(entries(r).find(x=>x.vars.wj_mt_unit===extra).vars.wj_mt_to_title,second);
 assert.equal(entries(r).find(x=>x.vars.wj_mt_unit===ap).vars.wj_mt_to_title,b.primary_title);
 assert.equal(row(r,'b',second).vars.wj_mt_in,1);assert(op.lists.wj_mt_rows_b_active.includes(row(r,'b',second)));
 engine.run('WJ_mt_commit',op,s);assert([at,ap,bt,bp,extra].every(x=>x.destroyed));
 assert.equal(a.regiments.filter(x=>x.is_title_maa_regiment).length,1);assert.equal(a.regiments.filter(x=>!x.is_title_maa_regiment).length,1);
 assert.equal(b.regiments.filter(x=>x.regiment_owning_title===second).length,1);assert.equal(op.stories.length,0);
}
// Both sides must be green; the second copy cannot delete the first original or spend chips.
for(const failure of ['second-copy','second-strength','war','office','receiver-title','raised','resize','hook']){
 const r=start(),{op,emperor:a,other:b,s}=r,heavy=regiment(a,a.primary_title,3,120,'armored_horsemen'),light=regiment(b,b.primary_title,2,160,'light_footmen');
 select(r,'a',heavy);select(r,'b',light);act(r,'WJ_mt_ui_chip_gold_a');act(r,'WJ_mt_ui_chip_prestige_b');op.hooks.push({target:b,type:'favor_hook',usable:true});act(r,'WJ_mt_ui_chip_hook_b');
 const counts=[a.regiments.length,b.regiments.length];
 if(failure==='second-copy')s.failForReceiver=a;if(failure==='second-strength')s.badStrengthReceiver=a;
 if(failure==='war')b.is_at_war=true;if(failure==='office')zw(op,false);if(failure==='receiver-title')b.primary_title.holder=op;
 if(failure==='raised')heavy.is_raised=true;if(failure==='resize')heavy.maa_size++;if(failure==='hook')op.hooks=[];
 engine.run('WJ_mt_commit',op,s);assert(!heavy.destroyed&&!light.destroyed);assert.deepEqual([a.regiments.length,b.regiments.length],counts);
 assert.equal(op.treasury,1000);assert.equal(op.prestige,1000);assert.equal(a.gold,0);assert.equal(b.gold,0);assert(!b.modifiers?.includes('WJ_dd_public_crime_modifier'));
 if(failure!=='hook')assert.equal(op.hooks.length,1);
 assert(op.vars.wj_mt_open);act(r,'WJ_mt_ui_close');assert.equal(op.stories.length,0);
}
console.log('PASS: persistent multi-type/multi-title records, title counters and empty-title reception, second-leg rollback and stale authority/war/title/regiment/hook rejection.');

// Dynamic optional price, five fixed rank bands and single shared budget.
for(const [tier,prestige,influence] of [[2,50,30],[3,100,60],[4,150,100],[5,200,150],[6,250,180]]){
 const r=start(),{op,emperor:a,other:b,s}=r;b.highest_held_title_tier=tier;const u=regiment(b,b.primary_title,3,231,'archers');select(r,'b',u);
 assert.equal(op.vars.wj_mt_quote_prestige_b,prestige);assert.equal(op.vars.wj_mt_quote_influence_b,influence);
 act(r,'WJ_mt_ui_chip_gold_b');act(r,'WJ_mt_ui_chip_prestige_b');act(r,'WJ_mt_ui_chip_influence_b');const expected=Math.ceil(engine.number(values.WJ_mt_regiment_value,u,s)*0.2);
 assert.equal(op.vars.wj_mt_cost,expected);const treasury=op.treasury;engine.run('WJ_mt_commit',op,s);
 assert(u.destroyed);assert.equal(op.treasury,treasury-expected);assert.equal(b.gold,expected);assert.equal(op.prestige,1000-prestige);assert.equal(op.influence,1000-influence);
}
{
 const r=start(),{op,emperor:a,other:b,s}=r;regiment(a,a.primary_title);regiment(b,b.primary_title);engine.run('WJ_mt_preview_all',op,s);engine.run('WJ_mt_preview_all_b',op,s);
 op.influence=250;act(r,'WJ_mt_ui_chip_influence_a');act(r,'WJ_mt_ui_chip_influence_b');assert.equal(op.vars.wj_mt_cost_influence,280);assert(!check('WJ_mt_order_valid',op,s));
 const value=op.vars.wj_mt_value_b,price=op.vars.wj_mt_quote_gold_b;bank(r,'b','private');assert.equal(op.vars.wj_mt_value_b,value);assert.equal(op.vars.wj_mt_quote_gold_b,price);
 act(r,'WJ_mt_ui_chip_influence_a');assert(check('WJ_mt_order_valid',op,s));
}
// Promised and used hooks go in opposite directions; weak/strong are mutually exclusive.
for(const kind of ['weak','strong','hook']){
 const r=start(),{op,other:b,s}=r;const u=regiment(b,b.primary_title);select(r,'b',u);
 if(kind==='hook')op.hooks.push({target:b,type:'favor_hook',usable:true});
 if(kind==='strong'){act(r,'WJ_mt_ui_chip_weak_b');assert(valid(r,'WJ_mt_ui_chip_strong_b'));}
 act(r,'WJ_mt_ui_chip_'+kind+'_b');assert(!b.hooks.length);assert(!op.vars.wj_mt_chip_weak_b||!op.vars.wj_mt_chip_strong_b);
 engine.run('WJ_mt_commit',op,s);assert(u.destroyed);
 if(kind==='hook')assert.equal(op.hooks.length,0);else{assert.equal(b.hooks.length,1);assert.equal(b.hooks[0].target,op);assert.equal(b.hooks[0].type,kind==='weak'?'favor_hook':'strong_favor_hook');}
}
// Native strong hooks remain, but become unusable after being used.
{
 const r=start(),{op,other:b,s}=r,u=regiment(b,b.primary_title);select(r,'b',u);op.hooks.push({target:b,type:'strong_favor_hook',usable:true});act(r,'WJ_mt_ui_chip_hook_b');engine.run('WJ_mt_commit',op,s);assert.equal(op.hooks.length,1);assert.equal(op.hooks[0].usable,false);
}
console.log('PASS: optional military-value gold, five resource tiers, combined-resource gate, mutually exclusive promises, native opposite hook directions and strong-hook cooldown fixture.');

// Current willingness stays intact: zero changes to base/trait/order weights, no new political factors.
{
 const r=start(),{op,other:b,s}=r;b.traits=['WJ_mr_xiaowei_huqiang','ambitious'];const u=regiment(b,b.primary_title);select(r,'b',u);
 const before=op.vars.wj_mt_agreement_b;assert(before<100);assert(!check('WJ_mt_order_valid',op,s));act(r,'WJ_mt_ui_chip_gold_b');assert.equal(op.vars.wj_mt_agreement_b,before+30);
 bank(r,'b','private');assert.equal(op.vars.wj_mt_agreement_b,before+30);assert(op.vars.wj_mt_chip_gold_b);assert.equal(entries(r).length,1);
 assert.equal(engine.number(values.WJ_mt_trait_score,op,{...s}),50); // A is emperor and loyal, explicitly reorient for B below.
 const originalA=op.vars.wj_mt_a;op.vars.wj_mt_a=b;assert.equal(engine.number(values.WJ_mt_trait_score,op,s),-30);op.vars.wj_mt_a=originalA;
 for(const side of ['a','b']){const tips={...s,tooltips:[]};engine.execute(one(guis['WJ_mt_ui_chance_'+side],'effect').children,op,tips);assert(tips.tooltips.includes('WJ_mt_v6_agreement_'+side));}
 act(r,'WJ_mt_ui_none');assert.equal(entries(r).length,0);assert(!op.vars.wj_mt_chip_gold_b);assert.equal(op.treasury,1000);act(r,'WJ_mt_ui_close');assert.equal(op.stories.length,0);
}
// A civil minister never gains title-reception permission from the new selector.
{
 const r=start(),{op,emperor:a,s}=r;op.contracts=['celestial_military_appointment'];op['vassal_contract_obligation_level:celestial_ministry_obligations']=1;
 op.vars.wj_mt_title_source=a;op.vars.wj_mt_title_receiver=op;engine.run('WJ_mt_open',op,s,{MODE:1});assert.equal(op.vars.wj_mt_bank_b,2);
 const u=regiment(a,a.primary_title);select(r,'a',u);assert(!valid(r,'WJ_mt_ui_bank_title_b'));engine.run('WJ_mt_commit',op,s);assert(u.destroyed);assert(!op.regiments[0].is_title_maa_regiment);assert.equal(op.contracts.length,1);
}
console.log('PASS: original willingness components, deterministic threshold plus selected chips, no percentage roll/crime, cancellation cleanup, civil title-reception guard.');

// Existing armies are browseable sources; receiving keeps its stricter native minimum tier.
{
 const r=start(),{op,emperor:a,s}=r;
 const low={tier:3,is_noble_family_title:false,holder:a,vars:{},lists:{}};a.titles.push(low);a.min_title_maa_tier=4;
 const u=regiment(a,low);bank(r,'a','title');
 assert(row(r,'a',low),'a real source title below the receiving minimum is still listed');
 act(r,'WJ_mt_ui_title_a',{title:low});assert.equal(op.vars.wj_mt_title_a,low);assert(op.lists.wj_mt_display_a.includes(u));
 select(r,'a',u);assert.equal(entries(r).length,1);
 assert(!check('WJ_mt_destination_valid',op,s,{SIDE:'a'}),'browsing never grants illegal reception');
}

// Entry and execution both reject war, including each already-selected participant.
for(const who of ['op','emperor','other'])for(const mode of ['title','private','pair']){
 const r=realm(),{op,emperor:a,other:b,s}=r;
 Object.assign(op.vars,{wj_mt_realm:a,wj_ca_central_head:op,wj_ca_external_head:op,wj_mt_title_source:a,wj_mt_title_receiver:b,wj_mt_private_source:a,wj_mt_private_receiver:b});
 act(r,'WJ_mt_ui_entry_central');const id='WJ_mt_ui_open_'+mode;
 assert(valid(r,id));r[who].is_at_war=true;assert(!valid(r,id),`${who} war blocks ${mode} opener`);
 act(r,id);assert(!op.vars.wj_mt_open);assert(!op.stories?.length);
}
console.log('PASS: full actual title-army source directory without extra receiving rights, and all three peace guards across both legacy and current openers.');

// Military permission regressions retained from the earlier production test.
{
 const r=realm(),{op,emperor,other,s}=r;zw(op,false);dasima(op,emperor,true);assert(check('WJ_mt_free_authority',op,s));assert(!check('WJ_mt_person_allowed',emperor,s,{OP:op}));assert(check('WJ_mt_person_allowed',other,s,{OP:op}));
 other.military=false;other.traits=[];assert(!check('WJ_mt_person_allowed',other,s,{OP:op}));other.military=true;other.traits=['WJ_mr_xiaowei_huqiang'];
 dasima(op,emperor,false);assert(!check('WJ_mt_authority',op,s));op.local=true;emperor.taken=false;op.contracts=['WJ_shichijie'];other.district=op.primary_title;
 assert(check('WJ_mt_person_allowed',other,s,{OP:op}));other.district={};assert(!check('WJ_mt_person_allowed',other,s,{OP:op}));
}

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
 const {op,emperor,other}=realm();dasima(other,emperor,true);
 const district=character(4),member=character(3),outsider=character(3);
 for(const person of [district,member,outsider]){
  person.military=true;person.top_liege=emperor;person['title:h_china']=emperor.primary_title;
  emperor.descendants.push(person);
 }
 district.local=true;district['vassal_contract_obligation_level:WJ_sanjie']=0;member.district=district.primary_title;
 const click=(actor,id,person)=>engine.execute(one(guis[id],'effect').children,actor,{root:actor,person});
 for(const context of ['wj_dd_officers_view','wj_mt_subordinate_head']){
  for(const actor of [op,district,other]){
   actor.vars[context]=district;
   const allowed=actor!==other;
   assert.equal(engine.check(one(guis.WJ_mt_ui_district_picker_a,'is_valid').children,actor,{root:actor}),allowed);
   click(actor,'WJ_mt_ui_district_picker_a');
   assert.equal(!!actor.vars.wj_mt_picker_open,allowed);
   if(allowed){
    assert.deepEqual(new Set(actor.lists.wj_mt_picker_candidates),new Set([district,member]));
    click(actor,'WJ_mt_ui_picker_choose',district);
    click(actor,'WJ_mt_ui_district_picker_b');
    click(actor,'WJ_mt_ui_picker_choose',member);
    click(actor,'WJ_mt_ui_district_open_pair');
    assert(actor.vars.wj_mt_open);
    assert.equal(actor.vars.wj_mt_draft_district,district.primary_title);
    assert(check('WJ_mt_pair_valid',actor,{root:actor}));
    member.district=outsider.primary_title;
    assert(!check('WJ_mt_pair_valid',actor,{root:actor}),'member leaving the district invalidates an open draft');
    member.district=district.primary_title;
    click(actor,'WJ_mt_ui_close');
    assert(!actor.vars.wj_mt_draft_district);
   }
   delete actor.vars[context];
  }
 }
}
console.log('PASS: unified pair chooser, real role-filtered pool, ordinary civil exclusion, both saved district views, Dasima/Zhongwai page guards, same-party block, paired legacy marks, stale office rejection and non-mutating native-window entry. Native picker input/rendering NOT_RUN.');

// The Tingyi display projection sorts/filters only the military-authorized source pool.
{
 const r=realm(),{op,emperor,other,s}=r;
 Object.assign(op.vars,{wj_mt_realm:emperor,wj_ca_central_head:op,wj_ca_external_head:op,wj_ty_picker_sort:4,wj_ty_picker:true});
 op.lists.wj_ty_picker_candidates=[other];
 Object.assign(emperor,{current_military_strength:10000,age:10,martial:8});
 Object.assign(op,{current_military_strength:500,age:50,martial:32});
 Object.assign(other,{current_military_strength:1500,age:63,martial:18,faith:'buddhist',culture:'xianbei'});
 const troop=regiment(other,other.primary_title);
 act(r,'WJ_mt_ui_central_picker_a');
 assert.deepEqual(op.lists.wj_mt_picker_candidates,[emperor,other,op]);
 assert.deepEqual(other.lists.wj_mt_detail_titles,[troop],'existing native strength detail has fresh regiment references');
 act(r,'WJ_mt_picker_sort_age');assert.deepEqual(op.lists.wj_mt_picker_candidates,[other,op,emperor]);
 act(r,'WJ_mt_picker_sort_reverse');assert.deepEqual(op.lists.wj_mt_picker_candidates,[emperor,op,other]);
 act(r,'WJ_mt_picker_sort_reverse');act(r,'WJ_mt_picker_sort_martial');assert.deepEqual(op.lists.wj_mt_picker_candidates,[op,other,emperor]);
 act(r,'WJ_mt_picker_filter_faith_1');assert.deepEqual(op.lists.wj_mt_picker_candidates,[op,emperor]);
 act(r,'WJ_mt_picker_filter_faith_0');act(r,'WJ_mt_picker_filter_culture_2');assert.deepEqual(op.lists.wj_mt_picker_candidates,[other]);
 act(r,'WJ_mt_picker_filter_culture_0');
 for(const key of ['diplomacy','martial','stewardship','intrigue','learning','tier','military','opinion','prowess','all_skills']){
  assert(valid(r,'WJ_mt_picker_sort_'+key));act(r,'WJ_mt_picker_sort_'+key);assert.equal(op.lists.wj_mt_picker_candidates.length,3,'sorting retains the full pool');
 }
 zw(op,false);assert(!valid(r,'WJ_mt_picker_sort_age'),'revoked authority cannot rebuild a usable military chooser');
 act(r,'WJ_mt_picker_sort_age');assert.deepEqual(op.lists.wj_mt_picker_candidates,[]);
 act(r,'WJ_mt_ui_picker_close');
 assert.deepEqual(op.lists.wj_mt_picker_pool,[]);assert.deepEqual(op.lists.wj_mt_picker_filter_options,[]);assert(!op.vars.wj_mt_picker_sort);
 assert.equal(op.vars.wj_ty_picker_sort,4);assert(op.vars.wj_ty_picker);assert.deepEqual(op.lists.wj_ty_picker_candidates,[other],'Tingyi draft state is untouched');
 assert.equal(op.treasury,1000);assert.equal(other.regiments[0],troop);assert(!troop.destroyed);
}
console.log('PASS: actual military pool projection sorts all candidates, reverses, filters and clears, prepares existing strength tooltips, isolates Tingyi state and rechecks authority. Engine ordering is a declared fixture.');

// One native card-menu entry toggles actual pair slots, independent of regiment type.
{
 const menu=defs('common/character_interactions/WJ_military_transfer_interactions.txt'),pick=menu.WJ_mt_pick_title_source;
 const filtered=Object.values(menu).filter(x=>x.children.some(n=>n.key==='filter_tags'&&n.children.some(t=>t.key==='wj_military_transfer'||t.key==='wj_district_management')));
 assert.equal(filtered.length,1,'exactly one transfer selection action in the card menu');
 for(const retired of ['WJ_mt_pick_title_receiver','WJ_mt_pick_private_source','WJ_mt_pick_private_receiver'])assert(!menu[retired]);
 const r=realm(),{op,emperor,other}=r;
 const name=/^ WJ_mt_pair_toggle_name:0 "(.+)"$/m.exec(read('localization/simp_chinese/ui/WJ_military_transfer_v6_l_simp_chinese.yml'))[1];
 other.GetNameNoTooltip='董卓';
 const empty={GetNameNoTooltip:''};
 const label=person=>require('node:vm').runInNewContext(name.slice(1,-1),{
  actor:{MakeScope:{Var:k=>({Char:op.vars[k]??empty,IsSet:Object.hasOwn(op.vars,k)})}},
  recipient:{Self:person},ObjectsEqual:(a,b)=>a===b,Select_CString:(b,t,f)=>b?t:f,
  And:(a,b)=>a&&b,Or:(a,b)=>a||b,Concatenate:(a,b)=>a+b,Localize:k=>k
 });
 const can=person=>engine.check(one(pick,'is_valid_showing_failures_only').children,person,{root:person,actor:op,recipient:person});
 const click=person=>engine.execute(one(pick,'on_accept').children,person,{root:person,actor:op,recipient:person});
 const civil=character();civil.top_liege=emperor;civil['title:h_china']=emperor.primary_title;assert(!can(civil),'one action must not broaden the military pool');
 assert.equal(label(emperor),'WJ_mt_pair_add');assert(can(emperor));click(emperor);assert.equal(op.vars.wj_mt_title_source,emperor);assert.equal(op.vars.wj_mt_private_source,emperor);assert.equal(label(emperor),'WJ_mt_pair_remove');
 assert.equal(label(other),'WJ_mt_pair_add');click(other);assert.equal(op.vars.wj_mt_title_receiver,other);assert.equal(op.vars.wj_mt_private_receiver,other);assert.equal(label(other),'WJ_mt_pair_remove');
 assert.equal(label(op),'WJ_mt_pair_replace董卓','the menu names the person that the action replaces');
 click(op);assert.equal(op.vars.wj_mt_title_source,emperor);assert.equal(op.vars.wj_mt_title_receiver,op,'third person replaces B');
 click(op);assert(!op.vars.wj_mt_title_receiver&&!op.vars.wj_mt_private_receiver);click(other);
 click(emperor);assert(!op.vars.wj_mt_title_source&&!op.vars.wj_mt_private_source);assert.equal(op.vars.wj_mt_title_receiver,other);
 assert.equal(label(op),'WJ_mt_pair_add');click(op);assert.equal(op.vars.wj_mt_title_source,op,'next selection fills the vacant A slot');
 zw(op,false);assert(can(other),'an already-selected person can still be cancelled after authority expires');click(other);assert(!op.vars.wj_mt_title_receiver);
 assert(!can(emperor));click(emperor);assert(!op.vars.wj_mt_title_receiver,'cancel permission cannot grant new selection permission');
 assert.equal(op.treasury,1000);assert.equal(other.gold,0);assert.deepEqual(other.regiments,[]);
}
// Right-click clearing cancels only the selection/draft, never real troops or resources.
for(const side of ['a','b']){
 const r=start(),{op,emperor,other}=r,u=regiment(emperor,emperor.primary_title);select(r,'a',u);
 zw(op,false);assert(valid(r,'WJ_mt_ui_clear_'+side),'expired authority never traps a local selection');act(r,'WJ_mt_ui_clear_'+side);
 const slot=side==='a'?'source':'receiver',kept=side==='a'?'receiver':'source';
 assert(!op.vars['wj_mt_title_'+slot]&&!op.vars['wj_mt_private_'+slot]);assert(op.vars['wj_mt_title_'+kept]);
 assert.equal(entries(r).length,0);assert(!op.vars.wj_mt_open);assert(!u.destroyed);assert(emperor.regiments.includes(u));assert.equal(op.treasury,1000);
 assert(!valid(r,'WJ_mt_ui_clear_'+side));
}
console.log('PASS: one native select/cancel row, fill A/B, third-person replacement, selected-target cancellation and right-click clear without troop/resource changes.');

// A real click is one command: it must be valid BEFORE a page/context-setting command runs.
for(const page of ['any','central','external','district'])for(const side of ['a','b']){
 const r=realm(),{op,emperor,other}=r;other.local=true;
 const district=page==='district',member=character(3);
 Object.assign(member,{top_liege:emperor,military:true,district:other.primary_title});
 emperor.descendants.push(member);
 const first=district?member:emperor;
 Object.assign(op.vars,{wj_mt_realm:emperor,wj_ca_central_head:op,wj_ca_external_head:op,wj_dd_officers_view:other});
 assert(!op.vars.wj_mt_entry_context);
 const id=`WJ_mt_ui_${page}_picker_${side}`;assert(valid(r,id),'first click cannot require context from another command');
 act(r,id);assert(op.vars.wj_mt_picker_open);assert.equal(op.vars.wj_mt_picker_side,side==='a'?1:2);
 assert.equal(op.vars.wj_mt_entry_context,['any','central','external','district'].indexOf(page));
 assert.equal(op.lists.wj_mt_picker_candidates.includes(emperor),!district);
 assert(op.lists.wj_mt_picker_candidates.includes(first));assert(op.lists.wj_mt_picker_candidates.includes(other));
 assert.equal(op.treasury,1000);assert(!op.vars.wj_mt_title_source&&!op.vars.wj_mt_title_receiver);
 act(r,'WJ_mt_ui_picker_choose',{person:side==='a'?first:other});assert(!op.vars.wj_mt_picker_open&&!Object.hasOwn(op.vars,'wj_mt_entry_context'));
 Object.assign(op.vars,{wj_mt_title_source:first,wj_mt_title_receiver:other});
 assert(valid(r,`WJ_mt_ui_${page}_open_pair`),'chooser close does not require a preparatory command before opening transfer');
 act(r,`WJ_mt_ui_${page}_open_pair`);assert(op.vars.wj_mt_open);
}
for(const page of ['central','external','district']){
 const r=realm();zw(r.op,false);Object.assign(r.op.vars,{wj_mt_realm:r.emperor,wj_ca_central_head:r.op,wj_ca_external_head:r.op,wj_dd_officers_view:r.other});
 assert(!valid(r,`WJ_mt_ui_${page}_picker_a`));act(r,`WJ_mt_ui_${page}_picker_a`);assert(!r.op.vars.wj_mt_picker_open,'atomic entry does not broaden authority');
}
console.log('PASS: all eight first-click chooser routes and four transfer openers establish context atomically; denied roles remain denied; no surplus script macro arguments. Native GUI dispatch NOT_RUN.');

// Empty but eligible titles are first-class receivers, without an extra fold or a duchy floor.
{
 const r=start(),{op,other:b}=r;const county={tier:2,is_noble_family_title:false,holder:b,vars:{},lists:{}};
 const duchy={tier:3,is_noble_family_title:false,holder:b,vars:{},lists:{}};
 const barony={tier:1,is_noble_family_title:false,holder:b,vars:{},lists:{}};
 const family={tier:7,is_noble_family_title:true,holder:b,vars:{},lists:{}};
 b.min_title_maa_tier=2;b.titles=[county,duchy,barony,family];b.primary_title=duchy;op.vars.wj_mt_title_b=duchy;
 bank(r,'b','private');assert.equal(b.regiments.length,0);assert(valid(r,'WJ_mt_ui_bank_title_b'),'no existing regiments required');bank(r,'b','title');
 assert.deepEqual(op.lists.wj_mt_titles_b,[county,duchy]);
 const visible=op.lists.wj_mt_rows_b_active.map(x=>x.vars.wj_mt_title);assert.equal(visible.length,2,'only current supported titles remain visible');assert(visible.includes(county)&&visible.includes(duchy),'eligible empty titles are directly visible');
 act(r,'WJ_mt_ui_title_b',{title:county});assert(check('WJ_mt_destination_valid',op,r.s,{SIDE:'b'}));
 const u=regiment(r.emperor,r.emperor.primary_title);select(r,'a',u);assert.equal(entries(r)[0].vars.wj_mt_to_title,county);
}
// Both actual-player orientations remain exactly 100, and automatic refresh preserves the draft.
for(const side of ['a','b']){
 const r=start(),{op,emperor,other,s}=r;op.contracts=['celestial_military_appointment'];op.traits.push('disloyal','ambitious');
 Object.assign(op.vars,{wj_mt_title_source:side==='a'?op:emperor,wj_mt_title_receiver:side==='a'?other:op});engine.run('WJ_mt_open',op,s,{MODE:1});
 const u=regiment(op,op.primary_title);select(r,side,u);assert.equal(op.vars['wj_mt_agreement_'+side],100);
 assert(!valid(r,'WJ_mt_ui_chip_gold_'+side));const original=[...entries(r)],targets=original.map(e=>e.vars.wj_mt_to_title),treasury=op.treasury;
 for(let i=0;i<3;i++)act(r,'WJ_mt_ui_refresh');
 assert.deepEqual(entries(r),original);assert.deepEqual(entries(r).map(e=>e.vars.wj_mt_to_title),targets);
 assert.equal(op.vars['wj_mt_agreement_'+side],100);assert.equal(op.treasury,treasury);assert(!u.destroyed);
 const tips={...s,tooltips:[]};engine.execute(one(guis['WJ_mt_ui_chance_'+side],'effect').children,op,tips);assert(tips.tooltips.includes('WJ_mt_v6_self_rule'));
}
console.log('PASS: zero-regiment eligible title bank, direct empty-title rows/native tier filtering, self exactly 100 in either orientation and repeated automatic refresh without losing draft or spending resources. Native timer/render NOT_RUN.');

// Both banks open for legal empty titles. The paused colony contract no longer provides an active classification.
for(const side of ['a','b']){
 const r=start(),person=r.other;
 Object.assign(r.op.vars,{wj_mt_title_source:side==='a'?person:r.emperor,wj_mt_title_receiver:side==='a'?r.emperor:person});
 engine.run('WJ_mt_open',r.op,r.s,{MODE:1});
 person.contracts=['celestial_military_appointment'];
 const titles=[3,4,4].map(tier=>({tier,is_noble_family_title:false,holder:person,vars:{},lists:{}}));
 person.titles=titles;person.primary_title=titles[0];person.min_title_maa_tier=3;
 bank(r,side,'private');assert(valid(r,'WJ_mt_ui_bank_title_'+side));bank(r,side,'title');
 assert.equal(r.op.vars['wj_mt_bank_'+side],1);assert.deepEqual(r.op.lists['wj_mt_titles_'+side],titles);assert.equal(person.regiments.length,0);
 assert.equal(r.op.lists['wj_mt_rows_'+side+'_active'].length,3,'all legal empty title rows are shown');
 person.emperor=false;person.contracts.push('hd_military_colony');
 assert(!engine.check(triggers.hd_military_colony_contract_trigger.children,person,r.s),'military colonization is paused');
 assert(valid(r,'WJ_mt_ui_bank_title_'+side),'an obsolete colony flag does not override the real military appointment');
 const definition=guis['WJ_mt_ui_bank_title_'+side];
 assert(JSON.stringify(definition).includes('WJ_mt_title_bank_valid'),'tab enabled state and click guard share the same explanatory condition');
 assert(JSON.stringify(triggers.WJ_mt_title_bank_valid).includes('WJ_mt_v6_no_title_bank'));
 person.contracts=['celestial_military_appointment'];
 const county={tier:2,is_noble_family_title:false,holder:person,vars:{},lists:{}};
 const family={tier:7,is_noble_family_title:true,holder:person,vars:{},lists:{}};
 person.titles=[county,family];person.primary_title=county;
 assert(!valid(r,'WJ_mt_ui_bank_title_'+side),'below-native-minimum and noble-family titles cannot receive');
 bank(r,side,'private');act(r,'WJ_mt_ui_bank_title_'+side);assert.equal(r.op.vars['wj_mt_bank_'+side],2,'an invalid direct callback cannot switch banks');
 assert(!engine.check(triggers.WJ_mt_title_receivable.children,county,{...r.s,prev:{min_title_maa_tier:0}}),'the actual title holder decides the minimum, not an unrelated PREV');
 person.min_title_maa_tier=2;
 assert(valid(r,'WJ_mt_ui_bank_title_'+side),'native county minimum is honored when the holder actually has it');
 bank(r,side,'title');assert.deepEqual(r.op.lists['wj_mt_titles_'+side],[county]);
 assert.equal(r.op.treasury,1000);assert.equal(entries(r).length,0);
}
console.log('PASS: both empty title banks, full multiple-title directory, private-only contract guard and explanatory disabled condition.');
