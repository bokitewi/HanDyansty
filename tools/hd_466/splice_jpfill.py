# 把 gen_jpfill（含 466）临时输出里的 466 部分插进现有 jpfill 产物，其余开局逐字不动。
# 用法：python -X utf8 tools/hd_466/splice_jpfill.py <临时目录> [--write]
import re, sys
TMP = sys.argv[1]; WRITE = '--write' in sys.argv
OT = 'history/titles/zz_hd_nbc_jpfill_titles.txt'
OC = 'history/characters/zz_hd_nbc_jpfill_characters.txt'

def rd(p):
    raw = open(p, 'rb').read()
    return raw.decode('utf-8-sig'), raw.startswith(b'\xef\xbb\xbf'), b'\r\n' in raw

def dkey(l):
    m = re.match(r'\t(\d+)\.(\d+)\.(\d+) = ', l)
    return tuple(map(int, m.groups())) if m else None

# 头衔：按块插入 466.1.9 行
old, bom, crlf = rd(OT); new = rd(TMP + '/zz_hd_nbc_jpfill_titles.txt')[0]
ins = {}
cur = None
for l in new.splitlines():
    m = re.match(r'^(\S+) = \{', l)
    if m: cur = m.group(1)
    elif l.startswith('\t466.1.9'): ins[cur] = l
out = []; cur = None; done = set()
for l in old.splitlines():
    m = re.match(r'^(\S+) = \{', l)
    if m: cur = m.group(1)
    k = dkey(l)
    if cur in ins and cur not in done and (l == '}' or (k and k > (466, 1, 9))):
        out.append(ins[cur]); done.add(cur)
    out.append(l)
miss = set(ins) - done
print('头衔 466 行', len(ins), '插入', len(done), '未插', miss)
# 人物：取临时输出的 466 节整段，插在 528 节前
oc, cbom, ccrlf = rd(OC); nc = rd(TMP + '/zz_hd_nbc_jpfill_characters.txt')[0]
m = re.search(r'(?ms)^# ---- 466 开局.*?(?=^# ---- 528 开局)', nc)
sec = m.group(0)
assert '# ---- 466 开局' not in oc
i = oc.index('# ---- 528 开局')
oc2 = oc[:i] + sec + oc[i:]
print('人物 466 块', sec.count('hd_jpfill_466_') and len(re.findall(r'(?m)^hd_jpfill_466_\S+ = \{', sec)))
# 自检：新文件去掉 466 后与旧文件一致
assert [x for x in out if not x.startswith('\t466.1.9')] == old.splitlines()
assert oc2.replace(sec, '') == oc
if WRITE:
    nl = '\r\n' if crlf else '\n'
    open(OT, 'wb').write(((b'\xef\xbb\xbf' if bom else b'') + nl.join(out).encode()) + (nl.encode() if old.endswith('\n') else b''))
    open(OC, 'wb').write((b'\xef\xbb\xbf' if cbom else b'') + (oc2.replace('\n', '\r\n') if ccrlf else oc2).encode())
    print('已写入')
