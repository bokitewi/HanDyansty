# 把 vanilla_block_merge.py 的暂存结果写回 mod（2026-11-25）：改名迁移 + tax_mult 按 1.21 同名对象取税种 + 补回缺失原版对象
import sys, os, re, json, collections
sys.path.insert(0, os.path.dirname(__file__))
import migrate_121_tokens as M
VAN = r'D:/SteamLibrary/steamapps/common/Crusader Kings III/game'
out = sys.argv[1]
src = open(os.path.join(os.path.dirname(__file__), 'vanilla_block_merge.py'), encoding='utf-8').read().split("lst, cache, out = sys.argv[1:4]")[0]
ns = {}; exec(src, ns)
RESTORE = {'common/event_backgrounds/01_event_backgrounds.txt': ['pam_pre-romanesque_church_exterior'],
           'common/scripted_modifiers/00_activity_scripted_modifiers.txt': ['activity_guest_clergy_frivolous_ai_accept_modifier']}
KEEP_MOD_REMOVED = {'common/scripted_triggers/00_religious_triggers.txt': ['relation_with_character_is_sodomy_trigger']}  # 1.21 已删但仍被 mod 旧副本调用
log = collections.defaultdict(list)
for rec in json.load(open(os.path.join(out, '_report.json'), encoding='utf-8')):
    f = rec['file']
    raw = open(f, 'rb').read(); bom = raw.startswith(b'\xef\xbb\xbf'); crlf = b'\r\n' in raw
    if rec['action'] == 'delete_use_vanilla':
        os.remove(f); log['deleted'].append(f); continue
    t = open(os.path.join(out, f), encoding='utf-8').read()
    newt = ns['read'](os.path.join(VAN, f)) or ''
    newblocks = dict(ns['items'](newt))
    for k in RESTORE.get(f, []):
        t = t.rstrip('\n') + '\n\n# 2026-11-25 补回：mod 旧副本删掉但原版仍引用\n' + newblocks[k].lstrip('\n'); log['restored'].append(f + ':' + k)
    for k in KEEP_MOD_REMOVED.get(f, []):
        modblocks = dict(ns['items'](ns['read'](f)))
        t = t.rstrip('\n') + '\n\n# 2026-11-25 保留：1.21 原版已删，但 mod 其他旧副本仍调用\n' + modblocks[k].lstrip('\n'); log['kept_removed'].append(f + ':' + k)
    if f == 'common/decisions/00_unity_decisions.txt':
        t = t.replace('government_has_flag = government_uses_house_unity', 'dm_compat_uses_house_unity_trigger = yes'); log['ported'].append(f)
    # tax_mult：取 1.21 同名对象中用到的税种
    parts = []
    for k, blk in ns['items'](t):
        if re.search(r'(?<![\w])tax_mult\b', re.sub(r'#[^\n]*', '', blk)):
            cats = set(re.findall(r'\b([a-z]+)_tax_mult\b', newblocks.get(k, '')))
            cats &= {'all','generic','agricultural','mining','religious','urban','artisan','maritime','tribal','civic','woodland','commerce'}
            c = cats.pop() if len(cats) == 1 else 'all'
            lines = blk.split('\n')
            for i, l in enumerate(lines):
                code, sep, cm = l.partition('#')
                code2 = re.sub(r'(?<![\w])tax_mult\b', c + '_tax_mult', code)
                if code2 != code: lines[i] = code2 + sep + cm; log['tax'].append(f'{f}:{k}->{c}')
            blk = '\n'.join(lines)
        parts.append(blk)
    t = ''.join(parts)
    lines = t.split('\n'); n = 0
    for i, l in enumerate(lines):
        lines[i], k2 = M.conv_line(l); n += k2
    t = '\n'.join(lines); log['renamed'].append(f'{f}:{n}')
    if crlf: t = t.replace('\n', '\r\n')
    open(f, 'wb').write((b'\xef\xbb\xbf' if bom else b'') + t.encode('utf-8')); log['written'].append(f)
json.dump(log, open(os.path.join(out, '_apply_log.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print({k: len(v) for k, v in log.items()})
