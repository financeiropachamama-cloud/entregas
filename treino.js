// Treino da equipe: a mesma tela do entregador com 3 pedidos inventados. Tudo fica só no aparelho; nada vai para o banco.
if(location.hash=='#treino'){
 const K='ent-treino-estado',hoje=()=>new Date().toLocaleDateString('sv-SE',{timeZone:FUSO}),pausa=ms=>new Promise(r=>setTimeout(r,ms));
 const p=(id,k,cli,rua,comp,bai,ref,sac,nota,lat,lng,lg,end)=>({id,k,cli,rua,comp,bai,ref,sac,nota,lat,lng,lg,end,it:'',de:0,ate:1440,junto:false,pronto:null,status:'pendente',chegou:null,feito:null,quem:null,recebedor:null,motivo:null});
 const novo=()=>({dia:hoje(),saidas:[{id:1,e:1,j:1,n:'Encruzilhada, Jaqueira e Derby',vb:9,km:null,maps:null,sp:minu(new Date()),saiu:null,voltou:null,path:null,st:[
  p(11,'9001','Maria Treino','Mercado da Encruzilhada','Box 10','Encruzilhada','Entrada principal',2,'',-8.0377,-34.8916,6,'Mercado da Encruzilhada, Recife - PE'),
  p(12,'9002','João Exemplo','Parque da Jaqueira','Portão da Rua do Futuro','Jaqueira','Perto da pista de caminhada',1,'Exemplo de aviso: pode deixar na portaria',-8.0374,-34.9056,8,'Parque da Jaqueira, Recife - PE'),
  p(13,'9003','Ana Teste','Praça do Derby','Apto 301','Derby','Em frente ao ponto de ônibus',3,'',-8.0566,-34.8990,9,'Praça do Derby, Recife - PE')]}]});
 let E=null;try{E=JSON.parse(localStorage.getItem(K))}catch(e){}
 const limpar=()=>{try{Object.keys(localStorage).filter(k=>k.startsWith('ent-treino')).forEach(k=>localStorage.removeItem(k))}catch(e){}};
 if(!E||E.dia!=hoje()){limpar();E=novo()}
 const salvar=()=>{try{localStorage.setItem(K,JSON.stringify(E))}catch(e){}};salvar();
 // responde no lugar do banco
 rpc=async(f,a)=>{await pausa(150);const v=E.saidas[0],s=v.st.find(s=>s.id==a.p_id);
  if(f=='ent_rota')return JSON.parse(JSON.stringify({nome:'Treino',hoje:hoje(),dia:E.dia,cfg:{dia:E.dia,inicio:840,parada:8,recarga:10},saidas:E.saidas}));
  if(f=='ent_saida')v[a.p_acao]=v[a.p_acao]||a.p_em;
  if(f=='ent_chegou'&&s)s.chegou=s.chegou||a.p_em;
  if(f=='ent_concluir'&&s)Object.assign(s,{status:a.p_status,feito:a.p_em,chegou:s.chegou||a.p_em,quem:a.p_quem,recebedor:a.p_recebedor,motivo:a.p_motivo});
  salvar();return true};
 iniciar=()=>{const b=document.createElement('div');b.style.cssText='position:sticky;top:0;z-index:20;background:#ffe08a;color:#4a3200;padding:10px 14px;display:flex;gap:12px;align-items:center;justify-content:space-between;font-size:15px';
  b.innerHTML='<span><b>TREINO.</b> Pedidos inventados. Nada é enviado à padaria.</span><button id="retreino" style="min-height:40px;padding:6px 12px;font-size:14px;flex:none">Recomeçar</button>';document.body.prepend(b);
  b.querySelector('button').onclick=()=>{limpar();location.reload()};document.title='Treino de entregas';Entregador('treino')};
}

// Teste com uma saída real (#teste=CÓDIGO DO ENTREGADOR): lê a 1ª saída uma vez e simula o resto só no aparelho. Não grava no banco e não fala com clientes.
const TESTE=location.hash.match(/^#teste=([\w-]{8,})$/);
if(TESTE){
 const K='ent-teste-estado',banco=rpc,hoje=()=>new Date().toLocaleDateString('sv-SE',{timeZone:FUSO}),pausa=ms=>new Promise(r=>setTimeout(r,ms));let E=null;
 try{E=JSON.parse(localStorage.getItem(K));if(E&&(E.dia!=hoje()||E.t!=TESTE[1]))E=null}catch(e){E=null}
 const limpar=()=>{try{Object.keys(localStorage).filter(k=>k.startsWith('ent-teste')).forEach(k=>localStorage.removeItem(k))}catch(e){}},salvar=()=>{try{localStorage.setItem(K,JSON.stringify(E))}catch(e){}};
 if(!E)limpar();
 const montar=async()=>{const D=await banco('ent_rota',{p_t:TESTE[1]}),v=D.saidas.find(v=>!v.saiu&&v.st.some(s=>s.status=='pendente'))||D.saidas[0];if(!v)throw new Error('Este entregador não tem saída para testar.');
  v.saiu=v.voltou=null;v.sp=minu(new Date());v.st=v.st.filter(s=>s.status!='cancelada').map(s=>({...s,status:'pendente',chegou:null,feito:null,quem:null,recebedor:null,motivo:null,pronto:null,tel:'00000000000'}));E={dia:hoje(),t:TESTE[1],de:D.dia,nome:D.nome,cfg:D.cfg,saidas:[v]};salvar()};
 rpc=async(f,a)=>{if(!E)await montar();else await pausa(150);const v=E.saidas[0],s=v.st.find(s=>s.id==a.p_id);
  if(f=='ent_rota')return JSON.parse(JSON.stringify({nome:E.nome,hoje:hoje(),dia:E.dia,cfg:E.cfg,saidas:E.saidas}));
  if(f=='ent_saida')v[a.p_acao]=v[a.p_acao]||a.p_em;
  if(f=='ent_chegou'&&s)s.chegou=s.chegou||a.p_em;
  if(f=='ent_concluir'&&s)Object.assign(s,{status:a.p_status,feito:a.p_em,chegou:s.chegou||a.p_em,quem:a.p_quem,recebedor:a.p_recebedor,motivo:a.p_motivo});
  salvar();return true};
 document.addEventListener('click',e=>{const l=e.target.closest('a[href^="tel:"],a[href*="wa.me/"]');if(!l)return;e.preventDefault();e.stopPropagation();toast(l.href.startsWith('tel:')?'Só teste: no dia, este botão liga para o cliente.':'Só teste: no dia, abre o WhatsApp do cliente com esta mensagem: “'+new URL(l.href).searchParams.get('text')+'”',9000)},true);
 iniciar=()=>{const b=document.createElement('div');b.style.cssText='position:sticky;top:0;z-index:20;background:#ffe08a;color:#4a3200;padding:10px 14px;display:flex;gap:12px;align-items:center;justify-content:space-between;font-size:15px';
  b.innerHTML='<span><b>TESTE.</b> Pedidos reais, mas nada é gravado e nenhum cliente é chamado.</span><button id="retreino" style="min-height:40px;padding:6px 12px;font-size:14px;flex:none">Recomeçar</button>';document.body.prepend(b);
  b.querySelector('button').onclick=()=>{limpar();location.reload()};document.title='Teste de entregas';Entregador('teste-saida')};
}
