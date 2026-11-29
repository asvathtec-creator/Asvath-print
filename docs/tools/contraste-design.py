import json,sys
def lum(h):
    h=h.lstrip('#'); r,g,b=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    f=lambda c: c/12.92 if c<=0.03928 else ((c+0.055)/1.055)**2.4
    return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b)
def cr(a,b):
    la,lb=lum(a),lum(b); hi,lo=max(la,lb),min(la,lb); return (hi+0.05)/(lo+0.05)
W='#FFFFFF'
pairs=[ # (nome, fg, bg, minimo)
 ('Texto principal / branco','#151A22',W,4.5),
 ('Texto principal / página','#151A22','#F7F9FC',4.5),
 ('Texto secundário / branco','#4A5565',W,4.5),
 ('Texto secundário / zebra','#4A5565','#F4F6FA',4.5),
 ('Texto secundário / página','#4A5565','#F7F9FC',4.5),
 ('Azul principal / branco (botão, links)','#0B2A55',W,4.5),
 ('Branco / azul principal (botão primário)',W,'#0B2A55',4.5),
 ('Azul de acento / branco (links, ícones)','#1A5FBF',W,4.5),
 ('Azul principal / azul-gelo (item ativo)','#0B2A55','#EAF1FB',4.5),
 ('Texto secundário / azul-gelo','#4A5565','#EAF1FB',4.5),
 ('Chip OK','#146C2E','#E6F4EA',4.5),
 ('Chip aviso / exemplo','#8A4B00','#FFF3DC',4.5),
 ('Chip erro / inativo','#B3261E','#FCE9E7',4.5),
 ('Chip neutro (desativado/nunca comunicou)','#4A5565','#EDF0F5',4.5),
 ('Chip info / papel','#0B2A55','#EAF1FB',4.5),
 ('Branco / painel de login (azul)',W,'#0B2A55',4.5),
 ('Azul-gelo / painel de login','#C9DAF5','#0B2A55',4.5),
 ('Anel de foco / branco (não-texto, mín. 3)','#1A5FBF',W,3.0),
 ('Anel de foco / azul principal (cabeçalho, mín. 3)','#9CC2FF','#0B2A55',3.0),
 ('Barra do gráfico / branco (não-texto, mín. 3)','#2F6FBF',W,3.0),
 ('Barra máxima do gráfico / branco (não-texto, mín. 3)','#0B2A55',W,3.0),
 ('Texto no cabeçalho azul','#FFFFFF','#0B2A55',4.5),
 ('Texto secundário no cabeçalho','#C9DAF5','#0B2A55',4.5),
 ('Texto sobre barra de aviso (nota KPI)','#8A4B00',W,4.5),
]
bad=0
for n,f,b,m in pairs:
    r=cr(f,b); ok=r>=m; bad+=(not ok)
    print(f"{'OK ' if ok else 'FALHA'} {r:5.2f}:1 (mín {m}) {n}  [{f} em {b}]")
print('falhas:',bad); sys.exit(1 if bad else 0)
