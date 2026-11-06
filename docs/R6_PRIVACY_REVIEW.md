# R6D — Privacy/Data Review (Partial)

Existing application data includes account names/emails, delivery phones and
addresses, customer orders, hashed session tokens, private operational
notes/costs, and opt-in analytics events. Existing role-scoped reporting and CSV
formula neutralization are confirmed by source and R5 regression tests.

Outstanding release requirements: document retention periods, implement and
test scoped customer export/account deletion procedures without deleting real
records, verify consent and withdrawal UX in Bengali/English, audit PII-safe
logging and administrative access, and review data transfers to future courier
or notification providers. Treat these as pending business/legal decisions,
not as implemented regulatory certification.

No customer data was exported or deleted in this development phase.
