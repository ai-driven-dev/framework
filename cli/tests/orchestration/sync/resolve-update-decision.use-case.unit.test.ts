import { describe, expect, it, vi } from "vitest";
import type { Prompter } from "../../../src/orchestration/ports/prompter.js";
import { BulkConflictState } from "../../../src/orchestration/sync/bulk-conflict-state.model.js";
import { ResolveUpdateDecision } from "../../../src/orchestration/sync/resolve-update-decision.use-case.js";
import { InputRequiredError } from "../../../src/shared/domain/shared.error.js";
import { saying } from "../../shared/testing/saying.builder.js";

function buildFakePrompter(
  resolveConflictBulkReturn: "keep" | "overwrite" | "overwrite-all" | "skip-all"
): Prompter {
  return {
    resolveConflict: vi.fn(),
    resolveConflictBulk: vi.fn().mockResolvedValue(resolveConflictBulkReturn),
    confirm: vi.fn(),
    input: vi.fn(),
    select: vi.fn(),
    checkbox: vi.fn(),
  };
}

describe("resolving an update decision", () => {
  describe("non-TTY without force", () => {
    it("throws InputRequiredError for modified file", async () => {
      const prompter = buildFakePrompter("overwrite");
      const useCase = new ResolveUpdateDecision(prompter);

      await expect(
        useCase.execute({
          relativePath: "some/file.md",
          userForce: false,
          interactive: false,
          bulkState: new BulkConflictState(),
        })
      ).rejects.toThrow(InputRequiredError);
    });

    it("names --force as the way out", async () => {
      const useCase = new ResolveUpdateDecision(buildFakePrompter("overwrite"));

      const run = useCase.execute({
        relativePath: "some/file.md",
        userForce: false,
        interactive: false,
        bulkState: new BulkConflictState(),
      });

      await expect(run).rejects.toThrow(
        saying(
          "some/file.md was changed since aidd wrote it. Run again with --force to overwrite it"
        )
      );
    });

    it("never calls prompter in non-TTY mode", async () => {
      const prompter = buildFakePrompter("overwrite");
      const useCase = new ResolveUpdateDecision(prompter);

      await expect(
        useCase.execute({
          relativePath: "some/file.md",
          userForce: false,
          interactive: false,
          bulkState: new BulkConflictState(),
        })
      ).rejects.toThrow();

      expect(prompter.resolveConflictBulk).not.toHaveBeenCalled();
    });
  });

  describe("force mode", () => {
    it("returns true (overwrite) without prompting when force=true", async () => {
      const prompter = buildFakePrompter("keep");
      const useCase = new ResolveUpdateDecision(prompter);

      const result = await useCase.execute({
        relativePath: "some/file.md",
        userForce: true,
        interactive: false,
        bulkState: new BulkConflictState(),
      });

      expect(result).toBe(true);
      expect(prompter.resolveConflictBulk).not.toHaveBeenCalled();
    });

    it("returns true even when not interactive", async () => {
      const prompter = buildFakePrompter("keep");
      const useCase = new ResolveUpdateDecision(prompter);

      const result = await useCase.execute({
        relativePath: "some/file.md",
        userForce: true,
        interactive: false,
        bulkState: new BulkConflictState(),
      });

      expect(result).toBe(true);
    });
  });

  describe("interactive mode without force", () => {
    it("returns true (overwrite) when prompter returns overwrite", async () => {
      const prompter = buildFakePrompter("overwrite");
      const useCase = new ResolveUpdateDecision(prompter);

      const result = await useCase.execute({
        relativePath: "some/file.md",
        userForce: false,
        interactive: true,
        bulkState: new BulkConflictState(),
      });

      expect(result).toBe(true);
      expect(prompter.resolveConflictBulk).toHaveBeenCalledWith("some/file.md", "modified");
    });

    it("returns false (keep) when prompter returns keep", async () => {
      const prompter = buildFakePrompter("keep");
      const useCase = new ResolveUpdateDecision(prompter);

      const result = await useCase.execute({
        relativePath: "some/file.md",
        userForce: false,
        interactive: true,
        bulkState: new BulkConflictState(),
      });

      expect(result).toBe(false);
      expect(prompter.resolveConflictBulk).toHaveBeenCalledWith("some/file.md", "modified");
    });
  });

  describe("bulk state", () => {
    it("short-circuits to overwrite when bulkState is overwrite-all (no prompt)", async () => {
      const prompter = buildFakePrompter("keep");
      const useCase = new ResolveUpdateDecision(prompter);
      const bulkState = new BulkConflictState();
      bulkState.record("overwrite-all");

      const result = await useCase.execute({
        relativePath: "some/file.md",
        userForce: false,
        interactive: true,
        bulkState,
      });

      expect(result).toBe(true);
      expect(prompter.resolveConflictBulk).not.toHaveBeenCalled();
    });

    it("short-circuits to keep when bulkState is skip-all (no prompt)", async () => {
      const prompter = buildFakePrompter("overwrite");
      const useCase = new ResolveUpdateDecision(prompter);
      const bulkState = new BulkConflictState();
      bulkState.record("skip-all");

      const result = await useCase.execute({
        relativePath: "some/file.md",
        userForce: false,
        interactive: true,
        bulkState,
      });

      expect(result).toBe(false);
      expect(prompter.resolveConflictBulk).not.toHaveBeenCalled();
    });

    it("records nothing for a single-file answer", async () => {
      const useCase = new ResolveUpdateDecision(buildFakePrompter("overwrite"));
      const bulkState = new BulkConflictState();

      await useCase.execute({
        relativePath: "some/file.md",
        userForce: false,
        interactive: true,
        bulkState,
      });

      expect(bulkState.get()).toBeNull();
    });

    it("records overwrite-all in bulkState when prompted", async () => {
      const prompter = buildFakePrompter("overwrite-all");
      const useCase = new ResolveUpdateDecision(prompter);
      const bulkState = new BulkConflictState();

      const result = await useCase.execute({
        relativePath: "some/file.md",
        userForce: false,
        interactive: true,
        bulkState,
      });

      expect(result).toBe(true);
      expect(bulkState.get()).toBe("overwrite-all");
    });

    it("records skip-all in bulkState when prompted", async () => {
      const prompter = buildFakePrompter("skip-all");
      const useCase = new ResolveUpdateDecision(prompter);
      const bulkState = new BulkConflictState();

      const result = await useCase.execute({
        relativePath: "some/file.md",
        userForce: false,
        interactive: true,
        bulkState,
      });

      expect(result).toBe(false);
      expect(bulkState.get()).toBe("skip-all");
    });
  });
});
