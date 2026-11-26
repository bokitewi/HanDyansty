# 补改 merge.py 漏掉的引用：生成器里的 character:X、其他脚本里的 ID = 数字ID
import os, re, csv
D = os.path.dirname(os.path.abspath(__file__))
MOD = r'E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty'
M = {r['删除']: r['保留'] for r in csv.DictReader(open(os.path.join(D, 'merge_plan.csv'), encoding='utf-8-sig')) if r['删除'] != 'shan_yu'}
def m(x):
    while x in M:
        x = M[x]
    return x
alt = '|'.join(sorted(map(re.escape, M), key=len, reverse=True))
pat = re.compile(r'(character:|\bID\s*=\s*)(' + alt + r')(?![\w\-\.])')
for rel in ('common/scripted_effects/zz_hd_hbirth_generated_effects.txt', 'common/scripted_effects/zz_hd_fo_story_effects.txt'):
    p = os.path.join(MOD, rel)
    b = open(p, 'rb').read(); bom = b.startswith(b'\xef\xbb\xbf')
    t = b.decode('utf-8-sig')
    t2, n = pat.subn(lambda mo: mo.group(1) + m(mo.group(2)), t)
    open(p, 'wb').write((b'\xef\xbb\xbf' if bom else b'') + t2.encode('utf-8'))
    print(rel, n)
