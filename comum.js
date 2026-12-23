const sacs=n=>n==null?'sacolas não informadas':n+(n==1?' sacola':' sacolas'),$=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"'`]/g,c=>'&#'+c.charCodeAt(0)+';');
const COR=['#5b3a29','#b23a48','#00707f','#a35f00','#5b4b9a','#b23a48','#00707f'].concat(Array.from({length:194},(_,i)=>['#1f4e9c','#8a2f7a','#5f5b12','#9c4a1a','#34566b','#6b2f2f'][i%6]));
const hm=m=>String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(Math.round(m)%60).padStart(2,'0');
const FUSO='America/Recife',hora=t=>t?new Date(t).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',timeZone:FUSO}):'';
const horaS=t=>t?new Date(t).toLocaleTimeString('pt-BR',{timeZone:FUSO}):'',minu=t=>{const[a,b]=hora(t).split(':').map(Number);return a*60+b};
const diaBR=d=>d?d.split('-').reverse().slice(0,2).join('/'):'';
let tT;function toast(t,ms){const e=$('toast');e.textContent=t;e.hidden=false;try{e.popover='manual';e.matches(':popover-open')&&e.hidePopover();e.showPopover()}catch(x){}clearTimeout(tT);tT=setTimeout(()=>e.hidden=true,ms||4500)}
const ERR={link_invalido:'Este link não vale mais. Peça um novo à padaria.',numero_errado:'Este número não é deste cliente. Confira a sacola.',foto_obrigatoria:'Falta a foto.',saida_ja_saiu:'O entregador já saiu com essa saída.',dia_ja_comecou:'As entregas deste dia já começaram, não dá para importar por cima.',saida_invalida:'Esta saída já terminou ou não é de hoje.',parada_invalida:'Esta entrega mudou de entregador ou não é de hoje.',dados_incompletos:'Preencha número do pedido (4 ou mais dígitos), cliente e endereço.',ja_entregue:'Este pedido já foi entregue.',rota_mudou:'A rota mudou enquanto você escolhia. Calcule de novo.',nao_da_para_desfazer:'Não dá mais para desfazer: alguém já saiu ou a rota mudou depois.',tel_invalido:'Digite o celular com DDD, só números.',rota_vazia:'Escolha pelo menos um pedido (e no máximo 15).',pedido_repetido:'Já existe um pedido com esse número neste dia.',horario_invalido:'Confira o horário.'};
const msgErro=e=>ERR[e.message]||(e.rede?'Sem internet agora.':'Não deu certo: '+e.message);
// as chamadas do entregador podem ser repetidas sem risco (o banco ignora reenvio), então uma queda de conexão ganha nova tentativa na hora
async function rpc(f,a){try{return await rpc1(f,a)}catch(e){if(!e.rede||!f.startsWith('ent_')||!navigator.onLine)throw e;await new Promise(r=>setTimeout(r,1500));return rpc1(f,a)}}
async function rpc1(f,a){let r;const lim=new AbortController(),tm=setTimeout(()=>lim.abort(),40000);try{const h={'content-type':'application/json',apikey:CFG.key};if(CFG.key.startsWith('ey'))h.authorization='Bearer '+CFG.key;
  r=await fetch(CFG.url+'/rest/v1/rpc/'+f,{method:'POST',headers:h,body:JSON.stringify(a),signal:lim.signal})}catch(e){clearTimeout(tm);const x=new Error('rede');x.rede=true;throw x}
 let t;try{t=await r.text()}catch(e){const x=new Error('rede');x.rede=true;throw x}finally{clearTimeout(tm)}let j=null;try{j=t?JSON.parse(t):null}catch(e){}
 if(!r.ok){const x=new Error(j?.message||'erro '+r.status);x.rede=r.status>=500||r.status==429;throw x}return j}
const linkZap=(tel,t)=>'https://wa.me/55'+tel+'?text='+encodeURIComponent(t),linkTel=tel=>'tel:+55'+tel,telBR=t=>t?`(${t.slice(0,2)}) ${t.slice(2,-4)}-${t.slice(-4)}`:'',nome1=n=>{const x=String(n||'').trim().split(/\s+/)[0]||'';return x.charAt(0).toUpperCase()+x.slice(1).toLowerCase()};
const fim=s=>s.status!='pendente';
// previsão de horário de cada parada, a partir do plano e do que já aconteceu
function prever(saidas,cfg,ehHoje){const c=cfg||{inicio:840,parada:8,recarga:10},ag=ehHoje?minu(new Date()):-1,ant={},turno=saidas.some(v=>v.sp!=null);
 [...saidas].sort((a,b)=>a.e-b.e||!a.saiu-!b.saiu||(a.saiu&&b.saiu?new Date(a.saiu)-new Date(b.saiu):a.j-b.j)).forEach(v=>{const st=v.st.filter(s=>s.status!='cancelada');
  if(!st.length){v.dep=v.ret=ant[v.e]??c.inicio;return}
  let t=Math.max(ant[v.e]==null?-1e9:ant[v.e]+c.recarga,turno?v.sp??-1e9:(st[0].de==840?c.inicio:st[0].de)-st[0].lg);if(t<0)t=c.inicio;if(v.saiu)t=minu(v.saiu);else{if(ag>t)t=ag;st.forEach(s=>{if(s.pronto>t)t=s.pronto})}v.dep=t;v.nx=null;
  st.forEach((s,i)=>{if(fim(s)){s.eta=t=minu(s.feito)}else{t+=+s.lg;if(!v.saiu&&!turno)t=Math.max(t,s.de==840?c.inicio:s.de);else if(!v.nx){v.nx=s;if(ag>t)t=ag}s.eta=t;t+=st[i+1]?.junto?0:c.parada}
   s.atraso=Math.max(0,Math.round(s.eta-s.ate));s.cedo=turno&&!fim(s)&&s.de-s.eta>5?Math.round(s.de-s.eta):0});
  t+=+v.vb;if(v.voltou)t=minu(v.voltou);v.ret=t;ant[v.e]=t})}
const endereco=s=>s.end||`${s.rua}${s.bai?' - '+s.bai:''}, Recife - PE`;
const linkMaps=s=>'https://www.google.com/maps/dir/?api=1&travelmode=two-wheeler&destination='+encodeURIComponent(endereco(s));
const linkWaze=s=>s.lat!=null?`https://waze.com/ul?ll=${s.lat},${s.lng}&navigate=yes`:'https://waze.com/ul?navigate=yes&q='+encodeURIComponent(endereco(s));
// rota completa da saída: antes de sair mostra a partir da loja; na rua, só o que falta, a partir de onde o entregador está
const linkRota=(v,pd)=>{const u=new URLSearchParams({api:1,travelmode:'two-wheeler'}),tudo=pd.length==v.st.filter(s=>s.status!='cancelada').length;if(!v.saiu)u.set('origin','Rua Santo Elias, 261 - Espinheiro, Recife - PE');
 if(tudo&&v.maps){new URL(v.maps).searchParams.forEach((x,k)=>{if(k=='destination'||k=='waypoints')u.set(k,x)})}
 else{const e=[];pd.forEach(s=>{const x=endereco(s);if(!e.includes(x))e.push(x)});u.set('destination',e.pop());if(e.length)u.set('waypoints',e.join('|'))}
 return 'https://www.google.com/maps/dir/?'+u};
const livre=s=>s.de==0&&s.ate==1440; // dia montado só pela eficiência do trajeto, sem horário combinado
const dur=m=>m<60?m+' min':Math.floor(m/60)+'h'+(m%60?String(m%60).padStart(2,'0'):'');
function iniciar(){const m=location.hash.match(/^#([ep])=([\w-]{8,})$/);
 if(!m){$('app').innerHTML='<div class="ent"><header><h1>Entregas Pacha Mama</h1></header><div class="card"><h2>Abra pelo seu link</h2><p>Use o link completo que a padaria enviou no WhatsApp.</p></div></div>';return}
 m[1]=='e'?Entregador(m[2]):Painel(m[2])}
addEventListener('hashchange',()=>location.reload());
