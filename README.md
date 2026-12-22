# Yuri Alexander

[Portfólio](https://yuyukiin.github.io/) sobre migração de dados e ETL.

O site usa imagens de reserva quando aberto por arquivo local. Para ativar WebGL localmente, execute `python -m http.server 8080` na raiz e acesse `http://localhost:8080`.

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

## Publicação dos projetos

O [Sentinela](https://yuyukiin.github.io/sentinela/) é servido de `sentinela/`, cópia da pasta `web/` do [projeto](https://github.com/yuyukiin/sentinela). Ao alterar o Sentinela ou o editor, sincronize nesta página os arquivos da interface, inclusive fontes e ícones.

O [Garimpo](https://yuyukiin.github.io/garimpo/) tem um fluxo de Pages no [repositório próprio](https://github.com/yuyukiin/garimpo). A URL depende dessa publicação e não existe no servidor local do portfólio.

As prévias em `assets/projetos/` usam a proporção 16∶10. As quatro ferramentas públicas foram capturadas em 1200 × 750 pixels CSS com escala 1,5. A simulação do Schema Inspector abre pela imagem ou pelo botão do cartão.

## Fluxo

[Pix por município](https://yuyukiin.github.io/fluxo/) explora 13 meses de dados do Banco Central. O [pipeline em Python e SQLite](fluxo/) valida as competências, conserva valores em centavos e gera arquivos estáticos por UF. O painel inclui busca por município, mapa, ranking estadual e exportação em CSV.

## Exemplo de migração

[Quanto entrou no caixa?](https://yuyukiin.github.io/#migracao) usa seis linhas fictícias definidas em `migracao.js`. A primeira ocorrência válida de cada pedido entra no destino. O exemplo retém uma repetição idêntica e um pedido sem valor. A nota de R$ 280,00 libera esse último pedido. O total passa de R$ 1.720,00 para R$ 2.000,00. O CSV contém apenas os pedidos aprovados, com datas ISO e valores em centavos.
