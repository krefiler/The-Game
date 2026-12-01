# Duelo de Artilharia

Jogo de artilharia em turnos (pixel art), com modos contra CPU, 2 jogadores no mesmo teclado e online na rede local.

## Rodar

```
python3 server.py          # porta 8000 (ou: python3 server.py 9000)
```

Abra `http://127.0.0.1:8000/`. Em outras máquinas da mesma rede, use o IP que o servidor mostra ao iniciar.
O jogo usa módulos JavaScript, então precisa ser aberto pelo servidor (abrir o `index.html` direto do disco não funciona).

## Estrutura (MVC)

```
server.py                 servidor HTTP (serve só public/) + WebSocket (fila, sessões, repasse de mensagens)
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
      weapons.js          tiros, armas especiais, explosões e empurrão
      crates.js           suprimentos
      match.js            início da partida, turnos, morte súbita, passo de física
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
      sprites.js, palette.js, pixels.js
    controller/           entrada e fluxo
      game.js             fases da rodada, menus e controle do jogador local
      input.js            teclado
      cpu.js              executa a jogada planejada pela CPU
      network.js          online: fila, sincronização de turnos
```

### Como as camadas conversam

- **Controller → Model**: o controller chama funções do model (`fire`, `walk`, `endTurn`...).
- **Model → View/Rede**: o model emite eventos (`shot:exploded`, `player:hurt`, `turn:ended`...) com `emit`; a view cria os efeitos visuais e a rede envia as mensagens ao oponente.
- **View**: lê `game` (em `model/state.js`) a cada quadro para desenhar.

### Onde mexer

| Quero... | Arquivo |
|---|---|
| ajustar tempo, dano, empurrão, mar, armas, níveis da CPU | `js/config.js` |
| criar uma arma nova | `config.js` (números), `model/weapons.js` (comportamento), `view/entities.js` (visual do tiro), `view/hud.js` (ícone) |
| mudar o visual do cenário | `view/background.js`, `view/terrainView.js`, `view/sea.js`, `view/palette.js` |
| mudar menus/HUD | `view/hud.js` |
| mudar controles | `controller/game.js` |
| mudar o protocolo online | `controller/network.js` e `server.py` |

### Depuração

No console do navegador existe `jogo` (ex.: `jogo.game` mostra o estado; `jogo.start('2p')` inicia uma partida).
