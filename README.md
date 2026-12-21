# Yuri Alexander

[Portfólio](https://yuyukiin.github.io/) sobre migração de dados e ETL.

O site é estático e usa imagens estáticas quando aberto por arquivo local. Para ativar WebGL localmente, execute `python -m http.server 8080` na raiz e acesse `http://localhost:8080`.

- `index.html` contém o conteúdo e a estrutura da demonstração.
- `estilo.css` define tipografia, layout, adaptação para celular e imagens de reserva.
- `orbita.js` desenha os oito planetas do Sistema Solar com WebGL e GLSL. A cena pode ser pausada e respeita a preferência por movimento reduzido.
- `interface.js` controla o menu, a síntese de áudio opcional e uma simulação didática com um esquema fictício. Ela compara o nome e o tipo de duas colunas, sem acessar o motor do Schema Inspector.
- `assets/` inclui as imagens geradas pelo shader e as fontes Space Grotesk, DM Sans e DM Mono com suas licenças OFL.

Sem etapa de build ou dependências externas em tempo de execução.

## Créditos da cena

Os [mapas do Solar System Scope](https://www.solarsystemscope.com/textures/) são distribuídos sob [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Foram redimensionados, convertidos para WebP e ajustados em cor e contraste no shader. Cada planeta define a cor dos destaques do site e da iluminação da cena. A Terra usa camadas de superfície e nuvens. As imagens estáticas reproduzem a renderização do shader.

Os tamanhos, as posições, as luas, os anéis e as velocidades são escolhas visuais. O seletor segue a ordem dos planetas a partir do Sol e começa em Saturno.

## Editor de PDF

`editor-pdf/` publica o [Editor de PDF](https://yuyukiin.github.io/editor-pdf/). O código-fonte fica no repositório próprio `yuyukiin/editor-pdf`; esta pasta é a cópia servida pelo Pages, com PDF.js e pdf-lib em `editor-pdf/vendor/` e as fontes em `editor-pdf/assets/`.
