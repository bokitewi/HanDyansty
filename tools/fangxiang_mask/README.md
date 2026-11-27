# 方相氏面具 构建脚本

素材：3d66 #22201659（购买，已确认可随 mod 发布），原包在 `C:\Users\15550\Downloads\22201659_79589b57028d6fadd12acf531bb367dc.rar`（.max + 4K jpg）。

## 工具

- Blender 4.2（Steam 版）。需要两个扩展：
  - io_pdx_mesh：装在 4.2 extensions 目录里。
  - Import Autodesk MAX v1.9.2：从 extensions.blender.org 下载 zip，解压后临时加 sys.path 使用，不安装进 Blender。
- 系统 Python：需要 numpy 和 Pillow，用 `python -P` 运行。
- texconv：`mod/tools/third_party/DirectXTex/may2026/bin/texconv.exe`。

## 工作目录

以下命令都在一个工作目录 `<W>` 下执行。结构如下：

- `nuo_src/`：解压后的素材。
- `work/`：中间文件。参数文件从 `params/` 拷到 `work/`；`face_island.json` 放到 `work/islands/`，`analysis.json` 放到 `work/tex/`。

## 顺序

1. 读取 .max 并输出部件审计：`tools/hd_map_table/import_audit.py`，得到 `work/src_import.blend`。
2. 划分 UV 岛：`uv_islands.py`，得到 `face_island.json`。岛编号由源网格的面序决定，固定不变。
3. 分析贴图：先用 `dump_tris.py <face_island.json>` 导出 `src_tris.npz`，再运行 `tex_analyze.py`，得到 `analysis.json`。
   - 第三目中心：x 2、z 5581（源单位）。
   - 冠带纯绿方块：像素 (920,1264)，边长 80。
4. 改造造型：`prep_mask.py src_import.blend -- face_island.json prep_params.json prep.blend`
   - 删除五骷髅（岛 12/20/21/18/19/39/43/49/50），补上 5 个洞，补面的 UV 落在纯绿方块里。
   - 第三目沿额头法线压平：r<540 完全压平，540–660 过渡，并在切平面内松弛顶点、消除折叠。
   - 主眼（岛 27/28）：竖向缩到 0.65，横向放大到 1.12（内眼角不动），外眼角上挑 10°，影响范围 450。
   - 耳朵：参数在 `prep_params.json` 的 `ears` 里。右耳是岛 4/25/36/42/54，左耳是岛 3/24/35/55。
     - 在 z=2060 处切掉耳垂。切口用扇形三角化封住，封口 UV 落在 `rim_box_uv` 这块耳缘金色上。
     - 外下角修圆。
     - 耳尖向上拉到 z=6130；焊在脸侧和冠带上的顶点不动。
   - 改动 `ears` 后，第 5 步贴图也要重跑：`tex_build.py` 会在 `rim_box_uv` 涂耳缘金色，并检查这块区域有没有被其他面占用。
5. 生成贴图：先用 `dump_tris.py - prep_tris.npz` 导出，再运行 `tex_build.py`。
   - 主眼改金色，额上画绿色圆饰板和两只小金眼。
   - 在骷髅空出的贴图区（uv 0.205–0.275, 0.755–0.825）涂暗色块，供口腔封口使用。
   - 输出 DDS：漫反射 2048 BC1；属性 1024 BC3（R0 G0 B 金属 A 粗糙度）；法线 512 平面。
6. 贴合头部：`fit_head.py prep.blend -- <head.mesh> fit_cands*.json <out> male|female`
   - 按缩放和眼高偏移搜索，求不穿模时最靠后的 y 位置。
   - 判定方法：射线奇偶法判断头顶点是否在面具实体内，另查是否穿到面具正前方。
   - 最小间隙：脸 0.25，眼睛以上 6 单位的头顶 0.6。
7. 导出：`build_mask.py prep.blend -- <head.mesh> <head_bs_fat_1_head.mesh> build_*.json <out>`
   - 缩放定位后加口腔封口：贴在牙齿、舌头和内壁背面，离脸至少 0.12。
   - 骨骼权重从头部传过来，只保留 9 根骨骼，下颌、唇、眼、鼻都并入上级骨骼。
   - 胖形变取头部 bs_fat_1 的位移。
   - 导出 .mesh 后，按导出顶点顺序改写坐标，另存为 `_bs_fat.mesh`。
8. 验证：
   - `tools/xiao_guan/roundtrip_render.py` 回读并渲染。
   - `pen_pair.py` 检查常规和胖体两种组合是否穿模。
9. 安装：`install.py <mods_root> <W>/work`（可重复运行，已有的部分会跳过）。写入游戏前先确认 ck3.exe 没有在运行。

10. 整套服装：`install_clothes.py <mods_root> <texconv>`
    - 内容：玄衣调色板、调色板定义、引用原版道袍网格的实体、配饰、服装基因 252、编辑器条目、旗标规则里的服装和斗篷组、本地化。
    - 可重复运行，已有的部分会跳过。
    - 斗篷直接用原版 `fp1_cloak` 模板。
    - 预览：`outfit_set.py`。先把道袍、斗篷贴图按「底色 × 调色板」合成成 png，再和身体、头、面具一起渲染。

11. 玄衣自带斗篷（2026-11-26，在第 10 步之后）：
    - `merge_robe_fur.py`（用 Blender 运行）：合成男女「道袍 + 大皮草斗篷」两个模型和所有形变文件。
    - `bake_bearfur.py`：烘焙熊皮棕毛皮底色。
    - `install_robe_fur.py <mods_root> <built_dir> <backup_dir>`：拷入文件、重写资产，并把旗标规则里的斗篷组改成 `no_cloak`。
    - 预览：`outfit_set.py` 的 `imgs=道袍png;毛皮png` 模式按材质槽分别贴图。

改了造型参数，要从第 4 步重跑。改了贴图，只需从第 5 步重跑，再执行第 9 步，网格不用重导。
