'use strict';
// Run with node tests/district_map.cjs. The fixture supplies CK3's list and
// situation primitives. Assignment, validation and lifetime come from the mod.
const assert = require('node:assert/strict');
const {read,parse,one,byName,runner} = require('./helpers/ck3_effect_harness');
const guiTree = s=>parse(s.replace(/\btypes\s+\w+\s*\{/g,'types = {').replace(/\btype\s+(\w+)\s*=\s*\w+\s*\{/g,'$1 = {').replace(/\b(blockoverride|block)\s+"([^"]+)"\s*\{/g,'$1_$2 = {'));
const defs = p => byName(parse(read('common/'+p+'.txt')));
const effects = defs('scripted_effects/WJ_district_ui_effects');
const triggers = defs('scripted_triggers/WJ_district_triggers');
const gui = defs('scripted_guis/WJ_district_guis');
const militaryGui = defs('scripted_guis/WJ_ty_military_matters_guis');
const militaryTriggers = defs('scripted_triggers/WJ_ty_military_matters_triggers');
for (const k of ['WJ_ty_pinned_military_allowed','WJ_ty_dd_candidate_for','WJ_ty_dd_page_dissolve_allowed']) triggers[k]=militaryTriggers[k];
triggers.WJ_dd_rename_valid=defs('scripted_triggers/WJ_district_expansion_triggers').WJ_dd_rename_valid;
const militaryEffects=defs('scripted_effects/WJ_ty_military_matters_effects');
for(const key of ['WJ_ty_dd_redirect','WJ_ty_military_prepare'])effects[key]=militaryEffects[key];
const atlas = defs('situation/situations/WJ_dd_atlas').wj_dd_atlas;
const val = (node,key) => one(node,key).value;
const slots = one(atlas,'sub_regions').children;
const windowName = val(atlas,'gui_window_name');
const win = read('gui/'+windowName+'.gui');
const entry = read('gui/WJ_district_military.gui');
const loc = read('localization/simp_chinese/mechanisms/WJ_military_and_districts_l_simp_chinese.yml');
assert.equal(val(atlas,'map_mode'),'sub_regions');
assert.equal(val(atlas,'is_unique'),'no');
assert.equal(val(one(one(atlas,'participant_groups'),'wj_dd_atlas_none'),'auto_add_rulers'),'no');
assert(!/set_title_color|set_color_from_title|every_barony|every_realm_county/.test(read('common/scripted_effects/WJ_district_ui_effects.txt')));
const military=read('gui/window_military.gui');
assert(!entry.includes('WJ_dd_atlas_open')&&!military.includes("SetMapMode('title_troops')"));
assert(military.includes("GetScriptedGui('WJ_dd_ui_refresh').Execute"));
assert(military.includes("HasValue('wj_dd_tab', 'opening')")&&win.includes("Set('wj_dd_tab','open')"));
assert(military.includes("Var('wj_dd_atlas').IsSet") && military.includes("OpenGameViewData(GetPlayer.MakeScope.Var('wj_dd_atlas').Situation.GetWindowName, GetPlayer.MakeScope.Var('wj_dd_atlas').Situation.GetID)"));
assert(win.includes('name = "'+windowName+'"') && win.includes('SituationWindow.GetSituation'));
for (const key of ["SetMapMode('wj_dd_territory')","WJ_dd_military_page = {}","GetScriptedGui('WJ_dd_atlas_close').Execute","SituationWindow.Close","'realms'"])assert(win.includes(key),key);
for (const tab of ['owned_armies','title_troops','mercenary'])assert(win.includes("Set('wj_dd_return_tab', '"+tab+"')"));
assert(military.includes("MilitaryView.SetActiveTab(GetVariableSystem.Get('wj_dd_return_tab'))"));
assert(read('gui/window_situation_list.gui').includes("SituationItem.GetSituation.MakeScope.Var('wj_dd_atlas_owner').IsSet"));
const detail=read('gui/WJ_district_detail.gui');
const page=one(one(guiTree(entry),'types'),'WJ_dd_military_page');
const tree=guiTree(detail),body=one(one(tree,'types'),'WJ_dd_detail_body');
const walk=n=>[n,...(n.children||[]).flatMap(walk)];
const named=(id,base=body)=>walk(base).find(n=>n.children?.some(p=>p.key==='name'&&p.value==='"'+id+'"'));
const header=one(body,'header_pattern');
const nameBox=one(header,'blockoverride_header_text');
assert.equal(val(nameBox,'text'),'WJ_dd_ui_district_name');
assert(!walk(nameBox).some(n=>['onclick','onrightclick'].includes(n.key)));
// A flexible hbox distributed the controls over the title at runtime. Each now has its own anchor.
const headerRange=id=>{
 const button=named('district_header_'+id,header);
 const width=+one(button,'size').children[0].key;
 const x=+one(button,'position').children[0].key;
 const left=val(button,'parentanchor')==='top|right'?500-width+x:x;
 return [left,left+width];
};
const [go,pen,shade]=['goto','rename','color'].map(headerRange);
const titleHalf=Number(val(nameBox,'max_width'))/2;
assert(go[1]<250-titleHalf && pen[0]>250+titleHalf && pen[1]<shade[0] && shade[1]<462);
assert.equal(val(one(header,'blockoverride_button_close'),'margin_right'),'-11');
const paletteBox=named('wj_dd_color_palette');
assert.equal(paletteBox.children.filter(n=>n.key==='button_standard').length,8);
assert(entry.includes("Title.Custom('WJDDColor')")&&!entry.includes('map_sample'));
assert(!effects.WJ_dd_map_sample_fill_effect);
assert(read('common/scripted_effects/WJ_district_ui_effects.txt').includes('situation:wj_dd_map_sample ?= { end_situation = yes }'));
assert(entry.includes("Clear('wj_dd_color_picker')")&&detail.includes("on_start = \"[GetVariableSystem.Clear('wj_dd_color_picker')]\""));
const card=one(one(guiTree(entry),'types'),'WJ_dd_list_card');
assert(named('WJ_dd_list_card_open',card).children.some(n=>n.key==='onclick'&&n.value.includes("Clear('wj_dd_color_picker')")));
assert(win.includes("Clear('wj_dd_detail_open')"));
const visible=JSON.parse(val(one(tree,'window'),'visible')).slice(1,-1);
for(const [atlasOpen,militaryOpen,tab,requested,selected,expected] of [
 [true,false,true,true,true,true],[false,true,true,true,true,true],
 [false,true,false,true,true,false],[true,false,true,true,false,false],
 [false,false,false,true,true,false],[true,false,true,false,true,false]
]){
 const ctx={And:(a,b)=>a&&b,Or:(a,b)=>a||b,IsGameViewOpen:k=>k==='military'&&militaryOpen,
  GetVariableSystem:{Exists:k=>k==='wj_dd_tab'?tab:k==='wj_dd_detail_open'&&requested},
  GetPlayer:{IsValid:true,MakeScope:{Var:k=>({IsSet:k==='wj_dd_atlas'&&atlasOpen})}},
  GuiScope:{AddScope:()=>({End:{}})},GetScriptedGui:k=>({IsShown:()=>k==='WJ_dd_ui_detail_visible'&&selected})};
 assert.equal(require('node:vm').runInNewContext(visible,ctx),expected);
}
assert.equal(val(one(guiTree(win),'window'),'name'),'"'+windowName+'"');
// Only the district overlay may use district data. The independent realm gradient stays intact.
const fs=require('node:fs'),modeRoot='gfx/map/map_modes/';
const modes=fs.readdirSync(modeRoot).filter(f=>f.endsWith('.txt')).map(f=>read(modeRoot+f)).join('\n');
assert(!fs.existsSync(modeRoot+'map_modes.txt'));
const territory=read(modeRoot+'zz_wj_dd_territory.txt');
assert.equal(modes.split('wj_dd_territory = {').length,2);
assert(!/^(dynastic_cycle|situation|council_grow_settlements_task)\s*=/m.test(modes));
for(const f of fs.readdirSync(modeRoot).filter(f=>f.endsWith('.txt')&&f!=='zz_wj_dd_territory.txt')){
 const mode=read(modeRoot+f);
 assert(!/wj_dd_/i.test(mode),f+' must not depend on district state');
 if(/^realms\s*=/m.test(mode))assert(/^realms\s*=\s*\{\s*color_mode\s*=\s*selected_character_realms/m.test(mode));
}
assert(territory.includes('color_mode = situation')&&!/barony_description|@/.test(territory));
assert(territory.includes('small_map_names = duchies'));
assert(territory.includes('large_map_names = selected_character_realms'));
assert.deepEqual([...territory.matchAll(/zoom_step = (\d+)/g)].map(m=>+m[1]),[2,9,15,20,21]);
assert(!/WJ_dd_territory_/.test(loc)&&!win.includes('wj_dd_unanchored_labels'));
assert(!/wj_dd_(?:probe_|prev_|compare_maps|seat_card|seat_probe|capital_marker)/i.test(entry+win+loc));
if(fs.existsSync('gui/map_icon_layer.gui'))assert(!/wj_dd_/i.test(read('gui/map_icon_layer.gui')));
assert(detail.includes("GetList('wj_dd_members')") && detail.includes("WJ_dd_ui_state_seat"));
assert(!win.includes('ObjectsEqual(SituationWindow.GetSituation'));
assert(!win.includes('dynastic_cycle')&&win.includes("'realms', GetCurrentMapMode.GetKey"));
assert(read('gui/window_tgp_dynastic_cycle.gui').includes("SetMapMode( 'dynastic_cycle' )"));
assert(!detail.includes('flat_icons/edit_text.dds'));
assert(win.includes('wj_dd_atlas_dirty')&&win.includes("GetScriptedGui('WJ_dd_atlas_sync').Execute")&&win.includes("SetMapMode('situation')"));
assert(!(entry+detail).includes("OpenPlayerInteraction('wj_dd_dissolve_interaction')"));
assert(detail.includes("GetScriptedGui('WJ_ty_gui_dd_page_dissolve').Execute"));
assert(!/WJ_ty_gui_dd_[^']+'\)\.BuildTooltip/.test(entry+detail));
const feather=named('district_header_rename');
assert.equal(feather.key,'button_edit_text');
for(const [event,action] of [['onclick','rename'],['onrightclick','reset_name']]) {
 const call="GetScriptedGui('WJ_dd_ui_"+action+"').Execute";
 assert(feather.children.some(n=>n.key===event&&n.value.includes(call)));
 assert.equal((entry+detail).split(call).length,2);
}
assert(detail.indexOf('district_header_rename')<detail.indexOf('district_header_color'));
const inline=read('gui/event_windows/WJ_dd_rename_window.gui');
assert(!inline.includes('WJ_miaoshi_minor_window')&&inline.includes('EventOption.Select'));
assert(!inline.includes('EventOption.GetTooltip'));
const editor=one(guiTree(inline),'window');
for(const axis of ['x','y']){
 assert(detail.includes("AddScope('wj_dd_row_"+axis+"'"));
 assert(val(editor,'position').includes("GetValue('wj_dd_edit_"+axis+"')"));
}
assert.equal(val(editor,'widgetanchor'),'top|left');
assert.equal(val(editor,'parentanchor'),'top|left');
const width=n=>+one(n,'size').children[0].key;
const pad=(width(editor)-width(one(editor,'hbox')))/2;
const offset=detail.match(/GetX_CVector2i\(PdxGuiWidget\.GetUnscaledMousePositionInteger\)\), '\(int32\)(\d+)'/);
assert(offset,'editor must move back into the detail window when the feather is on the right');
const start=pen[0]-Number(offset[1])-pad;
assert.equal(pad,4);
assert(start>=0 && start+width(editor)<=500-40);
const palette = slots.map((slot,i)=>{
 const rgb = one(slot,'map_color').children.map(x=>+x.key);
 const key = 'wj_dd_atlas_sub_region_'+slot.key;
 const shade = rgb.map(n=>(n/255).toFixed(3)).join(',');
 assert(loc.includes(key+':0 "#color:{'+shade+'};bold ■#!"'),key);
 return rgb.join();
});
assert.equal(new Set(palette).size,slots.length);
assert(slots.length>=65 && slots.length<=255);

const obj = data => ({vars:{},lists:{},...data});
const field = (n,k) => n.children.find(x=>x.key===k);
const items = (n,c,s) => field(n,'list') ? s.lists?.[val(n,'list')]||[] : c.lists[val(n,'variable')]||[];
const players=[];
const vm = runner({effects,triggers,values:{},primitives:{
 WJ_ty_session:c=>c.seated, WJ_ty_can_open:c=>c.seated,
 WJ_ty_memorial_can_open:c=>c.petitioner, WJ_ty_no_attached_self:c=>!c.attached,
 WJ_zw_not_superseded:c=>!c.superseded,
 WJ_zw_central_viewer:c=>c.top_liege===c,
 WJ_zw_central_authority:c=>c.top_liege===c,
 any_vassal_or_below:(c,s,n)=>{
  const count=one(n,'count');assert.equal(count.op,'>=');
  return c.vassals.filter(x=>vm.check(n.children.filter(k=>k.key!=='count'),x,{...s,prev:c})).length>=+count.value;
 },
 WJ_contract_local_official_trigger:c=>c.official,
 WJ_contract_sanjie_visible_trigger:c=>c.official,
 always:(_c,_s,n)=>n.value==='yes',
 situation_type:(c,_s,n)=>c.type===n.value,
 is_in_list:(c,s,n)=>s.lists?.[n.value]?.includes(c) || false,
 list_size:(_c,s,n)=>{
  const len = s.lists?.[val(n,'name')]?.length||0, cmp=one(n,'value');
  return cmp.op==='>' ? len>+cmp.value : len===+cmp.value;
 },
 any_in_list:(c,s,n)=>items(n,c,s).some(x=>vm.check(n.children.filter(a=>a.key!=='variable'),x,{...s,prev:c})),
 situation_sub_region_has_county:(c,s,n)=>c.counties.includes(vm.resolve(n.value,c,s)),
},onEffect(n,c,s){
 switch(n.key){
 case 'trigger_event':c.renameEvent=n.value;break;
 case 'store_localized_text_in_death':c.kept=n.value;break;
 case 'WJ_ty_open':c.opened=true;break;
 case 'WJ_ty_peer_land_clear':case 'WJ_ty_new_matters_clear':case 'WJ_ty_appointment_clear':
 case 'WJ_ty_removal_clear':case 'WJ_ty_clear_reward_hooks':case 'WJ_ty_invalidate':break;
 case 'WJ_dd_refresh_view_effect':
 case 'WJ_dd_refresh_visible_people_effect':break; // cached tab inputs supplied by state()
 case 'clear_variable_list': c.lists[n.value]=[];break;
 case 'every_player': {
  for(const player of players){
   const local={...s,prev:c};
   if(vm.check(one(n,'limit').children,player,local))vm.execute(n.children.filter(x=>x.key!=='limit'),player,local);
  }
  break;
 }
 case 'remove_list_variable':
  c.lists[val(n,'name')]=c.lists[val(n,'name')].filter(x=>x!==vm.resolve(val(n,'target'),c,s));break;
 case 'remove_dejure_title_from_sub_region':
  c.counties=c.counties.filter(x=>x!==vm.resolve(n.value,c,s));break;
 case 'every_situation_sub_region_county':
  for(const x of c.counties)vm.execute(n.children,x,s);break;
 case 'start_situation':
  assert.equal(val(n,'type'),atlas.key);
  s[val(n,'save_scope_as')]=obj({type:atlas.key,slots:slots.map(slot=>obj({slot:slot.key,counties:[]}))});
  for(const slot of s[val(n,'save_scope_as')].slots)s[val(n,'save_scope_as')]['situation_sub_region:'+slot.slot]=slot;
  break;
 case 'end_situation':
  assert.equal(c.type,atlas.key);assert(!c.ended);
  c.ended=true;vm.execute(one(atlas,'on_end').children,c,{root:c});break;
 case 'add_dejure_title_to_sub_region':
  c.counties.push(vm.resolve(n.value,c,s));break;
 case 'add_to_variable_list':
  (c.lists[val(n,'name')]??=[]).push(vm.resolve(val(n,'target'),c,s));break;
 case 'send_interface_message': s.message=val(n,'title');break;
 case 'every_situation_sub_region':
 case 'every_sub_realm_county':
 case 'every_in_list':
 case 'ordered_in_list':{
  const rows = n.key==='every_situation_sub_region'?c.slots:n.key==='every_sub_realm_county'?c.counties:items(n,c,s);
  if(n.key==='ordered_in_list')assert.equal(val(one(n,'order_by'),'value'),'1');
  const prev=s.prev;
  s.prev=c;
  const selected=rows.filter(x=>vm.check(field(n,'limit')?.children||[],x,s));
  for(const x of selected.slice(0,field(n,'max')?+val(n,'max'):selected.length))
   vm.execute(n.children.filter(a=>!['variable','list','limit','order_by','max','check_range_bounds'].includes(a.key)),x,s);
  s.prev=prev;break;
 }
 default: return false;
 }
 return true;
}});

function court(){
 const realm=obj({lists:{wj_dd_realm_cores:[]}});
 const viewer=obj({vassals:[],is_ai:false,is_alive:true,governmentFlags:['government_is_celestial']});
 realm.holder=viewer;viewer.primary_title=realm;viewer.top_liege=viewer;players.push(viewer);
 return viewer;
}
function state(viewer,counties,core){
 const t=obj({tier:4,is_noble_family_title:false});
 t.holder=obj({primary_title:t,top_liege:viewer,official:true,counties});
 viewer.vassals.push(t.holder);
 if(!core){
  core=t;t.vars.wj_dd_realm=viewer.primary_title;
  viewer.primary_title.lists.wj_dd_realm_cores.push(t);
  t.lists.wj_dd_members=[];
 }
 t.vars.wj_dd_core=core;core.lists.wj_dd_members.push(t);return t;
}
const allowed = c=>vm.check(triggers.WJ_dd_atlas_available.children,c,{root:c});
const click = (id,c)=>{const s={root:c};vm.execute(one(gui[id],'effect').children,c,s);return s};
const draw = c=>{assert(allowed(c));click('WJ_dd_ui_refresh',c);return c.vars.wj_dd_atlas};
const counties = (map,core)=>map.lists.wj_dd_atlas_rows.find(x=>x.vars.wj_dd_atlas_core===core).counties;
const a=court(),b=court();assert(!allowed(a));
const first=state(a,['core','detached']),second=state(a,['other']),peer=state(b,['foreign']);
const member=state(a,['member','detached'],first);
state(a,['defunct'],first).holder=null;
state(a,['revoked'],first).holder.official=false;
state(a,['stale'],first).vars.wj_dd_core=undefined;
state(b,['outside'],first);
a.primary_title.lists.wj_dd_realm_cores.push(peer);
const vacant=state(a,[]); // Empty third district must not inherit the previous county.
first.holder.capital_county='core';second.holder.capital_county='outside';
const x=draw(a),y=draw(b);
// Colour only the counties administered by a current member.
const districtAt=(viewer,county)=>viewer.vars.wj_dd_atlas?.slots.find(s=>s.counties.includes(county))?.vars.wj_dd_atlas_core;
assert(districtAt(a,'core')===first&&districtAt(a,'member')===first);
assert(districtAt(a,'other')===second&&districtAt(b,'foreign')===peer);
for(const c of ['defunct','revoked','stale','outside','foreign','ungoverned'])assert(!districtAt(a,c),c);
assert(!x.lists.wj_dd_map_marker_provinces?.length);
{
 const q=court(),seat=obj({}),next=obj({}),other=obj({}),t=state(q,['first','last']),s=state(q,['second']);
 const head=Object.assign(t.holder,{capital_province:seat,is_alive:true,is_ai:false,governmentFlags:q.governmentFlags});
 s.holder.capital_province=other;
 players.push(head);
 const map=draw(q),otherMap=draw(head);
 assert(!seat.vars.wj_dd_atlas_label&&!other.vars.wj_dd_atlas_label);
 // Old saves can still have a shared capital label. Release it without creating a new one.
 seat.vars.wj_dd_atlas_label=t;
 seat.lists.wj_dd_atlas_maps=[map,otherMap];
 map.lists.wj_dd_map_marker_provinces=[seat];
 otherMap.lists.wj_dd_map_marker_provinces=[seat];
 q.lists.wj_dd_atlas_pins=[t];
 click('WJ_dd_atlas_close',head);
 assert(seat.vars.wj_dd_atlas_label===t&&seat.lists.wj_dd_atlas_maps.length===1);
 head.capital_province=next;
 vm.execute(effects.WJ_dd_atlas_changed.children,q.primary_title,{root:q});
 click('WJ_dd_atlas_sync',q);
 assert(!seat.vars.wj_dd_atlas_label&&!next.vars.wj_dd_atlas_label);
 assert.equal(map.lists.wj_dd_map_marker_provinces.length,0);
 click('WJ_dd_atlas_close',q);
 assert(!next.vars.wj_dd_atlas_label&&!other.vars.wj_dd_atlas_label&&!map.lists.wj_dd_map_marker_provinces.length&&!q.lists.wj_dd_atlas_pins.length);
}
assert.equal(x.lists.wj_dd_atlas_rows.length,2);
assert.deepEqual(counties(x,first),['core','detached','member']);
assert.deepEqual(counties(x,second),['other']);
assert.deepEqual(counties(y,peer),['foreign']);
assert.notEqual(x,y);
click('WJ_dd_atlas_close',a);assert.equal(a.lists.wj_dd_atlas_pins.length,0);assert(x.ended&&!y.ended&&!a.vars.wj_dd_atlas);
member.vars.wj_dd_core=second;second.lists.wj_dd_members.push(member);
member.holder.counties=['member'];
assert(!districtAt(a,'core'));
const moved=draw(a);
assert(districtAt(a,'member')===second);
assert.deepEqual(counties(moved,first),['core','detached']);
assert.deepEqual(counties(moved,second),['other','member']);
delete second.vars.wj_dd_core;
const reduced=draw(a);
assert(moved.ended);assert.equal(reduced.lists.wj_dd_atlas_rows.length,1);
delete first.vars.wj_dd_core;
delete vacant.vars.wj_dd_core;
assert(!allowed(a));
const tick=(map,age)=>{map.situation_days_since_start_date=age;vm.execute(one(atlas,'on_monthly').children,map,{root:map})};
tick(y,1);assert(!y.ended);click('WJ_dd_ui_people_batch_refresh',b);tick(y,31);assert(!y.ended);tick(y,61);assert(y.ended&&!b.vars.wj_dd_atlas);
const offline=court();state(offline,['test']);
const disconnected=draw(offline);offline.is_ai=true;tick(disconnected,1);
assert(disconnected.ended&&!offline.vars.wj_dd_atlas);
const dead=court();state(dead,['test']);
const abandoned=draw(dead);dead.is_alive=false;tick(abandoned,1);
assert(abandoned.ended&&!dead.vars.wj_dd_atlas);
const empty=court();state(empty,[]);
click('WJ_dd_ui_refresh',empty);
assert(!empty.vars.wj_dd_atlas);
const old=court(),legacy=state(old,['legacy']);
old.primary_title.lists.wj_dd_realm_cores=[];
old.lists.wj_dd_ui_cores=[peer,legacy];
assert.deepEqual(counties(draw(old),legacy),['legacy']);
old.primary_title.lists.wj_dd_realm_cores=[legacy];
assert.equal(draw(old).lists.wj_dd_atlas_rows.length,1);
delete legacy.vars.wj_dd_core;assert(!allowed(old));
const kingdom=court(),room=c=>vm.check(triggers.WJ_dd_room_for_new_trigger.children,c,{root:c});
const districts=Array.from({length:7},(_,i)=>state(kingdom,['county-'+i]));
state(kingdom,['subject'],districts[0]);
const petitioner=obj({top_liege:kingdom,is_alive:true,official:true,petitioner:true,primary_title:obj({tier:4,is_noble_family_title:false})});
kingdom['title:h_china']=petitioner['title:h_china']=kingdom.primary_title;
kingdom.seated=true;
const valid=(id,c=kingdom,key='is_valid')=>vm.check(one(militaryGui['WJ_ty_gui_'+id],key).children,c,{root:c});
const checkCap=canCreate=>{
 assert.equal(room(kingdom),canCreate);
 assert.equal(valid('dd_page_create'),canCreate);
 assert.equal(valid('dd_self_create',petitioner,'is_shown'),true);
 assert.equal(valid('dd_self_create',petitioner),canCreate);
 assert.equal(valid('new_6_1'),canCreate);
 assert(valid('new_6_2')&&valid('new_6_3'));
 kingdom.vars.wj_ty_memorial=true;kingdom.vars.wj_ty_proposer=petitioner;
 assert.equal(valid('new_6_1'),canCreate);
 delete kingdom.vars.wj_ty_memorial;delete kingdom.vars.wj_ty_proposer;
};
checkCap(true);
districts.push(state(kingdom,['county-7']));
checkCap(false);assert(!room(districts[0].holder));
const colors=draw(kingdom);
const change=(viewer,core,shade)=>vm.execute(one(gui.WJ_dd_atlas_change,'effect').children,viewer,{root:viewer,core,shade});
change(kingdom,districts[0],8);
assert.equal(districts[0].vars.wj_dd_atlas_slot,8);
assert.equal(districts[7].vars.wj_dd_atlas_slot,1);
assert(districtAt(kingdom,'subject')===districts[0]&&districtAt(kingdom,'county-7')===districts[7]);
assert.deepEqual(colors.slots[7].counties,['county-0','subject']);
assert.deepEqual(colors.slots[0].counties,['county-7']);
assert.equal(new Set(districts.map(t=>t.vars.wj_dd_atlas_slot)).size,8);
change(kingdom,districts[0],9);assert.equal(districts[0].vars.wj_dd_atlas_slot,8);
const other=court();const stranger=state(other,['outside']);draw(other);
change(other,districts[0],1);assert.equal(districts[0].vars.wj_dd_atlas_slot,8);
delete districts[6].vars.wj_dd_core;
checkCap(true);const later=draw(kingdom);
assert.deepEqual(later.slots[7].counties,['county-0','subject']);
const duke=Object.assign(districts[1].holder,{is_alive:true,is_ai:false,governmentFlags:kingdom.governmentFlags});
players.push(duke);const secondView=draw(duke);
change(kingdom,districts[0],7);
change(duke,districts[1],7); // Already taken since the other viewer opened the map.
assert.equal(districts[1].vars.wj_dd_atlas_slot,2);
assert.deepEqual(secondView.slots[1].counties,['county-1']);
assert(duke.vars.wj_dd_atlas_dirty&&duke.vars.wj_dd_atlas_rebuild);
assert(kingdom.vars.wj_dd_atlas_dirty&&!kingdom.vars.wj_dd_atlas_rebuild);
click('WJ_dd_atlas_sync',duke);
assert.equal(duke.vars.wj_dd_atlas,secondView);
assert.deepEqual(secondView.slots[6].counties,['county-0','subject']);
assert(!duke.vars.wj_dd_atlas_dirty&&!duke.vars.wj_dd_atlas_rebuild);
change(duke,districts[1],3);
assert.equal(districts[1].vars.wj_dd_atlas_slot,3);
assert.equal(districts[2].vars.wj_dd_atlas_slot,2);
change(duke,districts[0],4); // A district head can only initiate swaps for their own district.
assert.equal(districts[0].vars.wj_dd_atlas_slot,7);
assert.deepEqual(later.slots[6].counties,['county-0','subject']);
assert.equal(later.slots[7].counties.length,0);
const local=court(),capital=state(local,['capital']),newMap=draw(local);
const notify=()=>vm.execute(effects.WJ_dd_atlas_changed.children,local.primary_title,{root:local});
state(local,['member'],capital);notify();notify();
click('WJ_dd_atlas_sync',local);
assert.equal(local.vars.wj_dd_atlas,newMap);
assert.deepEqual(counties(newMap,capital),['capital','member']);
assert(districtAt(local,'member')===capital);
capital.lists.wj_dd_members.pop();notify();click('WJ_dd_atlas_sync',local);
assert.deepEqual(counties(newMap,capital),['capital']);
assert(!districtAt(local,'member'));
delete capital.vars.wj_dd_core;notify();click('WJ_dd_atlas_sync',local);
assert(newMap.ended&&!local.vars.wj_dd_atlas&&!local.lists.wj_dd_atlas_pins.length);
// An authorised click prepares topic 6 / action 3 with the precise living head.
const ruler=court(),seat=state(ruler,['seat']),head=seat.holder;
ruler.seated=true;ruler['title:h_china']=ruler.primary_title;head.is_alive=true;
const dissolve=militaryGui.WJ_ty_gui_dd_page_dissolve;
const request=(actor,recipient)=>{const scopes={root:actor,actor,recipient};
 const enabled=vm.check(one(dissolve,'is_valid').children,actor,scopes);
 vm.execute(one(dissolve,'effect').children,actor,scopes);return enabled};
assert(!request(ruler,stranger.holder)&&!ruler.opened);
ruler.seated=false;assert(!request(ruler,head)&&!ruler.opened);
ruler.seated=true;assert(request(ruler,head)&&ruler.opened);
assert.equal(ruler.vars.wj_ty_topic,6);assert.equal(ruler.vars.wj_ty_tier,3);
assert.equal(ruler.vars.wj_ty_target,head);assert.equal(ruler.vars.wj_ty_dd_head_title,seat);
assert.equal(seat.vars.wj_dd_core,seat);
const renames=byName(parse(read('events/WJ_district_expansion_events.txt')));
const shown=draw(ruler);
ruler.is_alive=true;
assert(read('localization/simp_chinese/gui/WJ_ui_l_simp_chinese.yml').includes("WJ_dd_rename_current:0 \"[wj_dd_rename_core.Custom('WJDDName')]\""));
const names=defs('customizable_localization/WJ_district_loc').WJDDName;
const currentName=()=>val(names.children.find(n=>n.key==='text'&&
 (!field(n,'trigger')||vm.check(one(n,'trigger').children,seat,{root:seat}))),'localization_key');
assert.equal(currentName(),'WJ_dd_name_one');
for(const slot of [1,2,1]){
 const draft={root:ruler,head,wj_dd_row_x:645,wj_dd_row_y:120};
 vm.execute(one(gui.WJ_dd_ui_rename,'effect').children,ruler,draft);
 assert.equal(ruler.renameEvent,'WJ_district_expansion.'+slot);
 assert(draft.wj_dd_rename_core===seat&&draft.wj_dd_rename_head===head);
 assert.equal(draft.wj_dd_edit_x,645);assert.equal(draft.wj_dd_edit_y,120);
 const flow=renames[ruler.renameEvent];
 const [accept,cancel]=flow.children.filter(x=>x.key==='option');
 const widget=one(flow,'widget'),data=one(one(widget,'controller'),'data');
 assert.equal(val(widget,'gui'),'"WJ_dd_name_field"');
 const key='wj_dd_custom_name_'+slot;
 assert.equal(val(data,'key'),key);
 assert.equal(val(data,'default'),'WJ_dd_rename_current');
 assert.equal(val(one(one(widget,'setup_scope'),'scope:wj_dd_rename_head'),'save_scope_as'),'text_target');
 assert.equal(val(cancel,'is_cancel_option'),'yes');
 assert(cancel.children.every(n=>['name','is_cancel_option'].includes(n.key)));
 // A native default selection carries a flag. Only typed text should replace the current name.
 const prior=seat.vars.wj_dd_custom_name_slot;
 head.vars[key]='WJ_dd_rename_current';
 vm.execute(accept.children.filter(x=>x.key==='if'),ruler,draft);
 assert.equal(seat.vars.wj_dd_custom_name_slot,prior);
 assert(!ruler.vars.wj_dd_atlas_dirty);
 vm.execute(one(flow,'after').children,ruler,draft);
 assert(!Object.hasOwn(head.vars,key));
 vm.execute(accept.children.filter(x=>x.key==='if'),ruler,draft);
 assert.equal(head.kept,'wj_dd_custom_name_'+slot);
 assert.equal(seat.vars.wj_dd_custom_name_slot,slot);
 assert.equal(currentName(),'WJ_dd_custom_name_'+slot);
 assert(ruler.vars.wj_dd_atlas_dirty);
 click('WJ_dd_atlas_sync',ruler);
 assert.equal(ruler.vars.wj_dd_atlas,shown);
}
vm.execute(one(gui.WJ_dd_ui_reset_name,'effect').children,ruler,{root:ruler,head});
assert(!seat.vars.wj_dd_custom_name_slot&&ruler.vars.wj_dd_atlas_dirty);
assert.equal(currentName(),'WJ_dd_name_one');
assert(districtAt(ruler,'seat')===seat);
const full=court();
for(let i=0;i<slots.length;i++)state(full,[i]);
assert.equal(draw(full).lists.wj_dd_atlas_rows.length,slots.length);
state(full,['overflow']);
assert.equal(click('WJ_dd_ui_refresh',full).message,'WJ_dd_atlas_empty');
assert(!full.vars.wj_dd_atlas&&!full.lists.wj_dd_atlas_pins.length);
console.log('PASS: district tab, 7/8 cap, dissolution draft, feather-only rename, current name, editor alignment, reset, private overlay, native place names, legacy marker cleanup, live edits and independent views. Engine NOT_RUN.');
