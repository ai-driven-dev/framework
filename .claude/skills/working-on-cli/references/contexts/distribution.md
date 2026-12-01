# distribution

Where a plugin's content comes from: which marketplaces are registered, trusted and cached, how a catalog or release is fetched, how a fetched distribution is read.

## Ports

- `updateVersion` has a caller (`RefreshMarketplace`) and no contract case. The registry case "keeps one user entry for every project" has no one-line plant: `userPath()` takes no project argument.

## Never

- Branch on a catalog's origin above the domain: each foreign shape has a parser in `domain/catalog-parsers/` yielding the one catalog shape.
- Put a technical constant (base URL, TTL, error pattern) in a port, a command or the domain.
