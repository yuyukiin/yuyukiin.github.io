# Yuri Alexander

[Portfólio](https://yuyukiin.github.io/) sobre migração de dados e ETL.

O site é estático e abre direto pelo `index.html`. Para servir localmente, execute `python -m http.server 8080` na raiz e acesse `http://localhost:8080`.

- `index.html` contém o conteúdo e a estrutura da demonstração.
- `estilo.css` define tipografia, layout, adaptação para celular e imagens de reserva.
- `orbita.js` desenha os três planetas com WebGL e GLSL. A cena pode ser pausada e respeita a preferência por movimento reduzido.
- `interface.js` controla o menu, a síntese de áudio opcional e uma simulação didática com um esquema fictício. Ela compara o nome e o tipo de duas colunas, sem acessar o motor do Schema Inspector.
- `assets/` inclui as imagens geradas pelo shader e as fontes Space Grotesk, DM Sans e DM Mono com suas licenças OFL.

Sem etapa de build ou dependências externas em tempo de execução.
