## ADDED Requirements

### Requirement: Manual contact only reaches accounts in the portfolio

Manual and bulk contact SHALL NOT reach an account that has left its portfolio. The apiserver SHALL
reject the dispatch with `CONFLICT` before calling any provider and SHALL record no gestión.

#### Scenario: One account

- **WHEN** an operator contacts an account that left the portfolio after the page loaded
- **THEN** nothing is sent and the dialog stays open with "Esta cuenta ya no está en la cartera."

#### Scenario: Several accounts

- **WHEN** one of the accounts in a bulk contact has left the portfolio
- **THEN** that account is skipped and the rest are contacted

#### Scenario: None is left

- **WHEN** every account in a bulk contact has left the portfolio
- **THEN** the dialog stays open with "Esta cuenta ya no está en la cartera."
