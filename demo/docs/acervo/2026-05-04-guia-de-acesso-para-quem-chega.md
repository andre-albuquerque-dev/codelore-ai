---
title: Guia de acesso para quem chega
kind: document
date: 2026-05-04
from: arquivos/Guia de acesso.docx
mark: 15a250e7389e
---

Tudo o que você precisa pedir antes de abrir o código. Leva um dia, quase todo de espera.

## Primeiro dia

1. Peça acesso à organização da loja no GitHub pelo canal #acessos. A liberação sai no mesmo dia, até as 17h.
2. Entre nos canais #loja-dev e #loja-publicacoes.
3. Peça a alguém do time para adicionar você ao grupo da VPN. Sem ela, o ambiente de homologação não abre.

## Ambientes

| Ambiente | Endereço | Quando atualiza |
| --- | --- | --- |
| Homologação | https://loja-hml.aurora.example | Todo dia, às 7h, com o que entrou na main |
| Produção | https://loja.aurora.example | Às terças e quintas, depois do aviso em #loja-publicacoes |

Em homologação, os pedidos são de mentira e são apagados toda segunda-feira.

## Conta de teste

Use a conta da cliente Lia. Usuário: ***@aurora.example. Senha: SEGREDO_REMOVIDO

## Subir a loja na sua máquina

Clone os repositórios lado a lado, na mesma pasta. No aurora-shell, rode npm run start:all, que sobe tudo de uma vez.

## Com quem falar

- Carrinho e pedidos: canal #loja-carrinho.
- Cabeçalho, rotas e publicação: canal #loja-plataforma.
- API: canal #loja-api. Eles respondem até o fim do dia seguinte.
