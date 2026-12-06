# -*- coding: utf-8 -*-
"""2026-12-04 西藏郡合并（用户拍板）：12 郡并成 4 郡。

- 象雄 = 象雄 + 苏伐剌拏瞿呾罗 + 波伦（d_hdtb_zhangzhung，归象雄王国）
- 羌塘 = 羌塘 + 珠穆朗玛 + 藏（d_hdtb_jangtang，归象雄王国）
- 拉萨 = 拉萨 + 雅砻 + 苏毗（d_hdtb_lhasa，归发羌王国）
- 白狼 = 白狼 + 摩沙 + 槃木（d_hdtb_bailang，从益州/宁州挪到发羌王国）

做法：改 tibet_data.json；删掉已写进 landed_titles 的走廊郡块和两个王国块、删掉被并掉郡的爵号后缀；
再重跑 gen_tibet.py（会按新数据重新插入）。之后重跑 gen_jpfill.py、gen_protect.py。
可重跑：数据已合并时只做清理。
"""
import json, os, re

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
os.chdir(ROOT)
HERE = os.path.dirname(os.path.abspath(__file__))
DP = os.path.join(HERE, 'tibet_data.json')
D = json.load(open(DP, encoding='utf-8'))

MERGE = {  # 保留的郡 -> 并入的郡（按原顺序拼县）
    'd_hdtb_zhangzhung': ['d_hdtb_zhangzhung', 'd_hdtb_suvarna_gotra', 'd_hdtb_gilgit'],
    'd_hdtb_jangtang': ['d_hdtb_jangtang', 'd_hdtb_chomolangma', 'd_hdtb_tsang'],
    'd_hdtb_lhasa': ['d_hdtb_lhasa', 'd_hdtb_yarlung', 'd_hdtb_sumpa'],
    'd_hdtb_bailang': ['d_hdtb_bailang', 'd_hdtb_mosha', 'd_hdtb_panmu'],
}
KINGS = {'k_hdtb_zhangzhung': ['d_hdtb_zhangzhung', 'd_hdtb_jangtang'],
         'k_hdtb_faqiang': ['d_hdtb_lhasa', 'd_hdtb_bailang']}
OLD_CORR = ['d_hdtb_bailang', 'd_hdtb_mosha', 'd_hdtb_panmu']
GONE = sorted({x for v in MERGE.values() for x in v} - set(MERGE))

# ---------- 1. 数据
byk = {d['key']: d for d in D['duchies']}
if any(g in byk for g in GONE):
    new = []
    for keep, parts in MERGE.items():
        d = dict(byk[keep])
        d['counties'] = [c for p in parts for c in byk[p]['counties']]
        d.pop('after', None)
        d['kingdom'] = [k for k, v in KINGS.items() if keep in v][0]
        new.append(d)
    D['duchies'] = new
    for c in D['counties']:
        c['duchy'] = [k for k, v in MERGE.items() if c['duchy'] in v][0]
    for k in D['kingdoms']:
        k['duchies'] = KINGS[k['key']]
    json.dump(D, open(DP, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('tibet_data.json merged -> %d duchies' % len(new))


# ---------- 2. 删已写入的块
def rd(p):
    return open(p, encoding='utf-8-sig', newline='').read()


def wr(p, s, orig):
    bom = open(p, 'rb').read(3) == b'\xef\xbb\xbf'
    if '\r\n' in orig:
        s = s.replace('\r\n', '\n').replace('\n', '\r\n')
    open(p, 'w', encoding='utf-8-sig' if bom else 'utf-8', newline='').write(s)


def block_end(s, start):
    j = s.index('{', start) + 1
    d = 1
    while d:
        d += (s[j] == '{') - (s[j] == '}'); j += 1
    return j


def cut(s, key):
    m = re.search(r'(?m)^[ \t]*%s\s*=\s*\{' % key, s)
    if not m:
        return s, False
    e = s.index('\n', block_end(s, m.start())) + 1
    return s[:m.start()] + s[e:], True


p = 'common/landed_titles/01_landed_titles.txt'
o = rd(p); s = o.replace('\r\n', '\n')
for k in OLD_CORR:
    s, hit = cut(s, k)
    if hit:
        print('cut', p, k)
if s != o.replace('\r\n', '\n'):
    wr(p, s, o)

p = 'common/landed_titles/02_hd_vanilla_e_tibet.txt'
o = rd(p); s = o.replace('\r\n', '\n')
stale = any(re.search(r'(?m)^[ \t]*%s\s*=' % g, s) for g in GONE)   # 王国块里还有被并掉的郡才删
for k in (KINGS if stale else ()):
    m = re.search(r'(?m)^[ \t]*%s\s*=\s*\{' % k, s)
    if m:
        # 连同前面那一个空行一起删（生成器插入时在王国前补了空行）
        st = m.start() - 1 if s[m.start() - 2:m.start()] == '\n\n' else m.start()
        s = s[:st] + s[s.index('\n', block_end(s, m.start())) + 1:]
        print('cut', p, k)
if s != o.replace('\r\n', '\n'):
    wr(p, s, o)

# ---------- 3. 被并掉郡的爵号后缀
p = 'common/flavorization/WJ_peerage_title_suffixes.txt'
o = rd(p); s = o.replace('\r\n', '\n')
s = ''.join(l for l in s.splitlines(True) if not any(l.startswith('WJ_peer_suffix_%s ' % g) for g in GONE))
if s != o.replace('\r\n', '\n'):
    wr(p, s, o); print('peer suffix removed', p)
for p in ('localization/english/custom_localization/zz_tr_WJ_peerage_title_suffixes_l_english.yml',
          'localization/japanese/custom_localization/WJ_peerage_title_suffixes_l_japanese.yml',
          'localization/korean/custom_localization/WJ_peerage_title_suffixes_l_korean.yml',
          'localization/simp_chinese/custom_localization/WJ_peerage_title_suffixes_l_simp_chinese.yml'):
    o = rd(p); s = o.replace('\r\n', '\n')
    s = ''.join(l for l in s.splitlines(True) if not any(l.startswith(' WJ_peer_suffix_%s:' % g) for g in GONE))
    if s != o.replace('\r\n', '\n'):
        wr(p, s, o); print('peer loc removed', p)
print('done; now run gen_tibet.py, hd_jpfill/gen_jpfill.py, hd_popclean/gen_protect.py')
