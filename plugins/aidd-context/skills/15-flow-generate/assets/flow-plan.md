# Flow plan

The confirmed contract as the JSON `scripts/scaffold-flow.cjs` reads; `rules` and `taskFolder` are optional.

```json
{
  "name": "{{the contract's flow name, in kebab-case}}",
  "description": "{{what the flow delivers and what it is not for, without a colon}}",
  "argument": "{{the contract's Argument}}",
  "title": "{{the contract's Title}}",
  "request": "{{the contract's Entry}}",
  "phases": [{ "slug": "{{phase}}", "title": "{{phase title}}", "input": "{{what the phase receives}}", "routes": { "{{outcome}}": "{{next phase slug or end id}}" } }],
  "ends": [{ "id": "{{done, or a stop}}", "label": "{{observable result}}" }],
  "rules": ["{{rule that holds for every phase}}"],
  "taskFolder": "{{the contract's Task folder}}"
}
```
