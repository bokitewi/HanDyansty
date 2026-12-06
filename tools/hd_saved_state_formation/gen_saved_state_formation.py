# -*- coding: utf-8 -*-
"""设立旧州决议（hd_form_saved_k_*）生成器。2026-11-27

照原版 restore_old_vasconia_decision 的写法：
    calc_true_if = { amount >= N  completely_controls = title:d_X ... }
游戏会原生显示「至少满足以下 N 项」并逐郡打勾。

用法（在 mod 根目录）：python tools/hd_saved_state_formation/gen_saved_state_formation.py
生成（整文件覆盖）：
  common/decisions/hd_saved_state_formation_decisions.txt
  common/scripted_triggers/hd_saved_state_formation_triggers.txt
  common/script_values/hd_saved_state_formation_values.txt
  common/scripted_effects/hd_saved_state_formation_effects.txt
  localization/<lang>/hd_saved_state_formation_list_l_<lang>.yml
2026-11-28 起合为一个决议 hd_form_saved_state_decision（子选项=各州，照原版招募宫廷职位）。
各州标题/描述等旧键仍在 hd_saved_state_formation_l_* 与 zz_tr_* 里，不动。
"""
import os

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))

# (州, sort_order, 门槛, 计入门槛的郡, 只改法理不计门槛的郡)
# 门槛保持旧版「全数减一/减二」。d_luoyang 现无法理县，completely_controls 判空郡恒真，
# 故不计入门槛；洛州按用户定为 5/5（五郡全要）。
STATES = [
    ('k_yongzhou', 3100, 6, ['d_xiabeidi', 'd_changcheng', 'd_shangjun_sili', 'd_xinping', 'd_anding', 'd_pingliang', 'd_fengyi'], []),
    ('k_qinzhou', 3101, 6, ['d_long1', 'd_tianshui', 'd_guangwei', 'd_taoxi1', 'd_wudou', 'd_yinping1', 'd_xiangwu1'], []),
    ('k_hezhou', 3102, 4, ['d_longdong', 'd_jincheng', 'd_longxi', 'd_nanan', 'd_xiping'], []),
    ('k_luozhou', 3103, 5, ['d_henan', 'd_hongnong', 'd_hedong', 'd_shangluo', 'd_henan_yuzhou'], ['d_luoyang']),
    ('k_sizhou', 3104, 4, ['d_ji', 'd_weijun_sili', 'd_weijun', 'd_yangping_yanzhou', 'd_henei'], []),
    ('k_uuii_bingzhou', 3105, 10, ['d_xinxing', 'd_taiyuan', 'd_xihe', 'd_shangdang', 'd_dingxiang', 'd_xihe_sili', 'd_pingyang', 'd_shangdang_sili', 'd_jianxing', 'd_wuxiang', 'd_yanmen_youzhou', 'd_daijun'], []),
    ('k_jiangzhou', 3106, 11, ['d_jinanjun', 'd_taibei', 'd_nanhai_jiangzhou', 'd_jianan', 'd_linhai_jiangzhou', 'd_linchuan', 'd_nankang', 'd_luling', 'd_poyang', 'd_xindou_jiangzhou', 'd_yuzhang', 'd_jianan_yangzhou', 'd_ancheng'], []),
    ('k_xiangzhou', 3107, 8, ['d_xiangdong', 'd_guiyang', 'd_yingyang', 'd_hengyang', 'd_lingling', 'd_shaoling', 'd_changsha', 'd_jiangxia', 'd_hengyang_jingzhou'], []),
    ('k_suozhou', 3108, 10, ['d_shangjun', 'd_tiefu', 'd_hexi', 'd_shuofang', 'd_tuoba', 'd_yunzhong', 'd_xuegan', 'd_beidi_bingzhou', 'd_zhaoxing', 'd_beidi', 'd_hexixianbei_liangzhou', 'd_wuhai'], []),
    # 2026-12-03 加新日南郡 d_rinan（tools/hd_rinan），用户定计入门槛：七郡至少六郡
    ('k_uuii_jiaozhou', 3109, 6, ['d_jiuzhen', 'd_dianbian', 'd_jiaozhi', 'd_hepu_jiaozhou', 'd_wuping', 'd_hepu', 'd_rinan'], []),
    ('k_yingzhou', 3110, 7, ['d_anlu', 'd_jingling', 'd_qichun', 'd_xinye', 'd_nanyang', 'd_yiyang', 'd_anfeng', 'd_nanjun'], []),
    ('k_pingzhou', 3111, 7, ['d_daifangjun', 'd_liaodong', 'd_yuwen', 'd_xuantu', 'd_changli', 'd_dongwuhuan', 'd_lelang', 'd_daifang'], []),
    # 2026-11-28 新增：k_uuii_guangzhou 无法理郡，取交州法理下除交州决议六郡外的其余十一郡
    ('k_uuii_guangzhou', 3112, 10, ['d_nanhai', 'd_cangwu', 'd_yulin', 'd_guilin', 'd_gaoliang', 'd_shian', 'd_guiyang_guangzhou', 'd_cangwu_xiangzhou', 'd_dongguanjun', 'd_zhuya', 'd_xinggu_guangzhou'], []),
]

CN_NUM = {1: '一', 2: '二', 3: '三', 4: '四', 5: '五', 6: '六', 7: '七', 8: '八', 9: '九',
          10: '十', 11: '十一', 12: '十二', 13: '十三', 14: '十四'}
I = '    '
HEADER = '# 由 tools/hd_saved_state_formation/gen_saved_state_formation.py 生成，勿手改。\n'


def write(rel, text):
    path = os.path.join(ROOT, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8-sig', newline='\n') as f:
        f.write(text)
    print('wrote', rel)


def calc_block(th, duchies, ind):
    lines = [ind + 'calc_true_if = {', ind + I + 'amount >= %d' % th]
    lines += [ind + I + 'completely_controls = title:%s' % d for d in duchies]
    lines.append(ind + '}')
    return lines


ITEM_ICON = 'gfx/interface/icons/message_feed/titles.dds'
DEC = 'hd_form_saved_state_decision'

# 总决议自身的本地化（各州的标题/描述旧键仍复用）
NEW_LOC = {
    'simp_chinese': {
        DEC: '设立州府',
        DEC + '_desc': '天下州郡，旧名犹在，统属却已散乱。凡我已据有其大半诸郡之州，皆可召集属吏，重定州府，使政令复有所归。',
        DEC + '_tooltip': '统合旧辖诸郡，设立一州',
        DEC + '_confirm': '立州定制。',
        DEC + '_next_step': '选择州名',
        DEC + '_effect': '你执掌所选之州，其旧辖诸郡改归该州的[de_jure|E]统属',
        DEC + '_any_ready_tt': '至少有一州已满足设立条件',
    },
    'english': {
        DEC: 'Establish a Province',
        DEC + '_desc': 'The old provinces still have their names, but their commanderies have long been scattered. Wherever I already hold most of a province, I can summon officials and restore its seat of government.',
        DEC + '_tooltip': 'Unite the old commanderies and establish a province',
        DEC + '_confirm': 'Establish it.',
        DEC + '_next_step': 'Choose Province',
        DEC + '_effect': 'You become holder of the chosen province, and its old commanderies become [de_jure|E] part of it',
        DEC + '_any_ready_tt': 'At least one province meets the requirements',
    },
}


def gen():
    trg, val, eff = [HEADER], [HEADER], [HEADER]
    items, shown_or, valid_or, effect_if = [], [], [], []
    loc = {'simp_chinese': [], 'english': [], 'japanese': [], 'korean': []}
    for k, sort, th, req, extra in STATES:
        assert 0 < th <= len(req), k
        alld = req + extra
        opt = 'hd_saved_%s_option' % k
        # ---- 子选项
        items += [
            I * 2 + 'item = {',
            I * 3 + 'value = %s' % opt,
            I * 3 + 'is_shown = { hd_saved_%s_shown_trigger = yes }' % k,
            I * 3 + 'is_valid = {',
        ]
        items += calc_block(th, req, I * 4)
        items += [
            I * 3 + '}',
            I * 3 + 'current_description = hd_form_saved_%s_decision_option_desc' % k,
            I * 3 + 'localization = hd_form_saved_%s_decision' % k,
            I * 3 + 'icon = "%s"' % ITEM_ICON,
            I * 3 + 'ai_chance = { value = 0 }',
            I * 2 + '}',
        ]
        shown_or.append(I * 3 + 'hd_saved_%s_shown_trigger = yes' % k)
        valid_or.append(I * 4 + 'hd_saved_%s_can_form_trigger = yes' % k)
        effect_if.append(I * 3 + '%s = { limit = { scope:%s = yes } hd_saved_%s_form_effect = yes }'
                         % ('if' if not effect_if else 'else_if', opt, k))
        # ---- trigger
        trg += ['hd_saved_%s_shown_trigger = {' % k,
                I + 'title:%s = { NOT = { exists = holder } }' % k,
                I + 'hd_cycle_title_creation_allowed_trigger = { TITLE = title:%s }' % k,
                I + 'hd_saved_%s_controlled_duchies_value >= 1' % k,
                '}', '']
        trg += ['hd_saved_%s_can_form_trigger = {' % k,
                I + 'is_landed = yes',
                I + 'is_independent_ruler = yes',
                I + 'title:%s = { NOT = { exists = holder } }' % k]
        trg += calc_block(th, req, I)
        trg += ['}', '']
        # ---- value（仅供 is_shown 判断「至少已全境掌控一郡」）
        val += ['hd_saved_%s_controlled_duchies_value = {' % k, I + 'value = 0']
        val += [I + 'if = { limit = { completely_controls = title:%s } add = 1 }' % d for d in req]
        val += ['}', '']
        # ---- effect
        eff += ['hd_saved_%s_form_effect = {' % k,
                I + 'if = { limit = { hd_saved_%s_can_form_trigger = yes }' % k,
                I * 2 + 'title:%s = {' % k,
                I * 3 + 'create_title_and_vassal_change = { type = created save_scope_as = hd_saved_state_title_change }',
                I * 3 + 'change_title_holder = { holder = root change = scope:hd_saved_state_title_change }',
                I * 3 + 'resolve_title_and_vassal_change = scope:hd_saved_state_title_change',
                I * 2 + '}']
        eff += [I * 2 + 'title:%s = { set_de_jure_liege_title = title:%s }' % (d, k) for d in alld]
        eff += [I + '}', '}', '']
        # ---- loc：效果清单 + 子选项说明（原描述 + 空行 + 效果清单）
        kn = "[GetTitleByKey('%s').GetNameNoTierNoTooltip]" % k
        names = ["[GetTitleByKey('%s').GetNameNoTierNoTooltip]" % d for d in alld]
        n = len(alld)
        zh = ' hd_form_saved_%s_decision_effect_list:0 "你执掌%s，下列%s郡改归%s的[de_jure|E]统属：%s"' % (
            k, kn, CN_NUM[n], kn, '、'.join(names))
        en = ' hd_form_saved_%s_decision_effect_list:0 "You become holder of %s, and these %d commanderies become [de_jure|E] part of it: %s"' % (
            k, kn, n, ', '.join(names))
        od = ' hd_form_saved_%s_decision_option_desc:0 "$hd_form_saved_%s_decision_desc$\\n\\n$hd_form_saved_%s_decision_effect_list$"' % (k, k, k)
        loc['simp_chinese'] += [zh, od]
        for lang in ('english', 'japanese', 'korean'):
            loc[lang] += [en, od]

    dec = [
        HEADER.rstrip('\n'),
        '# 原 12 个 hd_form_saved_k_*_decision 合为一个决议，照原版 recruit_court_position_decision 的子选项写法。',
        DEC + ' = {',
        I + 'picture = { reference = "gfx/interface/illustrations/decisions/decision_knight_kneeling.dds" }',
        I + 'title = ' + DEC,
        I + 'desc = %s_desc' % DEC,
        I + 'selection_tooltip = %s_tooltip' % DEC,
        I + 'confirm_text = %s_confirm' % DEC,
        I + 'decision_group_type = major',
        I + 'sort_order = %d' % STATES[0][1],
        I + 'is_shown = {',
        I * 2 + 'is_landed = yes',
        I * 2 + 'is_independent_ruler = yes',
        I * 2 + 'OR = {',
    ] + shown_or + [
        I * 2 + '}',
        I + '}',
        I + 'is_valid = {',
        I * 2 + 'custom_tooltip = {',
        I * 3 + 'text = %s_any_ready_tt' % DEC,
        I * 3 + 'OR = {',
    ] + valid_or + [
        I * 3 + '}',
        I * 2 + '}',
        I + '}',
        I + 'widget = {',
        I * 2 + 'gui = "decision_view_widget_option_list_generic"',
        I * 2 + 'controller = decision_option_list_controller',
        I * 2 + 'decision_to_second_step_button = "%s_next_step"' % DEC,
        I * 2 + 'show_from_start = yes',
    ] + items + [
        I + '}',
        I + 'effect = {',
        I * 2 + 'custom_tooltip = %s_effect' % DEC,
        I * 2 + 'hidden_effect = {',
    ] + effect_if + [
        I * 2 + '}',
        I + '}',
        I + 'ai_check_interval = 0',
        I + 'ai_potential = { always = no }',
        I + 'ai_will_do = { base = 0 }',
        '}',
        '',
    ]
    for lang in loc:
        src = NEW_LOC.get(lang, NEW_LOC['english'])
        loc[lang] += [' %s:0 "%s"' % (key, txt) for key, txt in src.items()]

    write('common/decisions/hd_saved_state_formation_decisions.txt', '\n'.join(dec))
    write('common/scripted_triggers/hd_saved_state_formation_triggers.txt', '\n'.join(trg))
    write('common/script_values/hd_saved_state_formation_values.txt', '\n'.join(val))
    write('common/scripted_effects/hd_saved_state_formation_effects.txt', '\n'.join(eff))
    for lang, lines in loc.items():
        write('localization/%s/hd_saved_state_formation_list_l_%s.yml' % (lang, lang),
              'l_%s:\n' % lang + '\n'.join(lines) + '\n')


if __name__ == '__main__':
    gen()
