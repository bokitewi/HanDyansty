# 466 义嘉剧本头衔静态校验报告

由 tools/hd_466/validate_466.py 生成。未进游戏。

## 一、开局日 466.1.9

头衔有持有者 2418 个；有地县 2022 个。
- 检查 1 持有者未定义：0 处
- 检查 1 持有者开局日不在世：0 处
- 检查 2 liege 头衔不存在：0 处
- 检查 2 liege 头衔无持有者：0 处
- 检查 3 同一持有者主君不一致：2 处
  - hd_466_chief_lelang: 主君 ['None', 'korean_go_goguryeo_12']；头衔 c_beishui->0 c_chaoxian1->0 c_hunmi->0 c_ledu->0 c_uuii_p_3416->d_lelang d_lelang->k_uuii_goguryeo_region
  - hd_466_chief_daifang: 主君 ['None', 'korean_go_goguryeo_12']；头衔 c_daifang->0 c_haimin->0 c_uuii_p_3407->d_daifang c_uuii_p_3408->d_daifang c_zhaoming->0 d_daifang->k_uuii_goguryeo_region
- 检查 4 封臣头衔不低于主君头衔：0 处
- 检查 5 有地县无持有者：0 处

## 二、顶层势力连通块（飞地）

主块 = 首府县所在块（无则取最大块）。下表只列有飞地的势力；每块列出所含郡与县数。

- **1800973**（k_jiangzhou（江州），267 县，2 块）主块 264 县
  - 飞地 3 县：始安3（冯乘、始安、营浦）
- **lanling_xiao_555**（k_uuii_yizhou（益州），131 县，2 块）主块 129 县
  - 飞地 2 县：涪陵1、巴1（枳、南平）
- **hd_466_yuan_tanyuan**（k_uuii_jiaozhou（交州），111 县，2 块）主块 102 县
  - 飞地 9 县：九真5、奠边4（朱靓、赢娄、苟漏、胥浦、无功、安定、嘉宁、河西、成懽）
- **chenjun_yin_038**（k_uuii_yuzhou（豫州），89 县，2 块）主块 54 县
  - 飞地 35 县：寿春7、庐江7、九江6、六安6、钟离5、弋阳4（池阴、舒鸠、轪、戈阳、期思、西阳、安丰、蓼、安风、寿春、泌阳、六安…）
- **korean_go_goguryeo_12**（k_uuii_goguryeo_region（高句丽），63 县，4 块）主块 35 县
  - 飞地 24 县：濊貘9、带方6、沃沮6、乐浪3（c_BAL_southyongwon、含资、悉直、马斤押、于斯内、首乙吞、升平、伊文岘、镂方、提奚、优休牟涿、伯济…）
  - 飞地 3 县：乐浪3（讑邯、遂成、黏蝉）
  - 飞地 1 县：乐浪1（增池）
- **1800951**（h_china（），40 县，5 块）主块 11 县
  - 飞地 11 县：宜城11（凓阳、春谷、宣城、安吴、勇里、临城、陵阳、赭圻、泾、宛陵、虎林）
  - 飞地 7 县：丹阳6、毗陵1（京城、于湖、芜湖、江乘、牛渚坁、建业、丹阳）
  - 飞地 7 县：广陵7（齐宁、海陵、海安、盐渎、高邮、匡奇、射阳）
  - 飞地 4 县：淮南4（成惪、浚遒、西曲阳、当涂）
- **hd_466_chief_mahan_mahan**（d_mahan_mahan（耽罗），12 县，2 块）主块 11 县
  - 飞地 1 县：耽罗1（东耽罗）
- **hd_466_chief_xiematai**（d_xiematai（南海道），5 县，2 块）主块 4 县
  - 飞地 1 县：南海道1（淡路）
- **hd_466_chief_zhongbu**（c_uuii_p_4402（相模），5 县，2 块）主块 3 县
  - 飞地 2 县：d_tokaido2（远江、骏河）
- **hd_466_chief_loulan**（d_loulan（），5 县，2 块）主块 4 县
  - 飞地 1 县：d_loulan1（蒲昌）
- **1900222**（d_chenhan_bianchen（辰韩），4 县，2 块）主块 3 县
  - 飞地 1 县：辰韩1（上县）
- **hd_466_chief_lelang**（d_lelang（乐浪），4 县，4 块）主块 1 县
  - 飞地 1 县：乐浪1（朝鲜）
  - 飞地 1 县：乐浪1（浑弥）
  - 飞地 1 县：乐浪1（乐都）
- **hd_jpfill_466_west_bando**（d_west_bando（），3 县，2 块）主块 2 县
  - 飞地 1 县：d_west_bando1（c_izu）

有飞地的顶层势力 13 个。

## 三、其余 12 个开局重放比对（改动前 / 改动后）

- 22.11.13：0 处差异
- 89.1.30：0 处差异
- 190.1.1：0 处差异
- 218.1.1：0 处差异
- 253.3.1：0 处差异
- 263.9.20：0 处差异
- 304.11.20：0 处差异
- 346.12.10：0 处差异
- 370.2.13：0 处差异
- 404.3.24：0 处差异
- 528.5.18：0 处差异
- 617.6.23：0 处差异

合计 0 处。

## 五、顶层势力与县数

- 1415014（e_bingzhou（并代））：662 县
- 1800973（k_jiangzhou（江州））：267 县
- lanling_xiao_555（k_uuii_yizhou（益州））：131 县
- nanzu_xue_100（k_uuii_xuzhou（徐州））：114 县
- hd_466_yuan_tanyuan（k_uuii_jiaozhou（交州））：111 县
- chenjun_yin_038（k_uuii_yuzhou（豫州））：89 县
- 1800976（k_uuii_yangzhou（扬州））：77 县
- korean_go_goguryeo_12（k_uuii_goguryeo_region（高句丽））：63 县
- yujiulv_50001（k_xianbei（鲜卑））：60 县
- 1802172（k_uuii_qingzhou（青州））：43 县
- 1800951（h_china（））：40 县
- korean_buyeo_35（k_uuii_mahan_region（马韩））：38 县
- hd_466_chang_zhenqi（d_ruyang（汝阳））：18 县
- hd_466_cui_daogu（d_jinan（济南））：18 县
- hedong_liu_295（d_hanzhong（汉中））：17 县
- chouchi_yang_060（d_wudou（武都））：16 县
- 247368（k_tuyuhun（））：15 县
- hd_466_chief_mahan_mahan（d_mahan_mahan（耽罗））：12 县
- hd_466_chief_chuyun_xiematai（d_chuyun_xiematai（东山阴道））：10 县
- hd_466_chief_duima（d_duima（西山阳道））：9 县
- hd_jpfill_466_hdtb_zhangzhung（d_hdtb_zhangzhung（象雄））：9 县
- hd_jpfill_466_hdtb_jangtang（d_hdtb_jangtang（羌塘））：9 县
- hd_jpfill_466_hdtb_lhasa（d_hdtb_lhasa（拉萨））：9 县
- hd_466_chief_qiuci_tianshanbeilu（d_qiuci_tianshanbeilu（龟兹））：7 县
- hd_466_chief_zhuzi（d_zhuzi（筑紫））：6 县
- hd_466_chief_yutian（d_yutian（于阗））：6 县
- han_bo_zhou（d_puchang（蒲昌））：6 县
- hd_jpfill_466_hdtb_bailang（d_hdtb_bailang（白狼））：6 县
- hd_466_chief_bianhan（d_bianhan（弁韩））：5 县
- hd_466_chief_jingji（d_jingji（畿内））：5 县
- hd_466_chief_xiematai（d_xiematai（南海道））：5 县
- hd_466_chief_zhongbu（c_uuii_p_4402（相模））：5 县
- hd_jpfill_466_hitakami（d_hitakami（））：5 县
- hd_466_chief_loulan（d_loulan（））：5 县
- hd_466_chief_yanqi（d_yanqi（焉耆））：5 县
- hd_466_chief_shule（d_shule（疏勒））：5 县
- hd_jpfill_466_rinan（d_rinan（日南））：5 县
- hd_466_chief_SW_heicheziguo（d_SW_heicheziguo（））：5 县
- hd_466_chief_SW_dashiweiguo（d_SW_dashiweiguo（））：5 县
- hd_466_chief_em_wuguguo（d_em_wuguguo（））：5 县
- hd_466_chief_LIAO_shangjing（d_LIAO_shangjing（））：5 县
- hd_466_chief_sagu（d_sagu（萨孤））：5 县
- 1900222（d_chenhan_bianchen（辰韩））：4 县
- hd_466_chief_gounu（d_gounu（狗奴））：4 县
- hd_jpfill_466_tosando（d_tosando（））：4 县
- hd_jpfill_466_sum（d_sum（））：4 县
- hd_466_chief_yuni（d_yuni（窳匿））：4 县
- hd_466_chief_dawan（d_dawan（大宛））：4 县
- hd_466_chief_BAL_cheolli（d_BAL_cheolli（肃慎））：4 县
- hd_466_chief_yuwen（d_yuwen（宇文））：4 县
- hd_466_chief_lelang（d_lelang（乐浪））：4 县
- hd_466_chief_zhuya（d_zhuya（珠崖））：4 县
- hd_466_chief_LIAO_linhuang（d_LIAO_linhuang（））：4 县
- hd_466_chief_SW_qingxingan（d_SW_qingxingan（））：4 县
- hd_jpfill_466_west_bando（d_west_bando（））：3 县
- hd_jpfill_466_menas（d_menas（））：3 县
- hd_466_chief_shanshan_jingzhou（d_shanshan_jingzhou（鄯善））：3 县
- hd_466_chief_BAL_yeojintang（d_BAL_yeojintang（））：3 县
- hd_466_chief_daifang（d_daifang（带方））：3 县
- hd_466_chief_taibei（d_taibei（夷州））：3 县
- hd_466_chief_cheshihouguo（d_cheshihouguo（车师后国））：3 县
- 另有 9 个 3 县以下的顶层势力
- 断言 h_china 持有者 1800951（应为 1800951）、e_bingzhou 持有者 1415014（应为 1415014）均为顶层：通过

## 六、新人物生卒

虚构郡守、首领 267 人，生卒不合规 0 人
史实新人物 10 人：
  - hd_466_chang_zhenqi 生(425, 1, 1) 卒(470, 1, 1)
  - hd_466_cui_daogu 生(424, 1, 1) 卒(474, 1, 1)
  - hd_466_gao_yun 生(390, 1, 1) 卒(487, 2, 20)（404 开局在世）
  - hd_466_he_huiwen 生(420, 1, 1) 卒(466, 10, 15)
  - hd_466_kong_bogong 生(420, 1, 1) 卒(469, 11, 1)
  - hd_466_kong_ji 生(416, 1, 1) 卒(466, 3, 24)
  - hd_466_liu_hu 生(420, 1, 1) 卒(466, 10, 10)
  - hd_466_wu_xi 生(427, 1, 1) 卒(471, 8, 20)
  - hd_466_yuan_tanyuan 生(420, 1, 1) 卒(466, 7, 16)
  - hd_466_zhang_xingshi 生(420, 1, 1) 卒(478, 1, 1)

## 七、指向未定义人物的引用

改动前 60 处，改动后 60 处，新增 0 处

