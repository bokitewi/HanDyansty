'use strict';
const docket=require('./helpers/tingyi_docket');
// node tests/tingyi_official_matters.cjs
// Production branches; native title/office subsystems, rendering and natural AI timing remain engine checks.
const assert=require('node:assert/strict');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=f=>byName(parse(read(f)));
const effects={...defs('common/scripted_effects/WJ_pq_effects.txt'),...defs('common/scripted_effects/WJ_ty_official_matters_effects.txt')};
effects.WJ_ty_send_case_result=defs('common/scripted_effects/WJ_tingyi_memorial_effects.txt').WJ_ty_send_case_result;
for(const [file,names]of [
 ['WJ_tingyi_effects',['WJ_ty_note_recent','WJ_ty_commit','WJ_ty_leave_law','WJ_ty_grant_gratitude','WJ_ty_grant_grievance']],
 ['WJ_tingyi_memorial_effects',['WJ_ty_memorial_submit','WJ_ty_reward_capture_votes']],
 ['WJ_office_roads_effects',['WJ_grant_road_xiaolian_effect','WJ_grant_road_maocai_effect']],
 ['WJ_ty_new_matters_ai_effects',['WJ_ty_new_ai_finish']]
])for(const key of names)effects[key]=defs('common/scripted_effects/'+file+'.txt')[key];
const triggers={...defs('common/scripted_triggers/WJ_ty_official_matters_triggers.txt')};
for(const key of ['WJ_ty_draft_valid','WJ_ty_execute_valid','WJ_ty_character_cooldown_ready','WJ_ty_topic_selected','WJ_ty_lobby_gold_valid','WJ_ty_lobby_prestige_valid','WJ_ty_support_payment_funds'])triggers[key]=defs('common/scripted_triggers/WJ_tingyi_triggers.txt')[key];
triggers.WJ_ty_support_not_pending=defs('common/scripted_triggers/WJ_ty_support_triggers.txt').WJ_ty_support_not_pending;
triggers.WJ_ty_memorial_can_submit=defs('common/scripted_triggers/WJ_tingyi_memorial_triggers.txt').WJ_ty_memorial_can_submit;
triggers.WJ_has_entry_road_trigger=defs('common/scripted_triggers/WJ_han_jin_office_triggers.txt').WJ_has_entry_road_trigger;
triggers.WJ_ty_target=defs('common/scripted_triggers/WJ_tingyi_triggers.txt').WJ_ty_target;
const guis=defs('common/scripted_guis/WJ_ty_official_matters_guis.txt');
const values={WJ_ty_threshold:defs('common/script_values/WJ_tingyi_values.txt').WJ_ty_threshold,WJ_ty_total:c=>c.score,WJ_ty_manager_index:()=>5,WJ_ty_support_gold_available:c=>c.vars.wj_ty_proposer.gold-10,WJ_ty_support_gold_reserve:10};
for(const key of ['WJ_ty_merit_amount','WJ_ty_censure_grievance','WJ_ty_support_prestige_reserve'])values[key]=defs('common/script_values/WJ_tingyi_values.txt')[key];
let r;
r=runner({effects,triggers,values,primitives:{
 any_memory:()=>false, // Native character-memory store is empty in this case fixture.

 always:(c,s,n)=>n.value==='yes',
 has_trait:(c,s,n)=>c.traits.includes(n.value),
 has_relation_rival:(c,s,n,p)=>(c.rivals||[]).includes(r.resolve(n.value,c,s,p)),
 this:(c,s,n,p)=>{const target=n.value==='title:h_china.holder'?s.root['title:h_china'].holder:r.resolve(n.value,c,s,p);assert(target,'fixture needs actual comparison scope '+n.value);return c===target;},
 WJ_ty_session:c=>c.session===true,WJ_ty_roster_current:c=>c.current!==false,
 WJ_gs_manager_present:(c,s,n)=>(c.managerPresent!==false)===(n.value==='yes'),WJ_ty_manager_ready:c=>c.manager===true,
 WJ_ty_lobby_target_valid:()=>true,
 is_target_in_variable_list:(c,s,n,p)=>(c.lists[one(n,'name').value]||[]).includes(r.resolve(one(n,'target').value,c,s,p)),
 WJ_ty_memorial_in_realm:(c,s)=>c.top_liege===s.root['title:h_china'].holder,
 WJ_ty_actual_seat:c=>c.seat===true,WJ_ty_memorial_can_open:c=>c.publicEligible===true,
 WJ_ty_new_ai_portfolio:c=>c.portfolio===5||c.universal===true,
 WJ_ty_close_relation:(c,s,n,p)=>(c.friends||[]).includes(r.resolve(one(n,'OTHER').value,c,s,p)),
},onEffect(n,c,s,p){
 if(n.key==='WJ_gs_file'){docket.file(r,c,s);return true;}
 if(n.key==='remove_short_term_gold'){c.gold-=r.number(n,c,s,p);return true;}
 if(n.key==='create_character_memory')return true; // Native memory insertion, outside case mechanics.
 if(n.key==='WJ_mingshi_on_formal_office')return true; // Separate formal-office prestige/mingshi callback.
 if(n.key.startsWith('WJ_life_'))return true; // Separate life-record module boundary.

 if(['WJ_ty_appointment_clear','WJ_ty_removal_clear','WJ_ty_peer_land_clear','WJ_ty_clear_reward_hooks','WJ_ty_new_matters_clear','WJ_temp_official_clear_effect','WJ_yangwang_exit_effect','WJ_clear_owned_appointment_timeout_effect','WJ_kaoke_reconcile_effect'].includes(n.key))return true;
 if(n.key==='WJ_ty_invalidate'){delete c.vars.wj_ty_confirmed;return true;}
 if(n.key==='WJ_ty_finish_case'||n.key==='WJ_ty_close'){c.closed=(c.closed||0)+1;delete c.vars.wj_ty_topic;delete c.vars.wj_ty_target;delete c.vars.wj_ty_new_ai;delete c.vars.wj_ty_confirmed;return true;}
 if(['WJ_ty_ai_lobby_begin','WJ_ty_ai_lobby_commit'].includes(n.key)){if(n.key==='WJ_ty_ai_lobby_begin')c.lobbyAttempts=(c.lobbyAttempts||0)+1;return true;}
 if(n.key==='WJ_ty_new_ai_lobby'){c.lobbyAttempts=(c.lobbyAttempts||0)+1;return true;}
 if(n.key==='clear_variable_list'){delete c.lists[n.value];return true;}
 if(n.key==='every_player'){for(const x of s.wj_ty_emperor.players)if(r.check(one(n,'limit').children,x,s,p))r.execute(n.children.filter(x=>x.key!=='limit'),x,s,p);return true;}
 if(n.key==='send_interface_message'){(c.messages||=[]).push({result:p.RESULT,form:s.wj_ty_official_form,type:one(n,'type').value,action:s.wj_ty_official_action,author:s.wj_ty_proposer,target:s.wj_ty_target,censureTier:s.wj_ty_censure_tier,meritLost:s.wj_ty_censure_lost});return true;}
 if(n.key==='change_merit'){if(!c.failMerit)c.merit=Math.max(c.meritFloor??-Infinity,c.merit+r.number(n,c,s,p));return true;}
 if(n.key==='WJ_ty_mem_payment_toast'){c.toasts=(c.toasts||0)+1;return true;}
 if(n.key==='add_character_modifier'){const id=one(n,'modifier').value;if(!c.modifiers.includes(id))c.modifiers.push(id);return true;}
 if(n.key==='remove_character_modifier'){c.modifiers=c.modifiers.filter(x=>x!==n.value);return true;}
 if(n.key==='add_trait'){if(!c.traits.includes(n.value))c.traits.push(n.value);return true;}
 if(n.key==='add_hook'){(c.hooks||=[]).push({target:r.resolve(one(n,'target').value,c,s,p),type:one(n,'type').value});return true;}
 if(n.key==='add_opinion'){const amount=n.children.find(x=>x.key==='opinion')||one(defs('common/opinion_modifiers/WJ_tingyi_opinions.txt')[one(n,'modifier').value],'opinion');(c.opinions||=[]).push({target:r.resolve(one(n,'target').value,c,s,p),value:r.number(amount,c,s,p)});return true;}
 if(['add_gold','add_prestige'].includes(n.key)){c[n.key==='add_gold'?'gold':'prestige']+=r.number(n,c,s,p);return true;}
 if(n.key==='random_list'){const choice=n.children[c.pickSecond?1:0];r.execute(choice.children,c,s,p);return true;}
 if(['random_courtier_or_guest','random_courtier','random_vassal','random_vassal_or_below'].includes(n.key)){const pool=n.key.includes('vassal')?c.vassals:c.courtiers;const other=(pool||[]).find(x=>r.check(one(n,'limit').children,x,s,p));if(other)r.execute(n.children.filter(x=>x.key!=='limit'),other,{...s,prev:c},p);return true;}
 if(n.key==='WJ_ty_memorial_open'||n.key==='WJ_ty_new_ai_open'){c.vars.wj_ty_emperor=s.root['title:h_china'].holder;c.vars.wj_ty_proposer=c;if(n.key==='WJ_ty_memorial_open')c.vars.wj_ty_memorial=1;return true;}
}});
const person=()=>({vars:{},lists:{},is_alive:true,is_adult:true,is_ai:false,is_imprisoned:false,governmentFlags:['government_is_celestial'],modifiers:[],traits:[],gold:100,treasury:0,prestige:100,merit:20000,session:true,current:true,manager:true,score:1000});
function world({action=1,publicCase=false,score=1000,modifier='WJ_ty_disbarred_modifier'}={}){
 const emperor=person(),author=person(),target=person(),observer=person(),outsider=person();
 for(const x of [emperor,author,target,observer])x.top_liege=emperor;emperor.players=[author,observer,outsider];
 const crown={holder:emperor};for(const x of [emperor,author,target,observer,outsider])x['title:h_china']=crown;
 author.score=score;author.seat=!publicCase;author.publicEligible=publicCase;
 author.vars={wj_ty_emperor:emperor,wj_ty_proposer:author,wj_ty_target:target,wj_ty_topic:9,wj_ty_tier:action,wj_ty_confirmed:1};
 if(publicCase)author.vars.wj_ty_memorial=1;
 target.modifiers=action===1?[modifier]:[];
 return {emperor,author,target,observer,outsider,scopes:{root:author,current_date:1000}};
}
const check=(name,w)=>r.check(triggers[name].children,w.author,w.scopes),run=(name,w)=>r.execute(effects[name].children,w.author,w.scopes);
// Clear the shared disbarment; do not downgrade the road or restore any office.
for(const modifier of ['WJ_ty_disbarred_modifier'])for(const road of [null,'WJ_maocai_modifier','WJ_bizhao_modifier']){
 const w=world({modifier});if(road)w.target.modifiers.push(road);assert(check('WJ_ty_draft_valid',w));run('WJ_ty_commit',w);
 assert(!w.target.modifiers.includes(modifier));assert(w.target.modifiers.includes(road||'WJ_xiaolian_modifier'));
 assert.equal(w.target.vars.wj_ty_official_restore_cooldown,1);assert.equal(w.author.gold,100);assert.equal(w.author.prestige,100);
 assert.equal(w.observer.messages[0].result,'granted');assert(!w.outsider.messages);assert(!w.target.hooks);assert(!w.target.titles);
}
// Fee/CD on actual filing even when refused; no silent grants and no second commit after cleanup.
for(const score of [1000,649]){
 const w=world({publicCase:true,score});assert(check('WJ_ty_memorial_can_submit',w));docket.file(r,w.author,w.scopes);
 assert.equal(w.author.gold,90);assert.equal(w.author.prestige,80);assert.equal(w.author.vars.wj_ty_memorial_cooldown,1);assert(!w.observer.messages);
 docket.hear(r,w.author,w.scopes);assert.equal(w.author.gold,90);assert.equal(w.author.prestige,80);
 assert.equal(w.observer.messages[0].form,1);assert.equal(w.observer.messages[0].result,score===1000?'granted':'refused');
 assert.equal(w.target.modifiers.includes('WJ_ty_disbarred_modifier'),score!==1000);run('WJ_ty_commit',w);assert.equal(w.author.gold,90);assert.equal(w.observer.messages.length,1);
}
// Named recommender earns the existing permanent hook/opinion once. No self relationship.
for(const self of [false,true]){
 const w=world({action:2});if(self){w.author.modifiers=[];w.author.vars.wj_ty_target=w.author;w.target=w.author;}
 run('WJ_ty_commit',w);assert(w.target.modifiers.includes('WJ_maocai_modifier'));assert(!w.target.modifiers.includes('WJ_bizhao_modifier'));
 assert.equal(w.author.hooks?.length||0,self?0:1);if(!self){assert.equal(w.author.hooks[0].target,w.target);assert.equal(w.target.opinions[0].target,w.author);assert.equal(w.target.opinions[0].value,100);}
 assert(!w.author.vars.wj_maocai_quota,'court grant does not consume ordinary local recommendation quota');
}
// Real proxy benefit belongs to the controller, while the named proposer remains the emperor.
{const w=world({action:2});w.author.vars.wj_ty_proposer=w.emperor;w.emperor.puppeteer=w.author;run('WJ_ty_commit',w);assert.equal(w.author.hooks[0].target,w.target);assert(!w.emperor.hooks);assert.equal(w.observer.messages[0].author,w.emperor);}
// Native revalidation: no other-realm grants, no repeated qualification, no incompatible bypass.
for(const change of [w=>{w.target.top_liege=w.outsider;},w=>{w.target.is_alive=false;},w=>{w.target.modifiers=[];},w=>{w.author.current=false;},w=>{w.target.vars.wj_ty_official_restore_cooldown=1;}]){
 const w=world();change(w);assert(!check('WJ_ty_draft_valid',w));run('WJ_ty_commit',w);assert(!w.observer.messages);assert.equal(w.author.gold,100);
}
for(const mod of ['WJ_maocai_modifier','WJ_bizhao_modifier','WJ_ty_disbarred_modifier']){const w=world({action:2});w.target.modifiers=[mod];assert(!check('WJ_ty_draft_valid',w));}
// Parent remains unselected; review is free; a selected person is never silently discarded.
{const w=world();r.execute(one(guis.WJ_ty_gui_official,'effect').children,w.author,w.scopes);assert.equal(w.author.vars.wj_ty_tier,0);assert(!check('WJ_ty_draft_valid',w));assert.equal(w.author.vars.wj_ty_target,w.target);assert.equal(w.author.gold,100);}
{const w=world();w.author.vars.wj_ty_topic=8;w.author.vars.wj_ty_target=w.emperor;r.execute(one(guis.WJ_ty_gui_official_2,'effect').children,w.author,w.scopes);assert.equal(w.author.vars.wj_ty_topic,8);assert.equal(w.author.vars.wj_ty_target,w.emperor);}
{const w=world();w.author.vars.wj_ty_topic=8;delete w.author.vars.wj_ty_target;r.execute(one(guis.WJ_ty_gui_official_2,'effect').children,w.author,w.scopes);assert.equal(w.author.vars.wj_ty_topic,9);assert(!w.author.vars.wj_ty_target);}
// Explicit AI dispatch supports both public self applications and seated proposals, without another queue.
for(const publicCase of [false,true]){const w=world({action:2,publicCase});w.author.is_ai=true;w.author.portfolio=5;w.author.pickSecond=true;run('WJ_ty_official_ai_consider',w);assert(!w.observer.messages);docket.hear(r,w.author,w.scopes);assert(w.author.modifiers.includes('WJ_maocai_modifier'));assert.equal(w.observer.messages[0].form,publicCase?1:0);assert.equal(w.observer.messages[0].type,publicCase?'WJ_ty_memorial_result_message':'WJ_ty_deliberation_result_message');assert(w.author.lobbyAttempts>0);assert(!w.author.hooks);}
{const w=world({action:2});w.author.is_ai=true;w.author.portfolio=3;run('WJ_ty_official_ai_consider',w);assert(!w.author.modifiers.includes('WJ_maocai_modifier'));assert(!w.observer.messages);}
// Notification references use the established explicit SCOPE context and minister-name route.
{const w=world({publicCase:true});w.author.vars.wj_ty_lobby=w.observer;
 w.author.gold=159;assert(!check('WJ_ty_lobby_gold_valid',w));w.author.gold=160;assert(check('WJ_ty_lobby_gold_valid',w));
 w.author.prestige=169;assert(!check('WJ_ty_lobby_prestige_valid',w));w.author.prestige=170;assert(check('WJ_ty_lobby_prestige_valid',w));
}
const loc=read('localization/simp_chinese/WJ_ty_official_matters_l_simp_chinese.yml');assert(loc.startsWith('\ufeffl_simp_chinese:'));assert(!loc.startsWith('\ufeff\ufeff'));assert(loc.includes("SCOPE.sC('wj_ty_target')"));assert(loc.includes('WJ_GetLinkedUIName'));
assert(!read('common/scripted_effects/WJ_ty_official_matters_effects.txt').includes('WJ_maocai_interaction_accept_effect'));
console.log('PASS: official restoration/recommendation production entry, qualifications, native road grant, filing fees/CD, proxy/self rewards, refusal, revalidation, notices and explicit AI dispatch. Engine rendering and natural AI timing NOT_RUN.');

// TY06 production path; native merit resource floors below are explicit fixture assumptions.
function censure(tier=1){const w=world();w.author.vars.wj_ty_topic=12;w.author.vars.wj_ty_tier=tier;w.target.modifiers=['WJ_ty_merit_3'];w.target.vars.wj_ty_merit_cooldown=1;return w;}
for(const tier of [1,2,3]){
 const w=censure(tier),amount=[2000,5000,10000][tier-1];assert(check('WJ_ty_draft_valid',w));
 assert.equal(r.resolve('WJ_ty_threshold',w.author,w.scopes),[400,600,700][tier-1]);
 run('WJ_ty_commit',w);assert.equal(w.target.merit,20000-amount);assert.deepEqual(w.target.modifiers,['WJ_ty_merit_3'],'no ceiling reduction');
 assert.equal(w.target.vars.wj_ty_censure_cooldown,1);assert.equal(w.target.vars.wj_ty_merit_cooldown,1,'reward CD stays independent');
 assert.equal(w.target.opinions[0].target,w.emperor);assert.equal(w.target.opinions[0].value,[-20,-25,-30][tier-1]);
 assert.equal(w.author.gold,100);assert.equal(w.author.prestige,100);assert(!w.target.titles);assert(!w.target.traits.length);
 assert.equal(w.observer.messages[0].censureTier,tier);assert.equal(w.observer.messages[0].meritLost,amount);
 assert.equal(w.observer.messages[0].result,'granted');assert(!w.outsider.messages);
 run('WJ_ty_commit',w);assert.equal(w.target.merit,20000-amount);assert.equal(w.observer.messages.length,1);
}
for(const mutate of [w=>w.author.vars.wj_ty_memorial=1,w=>w.target.merit=0,w=>w.target.is_alive=false,w=>w.target.top_liege=w.outsider,w=>w.author.vars.wj_ty_target=w.emperor,w=>w.target.vars.wj_ty_censure_cooldown=1,w=>w.author.current=false]){
 const w=censure();mutate(w);assert(!check('WJ_ty_draft_valid',w));run('WJ_ty_commit',w);assert(!w.observer.messages);assert.equal(w.author.gold,100);
}
for(const mode of ['manager','score','native']){
 const w=censure();if(mode==='manager')w.author.manager=false;if(mode==='score')w.author.score=399;if(mode==='native')w.target.failMerit=true;
 run('WJ_ty_censure_submit',w);assert.equal(w.target.merit,20000);assert(!w.target.vars.wj_ty_censure_cooldown);assert(!w.target.opinions);
 assert.equal(w.observer.messages[0].result,{manager:'manager_refused',score:'refused',native:'incomplete'}[mode]);
}
{const w=censure();w.target.merit=500;w.target.meritFloor=0;run('WJ_ty_commit',w);assert.equal(w.target.merit,0);assert.equal(w.observer.messages[0].meritLost,500,'report actual engine deduction, not requested maximum');}
{const w=censure();r.execute(one(guis.WJ_ty_gui_censure,'effect').children,w.author,w.scopes);assert.equal(w.author.vars.wj_ty_tier,0);assert.equal(w.author.vars.wj_ty_target,w.target);assert(!check('WJ_ty_draft_valid',w),'parent stays unconfirmed until a tier is selected');}
{const w=censure();w.author.vars.wj_ty_topic=8;w.author.vars.wj_ty_target=w.emperor;r.execute(one(guis.WJ_ty_gui_censure_1,'effect').children,w.author,w.scopes);assert.equal(w.author.vars.wj_ty_topic,8);assert.equal(w.author.vars.wj_ty_target,w.emperor,'invalid selected person is never silently discarded');}
{const w=censure();w.author.vars.wj_ty_topic=8;delete w.author.vars.wj_ty_target;r.execute(one(guis.WJ_ty_gui_censure_1,'effect').children,w.author,w.scopes);assert.equal(w.author.vars.wj_ty_topic,12);assert(!w.author.vars.wj_ty_target);}
for(const [rival,poor,vengeful,tier]of [[true,false,false,1],[false,true,false,1],[true,true,false,2],[true,true,true,3]]){
 const w=censure();w.author.is_ai=true;w.author.portfolio=5;w.author.vars.wj_ty_new_ai=1;w.emperor.vassals=[w.target];
 if(rival)w.target.rivals=[w.author];if(poor){w.target.vars.wj_kaoke_last_date=900;w.target.vars.wj_kaoke_last_grade=1;}if(vengeful)w.author.traits=['vengeful'];
 run('WJ_ty_censure_ai_consider',w);assert(!w.observer.messages);docket.hear(r,w.author,w.scopes);assert.equal(w.observer.messages[0].censureTier,tier);assert(w.author.lobbyAttempts>0);assert(w.author.closed>0);
}
{const w=censure();w.author.is_ai=true;w.author.portfolio=3;w.author.vars.wj_ty_new_ai=1;w.target.rivals=[w.author];w.emperor.vassals=[w.target];run('WJ_ty_censure_ai_consider',w);assert(!w.observer.messages);}
for(const [date,grade]of [[600,1],[900,2],[900,undefined]]){
 const w=censure();w.author.is_ai=true;w.author.portfolio=5;w.author.vars.wj_ty_new_ai=1;w.emperor.vassals=[w.target];
 w.target.vars.wj_kaoke_last_date=date;if(grade!==undefined)w.target.vars.wj_kaoke_last_grade=grade;
 run('WJ_ty_censure_ai_consider',w);assert(!w.observer.messages,'old or non-failed examinations are not fabricated grounds for censure');assert.equal(w.target.merit,20000);
}
assert(loc.includes("TopScope.GetValue('wj_ty_censure_lost')"));assert(!loc.includes('SCOPE.GetValue('));
console.log('PASS: censure three native merit deductions/thresholds, unchanged ceilings, independent successful CD, no task fee/public entry, refusal/failure, actual deduction notices, stale targets and bounded portfolio AI tiers. Native merit floors and rendering remain engine checks.');
