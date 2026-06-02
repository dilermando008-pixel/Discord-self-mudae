---
name: Discord.js TextInput label limit
description: setLabel() throws "Invalid string length" (RangeError via @sapphire/shapeshift) when the label exceeds 45 characters.
---

## Rule
All `TextInputBuilder.setLabel(...)` calls must use strings of **at most 45 characters**.

**Why:** Discord's API enforces a 45-char cap on TextInput labels. Discord.js validates this locally via `@sapphire/shapeshift`, throwing a `RangeError: Invalid string length` before the API call is even made. This error is caught by the generic interaction handler and logged as "[Bot] Erro no handler: Invalid string length".

**How to apply:** Before adding or editing a `.setLabel()` on a TextInput, count the characters. If > 45, shorten the label and move extra context to `.setPlaceholder()` or `.setRequired()` hints.
