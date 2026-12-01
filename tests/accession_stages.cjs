'use strict';
// Executes the production stage guards/choices. Native activity membership, resource
// operations and attending-character order below are explicit fixtures, not engine QA.
const assert=require('node:assert/strict');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const events=byName(parse(read('events/WJ_chinese_coronation_events.txt')));
const effects=byName(parse(read('common/scripted_effects/WJ_chinese_coronation_effects.txt')));
const triggers=byName(parse(read('common/scripted_triggers/zz_WJ_chinese_coronation_triggers.txt')));
const phases=['coronation_phase_preparations','coronation_phase_coronation','coronation_phase_feast'];
const legacy=['WJ_cr_phase_preparation','WJ_cr_phase_investiture','WJ_cr_phase_banquet'];
const engine=runner({effects,triggers,values:{},primitives:{
 has_treasury:(c,s,n)=>c.has_treasury===(n.value==='yes'),
 has_activity_type:(c,s,n)=>c.type===n.value,
 has_activity_option:(c,s,n)=>c.option===one(n,'option').value,
 has_current_phase:(c,s,n)=>c.phase===n.value,
 is_participant_in_activity:(c,s,n)=>engine.resolve(n.value,c,s).attendees.includes(c),
 has_multiple_players:(c,s,n)=>Boolean(c.multiplePlayers)===(n.value==='yes'),
 any_attending_character:(c,s,n)=>c.attendees.some(person=>engine.check(n.children,person,s)),
},onEffect(n,c,s){
 if(n.key==='trigger_event'){
  const id=n.value||one(n,'id').value;
  (s.queued||=[]).push(id);
  if(s.scheduled){
   const days=one(n,'days');
   assert.match(days.value,/^\d+$/,'the engine requires an integer after expanding this delay');
   s.scheduled.push([id,Number(days.value)]);
  }
  return true;
 }
 if(n.key==='progress_activity_phase_after'){const weeks=n.children.find(x=>x.key==='weeks');c.waitDays=weeks?Number(weeks.value)*7:Number(one(n,'days').value);return true;}
 if(n.key==='coronation_ready_effect')return true; // Native MP busy-list bookkeeping, outside this single-player fixture.
 if(n.key==='ordered_attending_character'){
  const candidates=c.attendees.filter(p=>engine.check(one(n,'limit').children,p,s)).sort((a,b)=>b.learning-a.learning);
  if(candidates[0])engine.execute(n.children.filter(x=>!['limit','order_by','max','check_range_bounds'].includes(x.key)),candidates[0],s);
  return true;
 }
 if(n.key==='remove_treasury_or_gold'){c[c.has_treasury?'treasury':'gold']-=Number(n.value);return true;}
 const fields={add_prestige:'prestige',change_merit:'merit',add_stress:'stress',add_learning_lifestyle_xp:'learningXP',add_stewardship_lifestyle_xp:'stewardshipXP',add_diplomacy_lifestyle_xp:'diplomacyXP'};
 if(fields[n.key]){c[fields[n.key]]=(c[fields[n.key]]||0)+Number(n.value);return true;}
 if(n.key==='add_opinion'){assert.equal(engine.resolve(one(n,'target').value,c,s),s.root);c.opinion=(c.opinion||0)+Number(one(n,'opinion').value);return true;}
 if(n.key==='send_interface_toast'){(s.toasts||=[]).push(one(n,'title').value);return true;}
 return false;
}});
function fixture(stage=1,old=false){
 const root={vars:{},is_ai:false,is_alive:true,is_imprisoned:false,is_adult:true,learning:14,location:{},gold:100,treasury:100,has_treasury:true,prestige:0,merit:0,stress:30};
 const activity={vars:{activity_special_type_progression:0},type:old?'activity_wj_coronation':'activity_coronation',option:'WJ_cr_type_accession',phase:(old?legacy:phases)[stage-1],activity_host:root};
 const guest={vars:{},is_ai:true,is_alive:true,is_adult:true,is_imprisoned:false,learning:18,location:root.location,prestige:0};
 const weak={...guest,learning:7};activity.attendees=[root,weak,guest];root.involved_activity=activity;
 return {root,activity,host:root,guest,weak,toasts:[]};
}
function choice(stage,suffix){return events['WJ_cr.'+stage].children.find(n=>n.key==='option'&&one(n,'name').value==='WJ_cr.'+stage+'.'+suffix);}
function choose(stage,suffix,s){const opt=choice(stage,suffix);engine.execute(opt.children.filter(n=>!['name','trigger','show_as_unavailable','show_unlock_reason','ai_chance'].includes(n.key)),s.root,s);}
function open(stage,s){engine.execute(one(events['WJ_cr.'+stage],'immediate').children,s.root,s);}
function allowed(stage,suffix,s){return engine.check(one(choice(stage,suffix),'trigger').children,s.root,s);}
function state(s){return JSON.stringify([s.root.vars,s.root.gold,s.root.treasury,s.root.prestige,s.root.merit,s.root.stress,s.root.learningXP,s.root.stewardshipXP,s.root.diplomacyXP,s.activity.vars,s.guest.prestige,s.guest.opinion,s.toasts]);}
const cases=[[1,'a','prestige',150,10],[1,'b','stewardshipXP',400,3],[1,'c','learningXP',500,8],[2,'a','prestige',150,20],[2,'b','merit',200,15],[3,'a','diplomacyXP',350,10],[3,'b','stewardshipXP',350,10],[3,'c','stress',10,10]];
for(const old of [false,true])for(const [stage,key,field,want,progress]of cases){
 const s=fixture(stage,old);open(stage,s);assert.equal(s.wj_cr_ritual_adviser,s.guest);assert(allowed(stage,key,s));
 choose(stage,key,s);assert.equal(s.root[field],want);assert.equal(s.activity.vars.activity_special_type_progression,progress);assert.equal(s.toasts.length,1);assert(s.activity.vars['wj_cr_scene_'+stage]);
 if(stage===1&&key==='a'){assert.equal(s.root.treasury,50);assert.equal(s.root.gold,100);}
 if(stage===2){assert(s.activity.vars.wj_cr_investiture_done);if(key==='b'){assert.equal(s.guest.prestige,150);assert.equal(s.guest.opinion,20);}}
 if(stage===3){assert.equal(s.activity.vars.wj_cr_oath,key==='a'?1:key==='b'?2:undefined);assert.equal(s.root.vars.diplomacy_oath_1,undefined);assert.equal(s.root.vars.stewardship_oath_1,undefined);}
 const before=state(s);choose(stage,key,s);assert.equal(state(s),before,'No repeated resource/XP/progression/notification');assert(!allowed(stage,key,s));
}
for(const [stage,key]of cases)for(const invalidate of [
 s=>s.activity.phase='other_phase',s=>s.activity.vars.wj_cr_paid=true,
 s=>delete s.root.involved_activity,s=>s.root.is_imprisoned=true,s=>s.root.is_alive=false,
 s=>s.activity.activity_host=s.guest,s=>s.activity.type='activity_feast',
 s=>s.activity.option='ordinary_coronation',s=>s.root.involved_activity={...s.activity},
]){const s=fixture(stage);open(stage,s);invalidate(s);assert(!allowed(stage,key,s));const before=state(s);choose(stage,key,s);assert.equal(state(s),before);}
{
 const s=fixture();s.root.treasury=49;open(1,s);assert(!allowed(1,'a',s));assert(allowed(1,'b',s));const before=state(s);choose(1,'a',s);assert.equal(state(s),before,'Poor treasury cannot charge the pocket instead');
 s.root.has_treasury=false;assert(allowed(1,'a',s));choose(1,'a',s);assert.equal(s.root.gold,50);assert.equal(s.root.treasury,49);
 const low=fixture();low.root.learning=11;open(1,low);assert(!allowed(1,'c',low));
}
for(const invalidate of [s=>s.activity.attendees=s.activity.attendees.filter(c=>c!==s.guest),s=>s.guest.location={},s=>s.guest.is_alive=false,s=>s.guest.is_imprisoned=true,s=>s.guest.is_adult=false,s=>s.guest.learning=7]){
 const s=fixture(2);open(2,s);invalidate(s);assert(!allowed(2,'b',s));assert(allowed(2,'a',s));const before=state(s);choose(2,'b',s);assert.equal(state(s),before);
}
{
 const s=fixture(2);s.wj_cr_ritual_adviser=s.guest;s.activity.attendees=[s.root,s.weak];open(2,s);assert.equal(s.wj_cr_ritual_adviser,undefined,'Do not reuse a previous guest');assert(allowed(2,'a',s));
 for(const [key,variable]of [['a','diplomacy_oath_1'],['b','stewardship_oath_1']]){const s=fixture(3);s.root.vars[variable]=1;assert(!allowed(3,key,s));const before=state(s);choose(3,key,s);assert.equal(state(s),before);assert(allowed(3,'c',s));}
}
function walk(n,anc=[]){return [{n,anc},...(n.children||[]).flatMap(c=>walk(c,[...anc,n]))];}
for(const [stage,key]of cases){const opt=choice(stage,key),nodes=walk(opt);const notices=nodes.filter(x=>x.n.key==='send_interface_toast');assert.equal(notices.length,1);assert(notices[0].anc.some(n=>n.key==='hidden_effect'));assert.equal(one(notices[0].n,'show_as_tooltip').children.length,2);assert.equal(nodes.filter(x=>x.n.key==='show_as_tooltip'&&!x.anc.some(a=>a.key==='hidden_effect')).length,1);}
const loc=read('localization/simp_chinese/events/WJ_chinese_coronation_l_simp_chinese.yml');assert.equal(loc.charCodeAt(0),0xfeff);
const locKeys=[...loc.matchAll(/^\s+([\w.]+):(?:\d+)? /gm)].map(m=>m[1]);assert.equal(new Set(locKeys).size,locKeys.length);
for(const stage of [1,2,3])for(const {n}of walk(events['WJ_cr.'+stage]))if(['name','title'].includes(n.key)&&n.value?.startsWith('WJ_cr'))assert(locKeys.includes(n.value),n.value);
console.log('PASS: 8 real accession choices, native/legacy phases, actor/resource/replay/stale-stage/guest-loss gates, deferred oaths, once-only compact notifications and localization. Native rendering and live activity timing: NOT RUN.');

// Native coronation options/scenes and phase callback, including the single-player
// scheduling hole. This checks actual scheduled durations, not an engine clock.
{
 const activity=byName(parse(read('common/activities/activity_types/coronation.txt'))).activity_coronation;
 const native=byName(parse(read('E:/SteamLibrary/steamapps/common/Crusader Kings III/game/common/activities/activity_types/coronation.txt'))).activity_coronation;
 const options=one(activity,'options'),nativeOptions=one(native,'options');
 const defaults=runner({effects:{},triggers:{},values:{},primitives:{
  government_has_flag:(c,s,n)=>c.celestial===(n.value==='government_is_celestial'),
  has_personal_tenet_flag:c=>c.poverty,
  coronation_has_proper_artifact_trigger:(c,s,n)=>c.artifact===(n.value==='yes'),
 }});
 const picks=(opts,cat,c)=>one(opts,cat).children.filter(o=>o.children.some(n=>n.key==='default')&&defaults.check(one(o,'default').children,c,{root:c})).map(o=>o.key);
 for(const tier of [4,5,6])for(const artifact of [false,true])for(const poverty of [false,true]){
  const c={highest_held_title_tier:tier,artifact,poverty,celestial:true};
  assert.deepEqual(picks(options,'ceremony_size',c),['coronation_small_ceremony']);
  assert.deepEqual(picks(options,'ceremony_feast_type',c),['ceremony_feast_type_austere']);
  c.celestial=false;for(const cat of ['ceremony_size','ceremony_feast_type'])assert.deepEqual(picks(options,cat,c),picks(nativeOptions,cat,c),'Preserve non-Chinese default selection');
 }
 const phase=one(one(activity,'phases'),'coronation_phase_coronation'),active=one(phase,'on_phase_active');
 const s=fixture(2);engine.execute(active.children,s.root,s);assert.equal(s.activity.waitDays,7);assert.deepEqual(s.queued,['coronation_events.0205','WJ_cr.2']);
 engine.run('WJ_cr_skip_vanilla_oath_effect',s.root,s);assert.equal(s.activity.waitDays,1,'Normal ceremony completion still advances early');
 const ordinary=fixture(2);ordinary.activity.option='coronation_type_normal';engine.execute(active.children,ordinary.root,ordinary);assert.equal(ordinary.activity.waitDays,undefined,'Do not add a new timeout to non-Chinese coronations');
 assert(!walk(active).some(x=>x.n.key==='WJ_cr_complete'),'The phase deadline must not prepay the final rite');
 const host=walk(activity).map(x=>x.n).find(n=>n.key==='host'&&n.children?.some(x=>x.key==='scripted_animation'));
 const animation=one(host,'scripted_animation');assert(animation.children);
 const nativeAnimation=byName(parse(read('E:/SteamLibrary/steamapps/common/Crusader Kings III/game/common/scripted_animations/00_scripted_animations.txt'))).coronation_host_animation;
 assert(nativeAnimation.children.length,'Native fallback exists');
 assert.equal(animation.children.length,2);
 assert.equal(one(animation,'scripted_animation').value,'coronation_host_animation','Delegate unchanged non-Chinese animation branches to the native definition');
 const pose=animation.children[0];assert(engine.check(one(pose,'trigger').children,s.root,{...s,character:s.root}));assert.equal(one(pose,'animation').value,'holding_hu');
 assert(!engine.check(one(pose,'trigger').children,ordinary.root,{...ordinary,character:ordinary.root}));
 assert(read('gfx/portraits/portrait_animations/animations.txt').includes('portrait_modifier_pack = hu'));
 const chinese=read('localization/simp_chinese/event/WJ_qingyi_events_l_simp_chinese.yml');for(const id of ['0001','0002','0003','9001','9002'])assert(!new RegExp('^ WJ_qingyi\\.'+id+'\\.t:0 "清议：','m').test(chinese));
 // Native phase-specific chains fit inside the shortened Chinese ceremony;
 // their normal durations remain intact elsewhere. Old callbacks are inert.
 const ordinaryDelays=[];
 for(const [file,ids]of [['events/activities/coronation_activity/coronation_events.txt',['0205']],['events/activities/coronation_activity/coronation_events_6.txt',['6110','6130','6131','6100','6101','6102','6103','6140']]]){
  const defs=byName(parse(read(file)));
  for(const id of ids){const ev=defs['coronation_events.'+id],guard=one(ev,'trigger').children.find(n=>n.key==='WJ_cr_native_ceremony_current');assert(guard,id+' queued phase guard');
   const live=fixture(2);assert(engine.check([guard],live.root,live));
   live.activity.phase='coronation_phase_feast';assert(!engine.check([guard],live.root,live));
   const failed=ev.children.find(n=>n.key==='on_trigger_fail');if(failed){engine.execute(failed.children,live.root,live);assert.equal(live.queued,undefined,'An expired ceremony failure must not restart the chain');}
   delete live.root.involved_activity;assert(!engine.check([guard],live.root,live));
   const foreign=fixture(2);foreign.activity.option='coronation_type_normal';assert(engine.check([guard],foreign.root,foreign));
   for(const {n}of walk(ev))if(n.key==='WJ_cr_queue_ceremony_followup'){
    const event=one(n,'EVENT').value,days=Number(one(n,'DAYS').value);
    for(const [test,wanted] of [[fixture(2),1],[fixture(2,true),1],[foreign,days]]){
     test.scheduled=[];
     engine.execute([n],test.root,test);
     assert.deepEqual(test.scheduled,[[event,wanted]]);
    }
    ordinaryDelays.push(days);
   }
  }
 }
 assert.deepEqual(ordinaryDelays.sort((a,b)=>a-b),[2,2,2,3,3,3,3,9,12]);
 const late=fixture(2);late.activity.phase='coronation_phase_feast';late.activity.waitDays=21;engine.run('WJ_cr_skip_vanilla_oath_effect',late.root,late);assert.equal(late.activity.waitDays,21,'Late ceremony must not shorten or renew the banquet');
 const mp=fixture(2);mp.root.multiplePlayers=true;mp.guest.is_ai=false;mp.activity.waitDays=7;engine.run('WJ_cr_skip_vanilla_oath_effect',mp.root,mp);assert.equal(mp.activity.waitDays,7,'MP completion must not renew the seven-day phase cap');assert.deepEqual(mp.queued,['coronation_events.0050']);
 console.log('PASS: Chinese defaults level 1, native foreign defaults/animations, hu-tablet pose, seven-day phase cap/early advance, nine Chinese-only shorter delays, stale callbacks and MP timeout renewal blocked, title prefixes fixed. Engine time/rendering: NOT RUN.');
}
