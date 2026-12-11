# 528 河阴剧本头衔静态校验报告

由 tools/hd_528/validate_528.py 生成。未进游戏。

## 一、开局日 528.5.18

头衔有持有者 2412 个；有地县 2022 个。
- 检查 1 持有者未定义：7 处
  - c_hunmi（浑弥） hd_531_chief_lelang
  - c_ledu（乐都） hd_531_chief_lelang
  - c_beishui（浿水） hd_531_chief_lelang
  - c_chaoxian1（朝鲜） hd_531_chief_lelang
  - c_zhaoming（昭明） hd_531_chief_daifang
  - c_daifang（带方） hd_531_chief_daifang
  - c_haimin（海冥） hd_531_chief_daifang
- 检查 1 持有者开局日不在世：0 处
- 检查 2 liege 头衔不存在：0 处
- 检查 2 liege 头衔无持有者：0 处
- 检查 3 同一持有者主君不一致：0 处
- 检查 4 封臣头衔不低于主君头衔：0 处
- 检查 5 有地县无持有者：0 处

## 二、顶层势力连通块（飞地）

主块 = 首府县所在块（无则取最大块）。下表只列有飞地的势力；每块列出所含郡与县数。

- **hd_528_xiao_yan**（e_jiangdong（荆扬），622 县，4 块）主块 604 县
  - 飞地 9 县：九真5、奠边4（朱靓、赢娄、苟漏、胥浦、无功、安定、嘉宁、河西、成懽）
  - 飞地 7 县：广陵7（齐宁、海陵、海安、盐渎、高邮、匡奇、射阳）
  - 飞地 2 县：涪陵1、巴1（枳、南平）
- **hd_528_go_anwon**（k_uuii_goguryeo_region（高句丽），63 县，4 块）主块 35 县
  - 飞地 24 县：濊貘9、带方6、沃沮6、乐浪3（c_BAL_southyongwon、含资、悉直、马斤押、于斯内、首乙吞、升平、伊文岘、镂方、提奚、优休牟涿、伯济…）
  - 飞地 3 县：乐浪3（讑邯、遂成、黏蝉）
  - 飞地 1 县：乐浪1（增池）
- **hd_528_chief_mahan_mahan**（d_mahan_mahan（耽罗），12 县，2 块）主块 11 县
  - 飞地 1 县：耽罗1（东耽罗）
- **hd_528_chief_xiematai**（d_xiematai（南海道），5 县，2 块）主块 4 县
  - 飞地 1 县：南海道1（淡路）
- **hd_528_chief_zhongbu**（c_uuii_p_4402（相模），5 县，2 块）主块 3 县
  - 飞地 2 县：d_tokaido2（远江、骏河）
- **hd_528_chief_loulan**（d_loulan（），5 县，2 块）主块 4 县
  - 飞地 1 县：d_loulan1（蒲昌）
- **hd_528_kim_beopheung**（d_chenhan_bianchen（辰韩），4 县，2 块）主块 3 县
  - 飞地 1 县：辰韩1（上县）
- **hd_531_chief_lelang**（c_ledu（乐都），4 县，4 块）主块 1 县
  - 飞地 1 县：乐浪1（朝鲜）
  - 飞地 1 县：乐浪1（浑弥）
  - 飞地 1 县：乐浪1（乐都）
- **hd_jpfill_531_west_bando**（d_west_bando（），3 县，2 块）主块 2 县
  - 飞地 1 县：d_west_bando1（c_izu）

有飞地的顶层势力 9 个。

