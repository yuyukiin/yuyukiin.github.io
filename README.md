# Yuri Alexander · Portfólio de dados

[Ver o portfólio](https://yuyukiin.github.io/) · [Perfil no GitHub](https://github.com/yuyukiin) · [LinkedIn](https://www.linkedin.com/in/yuyu-alexander/)

Este repositório reúne meu portfólio e o [Fluxo](fluxo/), um painel do Pix por município. A página inicial usa os dados do painel para mostrar a evolução mensal dos recebimentos em Santa Maria (RS).

## Onde encontrar cada projeto

| Projeto | O que está disponível | Código |
| --- | --- | --- |
| [Fluxo](https://yuyukiin.github.io/fluxo/) | Coleta, validação e visualização de 13 meses de dados do Banco Central | [Pipeline](fluxo/pipeline.py) · [Testes](fluxo/test_pipeline.py) · [Metodologia](fluxo/) |
| [Schema Inspector](https://yuyukiin.github.io/#demo) | Simulação didática do TCC com tabelas fictícias. Compara nomes e tipos de colunas sem acessar um banco | [Simulação](interface.js) |
| [Sentinela](https://yuyukiin.github.io/sentinela/) | Relatório de exposição de dados em sites autorizados | [Repositório](https://github.com/yuyukiin/sentinela) |
| [Garimpo](https://yuyukiin.github.io/garimpo/) | Seleção e catálogo de mídias de uma página | [Repositório](https://github.com/yuyukiin/garimpo) |
| [Editor de PDF](https://yuyukiin.github.io/editor-pdf/) | Edição local de texto em PDF | [Repositório](https://github.com/yuyukiin/editor-pdf) |

## Executar localmente

Na raiz do repositório, execute os comandos abaixo. Os dados do painel já estão incluídos.

```sh
python -m unittest discover -s fluxo -v
python -m http.server 8080 --bind 127.0.0.1
```

Abra [localhost:8080](http://localhost:8080/). A página inicial é estática e não exige compilação. O Garimpo tem publicação própria no GitHub Pages. As pastas `sentinela/` e `editor-pdf/` são cópias das interfaces dos respectivos projetos.

## Como funciona a página inicial

- [index.html](index.html) contém o conteúdo, a navegação e as prévias dos projetos. [estilo.css](estilo.css) adapta o layout para teclado, celular e telas grandes.
- [destaque.js](destaque.js) lê a série do município 4316907 no [recorte de Santa Maria](fluxo/dados/santa-maria.json) gerado pelo mesmo pipeline. O valor e a quantidade recebidos somam PF e PJ somente do lado recebedor. O ticket médio divide o primeiro pela segunda. A variação compara meses consecutivos.
- [interface.js](interface.js) controla o menu, os filtros, a demonstração do TCC e o áudio opcional gerado no navegador.
- [orbita.js](orbita.js) renderiza os oito planetas em WebGL e GLSL. A cena começa em Saturno, respeita a preferência por movimento reduzido e usa imagens estáticas quando o WebGL está indisponível.

## Fontes e créditos

Os dados são do [Banco Central do Brasil](https://dadosabertos.bcb.gov.br/dataset/pix), sob [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). A [documentação do Fluxo](fluxo/) explica como atualizar a série e conferir os totais.

As texturas do [Solar System Scope](https://www.solarsystemscope.com/textures/) foram redimensionadas, convertidas para WebP e ajustadas no shader sob [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Tamanhos, distâncias, luas e velocidades são escolhas visuais. As fontes Space Grotesk, DM Sans e DM Mono estão em [assets/](assets/) com suas licenças OFL.
