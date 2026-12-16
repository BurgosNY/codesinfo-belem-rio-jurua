(() => {
  const data = window.JURUA;
  if (!data) return;
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const NS = 'http://www.w3.org/2000/svg';
  const svg = (tag, props = {}, text = '') => {
    const el = document.createElementNS(NS, tag);
    for (const [name,val] of Object.entries(props)) el.setAttribute(name,val);
    if (text) el.textContent = text;
    return el;
  };
  const info = {
    breu:'Sede distrital de Yurúa, em Ucayali, antes da fronteira brasileira.',
    thaumaturgo:'A sede fica à margem do Juruá, perto da foz do rio Amônia.',
    porto:'A navegabilidade até Cruzeiro do Sul muda com a época das águas.',
    rodrigues:'Sede acreana no corredor do rio, incluída na indicação de procedência da farinha de Cruzeiro do Sul.',
    cruzeiro:'O nome da farinha reconhecida pelo INPI, cuja área abrange cinco municípios do Acre.',
    guajara:'Primeira sede amazonense destacada depois de Cruzeiro do Sul.',
    ipixuna:'Sede amazonense a montante de Eirunepé.',
    eirunepe:'Cidade junto ao canal, perto da foz do Eiru e dos lagos em ferradura que aparecem na imagem Landsat.',
    itamarati:'Sede amazonense entre Eirunepé e o Médio Juruá.',
    carauari:'Referência do Médio Juruá. A sede fica afastada do eixo do canal; a distância se refere ao trecho do rio.',
    jurua:'Município amazonense homônimo do rio, a montante do Solimões.',
    'fonte-boa':'Referência na região do Solimões, a cerca de 35 km em linha reta do eixo do Juruá. Não está sobre o canal principal.'
  };
  const chapters = [
    {id:'rota', name:'Rio inteiro', bounds:[-74,-10.55,-64.75,-2.08], labels:['breu','cruzeiro','eirunepe','carauari','jurua']},
    {id:'peru', name:'Cabeceiras no Peru', bounds:[-73.45,-10.38,-71.6,-9.04], labels:['breu']},
    {id:'alto', name:'Alto Juruá', bounds:[-73.26,-9.38,-72.26,-7.95], labels:['thaumaturgo','porto']},
    {id:'cruzeiro', name:'Do Acre ao Amazonas', bounds:[-73,-7.97,-72.19,-7.32], labels:['rodrigues','cruzeiro','guajara']},
    {id:'eirunepe', name:'Oeste do Amazonas', bounds:[-72.12,-7.65,-67.80,-5.88], labels:['ipixuna','eirunepe','itamarati']},
    {id:'medio', name:'Médio Juruá', bounds:[-67.8,-5.7,-66.1,-4.18], labels:['carauari']},
    {id:'foz', name:'Baixo Juruá e foz', bounds:[-66.7,-3.92,-64.93,-2.15], labels:['jurua','fonte-boa']}
  ];
  const world = ([lon,lat])=>[(lon+75)*100,(-lat)*100];
  const pathD = (line, close=false) => line.map((p,i) => {
    const [x,y] = world(p);return (i ? 'L' : 'M')+x.toFixed(2)+' '+y.toFixed(2);
  }).join('')+(close?'Z':'');
  for(const [name,polygon] of data.areas) $('#land').append(svg('path',{d:pathD(polygon,true),class:'area '+name}));
  for(const [name,river] of data.rivers) $('#water').append(svg('path',{d:pathD(river),class:'river-context'+(name==='Amazonas'?' sol':'')}));
  const paths = data.segments.map(segment => {
    const path=svg('path',{d:pathD(segment),class:'segment'});
    $('#course').append(path);return path;
  });
  const regions = [
    {n:'PERU',p:[-73.36,-9.88]},{n:'ACRE',p:[-71.75,-8.43]},
    {n:'AMAZONAS',p:[-68.25,-4.3]},{n:'Solimões',p:[-65.43,-2.54],water:true}
  ].map(o=>{const el=svg('text',{class:'region'+(o.water?' water':'')},o.n);$('#region-names').append(el);return {...o,el};});
  const markers = [];
  let picked = null, active = 0, overview = false, frame = 0;
  let camera = {x:0,y:0,s:1};
  const narrow=matchMedia('(max-width: 800px)');
  const noMotion=matchMedia('(prefers-reduced-motion: reduce)');
  const number = v => new Intl.NumberFormat('pt-BR').format(v);
  const approximate = v => number(Math.round(v / 100) * 100);
  $('#km-rio').textContent='≈ '+approximate(data.total)+' km';
  $('#km-reta').textContent='≈ '+approximate(data.direct)+' km';
  $('#straight-bar').style.width=100*data.direct/data.total+'%';
  const stateName = c => c.uf==='PER'?'Peru':c.uf==='AC'?'Acre':'Amazonas';
  const displayKm = c => '≈ km '+number(Math.round(c.km/10)*10);
  const all = [{id:'nascente',n:'Cabeceira',p:data.source,chapter:1,end:true},{id:'foz',n:'Foz no Solimões',p:data.mouth,chapter:6,end:true},...data.cities];
  for(const c of all){
    const pin = svg('g',{class:'pin'+(c.ref?' ref':''),role:'button',tabindex:'0','aria-label':c.n});
    pin.append(svg('title',{},c.n),svg('circle',{class:'halo',r:10}),svg('circle',{class:'dot',r:5.4}),svg('text',{x:12,y:-10},c.n));
    $('#city-pins').append(pin);
    const click=()=>showPlace(c.id,false);
    pin.addEventListener('click',click);
    pin.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();click();}});
    markers.push({c,pin,label:pin.querySelector('text')});
  }
  const indexFor = i => i===0?'Rio inteiro':chapters[i].name;
  function targetCamera(b){
    const [x0,y1]=world([b[0],b[1]]), [x1,y0]=world([b[2],b[3]]);
    const scale=Math.min(780/(x1-x0),620/(y1-y0));
    return {s:scale,x:450-(x0+x1)/2*scale,y:350-(y0+y1)/2*scale};
  }
  function paint(c){
    camera=c;
    $('#geo').setAttribute('transform','translate('+c.x+' '+c.y+') scale('+c.s+')');
    for(const {c:place,pin,label} of markers){
      const [gx,gy]=world(place.p),x=gx*c.s+c.x,y=gy*c.s+c.y;
      pin.setAttribute('transform','translate('+x+' '+y+')');
      const on=x>12&&x<888&&y>15&&y<691;
      pin.style.display=on?'':'none';
      const left=x>665||['cruzeiro','eirunepe','nascente'].includes(place.id);
      label.setAttribute('text-anchor',left?'end':'start');
      label.setAttribute('x',left?-12:12);
      label.setAttribute('y',place.id==='rodrigues'?23:-10);
    }
    for(const o of regions){const [x,y]=world(o.p);o.el.setAttribute('x',x*c.s+c.x);o.el.setAttribute('y',y*c.s+c.y);}
    const raw=110/c.s;const options=[5,10,20,25,50,100,150,200];const km=options.reduce((a,b)=>Math.abs(a-raw)<Math.abs(b-raw)?a:b);
    const width=Math.round(km/110.7*100*c.s);
    $('#scale path').setAttribute('d','M0 -6v6h'+width+'v-6');$('#scale text').textContent=km+' km';
  }
  function pan(bounds, animate=true){
    cancelAnimationFrame(frame);
    const dest=targetCamera(bounds),start={...camera};
    if(!animate||noMotion.matches){paint(dest);return;}
    let initial=0;
    const tick=now=>{
      if(!initial)initial=now;
      const t=Math.min(1,(now-initial)/630),p=t*t*(3-2*t);
      paint({s:start.s+(dest.s-start.s)*p,x:start.x+(dest.x-start.x)*p,y:start.y+(dest.y-start.y)*p});
      if(t<1)frame=requestAnimationFrame(tick);
    };
    frame=requestAnimationFrame(tick);
  }
  function clearPlace(){picked=null;$('#place-info').hidden=true;for(const m of markers)m.pin.classList.remove('selected');}
  function setView(i, animate=true){
    const shown=overview?0:i;
    const chapter=chapters[shown];
    $('#map-title').textContent=indexFor(shown);
    $('#overview').setAttribute('aria-pressed',overview?'true':'false');
    $('#overview').textContent=overview?'Voltar ao trecho':'Ver rio inteiro';
    $$('.chapter-nav a').forEach((a,idx)=>a.setAttribute('aria-current',idx===i-1?'true':'false'));
    paths.forEach((p,idx)=>{p.classList.toggle('lit',shown===0||idx===shown-1);p.classList.toggle('major',idx===shown-1);});
    for(const {c,pin} of markers){
      pin.classList.toggle('active',shown!==0&&shown===c.chapter);
      pin.classList.toggle('label',chapter.labels.includes(c.id)||(c.end&&(shown===0||shown===c.chapter))||c.id===picked);
    }
    pan(chapter.bounds,animate);
  }
  const steps = $$('.step');
  let scrollFrame=0, pending=null;
  function readScroll() {
    if(pending&&performance.now()<pending.until){active=pending.chapter;return;}
    pending=null;
    const marker=innerHeight*(narrow.matches?.77:.52);
    let next=0;
    for(const step of steps){if(step.getBoundingClientRect().top<marker)next=Number(step.dataset.step);}
    if(active!==next){active=next;clearPlace();setView(active);}
  }
  addEventListener('scroll',()=>{cancelAnimationFrame(scrollFrame);scrollFrame=requestAnimationFrame(readScroll);},{passive:true});
  addEventListener('resize',()=>{readScroll();});
  $('#overview').addEventListener('click',()=>{overview=!overview;clearPlace();setView(active);});
  $('#close-place').addEventListener('click',clearPlace);
  function showPlace(id,jump){
    const found=all.find(c=>c.id===id);
    if(!found)return;
    if(jump){
      overview=false;active=found.chapter;
      pending={chapter:active,until:performance.now()+2200};
      document.getElementById(chapters[active].id).scrollIntoView({behavior:'instant',block:'start'});
      history.replaceState(null,'','#'+chapters[active].id);
      setView(active);
      $('#overview').focus({preventScroll:true});
    }
    picked=id;
    $('#place-type').textContent=found.end?'Marco da rota':stateName(found)+(found.ref?' · referência':'');
    $('#place-name').textContent=found.n;
    $('#place-text').textContent=info[id]??(id==='nascente'?'Ponto mais a montante do eixo cartografado, nas terras altas peruanas.':'O encontro do canal principal do Juruá com o Solimões.');
    $('#place-link').href=found.end?'#fontes':'#cidade-'+id;
    $('#place-link').textContent=found.end?'Como o mapa foi feito':'Ver na lista';
    $('#place-info').hidden=false;
    for(const m of markers)m.pin.classList.toggle('selected',m.c.id===id);
  }
  for(const c of data.cities){
    const row=document.createElement('div');
    row.className='place-row';
    row.id='cidade-'+c.id;
    const pos=document.createElement('span');pos.textContent=c.id==='fonte-boa'?'Referência':displayKm(c);
    const title=document.createElement('h3');title.textContent=c.n+' · '+c.uf;
    const body=document.createElement('p');body.textContent=info[c.id];
    const btn=document.createElement('button');btn.type='button';btn.textContent='No mapa';btn.setAttribute('aria-label','Ver '+c.n+' no mapa');
    btn.addEventListener('click',()=>showPlace(c.id,true));
    row.append(pos,title,body,btn);$('#places').append(row);
  }
  $$('.chapter-nav a').forEach((a,i)=>a.addEventListener('click',e=>{
    e.preventDefault();overview=false;active=i+1;clearPlace();
    document.getElementById(chapters[active].id).scrollIntoView({behavior:'instant',block:'start'});
    history.pushState(null,'','#'+chapters[active].id);
    setView(active);
  }));
  setView(0,false);requestAnimationFrame(readScroll);
})();
