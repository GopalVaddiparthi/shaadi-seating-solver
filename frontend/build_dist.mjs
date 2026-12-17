import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const distDir = path.join(__dirname, "dist");
const assetsDir = path.join(distDir, "assets");

fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(assetsDir, { recursive: true });

const apiBaseUrl =
  process.env.VITE_API_BASE_URL || process.env.API_BASE_URL || "";

await esbuild.build({
  entryPoints: [path.join(__dirname, "src", "main.tsx")],
  bundle: true,
  minify: true,
  sourcemap: false,
  format: "esm",
  target: ["es2022"],
  jsx: "automatic",
  outfile: path.join(assetsDir, "app.js"),
  define: {
    "process.env.NODE_ENV": '"production"',
    "process.env.VITE_API_BASE_URL": JSON.stringify(apiBaseUrl),
    "process.env.API_BASE_URL": JSON.stringify(apiBaseUrl),
  },
  loader: {
    ".css": "css",
  },
});

const srcHtmlPath = path.join(__dirname, "index.html");
let html = fs.readFileSync(srcHtmlPath, "utf8");
html = html.replace("./src/main.tsx", "./assets/app.js");

if (
  fs.existsSync(path.join(assetsDir, "app.css")) &&
  !html.includes("./assets/app.css")
) {
  html = html.replace(
    "</head>",
    '  <link rel="stylesheet" href="./assets/app.css" />\n  </head>'
  );
}

fs.writeFileSync(path.join(distDir, "index.html"), html, "utf8");
console.log("Built frontend/dist/index.html and frontend/dist/assets/app.js");
