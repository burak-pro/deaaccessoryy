import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import productsHandler from "./api/products.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 8090);

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".md": "text/markdown; charset=utf-8"
};

/**
 * Node http.ServerResponse üzerinde Vercel serverless `res.status().json()` uyumu sağlar.
 */
function createVercelCompatRes(nodeRes) {
  let statusCode = 200;
  return {
    setHeader(name, value) {
      nodeRes.setHeader(name, value);
    },
    status(code) {
      statusCode = code;
      return this;
    },
    json(payload) {
      if (!nodeRes.getHeader("Content-Type")) {
        nodeRes.setHeader("Content-Type", "application/json; charset=utf-8");
      }
      nodeRes.writeHead(statusCode);
      nodeRes.end(JSON.stringify(payload));
      return this;
    },
    send(body) {
      nodeRes.writeHead(statusCode);
      nodeRes.end(body);
      return this;
    }
  };
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url || "/", `http://127.0.0.1:${PORT}`);
  const pathname = urlObj.pathname;

  if (pathname === "/api/products") {
    await productsHandler(req, createVercelCompatRes(res));
    return;
  }

  let filePath = pathname === "/" ? "/index.html" : pathname;
  const resolved = path.normalize(path.join(__dirname, filePath));
  const baseName = path.basename(resolved);
  if (
    !resolved.startsWith(__dirname) ||
    resolved.includes(`${path.sep}api${path.sep}`) ||
    resolved.includes(`${path.sep}functions${path.sep}`) ||
    baseName === "dev-server.mjs" ||
    baseName === "package.json"
  ) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Forbidden");
    return;
  }

  fs.readFile(resolved, (err, data) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not Found");
      return;
    }
    const ext = path.extname(resolved).toLowerCase();
    const headers = { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" };
    if (pathname.startsWith("/assets/")) {
      headers["Cache-Control"] = "public, max-age=3600";
    }
    res.writeHead(200, headers);
    res.end(data);
  });
});

server.listen(PORT, "127.0.0.1", () => {
  const mode = (process.env.SHOPIER_TOKEN || "").trim() ? "live-shopier" : "no-token (frontend fallback test)";
  console.log(`deaaccessoryy dev server running on http://127.0.0.1:${PORT} (mode: ${mode})`);
});
