'use strict';
// Production GUI action guards and existing swap/refresh code; not a CK3 renderer.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const defs=f=>byName(parse(read(f)));
const effects=defs('common/scripted_effects/WJ_mufu_effects.txt'),triggers={...defs('common/scripted_triggers/WJ_mufu_triggers.txt'), ...defs('common/scripted_triggers/WJ_ty_official_matters_triggers.txt')};
const values=defs('common/script_values/WJ_mufu_values.txt'),guis=defs('common/scripted_guis/WJ_mufu_scripted_guis.txt');
let r;
const flag=(key)=>(c,s,n)=>!!c[key]===(n.value==='yes');
r=runner({effects,triggers,values,primitives:{
 WJ_has_kaifu_privilege_trigger:flag('kaifu'),tgp_is_any_minister:flag('minister'),WJ_contract_local_official_trigger:flag('localOfficial'),
 vassal_contract_has_flag:(c,s,n)=>(c.contracts||[]).includes(n.value),
 has_character_modifier:(c,s,n)=>!!c.modifiers?.has(n.value),
 custom_description:(c,s,n,p)=>r.check(n.children.filter(x=>x.key!=='text'),c,s,p),
 is_ai:flag('is_ai'),
},onEffect(n,c,s){
 if(n.key==='WJ_mufu_refresh_up'){r.run('WJ_mufu_refresh_one',c,s);return true;}
 if(n.key==='add_character_modifier'){c.modifiers.add(one(n,'modifier').value);return true;}
 if(n.key==='remove_character_modifier'){c.modifiers.delete(n.value);return true;}
 // Native private-gold effect; numeric value/multiply is evaluated from production ScriptValue.
 if(n.key==='add_gold'){c.gold=(c.gold||0)+r.number(n,c,s);return true;}
 return false;
}});
// A hidden card or observer HUD may evaluate before a character is bound.
for(const key of ['WJ_mufu_member_salary','WJ_mufu_salary_total','WJ_mufu_salary_receipt'])
 assert.equal(r.number(values[key],null,{}),0,'empty payroll scope: '+key);
function fixture(){
 const realm={},owner={vars:{},modifiers:new Set(),is_alive:true,is_pool_guest:false,highest_held_title_tier:4,top_liege:realm,kaifu:true,minister:true,contracts:['celestial_minister_obligation']};
 owner.vars.wj_mufu_view=owner;
 const people=Array.from({length:5},(_,i)=>{
  const member={vars:{wj_mufu_owner:owner,wj_mufu_slot:i+1,wj_mufu_join_date:365,wj_mufu_join_lock:1},is_alive:true,is_pool_guest:false,highest_held_title_tier:2,top_liege:realm,
   stewardship:5+i,diplomacy:10+i,intrigue:15+i,martial:20+i,learning:25+i};
  for(let j=1;j<=5;j++)Object.defineProperty(member,'WJ_mufu_contribution_'+j,{get:()=>r.number(values['WJ_mufu_contribution_'+j],member)});
  Object.defineProperty(member,'WJ_mufu_member_salary',{get:()=>r.number(values.WJ_mufu_member_salary,member,{root:member})});
  owner.vars['wj_mufu_slot_'+(i+1)]=member;return member;
 });
 r.run('WJ_mufu_refresh_one',owner,{root:owner});return {owner,people};
}
function can(id,owner,target){return r.check(one(guis[id],'is_valid').children,owner,{root:owner,target});}
function invoke(id,owner,target){r.execute(one(guis[id],'effect').children,owner,{root:owner,target});}
const near=(a,b)=>assert(Math.abs(a-b)<1e-9,`${a} != ${b}`);
// Test every source/destination, occupied swaps and empty transfers, without any picker variable.
for(let from=1;from<=5;from++)for(let dest=1;dest<=5;dest++)for(const vacant of [false,true]){
 const {owner,people}=fixture(),target=people[from-1],other=people[dest-1];
 if(vacant&&dest!==from){delete owner.vars['wj_mufu_slot_'+dest];delete other.vars.wj_mufu_owner;delete other.vars.wj_mufu_slot;}
 invoke('WJ_mufu_menu_open',owner,target);
 assert.equal(owner.vars.wj_mufu_menu_target,target);assert.equal(owner.vars.wj_mufu_menu_slot,from);
 assert(r.check(one(guis.WJ_mufu_menu_visible,'is_shown').children,owner,{root:owner}));
 for(let j=1;j<=5;j++)assert(r.check(one(guis['WJ_mufu_assign_'+j],'is_shown').children,owner,{root:owner,target}),'all five rows remain shown');
 const id='WJ_mufu_assign_'+dest;
 assert.equal(can(id,owner,target),from!==dest,'current role remains grey');
 invoke(id,owner,target);
 if(from===dest){assert.equal(owner.vars['wj_mufu_slot_'+from],target);continue;}
 assert.equal(owner.vars['wj_mufu_slot_'+dest],target);assert.equal(target.vars.wj_mufu_slot,dest);
 if(vacant)assert(!owner.vars['wj_mufu_slot_'+from]);
 else {assert.equal(owner.vars['wj_mufu_slot_'+from],other);assert.equal(other.vars.wj_mufu_slot,from);}
 assert.equal(target.vars.wj_mufu_join_date,365);assert.equal(target.vars.wj_mufu_join_lock,1);
 assert(!owner.vars.wj_mufu_menu_target);assert(!owner.vars.wj_mufu_menu_slot);
 assert.equal(r.number(values.WJ_mufu_staff_count,owner,{root:owner}),vacant?4:5);
 const expected=Array.from({length:5},(_,i)=>owner.vars['wj_mufu_slot_'+(i+1)]).reduce((sum,p)=>sum+(p?p.WJ_mufu_member_salary:0),0);
 near(r.number(values.WJ_mufu_salary_total,owner,{root:owner}),expected);
 assert.equal(owner.vars['wj_mufu_bonus_'+dest],r.number(values['WJ_mufu_contribution_'+dest],target));
 assert.equal(r.number(values.WJ_mufu_member_years,target,{current_date:365*4}),3);
}
// Reject stale and unauthorized calls again at execution, even after a menu was opened.
for(const corrupt of [
 w=>{w.owner.vars.wj_mufu_view={};},w=>{w.owner.kaifu=false;},w=>{w.people[0].is_alive=false;},
 w=>{w.people[0].vars.wj_mufu_owner={is_alive:false};},w=>{w.people[1].vars.wj_mufu_owner={is_alive:false};},
]){
 const w=fixture();invoke('WJ_mufu_menu_open',w.owner,w.people[0]);corrupt(w);
 assert(!can('WJ_mufu_assign_2',w.owner,w.people[0]));invoke('WJ_mufu_assign_2',w.owner,w.people[0]);
 assert.equal(w.owner.vars.wj_mufu_slot_1,w.people[0]);assert.equal(w.owner.vars.wj_mufu_slot_2,w.people[1]);
}
{
 const w=fixture(),observer={...w.owner,vars:{wj_mufu_view:w.owner}};
 assert(!can('WJ_mufu_menu_open',observer,w.people[0]));invoke('WJ_mufu_menu_open',observer,w.people[0]);assert(!observer.vars.wj_mufu_menu_target);
 invoke('WJ_mufu_menu_open',w.owner,w.people[0]);invoke('WJ_mufu_menu_close',w.owner);assert(!w.owner.vars.wj_mufu_menu_target);
}
{
 const w=fixture();invoke('WJ_mufu_menu_open',w.owner,w.people[0]);invoke('WJ_mufu_dismiss',w.owner,w.people[0]);
 assert.equal(w.owner.vars.wj_mufu_confirm_target,w.people[0]);assert.equal(w.owner.vars.wj_mufu_confirm_kind,2);
 assert(!w.owner.vars.wj_mufu_menu_target);assert.equal(w.owner.vars.wj_mufu_slot_1,w.people[0],'dismiss still waits for native confirmation');
 invoke('WJ_mufu_close',w.owner);for(const k of ['wj_mufu_view','wj_mufu_menu_target','wj_mufu_menu_slot','wj_mufu_confirm_target','wj_mufu_confirm_kind'])assert(!(k in w.owner.vars));
 assert.equal(w.owner.vars.wj_mufu_slot_1,w.people[0],'closing must never remove membership');
 const member=w.people[0];member.vars.wj_mufu_view=w.owner;
 assert(can('WJ_mufu_menu_open',member,member),'locked member can see their own disabled leave action');
 assert(!can('WJ_mufu_menu_open',member,w.people[1]),'member cannot open another member’s card menu');
 invoke('WJ_mufu_menu_open',member,member);
 assert(r.check(one(guis.WJ_mufu_menu_visible,'is_shown').children,member,{root:member}));
 assert(!can('WJ_mufu_assign_2',member,member),'self menu grants no management authority');
 assert(!can('WJ_mufu_dismiss',member,w.people[1]));
 assert(!can('WJ_mufu_resign',member));delete member.vars.wj_mufu_join_lock;assert(can('WJ_mufu_resign',member));
 invoke('WJ_mufu_resign',member);assert.equal(member.vars.wj_mufu_confirm_target,member);assert.equal(member.vars.wj_mufu_confirm_kind,1);
 assert(!member.vars.wj_mufu_menu_target,'leave action closes menu and opens original confirmation');
}
// Approved geometry, native shared portrait types and the user's two final corrections.
if(process.argv.includes('--payroll-only')) { console.log('PASS empty payroll, occupied/stale slots, salary totals and modifier refresh. Native HUD timing NOT_RUN.'); process.exit(0); }
const raw=read('gui/WJ_mufu_window.gui'),shared=read('gui/WJ_military_people.gui')+'\n'+read('gui/shared/lists.gui');
const normalize=s=>s.replace(/\btypes\s+\w+\s*\{/g,'types = {').replace(/\btype\s+(\w+)\s*=\s*\w+\s*\{/g,'$1 = {').replace(/\b(blockoverride|block)\s+"([^"]+)"\s*\{/g,'$1_$2 = {');
const ast=parse(normalize(raw)),walk=n=>[n,...(n.children||[]).flatMap(walk)],nodes=walk(ast);
const value=(n,key)=>n.children?.find(c=>c.key===key)?.value;
const named=name=>{const found=nodes.filter(n=>value(n,'name')===`"${name}"`);assert.equal(found.length,1,name);return found[0];};
const xy=(n,key)=>one(n,key).children.map(c=>+c.key);
assert.deepEqual(xy(named('hd_mufu_canvas'),'size'),[1540,940]);
assert(raw.includes('mufu_courtyard.png'));assert(!raw.includes('wj_military_people_frame_v1.png'));assert.equal(nodes.filter(n=>n.key==='scrollbox').length,1,'only benefit rows use the scrollbox');
// Rubbing courtyard: owner in the hall, slot 2 (Zhangshi) beside it, 3/4 west column, 1/5 east column.
const seats={1:[887,312],2:[887,150],3:[406,312],4:[406,474],5:[887,474]};
for(let i=1;i<=5;i++){
 const seat=named('WJ_mufu_seat_'+i);assert.deepEqual(xy(seat,'position'),seats[i]);assert(value(seat,'datacontext').includes('wj_mufu_slot_'+i));
 assert(value(one(seat,'blockoverride_seat_pick'),'onclick').includes("WJ_mufu_pick_"+i+"'"),'seat selects its own slot');
 assert(value(one(seat,'blockoverride_seat_selected'),'visible').includes("'(CFixedPoint)"+i+"'"));
 const card=named('WJ_mufu_card_'+i);assert(value(card,'datacontext').includes('wj_mufu_slot_'+i));
 assert(value(card,'visible').includes("'(CFixedPoint)"+i+"'"),'centre card follows the selected seat');
}
const owner=named('WJ_mufu_owner');assert(value(owner,'visible').includes("'(CFixedPoint)0'")&&value(owner,'visible').includes('IsSet'),'owner card is the default');
assert.deepEqual(xy(named('WJ_mufu_owner_seat'),'position'),[619,125]);
assert(!raw.slice(raw.indexOf('WJ_mufu_owner_seat'),raw.indexOf('WJ_mufu_owner_plaque')).includes('ToggleFiltered'),'owner seat opens no management menu');
const types=ast.children.find(n=>n.key==='types');
assert.deepEqual(xy(one(types,'hd_mufu_person_detail'),'size'),[308,330],'vertical centre card fits between the columns');
assert.deepEqual(xy(named('WJ_mufu_detail_panel'),'position'),[569,302]);
assert(raw.includes('Character.GetFullNameNoTooltip'),'use native ledger character name');
assert(!raw.includes('Trait.IsPersonality')&&!raw.includes('WJ_mufu_house')&&!raw.includes('LedgerCharacterItem.'),'personality and house rows removed by request');
assert(value(named('WJ_mufu_direct_liege'),'name'));assert(raw.includes('portrait_button_template_onrightclick')&&raw.includes('DefaultOnCharacterClick(Character.GetID)'),'right click opens the character');
assert(!raw.includes('Character.GetTopLiege'),'only direct lieges');
assert(!raw.includes('WJ_mufu_courtyard_picker')&&!raw.includes('WJ_inner_vacant')&&!raw.includes('/plus.dds'));
assert.equal(value(named('WJ_mufu_identity'),'scissor'),'yes');
assert.equal(value(named('WJ_mufu_contract'),'scissor'),'yes');
const nameRow=named('WJ_mufu_native_name'),houseRow=named('WJ_mufu_house'),summary=one(types,'hd_mufu_role_summary');
const [houseX]=xy(houseRow,'position'),[houseContentsInset]=xy(one(houseRow,'widget'),'position');
assert.equal(xy(nameRow,'position')[0],houseX+houseContentsInset,'name and house icon share a left inset');
assert.equal(xy(nameRow,'position')[1],40,'name stays inside its band');
const [effectsX,effectsY]=xy(summary,'position'),[effectsWidth]=xy(summary,'size');
assert.equal(effectsX+effectsWidth,512,'benefits align with the right edge of the identity bands');
assert.equal(effectsY,xy(named('WJ_mufu_direct_liege'),'position')[1],'liege and benefits share a top edge');
assert.equal(xy(named('WJ_mufu_current_benefits'),'position')[0],xy(one(summary,'divider_light'),'position')[0],'benefits and pay divider share an inset');
assert(raw.includes("GetScriptValueBreakdown('WJ_mufu_salary_total')"));
assert(!/WJ_mufu_effects_[1-5].*BuildTooltip/.test(raw),'no grant messages as benefit rows');
{
 const {owner,people}=fixture(),sources=[];
 const payRunner=runner({effects,triggers,values,primitives:{
  WJ_has_kaifu_privilege_trigger:flag('kaifu'),tgp_is_any_minister:flag('minister'),WJ_contract_local_official_trigger:flag('localOfficial'),
  custom_description:(c,s,n,p)=>r.check(n.children.filter(x=>x.key!=='text'),c,s,p),
  vassal_contract_has_flag:(c,s,n)=>(c.contracts||[]).includes(n.value),
 },onValueSource(name,value){if(name.startsWith('WJ_mufu_salary_source_'))sources.push([name,value]);}});
 const expected=people.map((member,i)=>['WJ_mufu_salary_source_'+(i+1),member.WJ_mufu_member_salary]);
 near(payRunner.number(values.WJ_mufu_salary_total,owner,{root:owner}),expected.reduce((total,[,pay])=>total+pay,0));
 assert.deepEqual(sources,expected);
 delete owner.vars.wj_mufu_slot_1;
 assert.equal(r.number(values.WJ_mufu_display_tax,owner,{root:owner}),0,'empty seat has no effect');
 for(const [slot,id] of [[3,'scheme_days'],[4,'maa_cost']]){
  const modifier=r.number(values['WJ_mufu_'+id+'_per_contribution'],owner);
  assert(modifier<0,'reduces the underlying duration or maintenance');
  near(r.number(values['WJ_mufu_display_'+id],owner,{root:owner}),-people[slot-1]['WJ_mufu_contribution_'+slot]*modifier);
 }
}
assert(!raw.includes('WJ_mufu_room_drawer')&&!raw.includes('WJ_mufu_building_')&&!raw.includes('wj_mufu_room'),'rooms removed');
assert(raw.includes('mufu_zhuhu.png')&&!raw.includes('mufu_zhuhu_mask.png'),'zhuhu swaps the whole sheet');
assert(!guis.WJ_mufu_room_main&&!guis.WJ_mufu_room_close);
for(let i=0;i<=5;i++){
 const w=fixture();invoke('WJ_mufu_pick_'+i,w.owner);assert.equal(w.owner.vars.wj_mufu_pick,i);
 const observer={vars:{wj_mufu_view:w.owner}};invoke('WJ_mufu_pick_'+i,observer);assert.equal(observer.vars.wj_mufu_pick,i,'observer may inspect');
 invoke('WJ_mufu_close',observer);assert(!('wj_mufu_pick' in observer.vars)&&!observer.vars.wj_mufu_view);
}
{
 const w=fixture();w.owner.gold=200;
 const gate=()=>r.check(one(guis.WJ_mufu_zhuhu_entitled,'is_shown').children,w.owner,{root:w.owner});
 const refresh=()=>r.run('WJ_mufu_refresh_zhuhu',w.owner,{root:w.owner});
 assert(!gate());refresh();assert(!w.owner.modifiers.has('WJ_mufu_zhuhu_modifier'));
 w.owner.flags=['wj_ty_nine_received'];refresh();refresh();
 assert(gate());assert(w.owner.modifiers.has('WJ_mufu_zhuhu_modifier'));assert.equal(w.owner.gold,200);
 w.owner.kaifu=false;refresh();assert(w.owner.modifiers.has('WJ_mufu_zhuhu_modifier'),'grant belongs to the recipient');
 w.owner.flags=[];refresh();assert(!gate());assert(!w.owner.modifiers.has('WJ_mufu_zhuhu_modifier'));
 assert(!guis.WJ_mufu_zhuhu_purchase&&!guis.WJ_mufu_zhuhu_toggle);
}
assert(!raw.includes('name = "WJ_mufu_role_menu"'),'custom popup removed');
assert(raw.includes("ToggleFilteredCharacterInteractionMenu(Character.Self, 'wj_mufu_management')"));
assert(raw.includes('WJ_mufu_confirmation'),'destructive actions retain confirmation');
assert(raw.includes('type hd_mufu_role_summary = widget'));
assert(raw.includes("GetScriptValueBreakdown('WJ_mufu_member_salary')"));
// Exercise the actual native interaction path as well as the old GUI path above.
const menuGui=read('gui/interaction_templates.gui');
const mufuItemFilter=menuGui.split(/\r?\n/).find(line=>line.includes("GetCharacterInteraction('WJ_mufu_move_1_interaction')"));
assert(mufuItemFilter.includes("IsInteractionMenuOpenForCharacterWithFilter(CharacterInteractionMenuWindow.GetCharacter, 'wj_mufu_management')"));
for(const suffix of ['move_1','move_2','move_3','move_4','move_5','dismiss','resign']){
 assert(mufuItemFilter.includes("GetCharacterInteraction('WJ_mufu_"+suffix+"_interaction')"),'ordinary favorites cannot expose '+suffix);
}
const menuCategoryFilter=menuGui.split(/\r?\n/).find(line=>line.includes('InteractionCategoryItem.IsVisible'));
assert(menuCategoryFilter.includes('Not(IsDataModelEmpty(InteractionCategoryItem.GetInteractions))'));
assert(menuCategoryFilter.includes('Not(CharacterInteractionMenuWindow.IsFiltered)'));
assert(!menuGui.includes('interaction_category_wj_mufu_management'),'no synthetic category exposed to engine/debug fallback');
const interactions=defs('common/character_interactions/WJ_mufu_management_interactions.txt');
for(const interaction of Object.values(interactions)){
 assert.equal(value(interaction,'category'),'interaction_category_vassal');
 assert(one(interaction,'filter_tags').children.some(n=>n.key==='wj_mufu_management'));
}
assert.equal(value(named('WJ_mufu_window'),'layer'),'middle','native menu opens above the estate window');
const mods=defs('common/modifiers/WJ_mufu_modifiers.txt');
const coefficients=[
 ['domain_tax_mult','tax'],['monthly_prestige','prestige'],['hostile_scheme_phase_duration_add','scheme_days'],
 ['men_at_arms_maintenance','maa_cost'],['monthly_lifestyle_xp_gain_mult','lifestyle'],
];
for(const [index,[key,valueId]] of coefficients.entries()){
 const applied=one(mods['WJ_mufu_'+(index+1)+'_dynamic'],key).value;
 assert.equal(Number(applied),r.number(values['WJ_mufu_'+valueId+'_per_contribution'],{}),'literal modifier matches displayed coefficient');
}
assert.equal(Number(one(mods.WJ_mufu_zhuhu_modifier,'monthly_prestige').value),0.25);
assert.equal(Number(one(mods.WJ_mufu_zhuhu_modifier,'monthly_dynasty_prestige').value),0.1);

function nativeValid(id,actor,recipient){return r.check(one(interactions[id],'is_valid_showing_failures_only').children,actor,{actor,recipient});}
function nativeInvoke(id,actor,recipient){r.execute(one(interactions[id],'on_accept').children,actor,{actor,recipient});}
for(let from=1;from<=5;from++)for(let dest=1;dest<=5;dest++)for(const vacant of [false,true]){
 const w=fixture(),target=w.people[from-1],other=w.people[dest-1],id='WJ_mufu_move_'+dest+'_interaction';
 if(vacant&&from!==dest){delete w.owner.vars['wj_mufu_slot_'+dest];delete other.vars.wj_mufu_owner;delete other.vars.wj_mufu_slot;}
 const joined=target.vars.wj_mufu_join_date,locked=target.vars.wj_mufu_join_lock;
 assert(r.check(one(interactions[id],'is_shown').children,w.owner,{actor:w.owner,recipient:target}),'menu can discover occupied-seat actions without ROOT');
 assert.equal(nativeValid(id,w.owner,target),from!==dest,'current role disabled by shared guard');
 nativeInvoke(id,w.owner,target);
 assert.equal(target.vars.wj_mufu_slot,dest);assert.equal(target.vars.wj_mufu_join_date,joined);assert.equal(target.vars.wj_mufu_join_lock,locked);
 if(from!==dest){assert.equal(w.owner.vars['wj_mufu_slot_'+dest],target);if(!vacant)assert.equal(other.vars.wj_mufu_slot,from);else assert(!w.owner.vars['wj_mufu_slot_'+from]);}
}
{
 const w=fixture(),person=w.people[0],observer={vars:{wj_mufu_view:w.owner}};
 assert(!nativeValid('WJ_mufu_move_2_interaction',observer,person));
 nativeInvoke('WJ_mufu_move_2_interaction',observer,person);assert.equal(person.vars.wj_mufu_slot,1);
 nativeInvoke('WJ_mufu_dismiss_interaction',w.owner,person);assert.equal(w.owner.vars.wj_mufu_confirm_target,person);assert.equal(w.owner.vars.wj_mufu_slot_1,person,'native action still waits for leave confirmation');
 assert(!nativeValid('WJ_mufu_resign_interaction',person,person),'three-year self leave lock retained');
 person.vars.wj_mufu_view=w.owner;delete person.vars.wj_mufu_join_lock;
 assert(nativeValid('WJ_mufu_resign_interaction',person,person));nativeInvoke('WJ_mufu_resign_interaction',person,person);assert.equal(person.vars.wj_mufu_confirm_target,person);
}
for(let i=1;i<=5;i++)assert.equal(one(interactions['WJ_mufu_move_'+i+'_interaction'],'icon').value,'WJ_mufu_role_'+i);
assert(!/\[(?:CourtPosition|AppointCourtPositionView|GuiCouncilPosition)\./.test(raw),'no native appointment/council controller');
assert(!/WJ_mufu_passive_|WJ_mufu_card_bonus_|staff_vacant_salary|staff_vacant_bonus/.test(raw),'no static benefit/pay text in vacant seats');
const vacancy=named('WJ_mufu_vacant');assert(!walk(vacancy).some(n=>(value(n,'text')||'').includes('salary')));
for(let i=1;i<=5;i++)assert(!new RegExp("GetScriptedGui\\('WJ_mufu_effects_"+i+"'\\)\\.Execute").test(raw+read('gui/WJ_mufu_recruit_ui.gui')),'effect providers are tooltip-only');
const blocks=new Set([...shared.matchAll(/\bblock\s+"([^"\r\n]+)"/g),...raw.matchAll(/\bblock\s+"([^"\r\n]+)"/g)].map(m=>m[1]));
for(const [,block]of raw.matchAll(/\bblockoverride\s+"([^"\r\n]+)"/g))assert(blocks.has(block)||['header_text','button_close','bg_margins','scrollbox_content','scrollbox_margins','scrollbox_background','scrollbox_background_fade','portrait_button_template_onclick','portrait_button_template_onrightclick','wj_mt_age_value_style','icon_size','dread_logic','opinion_text','ott_heading_text','ott_opinion_value_text','ott_opinion_breakdown_text'].includes(block),'unknown override '+block);
const native=process.env.CK3_NATIVE||'E:/SteamLibrary/steamapps/common/Crusader Kings III/game';
for(const [,asset]of raw.matchAll(/texture\s*=\s*"([^"\r\n]+)"/g))assert(fs.existsSync(path.resolve(__dirname,'..',asset))||fs.existsSync(path.join(native,asset)),'missing asset '+asset);
const loc=read('localization/simp_chinese/gui/WJ_recruit_support_l_simp_chinese.yml');
assert(loc.includes("Character.Custom('WJ_NameBasicOffice')] · [Character.GetFirstNameNoTooltip]"),'reuse actual basic-office name, never military rank or full name');
{
 const contractLoc=defs('common/customizable_localization/WJ_mufu_custom_loc.txt').WJ_mufu_contract_kind;
 const contractRunner=runner({primitives:{
  tgp_has_minister_title:flag('minister'),
  vassal_contract_has_flag:(c,s,n)=>c.contracts.includes(n.value),
  'vassal_contract_obligation_level:celestial_ministry_obligations':(c,s,n)=>c.ministry===Number(n.value),
  'vassal_contract_obligation_level:celestial_provinces':(c,s,n)=>c.province===Number(n.value),
  WJ_contract_local_title_trigger:flag('localOfficial'),
 }});
 const contractFor=c=>value(contractLoc.children.filter(n=>n.key==='text').find(branch=>{
  const trigger=branch.children.find(n=>n.key==='trigger');
  return !trigger||contractRunner.check(trigger.children,c);
 }),'localization_key');
 const local={governmentFlags:['government_is_celestial'],is_independent_ruler:false,is_landed:true,titles:[{localOfficial:true}],ministry:0,province:0,contracts:['celestial_minister_obligation']};
 assert.equal(contractFor(local),'WJ_mufu_contract_province_standard','default ministry flag is not actual ministry');
 assert.equal(contractFor({...local,ministry:2}),'WJ_mufu_contract_province_standard','stale ministry level on a local official');
 assert.equal(contractFor({...local,contracts:[...local.contracts,'celestial_province_military']}),'WJ_mufu_contract_province_military');
 assert.equal(contractFor({...local,contracts:[...local.contracts,'WJ_celestial_province_sili']}),'WJ_mufu_contract_sili');
 assert.equal(contractFor({...local,minister:true,ministry:1}),'WJ_mufu_contract_minister');
 assert.equal(contractFor({...local,minister:true,ministry:2}),'WJ_mufu_contract_grand_marshal');
 assert.equal(contractFor({...local,is_landed:false}),'WJ_mufu_contract_group');
 assert(loc.includes("GetObligationNameShort('celestial_minister_civil')"));
 assert(loc.includes("GetObligationNameShort('celestial_minister_military')"));
 assert(!loc.includes("Concept('vassal_contract'"),'no generic contract concept in labels');
 for(const kind of ['standard','military']){
  assert(loc.includes("GetSubjectContractType('celestial_provinces').GetObligationName('celestial_province_"+kind+"')"));
  assert(!loc.includes('WJ_mufu_contract_province_'+kind+'_tt'),'native obligation links must open in one hover');
 }
}
for(let i=1;i<=5;i++)assert(loc.includes(' WJ_mufu_skill_detail_'+i+':'),'skill tooltip key '+i);
const registration=read('gui/scripted_widgets/WJ_mufu_widgets.txt');assert.equal(registration.split('= WJ_mufu_window').length-1,1);
console.log('PASS mufu_window: 50 legacy and 50 native direct-move states, invalid/foreign/stale rejection, native slot/dynamic salary/tenure chain and independent skill/pay summary, six-seat rubbing courtyard with centre detail selection, whole-sheet Zhuhu swap and lifecycle, native filtered five-move menu plus dismiss/resign, fixed identity/house/contract columns, per-member direct liege, cleared vacancy route, and exact per-seat payroll breakdown. Engine NOT_RUN.');
