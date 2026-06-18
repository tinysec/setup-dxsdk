import * as actionsCache from "@actions/cache";
import * as core from "@actions/core";

export class CacheSession {
  private readonly cacheRoot: string;
  private readonly cacheKey: string;
  private readonly restoreKeys: string[];
  private restoredKey: string | undefined;
  private restored: boolean;

  public constructor(cacheRoot: string, cacheKey: string, restoreKeys: string[]) {
    this.cacheRoot = cacheRoot;
    this.cacheKey = cacheKey;
    this.restoreKeys = restoreKeys;
    this.restoredKey = undefined;
    this.restored = false;
  }

  public async restoreOnce(): Promise<string | undefined> {
    if (true === this.restored) {
      return this.restoredKey;
    }

    this.restored = true;
    this.restoredKey = await restoreActionCache(this.cacheRoot, this.cacheKey, this.restoreKeys);

    return this.restoredKey;
  }

  public hasRestored(): boolean {
    return undefined !== this.restoredKey;
  }

  public async saveIfDifferentKey(): Promise<void> {
    if (this.cacheKey === this.restoredKey) {
      core.info(`DirectX SDK cache already restored with key '${this.cacheKey}'.`);
      return;
    }

    await saveActionCache(this.cacheRoot, this.cacheKey);
  }
}

async function restoreActionCache(cacheRoot: string, cacheKey: string, restoreKeys: string[]): Promise<string | undefined> {
  try {
    if (false === actionsCache.isFeatureAvailable()) {
      core.info("Actions cache service is not available; using local disk cache only.");
      return undefined;
    }

    core.info(`Restoring DirectX SDK cache with key '${cacheKey}'.`);

    const hit: string | undefined = await actionsCache.restoreCache([cacheRoot], cacheKey, restoreKeys);

    if (undefined !== hit) {
      core.info(`Restored DirectX SDK cache from key '${hit}'.`);
    } else {
      core.info("No DirectX SDK actions/cache entry was restored.");
    }

    return hit;
  } catch (error) {
    core.warning(`DirectX SDK cache restore failed: ${formatError(error)}`);

    return undefined;
  }
}

async function saveActionCache(cacheRoot: string, cacheKey: string): Promise<void> {
  try {
    if (false === actionsCache.isFeatureAvailable()) {
      core.info("Actions cache service is not available; skipping DirectX SDK cache save.");
      return;
    }

    core.info(`Saving DirectX SDK cache with key '${cacheKey}'.`);
    await actionsCache.saveCache([cacheRoot], cacheKey);
  } catch (error) {
    core.warning(`DirectX SDK cache save skipped: ${formatError(error)}`);
  }
}

function formatError(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}
