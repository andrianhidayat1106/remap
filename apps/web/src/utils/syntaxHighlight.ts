import hljs from "highlight.js";

function detectLanguage(filename: string): string | undefined {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".py")) return "python";
  if (lower.endsWith(".go")) return "go";
  if (lower.endsWith(".rs")) return "rust";
  if (lower.endsWith(".ts") || lower.endsWith(".tsx")) return "typescript";
  if (lower.endsWith(".js") || lower.endsWith(".jsx") || lower.endsWith(".mjs"))
    return "javascript";
  if (lower.endsWith(".json")) return "json";
  if (lower.endsWith(".md") || lower.endsWith(".mdx")) return "markdown";
  if (lower.endsWith(".html") || lower.endsWith(".htm")) return "xml";
  if (lower.endsWith(".css") || lower.endsWith(".scss")) return "css";
  if (lower.endsWith(".toml")) return "ini";
  if (lower.endsWith(".yaml") || lower.endsWith(".yml")) return "yaml";
  if (lower.endsWith(".sql")) return "sql";
  if (lower.endsWith(".sh") || lower.endsWith(".zsh")) return "bash";
  return undefined;
}

/**
 * Memecah hasil HTML highlight.js menjadi array per baris sambil menjaga tag <span>
 * tetap valid jika ada token multi-baris.
 */
function splitHighlightedHtmlByLine(html: string): string[] {
  const rawLines = html.split("\n");
  const openTags: string[] = [];

  return rawLines.map((line) => {
    const prefix = openTags.join("");
    const tagRegex = /<\/?span[^>]*>/g;
    let match: RegExpExecArray | null;

    while ((match = tagRegex.exec(line)) !== null) {
      const tag = match[0];
      if (tag.startsWith("</")) {
        openTags.pop();
      } else {
        openTags.push(tag);
      }
    }

    const suffix = "</span>".repeat(openTags.length);
    return `${prefix}${line}${suffix}`;
  });
}

export function highlightCodeLines(content: string, filename: string): string[] {
  const lang = detectLanguage(filename);
  try {
    const result =
      lang && hljs.getLanguage(lang)
        ? hljs.highlight(content, { language: lang, ignoreIllegals: true })
        : hljs.highlightAuto(content);
    return splitHighlightedHtmlByLine(result.value);
  } catch {
    return content.split("\n").map((line) =>
      line
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
    );
  }
}
