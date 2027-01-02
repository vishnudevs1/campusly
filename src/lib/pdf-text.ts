import { inflateRawSync, inflateSync } from "node:zlib";

function decodeLiteral(inner: string): string {
  return inner.replace(/\\([nrtbf()\\])|\\([0-7]{1,3})|\\(.)/g, (_match, simple, octal, other) => {
    if (octal) return String.fromCharCode(parseInt(octal, 8));
    if (other) return other;
    switch (simple) {
      case "n":
      case "r":
        return "\n";
      case "t":
        return " ";
      default:
        return simple === "b" || simple === "f" ? "" : simple;
    }
  });
}

function decodeHex(inner: string): string {
  const hex = inner.replace(/[^0-9A-Fa-f]/g, "");
  let out = "";
  for (let i = 0; i + 1 < hex.length; i += 2) {
    const code = parseInt(hex.slice(i, i + 2), 16);
    if (code >= 32 && code < 127) out += String.fromCharCode(code);
  }
  return out;
}

function textFromContent(content: string): string {
  const tokens =
    /\((?:\\[\s\S]|[^\\()])*\)|<[0-9A-Fa-f\s]+>|\[|\]|Tj|TJ|Td|TD|T\*|ET|'|"/g;
  const stack: string[] = [];
  let out = "";
  let match: RegExpExecArray | null;
  const append = (value: string) => {
    if (!value) return;
    if (out && !/\s$/.test(out)) out += " ";
    out += value;
  };
  while ((match = tokens.exec(content))) {
    const token = match[0];
    if (token.startsWith("(")) {
      stack.push(decodeLiteral(token.slice(1, -1)));
    } else if (token.startsWith("<")) {
      stack.push(decodeHex(token.slice(1, -1)));
    } else if (token === "[" || token === "]") {
      continue;
    } else if (token === "Tj" || token === "TJ") {
      append(stack.join(""));
      stack.length = 0;
    } else if (token === "'" || token === '"') {
      if (out && !out.endsWith("\n")) out += "\n";
      append(stack.join(""));
      stack.length = 0;
    } else if (token === "Td" || token === "TD" || token === "T*" || token === "ET") {
      stack.length = 0;
      if (out && !out.endsWith("\n")) out += "\n";
    } else {
      stack.length = 0;
    }
  }
  return out;
}

function normalizeText(raw: string): string {
  return raw
    .replace(/\r/g, "")
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .filter(Boolean)
    .join("\n")
    .trim();
}

/**
 * Extracts the readable text from a PDF buffer, including Flate-compressed streams.
 * Falls back to the simple parenthesised-text scrape older notices used when the
 * stream parser finds nothing.
 */
const MAX_STREAM_BYTES = 2 * 1024 * 1024;
const MAX_TOTAL_BYTES = 4 * 1024 * 1024;
const MAX_STREAMS = 200;

export function extractPdfText(bytes: Buffer): string {
  const raw = bytes.toString("latin1");
  const parts: string[] = [];
  const streamRe = /stream\r?\n?([\s\S]*?)endstream/g;
  let match: RegExpExecArray | null;
  let streams = 0;
  let budget = MAX_TOTAL_BYTES;
  while (budget > 0 && streams < MAX_STREAMS && (match = streamRe.exec(raw))) {
    streams += 1;
    const chunk = match[1] ?? "";
    let content = "";
    try {
      content = inflateSync(Buffer.from(chunk, "latin1"), { maxOutputLength: MAX_STREAM_BYTES }).toString("latin1");
    } catch {
      try {
        content = inflateRawSync(Buffer.from(chunk, "latin1"), { maxOutputLength: MAX_STREAM_BYTES }).toString("latin1");
      } catch {
        content = /BT[\s\S]*ET/.test(chunk) ? chunk : "";
      }
    }
    if (!content) continue;
    if (content.length > budget) content = content.slice(0, budget);
    budget -= content.length;
    const text = textFromContent(content);
    if (text.trim()) parts.push(text);
  }
  let extracted = normalizeText(parts.join("\n")).slice(0, MAX_TOTAL_BYTES);
  if (extracted.length > 0) return extracted;
  const crude = raw
    .match(/\(([^)]+)\)/g)
    ?.map((part) => part.slice(1, -1))
    .join(" ");
  extracted = normalizeText(crude ?? "");
  return extracted;
}
