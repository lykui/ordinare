# Ordinare — Especificação

Esta pasta é a **fonte de verdade** da especificação do Ordinare: o que o produto é,
para quem, o que faz, com que regras e com que modelo de dados. Serve para alinhar a
equipa (Daniel, Gustavo, Miguel) e para dar contexto sólido a ferramentas de IA.

## Como ler (ordem sugerida)

1. `01-visao-e-objetivos.md` — o que é o Ordinare e porque existe.
2. `02-ambito-e-funcionalidades.md` — o que entra na versão simulada e o que fica para depois.
3. `03-atores-e-permissoes.md` — quem usa e o que cada um pode fazer.
4. `04-fluxos-de-utilizacao.md` — passo a passo das tarefas principais.
5. `05-regras-de-negocio.md` — as regras que o sistema tem de cumprir.
6. `06-modelo-de-dados.md` — entidades, colunas e relações.
7. `07-arquitetura-tecnica.md` — stack, camadas e convenções.
8. `08-glossario.md` — vocabulário do projeto.
9. `09-decisoes-abertas.md` — o que está decidido e o que falta decidir.

## Regras de manutenção

- Escrita simples, em português de Portugal, frases curtas.
- Sem duplicação: cada tema vive num só ficheiro; o resto aponta para ele.
- Marcar o estado das decisões: ✅ decidido · 🟡 em revisão · ❓ por decidir.
- Quando uma decisão mudar, atualizar aqui **e** a cópia no pad online (ver `../riseup-pads/`).
- Ficheiros curtos e focados: preferir vários pequenos a um enorme.
- Este documento descreve **intenção**; o código é a realidade. Quando divergirem, decidir
  qual manda e corrigir o outro.

## Relação com os outros sítios de contexto

| Onde | O que é |
|---|---|
| `_context/visao-e-descricao-tecnica.md` | Texto de negócio (narrativa). Base desta especificação. |
| `_context/project-structure/` | Arquitetura técnica (`ESTRUTURA.md`, `FRONTEND.md`). |
| `_context/riseup-pads/` | Cópias dos pads online (contexto, regras, modelo ER, atividades). |
| `_context/especificacao/` (aqui) | Versão refinada e organizada de tudo o que está acima. |
| `_context/prompts-claude.md` | Prompts prontos para investigar mercado e desenhar o modelo. |
| `_context/GUIA-DANIEL.md` | Guia passo a passo das tarefas do Daniel. |
