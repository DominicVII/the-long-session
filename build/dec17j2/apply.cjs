const fs = require("fs");
const crypto = require("crypto");
const { execSync } = require("child_process");
execSync("git apply --verbose build/dec17j2/j2.patch", { stdio: "inherit" });
const want = fs.readFileSync("build/dec17j2/expected.sha256", "utf8").trim();
const got = crypto.createHash("sha256").update(fs.readFileSync("session.html")).digest("hex");
if (got !== want) throw new Error("sha256 mismatch: " + got + " != " + want);
for (const m of ["index.html", "One Nation, Under, ME.html", "public/session.html"]) fs.copyFileSync("session.html", m);
console.log("OK sha256", got);
