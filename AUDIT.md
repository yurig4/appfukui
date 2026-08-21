# Auditoria técnica e científica

Data: 2026-08-21
Escopo: `index.html`, parser e cálculo principal do AppFukui. `extrator.html` é uma ferramenta ORCA genérica separada e não participa do fluxo N/N−1/N+1.

## Achados anteriores às correções

| Severidade | Classificação | Problema | Impacto |
|---|---|---|---|
| Crítica | parser/ORCA, científico, risco público | Última geometria e último Hirshfeld eram escolhidos independentemente. | Cargas podiam ser associadas a outra etapa/geometria de um output com vários blocos. |
| Crítica | lógico, científico, risco público | Carga ausente era substituída por zero via `valor || 0`. | Output incompleto podia gerar índices plausíveis e falsos sem erro. |
| Crítica | parser/ORCA, risco público | Não havia exigência de `ORCA TERMINATED NORMALLY`. | Cálculos interrompidos/incompletos eram aceitos. |
| Alta | parser/ORCA, científico | Não se validavam contiguidade dos índices, número de cargas e elemento de cada linha Hirshfeld. | Associação átomo–carga insegura e possibilidade de deslocamento silencioso. |
| Alta | científico, lógico | Apenas número e elemento das geometrias eram comparados; não se verificava a atribuição N/N−1/N+1. | Arquivos trocados ou estados de carga errados podiam inverter `f+` e `f−`. |
| Alta | científico, risco público | Não havia triagem de incompatibilidade geométrica. | Moléculas diferentes ou estruturas muito reorganizadas podiam ser comparadas sem aviso. |
| Alta | UX, científico | A interface chamava valores negativos de “termos negativos não físicos”. | Afirmação forte e incorreta; poderia induzir descarte de informação científica. |
| Alta | UX, científico | Cor/normalização eram descritas como reatividade e “índice diretamente como percentagem”. | Usuário podia confundir coordenada visual, cor e índice bruto. |
| Média | parser/ORCA | Múltiplas geometrias/blocos e camada aberta não eram comunicados. | Faltava rastreabilidade sobre qual dado foi usado e sobre spin. |
| Média | científico | A redação dizia que Hirshfeld era “amplamente recomendado” sem qualificação. | Exagerava a independência dos resultados em relação ao esquema de população. |
| Média | lógico, UX | Faixa Min=Max na normalização relativa resultava implicitamente na cor intermediária por estado inicial, sem regra documentada. | Comportamento pouco transparente e difícil de testar. |
| Média | documentação, risco público | Não havia README, metodologia, limitações, instruções ou testes. | Uso público sem contrato metodológico nem regressão verificável. |
| Baixa | documentação, segurança operacional | A afirmação de processamento local não distinguia outputs locais de recursos externos de estilo/fontes. | Podia sugerir funcionamento completamente offline, embora Tailwind e fontes usem CDN. |

## Decisões científicas conservadoras

- As equações existentes foram mantidas porque são consistentes com cargas atômicas `q = Z − população`: `f+ = q(N) − q(N+1)`, `f− = q(N−1) − q(N)` e `f0 = (f+ + f−)/2`.
- Valores negativos permanecem nos cálculos, tabela e exportações. Somente a opção visual `[0 a Max]` os satura na cor inferior.
- O programa não decide entre protocolo vertical (geometria fixa) e adiabático/relaxado. Diferenças geométricas grandes produzem aviso, e a escolha deve ser justificada pelo pesquisador.
- A soma das cargas e o RMS de distâncias são diagnósticos. Eles não substituem inspeção do input, do estado eletrônico, da conectividade e da convergência.

## Pontos que exigem validação bibliográfica futura

- Definir e citar o protocolo recomendado para geometrias verticais versus relaxadas conforme a finalidade química.
- Validar na literatura um limiar geométrico apropriado; 0,35 Å é apenas triagem conservadora.
- Ampliar fixtures com outputs reais de ORCA 6 para diferentes métodos, ECPs, cálculos compostos e módulos que possam repetir análises populacionais.
- Citar estudos que discutam índices de Fukui negativos e a dependência do esquema de população.
