// Barramento de eventos: o model avisa o que aconteceu (explosão, queda no mar, fim de turno...)
// e quem se interessa reage — a view cria efeitos visuais, a rede envia mensagens.
// Assim as regras do jogo não dependem de desenho nem de rede.
const handlers = {};

export function on(type, fn) {
  (handlers[type] ??= []).push(fn);
}

export function emit(type, data) {
  for (const fn of handlers[type] || []) fn(data);
}
