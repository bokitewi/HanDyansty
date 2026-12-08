# Final generator: county potential trade goods (main + 2~3 secondary), rules approved 2026-11-25
import json, os, sys, collections, csv
import numpy as np
SCR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data')
os.chdir(SCR)
import placematch as pm
C = pm._C; F = pm._F
E = json.load(open('eu5_locs.json', encoding='utf-8'))
KJV = json.load(open('kj_county_vanilla.json', encoding='utf-8'))
SD = json.load(open('special_districts.json', encoding='utf-8'))
REC = json.load(open('records.json', encoding='utf-8'))
R3 = json.load(open('r3_matched.json', encoding='utf-8'))
duchy = pm.duchy_of

RAW35 = ['grain', 'millet', 'rice', 'fish', 'fruit', 'oil', 'honey', 'tea', 'horses', 'cattle', 'silver', 'gold', 'iron',
         'copper', 'wine', 'gems', 'amber', 'ivory', 'jade', 'wood', 'hemp', 'wool', 'cotton', 'flax', 'furs', 'sugar',
         'spices', 'ceramics', 'silk', 'incense', 'medicaments', 'stone', 'salt', 'alum', 'dyes']
MIN = 11
NORTH = {'north_china_region', 'west_china_region', 'manchuria_region', 'mongolia_region', 'xinjiang_region',
         'tibet_region', 'khorasan_region', 'korea_region', 'japan_region'}
JADE_REG = {'north_china_region', 'west_china_region', 'east_china_region', 'south_china_region', 'manchuria_region',
            'xinjiang_region', 'khorasan_region', 'tibet_region'}
SOUTH_FIBER_AREAS = {'chuanxi_area', 'chuannan_area', 'chuandong_area'}
SOUTH_FIBER_REG = {'east_china_region', 'south_china_region', 'indochina_region'}

# ---- Han-Jin trimming (EU5 area allow-lists + duchy rules) ----
TEA_AREAS = {'chuanxi_area', 'chuannan_area', 'chuandong_area', 'hubei_area', 'hunan_area', 'wuling_area', 'huaixi_area', 'guizhou_area'}
TEA_DUCHIES = {'晋陵', '毗陵', '会稽', '庐江'}          # 晋陵、余姚(会稽)
COTTON_AREAS = {'haibei_hainan_area', 'red_river_delta_area', 'northern_tai_highland_area', 'dali_area', 'yunnan_area'}
SUGAR_AREAS = {'red_river_delta_area', 'northern_tai_highland_area', 'guangdong_area'}
WINE_AREAS = {'tarim_area', 'dzungaria_area', 'hexi_area', 'gansu_area'}
NO_SILK_DUCHIES = {'牂牁', '涪陵', '云南'}
KILN_DUCHIES = {'会稽', '吴兴', '永嘉', '东阳', '豫章', '长沙', '义兴'}
JIANGNAN_SILK_AREAS = {'jiangnan_area', 'zhejiang_area', 'fujian_area', 'jiangxi_area'}

# ---- 淮南只种稻（2026-11-26 拍板）：淮河以南、秦岭以南不出现谷物/粟黍，一律换成稻 ----
# 东段沿淮河主河道（mod 地图像素坐标，自西向东）；西段：荆州除南阳盆地三郡外、益州、宁州、交州全算淮南
HUAI_LINE = [(6700, 3800), (6960, 3815), (7040, 3815), (7090, 3800), (7150, 3770), (7235, 3753), (7300, 3725),
             (7370, 3712), (7460, 3700), (7530, 3672), (7580, 3600), (7640, 3560), (7720, 3545), (7900, 3545)]
HUAI_ZHOU = {'豫州', '徐州', '扬州'}              # 按淮河线逐县判定
HUAI_JUN = {'寿春', '弋阳'}                        # 荆州里跨淮的郡，也按淮河线判定
SOUTH_ZHOU = {'荆州', '益州', '宁州', '交州'}
NORTH_JUN = {'南阳', '新野', '南乡'}               # 南阳盆地算淮北，保留麦粟
NO_GM = {'grain', 'millet'}
HUAI_FIX = {('钟离', '淮陵'): True, ('淮北', '平阿'): True}   # 质心压线、按史料改判：淮陵辖明光招义、平阿在洛涧口南岸

def huai_y(x):
    P = HUAI_LINE
    if x <= P[0][0]: return P[0][1]
    for (x0, y0), (x1, y1) in zip(P, P[1:]):
        if x <= x1: return y0 + (y1 - y0) * (x - x0) / (x1 - x0)
    return P[-1][1]

def _is_south(ck):
    cn = C[ck]['chain_names']
    if len(cn) < 3: return False
    zhou, jun = cn[1], cn[-1]
    if (jun, C[ck]['name']) in HUAI_FIX: return HUAI_FIX[(jun, C[ck]['name'])]
    if zhou in HUAI_ZHOU or jun in HUAI_JUN:
        if ck not in pm.CENT: return zhou == '扬州'
        x, y = pm.CENT[ck]
        if x < HUAI_LINE[0][0]: return zhou == '扬州'
        return y > huai_y(x)
    return zhou in SOUTH_ZHOU and jun not in NORTH_JUN
SOUTH = {ck for ck in C if _is_south(ck)}

# ---- 丛林不出牲畜（2026-11-26 拍板）：县内过半男爵领是 jungle 地形的县，不出牛/马/羊毛，折成木材 ----
import re as _re
_MOD = os.path.abspath(os.path.join(SCR, '..', '..', '..'))
_TERR = {}
for _ln in open(os.path.join(_MOD, 'common', 'province_terrain', '00_province_terrain.txt'), encoding='utf-8-sig'):
    _m = _re.match(r'\s*(\d+)\s*=\s*([a-z_]+)', _ln)
    if _m: _TERR[int(_m.group(1))] = _m.group(2)
JUNGLE = {ck for ck, v in C.items()
          if v['baronies'] and 2 * sum(_TERR.get(pid) == 'jungle' for _, pid in v['baronies']) > len(v['baronies'])}
LIVESTOCK = {'cattle', 'horses', 'wool'}

def no_live(g, ck):
    """丛林县的牲畜换成木材，其余原样返回。"""
    return 'wood' if (g in LIVESTOCK and ck in JUNGLE) else g

def fiber_good(loc_area, reg):
    return 'flax' if (reg in SOUTH_FIBER_REG or loc_area in SOUTH_FIBER_AREAS) else 'hemp'

MAP_RAW = {'wheat': 'grain', 'legumes': 'grain', 'maize': 'millet', 'potato': 'millet', 'millet': 'millet', 'rice': 'rice',
         'fish': 'fish', 'livestock': 'cattle', 'wool': 'wool', 'horses': 'horses', 'camels': 'horses',
         'elephants': 'ivory', 'fur': 'furs', 'lumber': 'wood', 'silk': 'silk', 'dyes': 'dyes', 'saffron': 'dyes',
         'tea': 'tea', 'sugar': 'sugar', 'pepper': 'spices', 'cloves': 'spices', 'chili': 'spices', 'incense': 'incense',
         'medicaments': 'medicaments', 'wine': 'wine', 'fruit': 'fruit', 'olives': 'oil', 'beeswax': 'honey', 'salt': 'salt',
         'stone': 'stone', 'marble': 'stone', 'sand': 'stone', 'clay': 'ceramics', 'iron': 'iron', 'copper': 'copper',
         'tin': 'copper', 'lead': 'copper', 'silver': 'silver', 'goods_gold': 'gold', 'pearls': 'gems', 'amber': 'amber',
         'alum': 'alum', 'mercury': 'dyes', 'coal': 'stone', 'saltpeter': 'alum'}

def map_raw(raw, e, ck):
    g, f = _map_raw(raw, e, ck)
    return no_live(g, ck), f

def _map_raw(raw, e, ck):
    reg = e['hier'][2]; area = e['hier'][3]; dn = duchy[ck]
    M = MAP_RAW
    kj = F[ck]['region'] in ('korea_region', 'japan_region')
    if raw == 'wild_game': return 'furs' if reg in NORTH else 'wood', 1.0
    if raw == 'gems': return ('jade' if reg in JADE_REG else 'gems'), 1.0
    if raw == 'fiber_crops': return fiber_good(area, reg), 1.0
    if raw == 'cotton':
        if kj or area in COTTON_AREAS: return 'cotton', 1.0
        return fiber_good(area, reg), 1.0
    g = M.get(raw)
    if g in NO_GM and ck in SOUTH: g = 'rice'
    if not g or kj: return g, 1.0
    if g == 'tea' and not (area in TEA_AREAS or dn in TEA_DUCHIES): return None, 0
    if g == 'sugar' and area not in SUGAR_AREAS: return None, 0
    if g == 'wine' and area not in WINE_AREAS: return None, 0
    if g == 'silk':
        if dn in NO_SILK_DUCHIES: return None, 0
        if area in JIANGNAN_SILK_AREAS: return 'silk', 0.5
    return g, 1.0

def eu5_scores(ck):
    s = collections.Counter()
    for k, w in F[ck]['locs'].items():
        e = E[k]; raw = e.get('raw_material', '')
        g, f = map_raw(raw, e, ck)
        if g: s[g] += w * f
    return s

def main_allowed(g, ck):
    if g in NO_GM and ck in SOUTH: return False
    if g in LIVESTOCK and ck in JUNGLE: return False
    if g == 'ceramics' and F[ck]['region'] not in ('korea_region', 'japan_region'):
        return duchy[ck] in KILN_DUCHIES
    return True

def terrain_fill(f, ck=None):
    out = []
    veg, topo, clim = f['veg'], f['topo'], f['clim']
    if f['harbor'] >= 0.3: out.append('fish')
    if veg.get('forest', 0) + veg.get('woods', 0) + veg.get('jungle', 0) >= 0.35: out.append('wood')
    if topo.get('mountains', 0) + topo.get('hills', 0) + topo.get('plateau', 0) >= 0.5: out.append('stone')
    dry = clim.get('arid', 0) + clim.get('cold_semi_arid', 0) + clim.get('cold_arid', 0) + clim.get('hot_semi_arid', 0)
    if veg.get('grasslands', 0) + veg.get('sparse', 0) + veg.get('desert', 0) >= 0.5 and dry >= 0.5:
        out.append('horses' if f['region'] in ('mongolia_region', 'xinjiang_region') else 'wool')
    warm = clim.get('subtropical', 0) + clim.get('tropical', 0)
    out.append('rice' if (warm >= 0.5 or ck in SOUTH) else ('millet' if dry >= 0.5 else 'grain'))
    out = [no_live(g, ck) for g in out]
    out += ['wood', 'medicaments' if ck in JUNGLE else 'cattle']   # 末两位是兜底；[-3] 恒为作物
    return out

# ---- records ----
NATURAL = {'iron', 'copper', 'silver', 'gold', 'salt', 'jade', 'gems', 'alum', 'amber', 'ivory', 'incense', 'horses',
           'fruit', 'medicaments', 'spices', 'dyes', 'tea', 'sugar', 'cotton', 'wine', 'silk', 'hemp', 'flax', 'oil',
           'honey', 'wool', 'furs', 'fish', 'wood', 'stone', 'ceramics'}
hard = collections.defaultdict(set)      # county-level notes (Han/Tang 县注, R3 产地)
soft = collections.defaultdict(set)      # Tang 州贡 at 郡治
han_min = collections.defaultdict(dict)  # ck -> good -> weight (Han official / notes for minerals)
for ck, d in REC.items():
    for g, tags in d.items():
        if g not in RAW35: continue
        kinds = {t.split(':')[0] for t in tags}
        if kinds & {'han_office', 'han_note', 'tang_note'}: hard[ck].add(g)
        if 'tang_tribute' in kinds: soft[ck].add(g)
        if g in ('iron', 'salt', 'copper', 'gold', 'silver') and kinds & {'han_office', 'han_note'}:
            han_min[ck][g] = (1.0 if 'han_office' in kinds else 0.6) + 0.1 * len(tags)
R3OK = {'产地', '产地(推定)', '产地(待核)', '原料产地', '贡地'}
def r3_specific(r):
    x = (r['xian'] or '').strip()
    return x and x not in ('—', '-') and '待核' not in x and '未指' not in x and '种植' not in r['name'] and '引种' not in r['name']
for r in R3:
    g = r['key']
    if g not in RAW35 or r['site'] not in R3OK or not r['counties'] or not r3_specific(r): continue
    if g == 'flax':  # R3 'flax' rows = bast fibres; split by region
        ck = r['counties'][0]; g = 'flax' if F[ck]['region'] in SOUTH_FIBER_REG else 'hemp'
    hard[r['counties'][0]].add(g)
for r in R3:  # explicit non-producers
    if r['site'] == '非产区' and r['counties'] and r['key'] in RAW35:
        hard[r['counties'][0]].discard(r['key'])

# ---- zones for scarce goods (mod duchies) ----
def cnear(seed_duchies, n, region=None, exclude=()):
    seeds = [ck for ck in C if duchy[ck] in seed_duchies]
    if len(seeds) >= n: return seeds
    cen = np.mean([pm.CENT[ck] for ck in seeds if ck in pm.CENT], 0)
    rest = [ck for ck in C if ck not in seeds and ck in pm.CENT and ck not in exclude and (region is None or F[ck]['region'] in region)]
    rest.sort(key=lambda ck: float(np.linalg.norm(pm.CENT[ck] - cen)))
    return seeds + rest[:n - len(seeds)]
ZONES = {
    'amber': set(cnear({'永昌', '云南'}, 18, {'south_china_region'})),
    'wine': {ck for ck in C if duchy[ck] in {'哈剌火', '车师后', '蒲昌', '龟兹', '焉耆', '鄯善', '楼兰', '冥泽', '敦煌', '武威', '陇西'}},
    'oil': {ck for ck in C if duchy[ck] in {'上党', '河东', '平阳', '京兆', '冯翊', '扶风', '咸阳', '始平'}},
    'cotton': {ck for ck in C if duchy[ck] in {'珠崖', '交趾', '九真', '永昌', '云南', '武平', '宁海'}},
    'sugar': {ck for ck in C if duchy[ck] in {'交趾', '南海', '九真', '武平'}},
    'incense': {ck for ck in C if duchy[ck] in {'交趾', '九真', '武平', '宁海', '南海', '合浦', '珠崖'}},
    'ivory': {ck for ck in C if duchy[ck] in {'交趾', '九真', '武平', '苍梧', '郁林', '合浦', '南海', '桂林', '高凉', '永昌'}},
    'tea': {ck for ck in C if duchy[ck] in {'蜀', '犍为', '汉嘉', '涪陵', '巴东', '巴', '江阳', '广汉', '新都', '江夏', '武昌', '西阳', '庐江', '晋陵', '会稽'}},
}
# specific oil counties: 高奴(上郡洧水) 延寿(酒泉石漆)
for x, j, jd in (('高奴', '上', '陕西延安'), ('延寿', '酒泉', '甘肃玉门')):
    cs, _ = pm.match2(j, x, jd)
    if cs: ZONES['oil'].add(cs[0]); hard[cs[0]].add('oil')
for x, j in (('高奴', '上'),): pass
# 上党 胡麻
for ck in C:
    if duchy[ck] == '上党': soft[ck].add('oil')
# Tang-tribute counties for natural scarce goods join their zones (pre-Song natural products)
for ck in C:
    for g in ('sugar', 'incense', 'ivory'):
        if g in soft[ck] and F[ck]['region'] in ('south_china_region', 'indochina_region'):
            ZONES[g].add(ck)
ZONE_ONLY = {'amber', 'wine', 'oil', 'cotton', 'sugar', 'incense', 'ivory', 'tea'}

# ---- mines ----
p2c = {pid: ck for ck, v in C.items() for _, pid in v['baronies']}
# 只有 special_mine 标记、不产也不放大任何产品的 TK 矿，按建筑名认产品（2026-11-26 拍板，同 EU5 映射：锡→铜，丹砂→染料）
MINE_NAME = (('XiKuang', 'copper'), ('ZhuSha', 'dyes'))

def mine_good(d):
    if len(d['goods']) > 1:
        sys.exit(f"矿洞特殊区 {d['district']}（省份 {d['prov']}）同时产/放大多种产品 {d['goods']}，请先定主产")
    if d['goods']: return d['goods'][0]          # 建筑实际产出或放大的产品（mines.py 读 _production_add/_mult）
    fl = [x.split('special_mine_')[1] for x in d['flags'] if x != 'special_mine']
    if len(fl) > 1:
        sys.exit(f"矿洞特殊区 {d['district']}（省份 {d['prov']}）有多个矿产标记 {fl}、又没有产出，请先定主产")
    if fl: return fl[0]
    name = ' '.join(d['primary'])
    for k, g in MINE_NAME:
        if k in name: return g
    sys.exit(f"矿洞特殊区 {d['district']}（省份 {d['prov']}）认不出产品，请在 MINE_NAME 里补映射")

# 一县多矿：主产若已是其中一种就不动，否则取省份号最小的矿；其余矿产强制排在副产最前（2026-11-26 拍板）
mine = collections.defaultdict(list)
for d in sorted(SD, key=lambda d: (not isinstance(d['prov'], int), str(d['prov']).zfill(8))):
    if d['flags'] and d['prov'] in p2c:
        g = mine_good(d)
        if g not in mine[p2c[d['prov']]]: mine[p2c[d['prov']]].append(g)

# ---- per-county assignment ----
res = {}
vcount = collections.Counter(g for v in KJV.values() for g, w in v['goods'].items() if w >= 0.5)
for ck, v in C.items():
    f = F[ck]; s = eu5_scores(ck); nb = len(v['baronies'])
    src, lock = 'eu5', None
    if ck in KJV and KJV[ck]['goods']:
        src = 'vanilla'
        vg = collections.Counter()
        for g, w in KJV[ck]['goods'].items(): vg[no_live(g, ck)] += w / nb
        cand = [g for g, w in vg.items() if w >= 0.5] or sorted(vg, key=vg.get, reverse=True)[:3]
        e_best = max(s, key=s.get) if s else None
        main = e_best if e_best in cand and e_best not in ('wood', 'stone') else min(cand, key=lambda g: (vcount[g], -vg[g]))
        sec = [g for g in sorted(vg, key=vg.get, reverse=True) if g != main and vg[g] >= 0.4]
        if e_best and e_best != main and e_best not in sec: sec.append(e_best)
    else:
        ranked = [g for g, w in s.most_common() if w > 0]
        mains = [g for g in ranked if main_allowed(g, ck)]
        main = mains[0] if mains else (terrain_fill(f, ck)[-3])
        sec = [g for g in ranked if g != main and s[g] >= 0.15]
    if ck in han_min:
        cands = han_min[ck]
        m = max(cands, key=lambda g: (cands[g] + s.get(g, 0), g == 'iron'))
        if main != m: sec = [main] + sec; main = m
        sec = [g for g in cands if g != m] + sec
        lock = 'han'
    if ck in mine:
        ms = mine[ck]
        m = main if main in ms else ms[0]
        if main != m: sec = [main] + sec; main = m
        sec = [g for g in ms if g != m] + sec
        lock = 'mine'
    # records as secondaries (natural goods at county level)
    rec_add = [no_live(g, ck) for g in sorted(hard[ck]) if g in NATURAL and g != main]
    sec = list(dict.fromkeys([g for g in sec if g != main] + rec_add))
    res[ck] = dict(main=main, sec=sec, src=src, lock=lock, score={g: round(w, 3) for g, w in s.most_common(8)})

def mains():
    return collections.Counter(r['main'] for r in res.values())

def priority(g, ck):
    r = res[ck]
    p = r['score'].get(g, 0)
    if g in hard[ck]: p += 1.0
    if g in soft[ck]: p += 0.5
    if ck in ZONES.get(g, ()): p += 0.8
    if g in r['sec']: p += 0.1
    return p

log = []
for rnd in range(4):
    for g in sorted(RAW35, key=lambda g: mains()[g]):
        mc = mains(); need = MIN - mc[g]
        if need <= 0: continue
        cands = []
        for ck, r in res.items():
            if r['lock'] or r['main'] == g or not main_allowed(g, ck): continue
            if g in ZONE_ONLY and ck not in ZONES[g] and g not in hard[ck]: continue
            p = priority(g, ck)
            if p <= 0: continue
            if mc[r['main']] - 1 < MIN + (3 if rnd < 2 else 0): continue
            cands.append((p, ck))
        cands.sort(reverse=True)
        for p, ck in cands[:need]:
            r = res[ck]
            log.append(dict(good=g, county=ck, name=C[ck]['name'], duchy=duchy[ck], old=r['main'], pri=round(p, 2)))
            r['sec'] = [r['main']] + [x for x in r['sec'] if x != g]
            r['main'] = g; r['lock'] = 'balance'
            mc[g] += 1; mc[log[-1]['old']] -= 1

# finalize secondaries: cap 3, fill to >= 2 with terrain
for ck, r in res.items():
    sec = [no_live('rice' if (g in NO_GM and ck in SOUTH) else g, ck) for g in r['sec']]
    sec = [g for g in dict.fromkeys(sec) if g != r['main'] and g in RAW35]
    sec = sec[:3]
    for g in terrain_fill(F[ck], ck):
        if len(sec) >= 2: break
        if g != r['main'] and g not in sec: sec.append(g)
    r['sec'] = sec

# ---- 非矿特殊区（2026-11-26 拍板）：建筑放大的原料产品加为该县副产，不动主产，可超 3 个副产；加工品不挂县 ----
sd_added, sd_blocked = [], []
for d in SD:
    if d['flags'] or d['prov'] not in p2c: continue
    ck = p2c[d['prov']]; r = res[ck]
    for g in d['goods']:
        if g not in RAW35 or g == r['main'] or g in r['sec']: continue
        if (g in NO_GM and ck in SOUTH) or (g in LIVESTOCK and ck in JUNGLE):
            sd_blocked.append((ck, g, d['district'])); continue
        r['sec'].append(g); sd_added.append((ck, g, d['district']))
print('non-mine special districts: added', sd_added, '; blocked by 淮南/丛林:', sd_blocked)

# ---- 马场/产马地（2026-11-26 拍板）：有记载的县加马为副产，不动主产，可超到 4 个副产 ----
_HM = os.path.join(SCR, 'horse_matched.json')
HORSE = collections.defaultdict(list)
if os.path.exists(_HM):
    for _r in json.load(open(_HM, encoding='utf-8')): HORSE[_r['county']].append(_r)
horse_added, horse_jungle = [], []
for ck in sorted(HORSE):
    r = res[ck]
    if r['main'] == 'horses' or 'horses' in r['sec']: continue
    if ck in JUNGLE: horse_jungle.append(ck); continue      # 丛林县仍不出牲畜
    r['sec'].append('horses'); horse_added.append(ck)
print('horse records:', len(HORSE), 'counties; added as secondary:', len(horse_added), '; blocked by jungle:', len(horse_jungle))
json.dump(dict(added=horse_added, jungle=horse_jungle), open('horse_added.json', 'w', encoding='utf-8'), ensure_ascii=False)

# ---- 四川新县（2026-11-28 纳入生成器）：meckt 新建、不在 data/mod_counties.json 里，产品沿用 11-28 手工分配 ----
EXTRA = {'c_xinjing': ('rice', ['cattle', 'hemp', 'iron']), 'c_anyue': ('rice', ['salt', 'wood']),
         'c_pingchuan': ('rice', ['salt', 'tea']), 'c_lingguan': ('gold', ['stone', 'wood'])}
for ck, (m, sec) in EXTRA.items():
    if ck in res: continue
    res[ck] = dict(main=m, sec=list(sec), src='manual', lock=None, score={}, extra=True)
    SOUTH.add(ck)                                   # 四县在益州蜀、江阳、梓潼、汉嘉四郡，属淮南

# ---- 地形修正（2026-11-28 拍板）：只删不补，县地形按「过半男爵领」判定（与丛林规则同口径） ----
#   木材：过半男爵领是丛林/森林/针叶林才出；马：过半是平原/草原/旱地才出，且淮南一律不出；
#   牛：过半是山地/丛林/沙漠/沙漠山地/沼泽则不出；石料：过半是平原/沙漠/森林/农田/洪泛平原/绿洲则不出；
#   谷物（麦）：过半是山地/沙漠/旱地则不出；稻：淮北不出（朝鲜、日本保留）；
#   鱼：县内没有一个男爵领挨着海域、可通航大河或湖泊（water.py → data/province_water.json）则不出。
CP = {}
for _f in sorted(os.listdir(os.path.join(_MOD, 'common', 'landed_titles'))):
    if not _f.endswith('.txt'): continue
    _cur = None; _depth = 0; _cd = 0
    for _ln in open(os.path.join(_MOD, 'common', 'landed_titles', _f), encoding='utf-8-sig', errors='ignore'):
        _s = _ln.split('#')[0]
        _m = _re.match(r'\s*(c_\w+)\s*=\s*\{', _s)
        if _m: _cur = _m.group(1); _cd = _depth; CP.setdefault(_cur, [])
        _m = _re.match(r'\s*province\s*=\s*(\d+)', _s)
        if _m and _cur: CP[_cur].append(int(_m.group(1)))
        _depth += _s.count('{') - _s.count('}')
        if _cur and _depth <= _cd: _cur = None
WATER = {int(k): v for k, v in json.load(open('province_water.json', encoding='utf-8')).items()}
T_FOREST = {'jungle', 'forest', 'taiga'}
T_HORSE = {'plains', 'steppe', 'drylands'}
T_NO_CATTLE = {'mountains', 'jungle', 'desert', 'desert_mountains', 'wetlands'}
T_NO_STONE = {'plains', 'desert', 'forest', 'farmlands', 'floodplains', 'oasis'}
T_NO_GRAIN = {'mountains', 'desert', 'drylands'}
RICE_KEEP_REG = {'korea_region', 'japan_region'}

def provs(ck):
    return CP.get(ck) or [pid for _, pid in C[ck]['baronies']]

def most(ck, S):
    ts = [_TERR.get(p, 'plains') for p in provs(ck)]      # 地形文件没列的省份按 default_land=plains
    return 2 * sum(t in S for t in ts) > len(ts)

def terrain_banned(g, ck):
    if g == 'wood': return not most(ck, T_FOREST)
    if g == 'horses': return ck in SOUTH or not most(ck, T_HORSE)
    if g == 'cattle': return most(ck, T_NO_CATTLE)
    if g == 'stone': return most(ck, T_NO_STONE)
    if g == 'grain': return most(ck, T_NO_GRAIN)
    if g == 'rice': return ck not in SOUTH and not (ck in F and F[ck]['region'] in RICE_KEEP_REG)
    if g == 'fish': return not any(p in WATER for p in provs(ck))
    return False

terr_removed = collections.defaultdict(list); terr_locked = []; terr_empty = []
for ck, r in res.items():
    goods = [r['main']] + r['sec']
    drop = [g for g in goods if terrain_banned(g, ck)]
    if not drop: continue
    for g in drop: terr_removed[g].append(ck)
    if r['main'] in drop and r['lock'] in ('han', 'mine'): terr_locked.append((ck, r['main'], r['lock']))
    keep = [g for g in goods if g not in drop]
    r['main'] = keep[0] if keep else None; r['sec'] = keep[1:]
    if not keep: terr_empty.append(ck)

# 删空的县按地形补一种（2026-11-28 拍板）：取县内男爵领最多的地形对应产品，不合规则再依次试生成器的地形补位
T_FILL = {'mountains': 'stone', 'hills': 'stone', 'desert_mountains': 'stone', 'terraced_hills': 'stone',
          'desert': 'wool', 'drylands': 'wool', 'steppe': 'wool', 'oasis': 'fruit',
          'forest': 'wood', 'jungle': 'wood', 'taiga': 'wood', 'wetlands': 'fish',
          'plains': 'grain', 'farmlands': 'grain', 'floodplains': 'grain'}
terr_filled = []
for ck in terr_empty:
    ts = collections.Counter(_TERR.get(p, 'plains') for p in provs(ck))
    cand = [T_FILL.get(t) for t, _ in ts.most_common()]
    cand = ['rice' if (g == 'grain' and ck in SOUTH) else g for g in cand]
    if ck in F: cand += terrain_fill(F[ck], ck)
    cand += ['wool', 'medicaments', 'millet']
    g = next(g for g in cand if g in RAW35 and not terrain_banned(g, ck))
    res[ck]['main'] = g; terr_filled.append((ck, g))
print('terrain fix removed:', {g: len(v) for g, v in sorted(terr_removed.items())})
print('terrain fix hit han/mine-locked mains:', terr_locked)
print('terrain fix emptied then refilled:', terr_filled)
json.dump(dict(removed=terr_removed, locked=terr_locked, empty=terr_empty, filled=terr_filled),
          open('terrain_fix_log.json', 'w', encoding='utf-8'), ensure_ascii=False)

# ---- 手工补宝石产地（2026-12-07 拍板）：只加副产、排副产第一位，不动主产 ----
#   煤精：汉代珠饰、小件雕刻常见，主产辽东（今辽宁抚顺一带）→ 辽东郡高阿那县（含侯城，EU5 抚顺区占比最大）
GEMS_ADD = {'c_uuii_p_3850': '煤精，辽东抚顺一带'}
for ck in GEMS_ADD:
    r = res[ck]
    if r['main'] != 'gems' and 'gems' not in r['sec']: r['sec'].insert(0, 'gems')

for ck, r in res.items():
    goods = {r['main'], *r['sec']}
    assert not any(terrain_banned(g, ck) for g in goods if g), ('地形修正后仍有禁产', ck)
    assert not (ck in SOUTH and goods & NO_GM), ('淮南仍有麦粟', ck)
    assert not (ck in JUNGLE and goods & LIVESTOCK), ('丛林仍有牲畜', ck)
print('south(淮南只种稻):', len(SOUTH), ' jungle(丛林无牲畜):', len(JUNGLE))

mc = mains()
print('mains:', sorted(mc.items(), key=lambda x: x[1]))
print('short:', {g: mc[g] for g in RAW35 if mc[g] < MIN})
print('locks:', collections.Counter(r['lock'] for r in res.values()))
print('sizes:', collections.Counter(1 + len(r['sec']) for r in res.values()))
print('balance moves:', len(log), collections.Counter(x['good'] for x in log))
json.dump(res, open('final_result.json', 'w', encoding='utf-8'), ensure_ascii=False)
json.dump(log, open('final_balance_log.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
