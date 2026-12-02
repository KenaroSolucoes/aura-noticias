# aura-noticias

Notícias de comércio exterior para o portal do AuraComex. O arquivo `noticias.json` é atualizado automaticamente.

## Fotos das notícias
O `build.mjs` escolhe a foto (Pexels) pelo tema: lê título, resumo e categoria e casa com listas de palavras (porto, armazém, financeiro, documentos, mundo). Sem tema claro, usa foto neutra de globo/mapa. Para forçar uma foto, ponha `imagem: <id numérico da foto no Pexels>` no frontmatter. Se a foto não carregar, aparece a capa desenhada.
