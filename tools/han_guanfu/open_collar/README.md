# 玄衣朱缘官服开领（2026-11-28）

只改 HanJIn_Clothes 的 han_guanfu_01（官员直裾 official_robe_01 未动）。

- 几何 `geo.py`：立领 y>140.5、半径<15 的顶点径向放宽 1.6（前方再 +0.8）、高度压缩 18%、前方再压低 2.5；
  同一位移加到 6 个 `_bs_*.mesh`；三角面/UV/蒙皮不变，法线按面法线变化旋转。参数：
  `{"y0":140.5,"y1":147,"r0":11,"r1":15,"rad":1.6,"radf":0.8,"comp":0.18,"drop":2.5,"fp":1}`
- 遮罩 `design2.py` + `make_mask.py`（2× 超采样，按原几何的纹素 3D 位置分区）：
  红缘 V 交叉点 C=(-6,127)，两襟上端 (±11,147.5)，半宽 3.1；V 内与立领前半圈为白（B）；
  交叉点以下原斜带保持原样；岛 324 = 原领缘条带，1019 = 立领内面。
- 法线 `normal_edit.py 1.5`（扰动限幅 0.45、UV 接缝 1 像素内不加）：新高度场（红 1.0、白 0.6）与旧高度场之差生成凸边，旧凸边失效处同岛模糊。
  编码：x=G（R 同 G）、y=-A。
- DDS：texconv `-f BC3_UNORM -sepalpha -m 0`（1024×512，11 级）。
- 原文件备份：D:/codex_cache/han_guanfu_open_collar_20261128/backup_original（12 个文件，整体拷回即可回退）。
- 前方 = -z（pdx 坐标），颈轴 z=-2.5。

## 重跑注意（防重复叠加）
所有脚本都以**原始**几何和贴图为基准：`geo.py` 若作用在已安装的网格上会把位移叠加两次；`normal_edit.py` 若把已安装遮罩当"旧遮罩"，新旧高度差≈0，凸边会消失。
调整参数必须从备份重来：备份目录 → `dump.py` 重导 gf.npz → texconv 解出 backup 的 masks/normal 为 PNG（文件名同脚本）→ 删 bake_ss.npz 重烘 → `make_mask.py` → `normal_edit.py` → `geo.py`（源目录指向备份）→ texconv 导出 → 拷回。
