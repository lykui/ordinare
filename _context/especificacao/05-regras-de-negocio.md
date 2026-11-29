# 05 — Regras de negócio

Regras numeradas (`RNxx`). Estado: ✅ implementada no protótipo · 🟡 parcial · ❓ por implementar.
Primeiro foco: o essencial da versão simulada.

## A) Conta e autenticação

- **RN01** O nome de utilizador (`@username`) é único e é sempre apresentado com `@` à frente.
- **RN02** O e-mail é único. Para contas pessoais aceita qualquer e-mail válido; para
  empresariais exige domínio de empresa. ❓
- **RN03** A palavra-passe tem, no mínimo, 8 caracteres e é guardada cifrada (nunca em texto simples).
- **RN04** Registo exige escolha do tipo de conta: Pessoal ou Empresarial.
- **RN05** Uma conta nova (pessoal) começa a zero: sem saldo, sem transações, sem grupos.
- **RN06** Após registo pessoal, o utilizador pode criar um grupo ou ir direto para o dashboard.

## B) Transações e categorias

- **RN10** Cada transação pertence a um utilizador (conta pessoal) ou a um grupo, com tipo
  `rendimento` ou `despesa`, valor > 0, data e categoria.
- **RN11** Uma transação é fixa (ex.: renda, subscrição) ou variável; nos fixos regista-se a
  periodicidade. 🟡
- **RN12** Existem categorias predefinidas iguais para todos; o utilizador pode criar categorias
  próprias a partir de "Outros". 🟡
- **RN13** Uma categoria pode ter dono (criada pelo utilizador) ou não (predefinida).
- **RN14** Uma transação pode estar associada a um grupo (despesa partilhada). ❓

## C) Orçamentos e objetivos

- **RN20** Um orçamento define um limite de gasto (por categoria e/ou mês). 🟡
- **RN21** Uma meta (objetivo) tem nome, valor-alvo e, opcionalmente, prazo; guarda o valor acumulado.
- **RN22** Uma meta é **pessoal** (de um utilizador) ou **partilhada** (de um grupo).
- **RN23** O sistema mostra a **margem livre**: rendimento − gastos fixos − reservado para metas.
- **RN24** Atingir 100% de uma meta gera um evento de celebração. ❓

## D) Grupos (Em conjunto)

- **RN30** Quem cria um grupo fica **responsável**. Existe **um** responsável por grupo (transferível).
- **RN31** Um grupo tem um tipo: **Dividir despesas** ou **Caixa comum**.
- **RN32** Um grupo tem vários membros; o mesmo utilizador pode estar em vários grupos.
- **RN33** Nomes de membros num grupo são únicos (sem duplicados, ignorando maiúsculas).
- **RN34** Numa despesa de grupo escolhe-se **entre quem** dividir (subconjunto de membros).
- **RN35** A regra de divisão é **partes iguais** ou **valores fixos**:
  - valores fixos podem ser **€** ou **%** por membro;
  - primeiro pagam-se os fixos em €; o que sobra divide-se pelas percentagens escolhidas;
  - se ninguém escolheu %, o que sobra divide-se em partes iguais;
  - se os fixos em € excederem o valor da despesa, são reduzidos proporcionalmente.
- **RN36** **Caixa comum**: cada membro tem uma quota; as despesas saem da caixa. A quota é
  igual para todos ou proporcional a uma percentagem. 🟡
- **RN37** **Acertos**: calcula-se o saldo de cada membro (pago − parte) e geram-se os
  pagamentos mínimos "devedor → credor". As transferências já feitas ajustam o saldo.
- **RN38** **Sair do grupo** é bloqueado se:
  - for o responsável (tem de transferir primeiro);
  - for caixa e tiver movimentos no mês;
  - for dividir e tiver contas por acertar ou fizer parte de despesas do mês.

## E) Metas partilhadas e contribuições

- **RN40** Uma contribuição registra membro, valor e data, e soma ao acumulado da meta.
- **RN41** A meta partilhada mostra o contributo de cada membro e quanto falta ao grupo.
- **RN42** Contribuições e despesas do grupo só são visíveis aos seus membros.

## F) Notificações

- **RN50** Todas as notificações são **opcionais** e configuráveis por tipo.
- **RN51** Tipos previstos: alerta de orçamento, meta em risco, lembrete de gasto fixo,
  lembrete de registo, atividade do grupo, celebração/resumo, segurança (login novo).
- **RN52** As notificações devem ser **poucas e úteis** (evitar que o utilizador desligue tudo).

## G) Segurança e dados

- **RN60** Um utilizador só acede ao que é seu ou dos grupos a que pertence (anti-IDOR na consulta).
- **RN61** Valores monetários são guardados com 2 decimais (`DECIMAL`), nunca em vírgula flutuante.

## Pendências

- ❓ Confirmar a regra do e-mail empresarial (domínios aceites).
- ❓ Definir se o registo pede sempre o tipo de conta ou cria sempre conta individual.
- ❓ Formalizar a periodicidade dos gastos fixos (mensal, semanal, anual…).
- ❓ Definir o papel exato do Administrador.
