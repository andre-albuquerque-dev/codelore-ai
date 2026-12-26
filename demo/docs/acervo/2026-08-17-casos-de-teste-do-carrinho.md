---
title: Casos de teste do carrinho
kind: document
date: 2026-08-17
from: arquivos/Casos de teste do carrinho.xlsx
mark: 6ec3ed165c35
---

## Aba Casos

| ID | Cenário | Passos | Resultado esperado | Prioridade |
| --- | --- | --- | --- | --- |
| CT-01 | Carrinho vazio | Abrir /carrinho sem itens | Aviso "Seu carrinho está vazio." | Alta |
| CT-02 | Mesmo produto duas vezes | Adicionar a Caneca Horizonte duas vezes | Uma linha com quantidade 2 e total de R$ 99,00 | Alta |
| CT-03 | API fora do ar no pedido | Desligar a API e clicar em Finalizar pedido | Aviso de erro, com os itens mantidos no carrinho | Alta |
| CT-04 | Duas abas abertas | Abrir a loja em duas abas e adicionar um item na primeira | A segunda aba só mostra o item depois de recarregar. O produto aceitou esse comportamento em agosto de 2026. | Baixa |
| CT-05 | Preço alterado | Adicionar um item, mudar o preço na API e finalizar | A tela mostra o preço antigo. O pedido é gravado com o preço novo. | Média |
| CT-06 | Voltar no dia seguinte | Adicionar um item, fechar o navegador e abrir de novo | O item continua no carrinho | Média |
| CT-07 | Navegador em modo anônimo | Repetir o CT-06 em janela anônima | O carrinho volta vazio, porque o navegador apaga os dados da loja | Baixa |

## Aba Massa de dados

| Produto | Identificador | Preço |
| --- | --- | --- |
| Luminária Boreal | p1 | 189.9 |
| Caneca Horizonte | p2 | 49.5 |
| Manta Alvorada | p3 | 229 |
