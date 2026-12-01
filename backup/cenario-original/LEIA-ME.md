# Backup: cenário original (desenhado no código)

Cópia do visual de fundo e de terreno anterior aos cenários em imagem (pacotes montanhas, naatureza e nuvens). Ele tinha:
- céu índigo estrelado com pôr do sol dourado, raios de luz e lua crescente
- falésias distantes na névoa, oceano ao fundo e nuvens fofas geradas pela semente
- vaga-lumes
- terreno com as cores fixas de `TC` (palette.js)
- reflexo do sol no mar

Estes arquivos **não são carregados** pelo jogo; o servidor só serve `public/`. O commit `217e5ca` também tem essa versão.

## Como voltar para ele

1. Copie `background.js`, `terrainView.js`, `sea.js` e `renderer.js` desta pasta para `public/js/view/`, substituindo os atuais. O `palette.js` é o mesmo de antes; só copie se ele tiver mudado.
2. O jogo deixa de usar `public/js/view/scenes.js` e `public/img/cenarios/`. Pode apagar os dois ou mantê-los para voltar depois.
3. Recarregue a página.

Os arquivos já incluem os heróis arqueiros: o `renderer.js` daqui chama `preloadHeroes()`. Se o `renderer.js` atual ganhar outras mudanças depois, junte-as em vez de só copiar por cima.
