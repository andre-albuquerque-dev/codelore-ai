# aurora-api

Serviço HTTP da Loja Aurora. Os dados ficam em memória e são fictícios.

## Endpoints

| Método | Caminho             | Descrição                        |
| ------ | ------------------- | -------------------------------- |
| GET    | `/api/products`     | Lista os produtos                |
| GET    | `/api/products/:id` | Detalhe de um produto            |
| POST   | `/api/orders`       | Cria um pedido                   |
| GET    | `/api/account`      | Dados da conta (token no header) |
