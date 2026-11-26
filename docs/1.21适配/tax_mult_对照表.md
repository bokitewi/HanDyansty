# tax_mult 按类型细分对照表（2026-11-25 待审）

1.21 删除了旧 `tax_mult`。原版自己迁移时按语境分到各税种（例：贪婪特质→手工税、伊比利亚斗争→全部税种）。
下表是 mod 自有文件里 181 组（309 处）的建议归类；数值一律不变，只换字段名。没有明确对应的一律 `all_tax_mult`（全部税种，等同旧语义）。

| 建议税种 | 字段 | 组数 |
|---|---|---|
| 矿业税 | `mining_tax_mult` | 64 |
| 宗教税 | `religious_tax_mult` | 39 |
| 全部税种 | `all_tax_mult` | 28 |
| 城市税 | `urban_tax_mult` | 15 |
| 海事税 | `maritime_tax_mult` | 14 |
| 商业税 | `commerce_tax_mult` | 13 |
| 农业税 | `agricultural_tax_mult` | 7 |
| 手工税 | `artisan_tax_mult` | 1 |

## 明细

| 文件 | 对象 | 中文名 | 处数 | 原值 | 建议 |
|---|---|---|---|---|---|
| 00_China_special_buildings.txt | `dujiangyan` | 都江堰 | 1 | 0.2 | 农业税 |
| 00_China_special_buildings.txt | `dujiangyan_01` | 都江堰 | 2 | 0.1, 0.3 | 农业税 |
| tk_special_buildings.txt | `TK_20_31_KanErJing` | 坎儿井 | 3 | 0.075, 0.15, 0.225 | 农业税 |
| tk_special_buildings.txt | `TK_20_31_LingQu` | 灵渠 | 3 | 0.125, 0.25, 0.375 | 农业税 |
| WJ_kaoke_duties_modifiers.txt | `WJ_duty_rebuilt_dike_modifier` | 堤渠修复 | 1 | 0.05 | 农业税 |
| WJ_kaoke_duties_modifiers.txt | `WJ_duty_unrepaired_dike_modifier` | 旧堤待修 | 1 | -0.05 | 农业税 |
| zz_hd_hanfl_modifiers.txt | `WJ_duty_cattle_preserved_modifier` | 耕牛得保 | 1 | 0.05 | 农业税 |
| 00_China_special_buildings.txt | `huangjintai` | 黄金台 | 1 | -0.2 | 全部税种 |
| 00_China_special_buildings.txt | `huangjintai_01` | 黄金台 | 2 | -0.1, -0.3 | 全部税种 |
| tk_special_buildings.txt | `TK_20_24_CangZhouTieShiZi` | 沧州铁狮子 | 3 | 0.05, 0.1, 0.15 | 全部税种 |
| tk_special_buildings.txt | `TK_20_24_FaShiLvGuan` | 法师旅馆 | 3 | 0.025, 0.05, 0.075 | 全部税种 |
| tk_special_buildings.txt | `TK_20_41_MangDangShan` | 芒砀山 | 3 | 0.075, 0.15, 0.225 | 全部税种 |
| tk_special_buildings.txt | `TK_20_60_HuangLongJingQu` | 黄龙景区 | 3 | 0.075, 0.15, 0.225 | 全部税种 |
| tk_special_buildings.txt | `TK_20_60_JiuZhaiGou` | 九寨沟 | 3 | 0.075, 0.15, 0.225 | 全部税种 |
| tk_special_buildings.txt | `TK_20_61_CangShanErHai` | 苍山洱海 | 3 | 0.075, 0.15, 0.225 | 全部税种 |
| tk_special_buildings.txt | `TK_20_61_TianYaHaiJiao` | 天涯海角 | 3 | 0.075, 0.15, 0.225 | 全部税种 |
| zgrc_han_traditions.txt | `tradition_zgrc_hexi_pastoral_frontier` |  | 1 | 0.05 | 全部税种 |
| hd_dc_policy_modifiers.txt | `hd_dc_par_tax_relief_modifier` | 赈济减赋试行 | 1 | -0.1 | 全部税种 |
| hjbz_guard_modifiers.txt | `hjbz_zhijinwu_renewed_modifier` | 焕然一新的执金吾 | 1 | 0.1 | 全部税种 |
| zz_hd_hanfl_modifiers.txt | `WJ_duty_accounts_deficit_modifier` | 县用短缺 | 1 | -0.1 | 全部税种 |
| zz_hd_hanfl_modifiers.txt | `WJ_duty_accounts_verified_modifier` | 簿实仓明 | 1 | 0.1 | 全部税种 |
| zz_hd_hanfl_modifiers.txt | `WJ_duty_clerk_backlog_modifier` | 案牍壅积 | 1 | -0.1 | 全部税种 |
| zz_hd_hanfl_modifiers.txt | `WJ_duty_clerk_ready_modifier` | 积牍渐清 | 1 | 0.05 | 全部税种 |
| zz_hd_hanfl_modifiers.txt | `hd_hanfl_juanmian_modifier` | 蠲免 | 1 | -0.05 | 全部税种 |
| zz_hd_hanfl_modifiers.txt | `hd_hanfl_wuzhu_modifier` | 钱轻物贵 | 1 | -0.15 | 全部税种 |
| zz_hd_hanfl_modifiers.txt | `hd_hanfl_xinmang_modifier` | 新莽弊政 | 1 | -0.1 | 全部税种 |
| zz_hd_hanfl_modifiers.txt | `hd_hanfl_yinsi_modifier` | 淫祀之风 | 1 | -0.1 | 全部税种 |
| zz_hd_j16_304_modifiers.txt | `hd_j16_yegong_burned_modifier` | 邺宫焚毁 | 1 | -0.2 | 全部税种 |
| zz_hd_liu_bei_story_modifiers.txt | `hd_lbxz_xuzhou_unsettled` | 徐州未附 | 1 | -0.15 | 全部税种 |
| zz_hd_regional_decision_modifiers.txt | `hd_inward_migration_modifier` | 外族内迁 | 1 | 0.10 | 全部税种 |
| zz_hd_regional_decision_modifiers.txt | `hd_satisfied_nanman_modifier` | 满意的蛮族 | 1 | 0.05 | 全部税种 |
| zz_hd_yiguan_modifiers.txt | `hd_yiguan_qiaojun_county_modifier` | 侨郡 | 1 | -0.1 | 全部税种 |
| zz_hd_yiguan_modifiers.txt | `hd_yiguan_wubao_county_modifier` | 坞堡 | 1 | -0.15 | 全部税种 |
| z_kuzhu_modified_dynastic_cycle.txt | `dynastic_cycle` |  | 4 | -0.2 | 全部税种 |
| hd_special_traits.txt | `hd_wangzuo_zhicai` |  | 1 | 0.05 | 全部税种 |
| zgrc_han_traditions.txt | `tradition_zgrc_qidi_jinxiu` |  | 1 | 0.1 | 手工税 |
| 00_China_special_buildings.txt | `xiameng` | 夏门关 | 1 | 0.1 | 商业税 |
| 00_China_special_buildings.txt | `xiameng_01` | 夏门关 | 2 | 0.05, 0.15 | 商业税 |
| 00_China_special_buildings.txt | `yangping` | 阳平关 | 1 | 0.1 | 商业税 |
| 00_special_buildings.txt | `khiva_bazaar` |  | 2 | 0.2 | 商业税 |
| tk_special_buildings.txt | `TK_20_24_GuangZhouFanFang` | 广州蕃坊 | 3 | 0.1, 0.2, 0.3 | 商业税 |
| tk_special_buildings.txt | `TK_20_24_ZhaoZhouQiao` | 赵州桥 | 3 | 0.05, 0.1, 0.15 | 商业税 |
| zz_hd_pass_special_buildings.txt | `yangping` | 阳平关 | 3 | 0.15, 0.2, 0.25 | 商业税 |
| zz_uuii_silk_road_markets.txt | `khotan_market` | 于阗市集 | 2 | 0.2 | 商业税 |
| zz_uuii_silk_road_markets.txt | `uuii_dayuan_market` | 大宛市集 | 2 | 0.2 | 商业税 |
| zz_uuii_silk_road_markets.txt | `uuii_loulan_market` | 楼兰市集 | 2 | 0.2 | 商业税 |
| zgrc_han_traditions.txt | `tradition_zgrc_luhai_haoyou` |  | 1 | 0.1 | 商业税 |
| zgrc_han_traditions.txt | `tradition_zgrc_merchant_hubs` |  | 1 | 0.05 | 商业税 |
| zz_hd_hanfl_modifiers.txt | `hd_hanfl_region_market_modifier` | 胡市兴盛 | 1 | 0.1 | 商业税 |
| 00_special_buildings.txt | `quanzhou_seaport_01` |  | 2 | 0.1, 0.3 | 海事税 |
| dm_preserved_buildings.txt | `hakata_port` |  | 1 | 0.3 | 海事税 |
| dm_preserved_buildings.txt | `hakata_port_02` |  | 2 | 0.15, 0.45 | 海事税 |
| tk_special_buildings.txt | `TK_20_37_BiLanDu` | 碧澜渡 | 3 | 0.075, 0.15, 0.225 | 海事税 |
| tk_special_buildings.txt | `TK_20_37_BoDuoGang` | 博多港 | 3 | 0.075, 0.15, 0.225 | 海事税 |
| tk_special_buildings.txt | `TK_20_37_QuanZhouGang` | 泉州港 | 3 | 0.1, 0.2, 0.3 | 海事税 |
| tk_special_buildings.txt | `TK_20_83_ZuoDuJinKuang1Ji` | 佐渡金矿Ⅰ级 | 1 | 0.2 | 海事税 |
| tk_special_buildings.txt | `TK_20_83_ZuoDuJinKuang2Ji` | 佐渡金矿Ⅱ级 | 1 | 0.2 | 海事税 |
| tk_special_buildings.txt | `TK_20_83_ZuoDuJinKuang3Ji` | 佐渡金矿Ⅲ级 | 1 | 0.2 | 海事税 |
| tk_special_buildings.txt | `TK_20_83_ZuoDuJinKuang4Ji` | 佐渡金矿Ⅳ级 | 1 | 0.2 | 海事税 |
| zz_hd_hanfl_modifiers.txt | `WJ_duty_pearl_depleted_modifier` | 过采伤业 | 1 | -0.1 | 海事税 |
| zz_hd_hanfl_modifiers.txt | `WJ_duty_pearl_rest_modifier` | 珠户休养 | 1 | -0.1 | 海事税 |
| zz_hd_hanfl_modifiers.txt | `WJ_duty_pearl_stalled_modifier` | 珠市暂阻 | 1 | -0.1 | 海事税 |
| zz_hd_hanfl_modifiers.txt | `hd_hanfl_kaoke_pearl_modifier` | 珠还合浦 | 1 | 0.05 | 海事税 |
| 00_China_special_buildings.txt | `Xinglong_golden_mines` | 兴隆金矿 | 4 | innovation_cupellation_mine_tax_bonus_value | 矿业税 |
| 00_China_special_buildings.txt | `jiaodong_golden_mines` | 胶东金矿 | 4 | innovation_cupellation_mine_tax_bonus_value | 矿业税 |
| 00_China_special_buildings.txt | `lishui_golden_mines` | 丽水金矿 | 4 | innovation_cupellation_mine_tax_bonus_value | 矿业税 |
| 00_China_special_buildings.txt | `xuzhou_iron_mines` | 徐州铁矿 | 2 | innovation_cupellation_mine_tax_bonus_value | 矿业税 |
| 00_China_special_buildings.txt | `yaan_golden_mines` | 雅安金矿 | 4 | innovation_cupellation_mine_tax_bonus_value | 矿业税 |
| tk_special_buildings.txt | `TK_20_82_BenGuYinKuang1Ji` | 贲古银矿Ⅰ级 | 1 | 0.1 | 矿业税 |
| tk_special_buildings.txt | `TK_20_82_BenGuYinKuang2Ji` | 贲古银矿Ⅱ级 | 1 | 0.1 | 矿业税 |
| tk_special_buildings.txt | `TK_20_82_BenGuYinKuang3Ji` | 贲古银矿Ⅲ级 | 1 | 0.1 | 矿业税 |
| tk_special_buildings.txt | `TK_20_82_BenGuYinKuang4Ji` | 贲古银矿Ⅳ级 | 1 | 0.1 | 矿业税 |
| tk_special_buildings.txt | `TK_20_82_ChanShanYinKuang1Ji` | 孱山银矿Ⅰ级 | 1 | 0.1 | 矿业税 |
| tk_special_buildings.txt | `TK_20_82_ChanShanYinKuang2Ji` | 孱山银矿Ⅱ级 | 1 | 0.1 | 矿业税 |
| tk_special_buildings.txt | `TK_20_82_ChanShanYinKuang3Ji` | 孱山银矿Ⅲ级 | 1 | 0.1 | 矿业税 |
| tk_special_buildings.txt | `TK_20_82_ChanShanYinKuang4Ji` | 孱山银矿Ⅳ级 | 1 | 0.1 | 矿业税 |
| tk_special_buildings.txt | `TK_20_82_JiaMingYinKuang1Ji` | 葭明银矿Ⅰ级 | 1 | 0.1 | 矿业税 |
| tk_special_buildings.txt | `TK_20_82_JiaMingYinKuang2Ji` | 葭明银矿Ⅱ级 | 1 | 0.1 | 矿业税 |
| tk_special_buildings.txt | `TK_20_82_JiaMingYinKuang3Ji` | 葭明银矿Ⅲ级 | 1 | 0.1 | 矿业税 |
| tk_special_buildings.txt | `TK_20_82_JiaMingYinKuang4Ji` | 葭明银矿Ⅳ级 | 1 | 0.1 | 矿业税 |
| tk_special_buildings.txt | `TK_20_82_ShaoGuanYinKuang1Ji` | 韶关银矿Ⅰ级 | 1 | 0.1 | 矿业税 |
| tk_special_buildings.txt | `TK_20_82_ShaoGuanYinKuang2Ji` | 韶关银矿Ⅱ级 | 1 | 0.1 | 矿业税 |
| tk_special_buildings.txt | `TK_20_82_ShaoGuanYinKuang3Ji` | 韶关银矿Ⅲ级 | 1 | 0.1 | 矿业税 |
| tk_special_buildings.txt | `TK_20_82_ShaoGuanYinKuang4Ji` | 韶关银矿Ⅳ级 | 1 | 0.1 | 矿业税 |
| tk_special_buildings.txt | `TK_20_82_ShiJianYinKuang1Ji` | 石见银矿Ⅰ级 | 1 | 0.1 | 矿业税 |
| tk_special_buildings.txt | `TK_20_82_ShiJianYinKuang2Ji` | 石见银矿Ⅱ级 | 1 | 0.1 | 矿业税 |
| tk_special_buildings.txt | `TK_20_82_ShiJianYinKuang3Ji` | 石见银矿Ⅲ级 | 1 | 0.1 | 矿业税 |
| tk_special_buildings.txt | `TK_20_82_ShiJianYinKuang4Ji` | 石见银矿Ⅳ级 | 1 | 0.1 | 矿业税 |
| tk_special_buildings.txt | `TK_20_82_TangLangYinKuang1Ji` | 堂琅银矿Ⅰ级 | 1 | 0.1 | 矿业税 |
| tk_special_buildings.txt | `TK_20_82_TangLangYinKuang2Ji` | 堂琅银矿Ⅱ级 | 1 | 0.1 | 矿业税 |
| tk_special_buildings.txt | `TK_20_82_TangLangYinKuang3Ji` | 堂琅银矿Ⅲ级 | 1 | 0.1 | 矿业税 |
| tk_special_buildings.txt | `TK_20_82_TangLangYinKuang4Ji` | 堂琅银矿Ⅳ级 | 1 | 0.1 | 矿业税 |
| tk_special_buildings.txt | `TK_20_83_BoNanJinKuang1Ji` | 博南金矿Ⅰ级 | 1 | 0.2 | 矿业税 |
| tk_special_buildings.txt | `TK_20_83_BoNanJinKuang2Ji` | 博南金矿Ⅱ级 | 1 | 0.2 | 矿业税 |
| tk_special_buildings.txt | `TK_20_83_BoNanJinKuang3Ji` | 博南金矿Ⅲ级 | 1 | 0.2 | 矿业税 |
| tk_special_buildings.txt | `TK_20_83_BoNanJinKuang4Ji` | 博南金矿Ⅳ级 | 1 | 0.2 | 矿业税 |
| tk_special_buildings.txt | `TK_20_83_HanJiaJinKuang1Ji` | 汉嘉金矿Ⅰ级 | 1 | 0.2 | 矿业税 |
| tk_special_buildings.txt | `TK_20_83_HanJiaJinKuang2Ji` | 汉嘉金矿Ⅱ级 | 1 | 0.2 | 矿业税 |
| tk_special_buildings.txt | `TK_20_83_HanJiaJinKuang3Ji` | 汉嘉金矿Ⅲ级 | 1 | 0.2 | 矿业税 |
| tk_special_buildings.txt | `TK_20_83_HanJiaJinKuang4Ji` | 汉嘉金矿Ⅳ级 | 1 | 0.2 | 矿业税 |
| tk_special_buildings.txt | `TK_20_83_HanZhongShaJinKuang1Ji` | 汉中砂金矿Ⅰ级 | 1 | 0.2 | 矿业税 |
| tk_special_buildings.txt | `TK_20_83_HanZhongShaJinKuang2Ji` | 汉中砂金矿Ⅱ级 | 1 | 0.2 | 矿业税 |
| tk_special_buildings.txt | `TK_20_83_HanZhongShaJinKuang3Ji` | 汉中砂金矿Ⅲ级 | 1 | 0.2 | 矿业税 |
| tk_special_buildings.txt | `TK_20_83_HanZhongShaJinKuang4Ji` | 汉中砂金矿Ⅳ级 | 1 | 0.2 | 矿业税 |
| tk_special_buildings.txt | `TK_20_83_JiaoDongJinKuang1Ji` | 胶东金矿Ⅰ级 | 1 | 0.2 | 矿业税 |
| tk_special_buildings.txt | `TK_20_83_JiaoDongJinKuang2Ji` | 胶东金矿Ⅱ级 | 1 | 0.2 | 矿业税 |
| tk_special_buildings.txt | `TK_20_83_JiaoDongJinKuang3Ji` | 胶东金矿Ⅲ级 | 1 | 0.2 | 矿业税 |
| tk_special_buildings.txt | `TK_20_83_JiaoDongJinKuang4Ji` | 胶东金矿Ⅳ级 | 1 | 0.2 | 矿业税 |
| tk_special_buildings.txt | `TK_20_83_JinShanJinKuang1Ji` | 金山金矿Ⅰ级 | 1 | 0.2 | 矿业税 |
| tk_special_buildings.txt | `TK_20_83_JinShanJinKuang2Ji` | 金山金矿Ⅱ级 | 1 | 0.2 | 矿业税 |
| tk_special_buildings.txt | `TK_20_83_JinShanJinKuang3Ji` | 金山金矿Ⅲ级 | 1 | 0.2 | 矿业税 |
| tk_special_buildings.txt | `TK_20_83_JinShanJinKuang4Ji` | 金山金矿Ⅳ级 | 1 | 0.2 | 矿业税 |
| tk_special_buildings.txt | `TK_20_83_LingYangJinKuang1Ji` | 陵阳金矿Ⅰ级 | 1 | 0.2 | 矿业税 |
| tk_special_buildings.txt | `TK_20_83_LingYangJinKuang2Ji` | 陵阳金矿Ⅱ级 | 1 | 0.2 | 矿业税 |
| tk_special_buildings.txt | `TK_20_83_LingYangJinKuang3Ji` | 陵阳金矿Ⅲ级 | 1 | 0.2 | 矿业税 |
| tk_special_buildings.txt | `TK_20_83_LingYangJinKuang4Ji` | 陵阳金矿Ⅳ级 | 1 | 0.2 | 矿业税 |
| tk_special_buildings.txt | `TK_20_86_KeShiMiErBaoShiKuang1Ji` | 克什米尔宝石矿Ⅰ级 | 1 | 0.2 | 矿业税 |
| tk_special_buildings.txt | `TK_20_86_KeShiMiErBaoShiKuang2Ji` | 克什米尔宝石矿Ⅱ级 | 1 | 0.25 | 矿业税 |
| tk_special_buildings.txt | `TK_20_86_KeShiMiErBaoShiKuang3Ji` | 克什米尔宝石矿Ⅲ级 | 1 | 0.3 | 矿业税 |
| tk_special_buildings.txt | `TK_20_86_KeShiMiErBaoShiKuang4Ji` | 克什米尔宝石矿Ⅳ级 | 1 | 0.35 | 矿业税 |
| tk_special_buildings.txt | `TK_20_86_MoGuBaoShiKuang1Ji` | 抹谷宝石矿Ⅰ级 | 1 | 0.2 | 矿业税 |
| tk_special_buildings.txt | `TK_20_86_MoGuBaoShiKuang2Ji` | 抹谷宝石矿Ⅱ级 | 1 | 0.25 | 矿业税 |
| tk_special_buildings.txt | `TK_20_86_MoGuBaoShiKuang3Ji` | 抹谷宝石矿Ⅲ级 | 1 | 0.3 | 矿业税 |
| tk_special_buildings.txt | `TK_20_86_MoGuBaoShiKuang4Ji` | 抹谷宝石矿Ⅳ级 | 1 | 0.35 | 矿业税 |
| hd_cycle_modifiers.txt | `hd_famine_county_modifier` | 饥荒 | 1 | -0.3 | 矿业税 |
| hd_cycle_modifiers.txt | `hd_famine_relieved_county_modifier` | 赈济余波 | 1 | -0.1 | 矿业税 |
| zz_hd_hanfl_modifiers.txt | `hd_hanfl_region_saltwell_modifier` | 火井煮盐 | 1 | 0.1 | 矿业税 |
| 00_special_buildings.txt | `dvin_shuka` |  | 2 | 0.2 | 宗教税 |
| 00_special_buildings.txt | `leshan_giant_buddha_01` |  | 2 | 0.05, 0.15 | 宗教税 |
| 00_special_buildings.txt | `lingyin_temple_01` |  | 2 | 0.1, 0.3 | 宗教税 |
| 00_special_buildings.txt | `liuhe_pagoda_01` |  | 2 | 0.075, 0.225 | 宗教税 |
| 00_special_buildings.txt | `mount_baekdu_01` |  | 2 | 0.05, 0.15 | 宗教税 |
| 00_special_buildings.txt | `mount_fuji_01` |  | 2 | 0.075, 0.225 | 宗教税 |
| 00_special_buildings.txt | `nanhua_temple_01` |  | 2 | 0.05, 0.15 | 宗教税 |
| 00_special_buildings.txt | `shaolin_monastery_01` |  | 2 | 0.1, 0.3 | 宗教税 |
| 00_special_buildings.txt | `wudang_mountain_temples_01` |  | 2 | 0.05, 0.15 | 宗教税 |
| 00_special_buildings.txt | `yungang_grottoes_01` |  | 2 | 0.05, 0.15 | 宗教税 |
| tk_special_buildings.txt | `TK_20_20_DaYanTa` | 大雁塔 | 3 | 0.05, 0.1, 0.15 | 宗教税 |
| tk_special_buildings.txt | `TK_20_20_HuangLongSi` | 皇龙寺 | 3 | 0.1, 0.2, 0.3 | 宗教税 |
| tk_special_buildings.txt | `TK_20_20_NanHuaSi` | 南华寺 | 3 | 0.05, 0.1, 0.15 | 宗教税 |
| tk_special_buildings.txt | `TK_20_20_TianTaiZongSiYuan` | 天台宗寺院 | 3 | 0.05, 0.1, 0.15 | 宗教税 |
| tk_special_buildings.txt | `TK_20_20_XuanKongSi` | 悬空寺 | 3 | 0.05, 0.1, 0.15 | 宗教税 |
| tk_special_buildings.txt | `TK_20_20_YanDaoShenShe` | 严岛神社 | 2 | 0.1, 0.3 | 宗教税 |
| tk_special_buildings.txt | `TK_20_20_YanDaoShenShe_01` | 严岛神社 | 2 | 0.05, 0.15 | 宗教税 |
| tk_special_buildings.txt | `TK_20_20_YanDaoShenShe_02` | 严岛神社高级 | 2 | 0.15, 0.45 | 宗教税 |
| tk_special_buildings.txt | `TK_20_20_YiShiShenGong` | 伊势神宫 | 3 | 0.05, 0.1, 0.15 | 宗教税 |
| tk_special_buildings.txt | `TK_20_24_DaLiShiKu` | 大理三塔 | 3 | 0.1, 0.2, 0.3 | 宗教税 |
| tk_special_buildings.txt | `TK_20_24_WuHouCi` | 武侯祠 | 3 | 0.05, 0.1, 0.15 | 宗教税 |
| tk_special_buildings.txt | `TK_20_24_YangGuangDaJinTa` | 仰光大金塔 | 3 | 0.1, 0.2, 0.3 | 宗教税 |
| tk_special_buildings.txt | `TK_20_24_YingXianMuTa` | 应县木塔 | 3 | 0.05, 0.1, 0.15 | 宗教税 |
| tk_special_buildings.txt | `TK_20_32_LeShanDaFu` | 乐山大佛 | 3 | 0.05, 0.1, 0.15 | 宗教税 |
| tk_special_buildings.txt | `TK_20_32_MaiJiShanShiKu` | 麦积山石窟 | 3 | 0.05, 0.1, 0.15 | 宗教税 |
| tk_special_buildings.txt | `TK_20_32_YunGangShiKu` | 云冈石窟 | 3 | 0.05, 0.1, 0.15 | 宗教税 |
| tk_special_buildings.txt | `TK_20_41_BaiTouShan` | 白头山 | 3 | 0.05, 0.1, 0.15 | 宗教税 |
| tk_special_buildings.txt | `TK_20_41_FuShiShan` | 富士山 | 3 | 0.075, 0.15, 0.225 | 宗教税 |
| tk_special_buildings.txt | `TK_20_41_XuanWuShan` | 玄武山 | 3 | 0.075, 0.15, 0.225 | 宗教税 |
| zz_hd_fo_buildings.txt | `hd_fo_mogaoku` | 莫高窟 | 3 | 0.05, 0.1, 0.15 | 宗教税 |
| zz_hd_maijishan_buddhist_override.txt | `maijishan_grottoes_01` |  | 2 | 0.05, 0.15 | 宗教税 |
| 00_hd_active_holy_sites.txt | `bianliang` |  | 1 | 0.01 | 宗教税 |
| 00_hd_active_holy_sites.txt | `daozhou` |  | 1 | 0.01 | 宗教税 |
| 00_hd_active_holy_sites.txt | `kamuykotan` |  | 1 | 0.01 | 宗教税 |
| 00_hd_active_holy_sites.txt | `luoyang` |  | 1 | 0.01 | 宗教税 |
| 00_hd_active_holy_sites.txt | `nanning` |  | 1 | 0.01 | 宗教税 |
| 00_hd_active_holy_sites.txt | `qufu` |  | 1 | 0.01 | 宗教税 |
| 00_hd_active_holy_sites.txt | `sikong` |  | 1 | 0.01 | 宗教税 |
| 00_hd_active_holy_sites.txt | `uuii_hs_fusang_kanpai` |  | 2 | 0.05 | 宗教税 |
| tk_special_buildings.txt | `TK_20_21_AiLaoGuGuo` | 哀牢古国 | 3 | 0.075, 0.15, 0.225 | 城市税 |
| tk_special_buildings.txt | `TK_20_21_FengDuGuiCheng` | 丰都鬼城 | 3 | 0.075, 0.15, 0.225 | 城市税 |
| tk_special_buildings.txt | `TK_20_21_GaoChangGuCheng` | 高昌故城 | 3 | 0.075, 0.15, 0.225 | 城市税 |
| tk_special_buildings.txt | `TK_20_21_JinGuanCheng` | 锦官城 | 3 | 0.15, 0.3, 0.45 | 城市税 |
| tk_special_buildings.txt | `TK_20_21_JingJueGuCheng` | 精绝古城 | 3 | 0.075, 0.15, 0.225 | 城市税 |
| tk_special_buildings.txt | `TK_20_21_KaiFengHuangCheng` | 开封皇城 | 3 | 0.15, 0.3, 0.45 | 城市税 |
| tk_special_buildings.txt | `TK_20_21_LinAnHuangCheng` | 临安皇城 | 3 | 0.15, 0.3, 0.45 | 城市税 |
| tk_special_buildings.txt | `TK_20_21_LouLanGuGuo` | 楼兰古国 | 3 | 0.075, 0.15, 0.225 | 城市税 |
| tk_special_buildings.txt | `TK_20_21_MingTiePeiGuCheng` | 明铁佩古城 | 3 | 0.075, 0.15, 0.225 | 城市税 |
| tk_special_buildings.txt | `TK_20_21_PingAnJing` | 平安京 | 3 | 0.15, 0.3, 0.45 | 城市税 |
| tk_special_buildings.txt | `TK_20_21_PingYaoGuCheng` | 平遥古城 | 3 | 0.075, 0.15, 0.225 | 城市税 |
| zz_hd_open_chinese_city_special_buildings.txt | `hd_yecheng_city` | 邺城 | 1 | 0.10 | 城市税 |
| zz_hd_open_chinese_city_special_buildings.txt | `hd_yecheng_city_01` | 邺城 | 2 | 0.05, 0.15 | 城市税 |
| zz_hd_open_chinese_city_special_buildings.txt | `hd_yecheng_three_platforms` | 邺城三台 | 1 | 0.10 | 城市税 |
| zz_hd_open_chinese_city_special_buildings.txt | `hd_yecheng_three_platforms_01` | 邺城三台 | 2 | 0.05, 0.15 | 城市税 |
