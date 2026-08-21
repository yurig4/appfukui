# AppFukui

Aplicação estática para extrair cargas atômicas de Hirshfeld de três outputs do ORCA 6, calcular índices de Fukui condensados por diferenças finitas e representar os resultados em modelos moleculares 3D.

O projeto prioriza transparência: a tabela e os arquivos exportados contêm os valores científicos brutos. A normalização e a paleta afetam somente as cores do visualizador.

## Fluxo N / N−1 / N+1

São necessários três cálculos correspondentes ao mesmo sistema e à mesma ordem de átomos:

- neutro ou estado de referência, com N elétrons;
- cátion, com N−1 elétrons;
- ânion, com N+1 elétrons.

Cada output deve terminar normalmente e conter coordenadas cartesianas em ångström e um bloco `HIRSHFELD ANALYSIS`. Para sistemas de camada aberta, escolha cargas, multiplicidades e tratamento eletrônico apropriados; o aplicativo lê a coluna `CHARGE`, registra a presença de spin/unrestricted e não usa a coluna `SPIN` nas equações.

## Equações e convenção de sinais

Para a carga atômica Hirshfeld `q`, tal como impressa pelo ORCA:

```text
f+ = q(N) − q(N+1)
f− = q(N−1) − q(N)
f0 = (f+ + f−) / 2
```

O ORCA define a carga Hirshfeld como carga nuclear menos população eletrônica. Assim, o ganho de população eletrônica tende a diminuir `q`; as diferenças acima convertem diferenças de cargas em diferenças de população.

Valores negativos não são descartados nem classificados automaticamente como não físicos. Eles podem resultar de redistribuição eletrônica, relaxação, diferenças geométricas, aproximação de diferenças finitas ou do próprio esquema de partição. Sua interpretação exige contexto químico e metodológico.

## Como usar

1. Abra `index.html` em um navegador moderno. Uma conexão é necessária para carregar Tailwind CSS e as fontes; o parser e a visualização molecular são locais.
2. Selecione, nos campos corretos, os outputs do neutro, cátion e ânion.
3. Confira avisos sobre múltiplos blocos, camada aberta, soma de cargas e geometria.
4. Clique em **Calcular Reatividade Fukui**.
5. Use a tabela/CSV para os valores brutos. Use as cores apenas como auxílio visual.

Os conteúdos dos três outputs selecionados são lidos e processados no navegador. O aplicativo não os envia a um servidor. Recursos de estilo e fontes ainda são requisitados de CDNs.

Para executar os testes, use Node.js 18 ou superior:

```bash
npm test
```

## Metodologia do parser

O parser:

- exige `ORCA TERMINATED NORMALLY`;
- localiza todos os blocos de geometria e Hirshfeld;
- usa o último bloco Hirshfeld com dados e a geometria cartesiana imediatamente anterior;
- exige índices contíguos a partir de zero e uma carga para cada átomo;
- compara o elemento de cada linha Hirshfeld com o elemento da geometria;
- valida número, ordem e elementos entre os três outputs;
- valida as cargas moleculares N/N−1/N+1 quando elas podem ser extraídas;
- emite avisos para múltiplas geometrias/blocos, camada aberta, discrepância da soma Hirshfeld e mudanças geométricas relevantes.

A compatibilidade geométrica entre espécies é avaliada por um RMS das diferenças de todas as distâncias interatômicas, invariável a rotação e translação. O limiar atual de 0,35 Å é uma triagem conservadora, não um critério universal de validade química.

## Normalizações de cor

Seja `f` o índice bruto e `t` a coordenada usada somente pela paleta:

- **[0 a Max]**: `t = clamp(f / max(f), 0, 1)` quando o máximo é positivo. Valores negativos compartilham a cor inferior, mas permanecem brutos na tabela.
- **[Min a Max]**: `t = (f − min(f)) / (max(f) − min(f))`. Se todos os valores forem iguais, usa `t = 0,5`. Realça diferenças internas, mas as cores não são comparáveis entre conjuntos com limites distintos.
- **[0 a 1]**: `t = clamp(f, 0, 1)`. Valores fora do intervalo saturam visualmente.

Em todos os casos, `f` não é modificado. Cor e `t` não devem ser citados como índice de Fukui.

## Limitações

- O aplicativo implementa apenas cargas Hirshfeld impressas pelo ORCA 6; não recalcula densidades.
- A confiabilidade depende de os três cálculos representarem estados eletrônicos comparáveis, com método, base, solvente, aproximações e protocolo geométrico adequados.
- Geometrias relaxadas de N, N−1 e N+1 podem representar funções de Fukui adiabáticas ou introduzir reorganização estrutural; cálculos na geometria fixa do estado de referência representam outra escolha metodológica. O aplicativo alerta sobre grandes diferenças, mas não decide qual protocolo é correto.
- A comparação por ordem e elemento não prova identidade química em sistemas com átomos equivalentes permutados. Revise manualmente os outputs e a conectividade.
- O limiar geométrico e a tolerância de soma de carga são diagnósticos, não garantias científicas.
- Resultados dependem do método de população atômica escolhido. Valores obtidos com Hirshfeld não devem ser tratados como independentes do esquema de partição nem comparados indiscriminadamente com Mulliken, Löwdin, NPA ou outros modelos.
- O parser foi projetado para o formato textual documentado do ORCA 6. Variantes de módulos especializados, cálculos compostos ou mudanças futuras de formato podem exigir validação adicional.

## Referências

- ORCA 6.0 Manual, seção “Hirshfeld Charges”: <https://www.faccts.de/docs/orca/6.0/manual/contents/detailed/population.html#hirshfeld-charges>
- Referências fundamentais e estudos de validação dos índices de Fukui condensados: **a adicionar antes da versão 0.1**.

## Estado do projeto

Esta é uma ferramenta exploratória em preparação para publicação. Antes de usar resultados em pesquisa, valide o protocolo no manual do ORCA e na literatura pertinente ao método eletrônico, esquema de população e definição (vertical/adiabática) adotada.
