// ============ COBRANÇA: ESCOLHA DO VALOR, MENSAGEM NOVA E DESCONTOS (v5.100.1) ============
// • cobrarWhatsapp(id) agora abre uma folha para escolher o valor ANTES de enviar:
//   Vencido · Próxima parcela · Total em aberto · Quitar com desconto · Antecipar com desconto · Outro valor.
//   A escolha vale só para aquele envio: não altera dívida nem parcelas.
// • A mensagem tem um bloco por compra ou renegociação (origem no título, parcelas embaixo).
// • O Pix copia e cola vai em mensagem separada (o WhatsApp só aceita uma mensagem por vez).
// • Descontos (Regras de crédito): quitar tudo = % sobre o total em aberto; antecipar = % sobre a
//   própria parcela que ainda não venceu. Juros e multa nunca entram no desconto.
// • Ao receber (modal Registrar Pagamento), o desconto vira um segundo registro em state.pagamentos
//   (forma 'Desconto', desconto:true, descontoDe:<id do pagamento>). Ele baixa a dívida igual a um
//   pagamento, mas NÃO entra no caixa e é abatido do lucro.

let cobCtx = null;

function descontoCfg(){
  const c = creditoCfg();
  return {quita: Math.max(0, Number(c.descontoQuitaPct)||0), antecipa: Math.max(0, Number(c.descontoAntecipaPct)||0)};
}
// "dd/mm" no ano atual; "dd/mm/aaaa" nos outros
function cobData(d){
  if(!d) return '';
  const [y,m,dd] = String(d).split('-');
  return y===today().slice(0,4) ? dd+'/'+m : dd+'/'+m+'/'+y;
}
function cobUnidadesAbertas(clienteId){
  return getUnidadesFiadoFlat()
    .filter(u=>u.clienteId==clienteId && u.status!=='pago' && u.valorRestante>0.009)
    .sort((a,b)=>(a.vencimento||'').localeCompare(b.vencimento||'')||(a.data||'').localeCompare(b.data||'')||((a.parcelaNum||0)-(b.parcelaNum||0)));
}
function cobItensTxt(v){
  return (v.itens||[]).filter(it=>!it.brinde).map(it=>nomeItemVenda(it)+' ('+it.qtd+'x)').join(', ') || 'Venda';
}
function cobParcelaTxt(u){ return u.parcelaNum ? 'Parcela '+u.parcelaNum+'/'+u.parcelaTotal : 'Valor total'; }

// Opções de valor para o cliente (mesma conta usada na folha e na mensagem)
function cobOpcoes(clienteId){
  const hoje = today();
  const saldo = round2(getSaldoCliente(clienteId));
  const agora = valorDevidoAgora(clienteId, hoje);
  const abertas = cobUnidadesAbertas(clienteId);
  const dc = descontoCfg();
  // a próxima parcela só faz sentido quando nada está devido agora (os pagamentos baixam do mais antigo ao mais novo)
  const prox = agora<=0.009 ? abertas.find(u=>u.vencimento && u.vencimento>hoje) : null;
  const proxEhUltima = prox && prox.valorRestante >= saldo-0.009;
  const tudoVencido = agora >= saldo-0.009;
  const op = [];
  if(agora>0.009 && !tudoVencido){
    const nAtraso = abertas.filter(u=>u.vencimento && u.vencimento<hoje).length;
    op.push({id:'vencido', rotulo:'Pagar o que venceu', valor:agora, detalhe:nAtraso>0?nAtraso+' parcela'+(nAtraso!==1?'s':'')+' em atraso':'vence hoje'});
  }
  if(prox && !proxEhUltima){
    op.push({id:'proxima', rotulo:'Próxima parcela', valor:round2(prox.valorRestante), detalhe:cobParcelaTxt(prox)+' · '+cobData(prox.vencimento), un:prox});
  }
  if(saldo>0.009){
    op.push({id:'total', rotulo:'Total em aberto', valor:saldo, detalhe:tudoVencido?'tudo já venceu':'quitar tudo, sem desconto'});
  }
  if(saldo>0.009 && dc.quita>0){
    const d = round2(saldo*dc.quita/100);
    op.push({id:'quita', rotulo:'Quitar tudo com '+dc.quita+'% de desconto', valor:round2(saldo-d), desconto:d, pct:dc.quita, detalhe:'economia de '+fmt(d)});
  }
  if(prox && !proxEhUltima && dc.antecipa>0){
    const d = round2(prox.valorRestante*dc.antecipa/100);
    op.push({id:'antecipa', rotulo:'Antecipar '+cobParcelaTxt(prox).toLowerCase()+' com '+dc.antecipa+'%', valor:round2(prox.valorRestante-d), desconto:d, pct:dc.antecipa, detalhe:'economia de '+fmt(d), un:prox});
  }
  op.push({id:'outro', rotulo:'Outro valor', valor:0, detalhe:'você digita'});
  const padrao = agora>0.009 ? (tudoVencido?'total':'vencido') : ((prox&&!proxEhUltima)?'proxima':'total');
  return {saldo, agora, hoje, abertas, opcoes:op, padrao, tudoVencido};
}

// ───────── Mensagem ─────────
function cobMontar(clienteId, escolha){
  // escolha: {id, valor, desconto, pct, un}
  const c = getCliente(clienteId);
  const O = cobOpcoes(clienteId);
  const {saldo, hoje, abertas} = O;
  const origemDe = (rid, vistos)=>{
    vistos = vistos || new Set(); if(vistos.has(rid)) return []; vistos.add(rid);
    let vs = state.vendas.filter(v=>v.renegociadaId===rid);
    (state.renegociacoes||[]).filter(r=>r.substituidaPor===rid).forEach(r=>{ vs = vs.concat(origemDe(r.id, vistos)); });
    return vs;
  };
  // um bloco por compra ou renegociação
  const grupos = new Map();
  abertas.forEach(u=>{
    const k = u.renegociacaoId ? 'r'+u.renegociacaoId : 'v'+u.vendaId;
    if(!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(u);
  });
  const quandoDe = u=>{
    if(!u.vencimento) return 'sem data';
    if(u.vencimento<hoje){ const n = diasEntre(u.vencimento, hoje); return 'venceu '+cobData(u.vencimento)+' (há '+n+' dia'+(n!==1?'s':'')+')'; }
    if(u.vencimento===hoje) return 'vence hoje';
    return cobData(u.vencimento);
  };
  const parcial = u=>u.valorPago>0.009;
  const linha = u=>'• '+cobParcelaTxt(u)+' — '+quandoDe(u)+' — '+(parcial(u) ? fmt(u.valorRestante)+' (restante de '+fmt(u.valor)+')' : fmt(u.valor));
  const linhaDoc = u=>({l:cobParcelaTxt(u)+' — '+quandoDe(u), v:parcial(u)?fmt(u.valorRestante):fmt(u.valor), cor:(u.vencimento&&u.vencimento<hoje)?'red':(u.vencimento===hoje?'gold':undefined)});
  const docSecoes = [];
  const blocos = [];
  grupos.forEach((us, k)=>{
    let titulo;
    if(k[0]==='r'){
      const r = (state.renegociacoes||[]).find(x=>x.id==us[0].renegociacaoId);
      const vs = (r ? origemDe(r.id) : []).sort((a,b)=>(a.data||'').localeCompare(b.data||''));
      titulo = '🔁 *Renegociação de '+cobData((r&&r.data)||us[0].data)+'*';
      if(vs.length===1) titulo += ' — referente à compra de '+cobData(vs[0].data)+': '+cobItensTxt(vs[0])+' = '+fmt(vs[0].total);
      else if(vs.length>1) titulo += ' — referente a:\n'+vs.map(v=>'_• '+cobData(v.data)+' — '+cobItensTxt(v)+' = '+fmt(v.total)+'_').join('\n');
    } else {
      const v = state.vendas.find(x=>x.id===us[0].vendaId);
      titulo = '🛒 *Compra de '+cobData(v?v.data:us[0].data)+':* '+(v?cobItensTxt(v):'Venda');
    }
    const atraso = us.filter(u=>u.vencimento&&u.vencimento<hoje);
    const venceHoje = us.filter(u=>u.vencimento===hoje);
    const semData = us.filter(u=>!u.vencimento);
    const aVencer = us.filter(u=>u.vencimento&&u.vencimento>hoje);
    const partes = [titulo];
    if(atraso.length) partes.push('⚠️ *Em atraso*\n'+atraso.map(linha).join('\n'));
    if(venceHoje.length) partes.push('🔔 *Vence hoje*\n'+venceHoje.map(linha).join('\n'));
    if(semData.length) partes.push('📋 *Em aberto*\n'+semData.map(linha).join('\n'));
    if(aVencer.length) partes.push('📅 *A vencer*\n'+aVencer.map(linha).join('\n'));
    blocos.push(partes.join('\n\n'));
    docSecoes.push({titulo:docLimpa(titulo).replace(/\*/g,''), linhas:us.map(linhaDoc)});
  });
  const lista = blocos.length ? blocos.join('\n\n———\n\n') : '• Saldo em aberto = '+fmt(saldo);

  // destaque do valor escolhido
  const total = 'Total em aberto: '+fmt(saldo);
  let destaque;
  switch(escolha.id){
    case 'vencido': destaque = '💰 *Para pagar hoje: '+fmt(escolha.valor)+'*\n'+total; break;
    case 'proxima': destaque = '💰 *Próximo vencimento: '+cobData(escolha.un.vencimento)+' — '+fmt(escolha.valor)+'*\n'+total; break;
    case 'quita': destaque = '🎁 *Quitando hoje você paga '+fmt(escolha.valor)+'*\n('+escolha.pct+'% de desconto — economia de '+fmt(escolha.desconto)+')\n'+total; break;
    case 'antecipa': destaque = '🎁 *Antecipando a '+cobParcelaTxt(escolha.un).toLowerCase()+' ('+cobData(escolha.un.vencimento)+') você paga '+fmt(escolha.valor)+'*\n('+escolha.pct+'% de desconto — economia de '+fmt(escolha.desconto)+')\n'+total; break;
    case 'total': destaque = O.tudoVencido ? '💰 *Total em aberto: '+fmt(saldo)+'*' : '💰 *Para quitar tudo hoje: '+fmt(saldo)+'*\n'+total; break;
    default: destaque = '💰 *Para pagar hoje: '+fmt(escolha.valor)+'*\n'+total;
  }
  // encargos de atraso (nunca entram no desconto)
  const enc = calcEncargosCliente(clienteId);
  let encTxt = '';
  if(enc.total>0 && (escolha.id==='vencido'||escolha.id==='total'||escolha.id==='quita'||escolha.id==='outro')){
    encTxt = '\n\n⚠️ *Encargos de atraso:* '+fmt(enc.total)+'\n(multa '+fmt(enc.multa)+' + juros '+fmt(enc.juros)+')'
      + (escolha.id==='quita' ? '\nOs encargos não entram no desconto.\n*Total com encargos: '+fmt(escolha.valor+enc.total)+'*' : '\n*Total com encargos: '+fmt(saldo+enc.total)+'*');
  }
  const enderecoLinha = (c.end||c.referencia) ? '\n📍 Endereço: '+(c.end||'')+((c.end&&c.referencia)?' — ':'')+(c.referencia||'') : '';
  // Pix: valor escolhido (+ encargos quando a opção cobra o vencido/total e o Pix está configurado para incluí-los)
  let pixTxt = '', pixPayloadTxt = '';
  if(pixDisponivel() && escolha.valor>0.009){
    const somaEnc = encargosCfg().pixComEncargos && (escolha.id==='vencido'||escolha.id==='total'||escolha.id==='quita');
    const valorPix = round2(escolha.valor + (somaEnc ? enc.total : 0));
    const p = getPixCfg();
    pixPayloadTxt = pixPayload(valorPix, p);
    pixTxt = '\n\n💳 *Pix*'+(p.nome?' — '+p.nome:'')+' ('+pixTipoNome(p.tipo)+': '+pixChaveExibicao(p)+')\nO código copia e cola vai na próxima mensagem 👇';
  }
  // modelo do print (mesmo conteúdo da mensagem, no padrão visual único)
  const tot = fmt(saldo);
  let docDest;
  switch(escolha.id){
    case 'vencido': docDest = {l:'Para pagar hoje', v:fmt(escolha.valor), cor:'gold', sub:'Total em aberto: '+tot}; break;
    case 'proxima': docDest = {l:'Próximo vencimento '+cobData(escolha.un.vencimento), v:fmt(escolha.valor), cor:'gold', sub:'Total em aberto: '+tot}; break;
    case 'quita': docDest = {l:'Quitando hoje você paga', v:fmt(escolha.valor), cor:'green', sub:escolha.pct+'% de desconto — economia de '+fmt(escolha.desconto)+' · Total em aberto: '+tot}; break;
    case 'antecipa': docDest = {l:'Antecipando a '+cobParcelaTxt(escolha.un).toLowerCase()+' você paga', v:fmt(escolha.valor), cor:'green', sub:escolha.pct+'% de desconto — economia de '+fmt(escolha.desconto)+' · Total em aberto: '+tot}; break;
    case 'total': docDest = O.tudoVencido ? {l:'Total em aberto', v:tot, cor:'red'} : {l:'Para quitar tudo hoje', v:tot, cor:'gold'}; break;
    default: docDest = {l:'Para pagar hoje', v:fmt(escolha.valor), cor:'gold', sub:'Total em aberto: '+tot};
  }
  const docSecs = docSecoes.slice();
  if(encTxt) docSecs.push({titulo:'ENCARGOS DE ATRASO', linhas:[{l:'Multa', v:fmt(enc.multa)}, {l:'Juros', v:fmt(enc.juros)}]
    .concat(escolha.id==='quita' ? [{nota:'Os encargos não entram no desconto.'}] : [])
    .concat([{sep:true}, {total:true, l:'Total com encargos', v:fmt(escolha.id==='quita' ? escolha.valor+enc.total : saldo+enc.total), cor:'red'}])});
  const docObj = {sub:'Cobrança', cliente:docClienteBloco(c), secoes:docSecs, destaque:docDest};
  if(pixPayloadTxt) docObj.pix = Object.assign(docPixCard(), {nota:'O código copia e cola vai na próxima mensagem'});
  const msg = 'Olá '+c.nome+'! 👋'+enderecoLinha+'\n\nPassando para lembrar do seu saldo em aberto.\n\n'+lista+'\n\n'+destaque+encTxt+pixTxt+'\n\nQualquer dúvida estou à disposição! 😊';
  return {msg, pix:pixPayloadTxt, doc:docObj};
}

// ───────── Folha de escolha do valor ─────────
function cobrarWhatsapp(clienteId){ cobAbrir(clienteId); }
function cobAbrir(clienteId){
  const c = getCliente(clienteId);
  const O = cobOpcoes(clienteId);
  if(O.saldo<=0.009){ showToast('Cliente sem saldo em aberto','red'); return; }
  cobCtx = {clienteId, O, sel:O.padrao, outro:'', pix:''};
  document.getElementById('cob-titulo').textContent = 'Cobrar '+c.nome;
  document.getElementById('cob-resumo').textContent = 'Saldo em aberto '+fmt(O.saldo)+(O.agora>0.009?' · vencido/devido agora '+fmt(O.agora):' · nada vencido');
  const lem = document.getElementById('cob-lembrar'); if(lem) lem.checked = false;
  cobRender();
  document.getElementById('modal-cobranca').classList.add('open');
}
function cobRender(){
  const el = document.getElementById('cob-opcoes'); if(!el||!cobCtx) return;
  el.innerHTML = cobCtx.O.opcoes.map(o=>{
    const on = o.id===cobCtx.sel;
    const desc = o.id==='quita'||o.id==='antecipa';
    return '<div class="cob-op'+(on?' on':'')+(desc?' desc':'')+'" onclick="cobSel(\''+o.id+'\')">'
      +'<span class="cob-radio"></span>'
      +'<div class="cob-info"><div class="cob-rot">'+escapeHtml(o.rotulo)+'</div><div class="cob-det">'+escapeHtml(o.detalhe||'')+'</div></div>'
      +(o.id==='outro'
        ? '<input class="form-control cob-in" id="cob-outro" type="number" step="0.01" inputmode="decimal" placeholder="0,00" value="'+(cobCtx.outro||'')+'" onclick="event.stopPropagation();cobSel(\'outro\')" oninput="cobCtx.outro=this.value">'
        : '<div class="cob-val">'+fmt(o.valor)+'</div>')
      +'</div>';
  }).join('');
}
function cobSel(id){ if(!cobCtx) return; cobCtx.sel = id; cobRender(); if(id==='outro'){ const i = document.getElementById('cob-outro'); if(i) i.focus(); } }
function cobEscolhaAtual(){
  const o = cobCtx.O.opcoes.find(x=>x.id===cobCtx.sel);
  if(!o) return null;
  if(o.id==='outro'){
    const v = round2(parseFloat(cobCtx.outro)||0);
    if(!(v>0)){ showToast('Digite o valor a cobrar','red'); return null; }
    if(v>cobCtx.O.saldo+0.009){ showToast('Valor maior que o saldo em aberto','red'); return null; }
    return {id:'outro', valor:v};
  }
  return o;
}
async function cobEnviar(modo){
  if(!cobCtx) return;
  const esc = cobEscolhaAtual(); if(!esc) return;
  const clienteId = cobCtx.clienteId;
  const r = cobMontar(clienteId, esc);
  const lembrar = !!(document.getElementById('cob-lembrar') && document.getElementById('cob-lembrar').checked);
  closeModal('modal-cobranca');
  await envioDocEnviar({titulo:'Cobrança', clienteId, valor:esc.valor, texto:r.msg, doc:()=>r.doc, pix:r.pix, nomeArq:'cobranca',
    aoEnviar:()=>{ registrarCobranca(clienteId); if(lembrar) cobAgendarLembrete(clienteId); }}, modo || 'texto');
}
// "Cobrar de novo em 3 dias": cria o agendamento de cobrança no calendário
function cobAgendarLembrete(clienteId){
  const data = calAddDias(today(), 3);
  if(!calAg().some(a=>a.clienteId==clienteId && a.data===data && a.tipo==='cobranca' && a.status!=='faltou')){
    calAg().push({id:calNovoId(), clienteId:Number(clienteId), data, tipo:'cobranca', status:'agendado', obs:'Cobrar de novo', criadoEm:today()});
    marcarAlterado();
    if(typeof calRenderTudo==='function') calRenderTudo(true);
  }
  showToast('Cobrança agendada para '+fmtDate(data),'green');
}

// ───────── Desconto ao receber (modal Registrar Pagamento) ─────────
function pagDescontoMontar(clienteId){
  const wrap = document.getElementById('pag-desc-wrap'); if(!wrap) return;
  const inp = document.getElementById('pag-desconto'); if(inp) inp.value = '';
  const O = cobOpcoes(clienteId);
  const btns = O.opcoes.filter(o=>o.id==='quita'||o.id==='antecipa');
  wrap.style.display = btns.length ? '' : 'none';
  document.getElementById('pag-desc-btns').innerHTML = btns.map(o=>
    '<button type="button" class="btn btn-outline btn-sm" onclick="pagAplicarDesconto(\''+o.id+'\')">'+(o.id==='quita'?'Quitar tudo −'+o.pct+'%':'Antecipar parcela −'+o.pct+'%')+'</button>'
  ).join('');
}
function pagAplicarDesconto(tipo){
  const clienteId = document.getElementById('pag-cliente-id').value;
  const o = cobOpcoes(clienteId).opcoes.find(x=>x.id===tipo); if(!o) return;
  document.getElementById('pag-valor').value = o.valor.toFixed(2);
  document.getElementById('pag-desconto').value = o.desconto.toFixed(2);
  const obs = document.getElementById('pag-obs');
  if(obs && !obs.value) obs.value = tipo==='quita' ? 'Quitação com '+o.pct+'% de desconto' : 'Antecipação da '+cobParcelaTxt(o.un).toLowerCase()+' com '+o.pct+'% de desconto';
  // antecipação não cobra encargos (nada está vencido); na quitação o encargo calculado continua valendo
  if(tipo==='antecipa'){ const e = document.getElementById('pag-encargo'); if(e) e.value = ''; }
  calcRestante();
}
