const fs = require("fs");
const crypto = require("crypto");
let html = fs.readFileSync("session.html", "utf8");
const reps = [
  ['<meta name="onum-build" content="20261217j1">', '<meta name="onum-build" content="20261217n1">'],
  ['<title>One Nation, Under, ME. · 20261217j1</title>', '<title>One Nation, Under, ME. · 20261217n1</title>'],
  ['window.onumLimDump = function(){ var out = {build:"20261217j1",', 'window.onumLimDump = function(){ var out = {build:"20261217n1",'],
  ['var STAMP = "20261217j1";', 'var STAMP = "20261217n1";'],
  ['Building the chamber… · 20261217j1</div>', 'Building the chamber… · 20261217n1</div>'],
];
for (const [a, b] of reps) {
  if (!html.includes(a)) throw new Error("Missing stamp line: " + a);
  html = html.replace(a, b);
}
const sha = crypto.createHash("sha256").update(html, "utf8").digest("hex");
if (sha !== "423972fd00a408b7123642c77c2f4a29d4320c342a4657bac961f98f61f61a11") {
  throw new Error("Unexpected sha256: " + sha);
}
for (const f of ["session.html", "index.html", "One Nation, Under, ME.html", "public/session.html"]) {
  fs.writeFileSync(f, html, "utf8");
}
console.log("Verified 20261217n1 sha256:", sha);
