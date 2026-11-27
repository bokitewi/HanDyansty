# -*- coding: utf-8 -*-
"""验收游戏生成的路网样条（只读，不改任何文件）

用法：python tools/hd_roads/check_splnet.py [splnet路径]
  默认先找 Documents/Paradox Interactive/Crusader Kings III/gfx/map/spline_network/spline_network.splnet，
  没有再查 mod 内 gfx/map/spline_network/spline_network.splnet。

检查：
  1. 省份节点(id//100)的坐标是否落在 mod 地图该省的形心附近（坐标系 x, 地图高-y）
  2. road_types 里每条路的每一对相邻省，样条网络里是否都有对应的 strip（正反顺序都算）
  3. logs/error.log 里 "Could not find spline network strip" 的次数
"""
import os
import re
import struct
import sys

import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
MOD = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
USERDIR = os.path.abspath(os.path.join(MOD, "..", ".."))
CANDIDATES = [os.path.join(USERDIR, "gfx/map/spline_network/spline_network.splnet"),
              os.path.join(MOD, "gfx/map/spline_network/spline_network.splnet")]


def parse(path):
    data = open(path, "rb").read()
    p = 0
    n = len(data)

    def tok():
        nonlocal p
        t = struct.unpack_from("<H", data, p)[0]
        p += 2
        if t in (1, 3, 4):
            return (t, None)
        if t == 0x0c:
            v = struct.unpack_from("<i", data, p)[0]; p += 4; return ("v", v)
        if t == 0x14:
            v = struct.unpack_from("<I", data, p)[0]; p += 4; return ("v", v)
        if t == 0x0d:
            v = struct.unpack_from("<f", data, p)[0]; p += 4; return ("v", v)
        if t == 0x29c:
            v = struct.unpack_from("<Q", data, p)[0]; p += 8; return ("v", v)
        if t == 0x167:
            v = struct.unpack_from("<d", data, p)[0]; p += 8; return ("v", v)
        if t == 0x0e:
            v = data[p]; p += 1; return ("v", v)
        if t in (0x0f, 0x17):
            ln = struct.unpack_from("<H", data, p)[0]; p += 2; s = data[p:p + ln]; p += ln; return ("v", s)
        return ("id", t)

    def block():
        items = []
        while p < n:
            k = tok()
            if k[0] == 4:
                return items
            if k[0] == 3:
                items.append(("anon", block()))
                continue
            if p < n and struct.unpack_from("<H", data, p)[0] == 1:
                tok()
                v = tok()
                if v[0] == 3:
                    v = ("blk", block())
                items.append((k, v))
            else:
                items.append((k, None))
        return items

    root = block()
    top = {k[1]: v for k, v in root if isinstance(k, tuple) and k[0] == "id"}
    return top


def main():
    path = sys.argv[1] if len(sys.argv) > 1 else next((c for c in CANDIDATES if os.path.exists(c)), None)
    if not path:
        raise SystemExit("找不到 spline_network.splnet")
    print("检查文件：", path, os.path.getsize(path), "字节")
    top = parse(path)
    nodes = {}
    for _, item in top[1524][1]:
        d = {k[1]: v for k, v in item if isinstance(k, tuple)}
        nid = d[11][1]
        pos = [x[0][1] for x in d[76][1]]
        nodes[nid] = pos
    strips = top[1525][1]
    # 1526 的键是哈希，不是省号；改用每条 strip 首尾节点。陆路节点编号 = 省号*100，
    # 水路用另一套"水上节点"（编号尾数 8），推不出省号，水路以下次启动的 error.log 为准。
    pairkeys = set()
    for _, item in strips:
        d = {k[1]: v for k, v in item if isinstance(k, tuple)}
        ns = [x[0][1] for x in d[1527][1]]
        a, b = ns[0], ns[-1]
        if a < 0x10000000 and b < 0x10000000 and a % 100 == 0 and b % 100 == 0:
            pairkeys.add((a // 100, b // 100))
    print(f"节点 {len(nodes)}，strip {len(strips)}，省对索引 {len(top[1526][1])}")

    # 1. 节点坐标 vs 形心
    im = np.array(Image.open(os.path.join(MOD, "map_data/provinces.png")).convert("RGB")).astype(np.uint32)
    H, W = im.shape[:2]
    code = (im[:, :, 0] << 16) | (im[:, :, 1] << 8) | im[:, :, 2]
    col2id = {}
    for line in open(os.path.join(MOD, "map_data/definition.csv"), encoding="latin-1"):
        f = line.split(";")
        try:
            col2id[(int(f[1]) << 16) | (int(f[2]) << 8) | int(f[3])] = int(f[0])
        except (ValueError, IndexError):
            pass
    u, inv = np.unique(code, return_inverse=True)
    pid = np.array([col2id.get(int(c), -1) for c in u], dtype=np.int64)[inv].ravel()
    ok = pid > 0
    cnt = np.bincount(pid[ok])
    idx = np.arange(pid.size, dtype=np.int64)
    sx = np.bincount(pid[ok], weights=(idx % W)[ok])
    sy = np.bincount(pid[ok], weights=(idx // W)[ok])
    devs = []
    for nid, (x, z) in nodes.items():
        if nid >= 0x10000000:
            continue
        prov = nid // 100
        if prov < len(cnt) and cnt[prov]:
            cx, cy = sx[prov] / cnt[prov], H - sy[prov] / cnt[prov]
            devs.append((float(np.hypot(x - cx, z - cy)), prov))
    devs.sort()
    if devs:
        med = devs[len(devs) // 2][0]
        far = [d for d in devs if d[0] > 150]
        print(f"[1] 省份节点 {len(devs)} 个，与形心偏差中位 {med:.1f}px，偏差 >150px 的 {len(far)} 个", far[-10:])
    # 2. 每对相邻省是否都有样条
    missing = []
    total = 0
    for fn in ("00_base_roads.txt",):
        txt = open(os.path.join(MOD, "common/roads/road_types", fn), encoding="utf-8-sig").read()
        for m in re.finditer(r"^([a-z0-9_]+) = \{(.*?)^\}", txt, re.S | re.M):
            body = m.group(2)
            pm = re.search(r"provinces = \{(.*?)\}", body, re.S)
            provs = [int(x) for x in re.findall(r"^\s*(\d+)", pm.group(1), re.M)]
            for a, b in zip(provs, provs[1:]):
                total += 1
                if (a, b) not in pairkeys and (b, a) not in pairkeys:
                    missing.append((m.group(1), a, b))
    print(f"[2] 陆路相邻省对 {total} 个，缺样条 {len(missing)} 个", missing[:15])
    # 3. error.log（只有在样条已放好之后启动的那一局才有意义；生成那一局在生成前必然报缺）
    elog = os.path.join(USERDIR, "logs/error.log")
    if os.path.exists(elog):
        txt = open(elog, encoding="utf-8", errors="replace").read()
        if "SplineNetwork.AppendAssets" in open(os.path.join(USERDIR, "logs/debug.log"), encoding="utf-8", errors="replace").read():
            print("[3] 最近一局运行过 AppendAssets，error.log 的缺样条报错是生成前的，不作数；请再启动一局后重查")
        else:
            n = txt.count("Could not find spline network strip")
            m = txt.count("isn't trade market location")
            print(f"[3] error.log：缺样条 {n} 次，端点不是集市 {m} 次（都应为 0）")
    print("陆路通过" if not missing else "未通过：仍有陆路缺样条")


if __name__ == "__main__":
    main()
