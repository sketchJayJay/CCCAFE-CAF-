import { createServer } from "node:http";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import {
  createReadStream,
  statSync,
  existsSync,
  mkdirSync,
  readdirSync,
  renameSync,
  unlinkSync,
} from "node:fs";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import { resolve, dirname, extname, join } from "node:path";
import { openLedger } from "./sqlite.mjs";
import { handle } from "../shared/server.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
// O Compose usa um alias. Em modo Dockerfile o Coolify entrega o nome original.
const manual = process.env.ADMIN_PASSWORD || "";
const useManual = manual.trim().length >= 12 && !/^\$\{[^}]+\}$/.test(manual.trim());
const password = useManual
  ? manual
  : [process.env.CCCAFE_GENERATED_PASSWORD, process.env.SERVICE_PASSWORD_CCCAFE]
      .find((value) => /^(?:[A-Za-z0-9]{32}|[A-Za-z0-9]{64})$/.test(value || ""));
if (!password) {
  console.error("Defina ADMIN_PASSWORD com pelo menos 12 caracteres no ambiente de execução e faça o redeploy.");
  process.exit(1);
}
if (!useManual) console.info("CCCAFE usando a senha automática do Coolify.");
const storage = process.env.DATA_DIR || join(root, "data");
const backups = process.env.BACKUP_DIR || join(storage, "backups");
const db = openLedger(join(storage, "cccafe.sqlite"), join(root, "drizzle"));
const sessions = new Map(),
  attempts = new Map();
const hash = (v) => createHash("sha256").update(v).digest();
const expected = hash(password);
const contentTypes = {
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".ttf": "font/ttf",
  ".txt": "text/plain; charset=utf-8",
};
const headers = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "same-origin",
  "Content-Security-Policy":
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; frame-ancestors 'self'; base-uri 'none'; form-action 'self'",
};
function reply(res, result, status = 200, extra = {}) {
  res.writeHead(status, { ...headers, "Content-Type": "application/json; charset=utf-8", ...extra });
  res.end(JSON.stringify(result));
}
function copyDatabase() {
  mkdirSync(backups, { recursive: true });
  const versions = () =>
    readdirSync(backups)
      .filter((n) => /^cccafe-\d{4}-\d{2}-\d{2}\.sqlite$/.test(n))
      .sort();
  const last = versions().at(-1);
  if (last && Date.now() - statSync(join(backups, last)).mtimeMs < 7 * 86400000) return;
  const file = join(backups, "cccafe-" + new Date().toISOString().slice(0, 10) + ".sqlite");
  const tmp = file + ".part";
  if (existsSync(tmp)) unlinkSync(tmp);
  db.raw.prepare("VACUUM INTO ?").run(tmp);
  renameSync(tmp, file);
  for (const old of versions().slice(0, -8)) unlinkSync(join(backups, old));
}
function backup() {
  try {
    copyDatabase();
  } catch {
    console.error("Falha no backup semanal. Confira as permissões e o espaço do volume de backups.");
  }
}
if (db.raw.prepare("SELECT 1 FROM partners LIMIT 1").get()) backup();
setInterval(backup, 6 * 3600000).unref();
setInterval(() => {
  for (const cache of [sessions, attempts])
    for (const [key, value] of cache) if (value.until <= Date.now()) cache.delete(key);
}, 60000).unref();
function handleLogin(req, res, body, flags) {
  const ip = req.socket.remoteAddress || "local";
  const current = attempts.get(ip);
  const now = Date.now();
  if (current && current.until > now && current.count >= 12)
    return reply(res, { error: "Aguarde 10 minutos para tentar novamente." }, 429);
  let input;
  try {
    input = JSON.parse(body);
  } catch {
    return reply(res, { error: "Dados inválidos." }, 400);
  }
  if (typeof input?.password !== "string" || !timingSafeEqual(hash(input.password), expected)) {
    attempts.set(
      ip,
      current && current.until > now
        ? { ...current, count: current.count + 1 }
        : { until: now + 600000, count: 1 },
    );
    return reply(res, { error: "Senha incorreta." }, 401);
  }
  attempts.delete(ip);
  const key = randomBytes(32).toString("hex");
  sessions.set(key, { until: now + 12 * 3600000 });
  return reply(res, { ok: true }, 200, { "Set-Cookie": "cccafe_session=" + key + "; Max-Age=43200" + flags });
}
async function serveFile(req, res, path) {
  if (!["GET", "HEAD"].includes(req.method)) return reply(res, { error: "Método inválido." }, 405);
  const pub = join(root, "public");
  const filename =
    path === "/" ? join(root, "coolify", "index.html") : resolve(pub, "." + decodeURIComponent(path));
  if (path !== "/" && (!path.startsWith("/mesa/") || !filename.startsWith(join(pub, "mesa") + "/")))
    return reply(res, { error: "Arquivo inexistente." }, 404);
  if (!existsSync(filename) || !statSync(filename).isFile())
    return reply(res, { error: "Arquivo inexistente." }, 404);
  res.writeHead(200, {
    ...headers,
    "Content-Type": contentTypes[extname(filename)] || "application/octet-stream",
    "Cache-Control": "no-cache",
  });
  if (req.method === "HEAD") return res.end();
  await pipeline(createReadStream(filename), res);
}
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", "http://localhost");
    const path = url.pathname;
    if (path === "/healthz" && req.method === "GET") {
      db.raw.prepare("SELECT 1 FROM deals LIMIT 1").get();
      return reply(res, { ok: true });
    }
    if (!path.startsWith("/api/")) return await serveFile(req, res, path);
    const token = (req.headers.cookie || "")
      .split(/;\s*/)
      .find((v) => v.startsWith("cccafe_session="))
      ?.split("=")[1];
    const session = { authenticated: !!(token && sessions.get(token)?.until > Date.now()), mode: "coolify" };
    const host = req.headers.host || "";
    const local = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host);
    const flags = "; HttpOnly; Path=/; SameSite=Lax" + (local ? "" : "; Secure");
    let body;
    if (req.method === "POST") {
      if (
        req.headers["sec-fetch-site"] === "cross-site" ||
        (req.headers.origin && new URL(req.headers.origin).host !== host)
      )
        return reply(res, { error: "Origem inválida." }, 403);
      if (!(req.headers["content-type"] || "").toLowerCase().startsWith("application/json"))
        return reply(res, { error: "Envie os dados em JSON." }, 415);
      const parts = [];
      let length = 0;
      for await (const chunk of req) {
        length += chunk.length;
        if (length > 52000) return reply(res, { error: "Envio muito grande." }, 413);
        parts.push(chunk);
      }
      body = Buffer.concat(parts).toString("utf8");
      if (path === "/api/login") return handleLogin(req, res, body, flags);
      if (path === "/api/logout") {
        if (token) sessions.delete(token);
        return reply(res, { ok: true }, 200, { "Set-Cookie": "cccafe_session=; Max-Age=0" + flags });
      }
    }
    if (path !== "/api/mesa") return reply(res, { error: "Endereço inválido." }, 404);
    const apiRequest = new Request(url, {
      method: req.method,
      body,
      headers: {
        "content-type": req.headers["content-type"] || "",
        "sec-fetch-site": req.headers["sec-fetch-site"] || "",
      },
    });
    const result = await handle(apiRequest, db, session);
    res.writeHead(result.status, { ...headers, ...Object.fromEntries(result.headers) });
    res.end(await result.text());
    if (result.ok && req.method === "POST") backup();
  } catch {
    if (!res.headersSent) reply(res, { error: "Não foi possível atender à solicitação." }, 500);
    else res.end();
  }
});
server.listen(Number(process.env.PORT || 3000), "0.0.0.0", () => console.log("CCCAFE em operação."));
function shutdown() {
  server.close(() => {
    db.raw.close();
    process.exit(0);
  });
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
