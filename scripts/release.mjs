#!/usr/bin/env node
/**
 * Release automatizada com tag semântica + GitHub Release + deploy Firebase Hosting (atualiza PWA).
 * Uso:
 *   yarn release patch     # 1.3.0 -> 1.3.1
 *   yarn release minor     # 1.3.0 -> 1.4.0
 *   yarn release major     # 1.3.0 -> 2.0.0
 *   yarn release 1.4.0     # versão explícita
 */
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const bump = process.argv[2];
if (!bump) {
  console.error("Uso: yarn release <patch|minor|major|X.Y.Z>");
  process.exit(1);
}

function run(cmd, args) {
  console.log(`\n▶ ${cmd} ${args.join(" ")}`);
  const res = spawnSync(cmd, args, { stdio: "inherit", shell: process.platform === "win32" });
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
}

const pkgPath = new URL("../package.json", import.meta.url);
const pkg = JSON.parse(readFileSync(pkgPath, "utf-8"));
const [maj, min, pat] = pkg.version.split(".").map(Number);

let nextVersion = bump;
if (bump === "patch") nextVersion = `${maj}.${min}.${pat + 1}`;
else if (bump === "minor") nextVersion = `${maj}.${min + 1}.0`;
else if (bump === "major") nextVersion = `${maj + 1}.0.0`;
else if (!/^\d+\.\d+\.\d+$/.test(bump)) {
  console.error(`Versão inválida: "${bump}". Use patch, minor, major ou X.Y.Z.`);
  process.exit(1);
}

const tag = `v${nextVersion}`;
pkg.version = nextVersion;
writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n", "utf-8");
console.log(`✓ package.json atualizado para ${nextVersion} (${tag})`);

run("yarn", ["verify:all"]);
run("git", ["add", "package.json"]);
run("git", ["commit", "-m", `chore(release): ${tag}`]);
run("git", ["tag", "-a", tag, "-m", `Release ${tag}`]);
run("git", ["push", "--follow-tags"]);
run("gh", ["release", "create", tag, "--title", tag, "--generate-notes"]);
run("firebase", ["deploy", "--only", "hosting"]);

console.log(`\n✓ Release ${tag} publicada no GitHub e no Firebase Hosting (PWA atualizado automaticamente)!`);
