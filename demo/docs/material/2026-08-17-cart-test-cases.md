---
title: Cart test cases
kind: document
date: 2026-08-17
from: files/Cart test cases.xlsx
mark: 09ef2914a6a4
---

## Sheet Cases

| ID | Scenario | Steps | Expected result | Priority |
| --- | --- | --- | --- | --- |
| CT-01 | Empty cart | Open /cart with no items | Notice "Your cart is empty." | High |
| CT-02 | Same product twice | Add the Horizon Mug twice | One line with quantity 2 and a total of $99.00 | High |
| CT-03 | API down during the order | Turn off the API and click Place order | Error notice, with the items kept in the cart | High |
| CT-04 | Two tabs open | Open the store in two tabs and add an item in the first one | The second tab only shows the item after a reload. Product accepted this behavior in August 2026. | Low |
| CT-05 | Price changed | Add an item, change the price in the API, and place the order | The screen shows the old price. The order is saved with the new price. | Medium |
| CT-06 | Come back the next day | Add an item, close the browser, and open it again | The item is still in the cart | Medium |
| CT-07 | Browser in private mode | Repeat CT-06 in a private window | The cart comes back empty, because the browser erases the store data | Low |

## Sheet Test data

| Product | Identifier | Price |
| --- | --- | --- |
| Boreal Lamp | p1 | 189.9 |
| Horizon Mug | p2 | 49.5 |
| Dawn Blanket | p3 | 229 |
