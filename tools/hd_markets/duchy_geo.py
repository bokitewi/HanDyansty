# -*- coding: utf-8 -*-
"""市场分区辅助：算出每个郡在地图上的形心、县数、相邻的郡，供拟定分区表时参考（只读，不改 mod）。
用法：python tools/hd_markets/duchy_geo.py <输出.json>
"""
import collections, json, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "hd_roads"))
import gen_roads as G

def main():
    out = sys.argv[1]
    pid, pairs, cent, defined = G.load_map()
    parent, cap, bar_prov, first_bar, order = G.load_titles()
    loc = G.load_loc()
    prov_c = {}                       # 省 -> 县
    for b, p in bar_prov.items():
        c = parent.get(b)
        if c and c.startswith("c_"):
            prov_c[p] = c
    c_d = {c: parent[c] for c in parent if c.startswith("c_") and parent[c] and parent[c].startswith("d_")}
    d_k = {d: parent[d] for d in parent if d.startswith("d_")}
    d_cs = collections.defaultdict(list)
    for c, d in c_d.items():
        d_cs[d].append(c)
    # 县形心、郡形心
    acc = collections.defaultdict(lambda: [0.0, 0.0, 0])
    for p, c in prov_c.items():
        if p in cent and c in c_d:
            a = acc[c]; a[0] += cent[p][0]; a[1] += cent[p][1]; a[2] += 1
    c_cent = {c: (a[0] / a[2], a[1] / a[2]) for c, a in acc.items() if a[2]}
    d_cent = {}
    for d, cs in d_cs.items():
        pts = [c_cent[c] for c in cs if c in c_cent]
        if pts:
            d_cent[d] = (sum(x for x, _ in pts) / len(pts), sum(y for _, y in pts) / len(pts))
    # 县相邻（像素接触 >= MIN_CONTACT，加 adjacencies.csv 渡口）
    c_adj = collections.defaultdict(set)
    for (a, b), n in pairs.items():
        ca, cb = prov_c.get(a), prov_c.get(b)
        if ca and cb and ca != cb and n >= G.MIN_CONTACT and ca in c_d and cb in c_d:
            c_adj[ca].add(cb); c_adj[cb].add(ca)
    for a, b, kind, through in G.load_adjacencies():
        ca, cb = prov_c.get(a), prov_c.get(b)
        if ca and cb and ca != cb and ca in c_d and cb in c_d:
            c_adj[ca].add(cb); c_adj[cb].add(ca)
    d_adj = collections.defaultdict(set)
    for c, ns in c_adj.items():
        for n in ns:
            if c_d[c] != c_d[n]:
                d_adj[c_d[c]].add(c_d[n])
    cap_prov = {}
    for d in d_cs:
        cc = cap.get(d)
        if cc and cc in first_bar:
            cap_prov[d] = bar_prov.get(first_bar[cc])
    data = {
        "duchies": {d: {"name": loc.get(d, d), "kingdom": d_k.get(d), "kname": loc.get(d_k.get(d), d_k.get(d)),
                         "n": len(cs), "cent": d_cent.get(d), "capital": cap.get(d), "capname": loc.get(cap.get(d), cap.get(d)),
                         "cap_in": c_d.get(cap.get(d)) == d, "cap_prov": cap_prov.get(d),
                         "adj": sorted(d_adj.get(d, ())), "counties": cs}
                    for d, cs in d_cs.items()},
        "counties": {c: {"name": loc.get(c, c), "duchy": d, "cent": c_cent.get(c), "adj": sorted(c_adj.get(c, ()))}
                     for c, d in c_d.items()},
    }
    json.dump(data, open(out, "w", encoding="utf-8"), ensure_ascii=False)
    print("duchies", len(data["duchies"]), "counties", len(data["counties"]))

if __name__ == "__main__":
    main()
