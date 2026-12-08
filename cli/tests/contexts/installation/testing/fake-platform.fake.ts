import type { Platform } from "../../../../src/contexts/installation/ports/platform.js";

export class FakePlatform implements Platform {
  constructor(private readonly platformName: string = process.platform) {}

  current(): string {
    return this.platformName;
  }
}
