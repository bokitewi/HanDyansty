"use strict";
// Prevent the observed old-five-type / blank-county contract switch on file reload.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {read,parse,byName,one,runner}=require('./helpers/ck3_effect_harness');
const dir='common/subject_contracts/contracts';
const sources=fs.readdirSync(dir).filter(f=>f.endsWith('.txt')).map(f=>[path.posix.join(dir,f),read(path.posix.join(dir,f))]);
const definitions=sources.flatMap(([file,source])=>parse(source).children.map(node=>({file,node})));
const province=definitions.filter(({node})=>node.key==='celestial_provinces');
assert.equal(province.length,1,'one source must own province types; two definitions make reload order change rules');
assert.equal(province[0].file,dir+'/zz_WJ_celestial_provinces.txt');
const selected=province[0].node,levels=one(selected,'obligation_levels');
assert.deepEqual(levels.children.map(n=>n.key),['celestial_province_standard','celestial_province_industrial','celestial_province_metropolitan','celestial_province_military','celestial_province_protectorate','WJ_celestial_province_sili','hd_warlord','WJ_zhoumu_grant']);
const engine=runner({effects:{},triggers:{},values:{}});
for(const tier of [2,3,4]){
 const subject={highest_held_title_tier:tier,main_administrative_tier:3,min_title_maa_tier:3,is_landless_ruler:false,governmentFlags:['government_is_celestial']};
 assert(engine.check(one(selected,'is_shown').children,subject,{root:subject,subject}),'celestial county/duke/king contract options remain visible');
 subject.governmentFlags=[];
 if(tier===2)assert(!engine.check(one(selected,'is_shown').children,subject,{root:subject,subject}),'keep the native non-celestial county boundary');
}
// Whole-file reload of either title-ministry file or custom province file must yield the same definition.
for(const order of [sources,[...sources].reverse()]){
 const merged=Object.assign({},...order.map(([file,text])=>byName(parse(text))));
 assert.deepEqual(one(merged.celestial_provinces,'obligation_levels').children.map(n=>n.key),levels.children.map(n=>n.key));
}

const charter = byName(levels);
for (const [name,parent] of [
 ['celestial_province_industrial','celestial_province_standard'],
 ['celestial_province_metropolitan','celestial_province_standard'],
 ['WJ_zhoumu_grant','celestial_province_military'],
 ['celestial_province_protectorate','celestial_province_military'],
 ['hd_warlord','celestial_province_military'],
]) assert.equal(one(charter[name],'parent').value,parent);
const farm=charter.celestial_province_industrial;
const flags=node=>node.children.filter(n=>n.key==='flag').map(n=>n.value);
assert.deepEqual(flags(farm),['celestial_province_industrial','celestial_civil_appointment','province_civilian']);
assert.equal(one(farm,'appointment_trait_flag').value,'civilian_province');
assert.equal(one(farm,'enable_title_maa').value,'no');
assert.deepEqual(Object.fromEntries(one(farm,'subject_modifier').children.map(n=>[n.key,Number(n.value)])),{
 levy_reinforcement_rate:0.15, prosperity_growth_factor:0.12, domain_tax_mult:-0.05,
 levy_size:-0.05, build_speed:-0.05, build_gold_cost:-0.08,
});
const zhoumu=charter.WJ_zhoumu_grant;
assert.ok(flags(zhoumu).includes('celestial_military_appointment'));
assert.ok(flags(zhoumu).includes('WJ_zhoumu_granted'));
assert.equal(one(one(zhoumu,'subject_modifier'),'monthly_treasury_from_salary_budget_mult').value,'0.25');
assert.equal(one(one(zhoumu,'subject_modifier'),'men_at_arms_title_cap').value,'1');
assert.equal(one(definitions.find(x=>x.node.key==='WJ_zhoumu').node,'display_mode').value,'hidden');

const primitives = {
 hd_warlord_trigger:c=>Boolean(c.warlord),
 NAND:(c,s,n)=>!contractEngine.check(n.children,c,s),
 WJ_dd_contract_head_lock_trigger:(c)=> Boolean(c.districtHead),
 vassal_contract_has_flag:(c,_,n)=>c.contractFlags?.includes(n.value),
 has_situation_top_phase_parameter:(c,_,n)=>c.parameters.includes(n.value),
 any_vassal:(c,_,n)=>c.usedSlots < ({celestial_province_metropolitan_max_value:5,celestial_province_protectorate_max_value:5}[n.children[0].value] ?? Number(n.children[0].value)),
 'situation:dynastic_cycle':(_,scopes,n)=>contractEngine.check(n.children,scopes['situation:dynastic_cycle'],scopes),
 exists:(_,scopes,n)=>scopes[n.value]!=null,
};
const routeTriggers=byName(parse(read('common/scripted_triggers/WJ_ty_route_triggers.txt')));
const contractEngine=runner({effects:{},triggers:routeTriggers,values:{},primitives});
const subject={governmentFlags:['government_is_celestial'],is_landed:true,is_landless_ruler:false,highest_held_title_tier:3};
const liege={highest_held_title_tier:4,usedSlots:0};
const dynastic={parameters:[]};
const valid=(name)=>contractEngine.check(one(charter[name],'is_valid').children,subject,{
 subject,liege,'situation:dynastic_cycle':dynastic,
});
const warlordShown=c=>contractEngine.check(one(charter.hd_warlord,'is_shown').children,c,{subject:c});
assert(warlordShown(subject),'ordinary celestial subjects must have a visible warlord card');
assert(!valid('hd_warlord'),'a visible card still cannot convert ordinary subjects');
assert(!warlordShown({...subject,governmentFlags:[]}),'keep it hidden for other ordinary governments');
assert(warlordShown({...subject,governmentFlags:[],warlord:true}),'preserve visibility for an existing warlord');
const currentWarlord={...subject,warlord:true,contractFlags:['hd_warlord']};
assert(!contractEngine.check(one(selected,'can_be_changed').children,currentWarlord,{subject:currentWarlord}),
 'an active warlord charter is still locked against editing');
assert.ok(valid('celestial_province_industrial'),'a kingdom may grant the civil farm to a duke');
liege.usedSlots=1;
assert.ok(!valid('celestial_province_industrial'),'the second direct farm is blocked under a kingdom');
liege.highest_held_title_tier=5;
assert.ok(valid('celestial_province_industrial'),'an emperor with one farm can grant another');
subject.highest_held_title_tier=4;
assert.ok(!valid('celestial_province_industrial'),'a king cannot adopt the farm');
liege.highest_held_title_tier=6;
liege.usedSlots=0;
assert.ok(!valid('celestial_province_protectorate'),'kingdom tier alone does not bypass the phase requirement');
dynastic.parameters.push('dynastic_cycle_hegemon_increased_protectorate_limit');
assert.ok(valid('celestial_province_protectorate'),'an eligible king can select the protectorate in its unlocked phase');
assert.ok(!valid('celestial_province_metropolitan'));
dynastic.parameters.push('dynastic_cycle_hegemon_increased_metropolitan_limit');
assert.ok(!valid('celestial_province_metropolitan'),'the metropolitan charter stays duchy-only');
subject.highest_held_title_tier=3;
assert.ok(valid('celestial_province_metropolitan'));
subject.districtHead=true;
assert.ok(!valid('celestial_province_metropolitan'),'the civil subtypes cannot bypass the district military lock');
assert.ok(!valid('celestial_province_industrial'));

const gui=read('gui/interaction_modify_vassal_window.gui');
const guiTree=parse(gui.replace(/\b(types|template)\s+\w+\s*\{/g,'types = {')
 .replace(/\btype\s+(\w+)\s*=\s*\w+\s*\{/g,'$1 = {')
 .replace(/\b(blockoverride|block)\s+"([^"]+)"\s*\{/g,'$1_$2 = {'));
const descendants=n=>[n,...(n.children||[]).flatMap(descendants)];
const guiNodes=descendants(guiTree);
const ordinaryBaseRow=guiNodes.find(n=>n.key==='hbox'&&n.children?.some(x=>x.key==='name'&&x.value==='"WJ_province_base_row"'));
const slots=ordinaryBaseRow.children.filter(n=>n.key==='hbox_WJ_province_base_slot');
assert.deepEqual(slots.map(n=>one(one(n,'blockoverride_WJ_province_base_option'),'visible').value.match(/'([^']+)_short'/)[1]),[
 'celestial_province_standard','celestial_province_military','WJ_celestial_province_sili',
]);
const baseSlot=guiNodes.find(n=>n.key==='hbox_WJ_province_base_slot'&&n.children?.some(x=>x.key==='datamodel'));
const frame=one(one(one(baseSlot,'item'),'widget'),'icon');
assert.equal(one(frame,'using').value,'Background_Frame_Gold');
assert.equal(one(frame,'alwaystransparent').value,'yes');
const childOptions=guiNodes.find(n=>n.key==='vbox'&&n.children?.some(x=>x.key==='name'&&x.value==='"WJ_province_child_options"'));
const childCards=descendants(childOptions).filter(n=>n.key==='widget_WJ_province_child');
assert.deepEqual(childCards.map(n=>one(n,'visible').value.match(/'([^']+)_short'/)[1]),[
 'celestial_province_industrial','celestial_province_metropolitan','WJ_zhoumu_grant','celestial_province_protectorate','hd_warlord',
]);
const child=guiNodes.find(n=>n.key==='widget_WJ_province_child'&&n.children?.some(x=>x.key==='size'));
assert.deepEqual(one(one(child,'icon'),'size').children.map(n=>n.key),['38','38']);
assert.match(one(one(child,'icon'),'texture').value,/GetIcon/);
assert.equal(descendants(child).filter(n=>n.key==='onclick'&&n.value.includes('SelectObligationLevel')).length,2);
assert.match(gui, /SubjectContract.GetAdminDivisionShortName, Localize\( 'hd_warlord_short' \)/);
assert.doesNotMatch(gui,/京畿没有子契约/);
const iconOf=level=>one(level,'icon').value.replaceAll('"','');
const warlordIcon=iconOf(charter.hd_warlord);
assert.notEqual(warlordIcon,iconOf(charter.celestial_province_military));
assert.notEqual(warlordIcon,iconOf(zhoumu));
for(const file of [warlordIcon,iconOf(zhoumu)]){
 const badge=fs.readFileSync(path.resolve(__dirname,'..',file));
 assert.equal(badge.subarray(0,4).toString(),'DDS ');
 assert.equal(badge.subarray(84,88).toString(),'DXT5');
 assert.deepEqual([badge.readUInt32LE(16),badge.readUInt32LE(12)],[128,128]);
}
assert.match(read('localization/simp_chinese/replace/zz_WJ_province_contracts_l_simp_chinese.yml'),/WJ_province_child_options:0 "别制"/);

assert.doesNotMatch(gui, /vbox_WJ_sanjie|widget_WJ_privilege_checkbox|WJ_contract_military_hanjin/);
assert.match(read('localization/simp_chinese/replace/zz_WJ_province_contracts_l_simp_chinese.yml'), /celestial_province_industrial_short:0 "屯田"/);
console.log('PASS: stable province IDs, mutually exclusive child charters, civil Tuntian numbers/tier/cap, original dynastic gates, district lock and native checkbox wiring. CK3 rendering NOT_RUN.');
