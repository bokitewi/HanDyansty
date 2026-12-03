"""离线夹具：replace_path 不递归子目录（history/characters/han 案例）。用法：python -I test_replace_path.py"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from audit import load_replace, replaced
from dupchars import effective_files, duplicates

F = os.path.join(HERE, 'fixtures', 'replace_path')
VAN, MOD = os.path.join(F, 'van'), os.path.join(F, 'mod')
old = load_replace(os.path.join(F, 'descriptor_old.mod'))
new = load_replace(os.path.join(F, 'descriptor_new.mod'))

# 1. 加载模型：直属文件被屏蔽，子目录不被屏蔽
assert replaced('history/characters/afar.txt', old)
assert not replaced('history/characters/han/han.txt', old)
assert replaced('history/characters/han/han.txt', new)
assert not replaced('history/characters_x/a.txt', old)

# 2. 旧模型（前缀递归）会漏判
def old_model(rel, rp):
    return any(rel == r or rel.startswith(r + '/') for r in rp)
assert old_model('history/characters/han/han.txt', old), '旧模型把子目录也当屏蔽 -> 漏判'

# 3. 只有 replace_path="history/characters" 时检出 han_80000 重复；补上 han 子目录后消失
d_old = duplicates(effective_files('history/characters', old, VAN, MOD))
assert set(d_old) == {'han_80000'}, d_old
d_new = duplicates(effective_files('history/characters', new, VAN, MOD))
assert d_new == {}, d_new
print('ok: 修复前检出', sorted(d_old), '修复后', len(d_new))
