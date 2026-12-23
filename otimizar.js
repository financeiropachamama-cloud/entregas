// Encaixa pedidos que não ficaram prontos na melhor saída e refaz as rotas que ainda não começaram.
// D: dados do painel, já com a previsão calculada. o: {ids, pronto, max, livres}
//  pronto: minuto do dia em que os pedidos marcados ficam prontos; livres: os outros pedidos já estão prontos e podem sair mais cedo
function otimizar(D,o){
 const c=D.cfg,tm=c.tempos||{},tu=c.turnos||{},LJ={lat:-8.04451,lng:-34.8939},fora=new Set(o.ids.map(Number)),ag=D.dia==D.hoje?minu(new Date()):-1,FOLGA=20;
 const km=(a,b)=>{const r=Math.PI/180,s=Math.sin((b.lat-a.lat)*r/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin((b.lng-a.lng)*r/2)**2;return 12742*Math.asin(Math.sqrt(s))};
 // minutos de moto: o que foi medido no Google Maps vale mais; o resto é estimado pela distância (erro médio de 1,2 min em 145 trajetos)
 const tempo=(a,b)=>{const m=tm[(a.k||'L')+'>'+(b.k||'L')];if(m!=null)return m;if(a.lat==null||b.lat==null)return 12;const d=km(a,b);return d<.03?0:Math.max(1,Math.round(.99*d+4.94*Math.sqrt(d)))};
 // saídas que já estão na rua: tira delas o que ficou na padaria e refaz a previsão de volta
 const rua=D.saidas.filter(v=>v.saiu).map(v=>({...v,st:v.st.filter(s=>s.status!='cancelada'&&!fora.has(s.id)).map(s=>({...s}))})),ajuste=[];
 rua.forEach(v=>{if(!D.saidas.find(x=>x.id==v.id).st.some(s=>fora.has(s.id)&&s.status=='pendente'))return;let p=LJ;v.st.forEach(s=>{if(!s.junto||p==LJ){s.lg=tempo(p,s);s.junto=false}p=s});v.vb=p==LJ?0:tempo(p,LJ);ajuste.push({id:v.id,vb:v.vb,st:v.st.map(s=>[s.id,s.lg,s.junto])})});
 prever(rua,c,D.dia==D.hoje);
 const parado=D.saidas.filter(v=>!v.saiu&&v.st.some(s=>s.status=='pendente')).sort((a,b)=>a.e-b.e||a.j-b.j);
 // unidades: um pedido, ou pedidos do mesmo cliente que vão juntos
 const U=[];const novo=(s,v)=>{const f=fora.has(s.id);U.push({st:[s],f,o:f&&(!v||v.saiu)?-1:parado.indexOf(v),pr:f?o.pronto:s.pronto??-1,im:f||o.livres?-1:v.sp??v.dep-FOLGA})};
 parado.forEach(v=>{let ant=null;v.st.forEach(s=>{const f=fora.has(s.id);if(s.status!='pendente'&&!f){return}if(s.junto&&ant&&ant.f==f)ant.st.push(s);else{novo(s,v);ant=U[U.length-1]}})});
 D.saidas.forEach(v=>{if(v.saiu)v.st.forEach(s=>{if(fora.has(s.id)&&s.status!='entregue')novo(s,v)})});
 const n=U.length+1,M=new Float64Array(n*n),no=i=>i?U[i-1]:null,ult=u=>u.st[u.st.length-1];
 for(let a=0;a<n;a++)for(let b=0;b<n;b++)if(a!=b)M[a*n+b]=tempo(a?ult(no(a)):LJ,b?no(b).st[0]:LJ);
 const de=U.map(u=>u.st[0].de),ate=U.map(u=>u.st[0].ate),sem=U.map(u=>livre(u.st[0])),es=[...new Set(D.saidas.map(v=>v.e))].sort((a,b)=>a-b),ini={},fimT={};
 es.forEach(e=>{const r=rua.filter(v=>v.e==e&&v.st.length).map(v=>v.ret),sp=D.saidas.filter(v=>v.e==e&&v.sp!=null).map(v=>v.sp);const b=tu[e]?.[0]??(sp.length?Math.min(...sp):c.inicio-10);ini[e]=Math.max(r.length?Math.max(...r)+c.recarga:b,ag);fimT[e]=tu[e]?.[1]??null});
 // custo de um entregador: minutos na rua, atrasos, passar do turno e quanto a rota muda. det devolve os horários
 function custo(e,T,det){let t=ini[e],q=0,pri=true;for(const v of T){if(!v.u.length)continue;if(!pri)t+=c.recarga;pri=false;let d=t,pm=t,np=0;for(const i of v.u){const u=U[i-1];if(u.pr>pm)pm=u.pr;d=Math.max(d,u.pr,u.im);np+=u.st.length;if(!u.f&&u.o!=v.o)q+=3}
   q+=.15*(d-t)+5;if(np>o.max)q+=1000*(np-o.max);
   let x=0,z=d;const L=[];for(const i of v.u){const l=M[x*n+i];z+=l;q+=l;if(!sem[i-1]){const a=z-ate[i-1],b=de[i-1]-z;if(a>5)q+=25+a;else if(b>5)q+=4+.02*b}if(det)L.push({i,l,z});z+=c.parada;x=i}
   const l=M[x*n];z+=l;q+=l;if(det)det.push({o:v.o,dep:d,sp:d>pm+.5?Math.round(d):null,L,vb:l,ret:z});t=z}
  if(!pri&&fimT[e]!=null&&t>fimT[e])q+=1.2*(t-fimT[e])+(t-fimT[e]>15?10:0);return q}
 const total=P=>es.reduce((s,e)=>s+custo(e,P[e]),0),copia=P=>Object.fromEntries(es.map(e=>[e,P[e].map(v=>({o:v.o,u:[...v.u]}))]));
 const base={};es.forEach(e=>base[e]=[]);parado.forEach((v,k)=>base[v.e].push({o:k,u:U.map((u,i)=>i+1).filter(i=>U[i-1].o==k&&!U[i-1].f)}));
 // melhora só a ordem das saídas e das paradas de um entregador, sem trocar pedidos de saída
 function polir(e,T,so){let q=custo(e,T),ok=true;while(ok){ok=false;for(let i=0;i<T.length;i++)for(let j=0;j<T.length;j++)if(i!=j){const [v]=T.splice(i,1);T.splice(j,0,v);const x=custo(e,T);if(x<q-.01){q=x;ok=true}else{T.splice(j,1);T.splice(i,0,v)}}
   for(const v of T)if(!so||so.has(v.o))for(let i=0;i<v.u.length;i++)for(let j=0;j<v.u.length;j++)if(i!=j){const [a]=v.u.splice(i,1);v.u.splice(j,0,a);const x=custo(e,T);if(x<q-.01){q=x;ok=true}else{v.u.splice(j,1);v.u.splice(i,0,a)}}}return q}
 // melhor encaixe dos pedidos marcados, um de cada vez, mexendo o mínimo no resto. so: limita a um entregador; na: mantém na mesma saída
 function encaixar(so,na){let P=copia(base);const orig=new Set(U.filter(u=>u.f).map(u=>u.o));es.forEach(e=>polir(e,P[e],orig));
  for(const f of U.map((u,i)=>i+1).filter(i=>U[i-1].f).sort((a,b)=>U[a-1].pr-U[b-1].pr)){let m=null;
   for(const e of es){if(so!=null&&e!=so)continue;const q0=custo(e,P[e]);for(let k=0;k<=P[e].length;k++){const nova=k==P[e].length;if(na&&(nova||P[e][k].o!=U[f-1].o))continue;
     const T=P[e].map(v=>({o:v.o,u:[...v.u]}));if(nova)T.push({o:-2-f,u:[f]});else T[k].u.push(f);const q=polir(e,T,new Set([nova?-2-f:T[k].o,...orig]))-q0;if(!m||q<m.q)m={q,e,T}}}
   if(!m)return null;P[m.e]=m.T}
  return{P,q:total(P)}}
 // troca manual: a pessoa escolheu a saída; só procura a melhor posição dentro dela
 function naSaida(id){const k=parado.findIndex(v=>v.id==id);if(k<0)return null;const e=parado[k].e,P=copia(base),v=P[e].find(v=>v.o==k);for(const f of U.map((u,i)=>i+1).filter(i=>U[i-1].f)){let m=null;for(let j=0;j<=v.u.length;j++){v.u.splice(j,0,f);const q=custo(e,P[e]);if(!m||q<m.q)m={q,j};v.u.splice(j,1)}v.u.splice(m.j,0,f)}return{P,q:total(P)}}
 // busca mais ampla: pode trocar pedidos entre saídas e entregadores
 function refazer(P0){let P=copia(P0),s=7;const R=()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296},ri=k=>Math.floor(R()*k);
  let best=copia(P),qb=total(P);const N=70000;for(let volta=0;volta<3;volta++){P=copia(best);es.forEach(e=>{if(!P[e].some(v=>!v.u.length))P[e].push({o:-50-e,u:[]})});const C={};es.forEach(e=>C[e]=custo(e,P[e]));let q=es.reduce((a,e)=>a+C[e],0);
   for(let k=0;k<N;k++){const h=22*Math.pow(.02,k/N),e1=es[ri(es.length)],e2=R()<.5?e1:es[ri(es.length)],a=P[e1],b=P[e2];if(!a.length)continue;const x=ri(a.length),y=b.length?ri(b.length):0,A=a[x],B=b[y];let volt;const m=R();
    if(m<.5){if(!A.u.length||!B)continue;const i=ri(A.u.length),j=ri(B.u.length+(A==B?0:1)),[w]=A.u.splice(i,1);B.u.splice(j,0,w);volt=()=>{B.u.splice(j,1);A.u.splice(i,0,w)}}
    else if(m<.8){if(!B||!A.u.length||!B.u.length)continue;const i=ri(A.u.length),j=ri(B.u.length);[A.u[i],B.u[j]]=[B.u[j],A.u[i]];volt=()=>{[A.u[i],B.u[j]]=[B.u[j],A.u[i]]}}
    else if(m<.9){A.u.reverse();volt=()=>A.u.reverse()}
    else{const j=ri(b.length+(a==b?0:1)),[w]=a.splice(x,1);b.splice(j,0,w);volt=()=>{b.splice(j,1);a.splice(x,0,w)}}
    const n1=custo(e1,a),n2=e1==e2?0:custo(e2,b),dq=n1+n2-C[e1]-(e1==e2?0:C[e2]);if(dq<=0||R()<Math.exp(-dq/h)){C[e1]=n1;if(e1!=e2)C[e2]=n2;q+=dq;if(q<qb-.01){qb=q;best=copia(P)}}else volt()}}
  // cada saída nova herda o nome da saída antiga com mais pedidos em comum
  es.forEach(e=>best[e]=best[e].filter(v=>v.u.length));const par=[];es.forEach(e=>best[e].forEach(v=>{v.o=-9;parado.forEach((p,k)=>{const n=v.u.filter(i=>U[i-1].o==k).length;if(n)par.push({n:n+(p.e==e?.5:0),v,k})})}));
  const us=new Set();par.sort((a,b)=>b.n-a.n).forEach(x=>{if(x.v.o==-9&&!us.has(x.k)){x.v.o=x.k;us.add(x.k)}});
  es.forEach(e=>{polir(e,best[e]);
   // se a saída ficou com os mesmos pedidos e o ganho é pequeno, mantém a ordem que a equipe já conhece
   best[e].forEach(v=>{const b=v.o>=0&&base[parado[v.o].e].find(x=>x.o==v.o);if(!b||b.u.length!=v.u.length||!b.u.every(i=>v.u.includes(i)))return;const q=custo(e,best[e]),u=v.u;v.u=[...b.u];if(custo(e,best[e])>q+4)v.u=u})});return{P:best,q:total(best)}}
 // resultado pronto para mostrar e gravar
 const nomeS=st=>{const b=[...new Set(st.map(s=>s.bai).filter(Boolean))].slice(0,3);return b.length>1?b.slice(0,-1).join(', ')+' e '+b[b.length-1]:b[0]||'Saída'};
 function montar(x,tipo){const out=[];let min=0,atr=0;const volta={};es.forEach(e=>{const det=[];custo(e,x.P[e],det);const ja=rua.filter(v=>v.e==e).length;det.forEach((v,k)=>{const st=[];v.L.forEach(p=>U[p.i-1].st.forEach((s,w)=>{const z=Math.round(p.z);st.push({id:s.id,k:s.k,cli:s.cli,bai:s.bai,rua:s.rua,end:s.end,f:U[p.i-1].f,lg:w?0:p.l,junto:w>0,eta:p.z,atraso:livre(s)?0:Math.max(0,z-s.ate)})}));const or=v.o>=0?parado[v.o]:null,mesma=or&&or.st.filter(s=>s.status=='pendente').map(s=>s.id).sort().join()==st.map(s=>s.id).sort().join();
    min+=v.vb+st.reduce((a,s)=>a+s.lg,0);atr+=st.filter(s=>s.atraso).length;out.push({id:or?.id??null,e,j:ja+k+1,era:or?{e:or.e,j:or.j,n:or.n}:null,n:mesma?or.n:nomeS(st),dep:v.dep,sp:v.sp,vb:v.vb,ret:v.ret,st});volta[e]=v.ret})});
  return{tipo,q:x.q,saidas:out,min:Math.round(min),atrasos:atr,volta,ch:out.map(v=>v.e+':'+(v.id||'n')+':'+v.st.map(s=>s.id)).join('|')}}
 const m=o.alvo?naSaida(o.alvo):null;if(o.alvo)return{op:m?[montar(m,'manual')]:[],ajuste};
 const a=encaixar(),cabe=x=>es.every(e=>x.P[e].every(v=>v.u.reduce((n,i)=>n+U[i-1].st.length,0)<=Math.max(o.max,v.o>=0?parado[v.o].st.length:0))),L=[],bom=x=>x&&cabe(x)&&x.q<a.q+(x.so?600:200);if(cabe(a)){L.push(montar(a,'encaixe'));const r=refazer(a.P);if(r.q<a.q-10)L.push(montar(r,'refeita'))}
 es.forEach(e=>{const x=encaixar(e);if(x)x.so=1;if(bom(x))L.push(montar(x,'com'))});if(U.some(u=>u.f&&u.o>=0)){const x=encaixar(null,true);if(bom(x))L.push(montar(x,'esperar'))}
 const vis=new Set(),op=L.sort((x,y)=>x.q-y.q).filter(x=>!vis.has(x.ch)&&vis.add(x.ch)); const ed=x=>x.saidas.filter(v=>v.st.some(s=>s.f)).map(v=>v.e).join(),tres=[];for(const x of op)if(tres.length<2||tres.length<3&&!tres.some(y=>ed(y)==ed(x)))tres.push(x);op.splice(0,op.length,...tres);
 // como está hoje, para comparar
 const hoje={volta:{},min:0,atrasos:0};D.saidas.forEach(v=>{const st=v.st.filter(s=>s.status!='cancelada');if(!st.length)return;hoje.volta[v.e]=Math.max(hoje.volta[v.e]||0,v.ret);if(!v.saiu){hoje.min+=+v.vb+st.reduce((a,s)=>a+ +s.lg,0);hoje.atrasos+=st.filter(s=>s.atraso).length}});hoje.min=Math.round(hoje.min);
 return{op,hoje,ajuste,fimT,parado}}
// retrato das saídas que ainda não começaram: o banco só aceita a mudança se nada mudou no meio do caminho
const retrato=D=>D.saidas.filter(v=>!v.saiu&&v.st.some(s=>s.status=='pendente')).sort((a,b)=>a.e-b.e||a.j-b.j).map(v=>v.id+':'+v.st.filter(s=>s.status=='pendente').map(s=>s.id)).join('|');

const medidor=cfg=>{const tm=cfg?.tempos||{};return(a,b)=>{const m=tm[(a.k||'L')+'>'+(b.k||'L')];if(m!=null)return m;if(a.lat==null||b.lat==null)return 12;const r=Math.PI/180,s=Math.sin((b.lat-a.lat)*r/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin((b.lng-a.lng)*r/2)**2,d=12742*Math.asin(Math.sqrt(s));return d<.03?0:Math.max(1,Math.round(.99*d+4.94*Math.sqrt(d)))}};
// melhor ordem para uma lista de paradas saindo e voltando à padaria
function melhorOrdem(st,cfg,t0){const LJ={lat:-8.04451,lng:-34.8939},T=medidor(cfg),c=cfg?.parada||8,custo=l=>{let p=LJ,t=t0,q=0;for(const s of l){const g=T(p,s);t+=g;q+=g;if(!(s.de==0&&s.ate==1440)&&t>s.ate+5)q+=25+t-s.ate;t+=c;p=s}return q+T(p,LJ)};
 let l=[];for(const s of st){let m=null;for(let i=0;i<=l.length;i++){const x=[...l.slice(0,i),s,...l.slice(i)],q=custo(x);if(!m||q<m.q)m={q,x}}l=m.x}
 let q=custo(l),ok=true;while(ok){ok=false;for(let i=0;i<l.length;i++)for(let j=0;j<l.length;j++){if(i==j)continue;let x=[...l];const[a]=x.splice(i,1);x.splice(j,0,a);let y=custo(x);if(y<q-.01){l=x;q=y;ok=true;continue}if(i<j){x=[...l.slice(0,i),...l.slice(i,j+1).reverse(),...l.slice(j+1)];y=custo(x);if(y<q-.01){l=x;q=y;ok=true}}}}return l}
