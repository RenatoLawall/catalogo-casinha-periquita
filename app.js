// =========================================================================
// CONFIGURAÇÕES DO CATÁLOGO - CASINHA DE PERIQUITA
// =========================================================================
const API_URL = 'https://script.google.com/macros/s/AKfycbxiHtbYsoqZC4YaYreE8FmjyLjHx5E2FGE63QLTsOEJI6iW5jDVv-o-gj024epPyivO/exec';
const WHATSAPP_LOJA = '5521971398140'; // (21) 97139-8140

// Estado global da aplicação
let todosProdutos = [];
let sacola = JSON.parse(localStorage.getItem('sacola_casinha_periquita')) || [];
let filtroCategoria = 'TODOS';
let filtroTamanho = 'TODOS';
let termoBusca = '';
let ocultarEsgotados = false;

// =========================================================================
// INICIALIZAÇÃO E CONSUMO DA API
// =========================================================================
document.addEventListener('DOMContentLoaded', () => {
  configurarEventos();
  atualizarBadgeSacola();
  carregarProdutos();
});

async function carregarProdutos() {
  const statusEl = document.getElementById('statusCarregamento');
  const gridEl = document.getElementById('gridProdutos');

  try {
    const resposta = await fetch(API_URL);
    const dados = await resposta.json();

    if (dados.status !== 'ok') {
      throw new Error(dados.mensagem || 'Erro ao ler dados da planilha.');
    }

    todosProdutos = dados.produtos || [];
    gerarAbasCategorias(todosProdutos);
    renderizarVitrine();
    statusEl.style.display = 'none';

  } catch (erro) {
    console.error('Erro na API:', erro);
    statusEl.innerHTML = `<p style="color:#B00020;">Não foi possível carregar o catálogo agora. Verifique a URL da API ou tente novamente.</p>`;
  }
}

// =========================================================================
// RENDERIZAÇÃO DE CATEGORIAS E VITRINE
// =========================================================================
function gerarAbasCategorias(produtos) {
  const container = document.getElementById('containerCategorias');
  const tiposUnicos = [...new Set(produtos.map(p => p.tipo))].sort();

  tiposUnicos.forEach(tipo => {
    const btn = document.createElement('button');
    btn.className = 'tab-btn';
    btn.dataset.categoria = tipo;
    btn.textContent = tipo;
    container.appendChild(btn);
  });
}

function renderizarVitrine() {
  const grid = document.getElementById('gridProdutos');
  grid.innerHTML = '';

  const filtrados = todosProdutos.filter(prod => {
    // Filtro de categoria (TIPO)
    if (filtroCategoria !== 'TODOS' && prod.tipo !== filtroCategoria) return false;

    // Filtro ocultar esgotados
    if (ocultarEsgotados && !prod.disponivel) return false;

    // Filtro por tamanho disponível
    if (filtroTamanho !== 'TODOS') {
      if (!prod.grade || !prod.grade[filtroTamanho] || prod.grade[filtroTamanho] <= 0) {
        return false;
      }
    }

    // Filtro de busca por nome ou código
    if (termoBusca) {
      const texto = `${prod.cod} ${prod.nome} ${prod.tipo}`.toLowerCase();
      if (!texto.includes(termoBusca)) return false;
    }

    return true;
  });

  if (filtrados.length === 0) {
    grid.innerHTML = `<p style="grid-column: 1/-1; text-align:center; padding:30px; color:#6E5D64;">Nenhuma peça encontrada com os filtros selecionados.</p>`;
    return;
  }

  filtrados.forEach(prod => {
    const card = document.createElement('article');
    card.className = `produto-card ${!prod.disponivel ? 'esgotado' : ''}`;

    const tamanhosDisponiveis = Object.keys(prod.grade || {});
    const badgesGradeHTML = prod.disponivel
      ? tamanhosDisponiveis.map(t => `<span class="badge-tam">${t}</span>`).join('')
      : `<span class="badge-esgotado-texto">Indisponível no momento</span>`;

    card.innerHTML = `
      ${!prod.disponivel ? '<div class="faixa-esgotado">Esgotado</div>' : ''}
      <div class="produto-img-box">
        <span class="tag-cod">Cód. ${prod.cod}</span>
        <img src="img/produtos/${prod.cod}.jpg" alt="${prod.nome}" 
             onerror="this.onerror=null; this.src='img/logo.png'; this.style.objectFit='contain'; this.style.padding='24px';">
      </div>
      <div class="produto-info">
        <span class="produto-tipo">${prod.tipo}</span>
        <h3 class="produto-nome">${prod.nome}</h3>
        <div class="produto-preco">${formatarMoeda(prod.preco)}</div>
        <div class="grade-badges">${badgesGradeHTML}</div>
        <button class="btn-card" ${!prod.disponivel ? 'disabled' : ''} onclick="abrirModalProduto('${prod.cod}')">
          ${prod.disponivel ? 'Escolher Tamanho' : 'Produto Esgotado'}
        </button>
      </div>
    `;

    grid.appendChild(card);
  });
}

// =========================================================================
// MODAL DE ESCOLHA DE TAMANHO (COM GALERIA FRENTE E VERSO)
// =========================================================================
function abrirModalProduto(cod) {
  const prod = todosProdutos.find(p => String(p.cod) === String(cod));
  if (!prod || !prod.disponivel) return;

  const modal = document.getElementById('modalProduto');
  const conteudo = document.getElementById('conteudoModalProduto');
  const tamanhos = Object.entries(prod.grade);

  let tamanhoSelecionado = tamanhos[0][0];
  const imgFrente = `img/produtos/${prod.cod}.jpg`;
  const imgVerso = `img/produtos/${prod.cod}-verso.jpg`;

  conteudo.innerHTML = `
    <div class="modal-galeria">
      <img id="imgModalPrincipal" src="${imgFrente}" alt="${prod.nome}"
           onerror="this.onerror=null; this.src='img/logo.png'; this.style.objectFit='contain'; this.style.padding='24px';">
    </div>

    <div class="galeria-controles" id="controlesGaleriaModal" style="display:none;">
      <button type="button" class="btn-foto-lado active" data-src="${imgFrente}">Frente</button>
      <button type="button" class="btn-foto-lado" data-src="${imgVerso}">Verso</button>
    </div>

    <span class="produto-tipo">${prod.tipo} • Cód. ${prod.cod}</span>
    <h3 style="margin:4px 0 8px;">${prod.nome}</h3>
    <div class="produto-preco">${formatarMoeda(prod.preco)}</div>
    <p style="font-size:0.85rem; color:#6E5D64; margin-bottom:8px;">Selecione o tamanho desejado:</p>
    <div class="selecao-tamanhos" id="opcoesTamanhoModal">
      ${tamanhos.map(([tam, qtd], idx) => `
        <button type="button" class="btn-opcao-tam ${idx === 0 ? 'selected' : ''}" data-tam="${tam}" data-max="${qtd}">
          ${tam} <small style="font-weight:400;">(${qtd} disp.)</small>
        </button>
      `).join('')}
    </div>
    <button type="button" id="btnConfirmarAdicao" class="btn-card" style="margin-top:12px; padding:12px;">
      Adicionar à Sacola
    </button>
  `;

  modal.classList.add('open');

  // Verifica silenciosamente se existe foto de verso para liberar os botões Frente/Verso
  const testadorVerso = new Image();
  testadorVerso.onload = () => {
    const controles = document.getElementById('controlesGaleriaModal');
    if (controles) controles.style.display = 'flex';
  };
  testadorVerso.src = imgVerso;

  // Alternância entre Frente e Verso
  const imgPrincipal = document.getElementById('imgModalPrincipal');
  const botoesLado = conteudo.querySelectorAll('.btn-foto-lado');
  botoesLado.forEach(btn => {
    btn.addEventListener('click', () => {
      botoesLado.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      imgPrincipal.style.objectFit = 'cover';
      imgPrincipal.style.padding = '0';
      imgPrincipal.src = btn.dataset.src;
    });
  });

  // Seleção de tamanho no modal
  const botoesTam = conteudo.querySelectorAll('.btn-opcao-tam');
  botoesTam.forEach(btn => {
    btn.addEventListener('click', () => {
      botoesTam.forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
      tamanhoSelecionado = btn.dataset.tam;
    });
  });

  // Confirmar adição
  document.getElementById('btnConfirmarAdicao').addEventListener('click', () => {
    adicionarNaSacola(prod, tamanhoSelecionado);
    modal.classList.remove('open');
    abrirSacola();
  });
}

// =========================================================================
// GESTÃO DA SACOLA E INTEGRAÇÃO WHATSAPP
// =========================================================================
function adicionarNaSacola(produto, tamanho) {
  const estoqueMax = produto.grade[tamanho] || 0;
  const indiceExistente = sacola.findIndex(item => item.cod === produto.cod && item.tamanho === tamanho);

  if (indiceExistente > -1) {
    if (sacola[indiceExistente].qtd < estoqueMax) {
      sacola[indiceExistente].qtd += 1;
    } else {
      alert(`Temos apenas ${estoqueMax} unidade(s) deste tamanho em estoque.`);
      return;
    }
  } else {
    sacola.push({
      cod: produto.cod,
      tipo: produto.tipo,
      nome: produto.nome,
      tamanho: tamanho,
      preco: produto.preco,
      qtd: 1,
      estoqueMax: estoqueMax
    });
  }

  salvarSacola();
}

function alterarQuantidade(index, delta) {
  const item = sacola[index];
  if (!item) return;

  const novaQtd = item.qtd + delta;
  if (novaQtd <= 0) {
    sacola.splice(index, 1);
  } else if (novaQtd <= item.estoqueMax) {
    item.qtd = novaQtd;
  } else {
    alert(`Limite de estoque atingido (${item.estoqueMax} un.).`);
  }

  salvarSacola();
  renderizarSacola();
}

function salvarSacola() {
  localStorage.setItem('sacola_casinha_periquita', JSON.stringify(sacola));
  atualizarBadgeSacola();
}

function atualizarBadgeSacola() {
  const totalItens = sacola.reduce((acc, item) => acc + item.qtd, 0);
  document.getElementById('contadorSacola').textContent = totalItens;
}

function renderizarSacola() {
  const lista = document.getElementById('listaItensSacola');
  const rodape = document.getElementById('rodapeSacola');
  const totalEl = document.getElementById('valorTotalSacola');

  if (sacola.length === 0) {
    lista.innerHTML = `<p style="text-align:center; color:#6E5D64; margin-top:40px;">Sua sacola está vazia.</p>`;
    rodape.style.display = 'none';
    return;
  }

  rodape.style.display = 'block';
  let valorTotal = 0;

  lista.innerHTML = sacola.map((item, idx) => {
    const subtotal = item.preco * item.qtd;
    valorTotal += subtotal;
    return `
      <div class="item-sacola">
        <div class="item-sacola-info">
          <strong>${item.nome} (Tam: ${item.tamanho})</strong>
          <span>Cód. ${item.cod} • ${formatarMoeda(item.preco)} un.</span>
        </div>
        <div class="qtd-controles">
          <button type="button" onclick="alterarQuantidade(${idx}, -1)">-</button>
          <span>${item.qtd}</span>
          <button type="button" onclick="alterarQuantidade(${idx}, 1)">+</button>
        </div>
      </div>
    `;
  }).join('');

  totalEl.textContent = formatarMoeda(valorTotal);
}

function enviarPedidoWhatsApp(e) {
  e.preventDefault();
  if (sacola.length === 0) return;

  const nomeCliente = document.getElementById('clienteNome').value.trim();
  const entrega = document.getElementById('formaEntrega').value;
  const pagamento = document.getElementById('formaPagamento').value;

  let total = 0;
  let linhasItens = sacola.map(item => {
    const sub = item.preco * item.qtd;
    total += sub;
    return `• *${item.qtd}x* [Cód. ${item.cod}] ${item.tipo} ${item.nome} - *Tam: ${item.tamanho}* (${formatarMoeda(sub)})`;
  }).join('\n');

  const mensagem = 
`Olá, *Casinha de Periquita*! Gostaria de fazer o seguinte pedido pelo catálogo:

*Cliente:* ${nomeCliente}

*Itens selecionados:*
${linhasItens}

*Total Estimado:* ${formatarMoeda(total)}
*Entrega:* ${entrega}
*Pagamento:* ${pagamento}`;

  const url = `https://wa.me/${WHATSAPP_LOJA}?text=${encodeURIComponent(mensagem)}`;
  window.open(url, '_blank');
}

// =========================================================================
// EVENTOS DE INTERFACE E UTILITÁRIOS
// =========================================================================
function configurarEventos() {
  // Delegação de clique nas abas de categoria
  document.getElementById('containerCategorias').addEventListener('click', (e) => {
    if (!e.target.classList.contains('tab-btn')) return;
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    e.target.classList.add('active');
    filtroCategoria = e.target.dataset.categoria;
    renderizarVitrine();
  });

  // Filtros de tamanho
  document.querySelectorAll('.size-filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.size-filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      filtroTamanho = btn.dataset.tamanho;
      renderizarVitrine();
    });
  });

  // Checkbox ocultar esgotados
  document.getElementById('chkApenasDisponiveis').addEventListener('change', (e) => {
    ocultarEsgotados = e.target.checked;
    renderizarVitrine();
  });

  // Campo de busca
  document.getElementById('campoBusca').addEventListener('input', (e) => {
    termoBusca = e.target.value.trim().toLowerCase();
    renderizarVitrine();
  });

  // Modais e Gaveta
  document.getElementById('btnAbrirMedidas').addEventListener('click', () => {
    document.getElementById('modalMedidas').classList.add('open');
  });
  document.getElementById('fecharModalMedidas').addEventListener('click', () => {
    document.getElementById('modalMedidas').classList.remove('open');
  });
  document.getElementById('fecharModalProduto').addEventListener('click', () => {
    document.getElementById('modalProduto').classList.remove('open');
  });

  document.getElementById('btnAbrirSacola').addEventListener('click', abrirSacola);
  document.getElementById('fecharSacola').addEventListener('click', fecharSacola);
  document.getElementById('overlaySacola').addEventListener('click', fecharSacola);

  document.getElementById('formPedido').addEventListener('submit', enviarPedidoWhatsApp);
}

function abrirSacola() {
  renderizarSacola();
  document.getElementById('drawerSacola').classList.add('open');
  document.getElementById('overlaySacola').classList.add('open');
}

function fecharSacola() {
  document.getElementById('drawerSacola').classList.remove('open');
  document.getElementById('overlaySacola').classList.remove('open');
}

function formatarMoeda(valor) {
  return Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}