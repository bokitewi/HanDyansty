# 写入 mod：common/trade/county_potential_trade_goods/county_potential_trade_goods.txt
# 用法：python gen_final.py && python build.py
import os, sys, json, csv, collections
HERE = os.path.dirname(os.path.abspath(__file__))
MOD = os.path.abspath(os.path.join(HERE, '..', '..'))
sys.path.insert(0, HERE)
import write_out

HEADER = '''# 县潜在产品（CK3 1.21 county_potential_trade_goods）——汉晋春秋
# 由 tools/hd_tradegoods/gen_final.py + build.py 生成，勿手改；设计与拍板记录见 docs/县产品_EU5重做/设计草案.md
# 规则：每县 主产1 + 副产2~3；主产 = EU5 原材料（按汉晋裁剪作物），汉志铁官/盐官等所在县改矿产，矿洞特殊区强制对应矿产；
#       朝鲜、日本以原版 CK3 分配为主；35 种原产各至少 11 个县为主产；9 种加工品不挂县（本次跳过）。
#       淮河、秦岭以南（南阳盆地除外）不出谷物/粟黍，一律为稻；过半男爵领为丛林的县不出牛/马/羊毛。
#       东汉至唐初有马场/产马地记载的县加马为副产（tools/hd_tradegoods/horse_match.py）。
#       地形修正（2026-11-28，只删不补，县地形按过半男爵领）：木材只出于丛林/森林/针叶林；马只出于平原/草原/旱地且淮南不出；
#       山地/丛林/沙漠/沙漠山地/沼泽不出牛；平原/沙漠/森林/农田/洪泛平原/绿洲不出石料；山地/沙漠/旱地不出谷物（麦）；
#       淮北不出稻（朝鲜、日本保留）；不挨海、可通航大河、湖泊的县不出鱼。
'''

ZH = {'grain': '谷物', 'millet': '粟黍', 'rice': '稻米', 'fish': '鱼', 'fruit': '水果', 'oil': '油', 'honey': '蜂蜜', 'tea': '茶',
      'horses': '马', 'cattle': '牛', 'silver': '银', 'gold': '金', 'iron': '铁', 'copper': '铜', 'wine': '葡萄酒', 'gems': '宝石',
      'amber': '琥珀', 'ivory': '象牙', 'jade': '玉', 'wood': '木材', 'hemp': '大麻', 'wool': '羊毛', 'cotton': '棉', 'flax': '苎葛(亚麻位)',
      'furs': '毛皮', 'sugar': '糖', 'spices': '香料', 'ceramics': '陶瓷', 'silk': '丝', 'incense': '熏香', 'medicaments': '药材',
      'stone': '石料', 'salt': '盐', 'alum': '明矾', 'dyes': '染料'}
LOCK = {None: '', 'han': '汉志官营/物产', 'mine': '矿洞特殊区', 'balance': '补足11县'}

if __name__ == '__main__':
    res =json.load(open(os.path.join(HERE, 'data', 'final_result.json'), encoding='utf-8'))
    out = os.path.join(MOD, 'common', 'trade', 'county_potential_trade_goods', 'county_potential_trade_goods.txt')
    os.chdir(os.path.join(HERE, 'data'))
    st = write_out.write(res, out, HEADER)
    print('written', out); print(st)
    # review table
    C = json.load(open('mod_counties.json', encoding='utf-8'))
    EXTRA_NAME = {'c_xinjing': ('新津', ['蜀']), 'c_anyue': ('安岳', ['江阳']), 'c_pingchuan': ('平川', ['梓潼']), 'c_lingguan': ('灵关', ['汉嘉'])}
    for ck in res:
        if ck not in C:
            n, cn = EXTRA_NAME.get(ck, (ck, []))
            C[ck] = dict(name=n, chain_names=['巴蜀', '益州'] + cn)
    horse = collections.defaultdict(list)
    if os.path.exists('horse_matched.json'):
        for h in json.load(open('horse_matched.json', encoding='utf-8')):
            if h['kind'] != '既有史料': horse[h['county']].append(f"{h['dyn']}{h['name']}")
    doc = os.path.join(MOD, 'docs', '县产品_EU5重做', '逐县产品表.csv')
    with open(doc, 'w', encoding='utf-8-sig', newline='') as fh:
        w = csv.writer(fh)
        w.writerow(['县key', '县名', '郡', '州', '主产', '副产', '来源', '主产依据', '马场/产马地记载'])
        for ck in sorted(res, key=lambda k: (C[k]['chain_names'], C[k]['name'])):
            r = res[ck]; cn = C[ck]['chain_names']
            w.writerow([ck, C[ck]['name'], cn[-1] if cn else '', cn[1] if len(cn) > 1 else '', ZH.get(r['main'], ''),
                        '、'.join(ZH[g] for g in r['sec']), {'eu5': 'EU5', 'vanilla': '原版CK3', 'manual': '手工(新县)'}[r['src']], LOCK[r['lock']],
                        '；'.join(dict.fromkeys(horse.get(ck, [])))])
    print('review table', doc)
