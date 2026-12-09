/*
 * Tiny local server for the school application POC.
 * - Serves the HTML/CSS/JS files.
 * - Keeps ALL portal data (users, applications, uploaded documents, payments,
 *   officer decisions) in one file: data/data.json
 *
 * No npm install needed. Run:   node server.js
 * Then open:                    http://localhost:3000
 */
"use strict";

var http = require("http");
var fs = require("fs");
var path = require("path");

var PORT = process.env.PORT || 3000;
var ROOT = __dirname;
var DATA_DIR = path.join(ROOT, "data");
var DATA_FILE = path.join(DATA_DIR, "data.json");
var MAX_BODY = 60 * 1024 * 1024; // 60 MB (documents are stored inside the JSON)

var TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".pdf": "application/pdf",
  ".ico": "image/x-icon"
};

function seed() {
  return {
    meta: { version: 1, createdAt: new Date().toISOString() },
    users: [
      {
        id: "officer-1",
        role: "officer",
        fullName: "District Education Officer (Demo)",
        email: "officer@demo.in",
        mobile: "9000000000",
        password: "Officer@123",
        createdAt: new Date().toISOString()
      }
    ],
    applications: []
  };
}

function ensureData() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR);
  if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, JSON.stringify(seed(), null, 2));
}

function send(res, code, body, type) {
  res.writeHead(code, { "Content-Type": type || "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(body);
}

function handleApi(req, res) {
  if (req.method === "GET") {
    ensureData();
    return send(res, 200, fs.readFileSync(DATA_FILE));
  }
  if (req.method === "PUT" || req.method === "POST") {
    var chunks = [], size = 0, aborted = false;
    req.on("data", function (c) {
      size += c.length;
      if (size > MAX_BODY) { aborted = true; send(res, 413, '{"error":"Data too large"}'); req.destroy(); return; }
      chunks.push(c);
    });
    req.on("end", function () {
      if (aborted) return;
      var text = Buffer.concat(chunks).toString("utf8"), parsed;
      try { parsed = JSON.parse(text); } catch (e) { return send(res, 400, '{"error":"Invalid JSON"}'); }
      if (!parsed || !Array.isArray(parsed.users) || !Array.isArray(parsed.applications)) {
        return send(res, 400, '{"error":"Unexpected data shape"}');
      }
      ensureData();
      var tmp = DATA_FILE + ".tmp";
      fs.writeFileSync(tmp, JSON.stringify(parsed, null, 2));
      fs.renameSync(tmp, DATA_FILE); // atomic replace
      send(res, 200, '{"ok":true}');
    });
    return;
  }
  send(res, 405, '{"error":"Method not allowed"}');
}

function handleStatic(req, res) {
  var urlPath = decodeURIComponent(req.url.split("?")[0]);
  if (urlPath === "/") urlPath = "/index.html";
  var file = path.normalize(path.join(ROOT, urlPath));
  // Stay inside the app folder and never serve the data file or this script directly.
  if (file.indexOf(ROOT) !== 0 || file.indexOf(DATA_DIR) === 0 || path.basename(file) === "server.js") {
    return send(res, 404, "Not found", "text/plain");
  }
  fs.stat(file, function (err, st) {
    if (err || !st.isFile()) return send(res, 404, "Not found", "text/plain");
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  });
}

http.createServer(function (req, res) {
  if (req.url.split("?")[0] === "/api/db") return handleApi(req, res);
  handleStatic(req, res);
}).listen(PORT, function () {
  ensureData();
  console.log("School application portal running at http://localhost:" + PORT);
  console.log("All data is saved in " + DATA_FILE);
});
