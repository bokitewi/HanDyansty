'use strict';
// Accepted shared cards/district geometry plus the authorized two-page central army. Native rendering NOT_RUN.
const assert=require('node:assert/strict'),vm=require('node:vm'),cp=require('node:child_process');
const {read,parse,one}=require('./helpers/ck3_effect_harness');
// Civilian opt-in hooks do not change the accepted military defaults.
const militaryHooks=new Set(['profile_menu_content','officer_menu_content','profile_family_content','profile_header_text','profile_header_content','profile_actions_content','officer_vertical_text','officer_portrait','officer_background_input','officer_name_age_content','officer_footer_content','full_name_text','full_name_style','general_profile','family_crest_slot','family_crest_art','family_name_style','profile_header_color','profile_age_style'].map(n=>'block_'+n));
const gui=s=>{
 const ast=parse(s.replace(/\btypes\s+\w+\s*\{/g,'types = {').replace(/\btemplate\s+(\w+)\s*\{/g,'template_$1 = {').replace(/\btype\s+(\w+)\s*=\s*\w+\s*\{/g,'$1 = {').replace(/\b(blockoverride|block)\s+"([^"]+)"\s*\{/g,'$1_$2 = {'));
 const defaults=n=>{if(n.children)n.children=n.children.flatMap(c=>{defaults(c);return militaryHooks.has(c.key)?c.children:[c];});return n;};
 return defaults(ast);
};
const walk=n=>[n,...(n.children||[]).flatMap(walk)];
// Read complete relevant native types; unrelated native GUI syntax is outside this script parser.
const nativeTypes=s=>{
 const selected=[];
 for(const id of ['character_age_health','hbox_skills_grid_character_model','hbox_compact_vassal_military_strength','widget_compact_vassal_list_item']){
  const re=new RegExp('\\btype\\s+'+id+'\\s*=');const m=re.exec(s);if(!m)continue;
  const rest=s.slice(m.index),next=/\n[ \t]*type\s+\w+/.exec(rest);
  assert(next,'complete next-type boundary for '+id);selected.push(rest.slice(0,next.index));
 }
 return gui('types NativeSubset {\n'+selected.join('\n')+'\n}');
};

const named=(tree,id)=>{const a=walk(tree).filter(n=>n.children?.some(c=>c.key==='name'&&[id,'"'+id+'"'].includes(c.value)));assert.equal(a.length,1,id);return a[0];};
const type=(tree,id)=>one(one(tree,'types'),id),pair=(n,k)=>one(n,k).children.map(c=>Number(c.key));
const block=(n,id)=>one(n,'block_'+id),over=(n,id)=>one(n,'blockoverride_'+id);
const sources=Object.fromEntries(['hd_central_army_secondary','WJ_military_transfer','WJ_district_officers','WJ_district_military','WJ_district_detail','WJ_military_people'].map(f=>[f,gui(read('gui/'+f+'.gui'))]));
const central=sources.hd_central_army_secondary;
const people=sources.WJ_military_people,profile=type(people,'WJ_mt_profile_card'),general=type(people,'WJ_mt_general_card'),tile=type(people,'WJ_mt_officer_tile');
const layout=type(people,'WJ_mt_people_layout'),scroll=named(layout,'WJ_military_people_scroll'),left=named(layout,'WJ_military_left_fixed');
const close=(a,b)=>a.forEach((v,i)=>assert(Math.abs(v-b[i])<.02));
// These coordinates come from the user-approved HTML, not from current GUI declarations.
assert.deepEqual(pair(layout,'position'),[40,65]);assert.deepEqual(pair(layout,'size'),[828.5,523]);
assert.deepEqual(pair(left,'size'),[248.75,523]);assert(!left.children.some(n=>n.key==='scale'));
assert.deepEqual(pair(scroll,'position'),[270.75,74]);assert.deepEqual(pair(scroll,'size'),[550.75,420]);
assert.equal(one(scroll,'scissor').value,'yes');
assert(40+270.75+550.75+12<=907.5-34,'native rail has a white-paper reserve including its full width');
assert(65+74+420<=646-80,'scroll track ends above lower beast ornaments');
const rosterHeading=named(layout,'WJ_military_roster_heading');
assert.equal(rosterHeading.key,'widget','floating flow containers must not center headings in the entire body');
assert.deepEqual(pair(rosterHeading,'position'),[270.75,0]);assert.deepEqual(pair(rosterHeading,'size'),[430,69]);
assert(!rosterHeading.children.some(n=>['hbox','vbox'].includes(n.key)));
assert(pair(rosterHeading,'position')[1]+pair(rosterHeading,'size')[1]<pair(scroll,'position')[1]);
for(const n of rosterHeading.children.filter(n=>n.key.startsWith('text_')))assert(pair(n,'position')[1]+pair(n,'size')[1]<=69);
const fixedPrimary=named(layout,'WJ_military_primary');assert(left.children.includes(fixedPrimary)&&!walk(scroll).includes(fixedPrimary));
assert.deepEqual(pair(fixedPrimary,'position'),[0,142]);assert.deepEqual(pair(block(profile,'profile_card_size'),'size'),[233.55,326]);
assert(142+376<=523);
const profileHeader=one(profile,'WJ_mt_profile_header');assert.deepEqual(pair(block(profileHeader,'profile_header_layout'),'position'),[2,0]);
assert(!walk(profile).some(n=>['WJ_mt_skills_strip','WJ_mt_skill_cell','WJ_mt_prowess'].includes(n.key)),'approved owner/general cards have no attributes or prowess strip');
const halfbody=type(people,'WJ_mt_halfbody'),body=one(profile,'WJ_mt_halfbody');
assert.deepEqual(pair(block(body,'profile_figure_layout'),'position'),[0,42]);close(pair(block(body,'profile_figure_layout'),'size'),[196,187.090909]);
close(pair(block(over(body,'halfbody_portrait_layout'),'profile_portrait_layout'),'position'),[8.05,0]);close(pair(block(over(body,'halfbody_portrait_layout'),'profile_portrait_layout'),'size'),[179.9,187.090909]);
close([Number(one(block(over(body,'halfbody_coa_layout'),'profile_coa_layout'),'scale').value)],[.65*14/11]);close([Number(one(block(over(body,'halfbody_opinion_layout'),'profile_opinion_layout'),'scale').value)],[.85*14/11]);
const primaryStatus=block(over(body,'halfbody_status_layout'),'profile_status_layout');assert(pair(primaryStatus,'position')[1]+60*Number(one(primaryStatus,'scale').value)<=187.090909,'native status column stays inside the enlarged figure');
const profileName=one(profile,'WJ_mt_full_name'),family=one(profile,'WJ_mt_family'),actions=named(profile,'WJ_mt_profile_strength_actions');
assert.deepEqual(pair(block(profileName,'profile_full_name_position'),'position'),[0,233]);
assert.deepEqual(pair(block(family,'profile_family_position'),'position'),[2,277]);
assert.deepEqual(pair(block(actions,'profile_actions_layout'),'position'),[2,300]);
assert(36<=42&&42+187.090909<=233&&233+44<=277&&277+22<=300&&300+26<=326,'enlarged torso and each following tier have their own vertical band');
assert(!actions.children.some(n=>n.key==='icon'),'a full-width divider must not consume width inside an hbox');
for(const n of ['portrait_opinion','portrait_status_icons_small','coa_realm_small_crown'])assert(walk(halfbody).some(x=>x.key===n));
assert(!walk(halfbody).some(x=>x.key==='character_age_health'));
const headerType=type(people,'WJ_mt_profile_header');assert(walk(headerType).some(x=>x.key==='character_age_health'));
assert.equal(one(one(people,'types'),'WJ_mt_profile_header').key,'WJ_mt_profile_header');
assert(read('gui/WJ_military_people.gui').includes('type WJ_mt_profile_header = widget'));
const headerFlow=one(headerType,'hbox'),heading=one(headerFlow,'text_multi');
assert.deepEqual(pair(headerFlow,'position'),[0,0]);assert.deepEqual(one(headerFlow,'size').children.map(n=>n.key),['100%','100%']);
assert.equal(one(heading,'font').value,'StandardGameFont');assert.equal(one(heading,'text').value,'WJ_mt_primary_name');
assert(145+64+3*6<=229.55,'name and native age/health stay within fixed header');
assert.equal(actions.key,'widget','action flow is contained in its own 28px rectangle');
assert.deepEqual(pair(one(actions,'hbox'),'position'),[0,0]);
const age=type(nativeTypes(read('gui/shared/lists.gui')),'character_age_health');assert(one(one(age,'icon'),'tooltip').value.includes('Character.GetHealthInfo'));
const fam=type(people,'WJ_mt_family'),familyFlow=one(fam,'hbox');const crest=one(one(familyFlow,'widget'),'coa_house_tiny');close([48*Number(one(crest,'scale').value)],[21]);
assert(one(one(familyFlow,'text_single'),'text').value.includes('Character.GetHouse.GetNameNoTooltip'));
assert.equal(one(one(familyFlow,'text_single'),'font').value,'StandardGameFont');
const fullName=type(people,'WJ_mt_full_name');assert(one(fullName,'text').value.includes('WJ_GetUIName'));assert.equal(one(fullName,'fontsize').value,'12');
assert.equal(one(fullName,'fontsize_min').value,'10');assert.equal(one(fullName,'multiline').value,'yes');
const generalProfile=one(general,'WJ_mt_profile_card');assert.deepEqual(pair(general,'size'),[248,294]);
for(const slot of ['portrait','status','coa','opinion']){assert(block(over(body,'halfbody_'+slot+'_layout'),'profile_'+slot+'_layout'));assert(!generalProfile.children.some(n=>n.key==='blockoverride_halfbody_'+slot+'_layout'),'array variant uses fresh profile slots');}
const slot=id=>over(generalProfile,'profile_'+id+'_layout');
const innerSize=pair(over(generalProfile,'profile_card_size'),'size');
assert.deepEqual(innerSize,[236,284]);
const bands=[slot('header'),slot('figure'),over(generalProfile,'profile_full_name_position'),over(generalProfile,'profile_family_position'),slot('actions')];
let previousEnd=0;
for(const [i,band] of bands.entries()){
 const [x,y]=pair(band,'position'),[w,h]=pair(i===2?over(generalProfile,'full_name_layout'):band,'size');
 assert(y>=previousEnd && x+w<=innerSize[0],band.key);
 previousEnd=y+h;
}
assert(previousEnd<=innerSize[1] && pair(generalProfile,'position')[1]+innerSize[1]<=294);
assert.deepEqual(pair(over(generalProfile,'profile_actions_divider_position'),'position'),pair(slot('actions'),'position'));
const status=slot('status');
assert(pair(status,'position')[1]+60*Number(one(status,'scale').value)<=pair(slot('figure'),'size')[1]);
assert(48*Number(one(over(generalProfile,'family_crest_art'),'scale').value)<=pair(over(generalProfile,'family_crest_slot'),'size')[0]);
assert.equal(Number(one(slot('coa'),'scale').value),.86);
assert.equal(Number(one(slot('opinion'),'scale').value),1.05);
assert(!walk(profile).some(n=>n.key==='icon_trait'||n.key==='fixedgridbox'),'no dedicated traits in owner/general profile');
assert.deepEqual(pair(tile,'size'),[123.75,163]);
const tilePerson=one(tile,'WJ_mt_small_person');assert.deepEqual(pair(tilePerson,'position'),[29,7]);
assert.equal(one(named(tile,'WJ_mt_officer_background'),'alwaystransparent').value,'yes','military decoration must not compete with portrait/menu input');
const nameAge=named(tile,'WJ_mt_officer_name_age'),textInput=named(nameAge,'WJ_mt_officer_text_input_area'),nameAgeFlow=one(textInput,'hbox'),tileName=one(nameAgeFlow,'text_single'),vertical=one(tile,'textbox');
assert.deepEqual(pair(nameAge,'position'),[2,110]);assert.deepEqual(pair(nameAge,'size'),[119.75,23]);
assert.equal(one(tileName,'font').value,'StandardGameFont');assert.equal(one(tileName,'fontsize').value,'16');
assert(walk(nameAge).some(n=>n.key==='character_age_health'),'native age/health follows the name');
assert.equal(one(tileName,'max_width').value,'52');assert.equal(one(tileName,'fontsize_min').value,'13');
assert.equal(one(nameAgeFlow,'layoutpolicy_horizontal').value,'growing');
assert.equal(one(nameAgeFlow,'parentanchor').value,'center');assert.equal(one(nameAgeFlow,'widgetanchor').value,'center');
assert(!nameAgeFlow.children.some(n=>n.key==='expand'),'reserve the row for name, native health and menu');
assert(52+41.6+2<=95.75,'name and native health fit their clipped input zone');
assert.deepEqual(pair(textInput,'position'),[0,0]);assert.deepEqual(pair(textInput,'size'),[95.75,23]);
assert.equal(one(textInput,'scissor').value,'yes','scaled native age/health cannot accept input in the adjacent menu slot');
assert.deepEqual(pair(vertical,'position'),[5,8]);assert.equal(one(vertical,'max_width').value,'19');assert.equal(one(vertical,'fontsize').value,'16');assert.equal(one(vertical,'font').value,'MapFont');
assert(one(vertical,'text').value.includes('Character.GetPrimaryTitle.GetNameNoTooltip'));
const footer=named(tile,'WJ_mt_officer_footer'),tileCaption=named(footer,'WJ_mt_officer_rank'),strengthCell=named(footer,'WJ_mt_officer_strength');
assert.deepEqual(pair(footer,'position'),[0,138]);assert.deepEqual(pair(footer,'size'),[123.75,25]);
assert.deepEqual(pair(strengthCell,'position'),[6,0]);assert.deepEqual(pair(strengthCell,'size'),[58,25]);
assert.deepEqual(pair(tileCaption,'position'),[67,0]);assert.deepEqual(pair(tileCaption,'size'),[51,25]);
assert.equal(one(tileCaption,'font').value,'StandardGameFont');
assert(one(tileCaption,'text').value.includes('WJMRName'));assert(one(tileCaption,'tooltip').value.includes('WJ_GetUIName'));
assert(!walk(footer).some(n=>n.key==='character_age_health'),'age/health must not consume the troop footer');
assert(110+23<138&&138+25===163);
const small=type(people,'WJ_mt_small_person'),menu=one(nameAge,'WJ_mt_menu_button');
assert(!walk(small).some(n=>n.key==='WJ_mt_menu_button'),'military interaction must leave the portrait subtree');
assert.deepEqual(pair(menu,'size'),[22,22]);
assert.deepEqual(pair(menu,'position'),[97.75,0.5]);
assert.equal(one(menu,'parentanchor').value,'top|left');assert.equal(one(menu,'widgetanchor').value,'top|left');
assert(!walk(textInput).includes(menu),'menu must be outside the clipped name/health subtree');
const count=over(menu,'menu_counter_layout');assert.deepEqual(pair(count,'position'),[0,-1]);assert.equal(one(count,'widgetanchor').value,'bottom|hcenter');
assert(read('gui/WJ_military_people.gui').includes('type WJ_mt_gold_portrait = portrait_head_small'));
const tileHover=named(tile,'WJ_mt_officer_background');assert.equal(one(tileHover,'onclick').value,'"[DefaultOnCharacterClick(Character.GetID)]"');
assert(walk(tileHover).some(n=>n.key==='texture'&&n.value.includes('seat_dark_pattern_v1.png')));
const grid=one(named(layout,'WJ_military_officer_tiles'),'fixedgridbox');
assert.equal(one(grid,'addcolumn').value,'130');assert.equal(one(grid,'addrow').value,'172');
assert(4*130+12+2+16<=550.75,'four slots have a separate 16px rail gutter');
for(const grid of walk(layout).filter(n=>n.key==='fixedgridbox'))assert(!grid.children.some(n=>n.key==='ignoreinvisible'),'engine log rejects ignoreinvisible on fixedgridbox');
const transferSide=one(named(layout,'WJ_military_transfer_fixed'),'WJ_mt_entries');
assert.equal(one(transferSide,'scale').value,'0.72');
assert(324*.72<=233.55&&43+112*.72<132,'one pair entry leaves the commander band free');
const pickerGuis=parse(read('common/scripted_guis/WJ_military_transfer_guis.txt'));
for(const side of ['a','b']){
 const picker='WJ_mt_ui_district_picker_'+side, enabled=one(over(transferSide,'pair_'+side+'_enabled'),'enabled').value;
 assert(enabled.includes(picker)&&enabled.includes('WJ_mt_ui_clear_'+side));
 assert(walk(one(one(pickerGuis,picker),'is_valid')).some(n=>n.key==='WJ_mt_district_entry_allowed'&&n.value==='yes'));
}
const frame=type(people,'WJ_mt_people_frame');assert.deepEqual(pair(frame,'size'),[907.5,646]);assert(!one(frame,'icon').children.some(n=>n.key==='spriteType'),'one continuous paper image, matching the accepted preview');
for(const [f,id]of [['WJ_military_transfer','WJ_military_subordinates'],['WJ_district_officers','WJ_district_officers']]){
 const win=named(sources[f],id),canvas=win.children.find(n=>n.key==='widget'),x=one(canvas,'button_close');
 const size=one(win,'size').value;assert(size.includes("(float)907.5'")&&size.includes("(float)646'"));
 assert(size.includes("(int32)1160'")&&size.includes("(int32)820'"));
 assert.deepEqual(pair(canvas,'size'),[907.5,646]);assert.deepEqual(pair(x,'position'),[759.5,60]);assert.deepEqual(pair(x,'size'),[28,28]);
 assert(canvas.children.indexOf(x)>canvas.children.findIndex(n=>n.key==='WJ_mt_people_layout'),'close is above heading hit targets');
 assert(one(x,'tooltip').value==='CLOSE_TOOLTIP');
}
const skills=type(people,'WJ_mt_skills_strip'),skillCell=type(people,'WJ_mt_skill_cell'),skillRow=one(skills,'hbox');
assert.deepEqual(pair(skills,'size'),[198,44]);assert.deepEqual(pair(skillCell,'size'),[32,44]);
assert.equal(one(skillCell,'layoutpolicy_horizontal').value,'fixed');
assert.deepEqual(pair(one(skillCell,'icon'),'position'),[4,0]);assert.deepEqual(pair(one(skillCell,'icon'),'size'),[24,24]);
const skillValue=one(skillCell,'text_single');assert.deepEqual(pair(skillValue,'position'),[0,23]);assert.deepEqual(pair(skillValue,'size'),[32,20]);
assert.equal(one(skillValue,'font').value,'StandardGameFont');assert.equal(one(skillValue,'alwaystransparent').value,'yes');
assert(one(one(skillValue,'background'),'texture').value.includes('character_view_skills_bg.dds'));
const skillNames=['diplomacy','martial','stewardship','intrigue','learning'];
for(const [i,skill] of skillNames.entries()){
 const cell=named(skillRow,'WJ_mt_skill_'+skill);
 assert.equal(one(over(cell,'skill_cell_icon_frame'),'frame').value,String(i+1));
 assert.equal(one(over(cell,'skill_cell_background_frame'),'frame').value,String(i+1));
 assert.equal(one(over(cell,'skill_cell_value'),'text').value,JSON.stringify("[Character.GetSkill('"+skill+"')]"));
}
const prowess=named(skills,'WJ_mt_prowess');assert.equal(one(prowess,'tooltip').value,'"CHARACTER_PROWESS_TOOLTIP"');
assert.deepEqual(pair(prowess,'size'),[32,44]);assert.deepEqual(pair(one(prowess,'text_single'),'position'),[0,23]);
assert.equal(one(one(prowess,'text_single'),'text').value,'"CHARACTER_PROWESS"');
assert(6*32+5*Number(one(skillRow,'spacing').value)<=198,'six separate native icon/value cells cannot overlap learning and prowess');
assert(!walk(skills).some(n=>n.key==='datacontext'&&n.value.includes('CharacterWindow')),'do not borrow skills from whichever character window happens to be open');
const formats=one(people,'textformatting');assert.equal(formats.children.length,4);
for(const fmt of formats.children){assert.equal(fmt.key,'format');assert(one(fmt,'name').value.startsWith('wj_mt_'));assert(one(fmt,'format').value.includes('color:'));}
const strengthActions=type(people,'WJ_mt_strength_actions');
assert(!strengthActions.children.some(n=>n.key==='expand'));assert.equal(one(strengthActions,'layoutpolicy_horizontal').value,'growing');
const strengthType=type(people,'WJ_mt_military_strength'),strengthLayout=over(strengthType,'compact_strength_layout'),strengthNumber=over(strengthType,'compact_strength_value_style');
assert.deepEqual(pair(strengthLayout,'size'),[77,25]);assert.equal(one(strengthLayout,'layoutpolicy_horizontal').value,'fixed');
assert.deepEqual(pair(over(strengthType,'compact_strength_icon_style'),'size'),[25,25]);assert.deepEqual(pair(strengthNumber,'size'),[48,25]);
assert.equal(one(strengthNumber,'layoutpolicy_horizontal').value,'fixed');assert.equal(one(strengthNumber,'align').value,'nobaseline|left|vcenter');
assert(25+4+48===77,'native soldier icon has its own fixed slot next to the number');
const nativeTexticons=require('node:fs').readFileSync('E:/SteamLibrary/steamapps/common/Crusader Kings III/game/gui/texticons.gui','utf8');
assert(/icon\s*=\s*soldier_icon[\s\S]*?size\s*=\s*\{\s*25\s+25\s*\}/.test(nativeTexticons),'reserve the real native texticon dimensions rather than inferring them from the number font');
const tileStrength=one(strengthCell,'WJ_mt_military_strength');
assert.deepEqual(pair(over(tileStrength,'compact_strength_layout'),'size'),[58,25]);assert.deepEqual(pair(over(tileStrength,'compact_strength_value_style'),'size'),[29,25]);
assert(25+4+29<=58&&6+58<67,'the number cannot stretch into the rank half of the footer');
const profileFlow=one(actions,'hbox'),profileGroup=one(profileFlow,'hbox');
assert.equal(profileFlow.children[profileFlow.children.indexOf(profileGroup)-1].key,'expand');
assert.equal(profileFlow.children[profileFlow.children.indexOf(profileGroup)+1].key,'expand');
assert.equal(one(profileGroup,'layoutpolicy_horizontal').value,'growing');assert.equal(one(profileFlow,'spacing').value,'0');
for(const n of walk(people)){
 const f=n.children?.find(c=>c.key==='fontsize'),m=n.children?.find(c=>c.key==='fontsize_min');
 if(f&&m)assert(Number(m.value)>0&&Number(m.value)<Number(f.value),'native font minimum must be smaller: '+n.key);
}
console.log('PASS: six native icon/value cells, fixed icon-number gaps, centred content-width action groups, accepted profile geometry and district layout and valid font minima. Engine flow/rendering NOT_RUN; outside-pool detailed data remain partial.');
const listCtx=counts=>({Not:x=>!x,And:(a,b)=>a&&b,IsDataModelEmpty:a=>a.length===0,GetPlayer:{MakeScope:{GetList:id=>Array(counts[id]||0)}},Character:{GetPrimaryTitle:{MakeScope:{GetList:id=>Array(counts[id]||0)}}}});
const evaluate=(node,ctx)=>vm.runInNewContext(node.value.slice(2,-2),ctx);
const chosen=(instance,block,key)=>{
 const override=instance.children.find(n=>n.key==='blockoverride_'+block);
 return one(override||walk(layout).find(n=>n.key==='block_'+block),key);
};
for(const [file,g,o] of [['WJ_military_transfer','wj_mt_subordinate_generals','wj_mt_subordinate_officers'],['WJ_district_officers','wj_dd_ui_general_cards','wj_dd_ui_officer_tiles']]){
 const win=named(sources[file],file==='WJ_district_officers'?'WJ_district_officers':'WJ_military_subordinates');
 const instance=walk(win).find(n=>n.key==='WJ_mt_people_layout');assert(instance,'shared approved left/right layout');
 assert.equal(one(win,'layer').value,'top');
 const escape=one(win,'button');assert.equal(one(escape,'name').value,'"WJ_military_people_escape"');
 assert(one(escape,'shortcut').value.includes('IsInteractionConfirmationWindowOpen'));
 assert(one(escape,'onclick').value.includes(file==='WJ_district_officers'?'WJ_dd_ui_officers_close':'WJ_mt_ui_subordinates_close'));
 assert(!walk(win).filter(n=>n.key==='button_close').some(n=>n.children.some(c=>c.key==='shortcut')));
 assert(one(win,'visible').value.includes('wj_mt_open'));
 assert.equal(walk(win).filter(n=>n.key==='scrollbox').length,0,'only the shared right roster provides a scroll viewport');
 for(const [id,list,wrap,card,block] of [['WJ_military_general_cards',g,3,'WJ_mt_compact_general_card','general'],['WJ_military_officer_tiles',o,4,'WJ_mt_officer_tile','officer']]){
  const group=named(layout,id),grid=one(group,'fixedgridbox');
  assert.equal(Number(one(grid,'datamodel_wrap').value),wrap);assert(walk(grid).some(n=>n.key===card));
  assert(chosen(instance,block+'_model','datamodel').value.includes(list));
  for(const count of [0,1,7])assert.equal(evaluate(chosen(instance,block+'_visible','visible'),listCtx({[list]:count})),count>0);
 }
 for(const gs of [0,1])for(const os of [0,1])assert.equal(evaluate(chosen(instance,'people_empty','visible'),listCtx({[g]:gs,[o]:os})),!gs&&!os);
}
for(const card of [type(sources.WJ_military_transfer,'WJ_mt_officer_card')]){
 const button=one(card,'WJ_mt_bright_button');assert(one(button,'enabled').value.includes('WJ_mt_ui_subordinates'));
 assert(one(button,'tooltip').value.includes('BuildTooltip'));
}
assert(!read('gui/WJ_military_people.gui').includes('type WJ_mt_native_detail_tooltip'),'the failing zero-height custom tooltip tree must be removed');
assert(!walk(people).some(n=>n.key==='tooltipwidget'),'military cards use standard engine text tooltips, not nested proxy widgets');
const district=sources.WJ_district_military;
const ddDetail=sources.WJ_district_detail;
for(const [id,handler] of Object.entries({manage_action:'page_expand',dissolve_action:'page_dissolve',create_action:'page_create',officers_action:'officers_access'})){
 const creating=handler==='page_create',officers=handler==='officers_access';
 const n=named(creating?district:ddDetail,'WJ_dd_ui_'+id);
 const key=(officers?'WJ_dd_ui_':'WJ_ty_gui_dd_')+handler;
 const execute=one(n,'onclick').value;
 assert(execute.includes("GetScriptedGui('"+key+"').Execute("));
 const valid=execute.slice(2,-2).replace('.Execute(','.IsValid(');
 assert(one(n,'enabled').value.includes(valid));
 assert(one(n,'tooltip').value.includes(officers?'hd_secondary_district_no_authority':valid.replace('.IsValid(','.IsValidTooltip(')));
 if(!creating)assert(!n.children.some(c=>c.key==='visible'),'observers retain '+id);
 for(const shown of [false,true])for(const allowed of [false,true]){
  const ctx={GetPlayer:{MakeScope:{}},Character:{MakeScope:{}},GuiScope:{SetRoot(){return{AddScope(){return this},End:{}}}},And:(a,b)=>a&&b,GetScriptedGui:k=>{assert.equal(k,key);return{IsShown:()=>shown,IsValid:()=>allowed}}};
  assert.equal(evaluate(one(n,'enabled'),ctx),allowed&&(!officers||shown),id);
 }
}
const scrollPage=named(district,'WJ_dd_scroll');
const ddAction=named(named(scrollPage,'WJ_dd_list_actions'),'WJ_dd_ui_create_action');
assert.deepEqual(pair(ddAction,'size'),[510,46]);
assert.equal(one(one(ddAction,'text_single'),'parentanchor').value,'center');
assert(one(ddAction,'onclick').value.includes("WJ_ty_gui_dd_page_create"));
for (const n of [scrollPage,ddAction]) assert(!n.children.some(x=>x.key==='visible'));
for(const [tab,list] of [['members','wj_dd_members'],['wars','wj_dd_ui_defenders']]){
 assert(one(named(ddDetail,'WJ_dd_'+tab+'_list'),'datamodel').value.includes("Title.MakeScope.GetList('"+list+"')"));
}
for(const file of ['gui/hd_central_army_secondary.gui','gui/hd_nobles_secondary.gui','gui/hd_baiguan_dragon_window.gui']){
 const parent=gui(read(file)),keys=walk(parent).filter(n=>n.key==='shortcut');
 const guard=keys.find(n=>n.value.includes('wj_mt_subordinate_head')&&n.value.includes('WJ_dd_ui_officers_visible'));
 assert(guard,'ancestor close handler yields to either military child: '+file);
}
// Exercise the real shortcut expressions, including overlays and both saved child references.
for(const child of ['mt','district'])for(const modal of [false,true])for(const mufu of [false,true]){
 const p={MakeScope:{Var:k=>({IsSet:k===(child==='mt'?'wj_mt_subordinate_head':'wj_dd_officers_view')})}};
 const ctx={GetPlayer:p,Or:(a,b)=>a||b,Select_CString:(b,x,y)=>b?x:y,
  IsInteractionConfirmationWindowOpen:modal,GetScriptedGui:id=>({IsShown:()=>id==='hd_mufu_open_state'?mufu:id==='WJ_dd_ui_officers_visible'&&child==='district'}),
  GuiScope:{AddScope:()=>({End:{}})},GetVariableSystem:{HasValue:()=>false,Exists:()=>false}};
 const sgFile=child==='mt'?'WJ_military_transfer':'WJ_district_officers';
 const win=named(sources[sgFile],child==='mt'?'WJ_military_subordinates':'WJ_district_officers');
 assert.equal(evaluate(one(one(win,'button'),'shortcut'),ctx),modal||mufu?'':'close_window');
 for(const f of ['gui/hd_central_army_secondary.gui','gui/hd_nobles_secondary.gui','gui/hd_baiguan_dragon_window.gui']){
  const key=walk(gui(read(f))).find(n=>n.key==='shortcut'&&n.value.includes('wj_mt_subordinate_head'));
  assert.equal(evaluate(key,ctx),'','parents must not consume child Escape');
 }
}
console.log('PASS: root and ancestor shortcut expressions across two child windows / confirmation / Mufu states. Engine key routing pending.');


// Native helper refactor is a structural extraction only: no changes to other list callers.
const shared=nativeTypes(read('gui/shared/lists.gui'));
const before=nativeTypes(cp.execFileSync('git',['show','HEAD:gui/shared/lists.gui'],{encoding:'utf8'}));
const helper=type(shared,'hbox_compact_vassal_military_strength');
function plain(n){
 if(n.key.startsWith('blockoverride_'))return [n];
 if(n.key.startsWith('block_'))return (n.children||[]).flatMap(plain);
 if(n.key==='hbox_compact_vassal_military_strength')return [{key:'hbox',children:helper.children.flatMap(plain)}];
 const out={key:n.key};if(n.value!==undefined)out.value=n.value;if(n.children)out.children=n.children.flatMap(plain);return [out];
}
for(const id of ['widget_compact_vassal_list_item','character_age_health','hbox_skills_grid_character_model']){
 assert.deepEqual(plain(type(shared,id)),plain(type(before,id)),'native non-military callers retain full original definition: '+id);
}
{
 const strength=type(people,'WJ_mt_military_strength');
 assert.equal(one(strength,'tooltip').value,'WJ_mt_military_detail_tooltip');
 assert.equal(one(over(strength,'compact_strength_tooltip'),'tooltip').value,'""');
 assert(!read('gui/WJ_military_people.gui').includes('LedgerWindow'),'do not restore the unverified cross-window candidate');
 for(const skill of skillNames){
  assert.equal(one(over(named(skillRow,'WJ_mt_skill_'+skill),'skill_cell_tooltip'),'tooltip').value,'WJ_mt_'+skill+'_detail_tooltip');
 }
 const value=one(skillCell,'text_single');
 for(const n of [value,one(skillCell,'icon'),one(prowess,'text_single'),one(prowess,'icon')]){
  assert.equal(one(n,'parentanchor').value,'top|left');assert.equal(one(n,'widgetanchor').value,'top|left');
 }
 assert.equal(one(value,'autoresize').value,'no');assert.equal(one(one(prowess,'text_single'),'autoresize').value,'no');
 const dark=skills.children.find(n=>n.key==='background'&&n.children.some(x=>x.key==='color'));
 const c=one(dark,'color').children.map(n=>Number(n.key));assert(c.slice(0,3).every(v=>v<.1)&&c[3]>=.9,'a stable dark mask keeps the values readable on cream paper');
 const counter=over(one(strengthActions,'WJ_mt_menu_button'),'menu_counter_layout');
 assert.equal(one(counter,'widgetanchor').value,'bottom|hcenter');assert.deepEqual(pair(counter,'position'),[0,-1]);
}
console.log('PASS: standard native-height text tooltips, explicit non-resizing value anchors, dark attribute mask, bounded commander footer and inset interaction counters. Live rendering NOT_RUN.');

// Regression observed in the 2026-11-19 engine screenshots: clipped glyphs,
// undersized native age/health, and a text-stack background drawn across the frame.
for(const n of [skillValue,one(prowess,'text_single')]){
 assert.equal(pair(n,'size')[1],20);assert.equal(pair(n,'position')[1],23);
 assert(Number(one(n,'fontsize').value)+6<=pair(n,'size')[1],'reserve glyph ascender/descender height, not just fontsize');
 assert(one(n,'align').value.includes('nobaseline'));
 assert(pair(n,'position')[1]+pair(n,'size')[1]<pair(skills,'size')[1],'values clear the dark frame lower edge');
}
for(const flow of [headerFlow,type(people,'WJ_mt_name_age')]){
 const ageBounds=one(flow,'widget'),ageCanvas=one(ageBounds,'widget');
 assert.deepEqual(pair(ageBounds,'size'),[64,28]);assert.equal(one(ageCanvas,'scale').value,'1');
}
assert(62+2*6+64<=138,'the enlarged native age/health fits the narrowest command heading');
assert.equal(one(tileCaption,'fontsize').value,'12');assert(one(tileCaption,'align').value.includes('vcenter')&&one(tileCaption,'align').value.includes('nobaseline'));
assert.equal(one(tileCaption,'multiline').value,'no','long rank names elide with a real full-name tooltip instead of dropping below the footer');
const tileAge=one(nameAgeFlow,'widget');assert.deepEqual(pair(tileAge,'size'),[41.6,18.2]);assert.equal(one(one(tileAge,'widget'),'scale').value,'0.65');
const subheading=one(rosterHeading,'text_single');assert.equal(one(subheading,'fontsize').value,'15');assert.deepEqual(pair(subheading,'size'),[430,22]);
assert.equal(one(over(tileStrength,'compact_strength_value_style'),'fontsize').value,'13');
assert.equal(one(over(one(strengthActions,'WJ_mt_military_strength'),'compact_strength_value_style'),'block_strength_text_layout').children.find(n=>n.key==='fontsize').value,'18');
console.log('PASS: raised/larger compact names, native age/health at65%/100%, centered12px rank footer,15px district subtitle and18px central military count.');

// Current army and district share native modules; the original outer frames remain distinct.
{
 const caCanvas=named(central,'hd_secondary_canvas'),caLeft=named(central,'WJ_ca_left_fixed'),caScroll=named(central,'WJ_ca_roster_scroll'),caHeading=named(central,'WJ_ca_roster_heading');
 assert.deepEqual(pair(caCanvas,'size'),[1600,1140]);
 assert.deepEqual(pair(caLeft,'position'),[190,405]);assert.deepEqual(pair(caLeft,'size'),[345,636]);
 assert.deepEqual(pair(caHeading,'position'),[543,450]);assert.deepEqual(pair(caHeading,'size'),[916,66]);
 assert.deepEqual(pair(caScroll,'position'),[536,523]);assert.deepEqual(pair(caScroll,'size'),[952,474]);
 assert(523+474<=997&&536+952<=1488);
 assert.equal(one(named(central,'WJ_ca_original_army_frame'),'texture').value,'"gfx/interface/hd_baiguan/secondary_frame.png"');
 const holder=named(central,'WJ_ca_command_card'),active=named(central,'WJ_ca_active_commander');
 assert.deepEqual(pair(holder,'position'),[0,164]);assert(164+452<=636);
 assert.deepEqual(pair(active,'position'),[0,0]);assert.equal(one(active,'scale').value,'1');
 assert(!walk(caScroll).includes(active));
 assert(!walk(central).some(n=>['WJ_mt_skills_strip','WJ_mt_prowess','WJ_ca_office_slot'].includes(n.key)));
 const caEntries=walk(caLeft).find(n=>n.key==='WJ_mt_entries');
 for(const slot of ['pair_a_enabled','pair_b_enabled','pair_button_enabled']){
  const gate=one(over(caEntries,slot),'enabled').value;
  assert(gate.includes('WJ_ca_ui_external_commander')&&gate.includes('WJ_ca_ui_central_commander'));
 }
 assert(one(over(caEntries,'pair_button_enabled'),'enabled').value.includes('WJ_mt_ui_open_title'));
 const caX=one(caCanvas,'button_close');assert.deepEqual(pair(caX,'position'),[1415,461]);
 for(const [id,list,columns]of [['dudu','wj_ca_dudus',3],['generals','wj_ca_generals',3]]){
  const g=named(central,'WJ_ca_group_'+id);
  assert(one(over(g,'group_roster'),'datamodel').value.includes(list));
  assert.equal(Number(one(over(g,'group_columns'),'datamodel_wrap').value),columns);
  assert(one(g,'visible').value.includes('IsDataModelEmpty'));
 }
 const junior=named(central,'WJ_ca_group_officers');
 const smallGrids=walk(junior).filter(n=>n.key==='dynamicgridbox');assert.equal(smallGrids.length,2);
 for(const key of ['zhonglang','xiaowei']){const page=named(junior,'WJ_ca_'+key+'_page');const grid=walk(page).find(n=>n.key==='dynamicgridbox');assert.equal(one(grid,'datamodel_wrap').value,'5');assert.equal(one(grid,'datamodel').value,'"[GetPlayer.MakeScope.GetList(\'wj_ca_'+key+'\')]"');}
 const tabs=one(named(central,'WJ_ca_rank_tabs'),'hbox');assert.deepEqual(pair(tabs,'size'),[324,36]);assert.equal(one(tabs,'parentanchor').value,'center');assert.equal(one(tabs,'widgetanchor').value,'center');
 const compact=type(people,'WJ_mt_compact_general_card');assert.equal(one(compact,'scale').value,'0.66');
 const districtGrid=one(named(layout,'WJ_military_general_cards'),'fixedgridbox');
 assert(2*Number(one(districtGrid,'addcolumn').value)+248*.66<=520,'three actual scaled half-body cards fit the 520px district');
 assert.equal(one(one(type(central,'WJ_ca_general_item'),'WJ_mt_compact_general_card'),'scale').value,'1');
 assert(!walk(type(central,'WJ_ca_general_item')).some(n=>n.key==='WJ_ca_district_button'));
 assert(!walk(type(central,'WJ_ca_small_item')).some(n=>n.key==='WJ_ca_district_button'));
 const emperor=named(central,'WJ_ca_group_emperor');
 assert(one(over(emperor,'group_roster'),'datamodel').value.includes("GetList('wj_ca_emperor')"));
 assert.equal(one(over(emperor,'group_columns'),'datamodel_wrap').value,'1');
 assert(one(one(over(emperor,'group_item'),'item'),'WJ_ca_general_item'));
 assert(one(emperor,'visible').value.includes("Not(GetVariableSystem.HasValue('WJ_ca_page', 'external'))"));
 const vacancy=type(central,'WJ_ca_command_vacancy'),routes=walk(vacancy).filter(n=>n.key==='onclick').map(n=>n.value).join(' ');
 for(const key of ['WJ_ty_gui_open_empty','WJ_ty_gui_role_3','WJ_ty_gui_office_7','WJ_ca_ui_zhongwai_catalog'])assert(routes.includes(key));
 assert(!routes.includes('WJ_ca_ui_appoint_open'),'no retired direct grant route');
 const army=type(central,'WJ_ca_army_page');assert(!army.children.some(n=>n.key==='WJ_ca_army_row'));
 assert(read('gui/hd_central_army_secondary.gui').includes("GetList('wj_ca_personal_units')"));
 assert(read('gui/hd_central_army_secondary.gui').includes("GetList('wj_ca_title_armies')"));
 assert(one(one(walk(type(central,'WJ_ca_title_armies')).find(n=>n.key==='fixedgridbox'),'item'),'WJ_ca_unit_item'));
 assert(!walk(type(central,'WJ_ca_unit_item')).some(n=>n.value==='regiment_container_text_tooltip'||n.value?.includes('Regiment.GetOwner')));
 assert(!walk(type(central,'WJ_ca_unit_item')).some(n=>n.key==='onclick'),'army display is read-only');
 const raw=read('gui/hd_central_army_secondary.gui');assert(raw.includes("Var('wj_ty_open').IsSet"),'Tingyi covers the army window without clearing its return flag');
 assert(!raw.includes('e_WJ_military_'));
 for(const id of ['WJ_ca_large_item','WJ_ca_general_item']){
  const card=type(central,id),inner=one(card,'WJ_mt_compact_general_card');
  assert(!card.children.some(n=>n.key.startsWith('margin_')),'no fixed-size margin/client-area trap');
  assert(3*pair(card,'size')[0]<=916);assert(pair(inner,'position')[0]+248<=pair(card,'size')[0]);
 }
 const smallItem=type(central,'WJ_ca_small_item'),smallInstance=one(smallItem,'WJ_mt_officer_tile');
 assert(!smallItem.children.some(n=>n.key.startsWith('margin_')));assert(!walk(smallItem).some(n=>n.key==='background'),'single card frame, no duplicate wrapper edge');
 assert(5*pair(smallItem,'size')[0]<=916,'five junior cards occupy the usable roster width');
 const outerScale=Number(one(smallInstance,'scale').value),[ix,iy]=pair(smallInstance,'position'),[iw,ih]=pair(smallItem,'size');
 const [rx,ry]=pair(nameAge,'position'),[mx,my]=pair(menu,'position'),[mw,mh]=pair(menu,'size');
 assert(ix+outerScale*(rx+mx)>=0&&ix+outerScale*(rx+mx+mw)<=iw,'entire menu fits actual outer input ancestor, not just its inner portrait');
 assert(iy+outerScale*(ry+my)>=0&&iy+outerScale*(ry+my+mh)<=ih);
 const restored=one(over(compact,'general_profile'),'WJ_mt_profile_card');
 assert.deepEqual(pair(over(restored,'profile_card_size'),'size'),[236,288]);
 assert.deepEqual(pair(over(restored,'profile_figure_layout'),'size'),[186.3,177.831819]);
 assert.equal(over(restored,'profile_family_content').children.length,0);
 assert.deepEqual(pair(over(restored,'profile_actions_layout'),'position'),[0,255]);
 assert(30+177.831819-1<208&&208+42<255&&255+32<=288&&5+288<=294,'enlarged footer remains inside both input and outer-card bounds');

 assert(!walk(type(people,'WJ_mt_compact_general_card')).some(n=>n.key==='text'&&n.value?.includes('GetPrimaryTitle')),'compact cards use the shared caption');
 console.log('PASS: shared emperor and general cards, vacancy routes, district3 / outer3+3+5, plain bounded input ancestors and actual emperor MAA display. Engine NOT_RUN.');
}

// Two prior geometry fixes failed in game. Assert separation of input layers, not simulated native clicking.
{
 const small=type(people,'WJ_mt_small_person'),face=one(small,'WJ_mt_gold_portrait');
 assert.deepEqual(pair(small,'size'),[85,90]);assert.deepEqual(pair(face,'size'),[85,90]);
 assert.deepEqual(pair(face,'position'),[0,0]);assert.equal(one(face,'parentanchor').value,'top|left');assert.equal(one(face,'widgetanchor').value,'top|left');
 const [rx,ry]=pair(nameAge,'position'),[rw,rh]=pair(nameAge,'size'),[tw,th]=pair(tile,'size');
 const [bw,bh]=pair(menu,'size'),[bx,by]=pair(menu,'position'),[sx,sy]=pair(textInput,'position'),[sw,sh]=pair(textInput,'size');
 assert(rx>=0&&ry>=0&&rx+rw<=tw&&ry+rh<=th&&bx>=0&&by>=0&&bx+bw<=rw&&by+bh<=rh,'button fits its fixed real parent');
 assert(sx+sw<bx&&sy>=0&&sy+sh<=rh,'clipped name/health target and menu are disjoint, with a real gap');
 assert(7+90<ry&&ry+rh<138,'interaction row clears portrait/status and troop footer');
 const button=type(sources.WJ_military_transfer,'WJ_mt_menu_button');
 assert.equal(one(one(button,'text_single'),'alwaystransparent').value,'yes','count must not intercept clicks');
 assert(one(button,'onclick').value.includes('ToggleFilteredCharacterInteractionMenu(Character.Self'));
 console.log('PASS: military background is mouse-transparent; clipped text/health and fixed menu slots do not overlap; portrait and handler preserved. Native mouse routing NOT_RUN.');
}
