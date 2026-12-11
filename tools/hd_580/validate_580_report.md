# 580 杨坚辅政剧本头衔静态校验报告

由 tools/hd_580/validate_580.py 生成。未进游戏。

## 一、开局日 580.6.23

头衔有持有者 2398 个；有地县 2022 个。
- 检查 1 持有者未定义：0 处
- 检查 1 持有者开局日不在世：0 处
- 检查 2 liege 头衔不存在：0 处
- 检查 2 liege 头衔无持有者：0 处
- 检查 3 同一持有者主君不一致：2 处
  - hd_580_chief_lelang: 主君 ['None', 'korean_go_goguryeo_3']；头衔 c_beishui->0 c_chaoxian1->0 c_hunmi->0 c_ledu->0 c_uuii_p_3416->d_lelang d_lelang->k_uuii_goguryeo_region
  - hd_580_chief_daifang: 主君 ['None', 'korean_go_goguryeo_3']；头衔 c_daifang->0 c_haimin->0 c_uuii_p_3407->d_daifang c_uuii_p_3408->d_daifang c_zhaoming->0 d_daifang->k_uuii_goguryeo_region
- 检查 4 封臣头衔不低于主君头衔：0 处
- 检查 5 有地县无持有者：0 处

## 二、顶层势力连通块（飞地）

主块 = 首府县所在块（无则取最大块）。下表只列有飞地的势力；每块列出所含郡与县数。

- **henan_yuwen_118**（h_china（），1158 县，4 块）主块 1146 县
  - 飞地 7 县：广陵7（齐宁、海陵、海安、盐渎、高邮、匡奇、射阳）
  - 飞地 3 县：涪陵3（涪川、涪陵、绥阳）
  - 飞地 2 县：涪陵1、巴1（枳、南平）
- **1406860**（e_jiangdong（荆扬），383 县，2 块）主块 374 县
  - 飞地 9 县：九真5、奠边4（朱靓、赢娄、苟漏、胥浦、无功、安定、嘉宁、河西、成懽）
- **ashina_007**（e_mongolia（），67 县，2 块）主块 60 县
  - 飞地 7 县：车师后国3、双河2、黑水1、碎叶1（伊利、车师、黑水、且弥、双河、单陆、点劫）
- **korean_go_goguryeo_3**（k_uuii_goguryeo_region（高句丽），63 县，4 块）主块 35 县
  - 飞地 24 县：濊貘9、沃沮6、带方6、乐浪3（c_BAL_southyongwon、含资、悉直、马斤押、于斯内、首乙吞、升平、伊文岘、镂方、提奚、优休牟涿、伯济…）
  - 飞地 3 县：乐浪3（讑邯、遂成、黏蝉）
  - 飞地 1 县：乐浪1（增池）
- **hd_580_chief_mahan_mahan**（d_mahan_mahan（耽罗），12 县，2 块）主块 11 县
  - 飞地 1 县：耽罗1（东耽罗）
- **hd_580_chief_xiematai**（d_xiematai（南海道），5 县，2 块）主块 4 县
  - 飞地 1 县：南海道1（淡路）
- **hd_580_chief_zhongbu**（c_uuii_p_4402（相模），5 县，2 块）主块 3 县
  - 飞地 2 县：d_tokaido2（远江、骏河）
- **hd_580_chief_loulan**（d_loulan（），5 县，2 块）主块 4 县
  - 飞地 1 县：d_loulan1（蒲昌）
- **1900239**（d_chenhan_bianchen（辰韩），4 县，2 块）主块 3 县
  - 飞地 1 县：辰韩1（上县）
- **hd_580_chief_lelang**（d_lelang（乐浪），4 县，4 块）主块 1 县
  - 飞地 1 县：乐浪1（朝鲜）
  - 飞地 1 县：乐浪1（浑弥）
  - 飞地 1 县：乐浪1（乐都）
- **hd_jpfill_580_west_bando**（d_west_bando（），3 县，2 块）主块 2 县
  - 飞地 1 县：d_west_bando1（c_izu）

有飞地的顶层势力 11 个。

## 三、其余 14 个开局重放比对（改动前 / 改动后）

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
- 550.2.2：0 处差异
- 617.6.23：0 处差异

合计 0 处。

## 五、顶层势力与县数

- henan_yuwen_118（h_china（））：1158 县
- 1406860（e_jiangdong（荆扬））：383 县
- ashina_007（e_mongolia（））：67 县
- korean_go_goguryeo_3（k_uuii_goguryeo_region（高句丽））：63 县
- hd_580_chief_jianning（k_uuii_ningzhou（宁州））：43 县
- korean_buyeo_19（k_uuii_mahan_region（马韩））：38 县
- hd_580_chief_mahan_mahan（d_mahan_mahan（耽罗））：12 县
- hd_528_kualv（k_tuyuhun（））：11 县
- 1402608（d_nanjun（南））：11 县
- hd_580_chief_chuyun_xiematai（d_chuyun_xiematai（东山阴道））：10 县
- hd_580_chief_duima（d_duima（西山阳道））：9 县
- hd_jpfill_580_hdtb_zhangzhung（d_hdtb_zhangzhung（象雄））：9 县
- hd_jpfill_580_hdtb_jangtang（d_hdtb_jangtang（羌塘））：9 县
- hd_jpfill_580_hdtb_lhasa（d_hdtb_lhasa（拉萨））：9 县
- gao_bao_ning（d_changli（昌黎））：8 县
- hd_580_chief_qiuci_tianshanbeilu（d_qiuci_tianshanbeilu（龟兹））：7 县
- hd_580_chief_zhuzi（d_zhuzi（筑紫））：6 县
- hd_580_chief_yutian（d_yutian（于阗））：6 县
- Jincheng_qu_008（d_kara_khoja（））：6 县
- hd_jpfill_580_hdtb_bailang（d_hdtb_bailang（白狼））：6 县
- hd_580_chief_bianhan（d_bianhan（弁韩））：5 县
- hd_580_chief_jingji（d_jingji（畿内））：5 县
- hd_580_chief_xiematai（d_xiematai（南海道））：5 县
- hd_580_chief_zhongbu（c_uuii_p_4402（相模））：5 县
- hd_jpfill_580_hitakami（d_hitakami（））：5 县
- hd_580_chief_loulan（d_loulan（））：5 县
- hd_580_chief_yanqi（d_yanqi（焉耆））：5 县
- hd_580_chief_shule（d_shule（疏勒））：5 县
- hd_jpfill_580_rinan（d_rinan（日南））：5 县
- hd_580_chief_SW_heicheziguo（d_SW_heicheziguo（））：5 县
- hd_580_chief_SW_dashiweiguo（d_SW_dashiweiguo（））：5 县
- hd_580_chief_em_wuguguo（d_em_wuguguo（））：5 县
- hd_580_chief_LIAO_shangjing（d_LIAO_shangjing（））：5 县
- hd_580_chief_sagu（d_sagu（萨孤））：5 县
- 1900239（d_chenhan_bianchen（辰韩））：4 县
- hd_580_chief_gounu（d_gounu（狗奴））：4 县
- hd_jpfill_580_tosando（d_tosando（））：4 县
- hd_jpfill_580_sum（d_sum（））：4 县
- hd_580_chief_yuni（d_yuni（窳匿））：4 县
- hd_580_chief_dawan（d_dawan（大宛））：4 县
- hd_580_chief_BAL_cheolli（d_BAL_cheolli（肃慎））：4 县
- hd_580_chief_yuwen（d_yuwen（宇文））：4 县
- hd_580_chief_lelang（d_lelang（乐浪））：4 县
- 1415016（d_golong（果洛））：4 县
- hd_580_chief_zhuya（d_zhuya（珠崖））：4 县
- hd_580_chief_LIAO_linhuang（d_LIAO_linhuang（））：4 县
- hd_580_chief_SW_qingxingan（d_SW_qingxingan（））：4 县
- hd_jpfill_580_west_bando（d_west_bando（））：3 县
- hd_jpfill_580_menas（d_menas（））：3 县
- hd_580_chief_shanshan_jingzhou（d_shanshan_jingzhou（鄯善））：3 县
- hd_580_chief_BAL_yeojintang（d_BAL_yeojintang（））：3 县
- hd_580_chief_daifang（d_daifang（带方））：3 县
- hd_580_chief_taibei（d_taibei（夷州））：3 县
- 另有 6 个 3 县以下的顶层势力
- 断言 h_china 持有者是宇文阐 henan_yuwen_118：通过
- 断言 h_china 为顶层（liege = 0）：通过
- 断言 杨坚持 k_yongzhou：通过
- 断言 尉迟迥持 k_sizhou：通过
- 断言 司马消难持 d_anlu：通过
- 断言 王谦持 k_uuii_yizhou：通过
- 断言 韦孝宽 han_141 有地，且各头衔的主君都是宇文阐：通过
- 断言 杨坚 hd_hi_yangjian 有地，且各头衔的主君都是宇文阐：通过
- 断言 尉迟迥 xifang_yuchi_031 有地，且各头衔的主君都是宇文阐：通过
- 断言 司马消难 henei_sima_407 有地，且各头衔的主君都是宇文阐：通过
- 断言 王谦 wang_qian_4 有地，且各头衔的主君都是宇文阐：通过
- 断言 李穆 li_mu_2 有地，且各头衔的主君都是宇文阐：通过
- 断言 于翼 han_150 有地，且各头衔的主君都是宇文阐：通过
- 断言 宇文胄 henan_yuwen_035 有地，且各头衔的主君都是宇文阐：通过
- 断言 梁士彦 anding_liang_y38 有地，且各头衔的主君都是宇文阐：通过
- 断言 贺若弼 heruo_005 有地，且各头衔的主君都是宇文阐：通过
- 断言 韩擒虎 dongyuan_han_004 有地，且各头衔的主君都是宇文阐：通过
- 断言 王谊 lelang_wang_016 有地，且各头衔的主君都是宇文阐：通过
- 断言 于仲文 1416126 有地，且各头衔的主君都是宇文阐：通过
- 断言 元景山 1415523 有地，且各头衔的主君都是宇文阐：通过
- 断言 尉迟勤 xifang_yuchi_040 有地，且各头衔的主君都是宇文阐：通过
- 断言 陈顼 1406860 持 e_jiangdong 且为顶层：通过
- 断言 萧岿 1402608 持 d_nanjun 且为顶层：通过
- 断言 佗钵 ashina_007 持 e_mongolia 且为顶层：通过
- 断言 高宝宁 gao_bao_ning 持 d_changli 且为顶层：通过
- 断言 摄图 hd_hi_shetu 是佗钵封臣，所持头衔最高为郡级：通过

## 六、新人物生卒

史实新人物 8 人：
  - hd_580_daxi_changru 生(525, 1, 1) 卒(590, 1, 1)（550 开局在世）
  - hd_580_gao_jiong 生(541, 1, 1) 卒(607, 8, 27)（550 开局在世）
  - hd_580_liang_rui 生(531, 1, 1) 卒(595, 1, 1)（550 开局在世）
  - hd_580_liu_fang 生(540, 1, 1) 卒(586, 10, 16)（550 开局在世）
  - hd_580_lu_guangda 生(531, 1, 1) 卒(589, 10, 1)（550 开局在世）
  - hd_580_shi_wansui 生(549, 1, 1) 卒(600, 12, 1)（550 开局在世）
  - hd_580_xiao_mohe 生(532, 1, 1) 卒(604, 10, 1)（550 开局在世）
  - hd_580_zhou_luohou 生(542, 1, 1) 卒(605, 3, 1)（550 开局在世）
580 虚构郡守、首领 263 人；550.2.2 或 617.6.23 在世、580.6.23 不在世或未成年的：0 人
其中开局无地 0 人
580 开局仍持有头衔的 528 虚构人物：0 人

## 七、指向未定义人物的引用

改动前 60 处，改动后 60 处，新增 0 处

