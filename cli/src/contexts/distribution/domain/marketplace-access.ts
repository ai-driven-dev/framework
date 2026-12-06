export interface MarketplaceAccessFacts {
  readonly tokenPresent: boolean;
  readonly repoPublic: boolean;
}

export class MarketplaceAccess {
  constructor(private readonly facts: MarketplaceAccessFacts) {}

  isReadable(): boolean {
    return this.facts.tokenPresent || this.facts.repoPublic;
  }
}
