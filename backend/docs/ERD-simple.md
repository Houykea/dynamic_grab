# GrabEV ERD, simplest view

Only the main tables. The full one is [ERD.md](ERD.md).

```mermaid
erDiagram
  DRIVER ||--o{ APPLICATION : sends
  PARTNER ||--o{ LOAN_PRODUCT : "offers (bank)"
  PARTNER ||--o{ EV_MODEL : "sells (EV maker)"
  LOAN_PRODUCT |o--o{ APPLICATION : "used by"
  EV_MODEL ||--o{ APPLICATION : "chosen in"
  APPLICATION ||--o{ PAYMENT : has
```
