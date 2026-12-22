# Fluxo · Pix por município

[Explorar o painel](https://yuyukiin.github.io/fluxo/) · [Abrir Santa Maria em novembro de 2026](https://yuyukiin.github.io/fluxo/?cidade=4316907&mes=202611&tipo=todos)

Quanto uma cidade recebeu via Pix no mês? Em novembro de 2026, Santa Maria (RS) recebeu **R$ 2.966.243.386,74** em 5.950.704 transações. Foi a sexta cidade do estado por valor recebido. Em relação a outubro, o valor cresceu 3,0% enquanto a quantidade caiu 1,7%.

O painel abre em Santa Maria. Clique no nome para procurar outro município por nome, UF ou código IBGE. O gráfico alterna entre valor, quantidade e ticket médio. O CSV traz as 13 competências do município e tipo de pessoa em tela, com separador de ponto e vírgula e vírgula decimal.

## Como interpretar

Um Pix de R$ 50 entre dois moradores da mesma cidade aparece como R$ 50 pagos e R$ 50 recebidos. Somar essas duas observações contaria a operação duas vezes. O painel conserva os dois lados separados.

- PF e PJ se aplicam à parte observada. Uma compra de pessoa física em uma loja pode aparecer como pagamento PF e recebimento PJ.
- A série do Banco Central cobre transações liquidadas no SPI. Os totais por município não identificam pares de origem e destino. Não é possível inferir renda ou quanto circulou apenas dentro da cidade.
- O ticket médio divide o valor pela quantidade de transações do mesmo lado e período. A variação mensal usa a competência imediatamente anterior.
- O mapa divide as 27 UFs em cinco grupos por posição no valor recebido, em ordem crescente. O ranking municipal é decrescente na UF, com desempate por código IBGE. Os registros sem município ficam separados em `totais.ND`.

## Reproduzir a carga

Na pasta `fluxo`, use Python 3.10 ou superior com a base de fusos horários disponível. A aplicação usa a biblioteca padrão e SQLite. A primeira carga depende da API pública do BCB.

```sh
python pipeline.py --ate 202611
python -m unittest -v
cd ..
python -m http.server 8080
```

Abra [localhost:8080/fluxo/](http://localhost:8080/fluxo/). A publicação é estática. Para atualizar manualmente, indique o último mês encerrado disponível em AAAAMM e use `--atualizar` para consultar também revisões de meses anteriores. Confira os testes e a diferença dos arquivos em `dados/` antes de publicar.

1. **Extração** — Uma chamada por mês ao recurso [TransacoesPixPorMunicipio](https://olinda.bcb.gov.br/olinda/servico/Pix_DadosAbertos/versao/v1/aplicacao#!/recursos/TransacoesPixPorMunicipio), com filtro explícito de competência. Cada resposta bruta é compactada e identificada pelo SHA-256 em `.cache/`. O cache e o banco ficam fora do Git.
2. **Validação** — O processo rejeita meses em andamento, paginação inesperada, duplicatas, valores negativos, frações de centavo e mudanças na cobertura. A janela publicada vai de novembro de 2025 a novembro de 2026. São 72.423 registros com município e 13 sem identificação. Uma mudança na malha exige revisar os limites de cobertura e os testes.
3. **Carga** — Uma transação SQLite substitui as competências pelo par mês e código IBGE. Se uma falhar, todas as substituições da janela são revertidas. A moeda entra como Decimal e é armazenada em centavos inteiros. A consulta SQL agrupa os valores por mês e UF.
4. **Entrega** — O navegador busca o índice, a malha e os dados da UF consultada. Os testes somam novamente as medidas dos municípios e conferem os totais estaduais. O processamento local permite servir o painel no GitHub Pages sem credenciais.

Em `dados/indice.json`, a ordem de `meses` define a posição das linhas mensais em cada série. Em `dados/RS.json` e nas demais UFs, a chave de `series` é o código IBGE. Cada linha contém, primeiro para PF e depois para PJ, quatro inteiros na ordem valor recebido em centavos, quantidade recebida, valor pago em centavos e quantidade paga.

## Fontes

- [Banco Central do Brasil, Estatísticas do Pix](https://dadosabertos.bcb.gov.br/dataset/pix). Dados consultados em 22/12/2026, sujeitos a revisão. A base derivada em `dados/` está disponível sob a [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
- [IBGE, API de Malhas](https://servicodados.ibge.gov.br/api/v3/malhas/paises/BR?intrarregiao=UF&formato=application/vnd.geo%2Bjson&qualidade=minima). Malha simplificada das UFs para visualização.
