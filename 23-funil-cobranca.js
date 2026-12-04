// ============ FUNIL DE COBRANÇA (v5.100.10) ============
// Acompanha cada cliente que está devendo até resolver: cobrei, prometeu pagar, não encontrei, renegociei...
// Dados: state.funilCobranca = [{id, clienteId, etapa, entrouEm, proxData, agId, fechadoEm?,
//                                historico:[{data,hora,etapa,txt}]}]
//   etapa: acobrar | prometeu | naoencontrei | renegociado | resolvido
// Ligações (nada é duplicado):
//  • Prometeu pagar  → usa a promessa de pagamento que já existe (cliente.promessa) — aparece no calendário e no Meu dia.
//  • Não encontrei   → cria um agendamento de cobrança em state.agenda (campo fcId liga ao card) — aparece no Meu dia.
//  • Renegociado     → a renegociação (11c-promessa-reneg.js) move o card sozinha.
//  • Resolvido       → o card vai sozinho para cá quando o saldo do cliente zera.
//  • Cada tentativa vira uma linha em cliente.contatos (aparece na ficha do cliente).

const FC_ETAPAS=[
  {id:'acobrar',nome:'A cobrar',cor:'#C9A24B'},
  {id:'prometeu',nome:'Prometeu pagar',cor:'#7FA8D9'},
  {id:'naoencontrei',nome:'Não encontrei',cor:'#D98F6B'},
  {id:'renegociado',nome:'Renegociado',cor:'#B58DD9'},
  {id:'resolvido',nome:'Resolvido',cor:'#4CC38A'}
];

function fcLista(){ if(!Array.isArray(state.funilCobranca)) state.funilCobranca=[]; return state.funilCobranca; }
function fcProxId(){ return fcLista().reduce((m,k)=>Math.max(m,k.id||0),0)+1; }
function fcCliente(id){ return state.clientes.find(c=>c.id==id)||null; }
function fcCard(clienteId){ return fcLista().find(k=>k.clienteId==clienteId && k.etapa!=='resolvido')||null; }
function fcEtapa(id){ return FC_ETAPAS.find(e=>e.id===id)||FC_ETAPAS[0]; }
function fcHora(){ const d=new Date(); return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'); }
function fcHist(k,txt){
  if(!Array.isArray(k.historico)) k.historico=[];
  k.historico.push({data:today(),hora:fcHora(),etapa:k.etapa,txt});
  if(k.historico.length>40) k.historico=k.historico.slice(-40);
}
function fcContato(clienteId,tipo,valor){
  const c=fcCliente(clienteId); if(!c) return;
  if(!Array.isArray(c.contatos)) c.contatos=[];
  c.contatos.push({data:today(),hora:fcHora(),tipo,modo:'manual',...(valor>0?{valor:Math.round(valor*100)/100}:{})});
  if(c.contatos.length>60) c.contatos=c.contatos.slice(-60);
}
// Atualiza as telas que dependem do funil/agenda
function fcRerender(){
  try{ calRenderTudo(true); }catch(e){ console.warn('[funil]',e); }
  const pg=document.querySelector('.page.active');
  if(pg && pg.id==='page-crm' && typeof renderCRM==='function') renderCRM();
}

// ───────── Agenda ligada ao card ─────────
function fcAgRemover(k){
  if(!k||!k.agId) return;
  const a=calAg().find(x=>x.id==k.agId);
  if(a && a.status==='agendado') state.agenda=calAg().filter(x=>x.id!=k.agId);
  k.agId=null;
}
function fcAgendar(k,data,obs){
  fcAgRemover(k);
  const a={id:calNovoId(),clienteId:Number(k.clienteId),data,tipo:'cobranca',status:'agendado',obs:obs||'',criadoEm:today(),fcId:k.id};
  calAg().push(a); k.agId=a.id; k.proxData=data;
}
// chamados pelo Meu dia quando o agendamento muda
function fcAoRemoverAgenda(a){
  if(!a||!a.fcId) return;
  const k=fcLista().find(x=>x.id==a.fcId);
  if(k && k.agId==a.id){ k.agId=null; k.proxData=''; }
}
function fcAoAdiar(a){
  if(!a||!a.fcId) return;
  const k=fcLista().find(x=>x.id==a.fcId);
  if(k && k.agId==a.id) k.proxData=a.data;
}

// ───────── Entrada, saída e sincronização ─────────
function fcAdicionar(clienteId){
  const c=fcCliente(clienteId); if(!c) return null;
  let k=fcCard(clienteId); if(k) return k;
  k={id:fcProxId(),clienteId:Number(clienteId),etapa:'acobrar',entrouEm:today(),proxData:'',agId:null,historico:[]};
  fcHist(k,'Entrou no funil');
  fcLista().push(k);
  marcarAlterado();
  return k;
}
function fcAdicionarUI(clienteId){
  if(fcCard(clienteId)){ showToast('Este cliente já está no funil de cobrança'); return; }
  fcAdicionar(clienteId);
  showToast('Cliente colocado no funil de cobrança','green');
  fcRerender();
}
// card cujo cliente quitou a dívida vai para "Resolvido"
function fcSincronizar(){
  let mudou=false;
  fcLista().forEach(k=>{
    if(k.etapa==='resolvido') return;
    if(!fcCliente(k.clienteId)) return;
    if(getSaldoCliente(k.clienteId)<=0.009){
      fcAgRemover(k);
      k.etapa='resolvido'; k.fechadoEm=today(); k.proxData='';
      fcHist(k,'Pagou — dívida quitada');
      mudou=true;
    }
  });
  if(mudou) marcarAlterado();
  return mudou;
}
function fcRemover(id){
  const k=fcLista().find(x=>x.id==id); if(!k) return;
  const c=fcCliente(k.clienteId);
  confirmarAcao('Tirar '+(c?c.nome:'este cliente')+' do funil de cobrança? Se houver uma tentativa agendada, ela também será removida.',()=>{
    fcAgRemover(k);
    state.funilCobranca=fcLista().filter(x=>x.id!==id);
    marcarAlterado(); fcRerender(); showToast('Removido do funil');
  });
}

// ───────── Resultados da cobrança ─────────
function fcSalvarPrometeu(clienteId,data,obs){
  const c=fcCliente(clienteId); if(!c) return;
  const k=fcAdicionar(clienteId);
  fcAgRemover(k);
  c.promessa={data,obs:obs||'',criadaEm:today()};
  c.ultimaCobranca=today();
  k.etapa='prometeu'; k.proxData=data;
  fcHist(k,'Prometeu pagar dia '+fmtDate(data)+(obs?' · '+obs:''));
  fcContato(clienteId,'Cobrança: prometeu pagar '+calCurto(data),Math.max(0,getSaldoCliente(clienteId)));
  marcarAlterado(); fcRerender();
  showToast('Promessa anotada para '+fmtDate(data),'green');
}
function fcSalvarNaoEncontrei(clienteId,data,obs){
  const c=fcCliente(clienteId); if(!c) return;
  const k=fcAdicionar(clienteId);
  k.etapa='naoencontrei';
  fcAgendar(k,data,obs||'Não encontrei — tentar de novo');
  fcHist(k,'Não encontrei · nova tentativa '+fmtDate(data)+(obs?' · '+obs:''));
  fcContato(clienteId,'Cobrança: não encontrei');
  marcarAlterado(); fcRerender();
  showToast('Nova tentativa agendada para '+fmtDate(data),'green');
}
function fcSalvarAgendar(clienteId,data,obs){
  const k=fcAdicionar(clienteId); if(!k) return;
  fcAgendar(k,data,obs||'Cobrança');
  fcHist(k,'Cobrança agendada para '+fmtDate(data));
  marcarAlterado(); fcRerender();
  showToast('Cobrança agendada para '+fmtDate(data),'green');
}
// chamado por aplicarRenegociacao (11c-promessa-reneg.js): só mexe em quem já está no funil
function fcAoRenegociar(clienteId){
  const k=fcCard(clienteId); if(!k) return;
  fcAgRemover(k);
  k.etapa='renegociado'; k.proxData='';
  fcHist(k,'Dívida renegociada');
  fcContato(clienteId,'Cobrança: dívida renegociada');
  marcarAlterado();
}

// ───────── Perguntas (modais) ─────────
function fcModalGarantir(id,html){
  let el=document.getElementById(id);
  if(!el){
    el=document.createElement('div'); el.className='modal-overlay'; el.id=id;
    el.innerHTML='<div class="modal" style="max-width:440px">'+html+'</div>';
    document.body.appendChild(el);
  }
  return el;
}
let _fcDataCb=null;
function fcPedirData(o){
  fcModalGarantir('modal-fc-data',
    `<div class="modal-header"><h3 id="fcd-titulo"></h3><button class="modal-close" onclick="closeModal('modal-fc-data')"><i data-lucide="x" class="ic"></i></button></div>
     <div class="modal-body">
       <p id="fcd-info" style="font-size:13px;color:var(--muted);margin-bottom:12px"></p>
       <div class="form-group"><label id="fcd-label"></label><input type="date" class="form-control" id="fcd-data"></div>
       <div id="fcd-atalhos" style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px"></div>
       <div class="form-group" id="fcd-obs-wrap"><label>Observação (opcional)</label><input class="form-control" id="fcd-obs" maxlength="120"></div>
       <div class="modal-footer"><button class="btn btn-outline" onclick="closeModal('modal-fc-data')">Cancelar</button><button class="btn btn-primary" onclick="fcDataOk()">Confirmar</button></div>
     </div>`);
  document.getElementById('fcd-titulo').textContent=o.titulo||'Escolha a data';
  document.getElementById('fcd-info').textContent=o.info||'';
  document.getElementById('fcd-label').textContent=o.label||'Data';
  document.getElementById('fcd-data').value=o.padrao||today();
  document.getElementById('fcd-obs').value='';
  document.getElementById('fcd-obs-wrap').style.display=o.obs===false?'none':'';
  document.getElementById('fcd-atalhos').innerHTML=(o.atalhos||[1,2,7]).map(n=>
    `<button type="button" class="btn btn-outline btn-sm" onclick="document.getElementById('fcd-data').value=calAddDias(today(),${n})">${n===1?'Amanhã':'+'+n+' dias'}</button>`).join('');
  _fcDataCb=o.aoOk;
  document.getElementById('modal-fc-data').classList.add('open');
  if(window.lucide&&lucide.createIcons) lucide.createIcons();
}
function fcDataOk(){
  const data=document.getElementById('fcd-data').value;
  const obs=document.getElementById('fcd-obs').value.trim();
  if(!data){ showToast('Escolha a data','red'); return; }
  if(data<today()){ showToast('A data deve ser hoje ou uma data futura','red'); return; }
  const cb=_fcDataCb; _fcDataCb=null;
  closeModal('modal-fc-data');
  if(cb) cb(data,obs);
}
function fcInfoCliente(id){
  const c=fcCliente(id);
  return (c?c.nome:'Cliente')+' · deve '+fmt(Math.max(0,getSaldoCliente(id)));
}
function fcPerguntarPrometeu(id){
  fcPedirData({titulo:'Prometeu pagar',info:fcInfoCliente(id),label:'Vai pagar até o dia',padrao:calAddDias(today(),2),atalhos:[1,2,7],
    aoOk:(d,obs)=>fcSalvarPrometeu(id,d,obs)});
}
function fcPerguntarNaoEncontrei(id){
  fcPedirData({titulo:'Não encontrei',info:fcInfoCliente(id),label:'Tentar de novo no dia',padrao:calAddDias(today(),1),atalhos:[1,2,7],
    aoOk:(d,obs)=>fcSalvarNaoEncontrei(id,d,obs)});
}
function fcPerguntarAgendar(id){
  fcPedirData({titulo:'Agendar cobrança',info:fcInfoCliente(id),label:'Cobrar no dia',padrao:today(),atalhos:[1,2,7],
    aoOk:(d,obs)=>fcSalvarAgendar(id,d,obs)});
}
// "Resultado" do Meu dia: o que aconteceu na cobrança deste cliente
function fcResultadoAbrir(clienteId){
  const c=fcCliente(clienteId); if(!c) return;
  fcModalGarantir('modal-fc-resultado',
    `<div class="modal-header"><h3>Como foi a cobrança?</h3><button class="modal-close" onclick="closeModal('modal-fc-resultado')"><i data-lucide="x" class="ic"></i></button></div>
     <div class="modal-body"><p id="fcr-info" style="font-size:13px;color:var(--muted);margin-bottom:12px"></p>
       <div id="fcr-botoes" style="display:flex;flex-direction:column;gap:8px"></div></div>`);
  document.getElementById('fcr-info').textContent=fcInfoCliente(clienteId)+(fcCard(clienteId)?'':' · ainda não está no funil (entra ao escolher)');
  document.getElementById('fcr-botoes').innerHTML=
    `<button class="btn btn-outline" onclick="closeModal('modal-fc-resultado');fcPerguntarPrometeu(${clienteId})">🤝 Prometeu pagar em outra data</button>
     <button class="btn btn-outline" onclick="closeModal('modal-fc-resultado');fcPerguntarNaoEncontrei(${clienteId})">🚪 Não encontrei / sem resposta</button>
     <button class="btn btn-green" onclick="closeModal('modal-fc-resultado');iniciarAtendimentoMes(${clienteId})">⚡ Atendimento (receber + novo pedido)</button>
     <button class="btn btn-outline" onclick="closeModal('modal-fc-resultado');abrirRenegociar(${clienteId})">🔁 Vamos renegociar</button>`;
  document.getElementById('modal-fc-resultado').classList.add('open');
}
// Colocar cliente no funil (busca)
function fcAbrirAdicionar(){
  fcModalGarantir('modal-fc-add',
    `<div class="modal-header"><h3>Colocar cliente no funil</h3><button class="modal-close" onclick="closeModal('modal-fc-add')"><i data-lucide="x" class="ic"></i></button></div>
     <div class="modal-body"><div class="form-group"><input class="form-control" id="fca-busca" placeholder="Buscar cliente…" oninput="fcBuscarAdicionar()" autocomplete="off"></div>
       <div id="fca-lista"></div></div>`);
  document.getElementById('fca-busca').value='';
  document.getElementById('fca-lista').innerHTML='';
  document.getElementById('modal-fc-add').classList.add('open');
  setTimeout(()=>{ const b=document.getElementById('fca-busca'); if(b) b.focus(); },50);
}
function fcBuscarAdicionar(){
  const q=dashNorm(document.getElementById('fca-busca').value);
  const el=document.getElementById('fca-lista');
  if(!q){ el.innerHTML=''; return; }
  const ach=state.clientes.filter(estaAtivo).filter(c=>dashNorm(c.nome).includes(q)).slice(0,8);
  el.innerHTML=ach.length?ach.map(c=>{
    const s=Math.max(0,getSaldoCliente(c.id)), no=!!fcCard(c.id);
    return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 0;border-top:1px dashed var(--border)">
      <div style="min-width:0"><div style="font-weight:600;font-size:13.5px">${escapeHtml(c.nome)}</div><div style="font-size:12px;color:var(--muted)">${s>0.009?'deve '+fmt(s):'sem dívida'}</div></div>
      ${no?'<span class="badge badge-gray">Já no funil</span>':`<button class="btn btn-primary btn-sm" onclick="fcAdicionarUI(${c.id});closeModal('modal-fc-add')">Colocar</button>`}</div>`;
  }).join(''):'<div style="color:var(--muted);font-size:13px;padding:8px 0">Nenhum cliente encontrado</div>';
}
// Todos com parcela vencida (e ainda fora do funil)
function fcClientesVencidos(){
  const hoje=today(), ids=new Set();
  getUnidadesFiadoFlat().forEach(u=>{ if(u.status!=='pago' && u.vencimento && u.vencimento<hoje && u.valorRestante>0.009) ids.add(u.clienteId); });
  return [...ids].filter(id=>{ const c=fcCliente(id); return c && estaAtivo(c) && !fcCard(id); });
}
function fcAdicionarVencidos(){
  const ids=fcClientesVencidos();
  if(!ids.length){ showToast('Todos os clientes com dívida vencida já estão no funil'); return; }
  confirmarAcao('Colocar '+ids.length+' cliente'+(ids.length>1?'s':'')+' com dívida vencida no funil de cobrança (etapa "A cobrar")? Nada é agendado ainda.',()=>{
    ids.forEach(id=>fcAdicionar(id));
    marcarAlterado(); fcRerender();
    showToast(ids.length+' cliente(s) no funil','green');
  });
}

// ───────── Selo usado no Meu dia ─────────
function fcBadge(clienteId){
  const k=fcCard(clienteId); if(!k) return '';
  return `<span class="badge badge-gray">🎯 Funil: ${escapeHtml(fcEtapa(k.etapa).nome)}</span>`;
}

// ───────── Aba "Cobrança" do CRM ─────────
function fcMapaVencido(){
  const hoje=today(), m={};
  getUnidadesFiadoFlat().forEach(u=>{
    if(u.status==='pago' || !u.vencimento || u.vencimento>=hoje) return;
    const o=m[u.clienteId]||(m[u.clienteId]={venc:u.vencimento});
    if(u.vencimento<o.venc) o.venc=u.vencimento;
  });
  return m;
}
function fcCardHtml(k,mv){
  const c=fcCliente(k.clienteId); if(!c) return '';
  const hoje=today();
  const fechado=k.etapa==='resolvido';
  const saldo=Math.max(0,getSaldoCliente(k.clienteId));
  const dias=mv[k.clienteId]?diasEntre(mv[k.clienteId].venc,hoje):0;
  const prom=(!fechado&&typeof promessaEstado==='function')?promessaEstado(k.clienteId,hoje):null;
  const ult=(k.historico&&k.historico.length)?k.historico[k.historico.length-1]:null;
  let prox='';
  if(!fechado){
    if(k.proxData){
      const atr=k.proxData<hoje;
      prox=`<div class="crm-prox${atr?' crm-atraso':''}"><i data-lucide="flag" class="ic ic-sm"></i> <span>${k.etapa==='prometeu'?'Pagar até':'Próxima tentativa'}<br><small>${crmRotuloData(k.proxData,hoje)}</small></span></div>`;
    } else prox=`<div class="crm-prox crm-atraso"><i data-lucide="alert-triangle" class="ic ic-sm"></i> <span>Sem tentativa agendada</span></div>`;
  }
  const quebrou=prom&&prom.estado!=='ativa'?'<div class="crm-card-sub crm-atraso">⚠️ Promessa quebrada</div>':'';
  const b=(txt,fn,cls)=>`<button class="btn ${cls||'btn-outline'} btn-sm" onclick="event.stopPropagation();${fn}">${txt}</button>`;
  const acoes=fechado
    ? b('✕','fcRemover('+k.id+')')
    : [b('🤝 Prometeu','fcPerguntarPrometeu('+c.id+')'),
       b('🚪 Não achei','fcPerguntarNaoEncontrei('+c.id+')'),
       b('💵 Receber','abrirPagamento('+c.id+')','btn-green'),
       b('🔁','abrirRenegociar('+c.id+')'),
       (c.tel?b('💬','cobrarWhatsapp('+c.id+')','btn-whatsapp'):''),
       (k.proxData?'':b('📅 Agendar','fcPerguntarAgendar('+c.id+')')),
       b('✕','fcRemover('+k.id+')')].join('');
  return `<div class="crm-card" onclick="abrirCartaoCliente(${c.id})">
    <div class="crm-card-titulo">${escapeHtml(c.nome)}</div>
    <div class="crm-card-valor">${fechado?'Quitado':fmt(saldo)}${(!fechado&&dias>0)?` <small>· ${dias}d de atraso</small>`:''}</div>
    ${quebrou}${prox}
    ${fechado&&k.fechadoEm?`<div class="crm-card-sub">Resolvido em ${fmtDate(k.fechadoEm)}</div>`:''}
    ${ult?`<div class="crm-card-sub">Última: ${fmtDate(ult.data)} · ${escapeHtml(ult.txt)}</div>`:''}
    <div class="crm-card-acoes" style="flex-wrap:wrap">${acoes}</div>
  </div>`;
}
function fcHtmlAba(){
  if(fcSincronizar()) marcarAlterado();
  const lista=fcLista(), mv=fcMapaVencido();
  const abertos=lista.filter(k=>k.etapa!=='resolvido'&&fcCliente(k.clienteId));
  const total=abertos.reduce((s,k)=>s+Math.max(0,getSaldoCliente(k.clienteId)),0);
  const semTent=abertos.filter(k=>!k.proxData&&k.etapa!=='renegociado').length;
  const nVenc=fcClientesVencidos().length;
  const resumo=`<div class="crm-resumo"><span><strong>${abertos.length}</strong> no funil</span><span><strong>${fmt(total)}</strong> a receber</span><span><strong>${semTent}</strong> sem tentativa agendada</span></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">
      <button class="btn btn-primary btn-sm" onclick="fcAbrirAdicionar()">+ Colocar cliente</button>
      <button class="btn btn-outline btn-sm" onclick="fcAdicionarVencidos()"${nVenc?'':' disabled'}>Colocar todos os vencidos (${nVenc})</button>
    </div>`;
  const cols=FC_ETAPAS.map(e=>{
    let ls=lista.filter(k=>k.etapa===e.id&&fcCliente(k.clienteId));
    const soma=e.id==='resolvido'?0:ls.reduce((s,k)=>s+Math.max(0,getSaldoCliente(k.clienteId)),0);
    if(e.id==='resolvido') ls=ls.sort((a,b)=>(b.fechadoEm||'').localeCompare(a.fechadoEm||'')).slice(0,15);
    else ls=ls.sort((a,b)=>((a.proxData||'9999')).localeCompare(b.proxData||'9999')||getSaldoCliente(b.clienteId)-getSaldoCliente(a.clienteId));
    const qtd=lista.filter(k=>k.etapa===e.id&&fcCliente(k.clienteId)).length;
    return `<div class="crm-col"><div class="crm-col-head" style="border-top-color:${e.cor}"><span>${e.nome} <small>${qtd}</small></span><small>${e.id==='resolvido'?'':fmt(soma)}</small></div>
      <div class="crm-col-body">${ls.length?ls.map(k=>fcCardHtml(k,mv)).join(''):'<div class="crm-vazio">Vazio</div>'}</div></div>`;
  }).join('');
  return resumo+`<div class="crm-board">${cols}</div>`;
}
