# 06 — Modelo de dados

Esboço do modelo relacional para a **versão simulada**. Convenções e nomes seguem
`../project-structure/ESTRUTURA.md` (tabelas em português, `snake_case`).

> ⚠️ Este é o ponto de partida para o Daniel refinar. Estado: 🟡 em revisão.

## Convenções

- Nomes de tabelas e colunas em **português**, `snake_case`, no singular.
- Chaves primárias: `id` INT AUTO_INCREMENT.
- Chaves estrangeiras: `<tabela>_id`.
- Datas: `DATE` (dia) ou `DATETIME` (data + hora). Nos ecrãs, datas em `AAAA-MM-DD`.
- Dinheiro: `DECIMAL(12,2)` — **nunca** `FLOAT`/`DOUBLE`.
- Texto curto `VARCHAR(n)`; texto longo `TEXT`.
- Estados/enumerações: `VARCHAR` com lista de valores documentada (ou `ENUM`).
- Toda tabela com `criado_em DATETIME DEFAULT CURRENT_TIMESTAMP`.

## Diagrama (visão geral)

```
utilizador 1───N transacao N───1 categoria
utilizador 1───N categoria           (categoria.utilizador_id NULL = predefinida)
utilizador 1───N orcamento N───1 categoria
utilizador 1───N meta                 (meta pessoal)
grupo      1───N meta                 (meta partilhada)
meta       1───N contribuicao N───1 utilizador
utilizador 1───N membro_grupo N───1 grupo
grupo      1───N convite
grupo      N───1 utilizador            (responsavel_id)
utilizador 1───N notificacao
utilizador 1───1 preferencia_notificacao
```

## Tabelas

### `utilizador` — a Conta Individual
| Coluna | Tipo | Nulo | Descrição |
|---|---|---|---|
| `id` | INT PK | não | |
| `nome` | VARCHAR(120) | não | Nome completo. |
| `username` | VARCHAR(20) | não | Único; guardado **sem** `@` (o `@` é só apresentação). |
| `email` | VARCHAR(160) | não | Único. |
| `password_hash` | VARCHAR(255) | não | Hash (bcrypt). |
| `tipo_conta` | VARCHAR(20) | não | `pessoal` \| `empresarial`. |
| `moeda` | CHAR(3) | não | Predefinição `EUR`. |
| `idioma` | VARCHAR(5) | não | Predefinição `pt-PT`. |
| `tema` | VARCHAR(10) | não | `light` \| `dark`. |
| `criado_em` | DATETIME | não | |

### `categoria` — organização das transações
| Coluna | Tipo | Nulo | Descrição |
|---|---|---|---|
| `id` | INT PK | não | |
| `utilizador_id` | INT FK | **sim** | NULL = predefinida (de todos). |
| `nome` | VARCHAR(60) | não | Ex.: Supermercado, Transportes. |
| `tipo` | VARCHAR(10) | não | `rendimento` \| `despesa`. |
| `criado_em` | DATETIME | não | |

### `transacao` — cada movimento de dinheiro
| Coluna | Tipo | Nulo | Descrição |
|---|---|---|---|
| `id` | INT PK | não | |
| `utilizador_id` | INT FK | não | Dono da transação. |
| `grupo_id` | INT FK | sim | Preenchido se for despesa partilhada. |
| `categoria_id` | INT FK | sim | |
| `tipo` | VARCHAR(10) | não | `rendimento` \| `despesa`. |
| `valor` | DECIMAL(12,2) | não | > 0. |
| `data` | DATE | não | |
| `descricao` | VARCHAR(200) | sim | |
| `fixo` | BOOLEAN | não | Predefinição falso. |
| `periodicidade` | VARCHAR(20) | sim | `mensal` \| `semanal` \| `anual` (só se `fixo`). |
| `criado_em` | DATETIME | não | |

### `orcamento` — limite de gasto
| Coluna | Tipo | Nulo | Descrição |
|---|---|---|---|
| `id` | INT PK | não | |
| `utilizador_id` | INT FK | não | |
| `categoria_id` | INT FK | sim | NULL = orçamento global do mês. |
| `mes` | DATE | não | 1.º dia do mês de referência. |
| `limite` | DECIMAL(12,2) | não | |

### `meta` — objetivo financeiro (pessoal ou partilhado)
| Coluna | Tipo | Nulo | Descrição |
|---|---|---|---|
| `id` | INT PK | não | |
| `utilizador_id` | INT FK | sim | Preenchido se for **pessoal**. |
| `grupo_id` | INT FK | sim | Preenchido se for **partilhada**. |
| `nome` | VARCHAR(120) | não | Ex.: "Férias de verão". |
| `valor_alvo` | DECIMAL(12,2) | não | |
| `valor_acumulado` | DECIMAL(12,2) | não | Predefinição 0. |
| `prazo` | DATE | sim | |
| `criado_em` | DATETIME | não | |

> Regra de integridade: exatamente **um** de `utilizador_id` / `grupo_id` preenchido.

### `contribuicao` — entrega de dinheiro numa meta partilhada
| Coluna | Tipo | Nulo | Descrição |
|---|---|---|---|
| `id` | INT PK | não | |
| `meta_id` | INT FK | não | |
| `utilizador_id` | INT FK | não | Quem contribuiu. |
| `valor` | DECIMAL(12,2) | não | |
| `data` | DATE | não | |

### `grupo` — o espaço partilhado ("Em conjunto")
| Coluna | Tipo | Nulo | Descrição |
|---|---|---|---|
| `id` | INT PK | não | |
| `nome` | VARCHAR(80) | não | |
| `tipo` | VARCHAR(20) | não | `dividir` \| `caixa`. |
| `responsavel_id` | INT FK | não | Utilizador responsável. |
| `quota` | DECIMAL(12,2) | sim | Só se `caixa`: valor da quota mensal. |
| `modo_divisao` | VARCHAR(20) | não | `iguais` \| `fixo`. |
| `criado_em` | DATETIME | não | |

### `membro_grupo` — ligação utilizador ↔ grupo (M:N)
| Coluna | Tipo | Nulo | Descrição |
|---|---|---|---|
| `id` | INT PK | não | |
| `grupo_id` | INT FK | não | |
| `utilizador_id` | INT FK | não | |
| `papel` | VARCHAR(20) | não | `responsavel` \| `membro`. |
| `entrou_em` | DATETIME | não | |
| UNIQUE | (`grupo_id`, `utilizador_id`) | | |

### `regra_membro` — regra de divisão por membro (valores fixos / %)
| Coluna | Tipo | Nulo | Descrição |
|---|---|---|---|
| `id` | INT PK | não | |
| `membro_grupo_id` | INT FK | não | |
| `unidade` | VARCHAR(3) | não | `eur` \| `pct`. |
| `valor` | DECIMAL(12,2) | não | Valor fixo ou percentagem. |

### `despesa_parte` — entre quem se divide uma despesa
| Coluna | Tipo | Nulo | Descrição |
|---|---|---|---|
| `id` | INT PK | não | |
| `transacao_id` | INT FK | não | A despesa do grupo. |
| `membro_grupo_id` | INT FK | não | Membro incluído na divisão. |

### `acerto` — transferência de regularização
| Coluna | Tipo | Nulo | Descrição |
|---|---|---|---|
| `id` | INT PK | não | |
| `grupo_id` | INT FK | não | |
| `de_id` | INT FK | não | Membro que paga (`utilizador_id`). |
| `para_id` | INT FK | não | Membro que recebe. |
| `valor` | DECIMAL(12,2) | não | |
| `data` | DATE | não | |

### `convite` — entrada num grupo
| Coluna | Tipo | Nulo | Descrição |
|---|---|---|---|
| `id` | INT PK | não | |
| `grupo_id` | INT FK | não | |
| `convidador_id` | INT FK | não | Quem convida. |
| `convidado_id` | INT FK | sim | Utilizador convidado (se já existe). |
| `convidado_email` | VARCHAR(160) | sim | Alternativa por e-mail. |
| `estado` | VARCHAR(20) | não | `pendente` \| `aceite` \| `recusado`. |
| `criado_em` | DATETIME | não | |

### `notificacao` — cada aviso enviado
| Coluna | Tipo | Nulo | Descrição |
|---|---|---|---|
| `id` | INT PK | não | |
| `utilizador_id` | INT FK | não | Destinatário. |
| `tipo` | VARCHAR(40) | não | Ex.: `orcamento`, `meta_risco`, `grupo_atividade`. |
| `mensagem` | VARCHAR(255) | não | |
| `lida` | BOOLEAN | não | Predefinição falso. |
| `criado_em` | DATETIME | não | |

### `preferencia_notificacao` — o que cada um quer receber
| Coluna | Tipo | Nulo | Descrição |
|---|---|---|---|
| `utilizador_id` | INT PK/FK | não | 1:1 com `utilizador`. |
| `orcamento` | BOOLEAN | não | Predefinição verdadeiro. |
| `gastos_fixos` | BOOLEAN | não | |
| `lembrete_registo` | BOOLEAN | não | |
| `grupo` | BOOLEAN | não | |
| `resumos` | BOOLEAN | não | |
| `seguranca` | BOOLEAN | não | |

## Versão completa (futura)

Acrescenta, sobretudo, o que só faz sentido com dados reais:

- **`empresa`** e **`membro_empresa`** (Conta Empresarial) + `movimento_empresa`
  (base sem IVA, taxa de IVA, sequência de faturas).
- **`conta_bancaria`** e **`movimento_bancario`** (Open Banking: importação em modo leitura).
- **`transferencia`** / pedidos de transferência.
- **`moeda`** e taxas de câmbio (multi-moeda).
- **`auditoria`** (quem fez o quê, quando).
- Tabelas de **gamificação** (sequências, conquistas).

## Notas de desenho

- `valor_acumulado` em `meta` é uma **cache** da soma das contribuições; pode ser recalculado.
- Predefinição de categorias por `utilizador_id NULL` evita duplicar linhas por utilizador.
- O `@` do username é **apresentação**; na BD guarda-se só o texto.
- IDs para `ORDER BY`/nomes de coluna dinâmicos só por **lista branca** (ver regras de ouro).
