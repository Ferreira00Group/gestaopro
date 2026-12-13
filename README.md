# GestãoPRO v5.100.19

## Versão 5.100.19 — Card do cliente mais limpo

- **Sem informação repetida:** o selo "Devendo R$ X" saiu (o saldo já aparece no campo Saldo). O atraso aparece uma vez, numa faixa "Atrasado há X dias" dentro do card; o Próximo Vencimento mostra só a data. O selo "Em dia ✓" continua para cliente sem dívida.
- **Telefone tocável:** o número aparece formatado, em verde, e ao tocar abre a conversa do WhatsApp do cliente. Sem telefone: "Sem telefone".
- **Botões:** Atendimento é o botão principal (largura toda). Embaixo, atalhos compactos: Meu dia, Ir até lá, Cobrar e Editar. Venda, Receber/Extrato, Renegociar e Excluir saíram do card.
- **Cobrar:** o botão verde agora se chama "Cobrar" (abre a cobrança com valor, Pix e mensagem) e só aparece quando há saldo devedor.
- **Cliente 360:** ganhou o botão Renegociar (só com dívida) e, no fim da tela, "Excluir cliente" (com a confirmação de sempre, separado dos outros botões).
- Vale para a tela Clientes, o Meu dia e o cartão escaneado, que usam o mesmo card.

## Versão 5.100.18 — Linha do tempo do Cliente 360: venda e pagamento abrem o item certo

- **Venda:** a linha mostra `VD0000 · descrição dos itens · pago/em aberto`. O status agora usa o mesmo cálculo da tela Vendas (considera pagamentos e renegociação) — antes lia o campo gravado e mostrava "em aberto" em venda já quitada. O toque abre a **tela Vendas já filtrada nessa venda**, com o selo "Venda VD…" e o ✕ para limpar o filtro.
- **Pagamento:** o toque abre o **comprovante só daquele pagamento** (data, forma, valor, desconto, juros/multa e saldo restante logo depois dele, ou "Quitado"), com envio por texto ou print. Antes abria o extrato inteiro. Tocar na linha de desconto abre o comprovante do pagamento a que ele pertence. O comprovante reaberto não leva Pix.
- O recibo da venda (ícone no card) não foi alterado.

## Versão 5.100.17 — Atendimento usa o orçamento em aberto do cliente

- Ao abrir o pedido no **⚡ Atendimento** (com recebimento, sem recebimento ou cliente em dia), se o cliente tiver **orçamento em aberto** (rascunho ou aprovado), o app pergunta: **Usar este orçamento** (um botão por orçamento, com valor, data e itens) ou **Pedido novo** (catálogo vazio).
- **Usar orçamento:** confere o estoque, abre a venda com os itens do orçamento (data de hoje, vencimento +30 dias) e, ao confirmar, o orçamento vira venda — sem duplicar. A trava de crédito continua valendo.
- Código: a checagem de estoque do orçamento virou `orcamentoEstoqueOk`, usada também pela conversão manual.

## Versão 5.100.16 — Vencimento Dia 10/Dia 30 · botão Meu dia · funil de cobrança removido

- **Vencimento do fiado (Dia 10 | Dia 30 | Data):** passa a ser a **próxima ocorrência do dia com prazo mínimo de 15 dias** (venda em 05/12: Dia 10 = 10/01, Dia 30 = 30/12). Ao escolher Dia 10 ou Dia 30, o botão fica selecionado e a **data calculada aparece no terceiro botão**. Em fevereiro o dia 30 vira o último dia do mês.
- **Botão "Meu dia" no card do cliente** (substitui o "Funil"): um toque inclui o cliente no Meu dia de hoje (cobrança se há dívida vencida, visita nos demais casos). Se já estiver no dia, mostra "No dia ✓".
- **Funil de cobrança removido:** saem a aba Cobrança do CRM, os cards/etapas e o selo "Funil". Ficam o **Resultado** (Prometeu pagar, Não encontrei, Atendimento, Renegociar), o Adiar e as promessas. Prometeu e Não encontrei substituem a cobrança agendada anterior do cliente. Os dados antigos (`state.funilCobranca`) permanecem no backup, sem uso.
- Arquivo `23-funil-cobranca.js` substituído por `23-resultado-cobranca.js` (o antigo pode ser apagado do GitHub).

## Versão 5.100.15 — Linha do tempo do Cliente 360 clicável

- Cada item da linha do tempo abre o seu detalhe: **Venda** → recibo; **Orçamento** → edição; **Pagamento/Desconto** → extrato do cliente; **Negócio** → edição do negócio; **Atividade** → edição da atividade. Notas continuam só com o botão de excluir.
- Ao fechar (X, Cancelar, Salvar ou toque fora), o app **volta para o Cliente 360** do mesmo cliente, na mesma posição da rolagem.
- Itens clicáveis ganham seta `›` e destaque ao tocar.

## Versão 5.100.14 — Card único do cliente (Clientes, cartão escaneado e Meu dia)

- **Meu dia:** cada parada agora é o **mesmo card do cliente** da tela Clientes, em modo enxuto (sem telefone, ticket médio e ícones de editar/excluir). Traz Atendimento, Venda, Receber, Renegociar, Funil e WhatsApp, mais Resultado, Ir até lá, Adiar e Tirar do dia. Entregas e "vencido desde" aparecem acima dos botões.
- **Card do cliente (Clientes e cartão escaneado):** ganhou os selos **Prometeu / Promessa quebrada**, **Funil: etapa** e **Visita/Cobrança agendada**, e o botão **Ir até lá**.
- **Resultado ("Como foi a cobrança?"):** o botão "Pagou" foi trocado por **⚡ Atendimento (receber + novo pedido)**.
- Código: o card virou uma função única (`clienteCardHtml`), usada pelas duas telas.

## Versão 5.100.13 — Vencimento do fiado em 3 botões + "Próximo Vencimento" nos clientes

- **Nova Venda (fiado):** o campo de vencimento virou três botões **Dia 10 | Dia 30 | Data**. Dia 10 e Dia 30 usam o **mês seguinte** à data da venda (em meses curtos cai no último dia). **Data** abre o calendário — é por ele que se escolhe um vencimento no mesmo mês. Começam todos vazios, e o app continua pedindo o vencimento antes de confirmar.
- **Cartão do cliente e Cliente 360:** "Próxima prevista" virou **Próximo Vencimento** (próxima data de cobrança).
  - Com dívida em aberto: vencimento da parcela mais próxima ainda não paga.
  - Sem dívida: data da última compra + 30 dias (provisório). Quem nunca comprou: data de cadastro + 30 dias.
  - Se a data já passou, aparece em vermelho com o atraso (ex.: 27/12/2026 · há 20 dias).
- A "Próxima prevista" interna (mesmo dia da última compra no mês seguinte) continua valendo para recompra, segmentos, CRM e automações.

## Versão 5.100.12 — Fiado em parcela única; "Parcelar" divide em parcelas de R$ 50

- **Sem marcar "Parcelar":** a compra fiado é **uma parcela única** do valor todo (vencimento digitado; em branco = data da venda + prazo). Acaba a divisão automática em parcelas de R$ 50.
- **Marcando "Parcelar":** parcelas cheias do "Valor de cada parcela" (Regras de crédito, padrão R$ 50) e o **resto na última** — R$ 54 = 50 + 4; R$ 85 = 50 + 35. Compra até R$ 50 = parcela única. O número de parcelas é automático; as datas continuam editáveis.
- Editar uma venda parcelada mantém o padrão (cheias + resto); vendas antigas em partes iguais continuam em partes iguais.
- Vendas já registradas não mudam.

## Versão 5.100.10 — Meu dia ligado ao calendário + Funil de Cobrança

- **Meu dia por data:** setas para trocar o dia. A lista é tudo que está **agendado** naquela data (visitas, cobranças e promessas do calendário), mesmo sem dívida.
- **Incluir / Tirar / Adiar:** botão "+ Incluir" no topo, e "Adiar" e "Tirar do dia" em cada card. Tudo grava em `state.agenda`, a mesma agenda do calendário.
- **Vencidos e entregas não agendados:** bloco recolhido com "Incluir" por cliente e "Incluir todos".
- **Funil de Cobrança** (CRM → aba Cobrança): A cobrar → Prometeu pagar → Não encontrei → Renegociado → Resolvido (`state.funilCobranca`, módulo `23-funil-cobranca.js`).
  - Prometeu pagar usa a promessa de pagamento já existente; Não encontrei agenda nova tentativa no calendário/Meu dia.
  - Renegociar move o card para Renegociado; quitar a dívida move para Resolvido sozinho.
  - Cada tentativa fica em `cliente.contatos` (aparece na ficha do cliente).
  - "Colocar todos os vencidos" põe os clientes com parcela vencida no funil de uma vez (sem agendar nada).
  - Botão "Resultado" no Meu dia e botão "Funil" na lista de clientes.

## Versão 5.100.9 — Previsão dos próximos 7 dias no Dashboard

- Novo card "Previsão dos próximos 7 dias": por dia, o que **vence a receber** (fiado/parcelas) e o que **vence a pagar** (fornecedores e despesas futuras), com totais e saldo da semana.
- Valores **atrasados** aparecem à parte (não têm dia certo). Só mostra o que tem vencimento marcado — não estima pagamentos.
- Botão "Ver Fluxo de Caixa" abre o relatório completo.

## Versão 5.100.8 — Validade dos descontos

- **Desconto à vista com prazo:** em Condições de Pagamento, campo opcional "vale até". Depois da data, vendas novas não recebem o desconto à vista (botão mostra "desconto encerrado").
- **Descontos por quantidade com prazo:** campo opcional "valem até" (por produto e geral). O brinde por valor não é afetado.
- A vigência usa a **data da venda** (editar venda antiga mantém o desconto da época). Em branco = sem prazo.
- **Aviso no Dashboard** quando faltam 7 dias ou menos (ou encerrou nos últimos 7 dias).
- Desconto extra manual continua livre, para liberar na mão quando o cliente pedir.

## Versão 5.100.7 — Descontos, histórico de contatos, lista de carga e roteiro do dia
- **Relatório de descontos:** nova aba "Descontos" em Relatórios. Mês a mês (últimos 12) e por cliente no mês escolhido, separando: ao receber (quitação/antecipação), condição de pagamento (à vista/Pix na venda) e desconto extra digitado na venda, com o % sobre o faturamento do mês. Só lê dados.
- **Histórico de contatos:** todo documento enviado pela folha "Enviar como" (cobrança, lembrete, recibo, comprovante, orçamento, extrato) fica registrado no cliente (data, hora, tipo, texto ou print e valor; guarda os últimos 60). Aparece no Cliente 360 em "Contatos enviados", com "Último contato: há N dias". Envios que não passam por essa folha (ex.: mensagens soltas do CRM) não entram.
- **Lista de carga do dia:** no card Agendados ("Preparar o dia" → Lista de carga). Soma os produtos da ÚLTIMA compra de cada cliente com VISITA agendada no dia (brindes ficam fora), mostra quantos clientes levam cada um e quem não tem compra anterior; detalhe por cliente e botão Copiar lista.
- **Roteiro do dia:** no mesmo lugar. Agrupa os clientes agendados (visita e cobrança) por rota; dentro da rota, respeita a "ordem de visita" e organiza o resto pelo mais próximo, partindo da casa/empresa ou do GPS. Mostra a distância em linha reta e abre o trajeto no Google Maps (em trechos de até 10 paradas). Clientes sem localização ficam no fim e fora do mapa, com aviso.
- Arquivos alterados: `02b-calendario.js`, `09-financeiro-relatorios.js`, `04d-enviar-doc.js`, `04c-cobranca-valor.js`, `04b-pix-extrato.js`, `15-cliente360.js`, `index.html`, `sw.js`, `00a-config.js`, `package.json`, `README.md`.

## Versão 5.100.6 — Sem internet, score com adiantados, "Não fui" e visita mensal
- **Indicador "Sem internet":** selo vermelho na barra superior enquanto o aparelho está offline (e aviso ao cair e ao voltar). O app continua funcionando.
- **Score — pagamento adiantado:** parcela quitada ANTES do vencimento nos últimos 90 dias soma +3 pontos cada (máx. +6), só sem atraso hoje; o total continua limitado a 100. Entrada de venda e desconto não contam; cliente com renegociação não ganha esse bônus.
- **"Cliente faltou" × "Não fui":** ao marcar "Faltou" numa cobrança, o app pergunta quem faltou. Só a falta do cliente entra no score (−8 por falta, máx. −24, últimos 90 dias); "Não fui" não conta e aparece como "Não fui" no card. Faltas antigas, sem essa informação, contam como falta do cliente. Visita marcada como "Faltou" não pergunta e nunca entra no score. Desfazer limpa a escolha.
- **Visita mensal automática:** nova opção no cadastro do cliente. Ligada, o app agenda sozinho a visita do mês seguinte, no mesmo dia da última compra (se esse dia já passou, no próximo mês em que ele cair a partir de hoje). Só cria se o cliente não tiver outra visita marcada daqui para frente. Se você apagar ou mudar a visita criada, ela não volta sozinha (guarda `visitaMensalUltima`).
- Arquivos alterados: `01-ui-nav.js`, `02-dashboard.js`, `02b-calendario.js`, `03-clientes.js`, `18-credito.js`, `index.html`, `styles.css`, `sw.js`, `00a-config.js`, `package.json`, `README.md`.

## Versão 5.100.5 — Fila de cobrança priorizada e lembrete na véspera
- **Fila de cobrança (tela Cobrança do dia):** nova ordem — promessa quebrada primeiro, depois a dívida vencida mais antiga, depois o maior valor; empate: menor score primeiro. Antes ordenava pelo vencimento mais recente.
- **Cobrar próximo:** botão no topo da tela abre a cobrança do próximo cliente da fila (quem ainda não foi cobrado hoje e tem telefone). Depois de enviar uma cobrança, o botão já aponta para o seguinte.
- **Vencem amanhã:** seção nova na mesma tela, com as parcelas que vencem no dia seguinte, valor e botão de WhatsApp com a mensagem de lembrete pronta (e código Pix depois do envio). Quem tem promessa ativa não aparece. Após enviar, o cliente fica com o selo "Lembrado hoje" (campo `ultimoLembrete`).
- Arquivos alterados: `04b-pix-extrato.js`, `index.html`, `sw.js`, `00a-config.js`, `package.json`, `README.md`.

## Versão 5.100.4 — Desfazer "Faltou", filtro por dia, data passada e score
- **Desfazer "Faltou":** item da agenda marcado como "Faltou" ganha o botão de desfazer (seta). Volta para "Agendado" (ou "Não feito" se a data já passou).
- **Filtro pelo dia escolhido:** no card Agendados, a linha "Ver este dia em: Rotas · Clientes · Caixa". Rotas (Meu dia) e Clientes mostram só quem está agendado (ou com promessa) naquele dia; Caixa mostra a movimentação do dia. Cada tela mostra o selo do filtro com ✕ para limpar; entrar pelo menu abre sem filtro.
- **Venda em data passada:** ao salvar uma venda com data diferente de hoje (nova, ou com a data alterada), o app pede confirmação mostrando a data.
- **Score de pontualidade:** cada "Faltou" em cobrança agendada nos últimos 90 dias tira 8 pontos dos 40 de pontualidade (máximo 24). É calculado na hora a partir da agenda — ao desfazer o "Faltou", o score volta sozinho. Falta de visita não conta.
- Arquivos alterados: `02b-calendario.js`, `11b-meu-dia.js`, `03-clientes.js`, `09-financeiro-relatorios.js`, `01-ui-nav.js`, `04-vendas.js`, `18-credito.js`, `index.html`, `styles.css`, `sw.js`, `00a-config.js`, `package.json`, `README.md`.

## Versão 5.100.3 — WhatsApp sem internet e Início mais limpo
- **WhatsApp sem internet:** todos os envios usavam o link `wa.me`, que é uma página da web: sem internet ela não carregava e dava erro, mesmo com o WhatsApp abrindo. Agora existe uma função única, `abrirWhatsApp(tel, texto)` (em `04b-pix-extrato.js`), que no celular abre o aplicativo direto por `whatsapp://send`, sem página nenhuma. A conversa abre com a mensagem pronta e ela sai quando o sinal voltar. Se o aplicativo não abrir: com internet usa o `wa.me`; sem internet copia o texto. No computador continua usando o `wa.me`.
- **Usada em:** cobrança, recibo, orçamento, extrato, comprovantes, Pix pelo WhatsApp, fechamento do dia, CRM e o botão WhatsApp do relatório.
- **Início:** removida a faixa "N alerta(s) pendente(s) da análise", porque a contagem já aparece no selo do botão flutuante do Copiloto IA.

## Versão 5.100.2 — Envio padronizado (texto ou print), Atendimento e agenda
- **Envio padronizado:** novo módulo `04d-enviar-doc.js`. Toda mensagem ao cliente abre a folha "Enviar como: Texto ou Print": Cobrança (botões Texto/Print direto na folha de valor), Comprovante de pagamento, Recibo da venda, Orçamento, Extrato e Comprovante do Atendimento. O print usa um desenho único (cartão escuro com dourado) montado a partir dos dados de cada documento. O texto de cada área continua o mesmo.
- **Pix separado:** depois de enviar, a folha oferece "Enviar código Pix" ou "Só copiar o código". Na cobrança isso vale para texto e print; nas demais áreas, o texto já leva o Pix dentro e o código separado só aparece depois do print.
- **Fechamento do dia:** botão "Fechar o dia" no card Agendados (dias de hoje e passados), em texto ou print: vendas, recebido, gastos, saldo, visitas e cobranças feitas, faltas e pendentes, e vencimentos.
- **Atendimento:** o passo de recebimento ganhou "Desconto concedido" e atalhos "Quitar tudo" e "Antecipar parcela" (mesma regra e mesmo registro do botão Receber). O comprovante mostra o desconto e ganhou o botão "Agendar próxima visita" (data do vencimento programado, no calendário).
- **Cobrar de novo:** a folha de cobrança tem a opção "Lembrar de cobrar de novo em 3 dias", que cria o agendamento de cobrança no calendário.
- **Correções:** a tela do Pix do botão "Mostrar no Celular" abria atrás do modal do Atendimento; a Nova Venda agora abre sempre com o status "Pedido Entregue".
- **Arquivos:** o desenho do print saiu do `04-vendas.js` e foi para o `04d-enviar-doc.js`; `perguntarComprovante` e `enviarExtratoWhatsapp` saíram do `04b-pix-extrato.js`.

## Versão 5.100.1 — Cobrança com escolha de valor, mensagem nova e descontos
- **Escolha do valor antes de enviar:** o botão de WhatsApp da cobrança abre uma folha com as opções: Pagar o que venceu, Próxima parcela (quando nada está vencido), Total em aberto, Quitar tudo com desconto, Antecipar parcela com desconto e Outro valor. A escolha vale só para aquele envio e não altera a dívida. O valor escolhido também é o do Pix.
- **Mensagem nova:** um bloco por compra ou renegociação (a origem fica no título e as parcelas embaixo, com dias de atraso), ano só quando não é o atual, destaque "Para pagar hoje" / "Próximo vencimento" antes do total.
- **Pix separado:** a mensagem traz titular e chave; o código copia e cola vai em uma segunda mensagem (botão "Enviar código Pix" ou "Só copiar o código"), porque o WhatsApp aceita uma mensagem por vez.
- **Descontos (Regras de crédito):** 10% para quitar tudo (sobre o total em aberto) e 5% para antecipar parcela (sobre a própria parcela, só quando nada está vencido). 0 desliga. Juros e multa nunca entram no desconto.
- **Receber com desconto:** o modal Registrar Pagamento ganhou o campo "Desconto concedido" e atalhos "Quitar tudo" e "Antecipar parcela". O desconto vira um registro à parte (forma "Desconto"), baixa a dívida, não entra no caixa e é abatido do Lucro do mês, do relatório e do fechamento (linha "Descontos concedidos"). Excluir o lançamento do pagamento no Financeiro desfaz o desconto ligado.
- **Calendário:** a linha "A cobrar" do card Agendados só aparece quando há valor a cobrar.
- **Arquivos:** novo `04c-cobranca-valor.js`; `cobrarWhatsapp` saiu do `04-vendas.js` e foi para ele.

## Versão 5.100.0 — Calendário no Início
- **Calendário:** novo no topo do Início, em faixa da semana (botão para abrir o mês inteiro; deslizar para trocar de semana/mês; botão "Hoje"). Cada dia mostra pontos: dourado = vendas, verde = recebido, vermelho = vencimentos, cinza = agendados.
- **Cards do dia:** ao tocar num dia, "Desempenho do dia" (Vendas, Recebido, Gastos e novo Saldo do dia) e o card "Vencem" passam a mostrar aquele dia. Dia futuro mostra a previsão (Vencem, A cobrar, Visitas). Meta, Total a receber, Lucro, Gastos do mês, Caixa, Contas vencidas, Estoque baixo e Orçamentos continuam fixos.
- **Agendados:** novo card com visitas/entregas e cobranças do dia, com resumo, "A cobrar / Recebido", status (Agendado, Atendido/Cobrado, Faltou, Não feito) e botões Feito, Adiar, Faltou e Editar. Visita vira "Atendido" sozinha quando há venda do cliente no dia; cobrança vira "Cobrado" quando há pagamento. Promessas de pagamento entram como cobrança automática; fiado que vence no dia é sugerido com "Agendar cobrança".
- **Nova ordem do Início:** alertas da análise, calendário, desempenho do dia, agendados, acesso rápido, meta do mês, cards do mês, alertas e listas.
- **Dados:** novo `state.agenda` (migração v25, lista vazia). Arquivo novo: `02b-calendario.js`.

## Versão 5.99.2 — Margem da Análise igual à Precificação e tabela de custos fixos sem corte
- **Análise de Dados:** a margem média enviada à IA agora usa o mesmo critério da Precificação (ficha técnica atual, produtos ativos, custo MP + fixos rateados). Antes era a média do custo gravado em cada venda, e uma venda antiga com custo errado derrubava o número (ex.: -101%) e gerava alerta falso de "cadastrar custo". Itens avulsos e brindes ficam fora. O pacote também informa quantos produtos estão sem ficha técnica. Nenhum dado das vendas foi alterado.
- **Precificação:** a tabela de Rateio de Custos Fixos agora cabe na tela do celular (valores e Total não ficam mais cortados à direita).

## Versão 5.99.1 — Botão ✕ nas buscas e vendas sem trocar de tela
- **Botão ✕ nas buscas:** todos os campos de busca (Clientes, Vendas, Estoque, Movimentação, Fornecedores, Precificação, catálogo da Nova Venda, PDV, CRM, Banco e Cartões) ganham um ✕ à direita quando há texto. Ao tocar, limpa só o texto, mantém o foco e refaz o filtro; filtros de status/rota continuam. A busca global já tinha o seu.
- **Venda sem trocar de tela:** Venda (card do cliente), Nova Venda/Orçamento (painel e botão flutuante) e Gerar venda (CRM) agora abrem a venda por cima da tela atual, sem ir para Vendas. Ao salvar, a tela aberta é atualizada (ex.: saldo do cliente) e você continua nela. A importação de orçamentos continua abrindo Vendas.

## Versão 5.99.0 — Menu puxável, buscas que limpam ao navegar e cartão/rota na busca de clientes
- **Menu puxável:** no celular/tablet, o menu lateral abre arrastando o dedo a partir da borda esquerda (faixa de ~24 px) e acompanha o dedo; o fundo escurece aos poucos. Soltando depois de ~40% da largura, ou num puxão rápido, ele termina de abrir; senão volta. Para fechar, arraste o menu para a esquerda ou toque no fundo escuro. O botão ☰ continua. O gesto fica desligado com janela aberta e é ignorado quando o movimento é de rolagem vertical. Em telas largas (1024 px ou mais) o menu continua fixo.
- **Buscas limpam ao navegar:** ao entrar em qualquer tela, o texto da busca global e o das buscas de cada tela (Clientes, Vendas, Estoque e movimentações, Fornecedores, Precificação) volta vazio e a lista aparece completa. Só o texto: chips e filtros de tipo/status (devendo, em dia, tipo de venda etc.) continuam como estão. A Nova Venda e o PDV já abriam com a busca vazia.
- **Busca de clientes (global e Nova Venda):** cada resultado mostra o número do cartão em dourado antes do nome e, embaixo, o pino de mapa dourado (o mesmo do card do cliente) com o nome da rota. Cliente sem rota fica sem a linha da rota; cliente sem cartão fica sem o número. O telefone deixou de aparecer nessa lista, mas continua valendo na busca.
- Arquivos alterados: `00-core.js`, `01-ui-nav.js`, `04-vendas.js`, `styles.css`, `index.html`, `sw.js`, `00a-config.js`, `package.json` (que estava em 5.95.0 e agora acompanha a versão do app).

## Versão 5.98.0 — Brinde por valor, "Total do item" e botões À vista/Fiado
- **🎁 Brinde por valor:** a cada R$ 50,00 (configurável) do **total a cobrar** (depois dos descontos, sem juros) a venda dá direito a 1 brinde (configurável). Config em Precificação → "Editar promoções" (bloco 🎁 Brinde por valor). Vale à vista, no fiado e no orçamento.
- **Card 🎁 Brinde na grade de produtos:** toque no card (ele acende e mostra quantos brindes restam) e depois no produto que será o brinde; entra 1 un. a R$ 0,00, marcada como brinde (produtos com opções abrem o seletor). Toque de novo para somar mais. O stepper ajusta ou remove.
- **Passou do direito:** só avisa (aviso em vermelho embaixo do total e toast); não bloqueia a venda. Embaixo do total: "🎁 1 de 2 brindes usados · faltam R$ X para o próximo".
- **O brinde:** baixa do estoque, valida estoque, grava o custo da ficha técnica, não recebe desconto, não conta nas promoções por quantidade nem nos totais; aparece no recibo/WhatsApp/comprovante como "🎁 Brinde: X — grátis". "Repetir cesta" não copia brindes.
- **Relatórios:** cards "🎁 Brindes dados" (quantidade e quem mais ganhou) e "🎁 Custo dos brindes" (pela ficha técnica) no período.
- **Total do item:** o campo "Preço un." virou "Total do item" (ex.: 3 sabões por R$ 25,00). O unitário ("Final") se atualiza sozinho e é guardado com 4 casas quando não divide exato; o total do item fica exato. Mudar quantidade, condição de pagamento ou canal volta ao preço de tabela. Itens avulsos funcionam igual.
- **Botões À vista / Fiado:** cada botão agora mostra o percentual da própria condição (antes os dois mostravam o da condição selecionada).
- Os descontos por quantidade (por produto e geral) continuam existindo; para desativar, desmarque em "Editar promoções".

## Versão 5.97.0 — Renegociação por compra, datas editáveis, juros no ato e nova cobrança
- **Renegociar só o que você escolher:** a tela lista as compras (e renegociações ativas) em aberto, com produto, data, valor que falta e situação. Só as marcadas entram; o resto do saldo não muda. Já vêm marcadas as vencidas (ou todas, se nenhuma venceu). Botão "Selecionar tudo".
- **Parcelas mensais com data editável:** igual ao parcelamento da venda — nº de parcelas, 1º vencimento e uma data editável para cada parcela (a última absorve os centavos). Saiu o "Intervalo (dias)".
- **Juros no ato:** mesmo campo da venda ("% sobre o valor" ou "Valor fixo") e resumo com Valor das compras / Encargos / Juros / Total a receber.
- **Encargos de atraso** passam a considerar só as compras selecionadas.
- **Motor do fiado (`00-core.js`):** as compras renegociadas são quitadas pela baixa da renegociação; compras normais e parcelas de renegociação entram juntas na fila de pagamento, por **vencimento** (antes as compras eram pagas antes das parcelas, mesmo vencendo depois). O saldo total de nenhum cliente muda; renegociações antigas continuam valendo.
- **Mensagem de cobrança (WhatsApp):** endereço logo abaixo do nome ("📍 Endereço:"), grupos "⚠️ Em atraso", "🔔 Vence hoje", "📋 Em aberto" (sem data) e "📅 A vencer"; "Total em aberto" e "Para pagar hoje"; compras com produto e data; parcelas de renegociação mostram de quais compras vieram.
- **Pix da cobrança:** se há valor vencido/vencendo hoje e ainda sobra coisa a vencer, o Pix e o copia e cola cobram só o devido agora (com a indicação "vence hoje" / "valor vencido"); senão cobram o saldo todo. Extrato e "Mostrar no celular" não mudaram.

## Versão 5.96.1 — QR Code do Pix funciona offline
- **Correção:** o gerador de QR (`lib-qrcode.js`) e o `logo.png` não estavam na lista de arquivos guardados para uso offline (`sw.js`). Sem internet, o QR do Pix aparecia como "QR Code indisponível". Agora os dois entram no cache na instalação da versão. Importante: abrir o app **uma vez com internet** depois de atualizar, para o celular baixar esses arquivos.

## Versão 5.96.0 — Próxima prevista, desconto no comprovante e envio por print
- **Cartão do cliente:** o campo "Frequência" virou "Próxima prevista". A data é o mesmo dia da última compra no mês seguinte (30/10 → 30/11); se o mês seguinte for mais curto, cai no último dia (31/10 → 30/11). Vale também para quem tem só 1 compra.
- **Regra única:** a mesma conta (`relProximaPrevista` em 14-relacionamento.js) alimenta o cartão, o Cliente 360, "Recompra próxima", relatórios e automações.
- **Atendimento concluído:** o comprovante mostra Subtotal, "Desconto aplicado" em destaque e o Total; o texto do WhatsApp traz as mesmas linhas e a mensagem "Você economizou R$ X".
- **Texto ou print:** dois botões no comprovante. "Enviar texto" abre a conversa do cliente (com Pix Copia e Cola); "Enviar print" gera uma imagem (canvas) e abre o menu de compartilhar do celular, com a chave Pix escrita quando há saldo. Se o aparelho não compartilhar arquivos, a imagem é baixada.

## Versão 5.95.0 — Curva ABC e Runway de estoque corrigidos
- **Curva ABC (resumo e relatório detalhado):** itens avulsos (valor digitado, sem produto cadastrado, como "Item avulso" e "Saldo Anterior") ficam fora da curva e do giro do estoque. A contagem "N produtos classificados" e as porcentagens agora consideram só produtos.
- **Classes A/B/C:** passou a usar o Pareto clássico — o item que cruza 80% / 95% do acumulado fica na classe de cima.
- **Runway:** "Sem vendas" agora só aparece quando o giro é zero (antes, produto com mais de 999 dias de cobertura, como a Cera, aparecia como sem vendas). Itens sem vendas vão para o fim da lista.
- **Excesso de estoque:** cobertura acima de 180 dias aparece em azul com "· excesso".
- **Visual:** linhas do resumo e do runway em duas linhas fixas (sem quebra irregular no celular); "1 un vendida" no singular; números com vírgula decimal (33,5% · 1,47/dia).

## Versão 5.94.3 (anterior) — topbar mais limpa
- Removido o botão Modo Foco do topo, o botão "Sair do Foco", a opção em Configurações do Sistema, o atalho Alt+F e os estilos do recurso. Notificações, PDV Balcão e Expedição foram mantidos.
- Removido o botão Copiloto IA do topo; o contador de pendências agora aparece no botão flutuante Copiloto IA.

## Versão 5.94.2 (anterior) — Central de Análise abre pelo botão flutuante
- O card "Central de Análise de Dados & Copiloto" saiu da tela inicial; o botão flutuante Copiloto IA agora abre esse conteúdo numa janela deslizante (Expedição, Resultados IA, Painel Local e Copiloto IA).
- Removida a linha da data no topo do Início.

## Versão 5.94.1 (anterior) — alerta de atraso no card Contas vencidas e Acesso rápido mais abaixo
- Removida a linha "N clientes em atraso" do card Total a receber.
- A regra "Alerta de atraso" (% do Total a receber, padrão 20, em Regras de crédito) agora acende o card **Contas vencidas** em laranja (número, ícone e borda).
- Acesso rápido movido para depois do Desempenho do dia.

## Versão 5.94.0 (anterior) — cores do Início e alerta de atraso
- Total a receber em azul; Lucro verde (vermelho se negativo); Gastos do mês em coral; Caixa atual dourado (vermelho se negativo).
- Card Total a receber: nova linha "N clientes em atraso", sempre visível em cinza; vira laranja com ícone quando o valor vencido chega a X% do Total a receber.
- X% (padrão 20) é configurável em Configurações → Regras de crédito (Fiado) → "Alerta de atraso".
- Card "Contas vencidas" com o número em laranja.

## Etiqueta do estoque com código
- Cartões de Produto, Matéria-prima e Semiacabado mostram o tipo no corpo dourado e o **código na ponta**, uma cor por tipo: **P003** bronze, **M015** azul, **S015** violeta. Vale também para inativos e arquivados.
- Tocar no código copia. A busca de cada aba aceita o código (P003, M015, S015); a aba Semiacabados ganhou a barra de busca.

## Cadastro sem duplicar por erro de digitação (Produto, Matéria-prima, Semiacabado)
- Ao digitar o nome aparece a lista do que já existe (código, unidade, estoque); tocar abre o item em vez de criar outro. A busca ignora acento e maiúscula e acha grafia parecida.
- Nome igual a outro item: bloqueado, só oferece "Abrir esse" (acabou o "criar mesmo assim").
- Nome parecido: pergunta "Usar esse" ou "É outro item" (na edição: "Voltar" ou "Salvar assim").
- Nome salvo padronizado: sem espaços sobrando e com a primeira letra maiúscula.
- Estoque: item novo mostra "Estoque inicial" (começa em 0); item existente mostra o "Estoque atual" travado, só para ler (ajuste pelo + / − do cartão ou pela Entrada de Estoque). No Semiacabado a edição não altera mais o estoque.

## Versão 5.92.1 (anterior)

## Selo de situação no cartão do cliente
- Cliente com parcela vencida mostra **"Atrasado há X dias"** (dias da parcela em aberto mais antiga), no lugar de "Devendo".
  - 1 a 15 dias: laranja.
  - 16 a 60 dias: vermelho.
  - Mais de 60 dias: vermelho pulsante.
- Cliente devendo **ainda no prazo** continua com "Devendo R$ X", agora em **azul**.
- Em dia continua verde.

## Correção: confirmação escondida atrás de outro modal
- O diálogo "Confirmar" abria atrás de modais mais abaixo no HTML (ex.: Renegociar dívida) e só aparecia ao fechá-los. Agora fica sempre por cima.

## Versão 5.92.0 (anterior)
Cards do painel agora abrem a tela já filtrada, e o cartão do cliente ganhou o botão **Renegociar**.

## Botão Renegociar no cartão do cliente
- Aparece na lista de Clientes, ao lado de Receber, quando o cliente tem **saldo devedor** e não está arquivado.
- Abre o modal "Renegociar dívida" já existente (nenhuma regra de renegociação foi alterada).

## Cards do painel abrem o filtro correspondente
- **Contas vencidas** → Clientes com o novo filtro **Vencidos** (parcela em aberto vencida).
- **Vencem hoje** → Clientes com o novo filtro **Vencem hoje**.
- **Estoque baixo** → Estoque com filtro **Abaixo do mínimo** (abre Produtos; vai para Matérias-Primas se só ela tiver itens baixos; avisa se a outra aba também tem).
- **Vendas do dia** → Vendas filtradas por hoje.
- **Recebido hoje** → Financeiro, Entradas de hoje (mesma regra do card: vendas à vista + pagamentos recebidos).
- **Gastos do dia** → Financeiro, Saídas de hoje (mesma regra do card: sem retirada do dono).
- Os filtros por dia e por estoque aparecem como selo com **✕** para limpar, e são zerados ao entrar na tela pelo menu.
- Orçamentos continua como antes.

## Publicação
Substitua os arquivos do projeto no GitHub pelo conteúdo deste pacote. A versão do app, URLs com cache-busting e cache do Service Worker foram atualizados para **5.94.3**.
