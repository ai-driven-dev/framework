# Request templates

Where each VCS tool reads a repository's own request template, first match wins.

| VCS tool | Locations |
| --- | --- |
| GitHub | `.github/pull_request_template.md`, `pull_request_template.md`, `docs/pull_request_template.md`, any case, or a file in a `PULL_REQUEST_TEMPLATE/` folder at one of those places |
| GitLab | `.gitlab/merge_request_templates/*.md`, the `Default.md` one when several exist |
