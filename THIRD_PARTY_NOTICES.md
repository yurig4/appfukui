# Dependências de terceiros

As bibliotecas de execução são mantidas como arquivos locais. Os hashes SHA-256 fixam exatamente os bytes auditados; qualquer atualização deve atualizar este documento e passar pelos testes e pela validação visual.

| Arquivo | Versão declarada | Licença | SHA-256 |
|---|---:|---|---|
| `lucide.min.js` | 1.16.0 | ISC | `82a83a2ffe91c253267e8fa4723df599911baf26f8aad22b39014bf4715f0301` |
| `jquery.min.js` | 3.7.1 | MIT | `7aa6b0e08f48a0f95d8df7ea89e4cbfe1ef3d1e8c0f7373f7f25edfb4e4a325e` |
| `3Dmol-min.js` | não declarada no artefato | BSD-3-Clause (projeto 3Dmol.js) | `92e7d46e0299cdc55ded2337b2f8ccb3a2ce1b50dd3344b885b081f9aac77024` |
| `tailwindcss` | 3.4.17, somente build | MIT | fixada em `package-lock.json` |

## Observações

- `app.css` é gerado localmente por `npm run build:css`; o navegador não consulta o CDN do Tailwind.
- A versão do arquivo 3Dmol atual não aparece em seu cabeçalho minificado. O hash é a identificação reprodutível deste artefato; substituir por uma distribuição com versão/proveniência explícitas é uma tarefa futura.
- Google Fonts continua opcional e externo. Se indisponível, a interface usa fontes de sistema; nenhum output ORCA é enviado ao Google Fonts.
