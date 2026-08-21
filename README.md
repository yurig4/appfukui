# AppFukui

Aplicação estática para extrair cargas atômicas de Hirshfeld de três outputs do ORCA 6, calcular índices de Fukui condensados por diferenças finitas e representar os resultados em modelos moleculares 3D.

O projeto prioriza transparência: a tabela e os arquivos exportados contêm os valores científicos brutos. A normalização e a paleta afetam somente as cores do visualizador.

## Fluxo vertical N / N−1 / N+1

São necessários três cálculos correspondentes ao mesmo sistema e à mesma ordem de átomos:

- neutro ou estado de referência, com N elétrons;
- cátion, com N−1 elétrons;
- ânion, com N+1 elétrons.

O aplicativo implementa **exclusivamente o protocolo vertical**: primeiro se define a geometria do estado N; em seguida, N−1 e N+1 são calculados como single points nessa mesma geometria, sem otimização das espécies carregadas. Isso corresponde à diferença finita da densidade/população em potencial externo fixo da definição conceitual da função de Fukui (referência 1). Método eletrônico, base, modelo de solvente e demais aproximações relevantes devem permanecer consistentes, enquanto carga e multiplicidade devem representar corretamente cada estado.

Para impedir a mistura entre resposta eletrônica e reorganização nuclear, cada coordenada cartesiana do cátion e do ânion deve diferir da coordenada correspondente do neutro em no máximo `0,001 Å`. Diferenças maiores bloqueiam o cálculo. Essa tolerância acomoda arredondamento textual; ela não autoriza uma geometria relaxada.

Cada output deve terminar normalmente e conter coordenadas cartesianas em ångström e um bloco `HIRSHFELD ANALYSIS`. Para sistemas de camada aberta, escolha cargas, multiplicidades e tratamento eletrônico apropriados; o aplicativo lê `HFTyp` e multiplicidade como metadados, mas calcula os índices exclusivamente com a coluna `CHARGE`. A coluna `SPIN` não entra nas equações e não gera aviso na interface.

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

1. Abra `index.html` em um navegador moderno. O CSS, parser e visualização molecular são locais; somente as fontes tipográficas opcionais são externas.
2. Selecione, nos campos corretos, os outputs do neutro, cátion e ânion.
3. Confira avisos sobre múltiplos blocos, camada aberta, soma de cargas e geometria.
4. Clique em **Calcular Reatividade Fukui**.
5. Use a tabela/CSV para os valores brutos. Use as cores apenas como auxílio visual.

Os conteúdos dos três outputs selecionados são lidos e processados no navegador. O aplicativo não os envia a um servidor. As fontes Google opcionais são a única requisição externa da página principal.

Para executar os testes, use Node.js 18 ou superior:

```bash
npm install
npm run build:css
npm test
```

`app.css` já é versionado no repositório; reconstruí-lo só é necessário após alterar classes ou configuração do Tailwind.

## Metodologia do parser

O parser:

- exige `ORCA TERMINATED NORMALLY`;
- localiza todos os blocos de geometria e Hirshfeld;
- usa o último bloco Hirshfeld com dados e a geometria cartesiana imediatamente anterior;
- exige índices contíguos a partir de zero e uma carga para cada átomo;
- compara o elemento de cada linha Hirshfeld com o elemento da geometria;
- valida número, ordem e elementos entre os três outputs;
- valida as cargas moleculares N/N−1/N+1 quando elas podem ser extraídas;
- emite avisos para múltiplas geometrias/blocos e discrepância da soma Hirshfeld; incompatibilidade geométrica vertical é um erro bloqueante.

No protocolo vertical, a geometria não é apenas comparada por distâncias internas: as coordenadas cartesianas correspondentes devem coincidir dentro de `0,001 Å`. Uma simples translação ou rotação de um dos arquivos também é rejeitada, pois os três outputs devem ter sido produzidos a partir do mesmo bloco geométrico.

O RMS das diferenças de distâncias interatômicas continua sendo calculado para diagnóstico, mas não substitui a validação cartesiana estrita do protocolo vertical.

## Normalizações de cor

Seja `f` o índice bruto e `t` a coordenada usada somente pela paleta:

- **[0 a Max]**: `t = clamp(f / max(f), 0, 1)` quando o máximo é positivo. Valores negativos compartilham a cor inferior, mas permanecem brutos na tabela.
- **[Min a Max]**: `t = (f − min(f)) / (max(f) − min(f))`. Se todos os valores forem iguais, usa `t = 0,5`. Realça diferenças internas, mas as cores não são comparáveis entre conjuntos com limites distintos.
- **[0 a 1]**: `t = clamp(f, 0, 1)`. Valores fora do intervalo saturam visualmente.

Em todos os casos, `f` não é modificado. Cor e `t` não devem ser citados como índice de Fukui.

## Limitações

- O aplicativo implementa apenas cargas Hirshfeld impressas pelo ORCA 6; não recalcula densidades.
- A confiabilidade depende de os três cálculos representarem estados eletrônicos comparáveis, com método, base, solvente, aproximações e protocolo geométrico adequados.
- Geometrias relaxadas de N−1 ou N+1 não são aceitas. Estudos adiabáticos exigem outra metodologia e estão fora do escopo deste aplicativo.
- A comparação por ordem e elemento não prova identidade química em sistemas com átomos equivalentes permutados. Revise manualmente os outputs e a conectividade.
- A tolerância cartesiana de `0,001 Å` verifica reutilização prática das coordenadas, mas não garante que os inputs tenham método eletrônico, base, solvente ou estado de spin equivalentes. A tolerância da soma de carga é apenas diagnóstica.
- Resultados dependem do método de população atômica escolhido. Valores obtidos com Hirshfeld não devem ser tratados como independentes do esquema de partição nem comparados indiscriminadamente com Mulliken, Löwdin, NPA ou outros modelos.
- O parser foi projetado para o formato textual documentado do ORCA 6. Variantes de módulos especializados, cálculos compostos ou mudanças futuras de formato podem exigir validação adicional.

## Dependências e licença

- Tailwind CSS `3.4.17` é uma dependência de build fixada no `package-lock.json`; o navegador usa `app.css` local.
- As versões, licenças e hashes das bibliotecas vendorizadas estão em `THIRD_PARTY_NOTICES.md`.
- O código do AppFukui é distribuído sob a licença MIT (`LICENSE`). As bibliotecas de terceiros mantêm suas próprias licenças.

## Referências

1. Parr, R. G.; Yang, W. “Density functional approach to the frontier-electron theory of chemical reactivity.” *J. Am. Chem. Soc.* **1984**, *106*, 4049–4050. <https://doi.org/10.1021/ja00326a036>.
2. Yang, W.; Mortier, W. J. “The use of global and local molecular parameters for the analysis of the gas-phase basicity of amines.” *J. Am. Chem. Soc.* **1986**, *108*, 5708–5711. <https://doi.org/10.1021/ja00279a008>.
3. Hirshfeld, F. L. “Bonded-atom fragments for describing molecular charge densities.” *Theor. Chim. Acta* **1977**, *44*, 129–138. <https://doi.org/10.1007/BF00549096>.
4. FACCTs. ORCA 6.0 Manual, seção “Hirshfeld Charges”. <https://www.faccts.de/docs/orca/6.0/manual/contents/detailed/population.html#hirshfeld-charges>.

As referências 1–2 fundamentam a função de Fukui e sua condensação por diferenças de populações/cargas; a referência 3 fundamenta a partição Hirshfeld; a referência 4 documenta a definição e o formato emitido pelo ORCA 6.

## Estado do projeto

Esta é uma ferramenta exploratória em preparação para publicação. Antes de usar resultados em pesquisa, valide no manual do ORCA e na literatura o método eletrônico, o esquema de população, as cargas/multiplicidades e a adequação do protocolo vertical ao problema estudado.
