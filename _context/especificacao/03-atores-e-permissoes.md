# 03 — Atores e permissões

## Atores

| Ator | Descrição |
|---|---|
| **Visitante** | Não tem sessão. Vê a landing, login e registo. |
| **Utilizador** | Tem conta individual. É dono das suas transações, categorias, orçamentos e metas. |
| **Responsável (de grupo)** | Utilizador que criou o grupo e o gere (membros, regras, definições). |
| **Membro (de grupo)** | Utilizador que pertence a um grupo sem ser responsável. |
| **Administrador** | ❓ A confirmar: gere utilizadores e moderação no backoffice. |
| **Empresa** | ❓ A definir (ver Conta Empresarial). |

> Um **Utilizador** pode ser ao mesmo tempo **Responsável** num grupo e **Membro** noutro.

## Modelo de papéis

- O **papel não vive no utilizador**: vive na relação entre o utilizador e o grupo
  (tabela intermédia **Membro**), com o campo `papel` = `responsavel` | `membro`.
- Existe **um** responsável por grupo (transferível). ✅ Criar grupo implica ser responsável.

## Matriz de permissões (versão simulada)

| Ação | Visitante | Utilizador | Responsável | Membro | Admin |
|---|:--:|:--:|:--:|:--:|:--:|
| Ver landing / login / registo | ✅ | ✅ | ✅ | ✅ | ✅ |
| Criar conta pessoal | ✅ | — | — | — | — |
| Editar o seu perfil / preferências | — | ✅ | ✅ | ✅ | 🟡 |
| Gerir as suas transações/categorias/orçamentos | — | ✅ | ✅ | ✅ | — |
| Criar meta pessoal | — | ✅ | ✅ | ✅ | — |
| Criar grupo | — | ✅ | ✅ | ✅ | — |
| Convidar membros | — | — | ✅ | ❓ | — |
| Alterar regras de divisão do grupo | — | — | ✅ | — | — |
| Remover membros | — | — | ✅ | — | — |
| Transferir papel de responsável | — | — | ✅ | — | — |
| Registar despesas do grupo | — | — | ✅ | ✅ | — |
| Ver metas e contribuições do grupo | — | — | ✅ | ✅ | — |
| Contribuir para meta do grupo | — | — | ✅ | ✅ | — |
| Sair do grupo | — | — | 🟡 (só após transferir) | ✅ (se sem bloqueios) | — |
| Ver/gerir outros utilizadores | — | — | — | — | ❓ |

## Isolamento de dados (importante)

- Um utilizador **só** acede aos dados de que é dono ou dos grupos a que pertence.
- A verificação de pertença tem de acontecer **na consulta** (regra anti-IDOR),
  nunca só no cliente nem só pelo ID recebido.

## Notas

- Estas permissões descrevem a **intenção**; o protótipo atual é mais permissivo
  porque não há autenticação real (dados em `localStorage`).
