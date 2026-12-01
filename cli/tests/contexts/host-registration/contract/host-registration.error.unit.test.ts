import { describe, expect, it } from "vitest";
import {
  CatalogInstallMismatchError,
  CatalogInstallRefusedError,
  HostBinaryMissingError,
  MarketplaceSourceConflictError,
  NativePluginCliError,
  NativeRegistrationConfigError,
  UnreadableBuiltCatalogError,
} from "../../../../src/contexts/host-registration/contract/host-registration.error.js";

describe("when a marketplace source conflicts", () => {
  it("carries its data and says nothing itself", () => {
    const error = new MarketplaceSourceConflictError("name taken");
    expect({ name: error.name, detail: error.detail, message: error.message }).toStrictEqual({
      name: "MarketplaceSourceConflictError",
      detail: "name taken",
      message: "",
    });
  });

  it("carries its stable code", () => {
    expect(new MarketplaceSourceConflictError("name taken").code).toBe(
      "marketplace-source-conflict"
    );
  });
});

describe("when a native plugin CLI call fails", () => {
  it("carries its data and says nothing itself", () => {
    const error = new NativePluginCliError("claude exited 2");
    expect({ name: error.name, detail: error.detail, message: error.message }).toStrictEqual({
      name: "NativePluginCliError",
      detail: "claude exited 2",
      message: "",
    });
  });

  it("carries its stable code", () => {
    expect(new NativePluginCliError("claude exited 2").code).toBe("native-plugin-cli");
  });
});

describe("when a built catalog cannot be read", () => {
  it("carries its data and says nothing itself", () => {
    const error = new UnreadableBuiltCatalogError("/built/c.json");
    expect({ name: error.name, path: error.path, message: error.message }).toStrictEqual({
      name: "UnreadableBuiltCatalogError",
      path: "/built/c.json",
      message: "",
    });
  });

  it("carries its stable code", () => {
    expect(new UnreadableBuiltCatalogError("/built/c.json").code).toBe("unreadable-built-catalog");
  });
});

describe("when a native-registration section contradicts itself", () => {
  it("carries its data and says nothing itself", () => {
    const error = new NativeRegistrationConfigError("empty binary");
    expect({ name: error.name, detail: error.detail, message: error.message }).toStrictEqual({
      name: "NativeRegistrationConfigError",
      detail: "empty binary",
      message: "",
    });
  });

  it("carries its stable code", () => {
    expect(new NativeRegistrationConfigError("empty binary").code).toBe(
      "native-registration-config"
    );
  });
});

describe("when a catalog install cannot be proven", () => {
  it("carries the data of each failure and says nothing itself", () => {
    const mismatched = [{ ref: "p@m", expected: "2.0.0", listed: "1.0.0" }];
    const shown = ({ name, message, ...data }: Error) => ({ name, message, data });

    expect([
      shown(new HostBinaryMissingError("claude")),
      shown(new CatalogInstallRefusedError("refused")),
      shown(new CatalogInstallMismatchError(["q@m"], mismatched)),
    ]).toStrictEqual([
      {
        name: "HostBinaryMissingError",
        message: "",
        data: { tool: "claude", code: expect.any(String) },
      },
      {
        name: "CatalogInstallRefusedError",
        message: "",
        data: { detail: "refused", code: expect.any(String) },
      },
      {
        name: "CatalogInstallMismatchError",
        message: "",
        data: { missing: ["q@m"], mismatched, code: expect.any(String) },
      },
    ]);
  });

  it("carries a stable code for each failure", () => {
    expect([
      new HostBinaryMissingError("claude").code,
      new CatalogInstallRefusedError("refused").code,
      new CatalogInstallMismatchError([], []).code,
    ]).toStrictEqual([
      "host-binary-missing",
      "catalog-install-refused",
      "catalog-install-mismatch",
    ]);
  });
});
