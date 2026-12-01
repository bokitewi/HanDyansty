"use strict";
// Accepted civilian page migration: real roster guards/actions and bounded layouts.
// No CK3 engine or native cache initialization is simulated by these checks.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),cp=require('node:child_process');
const {read,parse,one}=require('./helpers/ck3_effect_harness');
const gui=s=>parse(s.replace(/\btypes\s+\w+\s*\{/g,'types = {').replace(/\btype\s+(\w+)\s*=\s*\w+\s*\{/g,'$1 = {').replace(/\b(blockoverride|block)\s+"([^"]+)"\s*\{/g,'$1_$2 = {'));
const walk=n=>[n,...(n.children||[]).flatMap(walk)],pair=(n,k)=>one(n,k).children.map(c=>Number(c.key));
const type=(t,id)=>one(one(t,'types'),id),over=(n,id)=>one(n,'blockoverride_'+id),block=(n,id)=>one(n,'block_'+id);
const named=(t,id)=>{const a=walk(t).filter(n=>n.children?.some(c=>c.key==='name'&&c.value==='"'+id+'"'));assert.equal(a.length,1,id);return a[0];};
const civilSource=read('gui/WJ_baiguan_people.gui'),civil=gui(civilSource),military=gui(read('gui/WJ_military_people.gui'));
const nobles=gui(read('gui/hd_nobles_secondary.gui')),royal=gui(read('gui/hd_royal_secondary.gui'));
const decls=Object.fromEntries([...civilSource.matchAll(/\btype\s+(\w+)\s*=\s*(\w+)\s*\{/g)].map(m=>[m[1],m[2]]));
for(const [id,parent,scale]of [['WJ_people_profile','WJ_mt_profile_card',1.05],['WJ_people_general','WJ_mt_general_card',1.05],['WJ_people_tile','WJ_mt_officer_tile',1.2]]){
 assert.equal(decls[id],'widget');assert.equal(Number(one(one(type(civil,id),parent),'scale').value),scale,'native contents scale inside an explicitly reserved physical box');
}
const tile=type(civil,'WJ_people_tile'),large=type(civil,'WJ_people_general'),profile=type(civil,'WJ_people_profile');
const tileBody=one(tile,'WJ_mt_officer_tile');
for(const card of [one(large,'WJ_mt_general_card'),one(profile,'WJ_mt_profile_card')]){
 assert(one(over(card,'profile_header_content'),'WJ_people_header'));
 assert.equal(one(over(card,'profile_actions_content'),'WJ_people_relation_actions').key,'WJ_people_relation_actions');
}
const header=type(civil,'WJ_people_header'),menu=type(civil,'WJ_people_menu_button');
assert(one(header,'text_multi').children.some(n=>n.value?.includes('WJ_GetCompactUIName')));
assert.deepEqual(one(one(header,'text_multi'),'size').children.map(n=>n.key),['125','100%'],'the same header fits both the 28-high general and 36-high focus card');
assert(125+52+25+4*6<=229.55,'name, health, action and both outer spacers fit the narrowest header');
assert(one(menu,'onclick').value.includes("ToggleFilteredCharacterInteractionMenu(Character.Self, WJBaiguanPersonMenuFilter)"));
assert(!civilSource.includes('DefaultOnCharacterRightClick'),'normal right-click stays on native portraits, never this dedicated button');
assert(!walk(over(tileBody,'officer_footer_content')).some(n=>n.key==='WJ_mt_military_strength'||n.value?.includes('WJMRName')));
assert(one(over(tileBody,'officer_portrait'),'WJ_people_small_person'));
assert.equal(one(over(tileBody,'officer_background_input'),'alwaystransparent').value,'yes','card decoration cannot intercept the adjacent action button');
const band=over(tileBody,'officer_name_age_content'),nameArea=named(band,'WJ_people_name_health_input'),hit=one(band,'WJ_people_menu_button');
assert.equal(one(nameArea,'scissor').value,'yes');assert.deepEqual(pair(nameArea,'size'),[95.75,23]);
assert.deepEqual(pair(hit,'position'),[97.75,0.5]);assert.deepEqual(pair(hit,'size'),[22,22]);
assert(97.75+22<=119.75&&0.5+22<=23,'entire button stays in the name/health parent');
assert(95.75<97.75,'name and health cannot overlap the action hit area');
const small=type(civil,'WJ_people_small_person');assert(one(small,'WJ_mt_gold_portrait'));
assert(!walk(small).some(n=>n.key==='WJ_people_menu_button'),'no stale portrait-corner action');
assert(!walk(type(civil,'WJ_people_relation_actions')).some(n=>n.key==='WJ_people_menu_button'),'large-card footer does not duplicate the header action');
assert.deepEqual(pair(tile,'size'),[148.5,195.6]);assert.deepEqual(pair(large,'size'),[260.4,308.7]);
const nativeFace=one(small,'WJ_mt_gold_portrait');assert.deepEqual(pair(nativeFace,'size'),[85,90]);assert.deepEqual(pair(nativeFace,'position'),[0,0]);
assert(walk(over(tileBody,'officer_footer_content')).some(n=>n.value?.includes("WJ_RelationToViewerLight', CouncilWindow.GetCharacter")));
for(const [id,fn]of [['WJ_people_tile','WJ_PeerName'],['WJ_people_kin_tile','WJ_NameChildPrefix'],['WJ_people_harem_tile','WJ_HaremRank']]){
 const n=type(civil,id),slot=id==='WJ_people_tile'?block(over(tileBody,'officer_vertical_text'),'people_vertical_text'):over(n,'people_vertical_text');
 assert(one(slot,'text').value.includes(fn));
 if(id!=='WJ_people_tile')assert(!n.children.some(c=>c.key==='blockoverride_officer_vertical_text'),'variants override the fresh civilian slot, not a consumed military block');
}
for(const [id,key]of [['WJ_people_heir_spouse_tile','WJ_royal_group_heir_spouses'],['WJ_people_heir_child_tile','WJ_royal_group_heir_children']]){
 const n=type(civil,id);assert.equal(one(over(n,'people_vertical_text'),'tooltip').value,key);assert(one(over(n,'people_vertical_text'),'text'));
 assert(!n.children.some(c=>c.key==='blockoverride_officer_vertical_text'));
}
const royalTile=type(civil,'WJ_people_royal_tile'),relation=one(over(royalTile,'people_tile_footer'),'text_single');
assert.equal(decls.WJ_people_royal_tile,'WJ_people_tile');
assert.equal(walk(over(royalTile,'people_tile_footer')).filter(n=>n.key==='text_single').length,1);
assert(one(relation.children.find(n=>n.key==='block_people_royal_relation'),'text').value.includes('WJ_RelationToViewerLight'));
assert(walk(type(civil,'WJ_royal_member_tile')).some(n=>n.value?.includes('WJ_RoyalKinshipRelation')));
assert.deepEqual(pair(relation,'size'),[113.75,25]);assert.equal(one(relation,'fontsize').value,'13');
assert(pair(relation,'position')[0]+pair(relation,'size')[0]<=123.75,'full relation footer stays within the small card');
for(const id of ['WJ_people_kin_tile','WJ_people_harem_tile','WJ_people_heir_spouse_tile','WJ_people_heir_child_tile']){
 assert.equal(decls[id],'WJ_people_royal_tile');
 assert(!walk(type(civil,id)).some(n=>n.key==='blockoverride_people_tile_role'),'royal/harem cannot reintroduce repeated footer rank');
}
assert.equal(walk(block(over(tileBody,'officer_footer_content'),'people_tile_footer')).filter(n=>n.key==='text_single').length,2,'nobles retain their original two-column footer');
// The same original visible-row guard must remove dead/foreign cached grants before grid layout.
const owner={};
for(const card of [tile,large])for(const valid of [false,true])for(const alive of [false,true])for(const same of [false,true]){
 const actual=vm.runInNewContext(one(card,'visible').value.slice(2,-2),{Character:{IsValid:valid,IsAlive:alive,GetTopLiege:same?owner:{}},CouncilWindow:{GetCharacter:owner},And:(a,b)=>a&&b,ObjectsEqual:(a,b)=>a===b});
 assert.equal(actual,valid&&alive&&same);
}
const root=(t,id)=>named(t,id),inside=(n,parent)=>pair(n,'position').every((v,i)=>v>=0&&v+pair(n,'size')[i]<=pair(parent,'size')[i]);
for(const [file,t,id]of [['hd_nobles_secondary',nobles,'hd_nobles_secondary_frame'],['hd_royal_secondary',royal,'hd_royal_secondary_frame']]){
 const before=gui(cp.execFileSync('git',['show','HEAD:gui/'+file+'.gui'],{cwd:path.join(__dirname,'..'),encoding:'utf8'}));
 for(const k of ['visible','enabled','size','position','layer','using','datacontext','allow_outside']){
  const original=one(root(before,id),k).value;
  const expected=file==='hd_nobles_secondary'&&k==='size'?original.replaceAll("ScaleToFitElementInside('(int32)1728', '(int32)1040')","Multiply_float('(float)0.94', ScaleToFitElementInside('(int32)1728', '(int32)1040'))"):original;
  assert.equal(one(root(t,id),k).value,expected,'preserve existing root except requested94% noble scale '+k);
 }
 if(file==='hd_nobles_secondary')assert(one(named(t,'hd_nobles_secondary_canvas'),'scale').value.includes("Multiply_float('(float)0.94'"));
 const starts=n=>walk(root(n,id)).filter(x=>x.key==='on_start').map(x=>x.value).filter(v=>v.includes('.Execute('));
 assert.deepEqual(starts(t),starts(before),'existing rebuild/refresh timing remains intact');
 const close=one(named(t,file==='hd_nobles_secondary'?'hd_nobles_secondary_canvas':'hd_royal_secondary_canvas'),'button_close');
 assert.equal(one(close,'onclick').value,"\"[GetVariableSystem.Clear('hd_secondary_royal_page')]\"");
 assert(one(close,'shortcut').value.includes('wj_mt_subordinate_head')&&one(close,'shortcut').value.includes('WJ_dd_ui_officers_visible'),'Esc yields to higher officer popups');
}
const nc=named(nobles,'hd_nobles_secondary_canvas'),nr=named(nobles,'hd_nobles_roster'),nt=named(nobles,'hd_nobles_title');
assert(inside(nr,nc)&&inside(nt,nc));assert(pair(nt,'position')[1]+pair(nt,'size')[1]<pair(nr,'position')[1]);
assert.equal(walk(nobles).filter(n=>n.key==='scrollbox').length,1);
for(const id of ['hd_nobles_background','hd_nobles_title']){
 const n=named(nobles,id),file=one(n,'texture').value.slice(1,-1),png=fs.readFileSync(path.join(__dirname,'..',file));
 assert.equal(png.subarray(1,4).toString(),'PNG');assert.equal(png[25],6);assert(png.readUInt32BE(16)>=pair(n,'size')[0]);
}
const group=type(civil,'WJ_people_group'),grid=walk(group).find(n=>n.key==='dynamicgridbox');
assert.equal(one(group,'layoutpolicy_vertical').value,'growing');assert.equal(one(grid,'ignoreinvisible').value,'yes');assert.equal(one(grid,'layoutpolicy_horizontal').value,'growing');
for(const card of [tile,large])assert.equal(one(card,'layoutpolicy_vertical').value,'fixed');
const listNames=t=>[...new Set(walk(t).filter(n=>n.key==='datamodel').map(n=>/GetList\('([^']+)'\)/.exec(n.value)?.[1]).filter(Boolean))].sort();
assert.deepEqual(listNames(nobles),['wj_roster_kings','wj_roster_marquises','wj_roster_noble_dukes']);
assert.deepEqual(listNames(royal),['consorts','dowagers','grand_dowagers','heir_children','heir_spouses','widows','parents','close_men','close_women','dynasty_men','dynasty_women','prince_candidates','empress_candidates'].map(n=>'wj_roster_'+n).sort());
assert(!walk(nobles).some(n=>n.key==='hd_nobles_group'),'no Duke-default intermediate alias that consumes the group override slots');
const nobleGroups=walk(nobles).filter(n=>n.key==='WJ_people_group');assert.equal(nobleGroups.length,3);
for(const [i,title,list,probe,cols,card]of [
 [0,'WJ_royal_group_all_kings','wj_roster_kings','hd_nobles_kings_present',2,'WJ_people_general'],
 [1,'WJ_royal_group_noble_dukes','wj_roster_noble_dukes','hd_nobles_dukes_present',4,'WJ_people_tile'],
 [2,'WJ_royal_group_marquises','wj_roster_marquises','hd_nobles_marquises_present',4,'WJ_people_tile']
]){
 const n=nobleGroups[i];
 for(const slot of ['people_group_size','group_title','group_empty','group_roster','group_columns','group_item']){assert(over(n,slot));assert.equal(walk(group).filter(b=>b.key==='block_'+slot).length,1,'override a slot declared by the direct base');}
 assert.equal(one(over(n,'group_title'),'text').value,title);assert(one(over(n,'group_roster'),'datamodel').value.includes("GetList('"+list+"')"));
 assert(one(over(n,'group_empty'),'visible').value.includes("GetScriptedGui('"+probe+"')"));assert.equal(Number(one(over(n,'group_columns'),'datamodel_wrap').value),cols);
 assert.equal(one(one(over(n,'group_item'),'item'),card).key,card);assert.deepEqual(pair(over(n,'people_group_size'),'size'),[684,0]);
}
for(const n of [...nobleGroups,...walk(royal).filter(n=>n.key==='WJ_people_group')]){
 const item=one(over(n,'group_item'),'item');assert.equal(item.children.length,1);assert.equal(one(item.children[0],'datacontext').value,'"[Scope.GetCharacter]"');
 const cols=Number(one(over(n,'group_columns'),'datamodel_wrap').value),width=pair(over(n,'people_group_size'),'size')[0];
 const card=item.children[0],id=card.key,big=id==='WJ_people_general'||id==='WJ_royal_respected_person',isRoyal=/^WJ_royal_.*tile$/.test(id);
 const margin=k=>Number(card.children.find(n=>n.key===k)?.value??(big||isRoyal?4:3.125));
 assert(cols*((big?260.4:isRoyal?170:148.5)+margin('margin_left')+margin('margin_right'))<=width,'a full row fits its own group without shrinking cards');
}
assert(2*(260.4+8)<=684&&4*(148.5+6.25)<=684);
for(const page of ['clan','harem']){
 const t=named(royal,'hd_royal_'+page+'_layout'),scroll=named(t,'WJ_people_'+page+'_roster'),focus=named(t,page==='clan'?'hd_royal_heir':'hd_royal_empress'),tabs=named(t,'WJ_people_'+page+'_tabs');
 assert.equal(walk(t).filter(n=>n.key==='scrollbox').length,page==='clan'?5:1,'clan has one East Palace list and two independent lists per gender page; harem keeps its one region');
 assert(!walk(scroll).includes(focus),'primary portrait stays outside the scroll');
 assert(inside(scroll,named(royal,'hd_royal_secondary_canvas'))&&inside(focus,named(royal,'hd_royal_secondary_canvas')));
 assert(pair(tabs,'position')[1]+pair(tabs,'size')[1]<pair(scroll,'position')[1]);
 assert(pair(scroll,'position')[0]+pair(scroll,'size')[0]<=1320&&pair(scroll,'position')[1]+pair(scroll,'size')[1]<=1040,'rail remains on white paper');
 const buttons=walk(tabs).filter(n=>n.key==='WJ_people_tab'),key='WJ_people_'+page+'_filter';assert.equal(buttons.length,3);
 for(const value of ['',...(page==='clan'?['family','palace','clan']:['current','former']),'obsolete']){
  const values=new Map([[key,value]]),ctx={GetVariableSystem:{HasValue:(k,v)=>values.get(k)===v,Set:(k,v)=>values.set(k,v),Clear:k=>values.delete(k)},Not:a=>!a,Or:(a,b)=>a||b};
  const ev=v=>vm.runInNewContext(v.slice(2,-2),ctx);
  assert.equal(buttons.filter(b=>ev(one(over(b,'people_tab_selected'),'visible').value)).length,1,'exactly one category selected');
  for(const b of buttons){for(const click of over(b,'people_tab_click').children.filter(n=>n.key==='onclick'))ev(click.value);assert(ev(one(over(b,'people_tab_selected'),'visible').value),'click selects its matching category');}
 }
 const current=page==='clan'?'hd_dragon_heir_current':'hd_dragon_empress_current';assert(walk(focus).filter(n=>n.key==='visible'&&n.value.includes(current)).length===3,'current portrait and removal action share a guard; vacancy is complementary');
 assert.equal(walk(focus).filter(n=>n.key==='WJ_people_profile').length,1);
 assert.equal(walk(focus).filter(n=>n.key==='WJ_royal_vacancy').length,1);
 const removal=walk(focus).find(n=>n.key==='button_standard');assert(removal);
 assert(one(removal,'onclick').value.includes("GetScriptedGui('WJ_ty_royal_ui_")&&one(removal,'onclick').value.includes('.Execute'),'removal prepares the guarded Han deliberation; foreign route keeps its native confirmation');
}
// Empty-state probes use the same living/top-liege guard as each rendered item.
const sg=()=>Object.fromEntries(parse(read('common/scripted_guis/WJ_royal_roster_guis.txt')).children.map(n=>[n.key,n]));
for(const name of ['sons','daughters','princesses','heir_spouses','heir_children','grand_dowagers','dowagers','widows']){
 const n=sg()['WJ_people_'+name+'_present'],probe=one(one(n,'is_shown'),'any_in_list');
 assert.equal(one(probe,'variable').value,'wj_roster_'+name);assert.equal(one(probe,'is_alive').value,'yes');assert.equal(one(probe,'top_liege').value,'root');
 assert(!n.children.some(c=>c.key==='effect'),'display checks cannot mutate roster membership');
}
const loc=fs.readFileSync(path.join(__dirname,'../localization/simp_chinese/ui/WJ_royal_pages_l_simp_chinese.yml'));
assert.deepEqual([...loc.subarray(0,3)],[239,187,191],'localization retains UTF-8 BOM');
for(const key of ['WJ_people_focus_heir','WJ_people_focus_empress','WJ_people_clan_note','WJ_people_harem_note'])assert(loc.toString('utf8').includes(' '+key+':0 "'));
for(const value of ['','palace','family','clan','obsolete']){
 const ctx={GetVariableSystem:{HasValue:(k,v)=>k==='WJ_people_clan_filter'&&v===value},Not:a=>!a,Or:(a,b)=>a||b};
 const ev=n=>vm.runInNewContext(one(n,'visible').value.slice(2,-2),ctx);
 assert.equal([named(royal,'WJ_royal_east_palace'),named(royal,'WJ_royal_family_roster'),named(royal,'WJ_royal_clan_roster')].filter(ev).length,1,'exactly one clan scrolling pane can be active');
}
const member=type(civil,'WJ_royal_member_tile');assert(!one(member,'visible').value.includes('GetTopLiege'));
assert.equal(one(one(member,'WJ_people_royal_tile'),'visible').value,'"[And(Character.IsValid, Character.IsAlive)]"','foreign dynasty members remain visible inside their actual portrait wrapper');
for(const id of ['WJ_royal_family_roster','WJ_royal_clan_roster'])assert(inside(named(royal,id),named(royal,'hd_royal_secondary_canvas')));
const divider=named(royal,'WJ_royal_gender_divider');assert.equal(one(divider,'alwaystransparent').value,'yes');
assert(inside(divider,named(royal,'hd_royal_secondary_canvas')));
for(const value of ['', 'palace','family','clan']){
 const shown=vm.runInNewContext(one(divider,'visible').value.slice(2,-2),{GetVariableSystem:{HasValue:(k,v)=>v===value},Or:(a,b)=>a||b});
 assert.equal(shown,['family','clan'].includes(value),'divider appears only on the two gender-split pages');
}
for(const id of ['WJ_royal_family_roster','WJ_royal_clan_roster']){
 const page=named(royal,id);assert.equal(page.key,'widget','gender pages must have an absolute-positioned root, not a shared measuring hbox');
 assert.equal(one(page,'scissor').value,'yes');assert(!page.children.some(n=>['hbox','vbox','scrollbox'].includes(n.key)));
 const blocks=page.children.filter(n=>n.key==='widget');assert.equal(blocks.length,2);
 const lists=id.includes('family')?['close_men','close_women']:['dynasty_men','dynasty_women'];
 blocks.forEach((section,i)=>{
  assert.deepEqual(pair(section,'position'),[i*575,0]);assert.deepEqual(pair(section,'size'),[540,530]);assert(inside(section,page));
  assert.equal(one(section,'parentanchor').value,'top|left');assert.equal(one(section,'widgetanchor').value,'top|left');
  assert.equal(one(section,'scissor').value,'yes','independent viewport clips cards before they can enter the middle gap');
  const scroll=one(section,'scrollbox');assert(inside(scroll,section));assert.deepEqual(pair(scroll,'position'),[0,34]);
  const title=section.children.find(n=>n.key==='text_single');assert(title&&inside(title,section));
  assert(pair(title,'position')[1]+pair(title,'size')[1]<=pair(scroll,'position')[1],'fixed gender heading stays outside its list');
  const content=over(scroll,'scrollbox_content');assert.equal(content.children.length,1);
  const isClan=id==='WJ_royal_clan_roster';
  const grid=one(content,isClan?'fixedgridbox':'dynamicgridbox');assert.equal(one(grid,'datamodel_wrap').value,'3');
  if(isClan){
   assert(!grid.children.some(n=>['position','parentanchor','widgetanchor'].includes(n.key)),'the native scroll layout determines grid position');
   const row=Number(one(grid,'addrow').value), column=Number(one(grid,'addcolumn').value);
   const [width,height]=pair(scroll,'size');
   assert(3*column+12+8+4<=width,'the three columns reserve room for the native scrollbar');
   assert(2*row+20<=height&&3*row+20>height,'the third row expands the native scroll range');
  }
  assert(one(grid,'datamodel').value.includes("GetList('wj_roster_"+lists[i]+"')"));
  const card=one(one(grid,'item'),'WJ_royal_member_tile');assert.equal(one(card,'datacontext').value,'"[Scope.GetCharacter]"');
  if(!isClan){
   assert.equal(one(card,'margin_left').value,'1');assert.equal(one(card,'margin_right').value,'1');
  }
  assert(3*172+12+8<=pair(scroll,'size')[0],'three unchanged cards, native 12px scrollbar and margins all fit');
 });
 const pageX=pair(page,'position')[0],lineX=pair(divider,'position')[0];
 assert(pageX+540<lineX&&lineX+pair(divider,'size')[0]<pageX+575,'decorative divider sits entirely between the independent viewports');
}
console.log('PASS: independent fixed/clipped male and female blocks, separate native scroll lists, three unchanged cards per side, fixed headings and a purely decorative middle gap. Native rendering NOT_RUN.');
assert(loc.toString('utf8').includes(' wj_palace_management_filter_tag_desc:0 "'));
console.log('PASS: dedicated palace menu, enlarged reserved card boxes, health-adjacent hit areas, original heir/empress candidate/removal actions,94% noble window scale, foreign-family guard, original artwork/roots/rosters, 2/3/4/5-column bounds and scroll/Esc reserves. CK3 NOT_RUN.');

// Evaluate the actual shared row visibility, including favourites and military rows.
{
 const menuTree=gui(read('gui/interaction_templates.gui')),row=named(walk(menuTree).find(n=>n.key==='dynamicgridbox_interaction_list'),'interaction_widget'),predicate=one(row,'visible').value.slice(2,-2);
 const ids=['WJ_royal_peer_grant_interaction','WJ_royal_peer_revoke_interaction','WJ_harem_rank_interaction','QianSan_chuGong_interaction','SanGong_ShiQin'];
 for(const filtered of [false,true])for(const id of [...ids,'WJ_mt_pick_title_source','gift_interaction']){
  const shown=vm.runInNewContext(predicate,{CharacterInteractionMenuWindow:{IsFiltered:filtered},InteractionItem:{IsCharacterInteraction:true,GetCharacterInteraction:id},GetCharacterInteraction:k=>k,Or:(a,b)=>a||b,Not:a=>!a,ObjectsEqual:(a,b)=>a===b});
  assert.equal(shown,filtered||id==='gift_interaction','ordinary/favourite menus hide only card-owned actions, while military filter remains intact');
 }
 const definitions=files=>files.flatMap(f=>parse(read(f)).children);
 const all=definitions(['common/character_interactions/WJ_peerage_interactions.txt','common/character_interactions/WJ_harem_interactions.txt','common/character_interactions/WJ_tianjia_royal_interactions.txt']);
 assert.deepEqual(all.filter(n=>n.children?.some(c=>c.key==='filter_tags'&&c.children.some(x=>x.key==='wj_palace_management'))).map(n=>n.key).sort(),ids.sort());
 for(const id of ['CeLi_taizi_interaction','FeiChu_taizi_interaction','SanGong_CeliHuanghou_interaction','SanGong_divorce_character_interaction']){
  const n=all.find(n=>n.key===id);assert.equal(one(n,'hidden').value,'yes');assert(!n.children.some(c=>c.key==='filter_tags'),'future Tingyi appointment/deposition routes are excluded from this batch');
 }
 assert(!walk(member).some(n=>n.key==='button_standard'||n.key==='WJ_royal_peer_actions'),'no leftover blank footer action target');
}
console.log('PASS: palace-only native filtered menu excludes all four deferred heir/empress actions; normal portrait right-click and military filters retain their own rows.');
