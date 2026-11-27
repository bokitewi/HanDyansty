# 马场 / 产马地（东汉—唐初）→ mod 县；输出 data/horse_matched.json
# 输入：research/R4a_horse_pastures.tsv（官营牧场）、research/R4b_horse_producing.tsv（产马地），
#       以及已有史料里的马：R1 汉志苑、R2 唐志土贡、R3 产地（records.json / r3_matched.json）
# 规则（2026-11-26 拍板）：
#   - 只加副产不动主产；副产已满 3 个也加（可到 1 主 4 副）；丛林县仍不出牲畜（在 gen_final 里拦）
#   - 有县的落县；只能落到郡或部族的，给对应 mod 郡的全部县都加
#   - 八坊收入；《唐会要·诸蕃马印》收入；可信度"低"的不用（八坊太平坊除外）；域外、图外、地望不明的不用
# 落点是逐条人工指定的（PLACE），因为自动匹配对部族、同名郡县错得太多。
#   'J:州/郡' = 该 mod 郡全部县；'C:郡/县' = mod 郡下的某个县
import csv, json, os, sys, collections
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import placematch as pm
SCR = os.path.join(HERE, 'data')
C = pm._C

PLACE = {
    # ---------- R4a 官营牧场 ----------
    '流马苑': ['J:凉州/汉阳', 'C:天水/冀'],                 # 东汉汉阳郡（治冀）
    '苑川牧师苑': ['C:襄武/勇士'],
    '金城牧苑': ['J:凉州/金城'],
    '长利、高望、始昌三苑': ['J:宁州/越嶲', 'J:益州/邛都'],  # 东汉越巂郡（治邛都）
    '万岁苑': ['J:宁州/建宁'],                              # 东汉益州郡
    '汉平苑': ['J:益州/犍为'],
    '右司隶部牧马': ['J:并州/平阳'],
    '马牧（牧苑）': ['C:济北/卢'],                           # 茌平在 mod 卢县
    '三魏猪羊马牧@魏郡': ['J:冀州/魏'],
    '三魏猪羊马牧@阳平郡': ['J:冀州/阳平'],
    '三魏猪羊马牧@广平郡': ['J:冀州/广平'],
    '高平牧官': ['C:安定/萧关'],                             # 今固原
    '马牧（马牧泽）': ['C:始平/愧里'],                       # 兴平（槐里）东南
    '康台泽牧马': ['C:甘陵/平恩'],
    '并州徙牧中转地': ['J:并州/太原'],
    '河阳牧场（马场）·河内段': ['C:河内/河阳', 'C:河内/温', 'C:河内/武涉'],
    '河阳牧场（马场）·石济段': ['C:汲/汲'],
    '漠南高车牧地': ['J:并州/云中', 'J:并州/拓跋', 'J:鲜卑/西鲜卑', 'C:西乌桓/沽源'],  # 东至濡源、西至五原阴山
    '河北马场': ['J:司隶/河内'],
    '代牧': ['C:新兴/广武'],                                 # 今代县
    '忻牧': ['C:新兴/云中'],                                 # mod 新兴郡云中县辖忻州
    '陇上官马牧': ['J:凉州/陇山'],
    '敷州马坊': ['C:上/泥阳'],                               # 今黄陵（汉翟道）
    '苑川十二马牧': ['C:金城/榆中'],
    '青海马牧': ['J:吐谷浑/伏俟'],
    '赤岸泽马群': ['C:冯翊/临晋'],                           # 今大荔
    '石门马坊': ['J:司隶/扶风'],                             # 唐岐州
    '陇右监牧·陇西': ['J:凉州/襄武', 'J:凉州/南安'],         # 唐渭州
    '陇右监牧·金城': ['J:凉州/金城'],                        # 唐兰州
    '陇右监牧·平凉': ['J:并州/安定'],                        # 唐原州（固原、彭阳、萧关）
    '陇右监牧·天水': ['J:凉州/汉阳', 'J:凉州/天水'],         # 唐秦州
    '保乐坊': ['J:司隶/扶风'],
    '甘露坊': ['C:新平/杜阳'],                               # 麟游
    '普润坊': ['C:新平/杜阳'],                               # 麟游西北
    '岐阳坊': ['C:扶风/阳遂'],                               # 岐山东北（周原）
    '太平坊': ['C:上/漆垣'],                                 # 唐宁州（宁县襄乐）；可信度低，但八坊整组收入
    '宜禄坊': ['C:新平/阴盘'],                               # 长武（宜禄）
    '安定坊': ['C:安定/临泾'],                               # 泾川（安定）
    # ---------- R4b 产马地 ----------
    '冉駹夷': ['J:益州/汶山'],
    '汶山郡': ['J:益州/汶山'],
    '会无县': ['C:越嶲/会无'],
    '滇池县': ['C:建宁/滇池'],
    '叟、濮': ['J:宁州/建宁', 'J:宁州/越嶲', 'J:宁州/牂牁', 'J:宁州/永昌'],
    '南中五十八部夷': ['J:宁州/建宁', 'J:宁州/云南', 'J:交州/兴古', 'J:宁州/永昌'],
    '垫江县': ['C:广汉/垫江'],
    '巴西郡': ['J:益州/巴西'],
    '东谢蛮': ['J:宁州/牂牁'],
    '牂牁蛮': ['J:宁州/牂牁'],
    '安定、北地、上郡三郡': ['J:并州/安定', 'J:并州/北地', 'J:并州/上'],
    '烧当羌': ['J:凉州/西平', 'J:吐谷浑/鄯州'],              # 湟中
    '凉州(张轨所部)': ['J:凉州/武威'],
    '契苾部': ['J:凉州/武威'],
    '南凉': ['J:凉州/西平', 'J:吐谷浑/鄯州'],
    '氐人': ['J:益州/武都', 'J:益州/阴平'],
    '武都郡(氐傁)': ['J:益州/武都'],
    '白马氐': ['J:益州/武都', 'J:益州/阴平'],
    '辽西乌桓': ['J:幽州/辽西'],
    '鲜卑轲比能部': ['J:鲜卑/西鲜卑'],
    '鲜卑素利部': ['J:幽州/东乌桓'],
    '南匈奴': ['J:并州/云中', 'C:河西/美稷'],
    '北匈奴三木楼訾部': ['J:于都斤/嗢昆'],
    '芮芮': ['J:于都斤/嗢昆'],
    '高车(敕勒)诸部': ['J:并州/云中', 'J:并州/拓跋', 'J:鲜卑/西鲜卑'],
    '尔朱部': ['J:并州/新兴'],
    '突厥(乙息记可汗)': ['J:于都斤/嗢昆'],
    '东突厥启民可汗部': ['J:并州/云中'],
    '突厥降户': ['J:并州/铁弗'],
    '薛延陀': ['J:于都斤/于掘列施'],
    '突厥': ['J:于都斤/嗢昆'],                               # 诸蕃马印"突厥马"
    '碛南突厥部': ['J:鲜卑/汪吉'],
    '阿史德、苏农、执失等部': ['J:鲜卑/汪吉'],
    '斛薛部': ['J:鲜卑/汪吉'],
    '回纥、仆骨': ['J:于都斤/嗢昆'],
    '拔野古': ['J:于都斤/斡难'],
    '夫余国': ['J:渤海/扶余'],
    '濊': ['J:沃沮/濊貘'],
    '高句丽(都平壤)': ['J:幽州/乐浪'],
    '高句丽': ['J:高句丽/高句丽'],
    '挹娄': ['J:虑真/肃慎', 'J:虑真/率宾-安边'],
    '肃慎氏': ['J:虑真/肃慎', 'J:虑真/率宾-安边'],
    '勿吉': ['J:虑真/肃慎'],
    '失韦': ['J:契丹/青兴安'],
    '室韦塞曷支部': ['J:契丹/青兴安'],
    '豆莫娄': ['J:渤海/西扶余'],
    '地豆于': ['J:鲜卑/沙陀国'],
    '库莫奚': ['J:鲜卑/西乌桓'],
    '契丹': ['J:契丹/临潢'],
    '奚': ['J:鲜卑/西乌桓'],
    '辰韩': ['J:弁辰/辰韩'],
    '蒲类国': ['J:北匈奴/蒲昌'],
    '移支国、东且弥国': ['C:哈剌火州/吉木萨尔', 'C:疏勒/天山'],
    '焉耆': ['J:西域/焉耆'],
    '龟兹': ['J:西域/龟兹'],
    '于阗': ['C:于阗/于阗'],
    '高昌国': ['C:车师后国/车师'],
    '渴盘陁国': ['C:于阗/于阗'],                             # mod 于阗县辖蒲犁（塔什库尔干）
    '疏勒': ['J:西域/疏勒'],
    '葛逻禄': ['J:北匈奴/黑水'],
    '吐谷浑': ['J:吐谷浑/吐谷浑', 'J:吐谷浑/伏俟', 'J:凉州/洮西'],
    '青海(龙种、青海骢)': ['J:吐谷浑/伏俟'],
    '吐谷浑青海牧地': ['J:吐谷浑/伏俟'],
    '吐谷浑白兰': ['C:果洛/白兰'],
    '乙弗鲜卑': ['J:吐谷浑/伏俟'],
    '党项羌': ['J:吐谷浑/果洛'],
    '邓至国': ['J:益州/阴平'],
}
SKIP = {
    '凉州诸苑': '只说凉州，苑名、郡县都没记载',
    '幽州牧官': '牧地所在没记载',
    '河西牧地': '"河西"有鄂尔多斯—宁夏、河西走廊两说',
    '南马牧': '可信度低，所在是推测',
    '陇右牧（总监': '总监驻地和诸牧所在没记载（唐初各监已按州收入）',
    '河曲（一作河西）八监': '可信度低，地望不明',
    '河西四郡': '原文只说"畜"，所述为西汉',
    '安定、北地、上郡、陇西、天水、金城六郡': '原文只说"多畜牧"，没点名马',
    '浑部': '皋兰都督府治所屡迁，落不到郡',
    '吐蕃': '大部在地图外',
    '附国': '地图内没有对应的县',
    '女国': '所在未定，可能在地图外',
    '大宛': '域外（地图外）',
    '康国': '域外（地图外）',
}

def lookup(table, name, jun):
    hits = [k for k in table if (k.split('@')[0] in name) and ('@' not in k or k.split('@')[1] in jun)]
    if not hits: return None
    return max(hits, key=len)            # 最长匹配：'高句丽(都平壤)' 优先于 '高句丽'，'突厥降户' 优先于 '突厥'

def resolve(t):
    kind, path = t.split(':', 1)
    a, b = path.split('/')
    if kind == 'J':
        cs = [ck for ck, v in C.items() if len(v['chain_names']) >= 3 and v['chain_names'][1] == a and v['chain_names'][-1] == b]
    else:
        cs = [ck for ck, v in C.items() if v['chain_names'] and v['chain_names'][-1] == a and v['name'] == b]
    assert cs, ('落点找不到', t)
    if kind == 'C': assert len(cs) == 1, ('县名不唯一', t, cs)
    return cs

def load(path, kind):
    rows = []
    with open(path, encoding='utf-8-sig', newline='') as fh:
        for r in csv.DictReader(fh, delimiter='\t'):
            r = {k.split('(')[0].strip(): (v or '').strip() for k, v in r.items() if k}
            r['kind'] = kind
            r['name'] = r.get('机构或牧场名') or r.get('地名或部族') or ''
            rows.append(r)
    return rows

if __name__ == '__main__':
    rows = load(os.path.join(HERE, 'research', 'R4a_horse_pastures.tsv'), '牧场') + \
           load(os.path.join(HERE, 'research', 'R4b_horse_producing.tsv'), '产马地')
    out, skipped, uncovered = [], [], []
    for r in rows:
        name, jun = r['name'], r.get('郡', '')
        sk = lookup(SKIP, name, jun)
        pk = lookup(PLACE, name, jun)
        if sk and (not pk or len(sk) >= len(pk)):
            skipped.append((r['kind'], r.get('朝代'), name, SKIP[sk])); continue
        if not pk:
            uncovered.append((r['kind'], r.get('朝代'), name)); continue
        base = dict(kind=r['kind'], dyn=r.get('朝代', ''), name=name, jun=jun, xian=r.get('县', ''), jindi=r.get('今地', ''),
                    text=r.get('原文片段', ''), src=r.get('出处', ''), cred=r.get('可信度', ''), place=PLACE[pk])
        for t in PLACE[pk]:
            for c in resolve(t):
                out.append(dict(base, target=t, county=c))
    assert not uncovered, ('有条目没指定落点也没列入不用', uncovered)
    # 既有史料里的马（R1 汉志苑 / R2 唐志土贡 / R3 产地）
    REC = json.load(open(os.path.join(SCR, 'records.json'), encoding='utf-8'))
    for ck, d in REC.items():
        for t in d.get('horses', []):
            out.append(dict(kind='既有史料', dyn='', name=t.split(':', 1)[1], text=t, src=t.split(':')[0], county=ck))
    for r in json.load(open(os.path.join(SCR, 'r3_matched.json'), encoding='utf-8')):
        if r['key'] == 'horses' and r['counties'] and r['site'] in ('产地', '产地(推定)', '原料产地', '贡地'):
            out.append(dict(kind='既有史料', dyn='', name=r['name'], text=r['name'], src='R3', county=r['counties'][0]))
    json.dump(out, open(os.path.join(SCR, 'horse_matched.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    cnt = collections.Counter(r['county'] for r in out)
    used = len(rows) - len(skipped)
    print('rows', len(rows), 'used', used, 'skipped', len(skipped), '-> record-county pairs', len(out), 'distinct counties', len(cnt))
    for s in skipped: print('SKIP', *s)
