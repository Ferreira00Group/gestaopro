// ============ CALENDÁRIO DO INÍCIO (v5.100.0) ============
// O calendário comanda o Início: ao tocar num dia, os cards "Desempenho do dia", "Vencem" e
// "Agendados" passam a mostrar aquele dia. Os cards do MÊS (Meta, Total a receber, Lucro,
// Gastos do mês, Caixa) e os demais alertas continuam fixos.
//
// Agenda: state.agenda = [{id, clienteId, data:'AAAA-MM-DD', tipo:'visita'|'cobranca',
//   status:'agendado'|'feito'|'faltou', obs, criadoEm}]
//  • Visita/entrega vira "Atendido" sozinha quando existe venda do cliente naquele dia.
//  • Cobrança vira "Cobrado" sozinha quando existe pagamento do cliente naquele dia.
//  • Promessa de pagamento (cliente.promessa.data) aparece como cobrança automática no dia.
//  • Fiado que vence no dia é sugerido como cobrança (um toque para agendar).
// Nada aqui altera vendas, pagamentos ou fiado — só lê. Só grava state.agenda.

let calSel = null;      // dia selecionado ('AAAA-MM-DD'); null = acompanha "hoje"
let calMes = null;      // mês exibido na grade ('AAAA-MM')
let calAberto = false;  // false = faixa da semana · true = mês inteiro
let _calAgg = null;     // cache dos totais (refeito a cada renderDashboard)
let _calSwipeOk = false;
let _calModalCli = null;

const CAL_MESES = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const CAL_DOW = ['D','S','T','Q','Q','S','S'];
const CAL_DOW_LONGO = ['domingo','segunda','terça','quarta','quinta','sexta','sábado'];

function calDiaSel(){ return calSel || today(); }
function calAg(){ if(!Array.isArray(state.agenda)) state.agenda = []; return state.agenda; }
function calParse(ymd){ const [y,m,d] = String(ymd).split('-').map(Number); return new Date(Date.UTC(y, m-1, d)); }
function calFmt(dt){ return dt.getUTCFullYear()+'-'+String(dt.getUTCMonth()+1).padStart(2,'0')+'-'+String(dt.getUTCDate()).padStart(2,'0'); }
function calAddDias(ymd, n){ const dt = calParse(ymd); dt.setUTCDate(dt.getUTCDate()+n); return calFmt(dt); }
function calDow(ymd){ return calParse(ymd).getUTCDay(); }
function calCurto(ymd){ const p = String(ymd).split('-'); return p[2]+'/'+p[1]; }
function calMoney(v){ return fmt(Math.round((v||0)*100)/100); }

// ───────── Totais por dia (uma passada só) ─────────
function calAgregar(){
  const A = {vendas:{}, receb:{}, recebAv:{}, gasto:{}, gastoComb:{}, venc:{}, agenda:{}, prom:{}, vendaCli:new Set(), pagCli:new Set(), pend:[]};
  const add = (o,k,v)=>{ o[k] = (o[k]||0) + v; };
  (state.vendas||[]).forEach(v=>{
    if(v.tipo==='orcamento' || !v.data) return;
    const o = A.vendas[v.data] || (A.vendas[v.data] = {n:0, total:0});
    o.n++; o.total += (v.total||0);
    A.vendaCli.add(v.data+'|'+v.clienteId);
  });
  (state.financeiro||[]).forEach(f=>{
    if(!f.data) return;
    if(f.tipo==='entrada' && (f.vendaId || f.pagamentoId)){
      add(A.receb, f.data, f.valor||0);
      if(f.vendaId) add(A.recebAv, f.data, f.valor||0);
    } else if(f.tipo==='saida' && !f.retirada){
      add(A.gasto, f.data, f.valor||0);
      if(dashEhCombustivel(f)) add(A.gastoComb, f.data, f.valor||0);
    }
  });
  (state.pagamentos||[]).forEach(p=>{
    if(p.data && !p.entradaVendaId && !p.desconto) A.pagCli.add(p.data+'|'+p.clienteId);
  });
  calAg().forEach(a=>{ (A.agenda[a.data] = A.agenda[a.data] || []).push(a); });
  (state.clientes||[]).forEach(c=>{
    if(estaAtivo(c) && c.promessa && c.promessa.data) (A.prom[c.promessa.data] = A.prom[c.promessa.data] || []).push(c.id);
  });
  getUnidadesFiadoFlat().forEach(u=>{
    if(u.status==='pago' || !u.vencimento) return;
    const o = A.venc[u.vencimento] || (A.venc[u.vencimento] = {n:0, valor:0, clientes:{}});
    o.n++; o.valor += (u.valorRestante||0);
    o.clientes[u.clienteId] = (o.clientes[u.clienteId]||0) + (u.valorRestante||0);
    A.pend.push({clienteId:u.clienteId, vencimento:u.vencimento, valor:u.valorRestante||0});
  });
  return A;
}

// Valor que o cliente deve até o dia d (parcelas pendentes vencidas até d); sem nada vencido, usa o saldo geral
function calValorCobrar(A, clienteId, d){
  let s = 0;
  A.pend.forEach(u=>{ if(u.clienteId==clienteId && u.vencimento<=d) s += u.valor; });
  if(s<=0.009) s = Math.max(0, getSaldoCliente(clienteId));
  return Math.round(s*100)/100;
}

// Status efetivo de um agendamento (manual vence; senão é deduzido de venda/pagamento do dia)
function calStatus(a, A, hoje){
  if(a.status==='faltou') return 'faltou';
  if(a.status==='feito') return 'feito';
  const k = a.data+'|'+a.clienteId;
  if(a.tipo==='cobranca' ? A.pagCli.has(k) : A.vendaCli.has(k)) return 'feito';
  return a.data < hoje ? 'pendente' : 'agendado';
}

// Itens do dia: agenda real + promessas (cobrança automática)
function calItensDoDia(A, d, hoje){
  const itens = (A.agenda[d]||[]).filter(a=>estaAtivo(state.clientes.find(c=>c.id==a.clienteId))).map(a=>({
    ag:a, clienteId:a.clienteId, tipo:a.tipo, auto:false, obs:a.obs||'', st:calStatus(a,A,hoje),
    valor: a.tipo==='cobranca' ? calValorCobrar(A, a.clienteId, d) : 0
  }));
  const jaCobranca = new Set(itens.filter(i=>i.tipo==='cobranca').map(i=>String(i.clienteId)));
  (A.prom[d]||[]).forEach(cid=>{
    if(jaCobranca.has(String(cid))) return;
    const c = state.clientes.find(x=>x.id==cid);
    itens.push({ag:null, clienteId:cid, tipo:'cobranca', auto:true, obs:(c&&c.promessa&&c.promessa.obs)||'',
      st: A.pagCli.has(d+'|'+cid) ? 'feito' : (d<hoje?'pendente':'agendado'), valor:calValorCobrar(A, cid, d)});
  });
  const ordem = {pendente:0, agendado:1, feito:2, faltou:3};
  itens.sort((x,y)=>(ordem[x.st]-ordem[y.st]) || String(getCliente(x.clienteId).nome).localeCompare(String(getCliente(y.clienteId).nome),'pt-BR'));
  return itens;
}

// ───────── Calendário (faixa da semana / mês) ─────────
function calPontos(A, d){
  const p = [];
  if(A.vendas[d]) p.push('v');
  if(A.receb[d]) p.push('r');
  if(A.venc[d]) p.push('x');
  if((A.agenda[d]&&A.agenda[d].length) || A.prom[d]) p.push('a');
  return '<span class="cal-dots">'+p.map(k=>'<i class="cal-dot '+k+'"></i>').join('')+'</span>';
}
function calCelula(A, d, hoje, sel, comDow){
  const cls = 'cal-d'+(d===sel?' sel':'')+(d===hoje?' hoje':'');
  return '<button type="button" class="'+cls+'" onclick="calSelecionar(\''+d+'\')" aria-label="'+calCurto(d)+'">'
    +(comDow?'<span class="dw">'+CAL_DOW[calDow(d)]+'</span>':'')
    +'<span class="n">'+Number(d.slice(8))+'</span>'+calPontos(A,d)+'</button>';
}
function calRenderCalendario(A){
  const el = document.getElementById('cal-wrap'); if(!el) return;
  const hoje = today(), sel = calDiaSel();
  if(!calMes) calMes = sel.slice(0,7);
  const ref = calAberto ? calMes : sel.slice(0,7);
  const [ry, rm] = ref.split('-').map(Number);
  let corpo = '';
  if(!calAberto){
    const ini = calAddDias(sel, -calDow(sel));
    for(let i=0;i<7;i++) corpo += calCelula(A, calAddDias(ini,i), hoje, sel, true);
    corpo = '<div class="cal-semana">'+corpo+'</div>';
  } else {
    const primeiro = ry+'-'+String(rm).padStart(2,'0')+'-01';
    const dias = new Date(Date.UTC(ry, rm, 0)).getUTCDate();
    const vazios = calDow(primeiro);
    corpo = '<div class="cal-grid">'+CAL_DOW.map(x=>'<span class="cal-wd">'+x+'</span>').join('');
    for(let i=0;i<vazios;i++) corpo += '<span class="cal-d vazio"></span>';
    for(let n=1;n<=dias;n++) corpo += calCelula(A, ry+'-'+String(rm).padStart(2,'0')+'-'+String(n).padStart(2,'0'), hoje, sel, false);
    corpo += '</div>';
  }
  el.innerHTML =
    '<div class="cal-head">'
    +'<button type="button" class="cal-btn" onclick="calNav(-1)" aria-label="Anterior"><i data-lucide="chevron-left" class="ic"></i></button>'
    +'<div class="cal-title">'+CAL_MESES[rm-1]+' '+ry+'</div>'
    +(sel!==hoje?'<button type="button" class="cal-hoje" onclick="calIrHoje()">Hoje</button>':'')
    +'<button type="button" class="cal-btn" onclick="calNav(1)" aria-label="Próximo"><i data-lucide="chevron-right" class="ic"></i></button>'
    +'<button type="button" class="cal-btn" onclick="calAlternar()" aria-label="'+(calAberto?'Recolher':'Ver mês')+'"><i data-lucide="'+(calAberto?'chevron-up':'calendar-days')+'" class="ic"></i></button>'
    +'</div>'+corpo
    +'<div class="cal-leg"><span><i class="cal-dot v"></i>vendas</span><span><i class="cal-dot r"></i>recebido</span><span><i class="cal-dot x"></i>vencimentos</span><span><i class="cal-dot a"></i>agendados</span></div>';
  if(!_calSwipeOk){
    _calSwipeOk = true;
    let x0 = null, y0 = null;
    el.addEventListener('touchstart', e=>{ x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, {passive:true});
    el.addEventListener('touchend', e=>{
      if(x0==null) return;
      const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
      x0 = null;
      if(Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy)*1.5) calNav(dx<0 ? 1 : -1);
    }, {passive:true});
  }
}

function calSelecionar(d){
  calSel = (d===today()) ? null : d;
  calMes = calDiaSel().slice(0,7);
  if(calAberto) calAberto = false; // escolheu o dia: volta para a faixa e mostra os cards
  calRenderTudo(false);
}
function calIrHoje(){ calSel = null; calMes = today().slice(0,7); calRenderTudo(false); }
function calAlternar(){ calAberto = !calAberto; calMes = calDiaSel().slice(0,7); calRenderTudo(false); }
function calNav(dir){
  if(calAberto){
    const [y,m] = calMes.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m-1+dir, 1));
    calMes = dt.getUTCFullYear()+'-'+String(dt.getUTCMonth()+1).padStart(2,'0');
  } else {
    calSel = calAddDias(calDiaSel(), 7*dir);
    if(calSel===today()) calSel = null;
    calMes = calDiaSel().slice(0,7);
  }
  calRenderTudo(false);
}

// ───────── Cards do dia ─────────
function calSetPil(id, label, valor, sub, cor){
  const p = document.getElementById('cal-p-'+id); if(!p) return;
  const l = p.querySelector('.label'), v = p.querySelector('.value'), s = p.querySelector('.sub');
  if(l) l.textContent = label;
  if(v){ v.textContent = valor; v.style.color = cor||''; }
  if(s) s.textContent = sub;
}
function calAtualizarCards(A){
  const hoje = today(), d = calDiaSel(), ehHoje = d===hoje, futuro = d>hoje;
  const tit = document.getElementById('dash-desemp-titulo');
  const badge = document.getElementById('cal-badge');
  const grid = document.getElementById('dash-cards-grid-3');
  const pSaldo = document.getElementById('cal-p-saldo');
  const nomeDia = ehHoje ? 'Desempenho do dia' : 'Desempenho de '+CAL_DOW_LONGO[calDow(d)]+', '+calCurto(d);
  if(tit) tit.textContent = nomeDia;
  if(badge){ badge.textContent = ehHoje ? '' : (futuro ? 'previsto' : 'realizado'); badge.style.display = ehHoje ? 'none' : ''; }
  if(grid) grid.classList.toggle('cal-futuro', futuro);
  if(pSaldo) pSaldo.style.display = futuro ? 'none' : '';

  const vd = A.vendas[d] || {n:0, total:0};
  const rec = A.receb[d]||0, rAv = A.recebAv[d]||0, gas = A.gasto[d]||0, gCb = A.gastoComb[d]||0;
  const venc = A.venc[d] || {n:0, valor:0, clientes:{}};
  const itens = calItensDoDia(A, d, hoje);

  if(!futuro){
    calSetPil('vendas', ehHoje?'Vendas do dia':'Vendas', fmt(vd.total), vd.n+' venda'+(vd.n!==1?'s':''));
    calSetPil('receb', ehHoje?'Recebido hoje':'Recebido', fmt(rec), fmt(rAv), 'var(--green)');
    calSetPil('gasto', ehHoje?'Gastos do dia':'Gastos', fmt(gas), fmt(gCb), 'var(--red)');
    const saldo = rec - gas;
    calSetPil('saldo', 'Saldo do dia', dashMoedaSinal(saldo), 'recebido − gastos', saldo<0?'var(--red)':'var(--green)');
  } else {
    const cobr = itens.filter(i=>i.tipo==='cobranca').reduce((s,i)=>s+i.valor,0);
    const nCobr = itens.filter(i=>i.tipo==='cobranca').length;
    const nVis = itens.filter(i=>i.tipo==='visita').length;
    calSetPil('vendas', 'Vencem', fmt(venc.valor), venc.n+' parcela'+(venc.n!==1?'s':''));
    calSetPil('receb', 'A cobrar', fmt(cobr), nCobr+' cliente'+(nCobr!==1?'s':''), 'var(--green)');
    calSetPil('gasto', 'Visitas', String(nVis), 'agendada'+(nVis!==1?'s':''), '');
  }
  // Card "Vencem hoje" (Alertas) acompanha o dia escolhido
  const lbl = document.querySelector('#card-vencem-hoje .label');
  const val = document.getElementById('dash-vencem-hoje');
  const sub = document.getElementById('dash-vencem-hoje-sub');
  const card = document.getElementById('card-vencem-hoje');
  if(lbl) lbl.textContent = ehHoje ? 'Vencem Hoje' : (futuro ? 'Vencem em '+calCurto(d) : 'Venceram em '+calCurto(d));
  if(val) val.textContent = venc.n;
  if(sub) sub.textContent = venc.n===1 ? '1 cobrança' : venc.n+' cobranças';
  if(card) card.onclick = ehHoje
    ? function(){ gotoClientesDevendo(false,'vence-hoje'); }
    : function(){ const a = document.getElementById('cal-agend'); if(a) a.scrollIntoView({behavior:'smooth', block:'start'}); };
}
function calPilClick(qual){
  const d = calDiaSel();
  if(d>today()) return;
  if(qual==='vendas'){
    goto('vendas');
    state.venda_filter='';
    const bv=document.querySelector('#page-vendas .search-input'); if(bv) bv.value='';
    vendaDiaFiltro=d;
    filterVendaTipo('');
  } else if(qual==='receb' || qual==='gasto' || qual==='saldo'){
    const modo = qual==='gasto' ? 'gastos' : 'recebido';
    goto('financeiro');
    const aba=document.querySelector('#page-financeiro .tabs .tab:nth-child(1)');
    showFinTab('movimentacoes',aba);
    finMostrarTodas=false;
    finDiaFiltro={data:d,modo:modo};
    const mesEl=document.getElementById('fin-filtro-mes'); if(mesEl) mesEl.value=d.slice(0,7);
    const selTipo=document.getElementById('fin-filtro-tipo'); if(selTipo) selTipo.value=(modo==='recebido'?'entrada':'saida');
    renderFinanceiro();
  }
}

// ───────── Card "Agendados" ─────────
const CAL_ST = {
  agendado:{txt:'Agendado', cls:''},
  pendente:{txt:'Não feito', cls:'warn'},
  feito:{txt:'', cls:'ok'},
  faltou:{txt:'Faltou', cls:'bad'}
};
function calRenderAgendados(A){
  const el = document.getElementById('cal-agend'); if(!el) return;
  const hoje = today(), d = calDiaSel(), futuro = d>hoje;
  const itens = calItensDoDia(A, d, hoje);
  const clis = new Set(itens.map(i=>String(i.clienteId)));
  const nVis = itens.filter(i=>i.tipo==='visita').length;
  const nCob = itens.filter(i=>i.tipo==='cobranca').length;
  const aCobrar = itens.filter(i=>i.tipo==='cobranca').reduce((s,i)=>s+i.valor,0);
  let recebido = 0;
  if(!futuro){
    const cobCli = new Set(itens.filter(i=>i.tipo==='cobranca').map(i=>String(i.clienteId)));
    (state.pagamentos||[]).forEach(p=>{ if(p.data===d && !p.entradaVendaId && !p.desconto && cobCli.has(String(p.clienteId))) recebido += p.valor||0; });
  }
  const resumo = itens.length===0
    ? 'Ninguém agendado'
    : clis.size+' cliente'+(clis.size!==1?'s':'')+' · '+nVis+' visita'+(nVis!==1?'s':'')+' · '+nCob+' cobrança'+(nCob!==1?'s':'');
  const linhaCobr = (nCob>0 && aCobrar>0.009)
    ? '<div class="cal-cobr"><span>A cobrar <b>'+calMoney(aCobrar)+'</b></span>'+(futuro?'':'<span>Recebido <b style="color:var(--green)">'+calMoney(recebido)+'</b></span>')+'</div>'
    : '';
  const lista = itens.map(i=>{
    const c = getCliente(i.clienteId);
    const cartao = typeof cartoesDoCliente==='function' ? cartoesDoCliente(i.clienteId) : null;
    const st = CAL_ST[i.st];
    const txtSt = i.st==='feito' ? (i.tipo==='cobranca'?'Cobrado':'Atendido') : (i.st==='faltou'&&i.ag&&i.ag.faltaPor==='eu' ? 'Não fui' : st.txt);
    const sub = [i.tipo==='cobranca'?(i.auto?'Promessa de pagamento':'Cobrança'):'Visita/entrega',
                 (i.tipo==='cobranca' && i.valor>0)?calMoney(i.valor):'', i.obs].filter(Boolean).map(escapeHtml).join(' · ');
    const acoes = (i.ag && (i.st==='agendado'||i.st==='pendente'))
      ? '<div class="cal-acts">'
        +'<button type="button" title="Marcar como feito" onclick="calMarcar('+i.ag.id+',\'feito\')"><i data-lucide="check" class="ic"></i></button>'
        +'<button type="button" title="Adiar para amanhã" onclick="calAdiar('+i.ag.id+')"><i data-lucide="calendar-clock" class="ic"></i></button>'
        +'<button type="button" title="Faltou" onclick="calPerguntarFalta('+i.ag.id+')"><i data-lucide="x" class="ic"></i></button>'
        +'<button type="button" title="Editar" onclick="calAbrirModal('+i.ag.id+')"><i data-lucide="pencil" class="ic"></i></button>'
        +'</div>'
      : (i.ag ? '<div class="cal-acts">'
        +(i.st==='faltou' ? '<button type="button" class="cal-undo" title="Desfazer \'Faltou\'" onclick="calDesfazerFaltou('+i.ag.id+')"><i data-lucide="undo-2" class="ic"></i></button>' : '')
        +'<button type="button" title="Editar" onclick="calAbrirModal('+i.ag.id+')"><i data-lucide="pencil" class="ic"></i></button></div>' : '');
    return '<div class="cal-it">'
      +'<span class="cal-ic '+(i.tipo==='cobranca'?'c':'v')+'"><i data-lucide="'+(i.tipo==='cobranca'?'banknote':'truck')+'" class="ic"></i></span>'
      +'<div class="cal-info"><div class="cal-nome" onclick="abrirCartaoCliente('+i.clienteId+')">'+(cartao!=null&&cartao!==''?'<span class="cal-num">#'+escapeHtml(String(cartao).padStart(3,'0'))+'</span> ':'')+escapeHtml(c.nome)+'</div>'
      +'<div class="cal-sub">'+sub+'</div></div>'
      +'<span class="cal-chip '+st.cls+'">'+txtSt+'</span>'+acoes+'</div>';
  }).join('');
  // Sugestões: fiado que vence no dia e ainda não está agendado/prometido
  const agendados = new Set(itens.filter(i=>i.tipo==='cobranca').map(i=>String(i.clienteId)));
  const vencDia = A.venc[d] ? Object.keys(A.venc[d].clientes).filter(cid=>!agendados.has(cid) && estaAtivo(state.clientes.find(c=>c.id==cid))) : [];
  vencDia.sort((a,b)=>A.venc[d].clientes[b]-A.venc[d].clientes[a]);
  const sug = vencDia.length===0 ? '' :
    '<div class="cal-sug-t">Vencem neste dia · sugestão de cobrança</div>'
    +vencDia.slice(0,5).map(cid=>
      '<div class="cal-it"><span class="cal-ic x"><i data-lucide="calendar-clock" class="ic"></i></span>'
      +'<div class="cal-info"><div class="cal-nome" onclick="abrirCartaoCliente('+cid+')">'+escapeHtml(getCliente(cid).nome)+'</div>'
      +'<div class="cal-sub">'+calMoney(A.venc[d].clientes[cid])+' vencendo</div></div>'
      +'<button type="button" class="cal-agendar" onclick="calAgendarCobranca('+cid+')">Agendar cobrança</button></div>'
    ).join('')
    +(vencDia.length>5?'<div class="cal-mais">+ '+(vencDia.length-5)+' cliente'+(vencDia.length-5>1?'s':'')+' — <a onclick="gotoClientesDevendo(false,\''+(d===hoje?'vence-hoje':'devendo')+'\')">ver todos</a></div>':'');
  el.innerHTML =
    '<div class="cal-agend-h"><div><div class="cal-agend-t"><i data-lucide="calendar-check" class="ic"></i>Agendados · '+calCurto(d)+'</div>'
    +'<div class="cal-agend-s">'+resumo+'</div></div>'
    +'<div class="cal-agend-btns">'+(futuro?'':'<button type="button" class="btn btn-outline btn-sm" onclick="fechamentoDiaAbrir()" title="Fechamento do dia"><i data-lucide="clipboard-check" class="ic"></i>Fechar o dia</button>')
    +'<button type="button" class="btn btn-primary btn-sm" onclick="calAbrirModal()"><i data-lucide="plus" class="ic"></i>Agendar</button></div></div>'
    +'<div class="cal-atalhos"><span>Ver este dia em:</span>'
    +'<button type="button" onclick="calIrRotas()"><i data-lucide="route" class="ic"></i>Rotas</button>'
    +'<button type="button" onclick="calIrClientes()"><i data-lucide="users" class="ic"></i>Clientes</button>'
    +'<button type="button" onclick="calIrCaixa()"><i data-lucide="wallet" class="ic"></i>Caixa</button></div>'
    +'<div class="cal-atalhos"><span>Preparar o dia:</span>'
    +'<button type="button" onclick="calCargaAbrir()"><i data-lucide="package" class="ic"></i>Lista de carga</button>'
    +'<button type="button" onclick="calRoteiroAbrir()"><i data-lucide="map" class="ic"></i>Roteiro</button></div>'
    +linhaCobr+lista+sug;
}

// ───────── Ações da agenda ─────────
function calSalvarLocal(){ marcarAlterado(); }
function calMarcar(id, status){
  const a = calAg().find(x=>x.id==id); if(!a) return;
  a.status = status;
  calSalvarLocal();
  calRenderTudo(true);
  showToast(status==='feito'?'Marcado como feito':'Marcado como faltou');
}
// v5.100.6 — "Faltou" pergunta quem faltou: Cliente (conta no score) ou "Não fui" (não conta)
let _calFaltaId = null;
function calPerguntarFalta(id){
  const a = calAg().find(x=>x.id==id); if(!a) return;
  if(a.tipo !== 'cobranca'){ calMarcar(id,'faltou'); return; } // visita não entra no score: sem pergunta
  _calFaltaId = id;
  document.getElementById('modal-falta').classList.add('open');
}
function calConfirmarFalta(quem){
  const a = calAg().find(x=>x.id==_calFaltaId);
  closeModal('modal-falta');
  if(!a) return;
  a.faltaPor = quem;
  calMarcar(a.id,'faltou');
}
// v5.100.4 — desfaz "Faltou": volta para "Agendado" (se a data já passou, o app mostra "Não feito" sozinho)
function calDesfazerFaltou(id){
  const a = calAg().find(x=>x.id==id); if(!a || a.status!=='faltou') return;
  a.status = 'agendado'; delete a.faltaPor;
  calSalvarLocal();
  calRenderTudo(true);
  showToast('"Faltou" desfeito');
}
// v5.100.4 — atalhos do dia escolhido no calendário para Rotas, Clientes e Caixa.
// Rotas e Clientes mostram só quem está agendado (ou com promessa) naquele dia; Caixa mostra os lançamentos do dia.
function calClientesDoDia(d){
  const A = _calAgg || calAgregar();
  return new Set(calItensDoDia(A, d, today()).map(i=>String(i.clienteId)));
}
function calIrRotas(){
  const d = calDiaSel();
  goto('meudia');
  meuDiaDia = d; meuDiaRota = ''; meuDiaOtim = null;
  renderMeuDia();
}
function calIrClientes(){
  const d = calDiaSel();
  goto('clientes');
  clienteDiaFiltro = d;
  renderClientes();
}
function calIrCaixa(){
  const d = calDiaSel();
  goto('financeiro');
  const aba=document.querySelector('#page-financeiro .tabs .tab:nth-child(1)');
  showFinTab('movimentacoes',aba);
  finMostrarTodas=false;
  finDiaFiltro={data:d,modo:'todos'};
  const mesEl=document.getElementById('fin-filtro-mes'); if(mesEl) mesEl.value=d.slice(0,7);
  const selTipo=document.getElementById('fin-filtro-tipo'); if(selTipo) selTipo.value='';
  renderFinanceiro();
}
function calAdiar(id){
  const a = calAg().find(x=>x.id==id); if(!a) return;
  const base = a.data < today() ? today() : a.data;
  a.data = calAddDias(base, 1);
  a.status = 'agendado';
  a.adiadoEm = today();
  if(typeof fcAoAdiar==='function') fcAoAdiar(a);
  calSalvarLocal();
  calRenderTudo(true);
  showToast('Adiado para '+fmtDate(a.data));
}
function calNovoId(){
  if(!state.nextId) state.nextId = {};
  if(state.nextId.agenda==null) state.nextId.agenda = 1 + calAg().reduce((m,a)=>Math.max(m, Number(a.id)||0), 0);
  return state.nextId.agenda++;
}
function calAgendarCobranca(clienteId){
  const d = calDiaSel();
  calAg().push({id:calNovoId(), clienteId:Number(clienteId), data:d, tipo:'cobranca', status:'agendado', obs:'', criadoEm:today()});
  calSalvarLocal();
  calRenderTudo(true);
  showToast('Cobrança agendada para '+fmtDate(d));
}

// ───────── Modal agendar / editar ─────────
function calTipoSet(t){
  document.getElementById('cal-m-tipo').value = t;
  document.querySelectorAll('#modal-agenda .cal-tipo-btn').forEach(b=>b.classList.toggle('on', b.dataset.t===t));
}
function calEscolherCliente(id){
  _calModalCli = id;
  const c = getCliente(id);
  document.getElementById('cal-m-busca').value = '';
  document.getElementById('cal-m-lista').innerHTML = '';
  document.getElementById('cal-m-cli').innerHTML = '<span class="cal-m-chip">'+escapeHtml(c.nome)+'<button type="button" onclick="calLimparCliente()" aria-label="Trocar cliente"><i data-lucide="x" class="ic"></i></button></span>';
  document.getElementById('cal-m-cli').style.display = '';
  document.getElementById('cal-m-busca').style.display = 'none';
  if(window.lucide && lucide.createIcons) lucide.createIcons();
}
function calLimparCliente(){
  _calModalCli = null;
  document.getElementById('cal-m-cli').innerHTML = '';
  document.getElementById('cal-m-cli').style.display = 'none';
  const b = document.getElementById('cal-m-busca'); b.style.display = ''; b.focus();
}
function calBuscarCliente(){
  const q = dashNorm(document.getElementById('cal-m-busca').value);
  const lista = document.getElementById('cal-m-lista');
  if(q.length<1){ lista.innerHTML = ''; return; }
  const achados = state.clientes.filter(estaAtivo).filter(c=>{
    const num = typeof cartoesDoCliente==='function' ? cartoesDoCliente(c.id) : null;
    return dashNorm(c.nome).includes(q) || (num!=null && String(num).padStart(3,'0').includes(q.replace('#','')));
  }).slice(0,6);
  lista.innerHTML = achados.length===0 ? '<div class="cal-m-vazio">Nenhum cliente encontrado</div>'
    : achados.map(c=>{
        const num = typeof cartoesDoCliente==='function' ? cartoesDoCliente(c.id) : null;
        return '<button type="button" class="cal-m-op" onclick="calEscolherCliente('+c.id+')">'+(num!=null&&num!==''?'<span class="cal-num">#'+escapeHtml(String(num).padStart(3,'0'))+'</span> ':'')+escapeHtml(c.nome)+'</button>';
      }).join('');
}
function calAbrirModal(id){
  const a = id!=null ? calAg().find(x=>x.id==id) : null;
  document.getElementById('cal-m-id').value = a ? a.id : '';
  document.getElementById('cal-m-titulo').textContent = a ? 'Editar agendamento' : 'Agendar cliente';
  document.getElementById('cal-m-data').value = a ? a.data : calDiaSel();
  document.getElementById('cal-m-obs').value = a ? (a.obs||'') : '';
  document.getElementById('cal-m-remover').style.display = a ? '' : 'none';
  calTipoSet(a ? a.tipo : 'visita');
  document.getElementById('cal-m-lista').innerHTML = '';
  document.getElementById('cal-m-busca').value = '';
  if(a) calEscolherCliente(a.clienteId); else calLimparCliente();
  document.getElementById('modal-agenda').classList.add('open');
  if(window.lucide && lucide.createIcons) lucide.createIcons();
}
function calSalvarModal(){
  if(_calModalCli==null){ showToast('Escolha o cliente','red'); return; }
  const data = document.getElementById('cal-m-data').value;
  if(!data){ showToast('Escolha a data','red'); return; }
  const tipo = document.getElementById('cal-m-tipo').value || 'visita';
  const obs = document.getElementById('cal-m-obs').value.trim();
  const id = document.getElementById('cal-m-id').value;
  if(id){
    const a = calAg().find(x=>x.id==id);
    if(a){ if(a.data!==data || a.tipo!==tipo) a.status = 'agendado'; a.clienteId = Number(_calModalCli); a.data = data; a.tipo = tipo; a.obs = obs; }
  } else {
    calAg().push({id:calNovoId(), clienteId:Number(_calModalCli), data, tipo, status:'agendado', obs, criadoEm:today()});
  }
  calSalvarLocal();
  closeModal('modal-agenda');
  calSel = (data===today()) ? null : data;
  calMes = calDiaSel().slice(0,7);
  calRenderTudo(true);
  showToast('Agendado para '+fmtDate(data));
}
function calRemoverModal(){
  const id = document.getElementById('cal-m-id').value; if(!id) return;
  if(!confirm('Remover este agendamento?')) return;
  if(typeof fcAoRemoverAgenda==='function') fcAoRemoverAgenda(calAg().find(x=>x.id==id));
  state.agenda = calAg().filter(x=>x.id!=id);
  calSalvarLocal();
  closeModal('modal-agenda');
  calRenderTudo(true);
  showToast('Agendamento removido');
}

// ───────── Orquestra tudo ─────────
function calRenderTudo(forcar){
  if(!document.getElementById('cal-wrap')) return;
  if(forcar || !_calAgg) _calAgg = calAgregar();
  calRenderCalendario(_calAgg);
  calAtualizarCards(_calAgg);
  calRenderAgendados(_calAgg);
  // v5.100.10: o Meu dia lê a mesma agenda — se estiver aberto, acompanha
  const pgMd = document.getElementById('page-meudia');
  if(pgMd && pgMd.classList.contains('active') && typeof renderMeuDia==='function') renderMeuDia();
  if(window.lucide && typeof lucide.createIcons==='function') lucide.createIcons();
}

// ============ VISITA MENSAL AUTOMÁTICA (v5.100.6) ============
// Cliente com "Visita mensal automática" ligada ganha uma visita no calendário no mesmo dia da última compra, no mês seguinte
// (se esse dia já passou, no próximo mês em que ele cair a partir de hoje). Não repete: guarda em cliente.visitaMensalUltima
// a data já gerada — se você apagar ou mudar a visita, ela NÃO volta sozinha. Só cria se o cliente não tiver outra visita
// marcada daqui para frente.
function visitaMensalGarantir(){
  if(typeof relSomaMeses !== 'function') return;
  const hoje = today();
  let criou = 0;
  (state.clientes||[]).forEach(c=>{
    if(!c.visitaMensal || !estaAtivo(c)) return;
    const datas = (state.vendas||[]).filter(v=>v.clienteId===c.id && v.tipo!=='orcamento' && v.data).map(v=>String(v.data).slice(0,10)).sort();
    if(!datas.length) return;
    let alvo = relProximaPrevista(datas[datas.length-1]);
    let guarda = 0;
    while(alvo < hoje && guarda++ < 24) alvo = relSomaMeses(alvo, 1);
    if(c.visitaMensalUltima === alvo) return;
    if(calAg().some(a=>a.clienteId==c.id && a.tipo==='visita' && a.status!=='faltou' && a.data>=hoje)) return;
    calAg().push({id:calNovoId(), clienteId:c.id, data:alvo, tipo:'visita', status:'agendado', obs:'Visita mensal', auto:'mensal', criadoEm:hoje});
    c.visitaMensalUltima = alvo;
    criou++;
  });
  if(criou) marcarAlterado();
  return criou;
}

// ============ LISTA DE CARGA E ROTEIRO DO DIA (v5.100.7) ============
// Só leem o calendário, as vendas e os cadastros; não gravam nada.
function calModalDia(id, titulo){
  if(!document.getElementById(id)){
    const w = document.createElement('div');
    w.innerHTML = '<div class="modal-overlay" id="'+id+'"><div class="modal"><div class="modal-header"><h3 id="'+id+'-t"></h3><button class="modal-close" onclick="closeModal(\''+id+'\')"><i data-lucide="x" class="ic"></i></button></div><div class="modal-body" id="'+id+'-b"></div></div></div>';
    document.body.appendChild(w.firstElementChild);
  }
  document.getElementById(id+'-t').textContent = titulo;
  return document.getElementById(id+'-b');
}
// Clientes do dia, sem quem faltou. tipos: ['visita'] ou ['visita','cobranca']
function calClientesDoDiaLista(d, tipos){
  const A = _calAgg || calAgregar();
  const vistos = new Set(), out = [];
  calItensDoDia(A, d, today()).forEach(i=>{
    if(i.st==='faltou' || tipos.indexOf(i.tipo)<0 || vistos.has(String(i.clienteId))) return;
    const c = getCliente(i.clienteId); if(!c) return;
    vistos.add(String(i.clienteId)); out.push(c);
  });
  return out;
}

// ── Lista de carga: soma do que cada cliente agendado para VISITA comprou na última compra ──
function calUltimaCompra(clienteId){
  const vs = (state.vendas||[]).filter(v=>v.clienteId==clienteId && v.tipo!=='orcamento' && v.data && (v.itens||[]).length)
    .sort((a,b)=>String(b.data).localeCompare(String(a.data)) || (Number(b.id)||0)-(Number(a.id)||0));
  return vs[0] || null;
}
function calCargaDados(d){
  const clientes = calClientesDoDiaLista(d, ['visita']);
  const total = {}, porCliente = [], semHistorico = [];
  clientes.forEach(c=>{
    const v = calUltimaCompra(c.id);
    if(!v){ semHistorico.push(c.nome); return; }
    const linhas = [];
    (v.itens||[]).forEach(it=>{
      if(it.brinde || !(it.qtd>0)) return;
      const nome = nomeItemVenda(it);
      const k = it.avulso ? 'a:'+nome : (it.produtoId+'|'+(it.varianteId||''));
      const o = total[k] || (total[k] = {nome, qtd:0, clientes:0});
      o.qtd += it.qtd; o.clientes++;
      linhas.push(it.qtd+'× '+nome);
    });
    porCliente.push({nome:c.nome, data:v.data, linhas});
  });
  return {clientes, total:Object.values(total).sort((a,b)=>b.qtd-a.qtd || a.nome.localeCompare(b.nome,'pt-BR')), porCliente, semHistorico};
}
function calCargaTexto(d, D){
  let t = 'Carga do dia '+fmtDate(d)+'\n';
  D.total.forEach(x=>{ t += '• '+x.qtd+'× '+x.nome+'\n'; });
  if(D.semHistorico.length) t += '\nSem compra anterior: '+D.semHistorico.join(', ')+'\n';
  return t;
}
function calCargaAbrir(){
  const d = calDiaSel(), D = calCargaDados(d);
  const b = calModalDia('modal-carga', 'Lista de carga · '+calCurto(d));
  if(!D.clientes.length){
    b.innerHTML = '<p style="color:var(--muted)">Nenhuma visita agendada para este dia.</p>';
  } else {
    b.innerHTML =
      '<div style="font-size:13px;margin-bottom:10px">'+D.clientes.length+' cliente'+(D.clientes.length!==1?'s':'')+' com visita · pela <strong>última compra</strong> de cada um</div>'
      +(D.total.length
        ? '<div class="table-card"><table><thead><tr><th>Produto</th><th style="text-align:right">Levar</th><th style="text-align:right">Clientes</th></tr></thead><tbody>'
          +D.total.map(x=>'<tr><td>'+escapeHtml(x.nome)+'</td><td style="text-align:right"><strong>'+x.qtd+'</strong></td><td style="text-align:right;color:var(--muted)">'+x.clientes+'</td></tr>').join('')
          +'</tbody></table></div>'
        : '<p style="color:var(--muted)">Nenhum cliente deste dia tem compra anterior.</p>')
      +(D.semHistorico.length?'<p style="font-size:12.5px;color:var(--muted);margin-top:10px">Sem compra anterior (não entram na soma): '+D.semHistorico.map(escapeHtml).join(', ')+'</p>':'')
      +(D.porCliente.length?'<details style="margin-top:12px"><summary style="cursor:pointer;font-size:13px">Ver por cliente</summary>'
          +D.porCliente.map(x=>'<div style="font-size:12.5px;padding:6px 0;border-top:1px dashed var(--border)"><strong>'+escapeHtml(x.nome)+'</strong> <span style="color:var(--muted)">(compra de '+fmtDate(x.data)+')</span><div style="color:var(--muted)">'+x.linhas.map(escapeHtml).join(' · ')+'</div></div>').join('')
          +'</details>':'')
      +'<div style="margin-top:14px;display:flex;gap:8px;justify-content:flex-end"><button class="btn btn-outline btn-sm" onclick="calCargaCopiar()"><i data-lucide="copy" class="ic"></i>Copiar lista</button></div>';
  }
  document.getElementById('modal-carga').classList.add('open');
  if(window.lucide && lucide.createIcons) lucide.createIcons();
}
function calCargaCopiar(){ const d = calDiaSel(); copiarTexto(calCargaTexto(d, calCargaDados(d)), 'Lista copiada!'); }

// ── Roteiro do dia: agrupa por rota; dentro da rota, respeita a "ordem de visita" e organiza o resto pelo mais próximo ──
let _calRot = null; // {pts:[{lat,lng}], pos, volta}
function calRoteiroAbrir(){
  const d = calDiaSel();
  if(!calClientesDoDiaLista(d, ['visita','cobranca']).length){ showToast('Ninguém agendado neste dia','red'); return; }
  const pf = state.pontoPartida;
  if(state.partidaModo==='fixo' && pf && typeof pf.lat==='number'){ calRoteiroMontar(d, {lat:pf.lat,lng:pf.lng}); return; }
  if(!navigator.geolocation){ calRoteiroMontar(d, null); return; }
  showToast('Pegando sua localização…','');
  navigator.geolocation.getCurrentPosition(
    p=>calRoteiroMontar(d, {lat:p.coords.latitude,lng:p.coords.longitude}),
    ()=>{ showToast('Sem GPS agora: a rota parte de uma das paradas','red'); calRoteiroMontar(d, null); },
    {enableHighAccuracy:false,timeout:10000,maximumAge:120000}
  );
}
function calRoteiroMontar(d, pos){
  const clientes = calClientesDoDiaLista(d, ['visita','cobranca']);
  const grupos = new Map();
  clientes.forEach(c=>{ const k = c.rotaId ? String(c.rotaId) : 'none'; if(!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(c); });
  const chaves = [...grupos.keys()].sort((a,b)=>{
    if(a==='none') return 1; if(b==='none') return -1;
    const ia = state.rotas.findIndex(r=>String(r.id)===a), ib = state.rotas.findIndex(r=>String(r.id)===b);
    return ia-ib;
  });
  let atual = pos, km = 0;
  const seq = []; // {c, rotaNome}
  chaves.forEach(k=>{
    const lista = grupos.get(k), rota = k==='none' ? null : getRota(k), rotaNome = rota ? rota.nome : 'Sem rota';
    const comOrdem = lista.filter(c=>c.rotaOrdem>0).sort((a,b)=>a.rotaOrdem-b.rotaOrdem);
    const resto = lista.filter(c=>!(c.rotaOrdem>0));
    const comPin = resto.filter(clienteTemPin), semPin = resto.filter(c=>!clienteTemPin(c)).sort((a,b)=>String(a.nome).localeCompare(String(b.nome),'pt-BR'));
    const empilha = c=>{ if(clienteTemPin(c)){ if(atual) km += geoKm(atual, c); atual = {lat:c.lat, lng:c.lng}; } seq.push({c, rotaNome}); };
    comOrdem.forEach(empilha);
    const r = ordenarRotaCurta(atual, comPin.map(c=>({id:c.id,lat:c.lat,lng:c.lng})));
    r.ordem.forEach(pt=>{ empilha(comPin.find(c=>c.id===pt.id)); });
    semPin.forEach(empilha);
  });
  const pts = seq.filter(x=>clienteTemPin(x.c)).map(x=>({lat:x.c.lat,lng:x.c.lng}));
  const volta = !!(state.voltarInicio && pos);
  if(volta && pts.length) km += geoKm(pts[pts.length-1], pos);
  _calRot = {pts, pos, volta};
  const semLoc = seq.filter(x=>!clienteTemPin(x.c)).length;
  const T = volta ? MEUDIA_MAX_TRECHO-1 : MEUDIA_MAX_TRECHO, nTrechos = Math.ceil(pts.length/T);
  const b = calModalDia('modal-roteiro', 'Roteiro · '+calCurto(d));
  let ultimaRota = null, n = 0;
  b.innerHTML =
    '<div style="font-size:13px;margin-bottom:10px">'+seq.length+' parada'+(seq.length!==1?'s':'')+(pts.length?' · ~'+km.toFixed(1).replace('.',',')+' km em linha reta':'')+(pos?'':' · sem ponto de partida (parte de uma parada)')+'</div>'
    +(semLoc?'<div style="font-size:12.5px;color:#E3C16F;margin-bottom:10px">⚠️ '+semLoc+' cliente'+(semLoc>1?'s':'')+' sem localização salva: ficam no fim da rota e fora do mapa.</div>':'')
    +seq.map(x=>{
      n++;
      const cab = x.rotaNome!==ultimaRota ? '<div style="font-weight:700;font-size:12px;color:var(--gold);margin:10px 0 2px;text-transform:uppercase;letter-spacing:.04em">'+escapeHtml(x.rotaNome)+'</div>' : '';
      ultimaRota = x.rotaNome;
      const end = [x.c.end, x.c.referencia].filter(Boolean).join(' — ');
      return cab+'<div style="display:flex;gap:8px;align-items:flex-start;padding:6px 0;border-top:1px dashed var(--border)"><span style="color:var(--muted);font-weight:700;min-width:22px">'+n+'.</span>'
        +'<div style="flex:1;min-width:0"><div style="font-weight:600">'+escapeHtml(x.c.nome)+(clienteTemPin(x.c)?'':' <span class="badge badge-gray">sem localização</span>')+'</div>'
        +(end?'<div style="font-size:12px;color:var(--muted)">'+escapeHtml(end)+'</div>':'')+'</div>'
        +((clienteTemPin(x.c)||x.c.locLink||x.c.end)?'<button class="btn btn-outline btn-sm" onclick="meuDiaIrAte('+x.c.id+')" title="Ir até lá">🧭</button>':'')+'</div>';
    }).join('')
    +(nTrechos?'<div style="margin-top:14px;display:flex;flex-wrap:wrap;gap:8px">'
        +Array.from({length:nTrechos},(_,k)=>'<button class="btn btn-primary btn-sm" onclick="calRoteiroTrecho('+k+')"><i data-lucide="map" class="ic"></i>Abrir '+(nTrechos>1?'trecho '+(k+1)+' de '+nTrechos+' ':'')+'no mapa</button>').join('')+'</div>'
        +(nTrechos>1?'<div style="font-size:11.5px;color:var(--muted);margin-top:6px">O Google Maps aceita até '+MEUDIA_MAX_TRECHO+' paradas por trajeto, por isso a rota vem em trechos.</div>':''):'');
  document.getElementById('modal-roteiro').classList.add('open');
  if(window.lucide && lucide.createIcons) lucide.createIcons();
}
function calRoteiroTrecho(k){
  if(!_calRot) return;
  const {pts, pos, volta} = _calRot, T = volta ? MEUDIA_MAX_TRECHO-1 : MEUDIA_MAX_TRECHO;
  const ini = k*T, grupo = pts.slice(ini, ini+T); if(!grupo.length) return;
  const origem = k===0 ? pos : pts[ini-1];
  const ultimo = (ini+T) >= pts.length;
  window.open(meuDiaMapsUrl(origem, grupo, (volta&&ultimo)?pos:null), '_blank');
}
