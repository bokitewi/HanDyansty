# landed_titles 解析/输出（保持 00_e_uuii_fusang.txt 现有格式）
import re
class Node:
    def __init__(s,key): s.key=key; s.color=None; s.capital=None; s.cbnad=None; s.province=None; s.kids=[]
def parse(text):
    toks=re.finditer(r'(?:(?<=\s)|^)(color)\s*=\s*\{\s*([^}]*)\}|([A-Za-z0-9_]+)\s*=\s*\{|\}|(capital|province|can_be_named_after_dynasty)\s*=\s*(\S+)',text)
    root=Node('ROOT'); st=[root]
    items=list(toks)
    for m in items:
        g=m.group(0)
        if m.group(1):
            st[-1].color=' '.join(m.group(2).split())
        elif m.group(4):
            setattr(st[-1],{'capital':'capital','province':'province','can_be_named_after_dynasty':'cbnad'}[m.group(4)],m.group(5))
        elif g=='}':
            st.pop()
        else:
            n=Node(m.group(3)); st[-1].kids.append(n); st.append(n)
    return root
def emit(n,d=0):
    t='\t'*d; out=[f'{t}{n.key} = {{']
    if n.color: out.append(f'{t}\tcolor = {{ {n.color} }}')
    if n.province: out.append(f'{t}\tprovince = {n.province}')
    if n.capital: out.append(f'{t}\tcapital = {n.capital}')
    if n.cbnad: out+=['',f'{t}\tcan_be_named_after_dynasty = {n.cbnad}']
    for k in n.kids: out+=emit(k,d+1); out.append('')
    out.append(f'{t}}}')
    return out
def walk(n):
    yield n
    for k in n.kids: yield from walk(k)
