import json, math
from pathlib import Path
W=Path('work')
def j(n): return json.loads((W/n).read_text())
nodes={v['id']:[v['lon'],v['lat']] for v in j('river-osm.json')['elements'] if v['type']=='node'}
ways={v['id']:v['nodes'] for v in j('river-osm.json')['elements'] if v['type']=='way'}
rel=next(v for v in j('river-osm.json')['elements'] if v['type']=='relation' and v['id']==278851)
pieces=[ways[v['ref']] for v in rel['members'] if v['role']=='main_stream']
path=[]
for piece in pieces:
 if not path: path=piece[:]; continue
 if path[-1]==piece[-1]: piece=piece[::-1]
 if path[-1]!=piece[0] and len(path)==len(pieces[0]):
  path.reverse()
  if path[-1]==piece[-1]:piece=piece[::-1]
 assert path[-1]==piece[0], (path[-1],piece[0])
 path.extend(piece[1:])
points=[nodes[v] for v in path]
if points[0][1]>points[-1][1]:points.reverse()
def distance(a,b):
 p1,p2=map(math.radians,(a[1],b[1]))
 h=math.sin((p1-p2)/2)**2+math.cos(p1)*math.cos(p2)*math.sin(math.radians(a[0]-b[0])/2)**2
 return 6371*2*math.asin(min(1,math.sqrt(h)))
dist=[0]
for a,b in zip(points,points[1:]):dist.append(dist[-1]+distance(a,b))
def point2(a,b,p):
 x,y=b[0]-a[0],b[1]-a[1]; k=x*x+y*y
 z=max(0,min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/k)) if k else 0
 return (a[0]+z*x-p[0])**2+(a[1]+z*y-p[1])**2
def simplify(points, tol):
 if len(points)<3:return points
 idx,err=max(((i,point2(points[0],points[-1],v)) for i,v in enumerate(points[1:-1],1)),key=lambda t:t[1])
 if err<tol*tol:return [points[0],points[-1]]
 return simplify(points[:idx+1],tol)[:-1]+simplify(points[idx:],tol)
def ll(coords): return [[round(x,5),round(y,5)] for x,y,*_ in coords]
specs=[
 ('breu','Breu','PER',1,[-72.765,-9.53]),
 ('thaumaturgo','Marechal Thaumaturgo','AC',2,[-72.78726,-8.94798]),
 ('porto','Porto Walter','AC',2,[-72.74445,-8.26877]),
 ('rodrigues','Rodrigues Alves','AC',3,[-72.650,-7.738]),
 ('cruzeiro','Cruzeiro do Sul','AC',3,[-72.66916,-7.63625]),
 ('guajara','Guajará','AM',3,[-72.58328,-7.54559]),
 ('ipixuna','Ipixuna','AM',4,[-71.695,-7.051]),
 ('eirunepe','Eirunepé','AM',4,[-69.88,-6.66]),
 ('itamarati','Itamarati','AM',4,[-68.25,-6.44]),
 ('carauari','Carauari','AM',5,[-66.895,-4.882]),
 ('jurua','Juruá','AM',6,[-66.067,-3.485]),
 ('fonte-boa','Fonte Boa','AM',6,[-66.093,-2.497]),
]
osm=j('cities.json') if (W/'cities.json').exists() else {}
cities=[]
for slug,name,uf,chapter,backup in specs:
 found=next((v for k,v in osm.items() if k.startswith(name+',')),[])
 candidate=[float(found[0]['lon']),float(found[0]['lat'])] if found else backup
 if distance(candidate,backup)>25:candidate=backup
 near=min(range(len(points)),key=lambda i:(points[i][0]-candidate[0])**2+(points[i][1]-candidate[1])**2)
 d=distance(points[near],candidate)
 cities.append(dict(id=slug,n=name,uf=uf,chapter=chapter,p=candidate,km=round(dist[near]),gap=round(d,1),ref=slug in ['breu','fonte-boa']))
 print(slug,candidate,round(dist[near]),round(d,2),flush=True)
areas=[]
allowed={('BRA','Amazonas'):'am',('BRA','Acre'):'ac',('PER','Ucayali'):'pe',('PER','Loreto'):'pe',('BRA','Rondônia'):'br',('PER','Madre de Dios'):'pe',('BRA','Mato Grosso'):'br',('BRA','Roraima'):'br'}
for f in j('states.json')['features']:
 p=f['properties']; tag=allowed.get((p['adm0_a3'],p['name']))
 if not tag:continue
 g=f['geometry']; polygons=g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]
 for poly in polygons:
  ring=poly[0]; sm=simplify(ring,.011)
  if len(sm)>3:areas.append([tag,ll(sm)])
rivers=[]
for f in j('rivers.json')['features']:
 p=f['properties']; name=p.get('name') or '';geo=f['geometry']
 if name in ['Juruá']:continue
 lines=geo['coordinates'] if geo['type']=='MultiLineString' else [geo['coordinates']]
 for line in lines:
  if any(-76<=x<=-62 and -12<=y<=0 for x,y,*_ in line):
   rivers.append([name,ll(simplify(line,.006))])
highlights=[0,300,600,820,2200,2740,dist[-1]]
# Separadores editoriais aproximados; quilômetros dos marcadores são medidas no eixo cartografado.
segments=[]
prev=0
for n in highlights[1:]:
 k=min(range(prev,len(points)),key=lambda i:abs(dist[i]-n))
 segments.append(ll(simplify(points[prev:k+1],.0011)))
 prev=k
out=dict(segments=segments,areas=areas,rivers=rivers,cities=cities,source=points[0],mouth=points[-1],total=round(dist[-1]),direct=round(distance(points[0],points[-1])))
Path('dist/map-data.js').write_text('window.JURUA='+json.dumps(out,ensure_ascii=False,separators=(',',':'))+';\n')
print('TOTAL',out['total'],'reta',out['direct'],'markers',len(cities),'areas',len(areas),'rivers',len(rivers),'bytes',Path('dist/map-data.js').stat().st_size)
