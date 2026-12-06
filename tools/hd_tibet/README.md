# 西藏导入（2026-12-04）

- `gen_tibet.py`：主生成器。输入 `tibet_partition.npz`、`tibet_data.json`，在 mod 根目录运行 `python tools/hd_tibet/gen_tibet.py`。可以重跑：已写过的条目会跳过。
- `merge_duchies.py`：同日二次拍板，把 12 郡并成 4 郡（象雄、羌塘、拉萨、白狼），已改写 `tibet_data.json`。可重跑：数据已合并时不改任何文件。
- 跑完生成器后，还要依次跑：
  1. `tools/hd_jpfill/gen_jpfill.py`：补 12 郡 × 12 开局的虚构首领；
  2. `tools/hd_popclean/gen_protect.py`。
- 其余 `*.py` 是生成输入数据用的离线脚本，仅作留档。它们依赖会话临时目录里的大文件（IR 省份图投影 `P.npy`/`inT.npy`、`ck_ids.npy` 等），不能直接重跑。
- 生成输入数据的流程：
  1. `sift.py` / `fit.py` / `proj.py`：高度图 SIFT 配准，再用薄板样条把 IR 省份图投影到本图；
  2. `render.py`：选出 IR 九区及外圈荒地；
  3. `corridor.py` / `narrow.py` / `chain.py`：沿河谷划出单线走廊；
  4. `part.py`：定稿分区；
  5. `adj.py`：邻接校验；
  6. `grp.py`：把 3~4 个省分成一县；
  7. `build_data.py`：自拟走廊名、地形、产品、文化，输出数据文件。
- 新省份编号 7773–7909：
  - IR 陆地 94 个；
  - 走廊 21 个；
  - 不可通行 22 个，编号 7888–7909。
- 原文件备份在 `docs/西藏导入_备份_20261204/`，郡县预览图是 `docs/西藏导入/郡县预览.png`。

## 高度图与河流（2026-12-04，`terrain/` 子目录，离线留档）
- `hm1.py`：按投影采样 IR 高度图。
- `hm6.py`：高度图重做（输出窗口 `hm_new_window_v10.npy`，已定稿写入）：
  - 排除用户圈出的保留区；
  - 山体主体、外缘山脉带、横断山区保持 IR 原高，小土丘也按山体处理；
  - 其余高原压到平地（24）；
  - 按 rivers.png 切河谷。
- `riv2.py` → `riv3.py` → `riv4.py`：IR 河流按树结构拆成干支流，反投影后在本图逐像素重画。规则：
  - 上游端打源头；
  - 支流碰到其他河时打汇流点；
  - 断头离水面 100 像素内的接到水面，离本 mod 河流 160 像素内的汇入；
  - 与本 mod 河流长段并行（120 像素内）的 IR 河段丢弃。
- 结果：已写进 `map_data/rivers.png`，改动 18,873 像素；原图备份在 `docs/西藏导入_备份_20261204/map_data/rivers.png`。
- `pack_heightmap.py`：把新高度窗口写进 `heightmap.png`，并重新打包 `packed_heightmap.png`、`indirection_heightmap.png`、`heightmap.heightmap`。打包格式写在脚本开头。
  - 可重跑：每次都以备份原图为底。
  - 未改动的格子原样搬旧瓦片；改动过的 5,168 格重新采样，误差不超过 2。
  - 回读校验已通过。
- 原图（4 个文件）备份在 `docs/西藏导入_备份_20261204/map_data/`。
