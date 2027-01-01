# Screens

| Topic | Rule |
| --- | --- |
| place | records and renders in `aidd_docs/ui/screens/` |
| `id` | its own, never the wireframe's: ids are unique among all records |
| `wireframe` | the id of the wireframe it dresses |
| `uses` | the components it shows, each already in `components/`. A zone one of them fits is drawn with it |
| `states` | those of its wireframe |
| `tokens` | the semantic tokens its render uses, never a primitive |
| `breakpoints` | each one `system.md` declares that the screen adapts to |
| `route` | the path it answers |
| `code` | the route's file, as `path#Export@version`. Only when the app shows it today |
| `design` | the web address of its page in a design tool, as `<address>@<version>`. Only when the person gives it |
| `design` version | the version the page shows: the current one unless the person says otherwise. A page never decides the design: what differs in it is a change to ask for |
| `## Capture` | one bullet per state: the route, data or click that puts the app in it |
| deprecating | `status: deprecated` and `replaced-by: <id>`, or `none` with a `## Deprecation` section saying why |
| route file | file router: search it, the route mirrors the path. Else ask |
| folder in parentheses | a group: the route leaves it out |
| re-export | `export { default } from …` counts: link `path#default@version` |
| no file found | only after that search: leave `code` out, say why |
| render | one `<section data-state>` per state, each holding the wireframe's zones |
| render style | `var()` of tokens only. No colour literal. No length literal but a hairline |
| render text | font family, size and line height from tokens, set on `body` |
| content | the product's own words and plausible data: names, values with their units, statuses. Never a zone's name as its text |
| colour | state `color` and `background` together in one rule, each a token |
| contrast | each text reaches 4.5:1 on what lies behind it, in every theme |
| control size | give each button, link, field and select a `min-height` from a token |
| touch target | at least 24px high and wide, and the platform's floor when `system.md` raises it |
| meaning | never by colour alone: an error, a status or a selection also has a text, an icon or a shape |
| field | a label that stays visible. A placeholder is not one |
| component look | each component in `uses` drawn as its render in `components/` draws it: same markup, same style. Never a look of the screen's own |
