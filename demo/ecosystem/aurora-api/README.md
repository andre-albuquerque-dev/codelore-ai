# aurora-api

HTTP service for Aurora Store. The data lives in memory and is made up.

## Endpoints

| Method | Path                | Description                        |
| ------ | ------------------- | ---------------------------------- |
| GET    | `/api/products`     | Lists the products                 |
| GET    | `/api/products/:id` | Details of one product             |
| POST   | `/api/orders`       | Creates an order                   |
| GET    | `/api/account`      | Account data (token in the header) |
