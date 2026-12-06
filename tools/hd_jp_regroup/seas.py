import re,pickle
def seas(path):
    s=re.sub(r'#[^\n]*','',open(path,encoding='utf-8-sig').read())
    out={}
    for m in re.finditer(r'(\w+)\s*=\s*(RANGE|LIST)\s*\{([^}]*)\}',s):
        k=m.group(1); nums=[int(x) for x in m.group(3).split()]
        if m.group(2)=='RANGE': nums=list(range(nums[0],nums[1]+1))
        out.setdefault(k,set()).update(nums)
    return out
M=seas(r"E:/documents/Paradox Interactive/Crusader Kings III/mod/HanDyansty/map_data/default.map")
V=seas(r"D:/SteamLibrary/steamapps/common/Crusader Kings III/game/map_data/default.map")
print({k:len(v) for k,v in M.items()});print({k:len(v) for k,v in V.items()})
pickle.dump((M,V),open('seas.pkl','wb'))
