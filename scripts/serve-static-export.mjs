import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { sharedExport } from "./ci/test-exports.mjs";

const host = process.env.TEST_SITE_HOST;
const port = Number.parseInt(process.env.TEST_SITE_PORT ?? "", 10);
const basePath = process.env.TEST_SITE_BASE_PATH;
const exportRoot = process.env.CI_EXPORTS_DIR ? sharedExport(process.env.CI_EXPORTS_DIR) : resolve("out");

if (!host || !Number.isInteger(port) || basePath === undefined || (basePath !== "" && !basePath.startsWith("/"))) {
  throw new Error(
    "Static export server requires TEST_SITE_HOST, TEST_SITE_PORT, and TEST_SITE_BASE_PATH.",
  );
}

const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".pdf": "application/pdf",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".woff2": "font/woff2",
};

function resolveRequestPath(pathname) {
  if (pathname !== basePath && !pathname.startsWith(`${basePath}/`)) {
    return null;
  }

  const relativePath = pathname.slice(basePath.length).replace(/^\/+/, "");
  return relativePath === "" || relativePath.endsWith("/")
    ? `${relativePath}index.html`
    : relativePath;
}

createServer(async (request, response) => {
  try {
    const url = new URL(request.url ?? "/", `http://${host}:${port}`);
    const requestPath = resolveRequestPath(decodeURIComponent(url.pathname));

    if (requestPath === null) {
      response.writeHead(404).end("Not found");
      return;
    }

    let filePath = resolve(exportRoot, requestPath);
    if (!filePath.startsWith(`${exportRoot}${sep}`)) {
      response.writeHead(400).end("Invalid path");
      return;
    }

    const fileStats = await stat(filePath);
    if (fileStats.isDirectory()) {
      filePath = resolve(filePath, "index.html");
    }

    const content = await readFile(filePath);
    response.writeHead(200, {
      "Content-Type": contentTypes[extname(filePath)] ?? "application/octet-stream",
    });
    response.end(content);
  } catch {
    // Pages serves the exported 404 document for unmatched URLs, preserving 404.
    const notFound = await readFile(resolve(exportRoot, "404.html"));
    response.writeHead(404, { "Content-Type": contentTypes[".html"] }).end(notFound);
  }
}).listen(port, host, () => {
  console.log(`Serving static export at http://${host}:${port}${basePath}/`);
});
