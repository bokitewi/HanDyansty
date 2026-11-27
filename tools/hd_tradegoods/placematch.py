# Match historical place names (郡/县, 今地) to mod counties
import json, os, re, collections
SCR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data')
_C = json.load(open(os.path.join(SCR, 'mod_counties.json'), encoding='utf-8'))
_F = json.load(open(os.path.join(SCR, 'county_feat.json'), encoding='utf-8'))
_E = json.load(open(os.path.join(SCR, 'eu5_locs.json'), encoding='utf-8'))

T2S = str.maketrans('鄉郡縣陽陰東門關張陳鄭齊魯趙衛韓魏楚吳越蜀漢晉燕梁涼遼隴洛鄴臨淄廣華會稽滎濟穎襄遼蘭隴雒邛巫僰朐雲閩粵貴', '乡郡县阳阴东门关张陈郑齐鲁赵卫韩魏楚吴越蜀汉晋燕梁凉辽陇洛邺临淄广华会稽荥济颖襄辽兰陇雒邛巫僰朐云闽粤贵')

JUNFIX = {'京兆尹': '京兆', '右扶风': '扶风', '左冯翊': '冯翊', '河南尹': '河南'}
def norm(s):
    s = (s or '').translate(T2S).strip()
    s = JUNFIX.get(s, s)
    s = re.sub(r'[（(].*?[)）]', '', s)
    for suf in ('郡', '国', '县', '道', '侯国', '州'):
        if s.endswith(suf) and len(s) > 1 + len(suf) - 1 and len(s) >= 2:
            s2 = s[:-len(suf)]
            if len(s2) >= 1: s = s2
            break
    return s

by_bar = collections.defaultdict(set)   # barony name -> counties
by_cty = collections.defaultdict(set)   # county display name -> counties
duchy_of = {}
for ck, v in _C.items():
    for n in v['bnames']:
        if n: by_bar[norm(n)].add(ck)
    if v['name']: by_cty[norm(v['name'])].add(ck)
    duchy_of[ck] = norm(v['chain_names'][-1]) if v['chain_names'] else ''
by_eu5 = collections.defaultdict(set)
eu5w = collections.defaultdict(dict)
for ck, f in _F.items():
    for k, w in f['locs'].items():
        z = _E[k]['zh']
        if z:
            by_eu5[z].add(ck); by_eu5[norm(z)].add(ck)
            for zz in (z, norm(z)):
                eu5w[zz][ck] = max(eu5w[zz].get(ck, 0), w * len(_C[ck]['baronies']))

def match(jun='', xian='', jindi=''):
    """return (counties, how)"""
    j, x = norm(jun), norm(xian)
    if x and x not in ('', '（郡）', '郡'):
        c = by_bar.get(x, set()) | by_cty.get(x, set())
        if c:
            if j:
                cj = {ck for ck in c if duchy_of[ck] == j}
                if cj: return sorted(cj), 'jun+xian'
            if len(c) == 1: return sorted(c), 'xian-unique'
            # ambiguous: keep for jindi disambiguation
            amb = c
        else:
            amb = set()
    else:
        amb = set()
    if jindi:
        for part in re.split(r'[、,，;；/ ]+', jindi):
            p = part.strip()
            p = re.sub(r'^(今)?(河南|河北|山东|山西|陕西|甘肃|四川|重庆|湖北|湖南|江苏|浙江|安徽|江西|福建|广东|广西|云南|贵州|辽宁|吉林|新疆|内蒙古|宁夏|青海|北京|天津|上海|越南|朝鲜|韩国)(省|市|自治区)?', '', p)
            p = re.sub(r'(市|县|区|镇|乡|村)$', '', p)
            if p and len(by_bar.get(p, ())) == 1 and not amb:
                return sorted(by_bar[p]), 'jindi-barony'
            for cand in (p, p + '县', p + '州'):
                if cand and cand in by_eu5:
                    c = by_eu5[cand]
                    if amb and (amb & c): return sorted(amb & c), 'xian+jindi'
                    best = max(c, key=lambda ck: eu5w[cand].get(ck, 0))
                    return [best], 'jindi'
    if j and not x:
        cj = [ck for ck in _C if duchy_of[ck] == j]
        if cj: return cj, 'jun-only'
    if amb and len(amb) <= 2: return sorted(amb), 'xian-ambig'
    return [], 'none'

if __name__ == '__main__':
    for t in [('河东', '安邑', ''), ('蜀郡', '临邛', ''), ('齐郡', '临淄', ''), ('陈留', '襄邑', ''), ('', '', '湖南耒阳'), ('东莱', '掖', '')]:
        cs, how = match(*t)
        print(t, how, [(c, _C[c]['name'], _C[c]['chain_names'][-1]) for c in cs[:3]])

# ---------- v2: geographic disambiguation ----------
import numpy as _np
_ms = _np.load(os.path.join(SCR, 'mod_stats.npz'))
CENT = {}
for _ck, _v in _C.items():
    _pts = [(_ms['cx'][p], _ms['cy'][p]) for _, p in _v['baronies'] if _ms['cnt'][p] > 0]
    if _pts: CENT[_ck] = _np.mean(_np.array(_pts), 0)
VARIANT = {'黾': '渑', '忍': '䏰', '鄣': '障', '嶲': '巂', '莋': '筰'}

def _variants(n):
    out = {n}
    for a, b in VARIANT.items():
        if a in n: out.add(n.replace(a, b))
    return out

def jindi_place(jindi):
    """今地 string -> reference county (via EU5 / barony names)"""
    if not jindi: return None
    for part in re.split(r'[、,，;；/（）() ]+', jindi):
        p = part.strip()
        p = re.sub(r'^今', '', p)
        p = re.sub(r'^(河南|河北|山东|山西|陕西|甘肃|四川|重庆|湖北|湖南|江苏|浙江|安徽|江西|福建|广东|广西|云南|贵州|辽宁|吉林|黑龙江|新疆|内蒙古|宁夏|青海|北京|天津|上海|越南|朝鲜|韩国)(省|市|自治区)?', '', p)
        p = re.sub(r'(东南|东北|西南|西北|以东|以西|以南|以北|一带|附近|境|东|西|南|北)$', '', p)
        p = re.sub(r'^\w{1,3}(市)(?=\w)', '', p)  # 淄博市临淄区 -> 临淄区
        for q in {p, re.sub(r'(市|县|区|镇|乡|村|旗)$', '', p)}:
            if not q: continue
            for cand in (q, q + '县', q + '州'):
                if cand in eu5w:
                    return max(eu5w[cand], key=eu5w[cand].get)
            if len(by_bar.get(q, ())) == 1:
                return next(iter(by_bar[q]))
    return None

def match2(jun='', xian='', jindi='', ref=None):
    j, x = norm(jun), norm(xian)
    dref = None
    if j:
        dk = [ck for ck in _C if duchy_of[ck] == j]
        dref = dk[0] if dk else (next(iter(by_bar[j])) if len(by_bar.get(j, ())) == 1 else None)
    jref = jindi_place(jindi)
    if jref and dref and jref in CENT and dref in CENT and _np.linalg.norm(CENT[jref] - CENT[dref]) > 1200:
        jref = None  # 今地 homonym far from the 郡
    refc = jref or ref or dref
    cand = set()
    if x:
        for v in _variants(x):
            cand |= by_bar.get(v, set()) | by_cty.get(v, set())
    if cand:
        cj = {ck for ck in cand if j and duchy_of[ck] == j}
        if len(cj) == 1: return sorted(cj), 'jun+xian'
        pool = cj or cand
        if len(pool) == 1:
            only = next(iter(pool))
            if jref and jref in CENT and only in CENT and _np.linalg.norm(CENT[only] - CENT[jref]) > 1500:
                return [jref], 'jindi-over-homonym'
            return sorted(pool), 'xian-unique'
        if refc in CENT:
            best = min(pool, key=lambda ck: float(_np.linalg.norm(CENT.get(ck, _np.array([1e9, 1e9])) - CENT[refc])))
            if _np.linalg.norm(CENT[best] - CENT[refc]) < 600: return [best], 'xian-near'
        return [], 'xian-ambig'
    if refc and jindi: return [refc], 'jindi'
    return [], 'none'
