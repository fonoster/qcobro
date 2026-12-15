## ADDED Requirements

### Requirement: Portfolio account search

The search box in a portfolio's detail page SHALL search the whole portfolio on the server. Typing
SHALL be debounced and SHALL return to the first page. The count, range and pager SHALL follow the
search, while the header keeps the portfolio's totals. The previous rows SHALL stay while a search
loads.

#### Scenario: Search from another page

- **WHEN** the operator is on page 2 and searches a name that three accounts have
- **THEN** exactly those three show, with "3 cuentas" and "Mostrando 1–3 de 3 cuentas"

#### Scenario: Nothing matches

- **WHEN** a search succeeds without a match
- **THEN** "Ninguna cuenta coincide con “LN-99999”." and "0 cuentas" show

#### Scenario: The accounts can't be loaded

- **WHEN** the request fails
- **THEN** "No se pudieron cargar las cuentas." shows with a Reintentar button

### Requirement: Edit an account's contact

"Editar contacto" in an account's row menu SHALL open a drawer with the name, phone and email, and
the balance and days past due as read-only. Saving SHALL send only the fields that changed, an
emptied phone or email as `null`, and SHALL close without a request when nothing changed.

#### Scenario: Invalid phone

- **WHEN** the operator saves an invalid phone
- **THEN** the error shows under Teléfono and nothing is sent

#### Scenario: The save fails

- **WHEN** the request fails
- **THEN** the drawer stays open with what the operator typed and a translated message

### Requirement: Remove an account from its portfolio

"Quitar de la cartera" in an account's row menu SHALL open a dialog that asks for a reason: Al día,
Saldada, Castigada or Otro motivo, none preselected, with the confirm button disabled until one is
chosen. Al día and Saldada SHALL also ask for the installments paid and the amount of each, prefilled
from the account, and SHALL show the payment that will be recorded.

#### Scenario: Removed as Al día

- **WHEN** the operator removes an account that is ticked for bulk contact as Al día
- **THEN** without a reload the account leaves the list, the bulk selection and the header totals
- **AND** the header's last sync time doesn't change

#### Scenario: No installments or amount

- **WHEN** the operator confirms Al día or Saldada with an empty or zero value, or a fraction of an
  installment
- **THEN** the error shows under its field and nothing is removed

#### Scenario: The removal fails

- **WHEN** the request fails
- **THEN** the dialog stays open with what the operator entered and a translated message

### Requirement: Row menus stay on screen

A row's actions menu SHALL open upward when there is no room for it below.

#### Scenario: Last row of the page

- **WHEN** the operator opens the menu of a row at the bottom of the window
- **THEN** every action in it can be reached
