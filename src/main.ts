import { mkdirSync } from "node:fs";

import {
  cachedSdkRoot,
  defaultCacheRoot,
  directXCacheKey,
  publishDirectXSdk,
  publishNotFound,
  publishStaticOutputs,
  readInputs,
  type ActionInputs,
  type DirectXSdkRoot
} from "./action.js";
import { CacheSession } from "./cache.js";
import { copyDirectXSdkRoot, ensureDirectXSdkInstaller, installDirectXSdkFromExe } from "./install.js";
import {
  findCachedDirectXSdkRoot,
  findDirectXSdkRoot,
  findDirectXSdkRootUnder,
  isDirectXSdkRoot
} from "./sdk.js";

async function run(): Promise<void> {
  if ("win32" !== process.platform) {
    throw new Error("setup-dxsdk only runs on Windows.");
  }

  const inputs: ActionInputs = readInputs();
  const cacheRoot: string = defaultCacheRoot();
  const cache: CacheSession = new CacheSession(cacheRoot, directXCacheKey(), []);

  mkdirSync(cacheRoot, { recursive: true });

  publishStaticOutputs();

  const installed: DirectXSdkRoot | undefined = findDirectXSdkRoot(inputs.root, cacheRoot, false, inputs.arch);

  if (undefined !== installed) {
    publishDirectXSdk(installed, false);
    return;
  }

  await cache.restoreOnce();

  let found: DirectXSdkRoot | undefined = findDirectXSdkRoot(inputs.root, cacheRoot, true, inputs.arch);

  if (undefined === found) {
    found = findCachedDirectXSdkRoot(cacheRoot, inputs.arch);
  }

  if (undefined !== found) {
    await cache.saveIfDifferentKey();
    publishDirectXSdk(found, "cache" === found.source || true === cache.hasRestored());
    return;
  }

  await downloadInstallAndCache(inputs, cache, cacheRoot);
}

async function downloadInstallAndCache(inputs: ActionInputs, cache: CacheSession, cacheRoot: string): Promise<void> {
  if (0 === inputs.downloadUrls.length) {
    publishNotFound("DXSDK was not found and no download URLs are configured.");
    return;
  }

  const installerPath: string = await ensureDirectXSdkInstaller(cacheRoot, inputs.downloadUrls, inputs.sha512Hashes);
  await installDirectXSdkFromExe(installerPath, inputs.repairS1023);

  const installed: DirectXSdkRoot | undefined = findDirectXSdkRoot(inputs.root, cacheRoot, false, inputs.arch);

  if (undefined === installed) {
    throw new Error("DXSDK installer completed, but no valid DirectX SDK June 2010 root was found.");
  }

  const targetRoot: string = cachedSdkRoot(cacheRoot);

  if (false === isDirectXSdkRoot(targetRoot)) {
    copyDirectXSdkRoot(installed.root, targetRoot);
  }

  const cachedRoot: string | undefined = findDirectXSdkRootUnder(targetRoot);
  let found: DirectXSdkRoot | undefined = undefined;

  if (undefined !== cachedRoot) {
    found = findDirectXSdkRoot(cachedRoot, cacheRoot, false, inputs.arch);
  }

  if (undefined === found) {
    found = installed;
  }

  found.source = "download";

  await cache.saveIfDifferentKey();

  publishDirectXSdk(found, false);
}

run().catch(function onRunError(error: unknown): void {
  if (error instanceof Error) {
    publishNotFound(`setup-dxsdk failed: ${error.message}`);
    return;
  }

  publishNotFound(`setup-dxsdk failed: ${String(error)}`);
});
