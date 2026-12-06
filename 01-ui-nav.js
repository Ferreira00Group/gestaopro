// ============ DASHBOARD TABS (economiza espaço: alterna blocos em vez de empilhar) ============
function dashTabSwitch(group,tab,btn){
  const container=btn.closest('.table-card,.chart-card');
  container.querySelectorAll('.tab-mini').forEach(b=>b.classList.remove('active'));
  btn.classList.add('active');
  container.querySelectorAll('.dash-tab-content[data-group="'+group+'"]').forEach(el=>{
    el.style.display=(el.dataset.tab===tab)?'':'none';
  });
  setTimeout(()=>{
    if(chartDash&&typeof chartDash.resize==='function')chartDash.resize();
    if(chart30Dias&&typeof chart30Dias.resize==='function')chart30Dias.resize();
  },50);
}

// ============ CHARTS ============
let chartDash=null, chartFin=null, chartRel=null, chartHistPreco=null, chart30Dias=null;
if(typeof Chart!=='undefined'){
  Chart.defaults.font.family="'Inter', sans-serif";
  Chart.defaults.color='#9A9486';
}

function renderChart30Dias(){
  destroyChart(chart30Dias);
  if(!chartJsDisponivel())return;
  const hoje=today();
  const dias=[];
  for(let i=29;i>=0;i--){
    const d=new Date(hoje+'T00:00:00');
    d.setDate(d.getDate()-i);
    dias.push(d.toISOString().slice(0,10));
  }
  const valoresPorDia=dias.map(d=>state.vendas.filter(v=>v.tipo!=='orcamento'&&v.data===d).reduce((s,v)=>s+v.total,0));
  const labels=dias.map(d=>{const[,mo,day]=d.split('-');return`${day}/${mo}`});

  const ctx=document.getElementById('chart-vendas-30d');
  if(!ctx)return;

  // Gradiente suave por trás da linha (efeito "area chart" mais refinado)
  const gradiente=ctx.getContext('2d').createLinearGradient(0,0,0,ctx.clientHeight||220);
  gradiente.addColorStop(0,'rgba(201,162,75,0.28)');
  gradiente.addColorStop(1,'rgba(201,162,75,0)');

  chart30Dias=new Chart(ctx,{
    type:'line',
    data:{labels,datasets:[{
      label:'Vendas',data:valoresPorDia,
      borderColor:'#C9A24B',backgroundColor:gradiente,
      fill:true,tension:.4,borderWidth:3,
      pointRadius:3,pointHoverRadius:6,
      pointBackgroundColor:'#C9A24B',pointBorderColor:'#141415',pointBorderWidth:2,
      pointHoverBorderWidth:3,
    }]},
    options:{
      responsive:true,maintainAspectRatio:false,
      interaction:{mode:'index',intersect:false},
      plugins:{
        legend:{display:false},
        tooltip:{backgroundColor:'#232326',padding:12,cornerRadius:10,displayColors:false,titleFont:{weight:'600'},callbacks:{title:c=>`${c[0].label}`,label:c=>` ${fmt(c.parsed.y)}`}}
      },
      scales:{
        y:{beginAtZero:true,suggestedMax:10,border:{display:false},ticks:{callback:v=>fmt(v),font:{size:10.5}},grid:{color:'rgba(255,255,255,.06)'}},
        x:{border:{display:false},grid:{display:false},ticks:{font:{size:9.5},maxRotation:0,autoSkip:true,maxTicksLimit:8}}
      }
    }
  });
}
function destroyChart(c){if(c){try{c.destroy();}catch(e){}}}
function chartJsDisponivel(){
  if(typeof Chart==='undefined'){
    console.warn('[GestãoPRO] Chart.js não carregou (CDN bloqueado/offline) — gráfico não será exibido.');
    return false;
  }
  return true;
}

function renderChartDash(){
  destroyChart(chartDash);
  if(!chartJsDisponivel())return;
  let meses=getUltimosMeses(6);
  const nomeMes=['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];

  // 1. Remover meses zerados do início (sem movimento algum)
  const entradas=meses.map(m=>state.financeiro.filter(f=>f.tipo==='entrada'&&f.data.startsWith(m)).reduce((s,f)=>s+f.valor,0));
  const saidas=meses.map(m=>state.financeiro.filter(f=>f.tipo==='saida'&&f.data.startsWith(m)).reduce((s,f)=>s+f.valor,0));
  const lucro=entradas.map((e,i)=>e-saidas[i]);

  // Encontrar primeiro índice com algum movimento
  let inicio=0;
  for(let i=0;i<meses.length-1;i++){
    if(entradas[i]===0&&saidas[i]===0) inicio=i+1; else break;
  }
  const mesesFiltrados=meses.slice(inicio);
  const entradasF=entradas.slice(inicio);
  const saidasF=saidas.slice(inicio);
  const lucroF=lucro.slice(inicio);
  const labels=mesesFiltrados.map(m=>{const[y,mo]=m.split('-');return`${nomeMes[parseInt(mo)-1]}/${y.slice(2)}`});

  const ctx=document.getElementById('chart-dash');
  if(!ctx)return;

  // 2. Cores consistentes e claras: verde para entradas, vermelho para saídas, linha azul para lucro
  // 3. Escala separada para a linha de lucro (yAxisID) para não distorcer as barras
  chartDash=new Chart(ctx,{
    type:'bar',
    data:{labels,datasets:[
      {
        label:'Entradas',data:entradasF,
        backgroundColor:'rgba(39,174,96,0.85)',
        borderColor:'rgba(39,174,96,1)',
        borderWidth:1,borderRadius:6,borderSkipped:false,order:2,
        yAxisID:'y'
      },
      {
        label:'Saídas',data:saidasF,
        backgroundColor:'rgba(231,76,60,0.85)',
        borderColor:'rgba(231,76,60,1)',
        borderWidth:1,borderRadius:6,borderSkipped:false,order:2,
        yAxisID:'y'
      },
      {
        label:'Lucro',data:lucroF,type:'line',
        borderColor:'#C9A24B',
        backgroundColor:'rgba(201,162,75,0.08)',
        fill:true,tension:.4,
        pointRadius:5,pointBackgroundColor:'#C9A24B',
        pointBorderColor:'#141415',pointBorderWidth:2,
        borderWidth:2.5,order:1,
        yAxisID:'y2'
      },
    ]},
    options:{
      responsive:true,maintainAspectRatio:false,
      interaction:{mode:'index',intersect:false},
      plugins:{
        legend:{
          display:true,
          position:'top',
          labels:{
            usePointStyle:true,pointStyle:'circle',
            font:{size:11},padding:16,
            color:'#555'
          }
        },
        tooltip:{
          backgroundColor:'#232326',padding:12,cornerRadius:10,
          callbacks:{
            title:c=>`${c[0].label}`,
            label:c=>` ${c.dataset.label}: ${fmt(c.parsed.y)}`
          }
        }
      },
      scales:{
        y:{
          position:'left',
          ticks:{callback:v=>fmt(v),font:{size:10}},
          grid:{color:'rgba(255,255,255,.06)'},
          title:{display:true,text:'Entradas / Saídas',font:{size:10},color:'#888'}
        },
        y2:{
          position:'right',
          ticks:{callback:v=>fmt(v),font:{size:10}},
          grid:{drawOnChartArea:false},
          title:{display:true,text:'Lucro',font:{size:10},color:'#C9A24B'}
        },
        x:{grid:{display:false},ticks:{font:{size:10}}}
      }
    }
  });

  // KPIs abaixo do gráfico (mês atual)
  const kpiEl=document.getElementById('dash-chart-kpis');
  if(kpiEl){
    const e=entradasF[entradasF.length-1]||0;
    const s=saidasF[saidasF.length-1]||0;
    const l=lucroF[lucroF.length-1]||0;
    const cor=l>=0?'var(--green)':'var(--red)';
    kpiEl.innerHTML=`
      <div style="background:rgba(76,195,138,.12);border-radius:8px;padding:7px 12px;font-size:12px"><span style="color:var(--muted)">Entradas</span><br><strong style="color:var(--green)">${fmt(e)}</strong></div>
      <div style="background:rgba(229,96,79,.12);border-radius:8px;padding:7px 12px;font-size:12px"><span style="color:var(--muted)">Saídas</span><br><strong style="color:var(--red)">${fmt(s)}</strong></div>
      <div style="background:var(--gold-soft);border-radius:8px;padding:7px 12px;font-size:12px"><span style="color:var(--muted)">Lucro mês</span><br><strong style="color:${cor}">${fmt(l)}</strong></div>`;
  }
}
let chartDespCat=null, chartDespVs=null;

function showFinTab(tab,btn){
  ['movimentacoes','despesas','fechamento'].forEach(t=>{
    const el=document.getElementById('fin-tab-'+t);
    if(el) el.style.display=t===tab?'block':'none';
  });
  document.querySelectorAll('#page-financeiro .tab').forEach(b=>b.classList.remove('active'));
  if(btn) btn.classList.add('active');
  if(tab==='despesas') renderDespesasCategoria();
  if(tab==='fechamento') renderFechamentoHistorico();
}

// Agrupa lançamentos de saída por categoria, ignorando diferenças de maiúsculas/espaços
// (ex: "Gasolina" e "gasolina " caem no mesmo grupo). Sem categoria definida vira "Outros".
function agruparDespesasPorCategoria(itens){
  const map={};
  itens.forEach(f=>{
    const raw=(f.categoria||'Outros').trim()||'Outros';
    const key=raw.toLowerCase();
    if(!map[key]) map[key]={label:raw,total:0};
    map[key].total+=f.valor;
  });
  return Object.values(map).sort((a,b)=>b.total-a.total);
}
function renderDespesasCategoria(){
  const mesEl=document.getElementById('desp-mes');
  if(!mesEl) return;
  if(!mesEl.value) mesEl.value=today().slice(0,7);
  const mes=mesEl.value;

  // CATEGORIAS: compras de MP, custos fixos (cadastrados), outros lançamentos de saída
  const comprasMes=state.compras.filter(c=>c.data.startsWith(mes));
  // exclui lançamentos com compraId: são o mesmo valor já contado em totalMP (via state.compras),
  // então incluí-los aqui contaria a mesma compra 2x em totalDespesas
  const finSaidas=state.financeiro.filter(f=>f.tipo==='saida'&&!f.retirada&&f.data.startsWith(mes)&&!f.compraId);
  const finEntradas=state.financeiro.filter(f=>f.tipo==='entrada'&&f.data.startsWith(mes));
  const vendasMes=state.vendas.filter(v=>v.data.startsWith(mes));

  const totalMP=comprasMes.reduce((s,c)=>s+c.total,0);
  const totalCF=(state.custosFixos||[]).reduce((s,c)=>s+(c.valor||0),0);
  const totalOutros=finSaidas.reduce((s,f)=>s+f.valor,0);
  const totalEntradas=finEntradas.reduce((s,f)=>s+f.valor,0);
  const totalVendas=vendasMes.reduce((s,v)=>s+v.total,0);

  const totalDespesas=totalMP+totalCF+totalOutros;

  // PIZZA CHART
  if(chartDespCat){chartDespCat.destroy();chartDespCat=null;}
  if(chartDespVs){chartDespVs.destroy();chartDespVs=null;}
  if(!chartJsDisponivel())return;

  const ctx1=document.getElementById('chart-despesas-cat');
  if(ctx1&&totalDespesas>0){
    chartDespCat=new Chart(ctx1,{
      type:'doughnut',
      data:{
        labels:['Matéria-Prima','Custos Fixos','Outras Saídas'],
        datasets:[{data:[totalMP,totalCF,totalOutros],backgroundColor:['#C9A24B','#7E6A3A','#55524A'],borderWidth:3,borderColor:'#141415',hoverOffset:8}]
      },
      options:{responsive:true,maintainAspectRatio:false,cutout:'65%',
        plugins:{
          legend:{display:false},
          tooltip:{backgroundColor:'#232326',padding:12,cornerRadius:10,
            callbacks:{label:c=>`  ${c.label}: ${fmt(c.parsed)} (${totalDespesas>0?(c.parsed/totalDespesas*100).toFixed(1)+'%':'—'})`}}
        }
      }
    });
    // legenda customizada abaixo — importante: NÃO anexar dentro de .chart-wrap (ele tem
    // altura fixa, só pro canvas do gráfico); um container com altura fixa não cresce pra
    // caber conteúdo extra, e o que passar do limite invade visualmente o card seguinte.
    // Por isso anexamos no .chart-card (o pai do .chart-wrap), que tem altura livre.
    const cardEl=ctx1.parentElement.parentElement;
    const legRows=[['#C9A24B','Matéria-Prima',totalMP],['#7E6A3A','Custos Fixos',totalCF],['#55524A','Outras Saídas',totalOutros]];
    let legHtml='<div style="margin-top:10px;display:flex;flex-direction:column;gap:5px">';
    legRows.forEach(([cor,nome,val])=>{
      const pct=totalDespesas>0?(val/totalDespesas*100).toFixed(1):0;
      legHtml+=`<div style="display:flex;align-items:center;gap:8px">
        <div style="width:10px;height:10px;border-radius:2px;background:${cor};flex-shrink:0"></div>
        <span style="font-size:12px;flex:1;color:var(--text)">${nome}</span>
        <strong style="font-size:12px">${fmt(val)} <span style="color:var(--muted);font-weight:400;font-size:11px">${pct}%</span></strong>
      </div>`;
    });
    legHtml+='</div>';
    // remove legenda anterior se existir
    const oldLeg=cardEl.querySelector('.desp-leg');
    if(oldLeg)oldLeg.remove();
    const div=document.createElement('div');div.className='desp-leg';div.innerHTML=legHtml;
    cardEl.appendChild(div);

    // Detalhamento de "Outras Saídas" por categoria (ex: Gasolina, Manutenção...)
    const oldDet=cardEl.querySelector('.desp-leg-detalhe');
    if(oldDet)oldDet.remove();
    if(totalOutros>0){
      const porCategoria=agruparDespesasPorCategoria(finSaidas);
      let detHtml=`<div style="margin-top:14px;padding-top:12px;border-top:1px dashed var(--border)">
        <div style="font-size:12px;font-weight:700;color:var(--muted);margin-bottom:8px">Outras Saídas — por categoria</div>`;
      porCategoria.forEach(({label,total})=>{
        const pct=totalOutros>0?(total/totalOutros*100).toFixed(1):0;
        detHtml+=`<div style="display:flex;align-items:center;gap:8px;margin-bottom:5px">
          <span style="font-size:12px;flex:1;color:var(--text)">${escapeHtml(label)}</span>
          <strong style="font-size:12px">${fmt(total)} <span style="color:var(--muted);font-weight:400;font-size:11px">${pct}%</span></strong>
        </div>`;
      });
      detHtml+='</div>';
      const detDiv=document.createElement('div');detDiv.className='desp-leg-detalhe';detDiv.innerHTML=detHtml;
      cardEl.appendChild(detDiv);
    }
  } else if(ctx1){ctx1.parentElement.innerHTML='<div style="text-align:center;padding:30px;color:var(--muted);font-size:13px">Sem despesas registradas neste mês</div>';}

  const ctx2=document.getElementById('chart-despesas-vs');
  if(ctx2){
    chartDespVs=new Chart(ctx2,{
      type:'bar',
      data:{
        labels:['Receita','Despesas','Saldo'],
        datasets:[{
          data:[totalVendas+totalEntradas, totalDespesas, (totalVendas+totalEntradas)-totalDespesas],
          backgroundColor:['rgba(39,174,96,.8)','rgba(231,76,60,.8)',(totalVendas+totalEntradas-totalDespesas)>=0?'rgba(201,162,75,.8)':'rgba(231,76,60,.8)'],
          borderRadius:10,borderSkipped:false,borderWidth:0
        }]
      },
      options:{responsive:true,maintainAspectRatio:false,
        plugins:{
          legend:{display:false},
          tooltip:{backgroundColor:'#232326',padding:12,cornerRadius:10,
            callbacks:{label:c=>` ${fmt(c.parsed.y)}`}}
        },
        scales:{y:{ticks:{callback:v=>fmt(v),font:{size:10}},grid:{color:'rgba(255,255,255,.06)'}},x:{grid:{display:false},ticks:{font:{size:11,weight:'600'}}}}
      }
    });
  }

  // DETALHES TABLE
  const el=document.getElementById('desp-detalhes');
  if(!el) return;

  const [y,m]=mes.split('-');
  const nomes=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];

  el.innerHTML=`
    <div class="cards-grid cards-grid-4" style="margin-bottom:16px">
      <div class="stat-card red"><div class="label">Total Despesas</div><div class="value">${fmt(totalDespesas)}</div><div class="sub">${nomes[parseInt(m)-1]}</div></div>
      <div class="stat-card red"><div class="label">Matéria-Prima</div><div class="value">${fmt(totalMP)}</div><div class="sub">${totalDespesas>0?(totalMP/totalDespesas*100).toFixed(0)+'% do total':''}</div></div>
      <div class="stat-card yellow"><div class="label">Custos Fixos</div><div class="value">${fmt(totalCF)}</div><div class="sub">${totalDespesas>0?(totalCF/totalDespesas*100).toFixed(0)+'% do total':''}</div></div>
      <div class="stat-card"><div class="label">Outras Saídas</div><div class="value">${fmt(totalOutros)}</div><div class="sub">${finSaidas.length} lançamento(s)</div></div>
    </div>
    ${finSaidas.length>0?`
    <div class="table-card">
      <div style="padding:14px 20px;border-bottom:1px solid var(--border)"><strong>Saídas Registradas — ${nomes[parseInt(m)-1]}</strong></div>
      <div class="table-scroll"><table>
        <thead><tr><th>Data</th><th>Descrição</th><th>Valor</th><th>% do Total</th></tr></thead>
        <tbody>
          ${[...finSaidas].sort((a,b)=>b.valor-a.valor).map(f=>`<tr>
            <td>${fmtDate(f.data)}</td>
            <td>${escapeHtml(f.desc)}</td>
            <td style="color:var(--red);font-weight:700">${fmt(f.valor)}</td>
            <td><div style="display:flex;align-items:center;gap:8px">
              <div style="flex:1;height:6px;background:var(--card-2);border-radius:3px;overflow:hidden"><div style="height:100%;background:var(--red);width:${totalDespesas>0?(f.valor/totalDespesas*100).toFixed(0)+'%':'0%'}"></div></div>
              <span style="font-size:12px;color:var(--muted);min-width:36px">${totalDespesas>0?(f.valor/totalDespesas*100).toFixed(1)+'%':'—'}</span>
            </div></td>
          </tr>`).join('')}
        </tbody>
      </table></div>
    </div>`:''}
  `;
}

// ============ FECHAMENTO MENSAL ============
function gerarFechamento(){
  const mes=document.getElementById('fech-mes').value;
  if(!mes){showToast('Selecione o mês','red');return;}
  const snap=calcularSnapshotMes(mes);
  renderSnapshotFechamento(snap, document.getElementById('fech-resultado'), true);
  document.getElementById('fech-resultado').style.display='block';
}

function calcularSnapshotMes(mes){
  const vendas=state.vendas.filter(v=>v.data.startsWith(mes));
  const compras=state.compras.filter(c=>c.data.startsWith(mes));
  const finEntradas=state.financeiro.filter(f=>f.tipo==='entrada'&&f.data.startsWith(mes));
  // exclui lançamentos de compra (compraId): já contados em custoMP via state.compras — somar
  // de novo aqui contaria a mesma compra 2x no lucro líquido do fechamento.
  const finSaidas=state.financeiro.filter(f=>f.tipo==='saida'&&!f.retirada&&f.data.startsWith(mes)&&!f.compraId);
  const pagamentos=state.pagamentos.filter(p=>p.data.startsWith(mes));

  const receita=vendas.reduce((s,v)=>s+v.total,0);
  const custoMP=compras.reduce((s,c)=>s+c.total,0);
  const custosFixos=(state.custosFixos||[]).reduce((s,c)=>s+(c.valor||0),0);
  const outrasSaidas=finSaidas.reduce((s,f)=>s+f.valor,0);
  const entradasExtras=finEntradas.reduce((s,f)=>s+f.valor,0);
  const recebimentosFiado=pagamentos.filter(p=>!p.desconto).reduce((s,p)=>s+p.valor,0);
  const descontosConcedidos=pagamentos.filter(p=>p.desconto).reduce((s,p)=>s+p.valor,0); // v5.100.1
  const lucroBruto=receita-custoMP;
  const lucroLiquido=lucroBruto-custosFixos-outrasSaidas+entradasExtras-descontosConcedidos;
  const margemLiq=receita>0?(lucroLiquido/receita*100):0;

  // inadimplência no momento do fechamento (por parcela/unidade de dívida em aberto, valor
  // que de fato ainda falta — não o total da venda inteira, que pode já estar parcialmente paga)
  const hoje=today();
  const inadimplentesValor=getUnidadesFiadoFlat().filter(u=>u.status!=='pago'&&u.vencimento&&u.vencimento<=mes+'-31').reduce((s,u)=>s+u.valorRestante,0);

  return {mes,receita,custoMP,custosFixos,outrasSaidas,descontosConcedidos,entradasExtras,recebimentosFiado,lucroBruto,lucroLiquido,margemLiq,inadimplentesValor,vendasCount:vendas.length,comprasCount:compras.length};
}

function renderSnapshotFechamento(snap, el, mostrarComparativo){
  const [y,m]=snap.mes.split('-');
  const nomes=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
  const label=nomes[parseInt(m)-1]+' / '+y;

  // Mês anterior para comparativo
  const mesAnt=new Date(parseInt(y),parseInt(m)-2,1);
  const mesAntStr=`${mesAnt.getFullYear()}-${String(mesAnt.getMonth()+1).padStart(2,'0')}`;
  const snapAnt=mostrarComparativo?calcularSnapshotMes(mesAntStr):null;

  const varPct=(atual,ant)=>{
    if(!ant||ant===0) return '';
    const v=((atual-ant)/Math.abs(ant)*100);
    const cor=v>=0?'var(--green)':'var(--red)';
    return `<span style="font-size:11px;color:${cor};margin-left:6px">${v>=0?'▲ +':'▼ '}${Math.abs(v).toFixed(1)}%</span>`;
  };

  el.innerHTML=`
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;flex-wrap:wrap;gap:8px">
      <h3 style="font-size:16px;font-weight:800">Fechamento — ${label}</h3>
      ${snap.lucroLiquido>=0?'<span class="badge badge-green" style="font-size:13px;padding:6px 14px">Lucro</span>':'<span class="badge badge-red" style="font-size:13px;padding:6px 14px">Prejuízo</span>'}
    </div>
    <div class="cards-grid cards-grid-4" style="margin-bottom:16px">
      <div class="stat-card green"><div class="label">Receita Bruta</div><div class="value">${fmt(snap.receita)}${snapAnt?varPct(snap.receita,snapAnt.receita):''}</div><div class="sub">${snap.vendasCount} vendas</div></div>
      <div class="stat-card red"><div class="label">Total Despesas</div><div class="value">${fmt(snap.custoMP+snap.custosFixos+snap.outrasSaidas)}</div><div class="sub">MP + fixos + outros</div></div>
      <div class="stat-card ${snap.lucroLiquido>=0?'green':'red'}"><div class="label">Lucro Líquido</div><div class="value">${fmt(snap.lucroLiquido)}${snapAnt?varPct(snap.lucroLiquido,snapAnt.lucroLiquido):''}</div><div class="sub">Margem ${snap.margemLiq.toFixed(1)}%</div></div>
      <div class="stat-card yellow"><div class="label">Inadimplência</div><div class="value">${fmt(snap.inadimplentesValor)}</div><div class="sub">fiado em aberto</div></div>
    </div>
    <div class="table-card" style="margin-bottom:${mostrarComparativo?'16px':'0'}">
      <div style="padding:14px 20px;border-bottom:1px solid var(--border)"><strong>Detalhamento</strong>${snapAnt?`<span style="font-size:12px;color:var(--muted);margin-left:10px">vs ${nomes[mesAnt.getMonth()]} (anterior)</span>`:''}</div>
      <div style="padding:0">
        ${[
          {l:'(+) Receita de Vendas',v:snap.receita,va:snapAnt?.receita,bold:true,cor:'var(--green)'},
          {l:'(+) Entradas Extras',v:snap.entradasExtras,va:snapAnt?.entradasExtras,cor:'var(--green)'},
          {l:'(−) Custo de MP',v:snap.custoMP,va:snapAnt?.custoMP,cor:snap.custoMP>0?'var(--red)':'var(--muted)'},
          {l:'(−) Custos Fixos',v:snap.custosFixos,va:snapAnt?.custosFixos,cor:snap.custosFixos>0?'var(--red)':'var(--muted)'},
          {l:'(−) Outras Saídas',v:snap.outrasSaidas,va:snapAnt?.outrasSaidas,cor:snap.outrasSaidas>0?'var(--red)':'var(--muted)'},
          ...((snap.descontosConcedidos>0.009||(snapAnt&&snapAnt.descontosConcedidos>0.009))?[{l:'(−) Descontos concedidos',v:snap.descontosConcedidos||0,va:snapAnt?.descontosConcedidos,cor:'var(--red)'}]:[]),
          {l:'= Lucro Líquido',v:snap.lucroLiquido,va:snapAnt?.lucroLiquido,bold:true,cor:snap.lucroLiquido>=0?'var(--green)':'var(--red)',sep:true,grande:true},
          {l:'Recebimentos Fiado (caixa)',v:snap.recebimentosFiado,va:snapAnt?.recebimentosFiado,cor:'var(--blue)'},
        ].map(row=>`
          <div style="display:flex;justify-content:space-between;align-items:center;padding:${row.grande?'12px':'9px'} 20px;${row.sep?'border-top:2px solid var(--border);':''}background:${row.grande?(snap.lucroLiquido>=0?'#EAFAF1':'#FDEDEC'):'transparent'}">
            <span style="font-size:13px;font-weight:${row.bold?'700':'400'};color:${row.bold?'var(--text)':'var(--muted)'}">${row.l}</span>
            <div style="text-align:right">
              <span style="font-size:${row.grande?'15px':'13px'};font-weight:${row.bold?'800':'500'};color:${row.cor}">${fmt(Math.abs(row.v))}</span>
              ${row.va!=null?`<span style="font-size:11px;color:var(--muted);margin-left:8px">${fmt(row.va)}</span>`:''}
              ${row.va!=null?varPct(row.v,row.va):''}
            </div>
          </div>`).join('')}
      </div>
    </div>`;
}

function salvarSnapshotFechamento(){
  const mes=document.getElementById('fech-mes').value;
  if(!mes){showToast('Selecione o mês e gere o fechamento primeiro','red');return;}
  if(!state.fechamentos) state.fechamentos=[];
  const snap=calcularSnapshotMes(mes);
  snap.savedAt=new Date().toISOString();
  state.fechamentos=state.fechamentos.filter(f=>f.mes!==mes);
  state.fechamentos.push(snap);
  marcarAlterado();
  showToast('Snapshot salvo!','green');
  renderFechamentoHistorico();
}

function renderFechamentoHistorico(){
  const el=document.getElementById('fech-historico');
  if(!el) return;
  const fechamentos=(state.fechamentos||[]).sort((a,b)=>b.mes.localeCompare(a.mes));
  if(fechamentos.length===0){
    el.innerHTML='<div class="detail-panel" style="text-align:center;color:var(--muted);font-size:13px">Nenhum snapshot salvo ainda. Gere um fechamento e clique em "Salvar Snapshot" para guardar o histórico.</div>';
    return;
  }
  el.innerHTML='<h3 style="font-size:15px;font-weight:700;margin-bottom:12px">Histórico de Fechamentos</h3>'+
    fechamentos.map(snap=>{
      const wrapper=document.createElement('div');
      wrapper.className='detail-panel';wrapper.style.marginBottom='16px';
      renderSnapshotFechamento(snap,wrapper,false);
      return wrapper.outerHTML;
    }).join('');
  // since we can't use outerHTML on a freshly created element with innerHTML, render directly
  el.innerHTML='<h3 style="font-size:15px;font-weight:700;margin-bottom:12px">Histórico de Fechamentos</h3>';
  fechamentos.forEach(snap=>{
    const div=document.createElement('div');
    div.className='detail-panel';div.style.marginBottom='16px';
    renderSnapshotFechamento(snap,div,false);
    el.appendChild(div);
  });
}

function renderChartFinanceiro(){
  destroyChart(chartFin);
  if(!chartJsDisponivel())return;
  const meses=getUltimosMeses(6);
  const nomeMes=['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
  const labels=meses.map(m=>{const[y,mo]=m.split('-');return`${nomeMes[parseInt(mo)-1]}/${y.slice(2)}`});
  const entradas=meses.map(m=>state.financeiro.filter(f=>f.tipo==='entrada'&&f.data.startsWith(m)).reduce((s,f)=>s+f.valor,0));
  const saidas=meses.map(m=>state.financeiro.filter(f=>f.tipo==='saida'&&f.data.startsWith(m)).reduce((s,f)=>s+f.valor,0));
  const saldo=entradas.map((e,i)=>e-saidas[i]);
  const ctx=document.getElementById('chart-financeiro');
  if(!ctx)return;
  chartFin=new Chart(ctx,{
    type:'line',
    data:{labels,datasets:[
      {label:'Entradas',data:entradas,borderColor:'#27AE60',backgroundColor:'rgba(39,174,96,.12)',
        tension:.4,fill:true,pointRadius:6,pointBackgroundColor:'#27AE60',pointBorderColor:'#141415',pointBorderWidth:2,borderWidth:2.5},
      {label:'Saídas',data:saidas,borderColor:'#E74C3C',backgroundColor:'rgba(231,76,60,.07)',
        tension:.4,fill:true,pointRadius:6,pointBackgroundColor:'#E74C3C',pointBorderColor:'#141415',pointBorderWidth:2,borderWidth:2.5},
      {label:'Saldo',data:saldo,borderColor:'#C9A24B',
        backgroundColor:function(ctx){
          const g=ctx.chart.ctx.createLinearGradient(0,0,0,240);
          g.addColorStop(0,'rgba(201,162,75,.22)');g.addColorStop(1,'rgba(201,162,75,.02)');return g;
        },
        tension:.4,fill:true,pointRadius:6,pointBackgroundColor:'#C9A24B',pointBorderColor:'#141415',pointBorderWidth:2,borderWidth:2.5},
    ]},
    options:{responsive:true,maintainAspectRatio:false,
      plugins:{
        legend:{display:false},
        tooltip:{
          backgroundColor:'#232326',padding:12,cornerRadius:10,
          callbacks:{
            title:ctx=>`${ctx[0].label}`,
            label:ctx=>` ${ctx.dataset.label}: ${fmt(ctx.parsed.y)}`
          }
        }
      },
      scales:{
        y:{ticks:{callback:v=>fmt(v),font:{size:10}},grid:{color:'rgba(255,255,255,.06)'}},
        x:{grid:{display:false},ticks:{font:{size:10}}}
      }
    }
  });
}

// ============ NAV ============
function toggleSidebar(){
  const sb=document.getElementById('sidebar');
  const bd=document.getElementById('sidebar-backdrop');
  const hb=document.getElementById('hamburger');
  const open=sb.classList.toggle('open');
  bd.classList.toggle('open',open);
  hb.classList.toggle('open',open);
  if(!open) recolherFooterMenu();
}
// Recolhe o bloco "Backup e manutenção" do rodapé do menu (chamado ao fechar o menu)
function recolherFooterMenu(){
  const el=document.getElementById('footer-actions-collapsible');
  const icon=document.getElementById('footer-toggle-icon');
  if(el) el.style.display='none';
  if(icon) icon.classList.remove('open');
}
function toggleFooterMenu(){
  const el=document.getElementById('footer-actions-collapsible');
  const icon=document.getElementById('footer-toggle-icon');
  const abrindo=el.style.display==='none';
  el.style.display=abrindo?'block':'none';
  icon.classList.toggle('open',abrindo);
}
// Toque na linha da versão (rodapé do menu) abre a manutenção: verificar atualização / limpar cache.
// Espera 600ms sem novo toque para não atrapalhar os 5 toques do modo diagnóstico.
let _toquesVersao=0, _timerVersao=null;
function tocarVersao(){
  _toquesVersao++;
  clearTimeout(_timerVersao);
  _timerVersao=setTimeout(()=>{
    const unico=_toquesVersao===1;
    _toquesVersao=0;
    if(!unico) return;
    closeSidebar();
    abrirAvisoDados('Manutenção','Versão '+APP_VERSION+'. Use depois de subir uma versão nova ou se o app parecer desatualizado. Seus dados não são apagados.',
      [{texto:'Verificar atualização',classe:'btn-primary',acao:verificarAtualizacao},
       {texto:'Limpar cache e recarregar',classe:'btn-outline',acao:forcarLimpezaCache},
       {texto:'Fechar',classe:'btn-outline'}]);
  },600);
}
function closeSidebar(){
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebar-backdrop').classList.remove('open');
  document.getElementById('hamburger').classList.remove('open');
  recolherFooterMenu();
}
function toggleNavGroup(id){
  const g=document.getElementById('grp-'+id);
  if(g) g.classList.toggle('open');
}
// Filtros de atalho vindos dos cards do painel (não persistem: ficam só em memória e são
// limpos sempre que a pessoa entra na tela pelo menu — ver goto()).
let vendaDiaFiltro='';          // 'AAAA-MM-DD' ou ''
let vendaIdFiltro=null;         // v5.100.18: id de uma venda específica (vindo da linha do tempo do Cliente 360) ou null
let finDiaFiltro=null;          // {data, modo:'recebido'|'gastos'} ou null
let estoqueBaixoFiltro=false;   // true = só itens abaixo do mínimo

// Selo "filtro ativo" com botão ✕ (usado em Vendas, Financeiro e Estoque)
function filtroAtivoHtml(rotulo,onLimpar,extra){
  return `<div class="filtro-ativo"><span class="filtro-ativo-chip">${rotulo}<button type="button" onclick="${onLimpar}" title="Limpar filtro" aria-label="Limpar filtro">✕</button></span>${extra||''}</div>`;
}

// v5.99.0 — ao navegar, o texto de TODAS as buscas some (busca global e a de cada tela).
// Só o texto digitado: chips e filtros de tipo/status continuam como estão.
function limparBuscasAoNavegar(){
  if(typeof limparBuscaGlobalTexto==='function') limparBuscaGlobalTexto();
  if(typeof state!=='undefined'&&state){
    state.venda_filter='';state.estoque_filter='';state.fornecedor_filter='';state.precificacao_filter='';
  }
  try{ if(typeof movFiltro!=='undefined'&&movFiltro) movFiltro.q=''; }catch(e){}
  document.querySelectorAll('input.search-input').forEach(i=>{i.value='';});
}

function gotoClientesDevendo(semHistorico=false, filtro='devendo'){
  if(!semHistorico) registrarHistoricoGestaoPro('clientes');
  limparBuscasAoNavegar();
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
  document.querySelectorAll('nav a').forEach(a=>a.classList.remove('active'));
  const pgCl = document.getElementById('page-clientes');
  if(pgCl) pgCl.classList.add('active');
  const navLink=document.querySelector('nav a[data-page="clientes"]');
  if(navLink) navLink.classList.add('active');
  closeSidebar();
  if(typeof clienteFocoLimpar==='function') clienteFocoLimpar();
  if(typeof state !== 'undefined' && state){
    state.cliente_status_filter = filtro;
    state.cliente_filter = '';
  }
  const sel = document.getElementById('cliente-status-filter');
  if(sel) sel.value = filtro;
  const inpBusca = document.getElementById('cliente-busca-input');
  if(inpBusca) inpBusca.value = '';
  if(typeof renderClientes === 'function') renderClientes();
  requestAnimationFrame(ajustarStickyTabela);
}

function goto(page, semHistorico=false){
  if(page === 'receber'){
    gotoClientesDevendo(semHistorico);
    return;
  }
  if(!semHistorico) registrarHistoricoGestaoPro(page);
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
  document.querySelectorAll('nav a').forEach(a=>a.classList.remove('active'));
  const destino=document.getElementById('page-'+page);
  if(!destino) return;
  destino.classList.add('active');
  const navLink=document.querySelector(`nav a[data-page="${page}"]`);
  if(navLink){
    navLink.classList.add('active');
    const g=navLink.closest('.nav-group');
    document.querySelectorAll('.nav-group').forEach(x=>x.classList.toggle('open',x===g));
  }
  closeSidebar();
  limparBuscasAoNavegar();
  if(page!=='clientes'&&typeof clienteFocoLimpar==='function') clienteFocoLimpar();
  if(page==='clientes'&&typeof limparFiltrosClientes==='function') limparFiltrosClientes();
  // entrar pelo menu sempre abre sem os filtros de atalho do painel
  if(page==='vendas'){ vendaDiaFiltro=''; vendaIdFiltro=null; }
  if(page==='financeiro') finDiaFiltro=null;
  if(page==='meudia'&&typeof meuDiaDia!=='undefined') meuDiaDia='';
  if(page==='estoque') estoqueBaixoFiltro=false;
  render(page);
  requestAnimationFrame(ajustarStickyTabela);
}
// ───────── Atalhos dos cards do painel (Alertas e Desempenho do dia) ─────────
function gotoVendasHoje(){
  goto('vendas');
  state.venda_filter='';
  const bv=document.querySelector('#page-vendas .search-input'); if(bv) bv.value='';
  vendaDiaFiltro=today();
  filterVendaTipo('');
}
// v5.100.18 — abre a tela Vendas mostrando só uma venda (usado pela linha do tempo do Cliente 360)
function gotoVendaId(id){
  goto('vendas');
  state.venda_filter='';
  const bv=document.querySelector('#page-vendas .search-input'); if(bv) bv.value='';
  vendaDiaFiltro='';
  vendaIdFiltro=id;
  filterVendaTipo('');
}
function gotoFinanceiroDia(modo){
  goto('financeiro');
  const aba=document.querySelector('#page-financeiro .tabs .tab:nth-child(1)');
  showFinTab('movimentacoes',aba);
  finMostrarTodas=false;
  finDiaFiltro={data:today(),modo:modo};
  const mesEl=document.getElementById('fin-filtro-mes'); if(mesEl) mesEl.value=today().slice(0,7);
  const selTipo=document.getElementById('fin-filtro-tipo'); if(selTipo) selTipo.value=(modo==='recebido'?'entrada':'saida');
  renderFinanceiro();
}
function gotoEstoqueBaixo(){
  const a=getAlertasEstoque();
  goto('estoque');
  // abre a aba que tem itens baixos (Produtos primeiro; só vai p/ Matérias-Primas se for a única)
  const soMaterias=a.baixoProdutos.length===0&&a.baixoMaterias.length>0;
  state.estoque_filter='';
  const bs=document.querySelector('#estoque-produtos-wrap .search-input'); if(bs) bs.value='';
  estoqueBaixoFiltro=true;
  const aba=document.querySelector('#page-estoque .tabs .tab:nth-child('+(soMaterias?3:1)+')');
  if(aba) showEstoqueTab(soMaterias?'materias':'produtos',aba); else renderEstoque();
}
function ajustarStickyTabela(){
  const ph=document.querySelector('.page.active .page-header');
  const top=108+(ph?ph.offsetHeight:64);
  document.documentElement.style.setProperty('--sticky-table-top',top+'px');
}
let _stickyResizeTimer=null;
window.addEventListener('resize',()=>{
  clearTimeout(_stickyResizeTimer);
  _stickyResizeTimer=setTimeout(ajustarStickyTabela,150);
});
function gotoFornecedores(){
  goto('estoque');
  const btn=document.querySelector('#page-estoque .tabs .tab:nth-child(4)');
  if(btn) showEstoqueTab('fornecedores',btn);
}
// Vai pra aba Clientes já filtrada nesse cliente específico (usado ao clicar no nome do
// cliente em outras telas, como Vendas), e destaca a linha dele por alguns segundos.
function gotoCliente(clienteId){ abrirCartaoCliente(clienteId); }
function imprimirPagina(){
  // atualiza data de impressão
  const pg=document.querySelector('.page.active');
  const pageName=pg?pg.id.replace('page-',''):'';
  const el=document.getElementById('print-date-'+pageName);
  if(el) el.textContent='Gerado em: '+new Date().toLocaleString('pt-BR');
  try{
    window.print();
  }catch(e){
    showToast('Não foi possível abrir a impressão. Tente abrir este arquivo no Chrome.','erro');
  }
}
const OPCOES_IMPRESSAO=[
  {page:'dashboard',label:'Dashboard',icon:'🏠'},
  {page:'clientes',label:'Clientes',icon:'👥'},
  {page:'vendas',label:'Vendas / Pedidos',icon:'🛍️'},
  {page:'receber',label:'Contas a Receber',icon:'📥'},
  {page:'pagar',label:'Contas a Pagar',icon:'📤'},
  {page:'producao',label:'Produção',icon:'🧪'},
  {page:'estoque',label:'Estoque',icon:'📦'},
  {page:'planejamento',label:'Planejamento',icon:'🧮'},
  {page:'precificacao',label:'Precificação',icon:'🏷️'},
  {page:'financeiro',label:'Financeiro',icon:'💰'},
  {page:'relatorio',label:'Relatórios',icon:'📊'},
];
function abrirEscolhaImpressao(){
  const wrap=document.getElementById('lista-opcoes-impressao');
  wrap.innerHTML=OPCOES_IMPRESSAO.map(o=>
    `<button class="btn btn-outline" style="justify-content:flex-start" onclick="imprimirEscolha('${o.page}')">${o.icon}&nbsp; ${o.label}</button>`
  ).join('');
  openModal('modal-imprimir');
}
function imprimirEscolha(page){
  closeModal('modal-imprimir');
  goto(page);
  setTimeout(imprimirPagina,150);
}

// ============ MODALS ============
function openModal(id){
  if(id==='modal-producao')populateProducaoModal();
  if(id==='modal-ficha')populateFichaModal();
  if(id==='modal-semiacabado'){populateSemiacabadoModal();}
  if(id==='modal-materia'){clearMateria();}
  if(id==='modal-fornecedor'){clearFornecedorForm();}
  if(id==='modal-cliente'){clearClienteForm();}
  if(id==='modal-lancamento'){
    document.getElementById('lanc-data').value=today();
    document.getElementById('lanc-edit-id').value='';
    document.getElementById('modal-lanc-title').textContent='Novo Lançamento';
    document.getElementById('lanc-desc').value='';
    document.getElementById('lanc-valor').value='';
    lancCategoriaAplicar('');
    document.getElementById('lanc-tipo').value='entrada';
    popularCategoriasDespesaLista();
    toggleCategoriaLanc();
  }
  if(id==='modal-custos-fixos')openModalCustosFixos();
  if(id==='modal-canais')openModalCanais();
  if(id!=='modal-custos-fixos'&&id!=='modal-canais')
    document.getElementById(id).classList.add('open');
}
function closeModal(id){
  document.getElementById(id).classList.remove('open');
  if(id==='modal-cliente'){clearClienteForm();}
  if(id==='modal-venda'){clearVendaForm();}
}
document.querySelectorAll('.modal-overlay').forEach(m=>{
  m.addEventListener('click',e=>{if(e.target===m)m.classList.remove('open')});
});

// ── Confirmação genérica (substitui confirm() nativo, mais confiável no mobile) ──
function confirmarAcao(texto,callback){
  document.getElementById('modal-confirmar-texto').textContent=texto;
  const btnOk=document.getElementById('modal-confirmar-btn-ok');
  const novoBtn=btnOk.cloneNode(true); // remove listeners antigos
  btnOk.parentNode.replaceChild(novoBtn,btnOk);
  novoBtn.addEventListener('click',()=>{
    closeModal('modal-confirmar');
    callback();
  });
  document.getElementById('modal-confirmar').classList.add('open');
}

// ============ RENDER DISPATCHER ============
// Re-renderiza a tela aberta (usado quando a venda é salva por cima de outra tela, sem ir pra Vendas)
function renderPaginaAtual(){
  try{
    const p=document.querySelector('.page.active');
    if(!p||p.id.indexOf('page-')!==0) return;
    const pg=p.id.slice(5);
    if(pg==='vendas'||pg==='dashboard') return; // já renderizadas pelo próprio salvar
    render(pg);
  }catch(e){}
}
function render(page){
  if(typeof atualizarAlertBells==='function') atualizarAlertBells();
  if(typeof bancoAplicarFlag==='function') bancoAplicarFlag();
  if(page==='dashboard'){renderDashboard();renderChartDash();renderChart30Dias();}
  if(page==='clientes')renderClientes();
  if(page==='vendas')renderVendas();
  if(page==='receber')renderReceber();
  if(page==='cobranca')renderCobrancaDia();
  if(page==='meudia')renderMeuDia();
  if(page==='orcaprov')renderAprovarLote();
  if(page==='crm')renderCRM();
  if(page==='pagar')renderPagar();
  if(page==='producao')renderProducao();
  if(page==='estoque'){
    renderAlertaEstoquePage();
    if(state.estoque_tab==='fornecedores'){renderFornecedores();renderHistoricoCompras();renderHistoricoPreco();}
    else renderEstoque();
  }
  if(page==='planejamento')renderPlanejamento();
  if(page==='precificacao'){renderPrecVisaoGeral();renderSimulador();}
  if(page==='financeiro'){
    const hj=today().slice(0,7);
    const dm=document.getElementById('desp-mes');if(dm&&!dm.value)dm.value=hj;
    const fm=document.getElementById('fech-mes');if(fm&&!fm.value)fm.value=hj;
    renderFinanceiro();setTimeout(renderChartFinanceiro,50);
    renderFechamentoHistorico();
  }
  if(page==='relatorio')initRelatorio();
  if(page==='banco'&&typeof renderBanco==='function')renderBanco();
  if(page==='conectores'&&typeof renderConectores==='function')renderConectores();
  if(page==='cartoes'&&typeof renderCartoes==='function')renderCartoes();
  if(page==='analisedados'&&typeof renderAnaliseDados==='function')renderAnaliseDados();
}


// ============ FOLHA DESLIZANTE DOS MODAIS (v5.39) ============
// 1) Teclado: no Android o teclado não encolhe a tela e cobria o botão de salvar. A visualViewport
//    informa quanto sobrou; o CSS usa --kb/--vvh para subir a folha acima do teclado.
(function(){
  const vv=window.visualViewport;
  if(!vv) return;
  const r=document.documentElement;
  let _kb=null,_vvh=null,_raf=0;
  const ajustar=()=>{
    if(_raf) return;
    _raf=requestAnimationFrame(()=>{
      _raf=0;
      const kb=Math.max(0,Math.round(window.innerHeight-vv.height-vv.offsetTop));
      const vh=Math.round(vv.height);
      if(kb!==_kb){_kb=kb;r.style.setProperty('--kb',kb+'px');}
      if(vh!==_vvh){_vvh=vh;r.style.setProperty('--vvh',vh+'px');}
    });
  };
  vv.addEventListener('resize',()=>{
    ajustar();
  });
  vv.addEventListener('scroll',ajustar);
  ajustar();
})();
// 2) Arrastar a alça/título para baixo fecha a folha (só no celular).
(function(){
  let m=null,startY=0,dy=0,ativo=false;
  document.addEventListener('touchstart',e=>{
    m=null;
    if(window.innerWidth>=640||!e.target.closest) return;
    const modal=e.target.closest('.modal');
    if(!modal||!modal.parentElement.classList.contains('open')||modal.scrollTop>0) return;
    if(e.touches[0].clientY-modal.getBoundingClientRect().top>56) return; // só a faixa do topo
    m=modal;startY=e.touches[0].clientY;dy=0;ativo=false;
  },{passive:true});
  document.addEventListener('touchmove',e=>{
    if(!m) return;
    dy=Math.max(0,e.touches[0].clientY-startY);
    if(dy<=0&&!ativo) return;
    ativo=true;
    m.style.transition='none';
    m.style.transform=`translateY(${dy}px)`;
    e.preventDefault();
  },{passive:false});
  const fim=()=>{
    if(!m) return;
    const modal=m;m=null;
    modal.style.transition='';
    if(ativo&&dy>90){
      closeModal(modal.parentElement.id);
      requestAnimationFrame(()=>{modal.style.transform='';});
    } else modal.style.transform='';
    ativo=false;
  };
  document.addEventListener('touchend',fim);
  document.addEventListener('touchcancel',fim);
})();


// ============ MENU PUXÁVEL PELA BORDA ESQUERDA (v5.99.0) ============
// Abre arrastando a partir da borda esquerda; fecha arrastando o menu (ou o fundo) para a esquerda.
// Só no celular/tablet (a partir de 1024px o menu já é fixo). Desligado com janela aberta.
(function(){
  const BORDA=24, LIMIAR=10;
  let sb,bd,hb,larg=260,modo=null,x0=0,y0=0,t0=0,dx=0,travado=false,ultX=0,ultT=0,vel=0;
  const get=()=>{sb=document.getElementById('sidebar');bd=document.getElementById('sidebar-backdrop');hb=document.getElementById('hamburger');return sb&&bd&&hb;};
  const bloqueado=()=>{
    if(window.innerWidth>=1024) return true;
    if(document.querySelector('.modal-overlay.open')) return true;
    if(document.getElementById('qa-sheet-backdrop')&&document.getElementById('qa-sheet-backdrop').classList.contains('open')) return true;
    const ls=document.getElementById('lock-screen'); if(ls&&ls.style.display==='flex') return true;
    return false;
  };
  const aplicar=p=>{ // p: 0 (fechado) .. 1 (aberto)
    sb.style.transform='translateX('+Math.round((p-1)*larg)+'px)';
    bd.style.background='rgba(0,0,0,'+(0.45*p).toFixed(3)+')';
  };
  const definir=abrir=>{
    sb.classList.remove('arrastando');bd.classList.remove('arrastando');
    sb.classList.toggle('open',abrir);bd.classList.toggle('open',abrir);hb.classList.toggle('open',abrir);
    sb.style.transform='';bd.style.background='';bd.style.pointerEvents='';
    if(!abrir&&typeof recolherFooterMenu==='function') recolherFooterMenu();
  };
  document.addEventListener('touchstart',e=>{
    modo=null;travado=false;
    if(e.touches.length!==1||!get()||bloqueado()) return;
    const t=e.touches[0];
    const aberto=sb.classList.contains('open');
    if(!aberto&&t.clientX<=BORDA) modo='abrir';
    else if(aberto&&(e.target.closest&&(e.target.closest('#sidebar')||e.target.id==='sidebar-backdrop'))) modo='fechar';
    else return;
    larg=sb.offsetWidth||260;
    x0=ultX=t.clientX;y0=t.clientY;t0=ultT=Date.now();dx=0;vel=0;
  },{passive:true});
  document.addEventListener('touchmove',e=>{
    if(!modo) return;
    const t=e.touches[0];
    const mx=t.clientX-x0,my=t.clientY-y0;
    if(!travado){
      if(Math.abs(my)>LIMIAR&&Math.abs(my)>Math.abs(mx)){modo=null;return;}   // é rolagem vertical
      if(Math.abs(mx)<=LIMIAR) return;
      if((modo==='abrir'&&mx<0)||(modo==='fechar'&&mx>0)){modo=null;return;}  // sentido errado
      travado=true;sb.classList.add('arrastando');bd.classList.add('arrastando');bd.style.pointerEvents='all';
    }
    const agora=Date.now();
    if(agora>ultT){vel=(t.clientX-ultX)/(agora-ultT);ultX=t.clientX;ultT=agora;}
    dx=mx;
    const p=modo==='abrir'?Math.min(1,Math.max(0,dx/larg)):Math.min(1,Math.max(0,1+dx/larg));
    aplicar(p);
    if(e.cancelable) e.preventDefault();
  },{passive:false});
  const fim=()=>{
    if(!modo) return;
    const m=modo;modo=null;
    if(!travado) return;
    travado=false;
    const rapido=Math.abs(vel)>0.5;
    if(m==='abrir') definir(rapido&&vel>0 ? true : (rapido&&vel<0 ? false : dx>larg*0.4));
    else definir(rapido&&vel<0 ? false : (rapido&&vel>0 ? true : dx>-larg*0.4));
  };
  document.addEventListener('touchend',fim);
  document.addEventListener('touchcancel',fim);
})();

// v5.51.2 — teclado aberto: campo em foco visível + força re-rasterização quando o teclado termina de
// abrir/fechar (Chrome Android às vezes deixa áreas em branco/pretas na tela depois do resize).
(function(){
  const vv=window.visualViewport; if(!vv) return;
  let t;
  const repintar=()=>{
    const alvos=[document.querySelector('.modal-overlay.open .modal'),document.getElementById('main')].filter(Boolean);
    alvos.forEach(e=>{e.style.opacity='0.999';});
    requestAnimationFrame(()=>requestAnimationFrame(()=>alvos.forEach(e=>{e.style.opacity='';})));
  };
  const aposTeclado=()=>{
    clearTimeout(t);
    t=setTimeout(()=>{
      repintar();
      const el=document.activeElement;
      if(el&&/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)&&el.id!=='busca-global-input'){
        el.scrollIntoView({block:'center',behavior:'auto'});
      }
    },250);
  };
  vv.addEventListener('resize',aposTeclado);
  document.addEventListener('focusout',()=>setTimeout(aposTeclado,50));
})();

// Desliga o autopreenchimento do Android/Chrome em todos os campos (a faixa de chaves/cartão/endereço
// acima do teclado muda a altura do teclado em duas etapas e agrava o problema de repintura).
(function(){
  const marcar=root=>{
    (root.querySelectorAll?root.querySelectorAll('input:not([type=password]):not([type=checkbox]):not([type=radio]):not([type=file]),textarea,select'):[]).forEach(e=>{
      if(!e.hasAttribute('autocomplete')) e.setAttribute('autocomplete','off');
    });
  };
  const ini=()=>{
    marcar(document);
    new MutationObserver(m=>m.forEach(r=>r.addedNodes.forEach(n=>{if(n.nodeType===1){if(n.matches&&n.matches('input,textarea,select')&&!n.hasAttribute('autocomplete'))n.setAttribute('autocomplete','off');marcar(n);}}))).observe(document.body,{childList:true,subtree:true});
  };
  if(document.body) ini(); else document.addEventListener('DOMContentLoaded',ini);
})();


// ============ BOTÃO VOLTAR ANDROID / NAVEGAÇÃO INTERNA (v5.91.2) ============
let _gpPaginaAtual = 'dashboard';
let _gpAguardandoSegundoVoltar = false;
let _gpTimerVoltar = null;
let _gpProcessandoPopstate = false;

function registrarHistoricoGestaoPro(page){
  if(!page || _gpProcessandoPopstate) return;
  _gpPaginaAtual = page;
  try { history.pushState({gpApp:true, gpPage:page}, '', location.href); } catch(e) {}
}

function paginaAtivaGestaoPro(){
  const ativa=document.querySelector('.page.active');
  return ativa ? ativa.id.replace(/^page-/, '') : 'dashboard';
}

function modalAbertoGestaoPro(){
  const abertos=[...document.querySelectorAll('.modal-overlay.open')];
  return abertos.length ? abertos[abertos.length-1] : null;
}

function voltarTelaGestaoPro(page){
  _gpProcessandoPopstate=true;
  try { goto(page || 'dashboard', true); }
  finally { _gpProcessandoPopstate=false; }
  _gpPaginaAtual=page || 'dashboard';
}

function solicitarSaidaGestaoPro(){
  if(_gpAguardandoSegundoVoltar){
    clearTimeout(_gpTimerVoltar);
    _gpAguardandoSegundoVoltar=false;
    abrirConfirmacaoSaidaGestaoPro();
    return;
  }
  _gpAguardandoSegundoVoltar=true;
  if(typeof showToast==='function') showToast('Toque voltar novamente para sair do GestãoPRO','');
  _gpTimerVoltar=setTimeout(()=>{_gpAguardandoSegundoVoltar=false;},1800);
}

function tratarVoltarGestaoPro(event){
  const modal=modalAbertoGestaoPro();
  if(modal){
    modal.classList.remove('open');
    // Mantém uma entrada de proteção para o próximo toque voltar continuar dentro do app.
    try { history.pushState({gpApp:true,gpPage:paginaAtivaGestaoPro()},'',location.href); } catch(e) {}
    return;
  }
  const sidebar=document.getElementById('sidebar');
  if(sidebar && sidebar.classList.contains('open')){
    closeSidebar();
    try { history.pushState({gpApp:true,gpPage:paginaAtivaGestaoPro()},'',location.href); } catch(e) {}
    return;
  }
  const page=(event && event.state && event.state.gpApp && event.state.gpPage) || null;
  if(page && page !== paginaAtivaGestaoPro()){
    voltarTelaGestaoPro(page);
    return;
  }
  const atual=paginaAtivaGestaoPro();
  if(atual !== 'dashboard'){
    voltarTelaGestaoPro('dashboard');
    try { history.pushState({gpApp:true,gpPage:'dashboard'},'',location.href); } catch(e) {}
    return;
  }
  // Ao chegar ao início, impede que o primeiro toque abandone o app.
  try { history.pushState({gpApp:true,gpPage:'dashboard'},'',location.href); } catch(e) {}
  solicitarSaidaGestaoPro();
}

function abrirConfirmacaoSaidaGestaoPro(){
  const modal=document.getElementById('modal-sair-gestaopro');
  if(modal) modal.classList.add('open');
}

function cancelarSaidaGestaoPro(){
  const modal=document.getElementById('modal-sair-gestaopro');
  if(modal) modal.classList.remove('open');
}

async function confirmarSaidaGestaoPro(){
  const btn=document.getElementById('gp-sair-confirmar');
  const cancelar=document.getElementById('gp-sair-cancelar');
  const status=document.getElementById('gp-sair-status');
  if(btn) btn.disabled=true;
  if(cancelar) cancelar.disabled=true;
  if(status) status.textContent='Salvando seus dados e preparando o backup...';

  try{
    if(!state) throw new Error('Os dados do aplicativo não estão disponíveis.');
    const agora=new Date().toISOString();
    state.ultimoBackupLocal=agora;
    state.ultimoBackup=Date.now();
    state.snoozeBackupAte=null;
    if(typeof gravarLocalAgora!=='function' || !gravarLocalAgora()){
      throw new Error('Não foi possível gravar os dados neste aparelho. Libere espaço e tente novamente.');
    }

    // Cópia JSON independente, baixada no aparelho antes de tentar fechar a PWA.
    const conteudo=JSON.stringify(state,null,2);
    const blob=new Blob([conteudo],{type:'application/json'});
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a');
    const data=new Date();
    const nome=`gestaopro-backup-${data.getFullYear()}-${String(data.getMonth()+1).padStart(2,'0')}-${String(data.getDate()).padStart(2,'0')}.json`;
    a.href=url; a.download=nome; a.style.display='none';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);

    let driveOk=false;
    if(state.driveBackupAtivo && typeof driveDisponivel==='function' && driveDisponivel() && typeof enviarBackupParaDrive==='function'){
      try{
        if(typeof driveAccessToken!=='undefined' && !driveAccessToken && typeof obterTokenDriveArmazenado==='function') driveAccessToken=obterTokenDriveArmazenado();
        if(typeof driveAccessToken!=='undefined' && driveAccessToken){
          driveOk=!!(await enviarBackupParaDrive({forcar:true,silencioso:true}));
        }
      }catch(e){ console.warn('[GestãoPRO] Backup Drive ao sair:',e); }
    }

    if(typeof atualizarIndicadorBackup==='function') atualizarIndicadorBackup();
    if(status) status.innerHTML=`<strong style="color:var(--green)">Backup concluído!</strong><br>Uma cópia JSON foi baixada para este aparelho.${driveOk?' O Google Drive também foi atualizado.':(state.driveBackupAtivo?' O backup no Google Drive não foi confirmado; a cópia local foi salva.':'') }<br><span style="color:var(--muted)">Fechando o GestãoPRO...</span>`;
    if(btn){ btn.textContent='Fechar aplicativo'; btn.disabled=false; btn.onclick=fecharJanelaGestaoPro; }
    if(cancelar){ cancelar.textContent='Continuar no app'; cancelar.disabled=false; cancelar.onclick=cancelarSaidaGestaoPro; }
    setTimeout(fecharJanelaGestaoPro,900);
  }catch(e){
    console.error('[GestãoPRO] Não foi possível concluir o backup de saída:',e);
    if(status) status.innerHTML=`<span style="color:var(--red)">Não foi possível concluir o backup.</span><br>${String(e.message||e)}<br>O aplicativo continuará aberto.`;
    if(btn){btn.textContent='Tentar novamente';btn.disabled=false;btn.onclick=confirmarSaidaGestaoPro;}
    if(cancelar){cancelar.textContent='Cancelar';cancelar.disabled=false;cancelar.onclick=cancelarSaidaGestaoPro;}
  }
}

function fecharJanelaGestaoPro(){
  try { window.close(); } catch(e) {}
  // Navegadores podem bloquear window.close() em PWAs abertas pelo usuário.
  setTimeout(()=>{
    const status=document.getElementById('gp-sair-status');
    if(status && document.getElementById('modal-sair-gestaopro')?.classList.contains('open')){
      status.innerHTML+=' <br>Se o aplicativo continuar aberto, feche-o pelo botão de aplicativos recentes do Android.';
    }
  },500);
}

(function instalarVoltarAndroidGestaoPro(){
  _gpPaginaAtual=paginaAtivaGestaoPro();
  try { history.replaceState({gpApp:true,gpPage:_gpPaginaAtual},'',location.href); } catch(e) {}
  // Entrada sentinela: permite capturar o botão voltar mesmo na tela inicial.
  try { history.pushState({gpApp:true,gpPage:_gpPaginaAtual},'',location.href); } catch(e) {}
  window.addEventListener('popstate',tratarVoltarGestaoPro);
})();

// ============ BOTÃO ✕ NOS CAMPOS DE BUSCA (v5.99.1) ============
// Envolve cada campo de busca num wrapper e adiciona um ✕ que limpa o texto e refaz o filtro.
// A visibilidade do ✕ é só CSS (:placeholder-shown), então acompanha também limpezas feitas por código.
(function(){
  const SEL='input.search-input, input[type="search"], #pdv-busca-item, #cartao-busca, #cartoes-busca';
  const X_SVG='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  function envolver(inp){
    if(inp.dataset.gpx||inp.id==='busca-global-input'||inp.type==='hidden') return;
    const pai=inp.parentNode; if(!pai) return;
    inp.dataset.gpx='1';
    if(!inp.getAttribute('placeholder')) inp.setAttribute('placeholder',' ');
    const cs=getComputedStyle(inp);
    const estavaFoco=document.activeElement===inp;
    let ini=0,fim=0; try{ini=inp.selectionStart;fim=inp.selectionEnd;}catch(e){}
    const w=document.createElement('span');
    w.className='gpx-wrap';
    w.style.flex=cs.flex; w.style.minWidth=cs.minWidth; w.style.marginBottom=cs.marginBottom; w.style.marginTop=cs.marginTop;
    pai.insertBefore(w,inp);
    w.appendChild(inp);
    inp.classList.add('gpx-input');
    const b=document.createElement('button');
    b.type='button'; b.className='gpx-x'; b.tabIndex=-1; b.setAttribute('aria-label','Limpar busca'); b.innerHTML=X_SVG;
    w.appendChild(b);
    if(estavaFoco){ try{inp.focus({preventScroll:true}); if(ini!=null) inp.setSelectionRange(ini,fim);}catch(e){} }
  }
  function varrer(){ document.querySelectorAll(SEL).forEach(envolver); }
  let agendado=false;
  function agendar(){ if(agendado) return; agendado=true; requestAnimationFrame(function(){agendado=false;varrer();}); }
  document.addEventListener('mousedown',function(e){ if(e.target.closest&&e.target.closest('.gpx-x')) e.preventDefault(); });
  document.addEventListener('click',function(e){
    const b=e.target.closest&&e.target.closest('.gpx-x'); if(!b) return;
    const inp=b.parentNode.querySelector('input.gpx-input'); if(!inp) return;
    inp.value='';
    inp.dispatchEvent(new Event('input',{bubbles:true}));
    try{inp.focus();}catch(err){}
  });
  varrer();
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',varrer);
  new MutationObserver(agendar).observe(document.body||document.documentElement,{childList:true,subtree:true});
})();

// ============ INDICADOR "SEM INTERNET" (v5.100.6) ============
// Mostra um selo na barra superior enquanto o aparelho está offline. O app segue funcionando (dados no aparelho);
// o WhatsApp abre direto pelo aplicativo e a mensagem sai quando o sinal voltar.
function atualizarIndicadorOffline(){
  const el=document.getElementById('offline-pill'); if(!el) return;
  const off=(typeof navigator!=='undefined'&&navigator.onLine===false);
  el.style.display=off?'inline-flex':'none';
  if(off&&window.lucide&&typeof lucide.createIcons==='function') lucide.createIcons();
}
window.addEventListener('online',()=>{ atualizarIndicadorOffline(); showToast('Internet de volta','green'); });
window.addEventListener('offline',()=>{ atualizarIndicadorOffline(); showToast('Sem internet — o app continua funcionando'); });
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',atualizarIndicadorOffline); else atualizarIndicadorOffline();
