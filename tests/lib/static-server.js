/* ============================================================
   公共静态服务器：给测试脚本临时挂载被验证站点的 www 目录
   - 默认根目录: 仓库同级的 ./www，可用环境变量 WB_ROOT 覆盖
   - 内置路径穿越防护 + 常见 MIME 映射
   - 用完请 srv.close()，避免端口残留
   ============================================================ */
"use strict";
const http = require("http");
const fs = require("fs");
const path = require("path");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".txt": "text/plain; charset=utf-8"
};

// 被验证的静态站点根目录：默认仓库同级的 www，WB_ROOT 覆盖
const DEFAULT_ROOT = path.normalize(process.env.WB_ROOT || path.join(__dirname, "..", "..", "www"));

function startServer(root = DEFAULT_ROOT, port = 0, host = "127.0.0.1") {
  return new Promise((resolve, reject) => {
    const srv = http.createServer((req, res) => {
      let urlPath;
      try { urlPath = decodeURIComponent((req.url || "/").split("?")[0]); }
      catch { urlPath = "/"; }
      const fp = path.normalize(path.join(root, urlPath === "/" ? "index.html" : urlPath));
      // 只允许访问 root 目录内的文件
      if (fp !== root && !fp.startsWith(root + path.sep)) { res.writeHead(403); res.end("forbidden"); return; }
      fs.readFile(fp, (err, data) => {
        if (err) { res.writeHead(404); res.end("not found"); return; }
        res.writeHead(200, { "Content-Type": MIME[path.extname(fp).toLowerCase()] || "application/octet-stream" });
        res.end(data);
      });
    });
    srv.on("error", reject);
    srv.listen(port, host, () => resolve(srv));
  });
}

module.exports = { DEFAULT_ROOT, startServer, MIME };
