import { afterEach, describe, expect, it } from "vitest";
import type { FileMerger } from "../../../../src/contexts/installation/ports/file-merger.js";
import { JsonParseError } from "../../../../src/shared/domain/shared.error.js";
import type { FileReader } from "../../../../src/shared/ports/file-reader.js";
import type { FileWriter } from "../../../../src/shared/ports/file-writer.js";
import { saying } from "../../../shared/testing/saying.builder.js";

export interface FileMergerSubject {
  readonly merger: FileMerger & FileReader & FileWriter;
  /** A path of the subject's own, where a file can be written and merged into. */
  readonly settingsPath: string;
  /** A TOML file beside it, read and written as the JSON it means. */
  readonly tomlPath: string;
  /** What the subject warned the person of. */
  readonly warnings: readonly string[];
  dispose(): Promise<void>;
}

const json = (value: unknown): string => JSON.stringify(value);

/** What merging a JSON document into a file promises, whatever holds the file. */
export function describeFileMergerContract(
  subjectName: string,
  makeSubject: () => Promise<FileMergerSubject>
): void {
  describe(`when JSON is merged into a file ${subjectName}`, () => {
    const opened: FileMergerSubject[] = [];

    afterEach(async () => {
      for (const subject of opened.splice(0)) await subject.dispose();
    });

    async function given(existing?: string): Promise<FileMergerSubject> {
      const subject = await makeSubject();
      opened.push(subject);
      if (existing !== undefined) await subject.merger.writeFile(subject.settingsPath, existing);
      return subject;
    }

    async function read(subject: FileMergerSubject): Promise<unknown> {
      return JSON.parse(await subject.merger.readFile(subject.settingsPath));
    }

    it("creates the file with the incoming content when there is none", async () => {
      const subject = await given();

      await subject.merger.mergeConfigFile(subject.settingsPath, json({ a: 1 }), {
        strategy: "framework-prime",
        recorded: {},
      });

      expect(await read(subject)).toStrictEqual({ a: 1 });
    });

    it("keeps the keys already in the file, the framework's value winning a conflict", async () => {
      const subject = await given(json({ kept: "user", shared: "user" }));

      await subject.merger.mergeConfigFile(subject.settingsPath, json({ shared: "framework" }), {
        strategy: "framework-prime",
        recorded: {},
      });

      expect(await read(subject)).toStrictEqual({ kept: "user", shared: "framework" });
    });

    it.each(["", " \n\t"])(
      "reads an empty file as no file, merging a list or keys into it",
      async (blank) => {
        const subject = await given(blank);

        await subject.merger.mergeConfigFile(subject.settingsPath, json([{ key: "a" }]), {
          strategy: "user-prime",
          recorded: {},
        });

        expect(await read(subject)).toStrictEqual([{ key: "a" }]);
        await subject.merger.writeFile(subject.settingsPath, blank);
        expect(JSON.parse(await subject.merger.readConfigFile(subject.settingsPath))).toStrictEqual(
          {}
        );
      }
    );

    it("refuses a file that is not JSON, and leaves it as it was", async () => {
      const subject = await given("not json");

      await expect(
        subject.merger.mergeConfigFile(subject.settingsPath, json({ a: 1 }), {
          strategy: "framework-prime",
          recorded: {},
        })
      ).rejects.toThrow(JsonParseError);
      expect(await subject.merger.readFile(subject.settingsPath)).toBe("not json");
    });

    it("keeps the comments of a JSON file, and writes nothing when the merge adds nothing", async () => {
      const commented = '{\n  // mine\n  "kept": "user"\n}\n';
      const subject = await given(commented);

      await subject.merger.mergeConfigFile(subject.settingsPath, json({ kept: "x" }), {
        strategy: "user-prime",
        recorded: {},
      });
      await subject.merger.mergeConfigFile(subject.settingsPath, json({ added: 1 }), {
        strategy: "user-prime",
        recorded: {},
      });

      const written = await subject.merger.readFile(subject.settingsPath);
      expect(written).toContain("// mine");
      expect(JSON.parse(await subject.merger.readConfigFile(subject.settingsPath))).toStrictEqual({
        kept: "user",
        added: 1,
      });
    });

    it("reads a file starting with a byte order mark, and keeps the mark when writing", async () => {
      const subject = await given('\uFEFF{\n  // mine\n  "kept": "user"\n}\n');

      await subject.merger.mergeConfigFile(subject.settingsPath, json({ added: 1 }), {
        strategy: "user-prime",
        recorded: {},
      });

      const written = await subject.merger.readFile(subject.settingsPath);
      expect(written.startsWith("\uFEFF{")).toBe(true);
      expect(written).toContain("// mine");
      expect(JSON.parse(await subject.merger.readConfigFile(subject.settingsPath))).toStrictEqual({
        kept: "user",
        added: 1,
      });
    });
  });

  describe(`when a TOML file is merged ${subjectName}`, () => {
    const opened: FileMergerSubject[] = [];

    afterEach(async () => {
      for (const subject of opened.splice(0)) await subject.dispose();
    });

    async function given(existing: string): Promise<FileMergerSubject> {
      const subject = await makeSubject();
      opened.push(subject);
      await subject.merger.writeFile(subject.tomlPath, existing);
      return subject;
    }

    it("reads it as JSON and keeps the person's keys and values", async () => {
      const subject = await given('policy = "mine"\n\n[profiles.own]\nmodel = "x"\n');

      await subject.merger.mergeConfigFile(
        subject.tomlPath,
        json({ policy: "shipped", added: true }),
        { strategy: "user-prime", recorded: {} }
      );

      expect(JSON.parse(await subject.merger.readConfigFile(subject.tomlPath))).toStrictEqual({
        policy: "mine",
        profiles: { own: { model: "x" } },
        added: true,
      });
    });

    it("leaves the file byte-identical when the merge adds nothing", async () => {
      const commented = '# mine\npolicy = "mine"\n';
      const subject = await given(commented);

      await subject.merger.mergeConfigFile(subject.tomlPath, json({ policy: "x" }), {
        strategy: "user-prime",
        recorded: {},
      });

      expect(await subject.merger.readFile(subject.tomlPath)).toBe(commented);
    });

    it("keeps the person's comments and tables when a top-level key is added or taken out", async () => {
      const commented = '# mine\nmodel = "x" # theirs\n\n[profiles.own]\n# kept\nmodel = "y"\n';
      const subject = await given(commented);

      await subject.merger.mergeConfigFile(subject.tomlPath, json({ policy: "on" }), {
        strategy: "user-prime",
        recorded: {},
      });
      const added = await subject.merger.readFile(subject.tomlPath);
      const { policy: _shipped, ...theirs } = JSON.parse(
        await subject.merger.readConfigFile(subject.tomlPath)
      );
      await subject.merger.writeConfigFile(subject.tomlPath, json(theirs));

      expect(added).toContain("# kept");
      expect(added).toContain('model = "x" # theirs');
      expect(JSON.parse(await subject.merger.readConfigFile(subject.tomlPath))).toStrictEqual(
        theirs
      );
      expect(await subject.merger.readFile(subject.tomlPath)).toBe(commented);
    });

    it("says it rewrote a file whole, naming it, when it cannot keep its comments", async () => {
      const subject = await given('# mine\n[[servers]]\nname = "a"\n');

      await subject.merger.mergeConfigFile(subject.tomlPath, json({ servers: [{ name: "b" }] }), {
        strategy: "user-prime",
        recorded: {},
      });

      expect(subject.warnings).toStrictEqual([
        `Rewrote ${subject.tomlPath} whole, without its comments: [[servers]] is a list of tables, which is not edited line by line.`,
      ]);
    });

    it("refuses settings that are not JSON by name", async () => {
      const subject = await makeSubject();
      opened.push(subject);

      await expect(
        subject.merger.writeConfigFile(subject.settingsPath, "{not json")
      ).rejects.toThrow(saying(`Cannot read ${subject.settingsPath}: not valid JSON (`));
    });

    it("refuses a file that is not TOML by name, and leaves it as it was", async () => {
      const subject = await given("policy = ");

      await expect(
        subject.merger.mergeConfigFile(subject.tomlPath, json({ a: 1 }), {
          strategy: "user-prime",
          recorded: {},
        })
      ).rejects.toThrow(saying(`Cannot read ${subject.tomlPath}: not valid TOML (`));
      expect(await subject.merger.readFile(subject.tomlPath)).toBe("policy = ");
    });
  });
}
