# Duelo de Artilharia

Jogo de artilharia em turnos (pixel art), com modos contra CPU, 2 jogadores no mesmo teclado e online na rede local.

## Rodar

```
python3 server.py          # porta 8000 (ou: python3 server.py 9000)
```

Abra `http://127.0.0.1:8000/` e crie uma conta (cada conta guarda seu nível e seu arsenal no servidor, em `data/contas.db`). Em outras máquinas da mesma rede, use o IP que o servidor mostra ao iniciar.
O jogo usa módulos JavaScript, então precisa ser aberto pelo servidor (abrir o `index.html` direto do disco não funciona).

**Menu e som:** durante a partida, **Esc** (ou o botão MENU) abre a pausa, onde dá para continuar, ligar/desligar música e efeitos e sair da partida. **M** liga/desliga a música. O som é gerado pelo próprio navegador (sem arquivos de áudio) e começa depois do primeiro clique ou tecla.

## Mirar com a força 95 (fórmula "full")

Com a força em **95** (segurando Espaço a barra sobe e fica no 100; solte quando o número mostrar 95):

```
ângulo = 90 − distância + 2 × vento a favor + desnível × distância ÷ 50
```

- **distância**: lida na régua (mini mapa ou régua da tela; o mini mapa mostra `ALVO 7,4`). 1 unidade = 100 px, 10 = uma tela.
- **vento a favor**: o número do vento, positivo se sopra para onde você está virado e negativo se for contra. O painel do vento já mostra quanto isso vale em graus (`a favor +3 · +6°`).
- **desnível**: altura do alvo em unidades da régua, positivo com o alvo **abaixo** e negativo acima (o mini mapa mostra `alvo 1,2 abaixo`). Só pesa em tiros longos com desnível grande.
- Exemplo: distância 13, vento a favor 3, mesma altura → 90 − 13 + 6 = **83°**, força 95.
- Em chão plano o erro fica em ~25 px. Ilhas ou morros no caminho do arco pedem ajuste fino.
- `GRAVITY`, `VMAX`, `WIND_K`, `FULL_POWER`, `WIND_MULT`, `HEIGHT_DIV` e `RULER.unit` (em `config.js`) foram calibrados juntos para isso: mudou um, refaça a calibração.

## Mirar com ângulo fixo (tabela de força)

Aperte **T** na partida: a tabela mostra, para as distâncias 1 a 20 e os ângulos 20°, 45° e 65°, a força que acerta sem vento (número grande) e quanto somar por ponto de vento a favor (número pequeno, já com sinal). Cada ângulo tem um **fator** de desnível no cabeçalho.

```
linha = distância − fator × desnível
força = tabela(linha) + ajuste × vento a favor
ex.: dist 10, 45° (fator 0,75), alvo 2 abaixo, a favor 3 → linha ≈ 9 → 52 − 0,9 × 3 = força 49
```

A barra de força é numerada de 0 a 100, sobe de 1 em 1 (cada número é alcançável) e marca a força do último tiro. A tabela e os fatores são calculados pelo jogo com a mesma física dos tiros (`model/aimTable.js`), então continuam certos se a física mudar.

## Estrutura (MVC)

```
server.py                 servidor HTTP (serve só public/) + API de contas + WebSocket (fila, sessões, repasse)
accounts.py               contas: cadastro, login, sessões, XP e arsenal (SQLite em data/)
public/
  index.html              página (só o canvas)
  css/style.css
  js/
    main.js               liga tudo e roda o laço a 60 passos/s
    config.js             números de regra ajustáveis (tempo, armas, mar, dano, níveis da CPU...)
    core/
      events.js           barramento de eventos (model → view/rede)
      math.js             utilitários e gerador com semente
    model/                regras e estado — não desenha, não lê teclado, não usa rede
      state.js            estado da partida, da sessão online e da interface
      terrain.js          mapa destrutível
      maps.js             mapas sorteados a cada partida (formatos e ponto de nascimento)
      aimTable.js         tabela de força por distância e ângulo (tecla T), calculada com a física dos tiros
      players.js          física, movimento, dano e queda
      weapons.js          tiros, armas especiais e explosões
      crates.js           suprimentos
      elements.js         fogo/gelo/raio: debuffs, combinações, chamas e plataformas de gelo
      match.js            início da partida, turnos, morte súbita, passo de física
      progress.js         níveis, XP, armas e visuais liberados
      ai.js               mira da CPU
    view/                 desenho — só lê o model e reage a eventos
      renderer.js         monta cada quadro
      background.js       cenário de fundo em camadas (parallax), sorteado a cada mapa
      scenes.js           lista de cenários (gerada por tools/importar_cenarios.py)
      terrainView.js      textura do terreno (cores do chão de cada cenário) e marcas de explosão
      sea.js              mar
      entities.js         jogadores, caixas e projéteis
      fx.js               partículas, clarões e textos flutuantes
      hud.js              HUD, menus e instruções
      screen.js           texto e painéis da interface
      layout.js           posições dos botões e slots clicáveis
      camera.js           câmera que segue o tiro e o jogador (botão direito arrastado, W A S D ou clique no mini mapa movem a vista)
      minimap.js          mini mapa com régua de 1 a 10 e régua na tela que anda com o mapa
      sprites.js          heróis arqueiros (folhas em public/img/herois) e lápide
      palette.js, pixels.js
    controller/           entrada e fluxo
      game.js             fases da rodada, menus e controle do jogador local
      input.js            teclado
      mouse.js            mouse/toque: cliques nos menus, no arsenal e no personagem; na partida, só olha o mapa
      cpu.js              executa a jogada planejada pela CPU
      network.js          online: fila, troca de equipamento, sincronização de turnos
      auth.js             login, cadastro e sair
      api.js              chamadas para /api/* do servidor
      profile.js          XP e arsenal do usuário logado (salvos na conta)
  img/
    herois/               folhas de sprite dos arqueiros
    cenarios/             camadas dos cenários de fundo (geradas pelo script abaixo)
tools/importar_cenarios.py  importa os pacotes montanhas/, naatureza/ e nuvens/ para public/img/cenarios
backup/cenario-original/    céu e terreno antigos, desenhados no código (não usados; ver LEIA-ME)
```

### Como as camadas conversam

- **Controller → Model**: o controller chama funções do model (`fire`, `walk`, `endTurn`...).
- **Model → View/Rede**: o model emite eventos (`shot:exploded`, `player:hurt`, `turn:ended`...) com `emit`; a view cria os efeitos visuais e a rede envia as mensagens ao oponente.
- **View**: lê `game` (em `model/state.js`) a cada quadro para desenhar.

### Onde mexer

| Quero... | Arquivo |
|---|---|
| ajustar tempo, dano, mar, munição, nível de cada arma, XP, debuffs, combinações, CPU | `js/config.js` |
| criar uma arma nova | `config.js` (`WEAPONS` e `SHOT`), `model/weapons.js` (comportamento), `view/entities.js` (visual do tiro), `view/hud.js` (ícone em `weaponIcon`) |
| mudar elementos e combinações | `config.js` (`STATUS`, `COMBOS`, `MAP_FX`) e `model/elements.js` |
| mudar a progressão | `config.js` (`XP`, `MAX_LEVEL`) e `model/progress.js` |
| criar ou ajustar mapas | `config.js` (`MAPS`: nome e tamanho) e `model/maps.js` (formato e onde cada time nasce) |
| mudar visual/armaduras do personagem | `config.js` (`LOOK`), `view/sprites.js` (desenho dos heróis), `accounts.py` (`LOOK_LEVEL`) |
| mudar o visual do cenário | `view/background.js`, `view/terrainView.js`, `view/sea.js`, `view/palette.js` |
| mudar menus/HUD | `view/hud.js` |
| mudar controles | `controller/game.js` (a partida é só no teclado; o mouse serve aos menus e a olhar o mapa), `view/layout.js` (onde ficam os clicáveis) |
| mudar o protocolo online | `controller/network.js` e `server.py` |
| mudar contas/login | `accounts.py`, `server.py` (rotas `/api/*`), `controller/auth.js`, `view/loginView.js` |

### Depuração

No console do navegador existe `jogo`:

- `jogo.game` mostra o estado da partida
- `jogo.start('2p', {loadouts: [['fire','ice'], ['grenade']]})` inicia uma partida com esses equipamentos; um 3º argumento força o mapa (`hills`, `archipelago`, `canyon`, `peak`, `skies`), ex.: `jogo.start('cpu', {}, 'peak')`
- `jogo.setXp(5000)` muda o XP nesta aba (5000 = nível 12, tudo liberado), sem salvar na conta
