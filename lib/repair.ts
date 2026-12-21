// A model sometimes writes `Edition("h", "s", a, b, c)` instead of `Edition("h", "s", [a, b, c])`.
// Wrap any arguments after the second into one list, so the page still draws. Works on partial (streaming) text.

/** Split the argument text of a call at top-level commas, ignoring commas inside strings and brackets. */
function splitArgs(s: string): string[] {
  const out: string[] = [];
  let depth = 0, quote = "", start = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quote) {
      if (c === "\\") i++;
      else if (c === quote) quote = "";
    } else if (c === '"' || c === "'") quote = c;
    else if ("([{".includes(c)) depth++;
    else if (")]}".includes(c)) depth--;
    else if (c === "," && depth === 0) { out.push(s.slice(start, i)); start = i + 1; }
  }
  out.push(s.slice(start));
  return out;
}

export function repairEdition(program: string): string {
  const m = /^(\s*root\s*=\s*Edition\()(.*)$/m.exec(program);
  if (!m) return program;
  const line = m[2];
  const closed = line.trimEnd().endsWith(")");
  const inner = closed ? line.trimEnd().slice(0, -1) : line;
  const args = splitArgs(inner);
  if (args.length <= 3 || args[2].trim().startsWith("[")) return program;
  const fixed = `${m[1]}${args.slice(0, 2).join(",")}, [${args.slice(2).map((a) => a.trim()).join(", ")}${closed ? "])" : ""}`;
  return program.replace(m[0], fixed);
}
