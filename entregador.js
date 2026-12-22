function Entregador(T){
 const K='ent-'+T.slice(0,10),ler=(k,d)=>{try{return JSON.parse(localStorage.getItem(K+k))??d}catch(e){return d}},gravar=(k,v)=>{try{localStorage.setItem(K+k,JSON.stringify(v));return true}catch(e){return false}};
 let D=ler('d',null),fila=ler('f',[]),pos=null,gps='',tela='rota',alvo=null,F={},carga=ler('c',{}),on=true,enviando=false,ultPos=0;
 const app=$('app'),agora=()=>new Date().toISOString();
 // aplica no aparelho o que ainda não chegou ao servidor
 function aplicar(){if(!D)return;fila.forEach(q=>{const a=q.a;D.saidas.forEach(v=>{if(q.f=='ent_saida'&&v.id==a.p_id)v[a.p_acao]=v[a.p_acao]||a.p_em;v.st.forEach(s=>{if(s.id!=a.p_id||q.f=='ent_saida')return;if(q.f=='ent_chegou')s.chegou=s.chegou||a.p_em;if(q.f=='ent_concluir'){s.status=a.p_status;s.feito=a.p_em;s.chegou=s.chegou||a.p_em}})})})}
 async function buscar(){try{D=await rpc('ent_rota',{p_t:T});on=true;gravar('d',D);aplicar()}catch(e){if(e.rede)on=false;else if(e.message=='link_invalido'){app.innerHTML='<div class="ent"><header><h1>Entregas Pacha Mama</h1></header><div class="card"><h2>Link inválido</h2><p>Peça um novo link à padaria.</p></div></div>';D=null;return}}if(tela=='rota')ver()}
 function por(f,a){fila.push({f,a:{p_t:T,...a}});if(!gravar('f',fila))toast('Memória cheia: não feche esta página até enviar.');aplicar();enviar()}
 async function enviar(){if(enviando||!fila.length)return;enviando=true;
  while(fila.length){const q=fila[0];try{await rpc(q.f,q.a);on=true;fila.shift();gravar('f',fila)}catch(e){if(e.rede){on=false;break}fila.shift();gravar('f',fila);toast(msgErro(e));await new Promise(r=>setTimeout(r,300))}}
  enviando=false;if(!fila.length)await buscar();else if(tela=='rota')ver()}
 function vigiar(){if(!navigator.geolocation){gps='sem';return}navigator.geolocation.watchPosition(p=>{const antes=gps;gps='ok';pos={lat:p.coords.latitude,lng:p.coords.longitude,prec:p.coords.accuracy,t:Date.now()};if(antes!='ok'&&tela=='rota')ver();mandarPos()},e=>{gps=e.code==1?'negado':'fraco';if(tela=='rota')ver()},{enableHighAccuracy:true,maximumAge:5000,timeout:30000})}
 // só envia posição com uma saída em andamento
 function mandarPos(){if(!pos||!D||Date.now()-ultPos<15000||!D.saidas.some(v=>v.saiu&&!v.voltou))return;ultPos=Date.now();rpc('ent_pos',{p_t:T,p_lat:pos.lat,p_lng:pos.lng,p_prec:pos.prec}).catch(()=>{})}
 const posAgora=()=>new Promise(r=>{if(!navigator.geolocation||gps=='negado')return r(null);const ok=pos&&Date.now()-pos.t<20000;if(ok)return r(pos);const t=setTimeout(()=>r(pos&&Date.now()-pos.t<120000?pos:null),6000);navigator.geolocation.getCurrentPosition(p=>{clearTimeout(t);r({lat:p.coords.latitude,lng:p.coords.longitude,prec:p.coords.accuracy})},()=>{clearTimeout(t);r(pos&&Date.now()-pos.t<120000?pos:null)},{enableHighAccuracy:true,timeout:5500})});
 function topo(){const S=D.saidas.flatMap(v=>v.st).filter(s=>s.status!='cancelada'),n=S.filter(fim).length;
  return `<header style="--c:${COR[D.saidas[0]?.e||0]}"><div><h1>${esc(D.nome)}</h1><div class="m">${D.dia?diaBR(D.dia)+', ':''}${n} de ${S.length} feitas</div></div><div class="m" style="text-align:right">${on?'':'Sem internet<br>'}${fila.length?fila.length+' para enviar':on?'Tudo enviado':''}</div></header>
  ${gps=='negado'?'<div class="aviso"><b>Localização bloqueada.</b> Libere a localização deste site no navegador e abra o link de novo.</div>':''}`}
 function ver(){if(!D)return app.innerHTML='<div class="ent"><header><h1>Entregas Pacha Mama</h1></header><div class="card"><h2>Sem internet</h2><p>Conecte e abra o link de novo.</p></div></div>';
  tela='rota';const cor=COR[D.saidas[0]?.e||0];let h=topo();
  if(!D.saidas.length)h+='<div class="card"><h2>Nenhuma entrega</h2><p>Quando a padaria montar sua rota, ela aparece aqui.</p></div>';
  else{prever(D.saidas,D.cfg,D.dia==D.hoje);const fut=D.dia!=D.hoje;
   if(fut)h+=`<div class="aviso"><b>Sua rota é para ${diaBR(D.dia)}.</b> Hoje dá para olhar. Os botões liberam no dia.</div>`;
   const v=D.saidas.find(v=>!v.voltou&&v.st.some(s=>s.status!='cancelada'));
   if(!v)h+='<div class="card"><h2>Rota concluída</h2><p>Obrigado! Todas as saídas de hoje terminaram.</p></div>';
   else if(!v.saiu){const st=v.st.filter(s=>s.status!='cancelada'),c=st.every(s=>carga[s.id]);
    h+=`<div class="card"><span class="tag">${v.j}ª saída, sair às ${hm(v.dep)}</span><h2>${esc(v.n)}</h2><p>Confira as ${st.length} sacolas e marque uma por uma:</p>${st.map((s,i)=>`<label class="chk"><input type="checkbox" data-carga="${s.id}" ${carga[s.id]?'checked':''}><span><b>${i+1}. ${esc(s.k)} ${esc(s.cli)}</b><br><span class="m">${esc(s.it)}</span></span></label>`).join('')}<button class="go gr cheio" id="sair" ${c&&!fut?'':'disabled'}>Saí da loja</button></div>`}
   else{const st=v.st.filter(s=>s.status!='cancelada'),pd=st.filter(s=>!fim(s)),s=pd.find(s=>s.id==alvo)||pd[0];
    if(!s)h+=`<div class="card"><h2>Volte para a loja</h2><p>Você terminou a ${v.j}ª saída.</p><button class="verde gr cheio" id="voltar">Cheguei na loja</button></div>`;
    else{h+=`<div class="card"><span class="tag">Parada ${st.indexOf(s)+1} de ${st.length}</span> <span class="tag ${s.atraso?'bad':''}">combinado ${hm(s.de)} às ${hm(s.ate)}</span><h2>${esc(s.cli)}</h2><p class="rua">${esc(s.rua)}</p><p>${esc(s.comp)}${s.comp?', ':''}${esc(s.bai)}</p><p class="m">${esc(s.ref)}</p><p class="m">${esc(s.it)}</p>${s.nota?`<div class="nota">${esc(s.nota)}</div>`:''}
     <div class="dois"><a class="a" target="_blank" rel="noopener" href="${esc(linkMaps(s))}">Google Maps</a><a class="a" target="_blank" rel="noopener" href="${esc(linkWaze(s))}">Waze</a></div>
     ${s.chegou?`<p class="m" style="margin-top:10px">Chegou às ${hora(s.chegou)}</p>`:`<button class="cheio" data-chegou="${s.id}">Cheguei no endereço</button>`}<button class="verde gr cheio" data-entregar="${s.id}">Entregar pedido</button><button class="cheio" data-prob="${s.id}">Não consegui entregar</button></div>`;
     if(pd.length>1)h+=`<div class="card"><b>Próximas desta saída</b>${pd.filter(x=>x!=s).map(x=>`<div class="fila"><span><b>${esc(x.cli)}</b><br><span class="m">${esc(x.rua)}, ${esc(x.bai)}</span></span><button data-ir="${x.id}">Ir agora</button></div>`).join('')}</div>`}}}
  app.innerHTML=`<div class="ent" style="--c:${cor}">${h}</div>`}
 const acha=id=>{for(const v of D.saidas)for(const s of v.st)if(s.id==id)return s};
 function telaEntregar(s){tela='form';F={s,quem:'',foto:null};window.scrollTo(0,0);
  app.innerHTML=`<div class="ent" style="--c:${COR[D.saidas[0].e]}"><header><h1>Confirmar entrega</h1><button id="cancela">Voltar</button></header><div class="card">
  <p>Pergunte: <b>“Qual o seu nome?”</b></p><h2>${esc(s.cli)}</h2>
  <div class="passo"><h3>1. Quem recebeu?</h3><div class="op"><button data-q="cliente">${esc(s.cli.split(' ')[0])}, nome confirmado</button><button data-q="portaria">Portaria</button><button data-q="outra">Outra pessoa</button></div><div id="rec" hidden style="margin-top:10px"><label for="recn">Nome de quem recebeu</label><input id="recn" autocomplete="off" maxlength="80"></div></div>
  <div class="passo"><h3><label for="num">2. Os 4 números do pedido</label></h3><p class="m">Veja na sacola e confirme com o cliente.</p><input id="num" inputmode="numeric" autocomplete="off" maxlength="4" placeholder="0000"><p id="numm" style="margin-top:6px"></p></div>
  <div class="passo"><h3>3. Foto do pedido na entrega</h3><label class="a go cheio gr" for="foto">Tirar foto</label><input id="foto" type="file" accept="image/*" capture="environment" style="position:absolute;opacity:0;width:1px;height:1px"><img id="prev" alt="Foto da entrega" hidden></div>
  <button class="verde gr cheio" id="conf" disabled>Marcar como entregue</button></div></div>`}
 function telaProb(s){tela='form';F={s,motivo:'',foto:null};app.innerHTML=`<div class="ent" style="--c:${COR[D.saidas[0].e]}"><header><h1>Não consegui entregar</h1><button id="cancela">Voltar</button></header><div class="card"><h2>${esc(s.cli)}</h2><p>Ligue para a padaria antes de sair do local.</p><div class="passo"><h3>O que aconteceu?</h3><div class="op">${['Ninguém atendeu','Endereço errado','Cliente recusou','Problema com o pedido','Outro motivo'].map(m=>`<button data-m="${m}">${m}</button>`).join('')}</div></div><div class="passo"><label class="a cheio" for="foto">Tirar foto (opcional)</label><input id="foto" type="file" accept="image/*" capture="environment" style="position:absolute;opacity:0;width:1px;height:1px"><img id="prev" alt="Foto" hidden></div><button class="go gr cheio" id="confp" disabled>Registrar</button></div></div>`}
 const numOk=()=>$('num')&&$('num').value===F.s.k.slice(-4);
 function valida(){if($('conf')){const v=$('num').value;$('numm').innerHTML=v.length<4?'':numOk()?'<span class="good">Pedido certo.</span>':'<span class="bad">Este número não é deste cliente. Confira a sacola.</span>';$('conf').disabled=!(F.quem&&numOk()&&F.foto&&(F.quem=='cliente'||$('recn').value.trim().length>1))}if($('confp'))$('confp').disabled=!F.motivo}
 async function tratarFoto(f){const u=URL.createObjectURL(f),im=new Image();await new Promise((r,e)=>{im.onload=r;im.onerror=()=>e(new Error('foto'));im.src=u});const z=Math.min(1,1100/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*z);c.height=Math.round(im.height*z);const x=c.getContext('2d');x.drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);
  const q=Math.round(c.width/26),l=[`Pedido ${F.s.k} - ${F.s.cli}`,new Date().toLocaleString('pt-BR',{timeZone:FUSO})+' - '+D.nome];x.fillStyle='#000a';x.fillRect(0,c.height-q*3.3,c.width,q*3.3);x.fillStyle='#fff';x.font=`bold ${q}px Arial`;l.forEach((t,i)=>x.fillText(t,q*.6,c.height-q*(1.95-i*1.3),c.width-q*1.2));
  let k=.62,d;do{d=c.toDataURL('image/jpeg',k);k-=.12}while(d.length>400000&&k>.2);return d}
 app.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||b.disabled||!D)return;const d=b.dataset;
  if(b.id=='sair'){const v=D.saidas.find(v=>!v.voltou&&!v.saiu&&v.st.some(s=>s.status!='cancelada'));por('ent_saida',{p_id:v.id,p_acao:'saiu',p_em:agora()});ver();ultPos=0;mandarPos()}
  else if(b.id=='voltar'){const v=D.saidas.find(v=>v.saiu&&!v.voltou);por('ent_saida',{p_id:v.id,p_acao:'voltou',p_em:agora()});alvo=null;ver()}
  else if(b.id=='cancela')ver();
  else if(d.chegou){por('ent_chegou',{p_id:+d.chegou,p_em:agora()});ver()}
  else if(d.ir){alvo=+d.ir;ver();window.scrollTo(0,0)}
  else if(d.entregar)telaEntregar(acha(d.entregar));else if(d.prob)telaProb(acha(d.prob));
  else if(d.q||d.m){if(d.q){F.quem=d.q;$('rec').hidden=d.q=='cliente'}else F.motivo=d.m;b.parentNode.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x==b));valida()}
  else if(b.id=='conf'||b.id=='confp'){const em=agora(),ent=b.id=='conf',s=F.s,dados={quem:F.quem||null,rec:ent&&F.quem!='cliente'?$('recn').value.trim():null,num:ent?$('num').value:null};b.disabled=true;b.textContent='Gravando…';const p=await posAgora();
   por('ent_concluir',{p_id:s.id,p_status:ent?'entregue':'problema',p_numero:dados.num,p_quem:dados.quem,p_recebedor:dados.rec,p_motivo:F.motivo||null,p_foto:F.foto,p_em:em,p_lat:p?.lat??null,p_lng:p?.lng??null,p_prec:p?.prec??null});alvo=null;ver();window.scrollTo(0,0);toast(ent?`Entregue às ${hora(em)}.`:'Registrado. Avise a padaria.')}});
 app.addEventListener('input',e=>{if(e.target.id=='num'){e.target.value=e.target.value.replace(/\D/g,'').slice(0,4);valida()}if(e.target.id=='recn')valida()});
 app.addEventListener('change',async e=>{if(e.target.dataset.carga){const i=e.target.dataset.carga;e.target.checked?carga[i]=1:delete carga[i];gravar('c',carga);ver()}
  if(e.target.id=='foto'&&e.target.files[0]){try{F.foto=await tratarFoto(e.target.files[0]);if($('prev')){$('prev').src=F.foto;$('prev').hidden=false}valida()}catch(x){toast('Não consegui ler a foto. Tente de novo.')}}});
 aplicar();if(D)ver();buscar().then(enviar);vigiar();setInterval(()=>{if(document.hidden)return;fila.length?enviar():tela=='rota'&&buscar();mandarPos()},20000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){ultPos=0;fila.length?enviar():buscar();mandarPos()}});addEventListener('online',enviar)}
