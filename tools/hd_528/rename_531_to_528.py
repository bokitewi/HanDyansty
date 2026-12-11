# -*- coding: utf-8 -*-
"""528 剧本第一步：把 531 剧本的标识符改成 528（2026-12-09）。
只改标识符，不改日期字面量 531.7.1，也不改史料日期和巧合序号（如 OE 人物 jingzhao_wei_531、男爵领 b_uuii_p_531）。
规则（按词元匹配）：
  hd_531 / HD_531 / Hd_531 前缀（含 bm_hd_531、zz_hd_531、hd_hb_p_hd_531、wj_hchar_hd_531、dynn_hd_531 等派生）
  hd_hev_* 词元里的 531 段（hd_hev_531_01、hd_hev_grp_531、hd_hev_ap_s531、hd_hev_ap_d_..._531_617）
  hd_fb_preset_* 词元里的 531 段，及 hd_fb_preset_effects_scenarios.txt 里的 BID 531_a1/531_r1
生成器产物不在这里改（见 SKIP），由各生成器重跑或另行处理。
用法：python tools/hd_528/rename_531_to_528.py [--dry]
"""
import os, re, sys
ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
DRY = '--dry' in sys.argv
SKIP_DIRS = {'.git', 'docs', 'tools', 'content_source', 'gfx'}
SKIP_FILES = {
    'common/scripted_character_templates/zz_hd_hbirth_templates.txt',
    'common/scripted_effects/zz_hd_hbirth_generated_effects.txt',
    'common/on_action/zz_hd_hbirth_generated_on_actions.txt',
    'common/scripted_effects/zz_hd_popclean_protect_generated.txt',
    'events/zz_hd_varsink_events.txt',
    'common/coat_of_arms/coat_of_arms/zz_hd_dynasty_fixed_coas.txt',
    'history/titles/zzzzz_hd_county5_titles.txt',
    'history/characters/zz_hd_county5_fill_characters.txt',
    'history/titles/zz_hd_nbc_jpfill_titles.txt',
    'history/characters/zz_hd_nbc_jpfill_characters.txt',
    'history/titles/zz_hd_lelang_new_counties.txt',
}
EXTS = ('.txt', '.yml', '.gui', '.mod', '.json', '.csv', '.py', '.md', '.tsv')
TOKEN = re.compile(r'[A-Za-z0-9_]+')
SEG = re.compile(r'(?<![0-9])531(?![0-9])')
HD = re.compile(r'([hH][dD]_)531(?![0-9])')

def fix_token(tok, fb_file):
    t = HD.sub(r'\g<1>528', tok)
    if t.startswith('hd_hev_') or t.startswith('hd_fb_preset_'):
        t = SEG.sub('528', t)
    if fb_file and re.fullmatch(r'531_[ar]\d+', t):
        t = '528' + t[3:]
    return t

def main():
    changed = []
    for dp, dns, fns in os.walk(ROOT):
        rel_dp = os.path.relpath(dp, ROOT).replace(os.sep, '/')
        if rel_dp == '.':
            dns[:] = [d for d in dns if d not in SKIP_DIRS]
        for fn in fns:
            rel = (fn if rel_dp == '.' else rel_dp + '/' + fn)
            if rel in SKIP_FILES or not fn.endswith(EXTS) or '.bak' in fn:
                continue
            p = os.path.join(dp, fn)
            raw = open(p, 'rb').read()
            if b'531' not in raw:
                continue
            try:
                txt = raw.decode('utf-8')
            except UnicodeDecodeError:
                continue
            fb = fn == 'hd_fb_preset_effects_scenarios.txt'
            n = [0]
            def rep(m):
                new = fix_token(m.group(0), fb)
                if new != m.group(0):
                    n[0] += 1
                return new
            new = TOKEN.sub(rep, txt)
            if n[0]:
                changed.append((rel, n[0]))
                if not DRY:
                    open(p, 'wb').write(new.encode('utf-8'))
    # 文件改名
    renamed = []
    for dp, dns, fns in os.walk(ROOT):
        rel_dp = os.path.relpath(dp, ROOT).replace(os.sep, '/')
        if rel_dp == '.':
            dns[:] = [d for d in dns if d not in SKIP_DIRS]
        for fn in fns:
            m = re.match(r'^(zz_hd_|bm_hd_)531_', fn)
            if m and '.bak' not in fn:
                nf = fn.replace(m.group(1) + '531_', m.group(1) + '528_', 1)
                renamed.append((rel_dp + '/' + fn, rel_dp + '/' + nf))
                if not DRY:
                    os.rename(os.path.join(dp, fn), os.path.join(dp, nf))
    for r, k in sorted(changed):
        print('%6d  %s' % (k, r))
    print('files changed', len(changed), 'tokens', sum(k for _, k in changed))
    for a, b in renamed:
        print('mv', a, '->', b)

main()
