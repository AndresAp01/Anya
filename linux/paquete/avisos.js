// Escribe las licencias de las bibliotecas de Rust que van dentro de nucleo.node.
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const datos = JSON.parse(execFileSync("cargo", ["metadata", "--format-version", "1", "--locked",
  "--filter-platform", "x86_64-unknown-linux-gnu", "--manifest-path", path.join(__dirname, "..", "nativo", "Cargo.toml")],
{ encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }));

for (const p of datos.packages.filter((q) => q.source).sort((a, b) => a.name.localeCompare(b.name))) {
  const carpeta = path.dirname(p.manifest_path);
  console.log(`\n=== ${p.name} ${p.version} (${p.license}) ${p.repository ?? ""}`);
  for (const f of fs.readdirSync(carpeta).filter((n) => /^(LICEN[CS]E|COPYING|NOTICE)/i.test(n)).sort()) {
    console.log(`\n--- ${f}\n${fs.readFileSync(path.join(carpeta, f), "utf8").trim()}`);
  }
}
