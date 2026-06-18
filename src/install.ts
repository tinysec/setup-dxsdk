import * as core from "@actions/core";
import { createHash } from "node:crypto";
import { createReadStream, createWriteStream, cpSync, existsSync, mkdirSync, renameSync, rmSync } from "node:fs";
import * as http from "node:http";
import * as https from "node:https";
import * as path from "node:path";
import { spawn } from "node:child_process";

export const downloadRetries: number = 3;

const maxRedirects: number = 8;
const requestTimeoutMilliseconds: number = 300000;

interface RunOptions {
  ignoreExitCode?: boolean;
  silent?: boolean;
}

interface RunResult {
  code: number;
  stdout: string;
  stderr: string;
}

export async function ensureDirectXSdkInstaller(
  cacheRoot: string,
  urls: string[],
  sha512Hashes: string[]
): Promise<string> {
  const installerPath: string = path.join(cacheRoot, "_downloads", "DXSDK_Jun10.exe");

  if (true === existsSync(installerPath)) {
    await verifySha512(installerPath, sha512Hashes);
    core.info(`Using cached DirectX SDK installer: ${installerPath}`);
    return installerPath;
  }

  const downloadedUrl: string = await downloadFileFromUrlsWithRetries(urls, installerPath, downloadRetries);
  await verifySha512(installerPath, sha512Hashes);
  core.info(`Downloaded DirectX SDK installer from: ${downloadedUrl}`);

  return installerPath;
}

export async function installDirectXSdkFromExe(installerPath: string, repairS1023: boolean): Promise<void> {
  core.info(`Installing DirectX SDK June 2010: ${installerPath}`);

  const firstAttempt: RunResult = await runDxSdkInstaller(installerPath);

  if (0 === firstAttempt.code) {
    return;
  }

  core.warning(`DirectX SDK installer exited with code ${firstAttempt.code}. ${firstAttempt.stderr.trim()}`);

  if (false === repairS1023) {
    return;
  }

  core.info("Retrying DirectX SDK install after the known VC++ 2010 SP1 redistributable workaround.");
  await removeVc2010Sp1Redistributables();

  const secondAttempt: RunResult = await runDxSdkInstaller(installerPath);

  if (0 !== secondAttempt.code) {
    core.warning(`DirectX SDK installer retry exited with code ${secondAttempt.code}. ${secondAttempt.stderr.trim()}`);
  }
}

export function copyDirectXSdkRoot(sourceRoot: string, targetRoot: string): void {
  const resolvedSource: string = path.resolve(sourceRoot);
  const resolvedTarget: string = path.resolve(targetRoot);

  if (resolvedSource.toLowerCase() === resolvedTarget.toLowerCase()) {
    return;
  }

  rmSync(resolvedTarget, { recursive: true, force: true });
  mkdirSync(path.dirname(resolvedTarget), { recursive: true });
  cpSync(resolvedSource, resolvedTarget, { recursive: true });
}

async function runDxSdkInstaller(installerPath: string): Promise<RunResult> {
  return await runProcess(installerPath, ["/F", "/U"], { ignoreExitCode: true });
}

async function removeVc2010Sp1Redistributables(): Promise<void> {
  const products: string[] = [
    "{F0C3E5D1-1ADE-321E-8167-68EF0DE699A5}",
    "{1D8E6291-B0D5-35EC-8441-6616F567A0F7}"
  ];

  for (const product of products) {
    await runProcess("msiexec.exe", ["/passive", `/X${product}`, "/norestart"], {
      ignoreExitCode: true,
      silent: true
    });
  }
}

async function runProcess(command: string, args: string[], options?: RunOptions): Promise<RunResult> {
  function runProcessPromise(resolve: (value: RunResult) => void, reject: (reason?: unknown) => void): void {
    const ignoreExitCode: boolean = undefined !== options && true === options.ignoreExitCode;
    const silent: boolean = undefined !== options && true === options.silent;

    core.debug(`Running: ${command} ${args.join(" ")}`);

    const child = spawn(command, args, {
      windowsHide: true
    });

    let stdout: string = "";
    let stderr: string = "";

    child.stdout.on("data", function onStdoutData(chunk: Buffer): void {
      const text: string = chunk.toString();
      stdout = stdout + text;

      if (false === silent) {
        process.stdout.write(text);
      }
    });

    child.stderr.on("data", function onStderrData(chunk: Buffer): void {
      const text: string = chunk.toString();
      stderr = stderr + text;

      if (false === silent) {
        process.stderr.write(text);
      }
    });

    child.on("error", function onChildError(error: Error): void {
      reject(error);
    });

    child.on("close", function onChildClose(code: number | null): void {
      const exitCode: number = null === code ? -1 : code;

      if (0 === exitCode || true === ignoreExitCode) {
        resolve({
          code: exitCode,
          stdout: stdout.trim(),
          stderr: stderr.trim()
        });
        return;
      }

      reject(new Error(`${command} failed with exit code ${exitCode}. ${stderr.trim()}`));
    });
  }

  return new Promise<RunResult>(runProcessPromise);
}

async function downloadFileFromUrlsWithRetries(urls: string[], outputPath: string, attempts: number): Promise<string> {
  let lastError: unknown = undefined;

  for (let index: number = 0; index < urls.length; index = index + 1) {
    const url: string = urls[index];

    try {
      core.info(`Downloading DirectX SDK installer from source ${index + 1}/${urls.length}: ${url}`);
      await downloadFileWithRetries(url, outputPath, attempts);

      return url;
    } catch (error) {
      lastError = error;
      rmSync(outputPath, { force: true });

      if (index + 1 < urls.length) {
        core.warning(`DirectX SDK installer source ${index + 1}/${urls.length} failed: ${formatError(error)}. Trying next source.`);
      }
    }
  }

  throw errorFromUnknown(lastError);
}

async function downloadFileWithRetries(urlText: string, outputPath: string, attempts: number): Promise<void> {
  let lastError: unknown = undefined;

  for (let attempt: number = 1; attempt <= attempts; attempt = attempt + 1) {
    try {
      await downloadFile(urlText, outputPath, 0);
      return;
    } catch (error) {
      lastError = error;
      rmSync(outputPath, { force: true });

      if (attempt >= attempts) {
        break;
      }

      const delay: number = Math.min(30000, 2000 * attempt);
      core.warning(`DirectX SDK installer download attempt ${attempt}/${attempts} failed: ${formatError(error)}. Retrying in ${delay / 1000}s.`);

      await sleep(delay);
    }
  }

  throw errorFromUnknown(lastError);
}

async function downloadFile(urlText: string, outputPath: string, redirectCount: number): Promise<void> {
  if (maxRedirects < redirectCount) {
    throw new Error(`Too many redirects while downloading '${urlText}'.`);
  }

  mkdirSync(path.dirname(outputPath), { recursive: true });

  const url: URL = new URL(urlText);
  const tmpPath: string = `${outputPath}.tmp`;

  rmSync(tmpPath, { force: true });

  function downloadFilePromise(resolve: () => void, reject: (reason?: unknown) => void): void {
    function onResponse(response: http.IncomingMessage): void {
      let status: number = 0;

      if (undefined !== response.statusCode) {
        status = response.statusCode;
      }

      const location: string | undefined = response.headers.location;

      if (300 <= status && 400 > status && undefined !== location) {
        response.resume();

        const nextUrl: string = new URL(location, url).toString();
        downloadFile(nextUrl, outputPath, redirectCount + 1).then(resolve, reject);
        return;
      }

      if (200 > status || 300 <= status) {
        response.resume();
        reject(new Error(`Download failed with HTTP ${status}: ${urlText}`));
        return;
      }

      writeResponseToFile(response, tmpPath, outputPath, resolve, reject);
    }

    const client: typeof http | typeof https = "https:" === url.protocol ? https : http;
    const request: http.ClientRequest = client.get(url, onResponse);

    request.on("error", function onRequestError(error: Error): void {
      rmSync(tmpPath, { force: true });
      reject(error);
    });

    request.setTimeout(requestTimeoutMilliseconds, function onRequestTimeout(): void {
      request.destroy(new Error(`Download timed out after 300 seconds: ${urlText}`));
    });
  }

  await new Promise<void>(downloadFilePromise);
}

function writeResponseToFile(
  response: http.IncomingMessage,
  tmpPath: string,
  outputPath: string,
  resolve: () => void,
  reject: (reason?: unknown) => void
): void {
  const file = createWriteStream(tmpPath);
  response.pipe(file);

  file.on("finish", function onFileFinish(): void {
    function onFileClosed(): void {
      renameSync(tmpPath, outputPath);
      resolve();
    }

    file.close(onFileClosed);
  });

  file.on("error", function onFileError(error: Error): void {
    rmSync(tmpPath, { force: true });
    reject(error);
  });
}

async function verifySha512(filePath: string, expectedSha512Values: string[]): Promise<void> {
  const actualSha512: string = await sha512File(filePath);

  for (const expectedSha512 of expectedSha512Values) {
    if (actualSha512.toLowerCase() === expectedSha512.toLowerCase()) {
      return;
    }
  }

  rmSync(filePath, { force: true });
  throw new Error(`DirectX SDK installer SHA-512 mismatch for '${filePath}'. Got ${actualSha512}.`);
}

async function sha512File(filePath: string): Promise<string> {
  function sha512FilePromise(resolve: (value: string) => void, reject: (reason?: unknown) => void): void {
    const hash = createHash("sha512");
    const input = createReadStream(filePath);

    input.on("data", function onData(chunk: Buffer | string): void {
      hash.update(chunk);
    });

    input.on("error", function onError(error: Error): void {
      reject(error);
    });

    input.on("end", function onEnd(): void {
      resolve(hash.digest("hex").toLowerCase());
    });
  }

  return new Promise<string>(sha512FilePromise);
}

function sleep(milliseconds: number): Promise<void> {
  function sleepPromise(resolve: () => void): void {
    setTimeout(resolve, milliseconds);
  }

  return new Promise<void>(sleepPromise);
}

function formatError(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}

function errorFromUnknown(error: unknown): Error {
  if (error instanceof Error) {
    return error;
  }

  return new Error(String(error));
}
