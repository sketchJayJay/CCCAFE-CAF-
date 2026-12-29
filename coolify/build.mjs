import { build } from "esbuild";
import { copyFileSync, mkdirSync } from "node:fs";

const target = process.argv[2] || "public/mesa";
mkdirSync(target, { recursive: true });
await build({
  entryPoints: ["coolify/main.jsx"],
  bundle: true,
  format: "esm",
  jsx: "automatic",
  outfile: target + "/app.js",
  define: { "process.env.NODE_ENV": '"production"' },
  minify: true,
  legalComments: "eof",
  target: ["es2020", "ios15.4"],
});
copyFileSync("shared/style.css", target + "/app.css");
