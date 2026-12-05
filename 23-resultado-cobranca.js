// ============ RESULTADO DA COBRANÇA (v5.100.16) ============
// O antigo "funil de cobrança" (aba Cobrança do CRM, cards e etapas) foi removido na 5.100.16.
// Ficou só o que o Meu dia e o crédito usam:
//  • Resultado ("Como foi a cobrança?"): Prometeu pagar · Não encontrei · Atendimento · Renegociar
//  • Prometeu pagar  → grava a promessa de pagamento do cliente (cliente.promessa) — aparece no Meu dia e no calendário
//  • Não encontrei   → cria um agendamento de cobrança em state.agenda para a nova data
//  • Cada tentativa vira uma linha em cliente.contatos (aparece na ficha do cliente)
//  • fcPedirData: seletor de data reutilizado pelo Adiar do Meu dia
// Dados antigos (state.funilCobranca) ficam guardados no backup, sem uso.

function fcCliente(id){ return state.clientes.find(c=>c.id==id)||null; }
function fcHora(){ const d=new Date(); return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'); }
function fcContato(clienteId,tipo,valor){
  const c=fcCliente(clienteId); if(!c) return;
  if(!Array.isArray(c.contatos)) c.contatos=[];
  c.contatos.push({data:today(),hora:fcHora(),tipo,modo:'manual',...(valor>0?{valor:Math.round(valor*100)/100}:{})});
  if(c.contatos.length>60) c.contatos=c.contatos.slice(-60);
}
function fcRerender(){
  try{ calRenderTudo(true); }catch(e){ console.warn('[resultado]',e); }
}
// Tira as cobranças ainda agendadas do cliente: o resultado novo (promessa ou nova data) substitui a anterior
function fcAgLimpar(clienteId){
  state.agenda=calAg().filter(a=>!(a.clienteId==clienteId && a.tipo==='cobranca' && a.status==='agendado'));
}
function fcSalvarPrometeu(clienteId,data,obs){
  const c=fcCliente(clienteId); if(!c) return;
  fcAgLimpar(clienteId);
  c.promessa={data,obs:obs||'',criadaEm:today()};
  c.ultimaCobranca=today();
  fcContato(clienteId,'Cobrança: prometeu pagar '+calCurto(data),Math.max(0,getSaldoCliente(clienteId)));
  marcarAlterado(); fcRerender();
  showToast('Promessa anotada para '+fmtDate(data),'green');
}
function fcSalvarNaoEncontrei(clienteId,data,obs){
  const c=fcCliente(clienteId); if(!c) return;
  fcAgLimpar(clienteId);
  calAg().push({id:calNovoId(),clienteId:Number(clienteId),data,tipo:'cobranca',status:'agendado',obs:obs||'Não encontrei — tentar de novo',criadoEm:today()});
  fcContato(clienteId,'Cobrança: não encontrei');
  marcarAlterado(); fcRerender();
  showToast('Nova tentativa agendada para '+fmtDate(data),'green');
}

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
// "Resultado" do Meu dia: o que aconteceu na cobrança deste cliente
function fcResultadoAbrir(clienteId){
  const c=fcCliente(clienteId); if(!c) return;
  fcModalGarantir('modal-fc-resultado',
    `<div class="modal-header"><h3>Como foi a cobrança?</h3><button class="modal-close" onclick="closeModal('modal-fc-resultado')"><i data-lucide="x" class="ic"></i></button></div>
     <div class="modal-body"><p id="fcr-info" style="font-size:13px;color:var(--muted);margin-bottom:12px"></p>
       <div id="fcr-botoes" style="display:flex;flex-direction:column;gap:8px"></div></div>`);
  document.getElementById('fcr-info').textContent=fcInfoCliente(clienteId);
  document.getElementById('fcr-botoes').innerHTML=
    `<button class="btn btn-outline" onclick="closeModal('modal-fc-resultado');fcPerguntarPrometeu(${clienteId})">🤝 Prometeu pagar em outra data</button>
     <button class="btn btn-outline" onclick="closeModal('modal-fc-resultado');fcPerguntarNaoEncontrei(${clienteId})">🚪 Não encontrei / sem resposta</button>
     <button class="btn btn-green" onclick="closeModal('modal-fc-resultado');iniciarAtendimentoMes(${clienteId})">⚡ Atendimento (receber + novo pedido)</button>
     <button class="btn btn-outline" onclick="closeModal('modal-fc-resultado');abrirRenegociar(${clienteId})">🔁 Vamos renegociar</button>`;
  document.getElementById('modal-fc-resultado').classList.add('open');
}
