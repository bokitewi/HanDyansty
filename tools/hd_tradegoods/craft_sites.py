# Curated Han-Jin manufactured-goods sites -> mod county/province (draft for user review)
import json, os, re, glob, collections
import placematch as pm
SCR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data')
C = pm._C
SD = json.load(open(os.path.join(SCR, 'special_districts.json')))
used = collections.Counter(d['prov'] for d in SD)
# also pre-built districts in history (districts = { district = { type = ... } })
for f in glob.glob(r'E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty/history/provinces/*.txt'):
    t = open(f, encoding='utf-8-sig', errors='ignore').read()
    for m in re.finditer(r'^(\d+)\s*=\s*\{', t, re.M):
        seg = t[m.end():m.end() + 400]
        if re.search(r'^\s*districts\s*=', seg.split('\n}')[0], re.M): used[int(m.group(1))] += 1
# (good, 名称, 郡, 县, 今地, 置信, 依据)
SITES = [
 ('books_paper', '尚方纸坊', '河南', '洛阳', '', '高', '后汉书·宦者传：蔡伦为尚方令造纸'),
 ('books_paper', '长安纸坊', '京兆', '长安', '', '用户', '用户指定；灞桥出土麻纸'),
 ('books_paper', '扶风纸坊', '扶风', '美阳', '', '用户', '用户指定；中颜村出土麻纸'),
 ('books_paper', '左伯纸坊', '东莱', '掖', '', '用户', '用户指定；左伯东莱人，"子邑之纸"'),
 ('books_paper', '剡溪藤纸', '会稽', '剡', '', '低', '东晋藤角纸（"剡藤"名见唐）'),
 ('books_paper', '蜀郡麻纸', '蜀', '成都', '', '低', '蜀纸（汉晋待核）'),
 ('textiles', '齐三服官', '齐', '临淄', '', '高', '汉志：临淄有服官；贡禹传三服官'),
 ('textiles', '襄邑服官', '陈留', '襄邑', '', '高', '汉志：襄邑有服官，出锦'),
 ('textiles', '东西织室', '京兆', '长安', '', '高', '少府东西织室'),
 ('textiles', '蜀郡锦官', '蜀', '成都', '', '高', '蜀锦；锦官城'),
 ('textiles', '江原黄润细布', '蜀', '江原', '', '高', '华阳国志：黄润细布'),
 ('textiles', '会稽越布', '会稽', '山阴', '', '高', '后汉书陆续传：越布'),
 ('textiles', '朝歌罗绮', '汲', '朝歌', '', '中', '西晋朝歌罗绮'),
 ('textiles', '房子绵纩', '赵', '房子', '', '中', '房子绵纩'),
 ('textiles', '亢父缣', '山阳', '亢父', '', '中', '亢父缣'),
 ('textiles', '鲁缟', '鲁', '鲁', '', '中', '鲁缟'),
 ('textiles', '清河缣', '清河', '甘陵', '', '中', '清河缣'),
 ('textiles', '哀牢桐华布', '永昌', '', '云南保山', '高', '后汉书哀牢传：兰干细布、桐华布'),
 ('textiles', '交趾细葛', '交趾', '', '越南北宁', '高', '交趾细葛'),
 ('textiles', '汶山班罽', '汶山', '汶江', '', '高', '华阳国志：班罽、旄毡'),
 ('lacquerware', '蜀郡西工', '蜀', '成都', '', '高', '汉志工官；乐浪出土"蜀郡西工"铭漆器'),
 ('lacquerware', '广汉工官', '广汉', '雒', '四川广汉', '高', '汉志：广汉工官；"广汉郡工官"铭'),
 ('lacquerware', '莒市漆器', '东莞', '莒', '', '中', '"筥市"铭漆器'),
 ('lacquerware', '布山漆器', '郁林', '布山', '', '中', '"布山"铭漆器'),
 ('lacquerware', '番禺漆器', '南海', '番禺', '', '中', '"蕃禺"铭漆器'),
 ('lacquerware', '汝阴漆器', '汝阴', '汝阴', '', '中', '"女阴库"铭漆器'),
 ('lacquerware', '东阳漆器', '', '东阳', '江苏盱眙', '中', '"东阳"铭漆器'),
 ('glass', '合浦琉璃', '合浦', '合浦', '', '中', '钾玻璃本地生产（推定）'),
 ('glass', '交趾水精椀', '交趾', '', '越南北宁', '中', '抱朴子：交广铸水精椀'),
 ('glass', '番禺琉璃', '南海', '番禺', '', '中', '抱朴子：交广铸水精椀'),
 ('glass', '临湘琉璃', '', '临湘', '湖南长沙', '中', '楚地铅钡玻璃'),
 ('glass', '布山琉璃', '郁林', '布山', '', '低', '玻璃器皿、珠（推定）'),
 ('jewelry', '尚方镜', '河南', '洛阳', '', '中', '尚方镜、博局镜'),
 ('jewelry', '会稽镜', '会稽', '山阴', '', '高', '会稽神兽/画像镜'),
 ('jewelry', '上虞镜', '会稽', '上虞', '', '中', '龙虎镜'),
 ('jewelry', '武昌镜', '江夏', '鄂', '', '高', '鄂城神兽镜'),
 ('jewelry', '吴郡镜', '吴', '吴', '', '中', '吴郡铜镜'),
 ('jewelry', '蜀郡金银扣器', '蜀', '成都', '', '高', '金银扣器'),
 ('jewelry', '广汉金银扣器', '广汉', '雒', '四川广汉', '高', '金银扣器'),
 ('jewelry', '河内工官', '河内', '怀', '', '中', '汉志：怀有工官'),
 ('jewelry', '颍川工官', '颍川', '阳翟', '', '中', '汉志：阳翟有工官'),
 ('jewelry', '南阳工官', '南阳', '宛', '', '中', '汉志：宛有工官'),
 ('jewelry', '泰山工官', '泰山', '奉高', '', '中', '汉志：奉高有工官'),
 ('jewelry', '济南工官', '济南', '东平陵', '', '中', '汉志：东平陵有工官'),
 ('beer', '宜城醪', '襄阳', '宜城', '', '高', '宜城醪醴'),
 ('beer', '苍梧缥清', '苍梧', '广信', '', '中', '苍梧缥清'),
 ('beer', '中山冬酿', '中山', '卢奴', '', '高', '中山醇酎'),
 ('beer', '酃渌', '湘东', '酃', '', '中', '酃酒'),
 ('beer', '醴陵渌酒', '长沙', '醴陵', '', '中', '渌酒'),
 ('beer', '九酝春酒', '', '谯', '安徽亳州', '中', '曹操献九酝酒法'),
 ('beer', '若下酒', '吴', '乌程', '', '低', '若下酒'),
 ('cheese', '南匈奴湩酪', '', '美稷', '', '低', '南匈奴美稷'),
 ('cheese', '乌桓酪', '上谷', '', '河北张家口', '高', '后汉书乌桓传'),
 ('cheese', '兴古牛酥酪', '兴古', '', '云南文山', '中', '华阳国志：牛酥酪'),
 ('cheese', '羌酪', '西平', '', '青海西宁', '低', '羌地（推定）'),
 ('cheese', '河西酪', '武威', '姑臧', '', '低', '河西（推定）'),
 ('meat', '吴中鲈脍', '吴', '吴', '', '中', '张翰莼鲈'),
 ('meat', '寻阳鱼鲊', '', '寻阳', '江西九江', '低', '鱼鲊'),
 ('meat', '沃沮海产', '沃沮', '夫租', '', '中', '东沃沮干制海产'),
 ('meat', '羌煮', '西平', '', '青海西宁', '低', '羌煮'),
 ('meat', '貊炙', '玄菟', '', '辽宁抚顺', '低', '貊炙'),
 ('leather', '乌桓刺韦', '上谷', '', '河北张家口', '高', '乌桓刺韦、氀毼'),
 ('leather', '代北旃裘', '代', '', '河北蔚县', '高', '货殖列传：旃裘筋角'),
 ('leather', '雁门旃裘', '雁门', '', '山西代县', '高', '货殖列传：旃裘筋角'),
 ('leather', '汶山旄毡', '汶山', '汶江', '', '高', '旄毡'),
 ('leather', '沃沮貂皮', '沃沮', '夫租', '', '中', '貂皮'),
 ('leather', '东阿煮胶', '', '东阿', '', '中', '阿胶（煮牛皮）'),
]
out = []
for g, nm, jun, xian, jd, conf, src in SITES:
    cs, how = pm.match2(jun, xian, jd)
    if not cs and jd: cs, how = [pm.jindi_place(jd)] if pm.jindi_place(jd) else [], 'jindi2'
    ck = cs[0] if cs else ''
    prov = ''
    if ck:
        bars = C[ck]['baronies']
        free = [p for _, p in bars if not used[p]]
        prov = free[0] if free else bars[0][1]
        used[prov] += 1
    out.append(dict(good=g, name=nm, jun=jun, xian=xian, conf=conf, src=src, county=ck,
                    cname=C[ck]['name'] if ck else '', duchy=C[ck]['chain_names'][-1] if ck else '', prov=prov, how=how))
json.dump(out, open(os.path.join(SCR, 'craft_sites.json'), 'w'), ensure_ascii=False, indent=1)
for o in out: print(o['good'], o['name'], '->', o['cname'], o['duchy'], o['prov'], o['how'])
