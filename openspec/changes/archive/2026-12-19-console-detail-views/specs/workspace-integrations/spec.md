## ADDED Requirements

### Requirement: Integraciones lists integrations and manages each in a drawer

The Integraciones page SHALL list the available integrations, one row each, with the integration's
state and one action: "Conectar" when it is not set up, "Administrar" when it is. The action SHALL
open the integration's drawer.

For WhatsApp, the drawer SHALL ask for the credentials while none are stored, and afterwards show
the sender numbers and the Meta account, where numbers are added and removed and the credentials
edited. When stored credentials fail Meta's check, the row and the drawer SHALL say "Revisa la
conexión". The access token SHALL be required to connect, and MAY be left blank when editing to keep
the stored one.

The drawer SHALL reserve a place for connecting with a Meta account, marked "Próximamente" and
disabled until that connection exists.

#### Scenario: Operator opens WhatsApp for the first time

- **WHEN** an operator clicks "Conectar" on WhatsApp Business
- **THEN** a drawer asks for the WABA ID, access token, verify token and template language
- **AND** connecting with Meta is shown as "Próximamente" and cannot be used

#### Scenario: Operator adds another number

- **WHEN** an operator opens a connected integration and adds a number
- **THEN** the number joins the list in the same drawer

#### Scenario: Stored credentials stop working

- **WHEN** Meta rejects the stored credentials
- **THEN** the integration's row shows "Revisa la conexión" and "Administrar"
