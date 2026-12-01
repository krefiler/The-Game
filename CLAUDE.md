# Duelo de Artilharia: contexto do projeto

Jogo de artilharia em turnos (estilo Worms/Gunbound) em pixel art, no navegador. Dois jogadores se revezam atirando num terreno destrutível sobre o mar. Modos: contra CPU, 2 jogadores no mesmo teclado e online na rede local.

- Repositório: https://github.com/krefiler/The-Game (branch principal `main`)
- Interface, textos do jogo e comentários do código: **português do Brasil**
- Documento de design do arsenal, níveis e elementos: `Duelo de Artilharia arsenal, níveis e elementos.md` (raiz)
- Visão geral da estrutura para humanos: `README.md`

## Rodar

```
python3 server.py          # porta 8000; mostra os endereços local e de rede
```

Abra `http://127.0.0.1:8000/`. O jogo usa ES modules, então **não funciona aberto direto do disco** (`file://`), só pelo servidor.

- Sem build, sem npm, sem dependências: JavaScript puro em módulos e Python só com a biblioteca padrão (Python 3.9 nesta máquina; Node não está instalado).
- A única dependência externa é a fonte Silkscreen, do Google Fonts.
- `server.py` serve **apenas a pasta `public/`**, com MIME correto e proteção contra sair da pasta. Não coloque nada privado em `public/`.

## Arquitetura (MVC)

```
server.py                 HTTP estático (public/) + WebSocket (fila, sessões uuid, repasse)
public/index.html         só o <canvas id="game">; todo o jogo é desenhado nele
public/css/style.css      canvas em ~90% da tela, centralizado
public/js/
  main.js                 liga tudo; laço de 60 passos fixos/s; expõe window.jogo
  config.js               TODOS os números de regra (ver abaixo)
  core/events.js          on/emit — barramento model → view/rede
  core/math.js            rnd, clamp, makeRng (mulberry32 com semente)
  model/                  regras e estado; NÃO desenha, NÃO lê teclado, NÃO usa rede
    state.js              game (partida), session (online), ui (interface), helpers
    terrain.js            mapa de bits W x H (solid) + máscara de gelo temporário
    maps.js               formatos dos mapas (MAPS no config), sorteio, montagem e ponto de nascimento
    aimTable.js           tabela de força (tecla T): força por distância 1–20 e ângulo (20/45/65°) + ajuste por vento + fator de desnível por ângulo, simulados com muzzle/launchVel
    players.js            física, andar, dano, queda, morte, snapshot do estado
    weapons.js            fire(), projéteis, armas especiais, explosão, empurrão
    elements.js           fogo/gelo/raio: debuffs, combinações, chamas, plataformas de gelo
    crates.js             suprimentos
    match.js              newWorld, startMatch, beginTurn, endTurn, stepWorld
    progress.js           níveis, XP, armas liberadas, equipamento da CPU
    ai.js                 mira da CPU (planShot)
  view/                   só lê o model e reage a eventos; não muda regras
    renderer.js           monta o quadro; tickView() anima a view
    pixels.js             buffer do mundo (W/2 x H/2), vista 500x280 ampliada 2x, hash, Bayer, fillCircle
    camera.js             câmera: segue tiro/jogador, vista livre (ui.look), passeio no menu
    minimap.js            mini mapa + régua 1 a 10 + régua na tela (anda com o mapa) + distância até o alvo; minimapToWorld para cliques
    background.js, terrainView.js, sea.js, entities.js, fx.js, hud.js, screen.js, sprites.js, palette.js
  controller/
    game.js               fases da rodada, menus, tela de equipamento, XP no fim, controle humano
    input.js              teclado (keys)
    cpu.js                executa o plano da CPU frame a frame
    network.js            WebSocket: fila, troca de equipamento, sincronização
    profile.js            XP e último equipamento em localStorage
```

**Regras de dependência:** o model nunca importa view nem controller. A view importa o model só para ler. O controller chama o model. Quando o model precisa avisar algo (para efeito visual ou para a rede), ele faz `emit('evento', dados)`.

Eventos emitidos pelo model: `world:new`, `terrain:reset`, `terrain:carve`, `terrain:changed`, `terrain:scorch`, `match:start`, `shot:fired`, `shot:launched`, `shot:exploded`, `shot:drilled`, `water:splash`, `player:hurt`, `player:killed`, `player:teleported`, `crate:dropped`, `crate:collected`, `status:applied`, `status:burnTick`, `combo`, `ice:platform`, `ice:melted`, `sea:rising`, `turn:ended`, `match:over`. O controller emite `turn:timeout`.

### Coordenadas e unidades

- O tamanho do mundo muda a cada mapa (`W`, `H` em `config.js` são `let`, mudados só por `setWorldSize` dentro de `newWorld`). A tela mostra 1000x560 (`SCREEN_W`, `SCREEN_H`).
- O mundo inteiro é desenhado num buffer de pixel art de W/2 x H/2 (`bc`); a câmera (`view/camera.js`) recorta 500x280 dele e amplia 2x. O céu de fundo tem o tamanho da vista e é desenhado no canto da câmera. O HUD é desenhado direto no canvas 1000x560 (`ctx`).
- Mapas: cada partida sorteia um de `MAPS` com `game.rng` (no online sai igual nas duas máquinas). O mar começa `SEA_DEPTH` px acima do fundo (`game.seaY0`). Régua: 1 unidade = `RULER.unit` = 100 px; 10 = uma tela.
- No mundo, o `y` cresce para baixo. `p.y` é a altura dos **pés** do jogador, e o centro do corpo fica em `p.y - 9`.
- Tudo anda em passos fixos de 1/60 s. Durações curtas são contadas em frames (por exemplo `REPO_TIME = 120` equivale a 2 s); durações de debuff, em turnos.

## Fases (`game.phase`)

- Fora da partida: `menu` → `diff` (dificuldade da CPU) → `loadout` (equipamento) → partida; no online, `loadout` → `lobby` (fila).
- Na partida: `banner` (aviso de vez, 60 frames) → `aim` (andar/mirar) → `charging` (segurando Espaço) → `flying` (tiro no ar e 2 s de reposicionamento) → `settle` (espera todos pararem) → `endTurn()` → próximo `banner`, ou `over`.
- "Rodada" é o turno de **um** jogador; `game.turnNo` começa em 1.

## Regras atuais (valores em `config.js`)

- **Tempo:** 25 s por rodada. Depois de atirar, o jogador tem 2 s para andar sem gastar fôlego. Andar normalmente gasta a barra de fôlego.
- **Vento:** muda a cada rodada, de −10 a 10, e empurra os tiros e as nuvens.
- **Explosões:** abrem cratera, causam dano que cai com a distância e empurram (`KNOCK`). Quem cai no mar ou sai do mapa é eliminado. Queda forte machuca (`FALL_SAFE`, `FALL_DMG`).
- **Suprimentos:** caem na rodada 8 e depois a cada 3. Cada caixa dá +1 munição de uma arma equipada, sorteando o slot quando a caixa é criada.
- **Fórmula "full" (convenção do gênero):** com força `FULL_POWER` (95), `ângulo = 90 − distância + 2 × vento a favor + desnível × distância ÷ 50` acerta (erro ~25 px em chão plano, distância 5–14; desnível positivo = alvo abaixo). `GRAVITY`, `VMAX` (28,45), `WIND_K` (0,0084), `WIND_MULT`, `HEIGHT_DIV` e `RULER.unit` (100) foram calibrados juntos por simulação; mudou um, recalibre. Ao subir, a barra para `POWER_HOLD` frames no 95 (eletrificado não para).
- **Força:** barra numerada 0–100, sobe `POWER_SPEED` (1) por frame, marca a força do último tiro. Tecla T abre a tabela de força (`ui.showTable`; pausa o jogo local como as instruções).
- **Vista:** arrastar a tela, W A S D ou clicar/arrastar no mini mapa ligam `ui.look` (vista livre); atirar, andar ou trocar de vez volta à câmera automática.
- **Morte súbita:** a partir da rodada 16 o mar sobe 14 px por rodada (no máximo `SEA_RISE_MAX`). O terreno sempre vai até abaixo do mar inicial, então só há água aberta quando os vales alagam.
- **Arsenal:** são 10 armas (`WEAPONS`: id, nome, munição, nível que libera). O jogador equipa até 3 antes da partida e usa as teclas 1 a 3. O tiro normal é sempre livre.
  - ids: `triple`, `double`, `grenade`, `fire`, `drill`, `ice`, `frag`, `lightning`, `tele`, `bomb`
- **Elementos:** as armas `fire`, `ice` e `lightning` aplicam os debuffs `burn`, `frozen` e `shock`, guardados em `p.status`.
  - Durações contadas em turnos da **vítima**: a queimadura dá dano no início do turno dela, e as durações caem no fim do turno dela. As duas coisas acontecem dentro de `beginTurn`, para o online rodar igual nas duas máquinas.
  - Combinações (`COMBOS`): `melt` (congelado + fogo), `thermal` (queimando + gelo), `shatter` (congelado + raio), `overload` (queimando + raio). O mesmo elemento de novo só renova a duração.
  - No mapa: o fogo deixa chamas na grama (`game.flames`), e o gelo que cai no mar vira plataforma (`game.icePlatforms`, sólido marcado na máscara `ice` do terreno).
- **Progressão:** níveis de 1 a 12. Do nível 1 para o 2 são 150 XP, e cada nível seguinte pede +50. O XP vem de jogar, dano (até 50), vitória, inimigo no mar e combinações (`XP`).
  - Só conta nos modos contra CPU (jogador 1) e online (você); no 2 jogadores local não conta.
  - Fica salvo por navegador em `localStorage` (`duelo-de-artilharia:perfil`).
- **CPU:** `LEVELS` = Fácil, Médio, Difícil e Expert.
  - `hit` é a chance de mirar um tiro certeiro (20/35/55/80%, definida pelo usuário; não aparece na tela). `level` são as armas que ela leva, `wind` é quanto do vento ela considera ao errar, e `xp` é o multiplicador de XP.
  - A Expert busca combinações. A CPU só usa armas cuja trajetória sabe simular (`CPU_WEAPONS`).

## Online: cuidados obrigatórios

- **Autoridade:** quem está na vez manda. A máquina dele envia `s` (estado a cada 2 frames), `fire` (o tiro exato), `timeout` e `pick`. No fim do turno ela envia `turn` ou `over` com o estado oficial (`ps`: jogadores, munição, debuffs; caixas; `stats`; vento e drop do próximo turno). A outra máquina simula os tiros localmente e aplica esse estado.
- **Determinismo:**
  - Tudo que muda as regras e acontece nas duas máquinas tem de dar o mesmo resultado.
  - Use `game.rng` (com semente) ou valores que chegam pela rede; **nunca `Math.random()` no model**, a não ser em decisões tomadas só por quem tem autoridade (vento, drop, CPU).
  - Os estilhaços da fragmentação usam ângulos fixos por isso.
  - Efeitos visuais podem usar `Math.random()` à vontade, porque ficam na view.
- **Mensagens do servidor:**
  - o cliente envia `join`, `leave` e `quit`
  - o servidor envia `count`, `wait`, `start {you, id}` e `left`
  - repassadas entre os jogadores: `hello {loadout}` (o convidado manda o equipamento), `init {seed, loadouts}` (o anfitrião, jogador 0, cria a partida), `rematch`, `s`, `fire`, `timeout`, `pick`, `turn` e `over`
- **Coisas decididas só pela autoridade:** coleta de caixa e contato com chamas (`canCollect`). Ao mudar uma regra, confira se ela roda nas duas máquinas ou só na da autoridade, e se o resultado entra no estado sincronizado no fim do turno.
- **Ao mudar o protocolo,** mexa em `controller/network.js` e, se for mensagem de controle, também em `server.py`.

## Visual

- Pixel art inspirado em **Sea of Stars**: pôr do sol dourado, mar turquesa, céu índigo estrelado, painéis azul-noite com moldura dourada e cantos com gema turquesa.
- Tudo é desenhado no código: sem imagens e sem sprites ou personagens do jogo original.
- Os personagens são heróis chibi de 14x14, do time Sol (dourado) e do time Lua (lavanda). Cada time atira na sua cor.
- Cores ficam em `view/palette.js` (`UI`, `TEAMS`, `TC`), e os textos do HUD usam `txt()` e `panel()` de `view/screen.js`.

## Como testar

- No console do navegador há `window.jogo`:
  - `jogo.game`: estado da partida
  - `jogo.start('2p', [['fire','ice'], ['grenade']])`: inicia com equipamentos; um 3º argumento força o mapa, ex.: `jogo.start('cpu', [[], []], 'peak')`
  - `jogo.step()`: avança 1 frame
  - `jogo.render()`: desenha
  - `jogo.setXp(5000)`: perfil no nível 12
- Os módulos podem ser importados no console para testes, por exemplo `await import('/js/model/weapons.js')`. É a mesma instância que o jogo usa.
- Testes automáticos sem navegador visível: um WKWebView controlado por Swift (`swiftc`), que roda JS assíncrono na página e exporta `canvas.toDataURL()`. Com duas WKWebViews dá para testar o online entre duas páginas conectadas ao servidor. Fora da tela o `requestAnimationFrame` não roda, então avance o jogo com `jogo.step()`.
- Para testar o servidor, use clientes WebSocket simples em Python. Antes, confira se a fila está vazia (`count`), para não parear com um jogador real.

## Convenções

- Números de regra ficam no `config.js`; não espalhe constantes pelo código.
- Arma nova:
  1. `WEAPONS` e `SHOT` em `config.js`
  2. o caso no `switch` de `fire()` em `model/weapons.js`
  3. o visual do tiro em `drawProjectile` (`view/entities.js`)
  4. o ícone em `weaponIcon` (`view/hud.js`)
  5. se a CPU puder usá-la, `CPU_WEAPONS`
- Mudou uma regra? Atualize as instruções do jogo (`HELP` em `view/hud.js`) e, se for estrutural, o `README.md`.
- **Git:** não commite direto na `main`. Crie uma branch, faça commit e push, e faça o merge na `main` só quando o usuário pedir.
  - `.DS_Store` está no `.gitignore`.
  - Os commits terminam com a linha `Co-Authored-By` indicada pelo ambiente.
