# Duelo de Artilharia: arsenal, níveis e elementos

Dec 1, 2026 · @Matheus

O jogador equipa até 3 armas antes da partida, escolhidas entre 10 liberadas por nível. O tiro normal fica sempre disponível e não ocupa espaço. Cada arma tem munição limitada por partida. Fogo, gelo e raio aplicam debuffs e podem se combinar.

| Arma | Efeito | Munição |
| --- | --- | --- |
| Tiro triplo | 3 tiros em leque, dano menor | 2 |
| Tiro duplo | 2 tiros seguidos | 2 |
| Granada | Quica e explode depois de 3 s | 2 |
| Fogo | Queimadura: −6 de vida por turno, 3 turnos | 2 |
| Broca | Cava um túnel e explode lá dentro | 2 |
| Gelo | Congelado: metade do movimento e mira lenta, 2 turnos | 2 |
| Fragmentação | Explode e solta 5 bombinhas | 1 |
| Raio | Eletrificado: força oscila rápido e sem armas especiais, 1 turno | 2 |
| Teletransporte | Você aparece onde o tiro cair | 1 |
| Bomba grande | Explosão enorme | 1 |

## Liberação das armas por nível

O jogador começa com armas simples, e cada nível novo traz uma mecânica nova. O nível máximo é 12, quando a última arma é liberada.

| Nível | Arma liberada | Por que nessa posição |
| --- | --- | --- |
| 1 | Tiro triplo, Tiro duplo | Começa só com armas fáceis de entender |
| 2 | Granada, Fogo | Completa o inventário: a granada ensina o quique e o fogo é o primeiro elemento, com o debuff mais simples (dano por turno) |
| 4 | Broca | Ensina a usar o terreno |
| 5 | Gelo | Abre a primeira combinação (fogo com gelo) |
| 7 | Fragmentação | Dano em área, boa contra quem se esconde |
| 8 | Raio | Fecha o trio de elementos e libera todas as combinações |
| 10 | Teletransporte | Arma mais tática, muda o posicionamento |
| 12 | Bomba grande | Recompensa final |

## Progressão de XP

Cada nível pede mais XP que o anterior: 150 XP para o nível 2, e mais 50 a cada nível seguinte (200, 250, 300…). Uma partida dá, em média, 100 a 130 XP. Isso significa cerca de 1 a 2 partidas para o nível 2, umas 8 para o nível 5 e umas 40 para chegar ao 12.

| Fonte de XP | Valor |
| --- | --- |
| Jogar a partida | 20 |
| Dano causado ao inimigo | 0,5 por ponto (até 50) |
| Vitória | 50 |
| Derrubar o inimigo no mar | 25 |
| Fazer uma combinação de elementos | 10 cada |

## CPU por dificuldade

Cada dificuldade da CPU equivale a um nível de jogador: ela usa as armas desse nível e dá mais XP conforme fica mais difícil.

| Dificuldade | Nível das armas | Pontaria | XP ganho |
| --- | --- | --- | --- |
| Fácil | 1 | Erra bastante, ignora o vento | ×0,75 |
| Médio | 4 | Erra um pouco, considera metade do vento | ×1 |
| Difícil | 8 | Quase precisa | ×1,25 |
| Mestre | 12 | Precisa e usa combinações de propósito | ×1,5 |

Ideia extra: liberar cada dificuldade com o nível do jogador (Difícil no nível 5 e Mestre no 8, por exemplo).

No código que está no GitHub, a CPU ainda não tem dificuldades, só uma pontaria fixa. Se as 4 dificuldades existem numa versão que não foi enviada, ela precisa entrar no repositório antes da implementação.

## Combinações de elementos

A combinação acontece quando um elemento atinge alguém que já está com outro debuff.

| Já está… | É atingido por… | Combinação | Efeito |
| --- | --- | --- | --- |
| Congelado | Fogo | Derretimento | Remove o gelo e causa +12 de dano |
| Queimando | Gelo | Choque térmico | Apaga a queimadura, causa +8 de dano e congela por só 1 turno |
| Congelado | Raio | Estilhaçar | Quebra o gelo, causa +15 de dano e eletrifica |
| Queimando | Raio | Sobrecarga | A queimadura volta a durar 3 turnos e o eletrificado dura 2 |

Regras gerais:

- O mesmo elemento duas vezes renova a duração, mas não acumula.
- Cada combinação mostra o nome grande na tela ("ESTILHAÇAR!") e dá XP extra.
- O eletrificado dura só o turno da vítima, então quase nunca está ativo quando alguém atira de novo. Por isso ele não aparece como debuff de origem nas combinações.

Ideia opcional: elementos que interagem com o mapa. Fogo poderia queimar a grama e deixar chamas por 1 turno, e gelo caindo no mar poderia criar uma plataforma temporária.

## Personagem e visual

Pele, cabelo, armadura, capa, asas, aura e rastro são liberados por nível, e só a armadura dá bônus. O sprite atual (14×11 px, sem rosto nem roupa) precisa ser redesenhado, com cabeça, tronco e pernas visíveis (cerca de 16×16 px), para pele, cabelo e armadura aparecerem.

| Categoria | Opções | Bônus |
| --- | --- | --- |
| Pele | 6 tons naturais (livres desde o nível 1) e 3 de fantasia (verde, roxo, cinza) | Nenhum |
| Cabelo | Curto, espetado, moicano, rabo de cavalo, longo e elemental animado; cores naturais, vivas e elementais | Nenhum |
| Armadura | Couro, ferro, ouro, arcana e lendária | Sim, ver "Armaduras e bônus" |
| Capa | 1 opção, na cor do time | Nenhum |
| Asas | Penas, morcego e chamas | Nenhum |
| Aura | Simples, elemental (fogo, gelo, raio) e arco-íris | Nenhum |
| Rastro | Partículas ao andar | Nenhum |

A cor do time continua visível na barra de vida, na seta acima da cabeça e na capa, para o jogador saber de quem é o turno mesmo com roupas diferentes.

### Liberação por nível

Os níveis 3, 6, 9 e 11 não liberam arma, então trazem só visual. Todo nível tem uma novidade.

| Nível | Arma | Visual |
| --- | --- | --- |
| 1 | Tiro triplo, Tiro duplo | 6 tons de pele, cabelo curto e espetado, cores naturais |
| 2 | Granada, Fogo | Cabelo moicano e longo, cores vivas |
| 3 | Nenhuma | Armadura de couro |
| 4 | Broca | Capa, tons de pele de fantasia |
| 5 | Gelo | Armadura de ferro, aura simples |
| 6 | Nenhuma | Asas de penas |
| 7 | Fragmentação | Armadura de ouro |
| 8 | Raio | Aura elemental (fogo, gelo e raio) |
| 9 | Nenhuma | Asas de morcego, rabo de cavalo |
| 10 | Teletransporte | Armadura arcana, rastro de partículas |
| 11 | Nenhuma | Cabelo elemental animado |
| 12 | Bomba grande | Armadura lendária, asas de chamas, aura arco-íris |

### Visual da CPU

Cada dificuldade usa o visual liberado no nível dela, e o jogador reconhece o adversário só de olhar. Os nomes das dificuldades precisam seguir os que já existem no GitHub.

| Dificuldade | Nível | Visual |
| --- | --- | --- |
| Fácil | 1 | Roupa básica, sem armadura |
| Médio | 4 | Armadura de couro e capa |
| Difícil | 8 | Armadura de ouro, asas de penas, aura elemental |
| Mestre | 12 | Armadura lendária, asas de chamas, aura arco-íris |

## Armaduras e bônus

O jogador equipa uma armadura por vez, e cada uma serve a um estilo de jogo. O bônus máximo fica abaixo de uns 8%, então um nível 12 ganha pouco de um iniciante.

| Nível | Armadura | Bônus | Estilo |
| --- | --- | --- | --- |
| 3 | Couro | +5 de vida (105 no total) | Aguentar acertos |
| 5 | Ferro | −8% de dano de explosões | Enfrentar bombas grandes |
| 7 | Ouro | +15% de movimento por turno | Reposicionar-se |
| 10 | Arcana | Debuffs duram 1 turno a menos (mínimo 1) | Usar ou enfrentar elementos |
| 12 | Lendária | +8 de vida e −5% de dano | Equilibrado |

A Lendária não reduz a duração dos debuffs, para não dominar a Arcana.

Pontos para a implementação:

- **Barra de vida:** hoje ela é calculada sobre 100. Com a Couro (105), ela passa a usar a vida máxima de cada jogador.
- **CPU:** ela usa a armadura do visual da dificuldade, então a Mestre também tem o bônus da Lendária. Isso torna a dificuldade mais alta de verdade, não só mais bonita.
- **Tela de personagem:** uma aba nova ao lado do Arsenal, com a prévia do boneco. As opções bloqueadas mostram o cadeado e o nível necessário, e as armaduras mostram o bônus.

## Modo equilibrado

No modo 2 jogadores, um botão "Modo equilibrado" desliga os bônus de armadura na partida, e os visuais continuam. Assim, um amigo novo joga de igual para igual com quem já tem nível alto.

- Fica na tela de arsenal, antes de a partida começar, e vale para os dois jogadores ao mesmo tempo.
- Com o modo ligado, a vida máxima é 100, o movimento é 100% e nenhum dano ou debuff é alterado pela armadura.
- As armas continuam liberadas pelo nível de cada jogador. O modo só equaliza os bônus da armadura.
- A partida continua dando XP normalmente.
- Contra a CPU, o modo não aparece: a dificuldade já define o nível de armadura dela.

## Pontos em aberto

- [ ] Quais são os nomes das 4 dificuldades da CPU? Já tem no Git
- [ ] A versão com as dificuldades da CPU já está no GitHub? Sim
- [ ] As dificuldades serão liberadas pelo nível do jogador? Não
- [ ] Os elementos vão interagir com o mapa (grama queimada, plataforma de gelo)? Sim
- [ ] O sprite do personagem será redesenhado (cerca de 16×16 px) para mostrar cabeça, tronco e pernas?
- [ ] A tela de personagem deve avisar que os bônus da armadura estão desligados quando o Modo equilibrado estiver ativo?
