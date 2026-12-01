# Duelo de Artilharia

Jogo de artilharia em turnos (pixel art), com modos contra CPU, 2 jogadores no mesmo teclado e online na rede local.

## Rodar

```
python3 server.py          # porta 8000 (ou: python3 server.py 9000)
```

Abra `http://127.0.0.1:8000/`. Em outras máquinas da mesma rede, use o IP que o servidor mostra ao iniciar.
O jogo usa módulos JavaScript, então precisa ser aberto pelo servidor (abrir o `index.html` direto do disco não funciona).

## Mirar com força cheia

Com a força em 100 (a barra para um instante no máximo e pisca MÁX!):

```
ângulo = 90 − distância + vento a favor
```

- **distância**: lida na régua (mini mapa ou régua da tela; o mini mapa mostra `ALVO 7,4`). 1 unidade = 100 px, 10 = uma tela.
- **vento a favor**: o número do vento, positivo se sopra para onde você está virado e negativo se for contra (o painel do vento mostra `a favor +3` / `contra −3`).
- Em chão plano o erro fica em ~25 px. Desnível entre os jogadores e ilhas no caminho do arco pedem ajuste fino.
- `GRAVITY`, `VMAX`, `WIND_K` e `RULER.unit` (em `config.js`) foram calibrados juntos para isso: mudou um, refaça a calibração.

## Mirar com ângulo fixo (tabela de força)

Aperte **T** na partida: a tabela mostra, para as distâncias 1 a 20 e os ângulos 20°, 45° e 65°, a força que acerta sem vento (número grande) e quanto somar por ponto de vento a favor (número pequeno, já com sinal).

```
força = tabela + ajuste × vento a favor      ex.: dist 10, 45°, a favor 3 → 58 − 0,5 × 3 = 56
```

A barra de força é numerada de 0 a 100, sobe de 1 em 1 (cada número é alcançável) e marca a força do último tiro. A tabela é calculada pelo jogo com a mesma física dos tiros (`model/aimTable.js`), então continua certa se a física mudar. Ela vale para chão plano: morro no caminho ou desnível pedem outro ângulo ou ajuste fino.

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
      maps.js             mapas sorteados a cada partida (formatos e ponto de nascimento)
      aimTable.js         tabela de força por distância e ângulo (tecla T), calculada com a física dos tiros
      players.js          física, movimento, dano e queda
      weapons.js          tiros, armas especiais, explosões e empurrão
      crates.js           suprimentos
      elements.js         fogo/gelo/raio: debuffs, combinações, chamas e plataformas de gelo
      match.js            início da partida, turnos, morte súbita, passo de física
      progress.js         níveis, XP e armas liberadas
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
      camera.js           câmera que segue o tiro e o jogador (arrastar a tela, W A S D ou clique no mini mapa movem a vista)
      minimap.js          mini mapa com régua de 1 a 10 e régua na tela que anda com o mapa
      sprites.js, palette.js, pixels.js
    controller/           entrada e fluxo
      game.js             fases da rodada, menus e controle do jogador local
      input.js            teclado
      cpu.js              executa a jogada planejada pela CPU
      network.js          online: fila, troca de equipamento, sincronização de turnos
      profile.js          XP e último equipamento, salvos no navegador (localStorage)
```

### Como as camadas conversam

- **Controller → Model**: o controller chama funções do model (`fire`, `walk`, `endTurn`...).
- **Model → View/Rede**: o model emite eventos (`shot:exploded`, `player:hurt`, `turn:ended`...) com `emit`; a view cria os efeitos visuais e a rede envia as mensagens ao oponente.
- **View**: lê `game` (em `model/state.js`) a cada quadro para desenhar.

### Onde mexer

| Quero... | Arquivo |
|---|---|
| ajustar tempo, dano, empurrão, mar, munição, nível de cada arma, XP, debuffs, combinações, CPU | `js/config.js` |
| criar uma arma nova | `config.js` (`WEAPONS` e `SHOT`), `model/weapons.js` (comportamento), `view/entities.js` (visual do tiro), `view/hud.js` (ícone em `weaponIcon`) |
| mudar elementos e combinações | `config.js` (`STATUS`, `COMBOS`, `MAP_FX`) e `model/elements.js` |
| mudar a progressão | `config.js` (`XP`, `MAX_LEVEL`) e `model/progress.js` |
| criar ou ajustar mapas | `config.js` (`MAPS`: nome e tamanho) e `model/maps.js` (formato e onde cada time nasce) |
| mudar o visual do cenário | `view/background.js`, `view/terrainView.js`, `view/sea.js`, `view/palette.js` |
| mudar menus/HUD | `view/hud.js` |
| mudar controles | `controller/game.js` |
| mudar o protocolo online | `controller/network.js` e `server.py` |

### Depuração

No console do navegador existe `jogo`:

- `jogo.game` mostra o estado da partida
- `jogo.start('2p', [['fire','ice'], ['grenade']])` inicia uma partida com esses equipamentos (3º argumento opcional força o mapa: `hills`, `archipelago`, `canyon`, `peak`, `skies`)
- `jogo.setXp(5000)` muda o XP do perfil (5000 = nível 12, tudo liberado)
