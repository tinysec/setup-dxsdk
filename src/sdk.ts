import { existsSync, readdirSync, statSync } from "node:fs";
import * as path from "node:path";

import { fullPath, type DirectXArch, type DirectXSdkRoot } from "./action.js";

interface DirectXSdkLayout {
  includeDir: string;
  libX86: string;
  libX64: string;
  utilitiesX86: string;
  utilitiesX64: string;
}

export function isDirectXSdkRoot(root: string): boolean {
  return undefined !== layoutForDirectXSdkRoot(root);
}

export function findDirectXSdkRoot(
  requestedRoot: string,
  cacheRoot: string,
  includeCache: boolean,
  arch: DirectXArch
): DirectXSdkRoot | undefined {
  const candidates: Array<{ root: string; source: string }> = [];

  addCandidate(candidates, requestedRoot, "input");
  addCandidate(candidates, process.env.DXSDK_ROOT, "environment");
  addCandidate(candidates, process.env.DIRECTX_SDK_ROOT, "environment");
  addCandidate(candidates, process.env.DXSDK_DIR, "environment");
  addCandidate(candidates, process.env.DXSDKDIR, "environment");

  if (true === includeCache) {
    addCacheCandidates(candidates, cacheRoot);
  }

  addDefaultCandidates(candidates);

  for (const candidate of candidates) {
    const sdk: DirectXSdkRoot | undefined = rootFromCandidate(candidate.root, candidate.source, arch);

    if (undefined !== sdk) {
      return sdk;
    }
  }

  return undefined;
}

export function findCachedDirectXSdkRoot(cacheRoot: string, arch: DirectXArch): DirectXSdkRoot | undefined {
  const root: string | undefined = findDirectXSdkRootUnder(cacheRoot);

  if (undefined === root) {
    return undefined;
  }

  return rootFromCandidate(root, "cache", arch);
}

export function findDirectXSdkRootUnder(basePath: string): string | undefined {
  const resolvedBase: string = fullPath(basePath);

  if ("" === resolvedBase || false === existsSync(resolvedBase)) {
    return undefined;
  }

  if (true === isDirectXSdkRoot(resolvedBase)) {
    return resolvedBase;
  }

  const stack: string[] = [resolvedBase];

  while (0 < stack.length) {
    const current: string | undefined = stack.pop();

    if (undefined === current) {
      continue;
    }

    const entries: string[] = readDirectoryEntries(current);

    for (const entry of entries) {
      const entryPath: string = path.join(current, entry);
      const stats = readStats(entryPath);

      if (undefined === stats) {
        continue;
      }

      if (true === stats.isDirectory()) {
        stack.push(entryPath);
      } else if ("d3dx9.h" === entry.toLowerCase() && "include" === path.basename(current).toLowerCase()) {
        const root: string = path.dirname(current);

        if (true === isDirectXSdkRoot(root)) {
          return fullPath(root);
        }
      }
    }
  }

  return undefined;
}

function rootFromCandidate(root: string, source: string, arch: DirectXArch): DirectXSdkRoot | undefined {
  const layout: DirectXSdkLayout | undefined = layoutForDirectXSdkRoot(root);

  if (undefined === layout) {
    return undefined;
  }

  const libraryDir: string = "x64" === arch ? layout.libX64 : layout.libX86;
  const utilitiesDir: string = "x64" === arch ? layout.utilitiesX64 : layout.utilitiesX86;

  if ("" === libraryDir || "" === utilitiesDir) {
    return undefined;
  }

  return {
    root: fullPath(root),
    source: source,
    includeDir: layout.includeDir,
    libraryDir: libraryDir,
    libX86: layout.libX86,
    libX64: layout.libX64,
    utilitiesDir: utilitiesDir,
    utilitiesX86: layout.utilitiesX86,
    utilitiesX64: layout.utilitiesX64
  };
}

function layoutForDirectXSdkRoot(root: string): DirectXSdkLayout | undefined {
  if ("" === root.trim()) {
    return undefined;
  }

  const resolved: string = fullPath(root);
  const includeDir: string = path.join(resolved, "Include");
  const libX86: string = path.join(resolved, "Lib", "x86");
  const libX64: string = path.join(resolved, "Lib", "x64");
  const utilitiesX86: string = path.join(resolved, "Utilities", "bin", "x86");
  const utilitiesX64: string = path.join(resolved, "Utilities", "bin", "x64");

  if (false === hasFiles(includeDir, ["d3dx9.h", "D3DX10.h", "D3DX11.h", "d3dcompiler.h", "xnamath.h"])) {
    return undefined;
  }

  if (false === hasFiles(libX86, ["d3dx9.lib", "d3dx10.lib", "d3dx11.lib", "d3dcompiler.lib", "dxguid.lib"])) {
    return undefined;
  }

  if (false === hasFiles(libX64, ["d3dx9.lib", "d3dx10.lib", "d3dx11.lib", "d3dcompiler.lib", "dxguid.lib"])) {
    return undefined;
  }

  return {
    includeDir: includeDir,
    libX86: libX86,
    libX64: libX64,
    utilitiesX86: true === existsSync(path.join(utilitiesX86, "fxc.exe")) ? utilitiesX86 : "",
    utilitiesX64: true === existsSync(path.join(utilitiesX64, "fxc.exe")) ? utilitiesX64 : ""
  };
}

function hasFiles(directory: string, files: string[]): boolean {
  for (const file of files) {
    if (false === existsSync(path.join(directory, file))) {
      return false;
    }
  }

  return true;
}

function addCacheCandidates(candidates: Array<{ root: string; source: string }>, cacheRoot: string): void {
  addCandidate(candidates, path.join(cacheRoot, "Microsoft DirectX SDK (June 2010)"), "cache");
  addCandidate(candidates, path.join(cacheRoot, "DirectX SDK (June 2010)"), "cache");
  addCandidate(candidates, path.join(cacheRoot, "dxsdk-jun2010"), "cache");
}

function addDefaultCandidates(candidates: Array<{ root: string; source: string }>): void {
  addCandidate(candidates, "C:\\Program Files (x86)\\Microsoft DirectX SDK (June 2010)", "default");
  addCandidate(candidates, "C:\\Program Files\\Microsoft DirectX SDK (June 2010)", "default");
}

function addCandidate(candidates: Array<{ root: string; source: string }>, root: string | undefined, source: string): void {
  if (undefined === root || "" === root.trim()) {
    return;
  }

  const resolved: string = fullPath(trimTrailingSeparators(root));
  const key: string = resolved.toLowerCase();

  for (const candidate of candidates) {
    if (key === candidate.root.toLowerCase()) {
      return;
    }
  }

  candidates.push({
    root: resolved,
    source: source
  });
}

function trimTrailingSeparators(value: string): string {
  return value.replace(/[\\/]+$/, "");
}

function readDirectoryEntries(directory: string): string[] {
  try {
    return readdirSync(directory);
  } catch {
    return [];
  }
}

function readStats(filePath: string): ReturnType<typeof statSync> | undefined {
  try {
    return statSync(filePath);
  } catch {
    return undefined;
  }
}
