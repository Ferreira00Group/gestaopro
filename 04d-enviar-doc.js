// ============ ENVIO PADRONIZADO: TEXTO OU PRINT (v5.100.2) ============
// Um módulo só para toda mensagem/comprovante que sai para o cliente:
//   • envioDocAbrir(opts)   → abre a folha "Enviar como: Texto ou Print"
//   • envioDocEnviar(opts, 'texto'|'print') → envia direto (cobrança e Atendimento já têm os dois botões)
//   • docDesenhar(...)      → desenha o print (cartão escuro com dourado) a partir de um MODELO de dados
//
// opts = { titulo, clienteId (ou null), texto, doc (objeto ou função), pix (código copia e cola),
//          pixSoNoPrint (true = o texto já leva o Pix dentro; o código separado só vem depois do print),
//          nomeArq, aoEnviar(modo) }
//
// Modelo do documento (doc):
//   { sub, data, cliente:{nome, linha, rotulo}, secoes:[{titulo, linhas:[...]}],
//     destaque:{l, v, cor, sub}, pix:{titulo, chave, nome, nota}, mensagem:{texto, cor}, rodape }
//   linha: {l, v, cor} | {l, v, pill} | {nota, cor} | {sep:true} | {par, v} | {box, v} | {total:true, l, v, cor}
//   cores: 'red' 'green' 'gold' 'muted' 'text'

const DOC_COR = {red:'#E5604D', green:'#4CC38A', gold:'#F6B52A', muted:'#9A9AA6', text:'#FFFFFF'};
let _envioOpts = null;

function docLimpa(s){ return String(s==null?'':s).replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\uFE0F]/gu,'').replace(/\s+/g,' ').trim(); }
function docClienteBloco(c){ return {nome:c.nome, linha:(c.cartaoNum?('Cartão nº '+cartoesNum(c.cartaoNum)):'')}; }
function docPixCard(valorPix){
  if(!pixDisponivel()) return null;
  const cfg = getPixCfg();
  return {titulo:'PAGUE VIA PIX'+(cfg.tipo==='celular'?' (CELULAR)':''), chave:pixChaveExibicao(), nome:cfg.nome||''};
}

// ───────── Desenho do print ─────────
function docDesenhar(ctx, W, H, doc){
  const FONT = 'Inter, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
  const GOLD = DOC_COR.gold, GREEN = DOC_COR.green, RED = DOC_COR.red, MUTED = DOC_COR.muted, TEXT = DOC_COR.text, CARD = '#1A1A1E', BORDER = '#34343A';
  const PAD = 36, IW = W - PAD * 2;
  const set = (size, weight, color) => { ctx.font = `${weight} ${size}px ${FONT}`; ctx.fillStyle = color; };
  const esq = (txt, x, y) => { ctx.textAlign = 'left'; ctx.fillText(txt, x, y); };
  const dir = (txt, x, y) => { ctx.textAlign = 'right'; ctx.fillText(txt, x, y); };
  const cen = (txt, x, y) => { ctx.textAlign = 'center'; ctx.fillText(txt, x, y); };
  const cor = k => DOC_COR[k] || TEXT;
  ctx.textBaseline = 'alphabetic';

  if(H){
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#0B0B0D'); g.addColorStop(1, '#17140C');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  let y = 48;
  set(34, 800, TEXT); esq('Gestão', PAD, y + 12);
  const wG = ctx.measureText('Gestão').width;
  set(34, 800, '#000'); const wP = ctx.measureText('Pro').width;
  if(H){ const gg = ctx.createLinearGradient(PAD + wG + 6, 0, PAD + wG + wP + 24, 0); gg.addColorStop(0, '#F6B52A'); gg.addColorStop(1, '#C98C14'); ctx.fillStyle = gg; _cvRound(ctx, PAD + wG + 6, y - 22, wP + 18, 44, 10); ctx.fill(); }
  set(34, 800, '#000'); esq('Pro', PAD + wG + 15, y + 12);
  set(15, 600, MUTED); dir(doc.data || fmtDate(today()), W - PAD, y - 2);
  set(13, 600, MUTED); dir(doc.sub || '', W - PAD, y + 18);
  y += 40;
  if(H){ ctx.fillStyle = BORDER; ctx.fillRect(PAD, y, IW, 1); }
  y += 30;

  if(doc.cliente){
    set(13, 700, GOLD); esq(doc.cliente.rotulo || 'CLIENTE', PAD, y); y += 28;
    set(26, 800, TEXT);
    _cvQuebra(ctx, doc.cliente.nome, IW).forEach(l => { esq(l, PAD, y); y += 32; });
    if(doc.cliente.linha){ set(14, 600, MUTED); esq(doc.cliente.linha, PAD, y); y += 22; }
    y += 14;
  }

  const card = desenha => {
    const yIni = y;
    const h = desenha(yIni + 18, false);
    if(H){ ctx.fillStyle = CARD; _cvRound(ctx, PAD, yIni, IW, h + 36, 16); ctx.fill(); ctx.strokeStyle = BORDER; ctx.lineWidth = 1; ctx.stroke(); }
    desenha(yIni + 18, true);
    y = yIni + h + 36 + 14;
  };

  (doc.secoes || []).forEach(sec => card((yy, draw) => {
    let t = yy + 14;
    if(sec.titulo){
      set(12, 800, GOLD);
      _cvQuebra(ctx, sec.titulo, IW - 40).forEach(l => { if(draw) esq(l, PAD + 20, t); t += 17; });
      t += 12;
    }
    (sec.linhas || []).forEach(r => {
      if(r.sep){ t += 4; if(draw){ ctx.fillStyle = BORDER; ctx.fillRect(PAD + 20, t - 14, IW - 40, 1); } t += 8; return; }
      if(r.nota){
        set(14, 500, r.cor ? cor(r.cor) : MUTED);
        _cvQuebra(ctx, r.nota, IW - 40).forEach(l => { if(draw) esq(l, PAD + 20, t); t += 20; });
        t += 4; return;
      }
      if(r.par){
        if(draw){ set(14, 500, MUTED); esq(r.par, PAD + 20, t); const w = ctx.measureText(r.par).width; set(14, 800, TEXT); esq(String(r.v), PAD + 20 + w, t); }
        t += 24; return;
      }
      if(r.box){
        t += 6;
        if(draw){ ctx.fillStyle = 'rgba(76,195,138,.15)'; _cvRound(ctx, PAD + 20, t, IW - 40, 46, 12); ctx.fill(); ctx.strokeStyle = 'rgba(76,195,138,.6)'; ctx.lineWidth = 1.5; ctx.stroke(); set(18, 800, GREEN); esq(r.box, PAD + 36, t + 30); dir(String(r.v), W - PAD - 36, t + 30); }
        t += 46 + 12; return;
      }
      if(r.total){
        t += 14;
        if(draw){ set(18, 600, TEXT); esq(r.l, PAD + 20, t); set(26, 800, r.cor ? cor(r.cor) : GOLD); dir(String(r.v), W - PAD - 20, t + 2); }
        t += 28; return;
      }
      if(r.pill){
        if(draw){ set(17, 600, TEXT); esq(r.l, PAD + 20, t); const w1 = ctx.measureText(r.l).width; set(17, 800, TEXT); esq(String(r.v), PAD + 20 + w1, t); }
        ctx.font = `700 14px ${FONT}`; const wp = ctx.measureText(r.pill).width + 26;
        if(draw){ ctx.fillStyle = 'rgba(76,195,138,.16)'; _cvRound(ctx, W - PAD - 20 - wp, t - 20, wp, 30, 15); ctx.fill(); set(14, 700, GREEN); cen(r.pill, W - PAD - 20 - wp / 2, t); }
        t += 34; return;
      }
      const val = String(r.v == null ? '' : r.v);
      ctx.font = `700 17px ${FONT}`; const wv = ctx.measureText(val).width;
      if(draw){ set(17, 500, TEXT); esq(_cvTexto(ctx, String(r.l), IW - 40 - wv - 14), PAD + 20, t); set(17, 700, r.cor ? cor(r.cor) : TEXT); dir(val, W - PAD - 20, t); }
      t += 28;
    });
    t += 14;
    return t - yy;
  }));

  if(doc.destaque){
    const d = doc.destaque, yIni = y, h = d.sub ? 88 : 70;
    if(H){ ctx.fillStyle = 'rgba(255,255,255,.04)'; _cvRound(ctx, PAD, yIni, IW, h, 16); ctx.fill(); ctx.strokeStyle = BORDER; ctx.lineWidth = 1; ctx.stroke(); }
    set(17, 700, TEXT); esq(_cvTexto(ctx, d.l, IW * 0.55), PAD + 20, yIni + 43);
    set(26, 800, cor(d.cor)); dir(String(d.v), W - PAD - 20, yIni + 44);
    if(d.sub){ set(13, 500, MUTED); esq(_cvTexto(ctx, d.sub, IW - 40), PAD + 20, yIni + 72); }
    y = yIni + h + 14;
  }

  if(doc.pix){
    const p = doc.pix, yIni = y, h = p.nota ? 118 : 96;
    if(H){ ctx.fillStyle = 'rgba(246,181,42,.08)'; _cvRound(ctx, PAD, yIni, IW, h, 16); ctx.fill(); ctx.strokeStyle = 'rgba(246,181,42,.5)'; ctx.lineWidth = 1.5; ctx.stroke(); }
    set(12, 800, GOLD); esq(p.titulo, PAD + 20, yIni + 30);
    set(24, 800, TEXT); esq(p.chave, PAD + 20, yIni + 62);
    if(p.nome){ set(13, 500, MUTED); esq(_cvTexto(ctx, p.nome, IW - 40), PAD + 20, yIni + 83); }
    if(p.nota){ set(12, 500, MUTED); esq(_cvTexto(ctx, p.nota, IW - 40), PAD + 20, yIni + 105); }
    y = yIni + h + 14;
  }

  if(doc.mensagem){ set(18, 800, cor(doc.mensagem.cor)); cen(doc.mensagem.texto, W / 2, y + 26); y += 44; }
  y += 6; set(14, 500, MUTED); cen(doc.rodape || 'Obrigado pela preferência e parceria!', W / 2, y + 16); y += 40;
  return y;
}

async function docGerarImagem(doc){
  try{ if(document.fonts && document.fonts.ready) await document.fonts.ready; }catch(e){}
  const W = 720, ESC = 2;
  const medidor = document.createElement('canvas').getContext('2d');
  const H = Math.ceil(docDesenhar(medidor, W, 0, doc));
  const cv = document.createElement('canvas'); cv.width = W * ESC; cv.height = H * ESC;
  const ctx = cv.getContext('2d'); ctx.scale(ESC, ESC);
  docDesenhar(ctx, W, H, doc);
  return new Promise((ok, erro) => cv.toBlob(b => b ? ok(b) : erro(new Error('Falha ao gerar imagem')), 'image/png'));
}

// ───────── Envio ─────────
function envioDocTexto(opts){
  const c = opts.clienteId != null ? getCliente(opts.clienteId) : null;
  if(c) enviarWhatsOuCopiar(c, opts.texto);
  else abrirWhatsApp('', opts.texto);
}
async function envioDocImagem(opts){
  const doc = typeof opts.doc === 'function' ? opts.doc() : opts.doc;
  let blob;
  try{ blob = await docGerarImagem(doc); }
  catch(e){ showToast('Não consegui gerar o print','red'); return false; }
  const nomeArq = (opts.nomeArq || 'documento-gestaopro') + '-' + today() + '.png';
  const arquivo = new File([blob], nomeArq, {type:'image/png'});
  if(navigator.canShare && navigator.canShare({files:[arquivo]})){
    try{ await navigator.share({files:[arquivo], title:doc.sub || 'GestãoPRO'}); return true; }
    catch(e){ if(e && e.name === 'AbortError') return false; /* outro erro: cai no download */ }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = nomeArq;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  showToast('Print salvo — anexe no WhatsApp','green');
  return true;
}
// v5.100.7 — histórico de contatos: cada documento enviado pela folha "Enviar como" fica no cliente (últimos 60)
function contatoRegistrar(opts, modo){
  try{
    if(!opts || opts.clienteId == null) return;
    const c = getCliente(opts.clienteId); if(!c) return;
    if(!Array.isArray(c.contatos)) c.contatos = [];
    const d = new Date();
    c.contatos.push({data: today(), hora: String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'),
      tipo: opts.titulo || 'Mensagem', modo: modo === 'print' ? 'print' : 'texto', ...(opts.valor>0 ? {valor: Math.round(opts.valor*100)/100} : {})});
    if(c.contatos.length > 60) c.contatos = c.contatos.slice(-60);
    marcarAlterado();
  }catch(e){ console.warn('[contatos]', e); }
}
async function envioDocEnviar(opts, modo){
  _envioOpts = opts;
  let ok = true;
  if(modo === 'print') ok = await envioDocImagem(opts);
  else envioDocTexto(opts);
  if(ok === false) return;
  contatoRegistrar(opts, modo);
  if(opts.aoEnviar) opts.aoEnviar(modo);
  const el = document.getElementById('modal-envio-doc');
  const querPix = opts.pix && (modo === 'print' || !opts.pixSoNoPrint);
  if(querPix){
    document.getElementById('envio-titulo').textContent = 'Código Pix';
    document.getElementById('envio-passo1').style.display = 'none';
    document.getElementById('envio-passo2').style.display = '';
    el.classList.add('open');
    if(window.lucide && lucide.createIcons) lucide.createIcons();
  } else if(el.classList.contains('open')) closeModal('modal-envio-doc');
}
function envioDocAbrir(opts){
  _envioOpts = opts;
  document.getElementById('envio-titulo').textContent = opts.titulo || 'Enviar ao cliente';
  document.getElementById('envio-passo1').style.display = '';
  document.getElementById('envio-passo2').style.display = 'none';
  document.getElementById('modal-envio-doc').classList.add('open');
  if(window.lucide && lucide.createIcons) lucide.createIcons();
}
function envioDocModo(modo){ if(_envioOpts) envioDocEnviar(_envioOpts, modo); }
function envioDocEnviarPix(){ if(_envioOpts && _envioOpts.pix) envioDocTexto({clienteId:_envioOpts.clienteId, texto:_envioOpts.pix}); }
function envioDocCopiarPix(){ if(_envioOpts && _envioOpts.pix) copiarTexto(_envioOpts.pix, 'Pix copia e cola copiado!'); }

// ───────── Documentos: Atendimento ─────────
function docAtendimento(d){
  const at = d.at, vs = d.vendaSalva, secoes = [];
  const sec1 = {titulo:'1. PAGAMENTO DO MÊS ANTERIOR', linhas:[]};
  if(at.valorPago > 0.009){
    sec1.linhas.push({l:'Saldo anterior: ', v:fmt(at.saldoAnterior), pill:`Pago: ${fmt(at.valorPago)} (${formaLabel(at.formaPago)})`});
    if(at.desconto > 0.009) sec1.linhas.push({l:'Desconto concedido', v:'−'+fmt(at.desconto), cor:'green'});
  } else sec1.linhas.push({nota:'Nenhum pagamento registrado nesta visita.'});
  secoes.push(sec1);
  let economia = 0;
  const sec2 = {titulo:'2. NOVO PEDIDO (MÊS SEGUINTE)', linhas:[]};
  if(vs && vs.itens && vs.itens.length){
    vs.itens.forEach(it => sec2.linhas.push({l:`${it.qtd}x ${nomeItemVendaExib(it)}`, v:it.brinde ? 'grátis' : fmt(it.total || (it.qtd * it.preco))}));
    const {subtotal, desconto} = atendimentoCalcDesconto(vs);
    economia = desconto;
    sec2.linhas.push({sep:true});
    if(desconto > 0.009){ sec2.linhas.push({l:'Subtotal', v:fmt(subtotal), cor:'muted'}); sec2.linhas.push({box:'DESCONTO APLICADO', v:'−'+fmt(desconto)}); }
    sec2.linhas.push({total:true, l:'Total do Pedido', v:fmt(vs.total)});
    sec2.linhas.push({par:'Vencimento programado: ', v:vs.vencimento ? fmtDate(vs.vencimento) : '30 dias'});
  } else sec2.linhas.push({nota:'Sem produtos adicionados.'});
  secoes.push(sec2);
  const doc = {sub:'Comprovante de Atendimento', cliente:docClienteBloco(d.c), secoes,
    destaque:{l:'Saldo Atual Consolidado', v:fmt(d.saldoFinal), cor:d.saldoFinal > 0.009 ? 'red' : 'green'}};
  if(d.saldoFinal > 0.009) doc.pix = docPixCard();
  if(economia > 0.009) doc.mensagem = {texto:`Você economizou ${fmt(economia)} neste pedido!`, cor:'green'};
  return doc;
}
function atOptsEnvio(){
  const d = window._ultimoComprovanteAtendimento;
  if(!d || !d.c){ showToast('Comprovante não disponível','red'); return null; }
  return {titulo:'Enviar comprovante', clienteId:d.c.id, texto:montarMensagemAtendimento(d), doc:()=>docAtendimento(d),
    pix:(d.saldoFinal > 0.009 && pixDisponivel()) ? pixPayload(d.saldoFinal) : '', pixSoNoPrint:true, nomeArq:'comprovante-atendimento'};
}
function enviarComprovanteAtendimentoWhatsapp(){ const o = atOptsEnvio(); if(o) envioDocEnviar(o, 'texto'); }
function enviarComprovanteAtendimentoPrint(){ const o = atOptsEnvio(); if(o) envioDocEnviar(o, 'print'); }

// ───────── Documentos: Recibo da venda ─────────
function docReciboVenda(v){
  const c = getCliente(v.clienteId), sit = situacaoVenda(v);
  const {pagTxt} = gerarTextoRecibo(v);
  const itens = {titulo:'ITENS', linhas:[]};
  v.itens.forEach(it => itens.linhas.push({l:`${it.qtd}x ${nomeItemVendaExib(it)}`, v:it.brinde ? 'grátis' : fmt(it.total)}));
  if(v.descontoExtra > 0) itens.linhas.push({l:'Desconto', v:'−'+fmt(v.descontoExtra), cor:'green'});
  if(v.jurosAto > 0) itens.linhas.push({l:'Juros no ato', v:'+'+fmt(v.jurosAto), cor:'muted'});
  itens.linhas.push({sep:true}); itens.linhas.push({total:true, l:'TOTAL', v:fmt(v.total)});
  const pag = {titulo:'PAGAMENTO', linhas:[{l:'Forma', v:docLimpa(pagTxt)}]};
  pag.linhas.push({l:'Situação', v:docLimpa(statusLabel(sit.status).txt), cor:sit.status === 'pago' ? 'green' : 'red'});
  if(sit.vencimentoPendente) pag.linhas.push({l:'Vencimento', v:fmtDate(sit.vencimentoPendente)});
  if(v.parcelado && sit.parcelas) sit.parcelas.forEach(p => pag.linhas.push({nota:`Parcela ${p.parcelaNum}/${p.parcelaTotal} — ${fmtDate(p.vencimento)} — ${fmt(p.valor)} ${p.status === 'pago' ? '(paga)' : p.status === 'parcial' ? '(pago '+fmt(p.valorPago)+')' : '(em aberto)'}`}));
  if(v.statusPedido && v.statusPedido !== 'indefinido') pag.linhas.push({l:'Pedido', v:docLimpa(statusPedidoLabel(v.statusPedido).txt)});
  if(v.obs) pag.linhas.push({nota:'Obs: '+v.obs});
  const doc = {sub:'Recibo de Venda', data:fmtDate(v.data), cliente:Object.assign(docClienteBloco(c), {linha:`Venda VD${String(v.id).padStart(4,'0')}`}), secoes:[itens, pag], rodape:'Obrigado pela compra!'};
  const pd = pixDadosRecibo(v, sit);
  if(pd){ doc.destaque = {l:'Em aberto', v:fmt(pd.valor), cor:'red'}; doc.pix = docPixCard(); }
  return doc;
}

// ───────── Documentos: Orçamento ─────────
function docOrcamento(o, tot){
  const c = getCliente(o.clienteId);
  const itens = {titulo:'ITENS', linhas:[]};
  o.itens.forEach(it => itens.linhas.push({l:`${it.qtd}x ${nomeItemVendaExib(it)}`, v:it.brinde ? 'grátis' : fmt(it.total ?? (it.qtd * it.preco))}));
  if(tot.descontoTotal > 0.009) itens.linhas.push({l:'Desconto', v:'−'+fmt(tot.descontoTotal), cor:'green'});
  itens.linhas.push({sep:true}); itens.linhas.push({total:true, l:'TOTAL', v:fmt(tot.totalFinal)});
  itens.linhas.push({par:'Validade: ', v:'24 horas'});
  return {sub:'Orçamento OR'+String(o.id).padStart(4,'0'), cliente:docClienteBloco(c), secoes:[itens], rodape:'Para aprovar, é só responder esta mensagem!'};
}

// ───────── Documentos: Comprovante de pagamento ─────────
function docComprovantePag(i){
  const c = getCliente(i.clienteId);
  const total = round2(i.valor + (i.encargo || 0));
  const sec = {titulo:'PAGAMENTO RECEBIDO', linhas:[{l:'Forma', v:String(i.forma)}, {l:'Valor pago', v:fmt(i.valor), cor:'green'}]};
  if(i.desconto > 0) sec.linhas.push({l:'Desconto concedido', v:'−'+fmt(i.desconto), cor:'green'});
  if(i.encargo > 0){ sec.linhas.push({l:'Juros/multa', v:fmt(i.encargo)}); sec.linhas.push({sep:true}); sec.linhas.push({total:true, l:'Total recebido', v:fmt(total)}); }
  const quitado = !(i.saldoRestante > 0.009);
  const doc = {sub:'Comprovante de Pagamento', data:fmtDate(i.data), cliente:docClienteBloco(c), secoes:[sec],
    destaque:{l:quitado ? 'Saldo' : 'Saldo restante', v:quitado ? 'Quitado' : fmt(i.saldoRestante), cor:quitado ? 'green' : 'red'}};
  if(!quitado && !i.semPix) doc.pix = docPixCard();
  return doc;
}
// v5.100.18 — reabre o comprovante de UM pagamento já registrado (linha do tempo do Cliente 360).
// O saldo restante é o saldo logo depois daquele pagamento (e do desconto ligado a ele), vindo do extrato.
// Sem Pix: o saldo daquele dia pode já ter mudado.
function abrirComprovantePagamento(pagId){
  let p = state.pagamentos.find(x => x.id == pagId);
  if(!p) return;
  if(p.desconto && p.descontoDe != null){
    const pai = state.pagamentos.find(x => x.id == p.descontoDe);
    if(pai) p = pai;
  }
  if(p.desconto){ abrirExtrato(p.clienteId); return; } // desconto sem pagamento de origem: mostra o extrato
  const dsc = state.pagamentos.find(x => x.desconto && x.descontoDe == p.id);
  const ex = getExtratoCliente(p.clienteId);
  const ids = [p.id].concat(dsc ? [dsc.id] : []);
  const movs = ex.linhas.filter(m => m.tipo === 'pagamento' && ids.includes(m.id));
  const saldoApos = movs.length ? movs[movs.length - 1].saldo : ex.saldoFinal;
  const i = {clienteId:p.clienteId, valor:p.valor, encargo:p.encargo || 0, desconto:dsc ? dsc.valor : 0,
    forma:p.forma, data:p.data, saldoRestante:Math.max(0, round2(saldoApos)), semPix:true};
  envioDocAbrir({titulo:'Comprovante de pagamento', clienteId:i.clienteId, texto:gerarTextoComprovante(i), doc:()=>docComprovantePag(i),
    pix:'', pixSoNoPrint:true, nomeArq:'comprovante-pagamento'});
}
function perguntarComprovante(i){
  const quitado = !(i.saldoRestante > 0.009);
  envioDocAbrir({titulo:'Pagamento registrado — enviar comprovante?', clienteId:i.clienteId, texto:gerarTextoComprovante(i), doc:()=>docComprovantePag(i),
    pix:(!quitado && pixDisponivel()) ? pixPayload(round2(i.saldoRestante)) : '', pixSoNoPrint:true, nomeArq:'comprovante-pagamento'});
}

// ───────── Documentos: Extrato ─────────
function docExtrato(clienteId){
  const c = getCliente(clienteId), ex = getExtratoCliente(clienteId), MAX = 10;
  const recorte = ex.linhas.length > MAX ? ex.linhas.slice(-MAX) : ex.linhas;
  const sec = {titulo:'ÚLTIMAS MOVIMENTAÇÕES', linhas:[]};
  recorte.forEach(m => {
    const rot = m.tipo === 'venda' ? 'Compra' : m.tipo === 'renegociacao' ? 'Renegociação' : 'Pagamento';
    const debito = m.debito > 0, valor = debito ? m.debito : m.credito;
    sec.linhas.push({l:`${fmtDate(m.data).slice(0,5)} ${rot}`, v:(debito ? '+' : '−') + fmt(valor), cor:debito ? 'red' : 'green'});
  });
  if(!recorte.length) sec.linhas.push({nota:'Sem movimentações.'});
  if(ex.linhas.length > MAX) sec.linhas.push({nota:`Mostrando as últimas ${MAX} de ${ex.linhas.length} movimentações.`});
  const secoes = [sec];
  const enc = calcEncargosCliente(clienteId);
  if(enc.total > 0) secoes.push({titulo:'ENCARGOS DE ATRASO (FORA DO SALDO)', linhas:[{l:'Multa', v:fmt(enc.multa)}, {l:'Juros', v:fmt(enc.juros)}, {sep:true}, {total:true, l:'Total com encargos', v:fmt(ex.saldoFinal + enc.total), cor:'red'}]});
  const doc = {sub:'Extrato do Cliente', cliente:docClienteBloco(c), secoes, destaque:{l:'Saldo final', v:fmt(ex.saldoFinal), cor:ex.saldoFinal > 0.009 ? 'red' : 'green'}};
  if(ex.saldoFinal > 0.009) doc.pix = docPixCard();
  return doc;
}
function enviarExtratoWhatsapp(){
  if(extratoClienteIdAtual == null) return;
  const id = extratoClienteIdAtual, ex = getExtratoCliente(id);
  envioDocAbrir({titulo:'Enviar extrato', clienteId:id, texto:gerarTextoExtrato(id), doc:()=>docExtrato(id),
    pix:(ex.saldoFinal > 0.009 && pixDisponivel()) ? pixPayload(pixValorCobranca(id)) : '', pixSoNoPrint:true, nomeArq:'extrato'});
}

// ───────── Fechamento do dia (texto ou print) ─────────
function fechamentoDiaDados(){
  const A = calAgregar(), d = calDiaSel(), hoje = today(); // sempre recalcula: o fechamento não pode usar totais antigos
  const vd = A.vendas[d] || {n:0, total:0}, rec = A.receb[d] || 0, gas = A.gasto[d] || 0;
  const itens = calItensDoDia(A, d, hoje);
  const cont = (tipo, st) => itens.filter(i => i.tipo === tipo && (!st || i.st === st)).length;
  const venc = A.venc[d] || {n:0, valor:0};
  return {d, vd, rec, gas, saldo:rec - gas, venc, itens,
    visitas:{tot:cont('visita'), ok:cont('visita','feito'), falt:cont('visita','faltou'), pend:cont('visita','agendado') + cont('visita','pendente')},
    cobr:{tot:cont('cobranca'), ok:cont('cobranca','feito'), falt:cont('cobranca','faltou'), pend:cont('cobranca','agendado') + cont('cobranca','pendente')}};
}
function fechamentoDiaTexto(f){
  const ag = (t, o) => o.tot ? `${t}: ${o.ok} de ${o.tot} feitas${o.falt ? ' · '+o.falt+' faltou' : ''}${o.pend ? ' · '+o.pend+' pendente'+(o.pend>1?'s':'') : ''}\n` : '';
  return `📊 *Fechamento do dia — ${fmtDate(f.d)}*\n\n🛒 Vendas: *${fmt(f.vd.total)}* (${f.vd.n})\n💵 Recebido: *${fmt(f.rec)}*\n💸 Gastos: *${fmt(f.gas)}*\n💰 *Saldo do dia: ${dashMoedaSinal(f.saldo)}*\n\n${ag('🚚 Visitas', f.visitas)}${ag('💳 Cobranças', f.cobr)}${f.venc.n ? `📅 Vencimentos do dia: ${f.venc.n} (${fmt(f.venc.valor)})\n` : ''}\nGestãoPRO`.replace(/\n{3,}/g, '\n\n').trim();
}
function fechamentoDiaDoc(f){
  const res = {titulo:'RESULTADO DO DIA', linhas:[
    {l:`Vendas (${f.vd.n})`, v:fmt(f.vd.total)}, {l:'Recebido', v:fmt(f.rec), cor:'green'}, {l:'Gastos', v:fmt(f.gas), cor:'red'}]};
  const secoes = [res];
  if(f.visitas.tot || f.cobr.tot){
    const ag = {titulo:'AGENDADOS DO DIA', linhas:[]};
    const lin = (t, o) => { if(o.tot) ag.linhas.push({l:t, v:`${o.ok} de ${o.tot}`, cor:o.ok === o.tot ? 'green' : 'text'}); if(o.falt) ag.linhas.push({l:`${t} que faltaram`, v:String(o.falt), cor:'red'}); if(o.pend) ag.linhas.push({l:`${t} pendentes`, v:String(o.pend), cor:'gold'}); };
    lin('Visitas feitas', f.visitas); lin('Cobranças feitas', f.cobr);
    secoes.push(ag);
  }
  if(f.venc.n) secoes.push({titulo:'VENCIMENTOS DO DIA', linhas:[{l:`${f.venc.n} parcela${f.venc.n>1?'s':''} vencendo`, v:fmt(f.venc.valor)}]});
  return {sub:'Fechamento do dia', data:fmtDate(f.d), secoes, destaque:{l:'Saldo do dia', v:dashMoedaSinal(f.saldo), cor:f.saldo < 0 ? 'red' : 'green', sub:'recebido − gastos'}, rodape:'GestãoPRO'};
}
function fechamentoDiaAbrir(){
  const f = fechamentoDiaDados();
  envioDocAbrir({titulo:'Fechamento do dia '+calCurto(f.d), clienteId:null, texto:fechamentoDiaTexto(f), doc:()=>fechamentoDiaDoc(f), nomeArq:'fechamento-dia'});
}

// ───────── Atendimento: desconto no recebimento ─────────
function atDescontoMontar(clienteId){
  const wrap = document.getElementById('at-desc-wrap'); if(!wrap) return;
  const inp = document.getElementById('at-desconto'); if(inp) inp.value = '';
  const btns = cobOpcoes(clienteId).opcoes.filter(o => o.id === 'quita' || o.id === 'antecipa');
  wrap.style.display = btns.length ? '' : 'none';
  document.getElementById('at-desc-btns').innerHTML = btns.map(o =>
    '<button type="button" class="btn btn-outline btn-sm" onclick="atAplicarDesconto(\''+o.id+'\')">'+(o.id === 'quita' ? 'Quitar tudo −'+o.pct+'%' : 'Antecipar parcela −'+o.pct+'%')+'</button>').join('');
}
function atAplicarDesconto(tipo){
  const cid = parseInt(document.getElementById('at-cliente-id').value);
  const o = cobOpcoes(cid).opcoes.find(x => x.id === tipo); if(!o) return;
  document.getElementById('at-valor-pago').value = o.valor.toFixed(2);
  document.getElementById('at-desconto').value = o.desconto.toFixed(2);
  atualizarPixAtendimentoUI(o.valor);
}

// ───────── Atendimento: agendar a próxima visita ─────────
function atProximaData(){
  const d = window._ultimoComprovanteAtendimento;
  return (d && d.vendaSalva && d.vendaSalva.vencimento) || calAddDias(today(), 30);
}
function atProximaMontar(){
  const b = document.getElementById('comp-at-proxima'); if(!b) return;
  const d = window._ultimoComprovanteAtendimento; if(!d) return;
  const data = atProximaData();
  const jaTem = calAg().some(a => a.clienteId == d.c.id && a.data === data && a.tipo === 'visita' && a.status !== 'faltou');
  b.disabled = jaTem;
  b.textContent = jaTem ? '✓ Próxima visita agendada para '+calCurto(data) : '📅 Agendar próxima visita ('+calCurto(data)+')';
}
function atAgendarProxima(){
  const d = window._ultimoComprovanteAtendimento; if(!d) return;
  const data = atProximaData();
  calAg().push({id:calNovoId(), clienteId:Number(d.c.id), data, tipo:'visita', status:'agendado', obs:'Atendimento mensal', criadoEm:today()});
  marcarAlterado();
  atProximaMontar();
  if(typeof calRenderTudo === 'function') calRenderTudo(true);
  showToast('Próxima visita agendada para '+fmtDate(data),'green');
}
