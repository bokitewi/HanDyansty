# 550 始兴起兵剧本头衔静态校验报告

由 tools/hd_550/validate_550.py 生成。未进游戏。

## 一、开局日 550.2.2

头衔有持有者 2402 个；有地县 2022 个。
- 检查 1 持有者未定义：0 处
- 检查 1 持有者开局日不在世：0 处
- 检查 2 liege 头衔不存在：0 处
- 检查 2 liege 头衔无持有者：0 处
- 检查 3 同一持有者主君不一致：2 处
  - hd_528_chief_lelang: 主君 ['None', 'korean_go_goguryeo_7']；头衔 c_beishui->0 c_chaoxian1->0 c_hunmi->0 c_ledu->0 c_uuii_p_3416->d_lelang d_lelang->k_uuii_goguryeo_region
  - hd_528_chief_daifang: 主君 ['None', 'korean_go_goguryeo_7']；头衔 c_daifang->0 c_haimin->0 c_uuii_p_3407->d_daifang c_uuii_p_3408->d_daifang c_zhaoming->0 d_daifang->k_uuii_goguryeo_region
- 检查 4 封臣头衔不低于主君头衔：0 处
- 检查 5 有地县无持有者：0 处

## 二、顶层势力连通块（飞地）

主块 = 首府县所在块（无则取最大块）。下表只列有飞地的势力；每块列出所含郡与县数。

- **hd_528_yuan_shanjian**（e_youyan（燕蓟），709 县，2 块）主块 678 县
  - 飞地 31 县：寿春7、六安6、淮阴5、钟离5、淮南4、弋阳4（舒鸠、轪、戈阳、期思、西阳、安丰、蓼、安风、寿春、泌阳、六安、灊…）
- **hd_528_xiao_ji**（k_uuii_yizhou（益州），112 县，2 块）主块 111 县
  - 飞地 1 县：巴1（南平）
- **hd_528_xiao_gang**（h_china（），111 县，3 块）主块 92 县
  - 飞地 12 县：九江6、历阳5、广陵1（池阴、涂中、杨荷、历阳、橐泉、居巢、阜陵、阴陵、江都、堂邑、全椒、广陵）
  - 飞地 7 县：广陵7（齐宁、海陵、海安、盐渎、高邮、匡奇、射阳）
- **1402759**（k_uuii_jiaozhou（交州），98 县，5 块）主块 68 县
  - 飞地 15 县：南海8、东官7（清远、汕尾、河源、汕头、南海、深圳、翁源、番禺、花都、东莞、惠东、博罗…）
  - 飞地 9 县：九真5、奠边4（朱靓、赢娄、苟漏、胥浦、无功、安定、嘉宁、河西、成懽）
  - 飞地 5 县：始安3、广信2（荡山、冯乘、马江、始安、营浦）
  - 飞地 1 县：南海1（四会）
- **korean_go_goguryeo_7**（k_uuii_goguryeo_region（高句丽），63 县，4 块）主块 35 县
  - 飞地 24 县：濊貘9、沃沮6、带方6、乐浪3（c_BAL_southyongwon、含资、悉直、马斤押、于斯内、首乙吞、升平、伊文岘、镂方、提奚、优休牟涿、伯济…）
  - 飞地 3 县：乐浪3（讑邯、遂成、黏蝉）
  - 飞地 1 县：乐浪1（增池）
- **hd_528_cuan_zan**（k_uuii_ningzhou（宁州），47 县，2 块）主块 46 县
  - 飞地 1 县：涪陵1（枳）
- **1406821**（d_guiyang_guangzhou（桂阳），17 县，2 块）主块 6 县
  - 飞地 11 县：苍梧11（高要、开建、感义、鄣平、新兴、临允、镡津、封阳、平兴、端溪、都城）
- **hd_528_chief_mahan_mahan**（d_mahan_mahan（耽罗），12 县，2 块）主块 11 县
  - 飞地 1 县：耽罗1（东耽罗）
- **hd_550_cai_luyang**（d_nankang（南康），6 县，2 块）主块 5 县
  - 飞地 1 县：南康1（赣）
- **hd_528_chief_xiematai**（d_xiematai（南海道），5 县，2 块）主块 4 县
  - 飞地 1 县：南海道1（淡路）
- **hd_528_chief_zhongbu**（c_uuii_p_4402（相模），5 县，2 块）主块 3 县
  - 飞地 2 县：d_tokaido2（远江、骏河）
- **hd_528_chief_loulan**（d_loulan（），5 县，2 块）主块 4 县
  - 飞地 1 县：d_loulan1（蒲昌）
- **1900234**（d_chenhan_bianchen（辰韩），4 县，2 块）主块 3 县
  - 飞地 1 县：辰韩1（上县）
- **hd_528_chief_lelang**（d_lelang（乐浪），4 县，4 块）主块 1 县
  - 飞地 1 县：乐浪1（朝鲜）
  - 飞地 1 县：乐浪1（浑弥）
  - 飞地 1 县：乐浪1（乐都）
- **hd_jpfill_550_west_bando**（d_west_bando（），3 县，2 块）主块 2 县
  - 飞地 1 县：d_west_bando1（c_izu）

有飞地的顶层势力 15 个。

## 三、其余 13 个开局重放比对（改动前 / 改动后）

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
- 466.1.9：0 处差异
- 528.5.18：0 处差异
- 617.6.23：0 处差异

合计 0 处。

## 五、顶层势力与县数

- hd_528_yuan_shanjian（e_youyan（燕蓟））：709 县
- hd_528_yuan_baoju（e_han（关中））：272 县
- hd_528_xiao_ji（k_uuii_yizhou（益州））：112 县
- hd_528_xiao_gang（h_china（））：111 县
- 1402759（k_uuii_jiaozhou（交州））：98 县
- lanling_xiao_520（k_jiangzhou（江州））：86 县
- korean_go_goguryeo_7（k_uuii_goguryeo_region（高句丽））：63 县
- hd_528_xiao_yi（k_uuii_jingzhou（荆州））：61 县
- a_na_gui（k_otuken（））：60 县
- 1402599（k_xiangzhou（湘州））：52 县
- hd_528_cuan_zan（k_uuii_ningzhou（宁州））：47 县
- korean_buyeo_20（k_uuii_mahan_region（马韩））：38 县
- 1406821（d_guiyang_guangzhou（桂阳））：17 县
- hd_528_kualv（k_tuyuhun（））：15 县
- hd_528_chief_mahan_mahan（d_mahan_mahan（耽罗））：12 县
- hd_528_chief_chuyun_xiematai（d_chuyun_xiematai（东山阴道））：10 县
- 1402732（d_qichun（蕲春））：10 县
- hd_528_chief_duima（d_duima（西山阳道））：9 县
- hd_550_yang_bixie（d_wudou（武都））：9 县
- hd_jpfill_550_hdtb_zhangzhung（d_hdtb_zhangzhung（象雄））：9 县
- hd_jpfill_550_hdtb_jangtang（d_hdtb_jangtang（羌塘））：9 县
- hd_jpfill_550_hdtb_lhasa（d_hdtb_lhasa（拉萨））：9 县
- hd_528_chief_qiuci_tianshanbeilu（d_qiuci_tianshanbeilu（龟兹））：7 县
- 1402600（d_xiangyang（襄阳））：7 县
- hd_528_chief_gobi_altai（d_suiye（碎叶））：7 县
- hd_528_chief_zhuzi（d_zhuzi（筑紫））：6 县
- hd_528_chief_yutian（d_yutian（于阗））：6 县
- hd_550_cai_luyang（d_nankang（南康））：6 县
- hd_528_xiao_lun（k_yingzhou（郢州））：6 县
- Jincheng_qu_006（d_puchang（蒲昌））：6 县
- hd_jpfill_550_hdtb_bailang（d_hdtb_bailang（白狼））：6 县
- hd_528_chief_bianhan（d_bianhan（弁韩））：5 县
- hd_528_chief_jingji（d_jingji（畿内））：5 县
- hd_528_chief_xiematai（d_xiematai（南海道））：5 县
- hd_528_chief_zhongbu（c_uuii_p_4402（相模））：5 县
- hd_jpfill_550_hitakami（d_hitakami（））：5 县
- hd_528_chief_loulan（d_loulan（））：5 县
- hd_528_chief_yanqi（d_yanqi（焉耆））：5 县
- hd_528_chief_shule（d_shule（疏勒））：5 县
- hd_jpfill_550_rinan（d_rinan（日南））：5 县
- hd_528_chief_SW_heicheziguo（d_SW_heicheziguo（））：5 县
- hd_528_chief_SW_dashiweiguo（d_SW_dashiweiguo（））：5 县
- hd_528_chief_em_wuguguo（d_em_wuguguo（））：5 县
- hd_528_chief_LIAO_shangjing（d_LIAO_shangjing（））：5 县
- hd_528_chief_sagu（d_sagu（萨孤））：5 县
- 1900234（d_chenhan_bianchen（辰韩））：4 县
- hd_528_chief_gounu（d_gounu（狗奴））：4 县
- hd_jpfill_550_tosando（d_tosando（））：4 县
- hd_jpfill_550_sum（d_sum（））：4 县
- hd_528_chief_yuni（d_yuni（窳匿））：4 县
- hd_528_chief_dawan（d_dawan（大宛））：4 县
- hd_528_chief_BAL_cheolli（d_BAL_cheolli（肃慎））：4 县
- hd_528_chief_yuwen（d_yuwen（宇文））：4 县
- hd_528_chief_lelang（d_lelang（乐浪））：4 县
- hd_528_chief_zhuya（d_zhuya（珠崖））：4 县
- hd_528_chief_LIAO_linhuang（d_LIAO_linhuang（））：4 县
- hd_528_chief_SW_qingxingan（d_SW_qingxingan（））：4 县
- hd_jpfill_550_west_bando（d_west_bando（））：3 县
- hd_jpfill_550_menas（d_menas（））：3 县
- hd_528_chief_shanshan_jingzhou（d_shanshan_jingzhou（鄯善））：3 县
- hd_528_chief_BAL_yeojintang（d_BAL_yeojintang（））：3 县
- hd_528_chief_daifang（d_daifang（带方））：3 县
- hd_528_chief_taibei（d_taibei（夷州））：3 县
- 另有 6 个 3 县以下的顶层势力
- 断言 h_china 持有者是萧纲 hd_528_xiao_gang：通过
- 断言 h_china 为顶层（liege = 0）：通过
- 断言 侯景 hou_jing 持扬州，其主君是萧纲：通过
- 断言 元善见持 e_youyan 且为顶层：通过
- 断言 高洋是元善见封臣：通过
- 断言 元宝炬持 e_han 且为顶层：通过
- 断言 宇文泰是元宝炬封臣：通过
- 断言 萧詧独立据襄阳：通过
- 断言 陈霸先独立持始兴、苍梧：通过
- 断言 土门持金山，为阿那瓌封臣：通过

## 六、新人物生卒

史实新人物 12 人：
  - hd_550_cai_luyang 生(500, 1, 1) 卒(560, 1, 1)（528 开局在世）
  - hd_550_du_sengming 生(509, 1, 1) 卒(554, 6, 1)（528 开局在世）
  - hd_550_hou_andu 生(520, 1, 1) 卒(563, 7, 15)（528 开局在世）
  - hd_550_hulv_guang 生(515, 1, 1) 卒(572, 8, 10)（528 开局在世）
  - hd_550_li_qianshi 生(500, 1, 1) 卒(551, 5, 1)（528 开局在世）
  - hd_550_ren_yue 生(505, 1, 1) 卒(565, 1, 1)（528 开局在世）
  - hd_550_song_zixian 生(505, 1, 1) 卒(551, 9, 20)（528 开局在世）
  - hd_550_wang_wei 生(510, 1, 1) 卒(552, 7, 1)（528 开局在世）
  - hd_550_xu_wensheng 生(495, 1, 1) 卒(551, 6, 1)（528 开局在世）
  - hd_550_yang_bixie 生(515, 1, 1) 卒(555, 1, 1)（528 开局在世）
  - hd_550_zhao_gui 生(500, 1, 1) 卒(557, 3, 15)（528 开局在世）
  - hd_550_zhou_wenyu 生(509, 1, 1) 卒(559, 6, 15)（528 开局在世）
528 虚构郡守、首领 262 人，550 开局在世 262 人，其中无地 21 人：hd_528_gov_anlu、hd_528_gov_cangwu、hd_528_gov_changsha、hd_528_gov_fengyi、hd_528_gov_gaoliang、hd_528_gov_guiyang_guangzhou、hd_528_gov_hanzhong、hd_528_gov_jiangxia、hd_528_gov_jingling、hd_528_gov_kuaiji、hd_528_gov_liyang、hd_528_gov_lujiang、hd_528_gov_nanhai、hd_528_gov_nankang、hd_528_gov_nanyang、hd_528_gov_qichun、hd_528_gov_shujun、hd_528_gov_weixing、hd_528_gov_xiangyang、hd_528_gov_yinchuan、hd_528_gov_yuzhang

## 七、指向未定义人物的引用

改动前 60 处，改动后 60 处，新增 0 处

