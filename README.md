# Duelo de Artilharia

Jogo de artilharia em turnos (pixel art), com modos contra CPU, 2 jogadores no mesmo teclado e online na rede local.

## Rodar

```
python3 server.py          # porta 8000 (ou: python3 server.py 9000)
```

Abra `http://127.0.0.1:8000/` e crie uma conta (cada conta guarda seu nível e seu arsenal no servidor, em `data/contas.db`). Em outras máquinas da mesma rede, use o IP que o servidor mostra ao iniciar.
O jogo usa módulos JavaScript, então precisa ser aberto pelo servidor (abrir o `index.html` direto do disco não funciona).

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
      players.js          física, movimento, dano e queda
      weapons.js          tiros, armas especiais e explosões
      crates.js           suprimentos
      elements.js         fogo/gelo/raio: debuffs, combinações, chamas e plataformas de gelo
      match.js            início da partida, turnos, morte súbita, passo de física
      progress.js         níveis, XP, armas e visuais liberados
      ai.js               mira da CPU
    view/                 desenho — só lê o model e reage a eventos
      renderer.js         monta cada quadro
      background.js       céu, sol, lua, ilhas, nuvens
      terrainView.js      textura do terreno e marcas de explosão
      sea.js              mar
      entities.js         jogadores, caixas e projéteis
      fx.js               partículas, clarões e textos flutuantes
      hud.js              HUD, menus e instruções
      screen.js           texto e painéis da interface
      layout.js           posições dos botões e slots clicáveis
      character.js        personagem em camadas (pele, cabelo, armadura, capa, asas, aura)
      sprites.js, palette.js, pixels.js
    controller/           entrada e fluxo
      game.js             fases da rodada, menus e controle do jogador local
      input.js            teclado
      mouse.js            mouse/toque: mira, tiro e cliques no arsenal e no HUD
      cpu.js              executa a jogada planejada pela CPU
      network.js          online: fila, troca de equipamento, sincronização de turnos
      auth.js             login, cadastro e sair
      api.js              chamadas para /api/* do servidor
      profile.js          XP e arsenal do usuário logado (salvos na conta)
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
| mudar visual/armaduras do personagem | `config.js` (`LOOK`), `view/character.js` (desenho das camadas), `accounts.py` (`LOOK_LEVEL`) |
| mudar o visual do cenário | `view/background.js`, `view/terrainView.js`, `view/sea.js`, `view/palette.js` |
| mudar menus/HUD | `view/hud.js` |
| mudar controles | `controller/game.js` (teclado e mouse), `view/layout.js` (onde ficam os clicáveis) |
| mudar o protocolo online | `controller/network.js` e `server.py` |
| mudar contas/login | `accounts.py`, `server.py` (rotas `/api/*`), `controller/auth.js`, `view/loginView.js` |

### Depuração

No console do navegador existe `jogo`:

- `jogo.game` mostra o estado da partida
- `jogo.start('2p', {loadouts: [['fire','ice'], ['grenade']]})` inicia uma partida com esses equipamentos
- `jogo.setXp(5000)` muda o XP nesta aba (5000 = nível 12, tudo liberado), sem salvar na conta
