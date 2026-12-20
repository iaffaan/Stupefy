import { link, mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { prepareOutputDirectory, writeOutputFile } from "../src/build/output.js";

let root: string;
let output: string;

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "stupefy-output-"));
  output = path.join(root, "dist");
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

describe("prepareOutputDirectory", () => {
  it.each([true, false])("creates missing directories with clean=%s", async (clean) => {
    const actual = await prepareOutputDirectory({
      projectRoot: root,
      outputDir: "build/site",
      clean,
    });
    expect(actual).toBe(path.join(root, "build/site"));
    expect(await readdir(actual)).toEqual([]);
  });

  it("preserves previous builds on request and cleans by default", async () => {
    const options = { projectRoot: root, outputDir: output };
    await mkdir(path.join(output, "posts"), { recursive: true });
    await writeFile(path.join(output, "posts", "old.html"), "old");
    await writeFile(path.join(output, ".hidden"), "old");
    await prepareOutputDirectory({ ...options, clean: false });
    expect(await readFile(path.join(output, "posts", "old.html"), "utf8")).toBe("old");
    await prepareOutputDirectory(options);
    expect(await readdir(output)).toEqual([]);
  });

  it.each([
    "",
    "  ",
    "bad\0path",
    ".",

    "src",
    "src/pages",
    "src/pages/out",
    "static",
    "static/assets",
    "static/assets/img",
  ])("rejects unsafe output %j before changes", async (outputDir) => {
    for (const dir of ["src/pages", "static/assets"]) {
      await mkdir(path.join(root, dir), { recursive: true });
      await writeFile(path.join(root, dir, "keep"), "source");
    }
    await expect(
      prepareOutputDirectory({
        projectRoot: root,
        outputDir,
        contentDir: "src/pages",
        assetsDir: "static/assets",
      }),
    ).rejects.toThrow();
    for (const dir of ["src/pages", "static/assets"]) {
      expect(await readdir(path.join(root, dir))).toEqual(["keep"]);
    }
  });

  it("rejects a parent of the project", async () => {
    const projectRoot = path.join(root, "project");
    await mkdir(projectRoot);
    await expect(prepareOutputDirectory({ projectRoot, outputDir: ".." })).rejects.toThrow(
      /ancestor/,
    );
    expect(await readdir(root)).toEqual(["project"]);
  });

  it("rejects the filesystem root", async () => {
    await expect(
      prepareOutputDirectory({ projectRoot: root, outputDir: path.parse(root).root, clean: false }),
    ).rejects.toThrow(/root/);
  });

  it("reports an existing file without replacing it", async () => {
    await writeFile(output, "keep");
    await expect(prepareOutputDirectory({ projectRoot: root, outputDir: output })).rejects.toThrow(
      output,
    );
    expect(await readFile(output, "utf8")).toBe("keep");
  });

  it("protects source directories reached through a junction", async () => {
    const source = path.join(root, "content");
    await mkdir(source);
    await symlink(source, path.join(root, "alias"), "junction");
    await expect(
      prepareOutputDirectory({ projectRoot: root, outputDir: "alias/site" }),
    ).rejects.toThrow(/overlaps/);
    expect(await readdir(source)).toEqual([]);
  });
});

describe("writeOutputFile", () => {
  it("creates nested files and supports binary updates", async () => {
    const file = await writeOutputFile(output, "posts/a/index.html", "hello");
    expect(file).toBe(path.join(output, "posts/a/index.html"));
    expect(await readFile(file, "utf8")).toBe("hello");
    await writeOutputFile(output, "posts/a/index.html", new Uint8Array([0, 255]));
    expect([...(await readFile(file))]).toEqual([0, 255]);
  });

  it.each([
    "",
    ".",
    "../outside.html",
    "a/../../out",
    "..\\outside",
    "/absolute",
    "C:\\outside",
    "bad\0file",
  ])("rejects %j before writing", async (file) => {
    await expect(writeOutputFile(output, file, "bad")).rejects.toThrow();
    expect(await readdir(root)).toEqual([]);
  });

  it("does not write through directory links or hard links", async () => {
    await mkdir(output);
    const source = path.join(root, "keep");
    await writeFile(source, "source");
    await symlink(root, path.join(output, "alias"), "junction");
    await link(source, path.join(output, "linked"));
    for (const file of ["alias/keep", "linked"]) {
      await expect(writeOutputFile(output, file, "bad")).rejects.toThrow(path.join(output, file));
    }
    expect(await readFile(source, "utf8")).toBe("source");
  });
});
