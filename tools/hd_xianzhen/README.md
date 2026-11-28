# 陷阵盔 + 截头大刀（2026-11-26）

来源：工坊 1835352612 `@_bjmy_China_Historic_Weapons.pack` 的陷阵营 `3k_dlc05_unit_metal_camp_crushers`：
盔 `bjmy/helmets/xianzhenkui.rigid_model_v2`、面甲 `bmj.rigid_model_v2`、雉尾羽 `hanyumao.rigid_model_v2`、刀 `props/chinese/rigid/Han2h_dao03fanqv.rigid_model_v2`（刀A 环首长刀）。

流程（脚本原在会话 scratchpad，路径常量 `S` 需改成新的工作目录）：
1. `extract.py <out> <vmd...>`：VMD 依赖闭包提取（bjmy 三包优先，再原版）。
2. `holes.py` / `fit2.py`：面甲眼缝中心 TW(±3.6, z=162.8) 对 CK3 眼睛中心；男 1.14 倍、前移 4.25cm；女同比例（×3.286/3.6）、前移 4.0cm；等比，不分轴缩放。
3. `textures.py`（需 PIL）：`png/` 是 texconv 从 *_UNORM_SRGB 源图解出的线性值，脚本先按线性→sRGB 还原成源图原值，再把钢/铜区提亮并设为金属；法线 TW(x=A,y=G)→CK3(x=G,A=1−G,B=0)，y 必须取反；属性 R0 G40 B金属 A粗糙(TW G)。DDS 用 texconv `-f BC3_UNORM -m 0 -sepalpha`，**不加 -srgbi**（2026-11-26 修复：加了 -srgbi 会把漫反射再线性化一次，压暗约 2–3 倍）。修复记录见 `D:\codex_cache\hd_texfix_20261126\README.md`。
4. `build.py`（Blender 4.2 -b --factory-startup）：盔壳权重从原版 war_nob_01_hi 传递后只留 head/neck 骨；面甲、羽刚性 bn_h_head；bs_fat 由头部 bs_fat_1_head 按最近三角形插值×校准系数（男0.81 女0.96）。主网格与 bs 网格都以 as_blendshape 导出，顶点顺序才一致。
5. `verify.py` / `render_sword.py`：回读核对形状名、拓扑、影响数，渲染预览。

预览：sheet_helmets_final.png、sheet_dao_final.png。
