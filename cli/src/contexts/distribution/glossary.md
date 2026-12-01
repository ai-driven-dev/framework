# Distribution glossary

The language of the `distribution` context. A name in the code means what this page says.

| Term | Meaning | In the code |
| --- | --- | --- |
| Marketplace | A named registration of a source plugins are read from, in a scope | `Marketplace`, `MarketplaceData` |
| Framework source | Whether the framework marketplace is read from a repository or a local path; the same shapes a plugin source takes | `FrameworkSource` |
| Framework marketplace | The reserved `aidd-framework` entry registered for every project of the machine | `FRAMEWORK_MARKETPLACE_NAME`, `RegisterFrameworkMarketplace` |
| Scope | Where a registration is kept: one project, or the user for every project | `Scope` |
| Registry | The saved list of marketplaces, a project's and the user's | `MarketplaceRegistry` |
| Trust | The recorded consent to read a source, kept per project | `MarketplaceTrustStore` |
| Catalog | The list of plugins a marketplace offers, in the shape its host writes | `PluginCatalog`, `parsePluginCatalog`, `catalog-parsers/` |
| Cache | The local copy of a fetched marketplace, reused until it is stale | `MarketplaceCachePort`, `isMarketplaceStale` |
| Distribution loading | Fetching a plugin source, then reading the distribution found there | `LoadPluginDistribution`, `PluginDistributionReader` |
| Staleness | A marketplace fetched longer ago than the allowed days | `STALE_MAX_DAYS_DEFAULT` |
| Resolution | Turning a marketplace into its local path and its catalog, fetching only when needed | `ResolveMarketplace` |
| Refresh | Fetching every registered marketplace again and recording the version it now carries | `RefreshMarketplace` |
| Release | A tag of the framework repository that names a published version, root tags only | `rootReleaseTags` |
| Repository visibility | Whether a repository answers without a credential | `RepositoryVisibility` |
| Hosted catalog | A tool's catalog published to a Git remote, named `aidd-framework` whatever the tool | `HostedCatalogNameError`, `readHostedCatalog` |
| Version tag | The immutable tag `<tool>-vMAJOR.MINOR.PATCH` that names one release of a hosted catalog, pushed before anything serves it | `releaseTagName`, `TagCatalogRelease` |
| Stable branch | The branch named for the tool that serves its newest verified release: it only ever sits on a version tag's own commit | `stableBranchName`, `AdvanceStableCatalog` |
| Stale release | A release older than the one the stable branch serves: its tag is kept, the branch does not move | `isNewerRelease`, `advanceDecision` |
| Current release | The release the stable branch already serves: replaying it changes no ref | `advanceDecision` |
| Catalog remote | The Git remote a hosted catalog is read from and pushed to, with a scratch copy that lives for one run | `CatalogRemote`, `GitCatalogRemoteAdapter` |
