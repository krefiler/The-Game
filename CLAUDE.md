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
- Contas ficam em `data/contas.db` (SQLite, criado sozinho; fora do git e de `public/`). Apagar esse arquivo zera todas as contas.

## Arquitetura (MVC)

```
server.py                 HTTP estático (public/) + API de contas + WebSocket (fila, sessões uuid, repasse)
accounts.py               contas: SQLite, senhas PBKDF2, sessões, perfil (XP + arsenal) com validação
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
    weapons.js            fire(), projéteis, armas especiais, explosão
    elements.js           fogo/gelo/raio: debuffs, combinações, chamas, plataformas de gelo
    crates.js             suprimentos
    match.js              newWorld, startMatch, beginTurn, endTurn, stepWorld
    progress.js           níveis, XP, armas e visuais liberados, validação do visual, equipamento da CPU
    ai.js                 mira da CPU (planShot)
  view/                   só lê o model e reage a eventos; não muda regras
    renderer.js           monta o quadro; tickView() anima a view
    pixels.js             buffer do mundo (W/2 x H/2), vista 500x280 ampliada 2x, hash, Bayer, fillCircle
    camera.js             câmera: segue tiro/jogador, vista livre (ui.look), passeio no menu; screenToWorld para o mouse
    minimap.js            mini mapa + régua 1 a 10 + régua na tela (anda com o mapa) + distância até o alvo; minimapToWorld para cliques
    layout.js             posições dos elementos clicáveis (usadas pela view e pelo mouse)
    loginView.js          formulário de login (HTML em index.html, por cima do canvas)
    sprites.js            heróis arqueiros (folhas em public/img/herois) e lápide
    background.js         cenário de fundo sorteado pela semente, camadas em parallax (imagens em public/img/cenarios)
    scenes.js             GERADO por tools/importar_cenarios.py: lista de cenários e cor do chão de cada um
    terrainView.js        textura do terreno; a grama e a tinta da terra seguem o cenário
    sea.js, entities.js, fx.js, hud.js, screen.js, palette.js
    sound.js              som 100% sintetizado (Web Audio, sem arquivos): efeitos reagindo aos eventos do model + música em laço (faixa do menu e da partida); preferências em localStorage `duelo.som`; o áudio só nasce no primeiro clique/tecla
tools/importar_cenarios.py  importa os pacotes de fundo (montanhas/, naatureza/, nuvens/) para public/img/cenarios
backup/cenario-original/    visual antigo de céu/terreno desenhado no código (não é carregado; ver LEIA-ME)
  controller/
    game.js               fases da rodada, menus, tela de equipamento, XP no fim, controle humano
    input.js              teclado (keys)
    mouse.js              mouse/toque (pointer events) → coordenadas do canvas
    cpu.js                executa o plano da CPU frame a frame
    network.js            WebSocket: fila, troca de equipamento, sincronização
    auth.js               login/cadastro/sair; ao abrir pergunta ao servidor se já há sessão
    api.js                fetch para /api/* (cookie de sessão vai sozinho)
    profile.js            perfil do usuário logado (XP e arsenal), enviado ao servidor
```

**Regras de dependência:** o model nunca importa view nem controller. A view importa o model só para ler. O controller chama o model. Quando o model precisa avisar algo (para efeito visual ou para a rede), ele faz `emit('evento', dados)`.

Eventos emitidos pelo model: `world:new`, `terrain:reset`, `terrain:carve`, `terrain:changed`, `terrain:scorch`, `match:start`, `shot:fired`, `shot:launched`, `shot:exploded`, `shot:drilled`, `water:splash`, `player:hurt`, `player:killed`, `player:teleported`, `crate:dropped`, `crate:collected`, `status:applied`, `status:burnTick`, `combo`, `ice:platform`, `ice:melted`, `sea:rising`, `turn:begin`, `turn:ended`, `match:over`. O controller emite `turn:timeout`.

### Coordenadas e unidades

- O tamanho do mundo muda a cada mapa (`W`, `H` em `config.js` são `let`, mudados só por `setWorldSize` dentro de `newWorld`). A tela mostra 1000x560 (`SCREEN_W`, `SCREEN_H`).
- O mundo inteiro é desenhado num buffer de pixel art de W/2 x H/2 (`bc`); a câmera (`view/camera.js`) recorta 500x280 dele e amplia 2x. O cenário de fundo fica preso à tela e é desenhado no canto da câmera, com cada camada andando numa velocidade (parallax). O HUD é desenhado direto no canvas 1000x560 (`ctx`).
- Mapas: cada partida sorteia um de `MAPS` com `game.rng` (no online sai igual nas duas máquinas). O mar começa `SEA_DEPTH` px acima do fundo (`game.seaY0`). Régua: 1 unidade = `RULER.unit` = 100 px; 10 = uma tela.
- No mundo, o `y` cresce para baixo. `p.y` é a altura dos **pés** do jogador, e o centro do corpo fica em `p.y - BODY_Y`.
- Tudo anda em passos fixos de 1/60 s. Durações curtas são contadas em frames (por exemplo `REPO_TIME = 120` equivale a 2 s); durações de debuff, em turnos.

## Fases (`game.phase`)

- Fora da partida: `login` (formulário HTML) → `menu` (teclas: 1 CPU, 2 dois jogadores, 3 online, 4 personagem, 5 sair da conta, 0 instruções); `character` é a tela própria de personagem → `diff` (dificuldade da CPU) → `loadout` (equipamento) → partida; no online, `loadout` → `lobby` (fila).
- Na partida: `banner` (aviso de vez, 60 frames) → `aim` (andar/mirar) → `charging` (segurando Espaço) → `flying` (tiro no ar e 2 s de reposicionamento) → `settle` (espera todos pararem) → `endTurn()` → próximo `banner`, ou `over`.
- "Rodada" é o turno de **um** jogador; `game.turnNo` começa em 1.

## Regras atuais (valores em `config.js`)

- **Controles:** a partida é **só pelo teclado** (decisão do usuário; a mira por mouse foi removida).
  - Teclado: setas andam e miram, Espaço (segurar e soltar) atira, 1 a 3 escolhem a arma, T abre a tabela de força, 0 abre as instruções.
  - Mouse na partida: só olha o mapa (clique no mini mapa, botão direito arrastado); não mira, não atira e não escolhe arma.
  - Mouse fora da partida: menus, equipamento e personagem são clicáveis.
  - **Menu de pausa** (Esc ou botão MENU no alto da partida; `ui.menu`): continuar, música, efeitos, instruções e sair da partida (com confirmação, começa em "Não"). Offline pausa o jogo; no online não pausa e as teclas de jogo ficam presas ao menu. Sair no online manda `quit` (o oponente vê "saiu da partida"). Na tela de fim, Esc continua voltando direto ao menu. **M** liga/desliga a música em qualquer tela.
- **Tempo:** 25 s por rodada. Depois de atirar, o jogador tem 2 s para andar sem gastar fôlego. Andar normalmente gasta a barra de fôlego.
- **Vento:** muda a cada rodada, de −10 a 10, e empurra os tiros e as nuvens.
- **Explosões:** abrem cratera, causam dano que cai com a distância; **não empurram** (o empurrão foi removido a pedido). Quem cai no mar ou sai do mapa é eliminado. Queda forte machuca (`FALL_SAFE`, `FALL_DMG`).
- **Suprimentos:** caem na rodada 8 e depois a cada 3. Cada caixa dá +1 munição de uma arma equipada, sorteando o slot quando a caixa é criada.
- **Fórmula "full" (convenção do gênero):** com força `FULL_POWER` (95), `ângulo = 90 − distância + 2 × vento a favor + desnível × distância ÷ 50` acerta (erro ~25 px em chão plano, distância 5–14; desnível positivo = alvo abaixo). `GRAVITY`, `VMAX` (28,45), `WIND_K` (0,0084), `WIND_MULT`, `HEIGHT_DIV` e `RULER.unit` (100) foram calibrados juntos por simulação; mudou um, recalibre.
- **Força:** barra numerada 0–100; segurando Espaço sobe `POWER_SPEED` (0,75) por frame (enche em ~2,2 s) e fica no 100 enquanto segurar (pisca MÁX!); eletrificado oscila rápido. O tiro sai com a força arredondada (o número da barra). Marca a força do último tiro; não há marcador nem pausa no 95. Tecla T abre a tabela de força (`ui.showTable`; pausa o jogo local como as instruções).
- **Marcas do último tiro:** `fire()` guarda `p.lastPower` e `p.lastAngle`; o HUD mostra o mostrador redondo de ângulo (faixa 0–90°, ponteiro, número na caixinha, marca e bolinha com o último ângulo; fôlego em pé ao lado) e a marca da última força na barra.
- **Meu painel na vez do adversário:** `localPlayer()` (model/state.js) = jogador desta máquina (online: o meu; CPU: o jogador 1; 2 jogadores local: quem está na vez). A barra de baixo (mostrador, força, armas), o vento "a favor" e as réguas usam ele, e as setas ↑ ↓ ajustam o ângulo dele na vez do adversário (`waitingPlayer()` em controller/game.js). O ângulo não entra no estado trocado pela rede no fim do turno, então o ajuste fica local até a minha vez.
- **Inclinação do terreno:** `groundTilt(p)` (model/players.js) mede o chão a `TILT_SPAN` px de cada lado dos pés (±`TILT_MAX`). O tiro sai no **ângulo real** = `realAngle(p)` = mira (`p.angle`, 0–90, relativa ao corpo) + inclinação × `p.dir`. O mostrador mostra o real (é o número das fórmulas) e a etiqueta "chão ±N°"; o herói **não gira** (girar pixel art borra e faz tremer em chão irregular): fica em pé e o braço do arco aponta no ângulo real (`armFor`, inclusive a folha `4`, para baixo). Vale com chão a até `TILT_GAP` (8) px abaixo dos pés, para não zerar no instante em que o jogador fica no ar ao descer a ladeira. Determinístico (só terreno e posição), então vale igual no online; a CPU simula com o real.
- **Ângulo pelas setas:** funciona na mira e também enquanto a força carrega; cada toque muda exatamente 1° (sempre inteiro); segurando, repete 1° a cada `AIM_REPEAT_EVERY` frames depois de `AIM_REPEAT_DELAY` (congelado: o dobro). A CPU continua girando com `aimStep`.
- **Vista:** botão direito arrastado, W A S D ou clicar/arrastar no mini mapa ligam `ui.look` (vista livre); atirar, andar ou trocar de vez volta à câmera automática. O `main.js` passa ao controller o ponto na tela e o do mini mapa (`minimapToWorld`).
- **Morte súbita:** a partir da rodada 16 o mar sobe 14 px por rodada (no máximo `SEA_RISE_MAX`). O terreno sempre vai até abaixo do mar inicial, então só há água aberta quando os vales alagam.
- **Arsenal:** são 10 armas (`WEAPONS`: id, nome, munição, nível que libera). O jogador equipa até 3 antes da partida e usa as teclas 1 a 3. O tiro normal é sempre livre.
  - ids: `triple`, `double`, `grenade`, `fire`, `drill`, `ice`, `frag`, `lightning`, `tele`, `bomb`
- **Elementos:** as armas `fire`, `ice` e `lightning` aplicam os debuffs `burn`, `frozen` e `shock`, guardados em `p.status`.
  - Durações contadas em turnos da **vítima**: a queimadura dá dano no início do turno dela, e as durações caem no fim do turno dela. As duas coisas acontecem dentro de `beginTurn`, para o online rodar igual nas duas máquinas.
  - Combinações (`COMBOS`): `melt` (congelado + fogo), `thermal` (queimando + gelo), `shatter` (congelado + raio), `overload` (queimando + raio). O mesmo elemento de novo só renova a duração.
  - No mapa: o fogo deixa chamas na grama (`game.flames`), e o gelo que cai no mar vira plataforma (`game.icePlatforms`, sólido marcado na máscara `ice` do terreno).
- **Progressão:** níveis de 1 a 12. Do nível 1 para o 2 são 150 XP, e cada nível seguinte pede +50. O XP vem de jogar, dano (até 50), vitória, inimigo no mar e combinações (`XP`).
  - Só conta nos modos contra CPU (jogador 1) e online (você); no 2 jogadores local não conta.
  - Fica salvo na **conta** do usuário, no servidor (ver "Contas e login").
- **Personagem:** visual em `LOOK` (config.js), com as categorias herói (Gata, Capuz, Gota), armadura, aura e rastro. Cada opção tem o nível que a libera. Com a saída do boneco desenhado, os níveis 6, 9 e 11 não liberam nada, e o 3 só libera a armadura de couro.
  - O personagem é editado na tela própria **Personagem** (menu → 4, salva na conta) ou na aba Personagem da preparação da partida (Tab ou clique).
  - Editor (`lookKey`/`cycleLook` em `controller/game.js`): `look` é o que está vestido (só peças liberadas; é o que se salva), e `browse` é a opção mostrada em cada categoria.
  - Peças bloqueadas aparecem na prévia do herói (selo "SÓ PRÉVIA", cadeado e nível na linha), mas não são salvas. O servidor também confere.
  - A cor do time aparece na barra de vida, na seta acima da cabeça e na pena da flecha.
  - O jogador 2 do modo local escolhe arsenal e visual com as liberações da conta, mas nada dele é salvo.
- **Armaduras** (só elas dão bônus, uma por vez):
  - Couro: +5 de vida
  - Ferro: −8% de dano de explosão
  - Ouro: +15% de fôlego
  - Arcana: debuffs duram 1 turno a menos, no mínimo 1
  - Lendária: +8 de vida e −5% em qualquer dano
  - Os bônus ficam no jogador (`maxHp`, `staminaMax`, `dmgMul`, `blastMul`, `debuffCut`), definidos em `makePlayer`. A barra de vida usa `maxHp`.
- **Modo equilibrado** (só no 2 jogadores): botão na tela de equipamento (ou tecla E). Desliga os bônus de armadura dos dois e mantém o visual. Fica guardado em `game.balanced`.
- **CPU:** `LEVELS` = Fácil, Médio, Difícil e Expert.
  - `hit` é a chance de mirar um tiro certeiro (20/35/55/80%, definida pelo usuário; não aparece na tela). `level` são as armas que ela leva, `wind` é quanto do vento ela considera ao errar, e `xp` é o multiplicador de XP.
  - A Expert busca combinações. A CPU só usa armas cuja trajetória sabe simular (`CPU_WEAPONS`).
  - Cada dificuldade tem um visual (`look`) com a armadura do seu nível, e o bônus vale: a Expert usa a Lendária.

## Contas e login

- É obrigatório entrar numa conta para jogar. Cada conta tem seu próprio XP e arsenal, salvos no servidor, e o nome dela aparece na partida (no online, os dois nomes).
- **API** (`server.py`, JSON):
  - `POST /api/register` e `POST /api/login` com `{username, password}`
  - `POST /api/logout`
  - `GET /api/me`
  - `POST /api/profile` com `{loadout, appearance}` (os dois são opcionais)
  - `POST /api/xp` com `{gain}`
  - As respostas de perfil vêm como `{username, xp, loadout, appearance}`.
- **Segurança:**
  - Senhas com PBKDF2-SHA256 (200 mil iterações), salt por usuário e comparação em tempo constante. O hash roda numa thread para não travar o jogo dos outros.
  - O token de sessão é aleatório e vai num cookie `HttpOnly; SameSite=Strict` de 30 dias. No banco fica só o hash dele.
  - Login limitado a 10 erros em 5 min por IP. Usuário inexistente também calcula hash, para não revelar quem existe.
  - Corpo das requisições limitado a 10 KB. O WebSocket recusa `Origin` de outro site.
- **Validação no servidor:**
  - usuário com 3 a 16 caracteres (`A-Z a-z 0-9 _`), sem diferenciar maiúsculas
  - senha com 6 a 128 caracteres
  - o arsenal só aceita armas liberadas no nível da conta, sem repetição, até 3
  - no visual, cada opção bloqueada volta ao padrão
- **Limitação conhecida:** o XP é calculado no navegador e só tem um teto por partida (`MAX_XP_PER_MATCH = 400`). Um jogador mal-intencionado ainda consegue inflar o próprio XP, porque o servidor não simula as partidas.
- **Regras repetidas no Python:** `accounts.py` repete os níveis das armas (`WEAPON_LEVEL`), os do visual (`LOOK_LEVEL`, `DEFAULT_LOOK`) e a fórmula de XP, para validar. Se mudar `WEAPONS`, `LOOK`, `XP` ou `MAX_LEVEL` no `config.js`, mude lá também.
- **Fila online:** exige login, e o servidor responde `{t:'error'}` para quem não está logado. Depois de entrar ou sair da conta, o cliente reconecta o WebSocket (`reconnect()`) para o servidor saber quem é.

## Online: cuidados obrigatórios

- **Autoridade:** quem está na vez manda. A máquina dele envia `s` (estado a cada 2 frames), `fire` (o tiro exato), `timeout` e `pick`. No fim do turno ela envia `turn` ou `over` com o estado oficial (`ps`: jogadores, munição, debuffs; caixas; `stats`; vento e drop do próximo turno). A outra máquina simula os tiros localmente e aplica esse estado.
- **Determinismo:**
  - Tudo que muda as regras e acontece nas duas máquinas tem de dar o mesmo resultado.
  - Use `game.rng` (com semente) ou valores que chegam pela rede; **nunca `Math.random()` no model**, a não ser em decisões tomadas só por quem tem autoridade (vento, drop, CPU).
  - Os estilhaços da fragmentação usam ângulos fixos por isso.
  - Efeitos visuais podem usar `Math.random()` à vontade, porque ficam na view.
- **Mensagens do servidor:**
  - o cliente envia `join {loadout, look}`, `leave` e `quit`
  - o servidor envia `count`, `wait`, `start {you, id, names, loadouts, looks}`, `left` e `error {msg}`
  - o servidor valida arsenal e visual pelo nível de cada conta antes de mandar o `start`, então ninguém usa o que não liberou
  - repassadas entre os jogadores: `init {seed}` (o anfitrião, jogador 0, sorteia o mapa), `rematch`, `s`, `fire`, `timeout`, `pick`, `turn` e `over`
- **Coisas decididas só pela autoridade:** coleta de caixa e contato com chamas (`canCollect`). Ao mudar uma regra, confira se ela roda nas duas máquinas ou só na da autoridade, e se o resultado entra no estado sincronizado no fim do turno.
- **Ao mudar o protocolo,** mexa em `controller/network.js` e, se for mensagem de controle, também em `server.py`.

## Visual

- Interface em pixel art inspirada em **Sea of Stars**: painéis azul-noite com moldura dourada e cantos com gema turquesa, mar turquesa.
- HUD, mar, terreno e efeitos são desenhados no código, sem nada do jogo original. As imagens são só os heróis arqueiros e os cenários de fundo (abaixo), todos de pacotes gratuitos da Craftpix.
- **Cenários de fundo** (`view/background.js`): 23 cenários (montanhas, natureza e céus com nuvens), cada um com 2 a 8 camadas de 576x324 em `public/img/cenarios/<id>/` (1 = céu).
  - Cada mapa sorteia um cenário com a semente (`seed ^ 0x5bd1e995`), então no online sai igual nas duas máquinas. É só visual e não afeta regras.
  - As camadas ficam presas à tela e andam com a câmera em velocidades diferentes: o céu fica parado e a da frente anda metade. Também se repetem na horizontal. Na vertical, o topo do cenário aparece com a câmera no alto do mapa, e a base com ela embaixo.
  - Nos cenários só de céu (`kind: 'sky'`), as nuvens andam com o vento.
  - **Harmonia com o cenário:** cada cenário guarda `light` (média do céu) e `shade` (sombra das camadas da frente) em `scenes.js`.
    - Heróis: as folhas são recoloridas uma vez por cenário (`litSheet` em `view/sprites.js`). O contorno vira a sombra do cenário, quase preta, e as outras cores recebem 14% da luz.
    - Fundo: leva uma névoa na cor do céu (20% com chão, 10% só céu), para recuar atrás de heróis e terreno.
    - Terreno: a grama vira a cor do chão do cenário (`ground`: grama, neve, rocha). A terra é tingida pela sombra e por um pouco da luz, e a sombra sob as saliências usa a mesma cor do contorno dos heróis. Nos cenários só de céu, a grama padrão recebe a luz.
    - Sombra dos heróis no chão: na cor `shade`. A prévia do editor desenha o cenário atual atrás do herói.
  - Para adicionar ou trocar cenários: coloque o pacote na raiz, ajuste `SCENES` em `tools/importar_cenarios.py` e rode `python3 tools/importar_cenarios.py`. Não edite `scenes.js` à mão. A falésia com mar (`nature_8`) ficou de fora, porque não emenda e briga com o mar do jogo.
  - As pastas originais (`montanhas/`, `naatureza/`, `nuvens/`) ficam fora do git.
  - O visual antigo (céu índigo com pôr do sol, falésias, nuvens e vaga-lumes desenhados no código) está em `backup/cenario-original/`, com instruções para voltar.
- **Heróis** (categoria `hero` do `LOOK`): Gata, Capuz e Gota, arqueiros vindos de folhas de sprite. O boneco desenhado em camadas foi removido; ele está no histórico do git (`view/character.js` no commit `217e5ca`).
  - Arqueiros: folhas em `public/img/herois/<1|2|3>/` (pacote gratuito da Craftpix, licença em `sprit arrow/license.txt`), carregadas e desenhadas por `view/sprites.js` (`drawHero`). Quadros de 42x42 virados para a direita, pés na linha 41.
  - Poses (`heroPose` em `view/entities.js`): Idle, Walk, Hurt, Death (toca antes da lápide) e, na vez do jogador, o corpo Attack com o braço do arco por cima. A folha do braço sai do ângulo real (`armFor`: `4` para baixo, `3` reto, `2` diagonal, `1` para cima). O quadro do braço é 0 mirando, 1–2 carregando a força e 3 ao soltar.
  - O tiro normal é desenhado como flecha, com a pena na cor do time.
  - A armadura dá o bônus mas não é desenhada. Aura e rastro aparecem.
  - **Arcos novos** (categoria `bow` do `LOOK`, 1 clássico + 11 liberados do nível 2 ao 12): vêm dos ícones de `novos arcos/` (Icon1 a Icon6; o Icon5 só existe com efeito). Folhas **geradas por código** com `python3 tools/gerar_arco.py [ids]` (precisa do Pillow só para gerar) em `public/img/herois/<1|2|3>/arcos/<id>/`: apaga o arco laranja das folhas de braço `1`–`4` e desenha o novo no mesmo ângulo e na mesma mão, com a corda esticando nos quadros 1–2 e soltando no 3, mais o efeito (gotas, faíscas, espinhos, tentáculos, raios). Arcos com efeito (`fx` em `BOWS`) têm folhas com `FXN` = 12 linhas (uma por fase do efeito) e o jogo percorre as linhas em laço o tempo todo (`fxRow` em `view/sprites.js`, 15 fases/s; o número de linhas vem da altura da imagem), então o efeito anima parado, andando, mirando e carregando; Idle/Walk/Hurt/Death levam o arco de pé na mão. Cores, espessura e estilo de cada arco: tabela `BOWS` no script. Valem para os **três heróis** (`BOW_SHEETS` em `config.js`; herói fora da lista fica no clássico e sem bônus). As folhas de braço dos três têm o mesmo molde, então o script usa a Gata como máscara do que é arco/corda/contorno (no Capuz o braço também é branco); `python3 tools/gerar_arco.py --heroi 2 3 b6fx` gera só uma parte. Novo arco = entrada em `BOWS` + `VARIANTES`, rodar o script e registrar o id em `LOOK.bow` (config.js) e `LOOK_LEVEL["bow"]` (accounts.py; o servidor precisa reiniciar).
  - A pasta `sprit arrow/` guarda o pacote original e fica fora do git; o jogo usa só as cópias em `public/img/herois/`.
- **Times e medidas:**
  - Times: Sol (dourado) e Lua (lavanda). Cada time atira na sua cor.
  - Medidas do corpo a partir dos pés, em `config.js`: `BODY_Y` (centro e alvo dos tiros), `HIT_R`, `MUZZLE_Y` (cano) e `HEAD_Y`. A física, a IA, as caixas e a view usam essas constantes; mude por elas, não por números soltos.
- Cores ficam em `view/palette.js` (`UI`, `TEAMS`, `TC`), e os textos do HUD usam `txt()` e `panel()` de `view/screen.js`.

## Como testar

- No console do navegador há `window.jogo`:
  - `jogo.game`: estado da partida
  - `jogo.start('2p', {loadouts: [['fire','ice'], ['grenade']], looks: [...], balanced: false})`: inicia com equipamentos e visuais; um 3º argumento força o mapa, ex.: `jogo.start('cpu', {}, 'peak')`
  - `jogo.step()`: avança 1 frame
  - `jogo.render()`: desenha
  - `jogo.setXp(5000)`: nível 12 só nesta aba, sem salvar na conta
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
- **Contas reais:** o servidor roda na rede enquanto se trabalha, então há jogadores de verdade em `data/contas.db`. **Nunca apague o banco**: remova só as contas de teste pelo nome (`DELETE FROM users WHERE username_key='teste_...'`, e as sessões delas).
- **Git:** não commite direto na `main`. Crie uma branch e faça commit. **Não faça push automaticamente**: só dê push quando o usuário pedir. O merge na `main` também só quando o usuário pedir.
  - `.DS_Store` está no `.gitignore`.
  - Os commits terminam com a linha `Co-Authored-By` indicada pelo ambiente.
