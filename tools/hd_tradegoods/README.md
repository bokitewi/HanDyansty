# hd_tradegoods：县潜在产品生成器（EU5 参考 + 汉晋史料）

输出文件：`common/trade/county_potential_trade_goods/county_potential_trade_goods.txt`
设计与拍板记录：`docs/县产品_EU5重做/设计草案.md`

## 日常重跑（只改规则时）

```
python gen_final.py   # 读 data/*.json，生成 data/final_result.json 与 data/final_balance_log.json
python build.py       # 写入 mod 文件与 docs 逐县表；ck3.exe 运行时拒绝写入
```

规则都在 `gen_final.py` 里：
- EU5 原料到 CK3 产品的映射；
- 汉晋裁剪区；
- 稀缺产品产区；
- 淮南只种稻（`HUAI_LINE`、`SOUTH`）；
- 丛林不出牲畜（`JUNGLE`）；
- 副产补位；
- 补足 11 县；
- 矿洞特殊区锁主产：只有 `special_mine` 标记、没有产品的 TK 矿按建筑名认产品（`MINE_NAME`，锡→铜、朱砂→染料）；认不出会报错停下。一县多矿时其余矿产强制排在副产最前；
- 非矿特殊区放大的原料产品加为副产；
- 地形修正（`terrain_banned`，2026-11-28）：木材/马/牛/石料/谷物按过半男爵领地形删，淮北删稻、淮南删马，不挨海/大河/湖的县删鱼；只删不补，删空的县按地形补一种；
- 四川新县 `EXTRA`（新津、安岳、平川、灵关）不在 data/ 里，产品手工写在生成器。

改了地形（`common/province_terrain/00_province_terrain.txt`）以后，只需要重跑 `gen_final.py` 和 `build.py`，不用重建 data/。

马场与产马地：
- `research/R4a_horse_pastures.tsv`、`research/R4b_horse_producing.tsv` 是史料表。
- `horse_match.py` 逐条指定落点（`PLACE`、`SKIP`），生成 `data/horse_matched.json`。
- 改了这两张表，或者改了郡、县名以后，先跑 `python horse_match.py`，再跑 `gen_final.py` 和 `build.py`。
- 新加的条目如果在 `PLACE` 和 `SKIP` 里都没有，`horse_match.py` 会报错停下。

## 需要重建 data/ 的情况

| 什么变了 | 重跑哪些脚本（按顺序） |
|---|---|
| 改了 `provinces.png`、`definition.csv` 或 `default.map` 的海/河/湖 | `water.py` → `gen_final.py` → `build.py` |
| 新增或放置了矿洞特殊区、其它特殊区 | `mines.py` → `gen_final.py` → `build.py` |
| 头衔改了：县、男爵归属或改名 | `titles.py` → `county_feat.py` → `records.py` |
| 地图改了：`provinces.png` | `prep.py` → `align.py` → `vote.py` → `county_feat.py` → `vote_van.py` |
| 史料表改了 | `research/*.tsv` → 重新匹配（`tang_match.py`、`records.py`） |

注意：
- `prep.py`、`align.py`、`vote.py` 需要原始的 EU5 与 mod 地图，会在 data/ 下生成约 0.5 GB 的中间栅格文件（`*.npy`）。这些文件不入库。
- data/ 里的 `eu5_locs.json` 已裁剪为东亚一带，若要改配准范围，需先用 `titles.py` 重建它。
- 草稿阶段的脚本有的还带着会话临时目录的写法，重建前请先核对路径。

## 文件

- `placematch.py`：史料地名（郡、县、今地）→ mod 县。
- `research/`：R1《汉书·地理志》《后汉书·郡国志》、R2《新唐书·地理志》、R3 汉晋手工业与特产。
- `craft_sites.py`：9 种加工品的产地暂定清单，本次未实施。
