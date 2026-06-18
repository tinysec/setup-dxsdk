import * as core from "@actions/core";
import * as os from "node:os";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

export type DirectXArch = "x86" | "x64";

const defaultDownloadUrl: string = "https://download.microsoft.com/download/A/E/7/AE743F1F-632B-4809-87A9-AA1BB3458E31/DXSDK_Jun10.exe";

const knownDxSdkSha512: string[] = [
  "24e1e9bda319b780124b865f4640822cfc44e4d18fbdcc8456d48fe54081652ce4ddb63d3bd8596351057cbae50fc824b8297e99f0f7c97547153162562ba73f",
  "4869ac947a35cd0d6949fbda17547256ea806fef36f48474dda63651f751583e9902641087250b6e8ccabaab85e51effccd9235dc6cdf64e21ec2b298227fe19"
];

export interface ActionInputs {
  root: string;
  arch: DirectXArch;
  downloadUrls: string[];
  sha512Hashes: string[];
  repairS1023: boolean;
}

export interface DirectXSdkRoot {
  root: string;
  source: string;
  includeDir: string;
  libraryDir: string;
  libX86: string;
  libX64: string;
  utilitiesDir: string;
  utilitiesX86: string;
  utilitiesX64: string;
}

export function readInputs(): ActionInputs {
  const arch: DirectXArch = readArch(core.getInput("arch"));
  const configuredDownloadUrls: string[] = splitListInput(core.getInput("download-url"));
  const downloadUrls: string[] = uniqueStrings(configuredDownloadUrls.concat([defaultDownloadUrl]));
  const configuredSha512: string[] = splitListInput(core.getInput("sha512"));
  const sha512Hashes: string[] = 0 < configuredSha512.length ? configuredSha512 : knownDxSdkSha512;

  return {
    root: core.getInput("root"),
    arch: arch,
    downloadUrls: downloadUrls,
    sha512Hashes: sha512Hashes,
    repairS1023: readBooleanInput("repair-s1023", true)
  };
}

export function directXCacheKey(): string {
  return "dxsdk-jun2010-9.29.1962.1";
}

export function actionRoot(): string {
  const bundledEntry: string = fileURLToPath(import.meta.url);
  const distDirectory: string = path.dirname(bundledEntry);

  return path.dirname(distDirectory);
}

export function cmakeModuleDir(): string {
  return path.join(actionRoot(), "cmake");
}

export function directXSdkCmakeFile(): string {
  return path.join(cmakeModuleDir(), "dxsdk.cmake");
}

export function defaultCacheRoot(): string {
  const runnerToolCache: string | undefined = process.env.RUNNER_TOOL_CACHE;
  const localAppData: string | undefined = process.env.LOCALAPPDATA;

  if (undefined !== runnerToolCache && "" !== runnerToolCache) {
    return path.join(runnerToolCache, "dxsdk");
  }

  if (undefined !== localAppData && "" !== localAppData) {
    return path.join(localAppData, "actions-tool-cache", "dxsdk");
  }

  return path.join(os.tmpdir(), "actions-tool-cache", "dxsdk");
}

export function cachedSdkRoot(cacheRoot: string): string {
  return path.join(cacheRoot, "Microsoft DirectX SDK (June 2010)");
}

export function publishStaticOutputs(): void {
  core.setOutput("cmake-module-dir", cmakeModuleDir());
  core.setOutput("dxsdk-cmake-file", directXSdkCmakeFile());
}

export function publishDirectXSdk(sdk: DirectXSdkRoot, cacheHit: boolean): void {
  const resolvedRoot: string = fullPath(sdk.root);

  core.exportVariable("DXSDK_DIR", ensureTrailingSlash(resolvedRoot));
  core.exportVariable("DXSDK_ROOT", resolvedRoot);
  core.exportVariable("DXSDK_INCLUDE_DIR", sdk.includeDir);
  core.exportVariable("DXSDK_LIBRARY_DIR", sdk.libraryDir);
  core.exportVariable("DXSDK_LIB_X86", sdk.libX86);
  core.exportVariable("DXSDK_LIB_X64", sdk.libX64);
  core.exportVariable("DXSDK_UTILITIES_DIR", sdk.utilitiesDir);
  core.exportVariable("DXSDK_UTILITIES_X86", sdk.utilitiesX86);
  core.exportVariable("DXSDK_UTILITIES_X64", sdk.utilitiesX64);
  core.exportVariable("DXSDK_CMAKE_MODULE_DIR", cmakeModuleDir());
  core.exportVariable("DXSDK_CMAKE_FILE", directXSdkCmakeFile());

  core.exportVariable("DIRECTX_SDK_ROOT", resolvedRoot);
  core.exportVariable("DIRECTX_SDK_INCLUDE_DIR", sdk.includeDir);
  core.exportVariable("DIRECTX_SDK_LIBRARY_DIR", sdk.libraryDir);
  core.exportVariable("DIRECTX_SDK_LIB_X86", sdk.libX86);
  core.exportVariable("DIRECTX_SDK_LIB_X64", sdk.libX64);
  core.exportVariable("DIRECTX_SDK_UTILITIES_DIR", sdk.utilitiesDir);
  core.exportVariable("DIRECTX_SDK_UTILITIES_X86", sdk.utilitiesX86);
  core.exportVariable("DIRECTX_SDK_UTILITIES_X64", sdk.utilitiesX64);
  core.exportVariable("DIRECTX_SDK_CMAKE_MODULE_DIR", cmakeModuleDir());
  core.exportVariable("DIRECTX_SDK_CMAKE_FILE", directXSdkCmakeFile());

  core.setOutput("found", "true");
  core.setOutput("root", resolvedRoot);
  core.setOutput("source", sdk.source);
  core.setOutput("cache-hit", true === cacheHit ? "true" : "false");
  core.setOutput("include-dir", sdk.includeDir);
  core.setOutput("library-dir", sdk.libraryDir);
  core.setOutput("lib-x86", sdk.libX86);
  core.setOutput("lib-x64", sdk.libX64);
  core.setOutput("utilities-dir", sdk.utilitiesDir);
  core.setOutput("utilities-x86", sdk.utilitiesX86);
  core.setOutput("utilities-x64", sdk.utilitiesX64);

  core.info(
    `DirectX SDK ready: root='${resolvedRoot}' include='${sdk.includeDir}' ` +
    `library='${sdk.libraryDir}' utilities='${sdk.utilitiesDir}' source='${sdk.source}'`
  );
}

export function publishNotFound(reason: string): void {
  core.info(reason);

  publishStaticOutputs();

  core.setOutput("found", "false");
  core.setOutput("root", "");
  core.setOutput("source", "none");
  core.setOutput("cache-hit", "false");
  core.setOutput("include-dir", "");
  core.setOutput("library-dir", "");
  core.setOutput("lib-x86", "");
  core.setOutput("lib-x64", "");
  core.setOutput("utilities-dir", "");
  core.setOutput("utilities-x86", "");
  core.setOutput("utilities-x64", "");
}

export function expandEnvironment(value: string): string {
  return value.replace(/%([^%]+)%/g, replaceEnvironmentToken);
}

export function fullPath(value: string): string {
  if ("" === value.trim()) {
    return "";
  }

  return path.resolve(expandEnvironment(value));
}

function splitListInput(value: string): string[] {
  const result: string[] = [];
  const parts: string[] = value.split(/[\r\n,;]+/);

  for (const part of parts) {
    const trimmed: string = part.trim();

    if ("" !== trimmed) {
      result.push(trimmed);
    }
  }

  return result;
}

function readArch(value: string): DirectXArch {
  const normalized: string = value.trim().toLowerCase();

  if ("" === normalized || "x64" === normalized || "amd64" === normalized) {
    return "x64";
  }

  if ("x86" === normalized || "i386" === normalized || "win32" === normalized) {
    return "x86";
  }

  throw new Error("Input 'arch' must be x64 or x86.");
}

function readBooleanInput(name: string, defaultValue: boolean): boolean {
  const value: string = core.getInput(name).trim().toLowerCase();

  if ("" === value) {
    return defaultValue;
  }

  if ("true" === value) {
    return true;
  }

  if ("false" === value) {
    return false;
  }

  throw new Error(`Input '${name}' must be true or false.`);
}

function uniqueStrings(values: string[]): string[] {
  const seen: Set<string> = new Set<string>();
  const result: string[] = [];

  for (const value of values) {
    const key: string = value.toLowerCase();

    if (false === seen.has(key)) {
      seen.add(key);
      result.push(value);
    }
  }

  return result;
}

function ensureTrailingSlash(value: string): string {
  if (value.endsWith("\\") || value.endsWith("/")) {
    return value;
  }

  return `${value}\\`;
}

function replaceEnvironmentToken(_match: string, name: string): string {
  const replacement: string | undefined = process.env[name];

  if (undefined === replacement) {
    return "";
  }

  return replacement;
}
