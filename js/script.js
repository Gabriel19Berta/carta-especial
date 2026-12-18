(function () {
  'use strict';

  /* ==========================================================================
     ✏️  TEXTO DA CARTA — edite somente este bloco
     --------------------------------------------------------------------------
     - saudacao:   primeira linha, em destaque.
     - paragrafos: cada item da lista vira um parágrafo (adicione ou remova à vontade).
     - despedida:  frase de encerramento, alinhada à direita.
     - assinatura: seu nome ou apelido. Deixe '' (vazio) para não exibir.
     ========================================================================== */
  const CARTA = {
    saudacao: 'Para você,',

    paragrafos: [
      'Hoje é o seu dia, e eu poderia simplesmente desejar feliz aniversário. Mas, antes de qualquer desejo, eu queria começar agradecendo.',

      'Agradecer por você ser exatamente quem é. Por cada conversa, cada risada e cada momento em que a sua presença deixou tudo mais leve. Às vezes a gente não percebe o tamanho do bem que faz na vida de alguém, então deixo aqui, por escrito: você faz muito bem para mim.',

      'Agradeço pela paciência, pelo cuidado nos pequenos detalhes e pelo jeito sincero de estar por perto, nos dias bons e também nos difíceis. Ter você na minha vida é um presente que eu não me canso de reconhecer.',

      'Que este novo ano chegue com calma, com saúde e com muitos motivos para sorrir. Que a vida devolva a você todo o carinho que você espalha por aí, e que nunca falte quem lembre o quanto você é especial.',

      'Feliz aniversário. Que sorte a minha ter você fazendo parte da minha história.'
    ],

    despedida: 'Com todo o meu carinho e gratidão,',

    assinatura: ''
  };

  /* Durações de cada etapa (em milissegundos) */
  const TEMPOS = {
    selo: 750,       // rompimento do selo
    aba: 1000,       // abertura da aba superior
    folha: 1700,     // folha saindo do envelope
    desdobrar: 1500  // carta indo para a posição de leitura
  };


  /* ==========================================================================
     Elementos
     ========================================================================== */
  const root = document.documentElement;
  const stage = document.querySelector('.envelope-stage');
  const envelope = document.querySelector('.envelope');
  const paper = document.querySelector('.envelope__paper');
  const paperFace = document.querySelector('.envelope__paper-face');
  const letterView = document.querySelector('.letter-view');
  const frame = document.querySelector('.letter-frame');
  const letter = document.getElementById('letter');
  const content = document.getElementById('letter-content');

  const reduzirMovimento = window.matchMedia('(prefers-reduced-motion: reduce)');

  // 'fechado' → 'abrindo' → 'aberto'
  let estado = 'fechado';


  /* ==========================================================================
     Utilitários
     ========================================================================== */
  const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function fontesProntas() {
    if (!document.fonts || !document.fonts.ready) return Promise.resolve();
    // Sem internet, não espera mais que 1,2s pelas fontes.
    return Promise.race([document.fonts.ready, esperar(1200)]);
  }

  function aplicarTempos() {
    root.style.setProperty('--t-seal', TEMPOS.selo + 'ms');
    root.style.setProperty('--t-flap', TEMPOS.aba + 'ms');
    root.style.setProperty('--t-rise', TEMPOS.folha + 'ms');
    root.style.setProperty('--t-unfold', TEMPOS.desdobrar + 'ms');
  }


  /* ==========================================================================
     Conteúdo da carta
     ========================================================================== */
  function renderizarCarta() {
    const partes = [];

    function adicionar(texto, classe) {
      if (!texto || !String(texto).trim()) return;
      const p = document.createElement('p');
      p.className = classe;
      p.textContent = texto;
      p.style.setProperty('--i', partes.length);
      partes.push(p);
    }

    adicionar(CARTA.saudacao, 'letter__greeting');
    (CARTA.paragrafos || []).forEach((texto) => adicionar(texto, 'letter__paragraph'));
    adicionar(CARTA.despedida, 'letter__closing');
    adicionar(CARTA.assinatura, 'letter__signature');

    content.replaceChildren(...partes);
  }


  /* ==========================================================================
     A folha dentro do envelope é uma miniatura exata da carta final
     (mesma largura, reduzida por escala). Assim a troca é imperceptível.
     ========================================================================== */
  function sincronizarFolha() {
    const larguraCarta = frame.offsetWidth;
    const larguraFolha = paper.clientWidth;
    const alturaFolha = paper.clientHeight;
    if (!larguraCarta || !larguraFolha) return;

    const escala = larguraFolha / larguraCarta;
    paperFace.style.width = larguraCarta + 'px';
    paperFace.style.height = (alturaFolha / escala + 60) + 'px';
    paperFace.style.transform = 'scale(' + escala + ')';
  }


  /* ==========================================================================
     Sequência de abertura
     ========================================================================== */
  async function abrir() {
    if (estado !== 'fechado') return; // impede cliques repetidos
    estado = 'abrindo';

    envelope.setAttribute('aria-disabled', 'true');
    stage.classList.add('is-opening');

    await fontesProntas();
    sincronizarFolha();

    if (reduzirMovimento.matches) {
      await aberturaReduzida();
    } else {
      await aberturaCompleta();
    }

    finalizar();
  }

  async function aberturaCompleta() {
    // 1. Selo se rompe
    stage.classList.add('is-seal-broken');
    await esperar(TEMPOS.selo * 0.8);

    // 2. Aba superior gira para trás
    stage.classList.add('is-flap-open');
    await esperar(TEMPOS.aba * 0.85);

    // 3. Folha sai do envelope
    stage.classList.add('is-rising');
    await esperar(TEMPOS.folha + 80);

    // 4. Folha vira a carta, que se desdobra até a posição de leitura
    await desdobrarCarta();
  }

  async function aberturaReduzida() {
    stage.classList.add('is-fading');
    await esperar(450);
    mostrarCarta();
    await esperar(50);
  }

  function mostrarCarta() {
    letterView.removeAttribute('inert');
    letterView.removeAttribute('aria-hidden');
    letterView.classList.add('is-visible');
  }

  /* Técnica FLIP: a carta começa exatamente sobre a folha que saiu do envelope
     (mesma posição e escala, recortada na mesma altura) e anima até o lugar final. */
  function desdobrarCarta() {
    return new Promise((resolve) => {
      const origem = paper.getBoundingClientRect();

      mostrarCarta();
      const destino = frame.getBoundingClientRect();

      const escala = origem.width / destino.width;
      const dx = origem.left - destino.left;
      const dy = origem.top - destino.top;
      const corte = Math.max(0, destino.height - origem.height / escala);

      frame.style.transition = 'none';
      letter.style.transition = 'none';
      frame.style.transformOrigin = '0 0';
      frame.style.transform = 'translate(' + dx + 'px, ' + dy + 'px) scale(' + escala + ')';
      letter.style.clipPath = 'inset(0px 0px ' + corte + 'px 0px)';
      frame.style.willChange = 'transform';
      paper.style.visibility = 'hidden';

      // força o navegador a aplicar o estado inicial antes de animar
      void frame.offsetWidth;

      requestAnimationFrame(() => {
        const curva = 'cubic-bezier(.42, .06, .22, 1)';
        frame.style.transition = 'transform ' + TEMPOS.desdobrar + 'ms ' + curva;
        letter.style.transition = 'clip-path ' + TEMPOS.desdobrar + 'ms ' + curva;
        frame.style.transform = 'translate(0px, 0px) scale(1)';
        letter.style.clipPath = 'inset(0px 0px 0px 0px)';
        stage.classList.add('is-departing');
      });

      setTimeout(() => {
        frame.style.transition = '';
        frame.style.transform = '';
        frame.style.transformOrigin = '';
        frame.style.willChange = '';
        letter.style.transition = '';
        letter.style.clipPath = '';
        resolve();
      }, TEMPOS.desdobrar + 60);
    });
  }

  function finalizar() {
    root.classList.remove('is-locked');
    document.body.classList.add('is-reading');
    envelope.setAttribute('tabindex', '-1');
    letterView.classList.add('is-revealed');

    try {
      letter.focus({ preventScroll: true });
    } catch (e) {
      letter.focus();
    }

    estado = 'aberto';
  }


  /* ==========================================================================
     Inicialização
     ========================================================================== */
  aplicarTempos();
  renderizarCarta();
  sincronizarFolha();
  fontesProntas().then(sincronizarFolha);

  envelope.addEventListener('click', abrir);

  window.addEventListener('resize', () => {
    if (estado === 'fechado') sincronizarFolha();
  });
})();
