# 原版副本「按顶层对象」合并到 1.21.0.3（2026-11-25）
# 用法：python tools/vanilla_block_merge.py <清单> <旧原版缓存目录(含各版本子目录)> <输出目录>
# 规则：mod 对象 = 任一旧原版同名对象（去注释/空白后）→ 过时原版，取 1.21；否则视为汉晋自定义，保留 mod 对象。
#       1.21 新增对象照收；mod 删掉的旧原版对象保持删除；mod 独有对象附在末尾；
#       「1.21 已删除但 mod 改过」的对象默认不写入，另列清单待定。结果写到输出目录，不直接改 mod。
import sys, os, re, json
VAN = r'D:/SteamLibrary/steamapps/common/Crusader Kings III/game'
VERS = ['1.20.1.2','1.20.0.2','1.19.0.6','1.18.4','1.18.2','1.17.1','1.16.2.3','1.15.0.2','1.14.3','1.13.2']
def read(p):
    if not os.path.exists(p) or os.path.getsize(p) == 0: return None
    return open(p,'rb').read().decode('utf-8-sig', errors='replace').replace('\r\n','\n').replace('\r','\n')
def items(text):
    """返回 [(key, raw_text)]，raw 含前导注释/空行；末尾残余放 ('__tail__', ...)"""
    out = []; i = 0; n = len(text); start = 0
    while i < n:
        c = text[i]
        if c == '#':
            j = text.find('\n', i); i = n if j < 0 else j + 1; continue
        if c.isspace(): i += 1; continue
        m = re.compile(r'((?:scripted_trigger|scripted_effect|local_template)\s+[^\s=<>{}#"]+|[^\s=<>{}#"]+)\s*(\?=|=|<=|>=|<|>)\s*').match(text, i)
        if not m:  # 杂项：吃到行尾
            STRAY.append(text[i:text.find(chr(10), i)][:80])
            j = text.find('\n', i); i = n if j < 0 else j + 1; continue
        key = m.group(1); i = m.end()
        if i < n and text[i] == '{':
            d = 0
            while i < n:
                ch = text[i]
                if ch == '"':
                    j = text.find('"', i + 1); i = n if j < 0 else j + 1; continue
                if ch == '#':
                    j = text.find('\n', i); i = n if j < 0 else j; continue
                if ch == '{': d += 1
                elif ch == '}':
                    d -= 1
                    if d == 0: i += 1; break
                i += 1
        else:
            mm = re.compile(r'"[^"]*"|[^\s#{}]+').match(text, i); i = mm.end() if mm else i
        j = text.find('\n', i)
        tail = text[i: n if j < 0 else j]
        if tail.strip().startswith('#') or not tail.strip(): i = n if j < 0 else j + 1
        out.append((key, text[start:i])); start = i
    if text[start:].strip(): out.append(('__tail__', text[start:]))
    return out
import subprocess, tempfile
def blockmerge(m, b, n):
    """对象内部按行三方合并；无冲突返回结果，否则 None"""
    d = tempfile.mkdtemp()
    ps = []
    for name, x in (('m', m), ('b', b), ('n', n)):
        q = os.path.join(d, name); open(q, 'w', encoding='utf-8', newline=chr(10)).write(x); ps.append(q)
    r = subprocess.run(['git', 'merge-file', '-p', '-q'] + ps, capture_output=True)
    return r.stdout.decode('utf-8') if r.returncode == 0 else None
STRAY = []
def norm(raw):
    t = re.sub(r'"[^"]*"', lambda m: m.group(0).replace('#', '\x00'), raw)
    t = re.sub(r'#[^\n]*', '', t).replace('\x00', '#')
    return re.sub(r'\s+', ' ', t).strip()
def keyed(its):
    d = {}; cnt = {}
    for k, raw in its:
        cnt[k] = cnt.get(k, 0) + 1
        d[(k, cnt[k])] = raw
    return d
lst, cache, out = sys.argv[1:4]
report = []
for f in open(lst, encoding='utf-8').read().split():
    modt = read(f); newt = read(os.path.join(VAN, f))
    olds = {v: read(os.path.join(cache, v, f)) for v in VERS}
    olds = {v: t for v, t in olds.items() if t}
    mod = keyed(items(modt)); new = keyed(items(newt)) if newt else {}
    oldk = {v: keyed(items(t)) for v, t in olds.items()}
    oldnorm = {}
    for v, d in oldk.items():
        for k, raw in d.items(): oldnorm.setdefault(k, set()).add(norm(raw))
    # 最近底本：同名对象相同最多的版本
    best = max(oldk, key=lambda v: sum(1 for k in mod if k in oldk[v] and norm(oldk[v][k]) == norm(mod[k]))) if oldk else None
    base = oldk.get(best, {})
    rec = {'file': f, 'base': best, 'stale_taken_121': 0, 'custom_kept': [], 'both_changed': [], 'mod_deleted': [],
           'mod_only': [], 'removed_in_121_custom': [], 'removed_in_121_stale': 0, 'new_in_121': 0, 'inner_merged': []}
    parts = []
    for k, raw in new.items():
        if k[0] == '__tail__': parts.append(raw); continue
        if k in mod:
            if norm(mod[k]) == norm(raw) or norm(mod[k]) in oldnorm.get(k, set()):
                parts.append(raw); rec['stale_taken_121'] += 1
            else:
                if k in base and norm(base[k]) != norm(raw):
                    mg = blockmerge(mod[k], base[k], raw)
                    if mg is not None:
                        parts.append(mg); rec['inner_merged'].append(k[0])
                    else:
                        parts.append(mod[k]); rec['custom_kept'].append(k[0]); rec['both_changed'].append(k[0])
                else:
                    parts.append(mod[k]); rec['custom_kept'].append(k[0])
        else:
            if k in base: rec['mod_deleted'].append(k[0])
            else: parts.append(raw); rec['new_in_121'] += 1
    for k, raw in mod.items():
        if k in new or k[0] == '__tail__': continue
        if k in oldnorm:
            if norm(raw) in oldnorm[k]: rec['removed_in_121_stale'] += 1
            else: rec['removed_in_121_custom'].append(k[0]); rec.setdefault('_removed_raw', {})[k[0]] = raw
        else:
            parts.append('\n' + raw if not raw.startswith('\n') else raw); rec['mod_only'].append(k[0])
    if not rec['custom_kept'] and not rec['inner_merged'] and not rec['mod_only'] and not rec['mod_deleted'] and not rec['removed_in_121_custom']:
        rec['action'] = 'delete_use_vanilla'
    else:
        rec['action'] = 'write'
        op = os.path.join(out, f); os.makedirs(os.path.dirname(op), exist_ok=True)
        open(op, 'w', encoding='utf-8', newline='\n').write(''.join(parts))
    raws = rec.pop('_removed_raw', None)
    if raws:
        op = os.path.join(out, '_removed', f); os.makedirs(os.path.dirname(op), exist_ok=True)
        open(op, 'w', encoding='utf-8', newline='\n').write('\n'.join(raws.values()))
    if STRAY: rec['stray_lines'] = STRAY[:5]; STRAY.clear()
    report.append(rec)
json.dump(report, open(os.path.join(out, '_report.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('done', len(report))
