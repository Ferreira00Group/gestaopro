// ============ PRECIFICAÇÃO ============
function showPrecTab(tab,btn){
  ['visao-geral','por-produto','simulador'].forEach(t=>{
    const el=document.getElementById('prec-tab-'+t);
    if(el) el.style.display=t===tab?'block':'none';
  });
  document.querySelectorAll('#page-precificacao .tab').forEach(b=>b.classList.remove('active'));
  btn.classList.add('active');
  if(tab==='visao-geral') renderPrecVisaoGeral();
  if(tab==='por-produto') renderPrecificacao();
  if(tab==='simulador') renderSimulador();
}

function getCustoFixoPorUnidade(){
  const totalCF=(state.custosFixos||[]).reduce((s,c)=>s+(c.valor||0),0);
  const mesAtual=today().slice(0,7);
  const unidadesProduzidasMes=state.producoes
    .filter(p=>p.data.startsWith(mesAtual))
    .reduce((s,p)=>s+p.qtd,0);
  const cfPorUn=unidadesProduzidasMes>0?(totalCF/unidadesProduzidasMes):0;
  return {totalCF,unidadesProduzidasMes,cfPorUn};
}

function calcularCustoTotal(produtoId,varianteId){
  const custoMP=calcularCustoFicha(produtoId,varianteId,1);
  const {cfPorUn}=getCustoFixoPorUnidade();
  return custoMP+cfPorUn;
}

function getPrecoCanal(precoBase,canal){
  if(!canal) return precoBase;
  const desc=(canal.desconto||0)/100;
  return precoBase*(1-desc);
}

function getLinhasPrecificacao(){
  const linhas=[];
  // produtos arquivados ficam fora daqui — não fazem sentido em "margem média", "sem ficha
  // técnica" etc. de itens que não são mais vendidos. Histórico de DRE/Relatório não usa esta
  // função (itera state.vendas direto), então isso não afeta relatórios de meses fechados.
  state.produtos.filter(p=>estaAtivo(p)).forEach(p=>{
    if(p.variantes&&p.variantes.length>0){
      p.variantes.forEach(v=>{
        const custoMP=calcularCustoFicha(p.id,v.id,1);
        const custoTotal=calcularCustoTotal(p.id,v.id);
        linhas.push({produtoId:p.id,varianteId:v.id,nome:getNomeCompletoItem(p.id,v.id),categoria:p.categoria,sku:v.sku||p.sku,preco:p.preco,custoMP,custoTotal,estoque:v.estoque});
      });
    } else {
      const custoMP=calcularCustoFicha(p.id,null,1);
      const custoTotal=calcularCustoTotal(p.id,null);
      linhas.push({produtoId:p.id,varianteId:null,nome:p.nome,categoria:p.categoria,sku:p.sku,preco:p.preco,custoMP,custoTotal,estoque:p.estoque});
    }
  });
  return linhas;
}

function renderPrecVisaoGeral(){
  const linhas=getLinhasPrecificacao();
  const {totalCF,unidadesProduzidasMes,cfPorUn}=getCustoFixoPorUnidade();
  const semFicha=linhas.filter(l=>l.custoMP===0).length;
  const margemNegativa=linhas.filter(l=>l.preco>0&&l.preco<=l.custoTotal).length;
  const margemArr=linhas.filter(l=>l.preco>0&&l.custoTotal>0).map(l=>(l.preco-l.custoTotal)/l.preco*100);
  const margemMedia=margemArr.length?margemArr.reduce((s,m)=>s+m,0)/margemArr.length:0;
  const custoMedioMP=linhas.filter(l=>l.custoMP>0).reduce((s,l)=>s+l.custoMP,0)/Math.max(1,linhas.filter(l=>l.custoMP>0).length);

  document.getElementById('prec-cards-resumo').innerHTML=`
    <div class="stat-card ${margemMedia<25?'red':margemMedia<40?'yellow':'green'}"><div class="label">Margem Média Real</div><div class="value">${margemMedia.toFixed(1)}%</div><div class="sub">custo MP + fixos rateados</div></div>
    <div class="stat-card ${margemNegativa>0?'red':'green'}"><div class="label">No Prejuízo</div><div class="value">${margemNegativa}</div><div class="sub">produto(s) abaixo do custo</div></div>
    <div class="stat-card yellow"><div class="label">Sem Ficha Técnica</div><div class="value">${semFicha}</div><div class="sub">custo de MP não calculado</div></div>
    <div class="stat-card blue"><div class="label">Custo Fixo/un</div><div class="value">${fmt(cfPorUn)}</div><div class="sub">${unidadesProduzidasMes} un produzidas este mês</div></div>
  `;

  // custos fixos
  const cf=state.custosFixos||[];
  document.getElementById('prec-custos-resumo').innerHTML=cf.length===0
    ?'<p style="color:var(--muted);font-size:13px">Nenhum custo fixo cadastrado ainda.</p>'
    :`<table style="width:100%;min-width:0;table-layout:fixed;border-collapse:collapse">
      ${cf.map(c=>`<tr style="border-bottom:1px solid var(--border)">
        <td style="padding:8px 4px;font-size:13px;white-space:normal;overflow-wrap:anywhere">${escapeHtml(c.nome)}</td>
        <td style="padding:8px 4px;font-size:13px;font-weight:700;text-align:right;white-space:nowrap;width:42%;color:var(--red)">${fmt(c.valor||0)}/mês</td>
      </tr>`).join('')}
      <tr><td style="padding:10px 4px;font-size:13px;font-weight:700">Total</td><td style="padding:10px 4px;font-size:14px;font-weight:800;text-align:right;white-space:nowrap;width:42%;color:var(--navy)">${fmt(totalCF)}/mês</td></tr>
    </table>
    <div style="margin-top:10px;padding:10px 12px;background:var(--gold-soft);border-radius:8px;font-size:13px">
      ${unidadesProduzidasMes>0
        ?`<strong>${fmt(totalCF)} ÷ ${unidadesProduzidasMes} un = <span style="color:var(--blue)">${fmt(cfPorUn)}/un</span></strong> adicionado ao custo de cada produto`
        :`<span style="color:var(--muted)">Sem produções registradas este mês — o custo fixo não está sendo rateado. Registre produções para ativar o rateio.</span>`}
    </div>`;

  // Condições de pagamento (independentes dos canais comerciais)
  const cond=state.condicoesPagamento||{avista:20,fiado:0};
  const cp=document.getElementById('prec-condicoes-resumo');
  if(cp)cp.innerHTML=`<div style="display:flex;flex-wrap:wrap;gap:10px">
    <div style="background:var(--card-2);border-radius:10px;padding:12px 18px;min-width:130px"><div style="font-size:13px;font-weight:700">À vista</div><div style="font-size:20px;font-weight:800;color:var(--green);margin-top:4px">${Number(cond.avista||0).toLocaleString('pt-BR')}%</div><div style="font-size:11px;color:var(--muted)">desconto automático</div></div>
    <div style="background:var(--card-2);border-radius:10px;padding:12px 18px;min-width:130px"><div style="font-size:13px;font-weight:700">Fiado</div><div style="font-size:20px;font-weight:800;color:var(--gold);margin-top:4px">${Number(cond.fiado||0).toLocaleString('pt-BR')}%</div><div style="font-size:11px;color:var(--muted)">desconto automático</div></div>
  </div>`;

  // Promoções por quantidade (exclusivas para vendas fiado)
  const dq=state.descontosQuantidade||{individualAtivo:true,individualQtd:5,individualPct:10,geralAtivo:true,geralQtd:15,geralPct:10};
  const dqEl=document.getElementById('prec-descontos-quantidade-resumo');
  if(dqEl)dqEl.innerHTML=`<div style="display:flex;flex-wrap:wrap;gap:10px">
    <div style="background:var(--card-2);border-radius:10px;padding:12px 18px;min-width:190px;flex:1"><div style="font-size:13px;font-weight:700">Por produto</div><div style="font-size:20px;font-weight:800;color:var(--green);margin-top:4px">${dq.individualPct||0}%</div><div style="font-size:11px;color:var(--muted)">${dq.individualQtd||5} unidades do mesmo produto · ${dq.individualAtivo?'Ativo':'Inativo'}</div></div>
    <div style="background:var(--card-2);border-radius:10px;padding:12px 18px;min-width:190px;flex:1"><div style="font-size:13px;font-weight:700">Geral da compra</div><div style="font-size:20px;font-weight:800;color:var(--green);margin-top:4px">${dq.geralPct||0}%</div><div style="font-size:11px;color:var(--muted)">${dq.geralQtd||15} unidades somadas · ${dq.geralAtivo?'Ativo':'Inativo'}</div></div>
    <div style="background:var(--card-2);border-radius:10px;padding:12px 18px;min-width:190px;flex:1"><div style="font-size:13px;font-weight:700">🎁 Brinde por valor</div><div style="font-size:20px;font-weight:800;color:${dq.brindeAtivo!==false?'var(--green)':'var(--muted)'};margin-top:4px">${dq.brindeAtivo!==false?'a cada '+fmt(Number(dq.brindeValor)||50):'desativado'}</div><div style="font-size:11px;color:var(--muted)">${dq.brindeAtivo!==false?(Math.floor(Number(dq.brindeQtd))||1)+' brinde por faixa · vale à vista e no fiado':'ative em "Editar promoções"'}</div></div>
  </div><div style="font-size:11px;color:var(--muted);margin-top:8px">Descontos aplicados somente no fiado; o brinde vale nos dois. O desconto geral incide sobre o subtotal após os descontos individuais.</div>`;

  // canais
  const canais=state.canais||[];
  document.getElementById('prec-canais-resumo').innerHTML=canais.length===0
    ?'<p style="color:var(--muted);font-size:13px">Nenhum canal cadastrado ainda.</p>'
    :`<div style="display:flex;flex-wrap:wrap;gap:10px">
      ${canais.map(c=>{
        const cor=c.desconto>0?'var(--red)':c.desconto<0?'var(--green)':'var(--muted)';
        const sinal=c.desconto>0?'−':c.desconto<0?'+':'';
        return`<div style="background:var(--card-2);border-radius:10px;padding:12px 18px;min-width:130px">
          <div style="font-size:13px;font-weight:700">${escapeHtml(c.nome)}</div>
          <div style="font-size:20px;font-weight:800;color:${cor};margin-top:4px">${sinal}${Math.abs(c.desconto||0)}%</div>
          <div style="font-size:11px;color:var(--muted);margin-top:2px">${c.desconto>0?'desconto sobre preço base':c.desconto<0?'acréscimo sobre preço base':'preço cheio'}</div>
        </div>`;
      }).join('')}
    </div>`;
}

function filterPrecificacao(v){state.precificacao_filter=(v||'').toLowerCase();renderPrecificacao();}
const filterPrecificacaoDebounced=debounce(filterPrecificacao);
function renderPrecificacao(){
  // populate canal filter
  const selCanal=document.getElementById('prec-filtro-canal');
  if(selCanal){
    const vAtual=selCanal.value;
    selCanal.innerHTML='<option value="">Todos os canais</option>'+(state.canais||[]).map(c=>`<option value="${c.id}" ${vAtual==c.id?'selected':''}>${escapeHtml(c.nome)}</option>`).join('');
  }
  const canalFiltrado=selCanal?parseInt(selCanal.value)||null:null;
  const canal=canalFiltrado?(state.canais||[]).find(c=>c.id===canalFiltrado):null;

  let linhas=getLinhasPrecificacao();
  if(state.precificacao_filter)linhas=linhas.filter(l=>l.nome.toLowerCase().includes(state.precificacao_filter));
  linhas.sort((a,b)=>{
    const mA=a.preco>0?((a.preco-a.custoTotal)/a.preco):-999;
    const mB=b.preco>0?((b.preco-b.custoTotal)/b.preco):-999;
    return mA-mB;
  });

  const el=document.getElementById('precificacao-lista');
  if(!el) return;
  if(linhas.length===0){el.innerHTML='<div class="empty-state"><div class="icon"><i data-lucide="tag"></i></div><p>Nenhum produto cadastrado</p></div>';return;}

  el.innerHTML=`<div class="table-card"><div class="table-scroll"><table>
    <thead><tr>
      <th>Produto</th><th>Custo MP</th><th>Custo Fixo/un</th><th>Custo Total</th>
      <th>${canal?escapeHtml(canal.nome)+' (preço)':'Preço Base'}</th>
      <th>Margem R$</th><th>Margem %</th><th>Piso Desconto</th>
    </tr></thead>
    <tbody>
      ${linhas.map(l=>{
        const {cfPorUn}=getCustoFixoPorUnidade();
        const semFichaFlag=l.custoMP===0;
        const precoCanal=canal?getPrecoCanal(l.preco,canal):l.preco;
        const margemRS=precoCanal-l.custoTotal;
        const margemPct=precoCanal>0?(margemRS/precoCanal*100):0;
        // piso = preço mínimo para não ter prejuízo = custo total / (1 - margem mínima 10%)
        const pisoAbsoluto=l.custoTotal;
        const pisoDescPct=precoCanal>0?Math.max(0,((precoCanal-pisoAbsoluto)/precoCanal*100)):0;
        let cor='var(--green)';
        if(semFichaFlag) cor='var(--muted)';
        else if(margemRS<=0) cor='var(--red)';
        else if(margemPct<25) cor='var(--yellow)';
        return `<tr>
          <td><strong>${escapeHtml(l.nome)}</strong>${l.sku?`<div style="font-size:11px;color:var(--muted)">${escapeHtml(l.sku)}</div>`:''}</td>
          <td style="font-size:13px">${semFichaFlag?'<span style="color:var(--muted)">—</span>':fmt(l.custoMP)}</td>
          <td style="font-size:13px;color:var(--blue)">${cfPorUn>0?fmt(cfPorUn):'<span style="color:var(--muted)">—</span>'}</td>
          <td style="font-weight:700">${semFichaFlag?'<span style="color:var(--muted)">—</span>':fmt(l.custoTotal)}</td>
          <td><strong>${fmt(precoCanal)}</strong>${canal&&canal.desconto>0?`<div style="font-size:10px;color:var(--muted)">base: ${fmt(l.preco)}</div>`:''}</td>
          <td style="color:${cor};font-weight:700">${semFichaFlag?'—':fmt(margemRS)}</td>
          <td><span class="badge" style="background:${cor}22;color:${cor}">${semFichaFlag?'—':margemPct.toFixed(1)+'%'}</span></td>
          <td style="font-size:12px">${semFichaFlag||precoCanal===0?'—':`<span style="color:var(--red);font-weight:600">até ${pisoDescPct.toFixed(1)}%</span><div style="font-size:11px;color:var(--muted)">piso: ${fmt(pisoAbsoluto)}</div>`}</td>
        </tr>`;
      }).join('')}
    </tbody>
  </table></div></div>`;
}

// ── Simulador ──
function renderSimulador(){
  const sp=document.getElementById('sim-produto');
  const sc=document.getElementById('sim-canal');
  if(!sp||!sc) return;
  sp.innerHTML='<option value="">Selecione o produto...</option>'+state.produtos.filter(p=>estaAtivo(p)).flatMap(p=>
    p.variantes&&p.variantes.length>0
      ?p.variantes.map(v=>`<option value="${p.id}::${v.id}">${escapeHtml(getNomeCompletoItem(p.id,v.id))}</option>`)
      :[`<option value="${p.id}::">${escapeHtml(p.nome)}</option>`]
  ).join('');
  sc.innerHTML='<option value="">— Sem canal (preço base) —</option>'+(state.canais||[]).map(c=>`<option value="${c.id}">${escapeHtml(c.nome)} (${c.desconto>0?'−':''}${Math.abs(c.desconto||0)}%)</option>`).join('');
  simRecalc();
}
function simRecalc(){
  const res=document.getElementById('sim-resultado');
  if(!res) return;
  const prodVal=document.getElementById('sim-produto')?.value||'';
  if(!prodVal){res.style.display='none';return;}
  const [pidStr,vidStr]=prodVal.split('::');
  const pid=parseInt(pidStr)||null;
  const vid=vidStr?parseInt(vidStr)||null:null;
  if(!pid){res.style.display='none';return;}
  const qtd=parseFloat(document.getElementById('sim-qtd')?.value)||1;
  const canalId=parseInt(document.getElementById('sim-canal')?.value)||null;
  const canal=canalId?(state.canais||[]).find(c=>c.id===canalId):null;
  const custoMP=calcularCustoFicha(pid,vid,1);
  const custoTotal=calcularCustoTotal(pid,vid);
  const {cfPorUn}=getCustoFixoPorUnidade();
  const prod=getProduto(pid);
  const precoBase=prod.preco||0;
  const precoSugerido=canal?getPrecoCanal(precoBase,canal):precoBase;
  const practicado=parseFloat(document.getElementById('sim-preco-praticado')?.value)||precoSugerido;
  const margemRS=practicado-custoTotal;
  const margemPct=practicado>0?(margemRS/practicado*100):0;
  const pisoAbsoluto=custoTotal;
  const pisoDescPct=practicado>0?Math.max(0,((practicado-pisoAbsoluto)/practicado*100)):0;
  const totalVenda=practicado*qtd;
  const lucroTotal=margemRS*qtd;
  const corMarg=margemRS<=0?'var(--red)':margemPct<25?'var(--yellow)':'var(--green)';

  res.style.display='block';
  res.innerHTML=`
    <div class="cards-grid cards-grid-4" style="margin:16px 0 12px">
      <div class="stat-card"><div class="label">Custo MP</div><div class="value" style="font-size:18px;color:var(--navy)">${fmt(custoMP)}</div><div class="sub">por unidade</div></div>
      <div class="stat-card blue"><div class="label">Custo Fixo/un</div><div class="value" style="font-size:18px">${fmt(cfPorUn)}</div><div class="sub">rateio mensal</div></div>
      <div class="stat-card"><div class="label">Custo Total/un</div><div class="value" style="font-size:18px;color:var(--navy)">${fmt(custoTotal)}</div><div class="sub">MP + fixos</div></div>
      <div class="stat-card ${margemRS<=0?'red':margemPct<25?'yellow':'green'}"><div class="label">Margem</div><div class="value" style="font-size:18px">${margemPct.toFixed(1)}%</div><div class="sub">${fmt(margemRS)}/un</div></div>
    </div>
    <div class="cards-grid cards-grid-2">
      <div style="background:var(--card-2);border-radius:10px;padding:14px 16px">
        <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.5px;color:var(--muted);margin-bottom:8px">Preços</div>
        <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:6px"><span>Preço base</span><strong>${fmt(precoBase)}</strong></div>
        ${canal?`<div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:6px"><span>Preço ${escapeHtml(canal.nome)}</span><strong>${fmt(precoSugerido)}</strong></div>`:''}
        <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:6px;${practicado!==precoSugerido?'color:var(--blue)':''}" ><span>Preço praticado</span><strong>${fmt(practicado)}</strong></div>
        <div style="border-top:1px solid var(--border);margin-top:6px;padding-top:6px;display:flex;justify-content:space-between;font-size:13px"><span>Total ${qtd} un</span><strong>${fmt(totalVenda)}</strong></div>
      </div>
      <div style="background:var(--card-2);border-radius:10px;padding:14px 16px">
        <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.5px;color:var(--muted);margin-bottom:8px">Piso de Desconto</div>
        <div style="font-size:28px;font-weight:800;color:${pisoDescPct<5?'var(--red)':'var(--green)'}">${pisoDescPct.toFixed(1)}%</div>
        <div style="font-size:12px;color:var(--muted);margin-top:4px">máximo sem entrar no prejuízo</div>
        <div style="font-size:12px;margin-top:6px">Piso absoluto: <strong>${fmt(pisoAbsoluto)}</strong>/un</div>
        <div style="font-size:12px;margin-top:4px">Lucro total: <strong style="color:${lucroTotal<0?'var(--red)':'var(--green)'}">${fmt(lucroTotal)}</strong></div>
      </div>
    </div>
    ${margemRS<=0?`<div class="alert-banner danger" style="margin-top:12px">Preço abaixo do custo total — você está vendendo no prejuízo neste cenário.</div>`:''}
    ${margemPct>0&&margemPct<25?`<div class="alert-banner" style="margin-top:12px">Margem abaixo de 25% — considere revisar o preço ou reduzir custos.</div>`:''}
  `;
}

// ── Custos Fixos Modal ──
let cfTemp=[];
function openModalCustosFixos(){
  cfTemp=JSON.parse(JSON.stringify(state.custosFixos||[]));
  renderCustosFixosLista();
  document.getElementById('modal-custos-fixos').classList.add('open');
}
function adicionarCustoFixo(){
  cfTemp.push({id:Date.now(),nome:'',valor:0});
  renderCustosFixosLista();
}
function renderCustosFixosLista(){
  const {unidadesProduzidasMes}=getCustoFixoPorUnidade();
  const el=document.getElementById('custos-fixos-lista');
  if(!el) return;
  el.innerHTML=cfTemp.map((c,i)=>`
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px;align-items:center;${c.isProLabore?'background:var(--gold-soft);border-radius:8px;padding:8px':''}">
      <input class="form-control" style="flex:1 1 100%" value="${escapeHtml(c.nome)}" placeholder="Nome do custo (ex: Aluguel)" oninput="cfTemp[${i}].nome=this.value">
      <div style="display:flex;align-items:center;gap:6px;flex:1 1 auto;min-width:0">
        <span style="font-size:14px;color:var(--muted);flex-shrink:0">R$</span>
        <input class="form-control" type="number" step="0.01" min="0" value="${c.valor||''}" placeholder="0,00" style="min-width:90px;font-size:16px"
          oninput="cfTemp[${i}].valor=parseFloat(this.value)||0;atualizarTotalCF()">
        <span style="font-size:12px;color:var(--muted);flex-shrink:0">/mês</span>
      </div>
      <button class="icon-btn del" onclick="cfTemp.splice(${i},1);renderCustosFixosLista()"><i data-lucide="trash-2" class="ic"></i></button>
      <label style="display:flex;align-items:center;gap:5px;font-size:11px;color:var(--muted);cursor:pointer;flex:1 1 100%;margin-top:-2px">
        <input type="checkbox" ${c.isProLabore?'checked':''} onchange="cfTemp[${i}].isProLabore=this.checked;renderCustosFixosLista()" style="width:auto;margin:0">
        💰 É retirada do dono (pró-labore)? <span style="font-weight:400">— aparece separado na DRE</span>
      </label>
    </div>`).join('');
  atualizarTotalCF();
}
function atualizarTotalCF(){
  const total=cfTemp.reduce((s,c)=>s+(c.valor||0),0);
  const mesAtual=today().slice(0,7);
  const unidades=state.producoes.filter(p=>p.data.startsWith(mesAtual)).reduce((s,p)=>s+p.qtd,0);
  const cfPU=unidades>0?(total/unidades):0;
  const el1=document.getElementById('cf-total-label');
  const el2=document.getElementById('cf-unidades-label');
  const el3=document.getElementById('cf-por-unidade-label');
  if(el1) el1.textContent=fmt(total);
  if(el2) el2.textContent=unidades+' un';
  if(el3) el3.textContent=fmt(cfPU);
}
function salvarCustosFixos(){
  state.custosFixos=cfTemp.map(c=>({...c,valor:parseFloat(c.valor)||0}));
  marcarAlterado();
  closeModal('modal-custos-fixos');
  renderPrecVisaoGeral();
  showToast('Custos fixos salvos','green');
}

// ── Canais Modal ──
let canaisTemp=[];
function openModalCanais(){
  canaisTemp=JSON.parse(JSON.stringify(state.canais||[]));
  renderCanaisLista();
  document.getElementById('modal-canais').classList.add('open');
}
function adicionarCanal(){
  canaisTemp.push({id:Date.now(),nome:'',desconto:0});
  renderCanaisLista();
}
function renderCanaisLista(){
  const el=document.getElementById('canais-lista');
  if(!el) return;
  el.innerHTML=canaisTemp.map((c,i)=>`
    <div style="display:flex;gap:8px;margin-bottom:8px;align-items:center">
      <input class="form-control" style="flex:2" value="${escapeHtml(c.nome)}" placeholder="Nome do canal (ex: Varejo)" oninput="canaisTemp[${i}].nome=this.value">
      <input class="form-control" type="number" step="0.1" min="-100" max="100" value="${c.desconto||0}" style="flex:1"
        oninput="canaisTemp[${i}].desconto=parseFloat(this.value)||0" placeholder="0">
      <span style="font-size:12px;color:var(--muted);flex-shrink:0;min-width:80px">% desconto</span>
      <button class="icon-btn del" onclick="canaisTemp.splice(${i},1);renderCanaisLista()"><i data-lucide="trash-2" class="ic"></i></button>
    </div>`).join('');
}
function salvarCanais(){
  if(canaisTemp.some(c=>!c.nome.trim())){showToast('Preencha o nome de todos os canais','red');return;}
  state.canais=canaisTemp;
  marcarAlterado();
  closeModal('modal-canais');
  renderPrecVisaoGeral();
  showToast('Canais salvos','green');
}

function openModalCondicoesPagamento(){
  const c=state.condicoesPagamento||{avista:20,fiado:0};
  document.getElementById('cond-pag-avista').value=Number(c.avista??20);
  document.getElementById('cond-pag-fiado').value=Number(c.fiado??0);
  document.getElementById('cond-pag-avista-ate').value=c.avistaAte||'';
  document.getElementById('modal-condicoes-pagamento').classList.add('open');
}
function salvarCondicoesPagamento(){
  const avista=Number(String(document.getElementById('cond-pag-avista').value).replace(',','.'));
  const fiado=Number(String(document.getElementById('cond-pag-fiado').value).replace(',','.'));
  if(!Number.isFinite(avista)||!Number.isFinite(fiado)||avista<0||avista>100||fiado<0||fiado>100){showToast('Informe percentuais entre 0 e 100','red');return;}
  const avistaAte=document.getElementById('cond-pag-avista-ate').value||'';
  state.condicoesPagamento={avista,fiado,...(avistaAte?{avistaAte}:{})};
  marcarAlterado();
  closeModal('modal-condicoes-pagamento');
  renderPrecVisaoGeral();
  if(document.getElementById('modal-venda')?.classList.contains('open'))definirCondicaoPagamentoVenda(vendaCondicaoPagamento,false);
  showToast('Condições de pagamento salvas','green');
}

function salvarMateria(pularSimilar){
  const eid=document.getElementById('mp-edit-id').value;
  const nome=padronizarNomeItem(document.getElementById('mp-nome').value);
  const unidade=document.getElementById('mp-unidade').value;
  const custo=parseFloat(document.getElementById('mp-custo').value)||0;
  const minimo=parseFloat(document.getElementById('mp-minimo').value)||0;
  const fornecedorId=document.getElementById('mp-fornecedor').value?parseInt(document.getElementById('mp-fornecedor').value):null;
  const ativoChk=document.getElementById('mp-ativo');
  const ativo=ativoChk?ativoChk.checked:true;
  if(!nome){showToast('Informe o nome','red');return;}
  const mOrig=eid?state.materias.find(m=>m.id==eid):null;
  if(!pularSimilar&&!validarNomeCadastro('m',nome,eid?parseInt(eid):null,mOrig?mOrig.nome:null,()=>salvarMateria(true))) return;
  if(eid){
    const m=state.materias.find(m=>m.id==eid);
    m.nome=nome;m.unidade=unidade;m.custo=custo;m.minimo=minimo;m.fornecedorId=fornecedorId;
    if(ativo) delete m.ativo; else m.ativo=false;
    // usuário está sobrescrevendo o custo manualmente (override explícito, ex: correção) —
    // recalcula valorEstoque pra bater com o novo custo declarado, senão o ledger do CMP
    // ficaria dessincronizado e a próxima compra calcularia a média errada
    m.valorEstoque=parseFloat((m.qtd*custo).toFixed(4));
    showToast('Matéria-prima atualizada','green');
    closeModal('modal-materia');marcarAlterado();renderEstoque();renderAlertaEstoquePage();
    return;
  }
  // Reaproveita normalizarNomeMp/encontrarMpParecida (Levenshtein), já usados em Colar Nota,
  // pra avisar de duplicidade também no cadastro manual — antes só quem colava nota via Colar
  // Nota tinha esse aviso; cadastrar "Soda Cáustica" já tendo "Soda Caustica" (sem acento)
  // passava direto e criava duas linhas de estoque pro mesmo insumo.
  const criarMateria=()=>{
    const estoqueInicial=parseFloat(document.getElementById('mp-estoque').value)||0;
    const novaMpId=nextId('materias');
    state.materias.push({id:novaMpId,nome,qtd:estoqueInicial,unidade,custo,minimo,fornecedorId,...(ativo?{}:{ativo:false}),valorEstoque:parseFloat((estoqueInicial*custo).toFixed(4))});
    registrarMovEstoque('m',novaMpId,null,nome,estoqueInicial,estoqueInicial,'cadastro',unidade);
    showToast('Matéria-prima cadastrada','green');
    closeModal('modal-materia');marcarAlterado();renderEstoque();renderAlertaEstoquePage();
  };
  // duplicado exato/parecido já foi tratado acima por validarNomeCadastro (sem "criar mesmo assim" no exato)
  criarMateria();
}
function editarMateria(id){
  const m=state.materias.find(m=>m.id===id);
  document.getElementById('mp-edit-id').value=id;
  document.getElementById('mp-nome').value=m.nome;
  document.getElementById('mp-unidade').value=m.unidade;
  document.getElementById('mp-custo').value=m.custo;
  document.getElementById('mp-minimo').value=m.minimo;
  const _ck=document.getElementById('mp-ativo'); if(_ck) _ck.checked=estaAtivo(m);
  document.getElementById('mp-estoque-wrap').style.display='block';
  prepararCampoEstoque('mp-estoque','mp-estoque-label','mp-estoque-nota',true,m.qtd);
  limparSugestoes('mp-sugestoes');
  populaSelectFornecedores();
  document.getElementById('mp-fornecedor').value=m.fornecedorId||'';
  document.getElementById('modal-materia-title').textContent='Editar Matéria-Prima';
  document.getElementById('modal-materia').classList.add('open');
}
function excluirMateria(id){
  confirmarAcao('Excluir esta matéria-prima?',()=>{
    state.materias=state.materias.filter(m=>m.id!==id);
    marcarAlterado();salvarDados();
    showToast('Matéria-prima excluída','green');renderEstoque();renderAlertaEstoquePage();
  });
}
function clearMateria(){
  ['mp-edit-id','mp-nome','mp-custo','mp-minimo','mp-estoque'].forEach(id=>document.getElementById(id).value='');
  populaSelectFornecedores();
  document.getElementById('mp-fornecedor').value='';
  document.getElementById('modal-materia-title').textContent='Nova Matéria-Prima';
  document.getElementById('mp-estoque-wrap').style.display='block';
  prepararCampoEstoque('mp-estoque','mp-estoque-label','mp-estoque-nota',false,'');
  limparSugestoes('mp-sugestoes');
}
function populaSelectFornecedores(){
  const sel=document.getElementById('mp-fornecedor');
  const atual=sel.value;
  sel.innerHTML='<option value="">— Nenhum —</option>'+state.fornecedores.map(f=>`<option value="${f.id}">${escapeHtml(f.nome)}</option>`).join('');
  sel.value=atual;
}


function openModalDescontosQuantidade(){
  const d=state.descontosQuantidade||{individualAtivo:true,individualQtd:5,individualPct:10,geralAtivo:true,geralQtd:15,geralPct:10};
  ['individualAtivo','individualQtd','individualPct','geralAtivo','geralQtd','geralPct','brindeAtivo','brindeValor','brindeQtd'].forEach(k=>{const el=document.getElementById('dq-'+k);if(!el)return;if(el.type==='checkbox')el.checked=d[k]!==false;else el.value=d[k]??(k==='brindeValor'?50:k==='brindeQtd'?1:0);});
  const eAte=document.getElementById('dq-ate'); if(eAte) eAte.value=d.ate||'';
  document.getElementById('modal-descontos-quantidade').classList.add('open');
}
function salvarDescontosQuantidade(){
  const num=k=>Number(String(document.getElementById('dq-'+k).value).replace(',','.'));
  const d={individualAtivo:document.getElementById('dq-individualAtivo').checked,individualQtd:num('individualQtd'),individualPct:num('individualPct'),geralAtivo:document.getElementById('dq-geralAtivo').checked,geralQtd:num('geralQtd'),geralPct:num('geralPct'),brindeAtivo:document.getElementById('dq-brindeAtivo').checked,brindeValor:num('brindeValor'),brindeQtd:Math.floor(num('brindeQtd'))};
  if(![d.individualQtd,d.geralQtd].every(v=>Number.isFinite(v)&&v>0)||![d.individualPct,d.geralPct].every(v=>Number.isFinite(v)&&v>=0&&v<=100)){showToast('Confira as quantidades e percentuais (0 a 100%)','red');return;}
  if(!(d.brindeValor>0)||!(d.brindeQtd>=1)){showToast('Brinde: informe o valor (maior que zero) e a quantidade (1 ou mais)','red');return;}
  const ate=document.getElementById('dq-ate')?.value||''; if(ate) d.ate=ate;
  state.descontosQuantidade=d;marcarAlterado();closeModal('modal-descontos-quantidade');renderPrecVisaoGeral();
  if(document.getElementById('modal-venda')?.classList.contains('open')){recalcularPrecosPromocionaisVenda();renderVendaItensLista();}
  showToast('Promoções por quantidade salvas','green');
}
