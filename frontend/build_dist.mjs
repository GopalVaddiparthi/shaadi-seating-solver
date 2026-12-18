import fs from "node:fs";
import esbuild from "esbuild-wasm";

const emptyCssPlugin = {
  name: "empty-css",
  setup(build) {
    build.onResolve({ filter: /\.css$/ }, (args) => ({
      path: args.path,
      namespace: "empty-css",
    }));
    build.onLoad({ filter: /.*/, namespace: "empty-css" }, () => ({
      contents: "",
      loader: "css",
    }));
  },
};

await esbuild.build({
  entryPoints: ["src/main.tsx"],
  bundle: true,
  minify: true,
  format: "esm",
  jsx: "automatic",
  outfile: "dist/assets/app.js",
  plugins: [emptyCssPlugin],
  define: { "process.env.NODE_ENV": '"production"' },
});

const css = fs.readFileSync("src/index.css", "utf8");
const html = fs
  .readFileSync("index.html", "utf8")
  .replace(
    "</head>",
    `  <script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4"></script>\n  <style type="text/tailwindcss">\n${css}\n  </style>\n</head>`
  )
  .replace(
    '<script type="module" src="/src/main.tsx"></script>',
    '<script type="module" src="/assets/app.js"></script>'
  );

fs.writeFileSync("dist/index.html", html, "utf8");
console.log("Bundled frontend/dist/index.html and frontend/dist/assets/app.js successfully.");
