import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Return the local link targets in a Markdown document that do not exist.
export function brokenLinks(document, source, exists = existsSync) {
  const prose = source.replace(/^( *)(`{3,}|~{3,}).*?^ *\2/gms, "").replace(/`[^`\n]*`/g, "");
  const links = [
    ...prose.matchAll(/\]\(\s*(?:<([^>\n]+)>|([^\s)]+))/g),
    ...prose.matchAll(/^ {0,3}\[[^\]]+\]:\s*(?:<([^>\n]+)>|(\S+))/gm),
  ];
  return links.map(match => match[1] ?? match[2]).filter(link => {
    if (/^([a-z][a-z\d+.-]*:|\/\/|#)/i.test(link)) return false;
    const path = decodeURIComponent(link.replace(/[?#].*$/, ""));
    return !exists(path.startsWith("/") ? path.slice(1) : join(dirname(document), path));
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const documents = execFileSync("git", ["ls-files", "-z", "--", "README.md", "AGENTS.md", "GLOSSARY.md", "docs/*.md"],
    { encoding: "utf8" }).split("\0").filter(Boolean);
  const broken = documents.flatMap(document =>
    brokenLinks(document, readFileSync(document, "utf8")).map(link => `${document} links to missing ${link}`));
  for (const problem of broken) console.error(`::error::${problem}`);
  if (broken.length) process.exit(1);
  console.log(`Checked local links in ${documents.length} documents.`);
}
