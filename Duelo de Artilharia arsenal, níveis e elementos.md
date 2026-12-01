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

## Pontos em aberto

- [ ] Quais são os nomes das 4 dificuldades da CPU? Já tem no Git
- [ ] A versão com as dificuldades da CPU já está no GitHub? Sim
- [ ] As dificuldades serão liberadas pelo nível do jogador? Não
- [ ] Os elementos vão interagir com o mapa (grama queimada, plataforma de gelo)? Sim
