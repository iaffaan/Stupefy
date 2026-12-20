import { lstat, mkdir, readdir, realpath, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { DEFAULT_CONFIG_VALUES } from "@stupefy/shared";

export type PrepareOutputOptions = {
  outputDir: string;
  projectRoot: string;
  contentDir?: string;
  assetsDir?: string;
  /** Remove previous build artifacts. Defaults to true. */
  clean?: boolean;
};

function validatePath(value: string, name: string) {
  if (!value.trim() || value.includes("\0")) {
    throw new Error("Invalid " + name + ": " + JSON.stringify(value));
  }
}

function contains(parent: string, child: string) {
  const relative = path.relative(parent, child);
  return !path.isAbsolute(relative) && relative !== ".." && !relative.startsWith(".." + path.sep);
}

function validateOutput(output: string, project: string, sources: string[]) {
  if (output === path.parse(output).root || contains(output, project)) {
    throw new Error("Unsafe outputDir (root, projectRoot or ancestor): " + output);
  }
  for (const source of sources) {
    if (contains(output, source) || contains(source, output)) {
      throw new Error("Output directory " + output + " overlaps source directory " + source);
    }
  }
}

async function inspect(file: string) {
  try {
    return await lstat(file);
  } catch (cause) {
    if ((cause as NodeJS.ErrnoException).code !== "ENOENT") throw cause;
  }
}

// Resolve aliases even when the last few directories do not exist yet.
async function physicalPath(dir: string): Promise<string> {
  if (await inspect(dir)) return realpath(dir);
  const parent = path.dirname(dir);
  if (parent === dir) return dir;
  return path.join(await physicalPath(parent), path.basename(dir));
}

async function checkDirectory(dir: string) {
  const info = await inspect(dir);
  if (info && !info.isDirectory()) {
    throw new Error("Expected a directory, not a file or symbolic link: " + dir);
  }
}

/** Resolve build paths relative to the project and validate them before cleaning. */
export async function prepareOutputDirectory({
  outputDir,
  projectRoot,
  contentDir = DEFAULT_CONFIG_VALUES.contentDir,
  assetsDir = DEFAULT_CONFIG_VALUES.assetsDir,
  clean = true,
}: PrepareOutputOptions): Promise<string> {
  validatePath(projectRoot, "projectRoot");
  validatePath(outputDir, "outputDir");
  validatePath(contentDir, "contentDir");
  validatePath(assetsDir, "assetsDir");
  const project = path.resolve(projectRoot);
  const output = path.resolve(project, outputDir);
  const sources = [contentDir, assetsDir].map((dir) => path.resolve(project, dir));
  validateOutput(output, project, sources);

  try {
    await checkDirectory(output);
    validateOutput(
      await physicalPath(output),
      await physicalPath(project),
      await Promise.all(sources.map(physicalPath)),
    );
    await mkdir(output, { recursive: true });
    if (clean) {
      for (const entry of await readdir(output)) {
        await rm(path.join(output, entry), { recursive: true, force: true });
      }
    }
    return output;
  } catch (cause) {
    throw new Error("Failed to prepare output directory " + output + ": " + String(cause), {
      cause,
    });
  }
}

/** Write a generated file without following links out of the output tree. */
export async function writeOutputFile(
  outputDir: string,
  relativePath: string,
  content: string | Uint8Array,
): Promise<string> {
  validatePath(outputDir, "outputDir");
  validatePath(relativePath, "relativePath");
  const output = path.resolve(outputDir);
  const target = path.resolve(output, relativePath);
  if (
    output === path.parse(output).root ||
    path.isAbsolute(relativePath) ||
    path.win32.parse(relativePath).root ||
    path.relative(output, target) === "" ||
    !contains(output, target) ||
    path.win32.normalize(relativePath).split("\\")[0] === ".."
  ) {
    throw new Error("Invalid output file path: " + relativePath);
  }

  try {
    const parent = path.dirname(target);
    for (let dir = parent; ; dir = path.dirname(dir)) {
      await checkDirectory(dir);
      if (path.relative(output, dir) === "") break;
    }
    const existing = await inspect(target);
    if (existing && (!existing.isFile() || existing.nlink > 1)) {
      throw new Error("Cannot overwrite a link or non-regular file: " + target);
    }
    await mkdir(parent, { recursive: true });
    await writeFile(target, content);
    return target;
  } catch (cause) {
    throw new Error("Failed to write output file " + target + ": " + String(cause), { cause });
  }
}
