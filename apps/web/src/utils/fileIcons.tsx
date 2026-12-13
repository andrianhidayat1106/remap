import { ReactElement } from "react";
import {
  SiCss,
  SiDocker,
  SiGo,
  SiHtml5,
  SiJavascript,
  SiJson,
  SiMarkdown,
  SiPython,
  SiReact,
  SiRust,
  SiToml,
  SiTypescript,
  SiYaml,
} from "react-icons/si";
import {
  VscFile,
  VscFolder,
  VscFolderOpened,
  VscTerminalBash,
  VscDatabase,
} from "react-icons/vsc";

export function getFolderIcon(isOpen: boolean): ReactElement {
  return isOpen ? (
    <VscFolderOpened className="w-4 h-4 shrink-0 text-amber-400" />
  ) : (
    <VscFolder className="w-4 h-4 shrink-0 text-amber-400" />
  );
}

export function getFileIcon(filename: string): ReactElement {
  const lower = filename.toLowerCase();

  if (lower.endsWith(".py")) {
    return <SiPython className="w-3.5 h-3.5 shrink-0 text-sky-400" />;
  }
  if (lower.endsWith(".go")) {
    return <SiGo className="w-4 h-4 shrink-0 text-cyan-400" />;
  }
  if (lower.endsWith(".rs")) {
    return <SiRust className="w-3.5 h-3.5 shrink-0 text-orange-400" />;
  }
  if (lower.endsWith(".tsx") || lower.endsWith(".jsx")) {
    return <SiReact className="w-3.5 h-3.5 shrink-0 text-sky-400" />;
  }
  if (lower.endsWith(".ts")) {
    return <SiTypescript className="w-3.5 h-3.5 shrink-0 text-blue-500" />;
  }
  if (lower.endsWith(".js") || lower.endsWith(".mjs")) {
    return <SiJavascript className="w-3.5 h-3.5 shrink-0 text-yellow-400" />;
  }
  if (lower.endsWith(".json")) {
    return <SiJson className="w-3.5 h-3.5 shrink-0 text-amber-400" />;
  }
  if (lower.endsWith(".md") || lower.endsWith(".mdx")) {
    return <SiMarkdown className="w-3.5 h-3.5 shrink-0 text-indigo-400" />;
  }
  if (lower.endsWith(".html") || lower.endsWith(".htm")) {
    return <SiHtml5 className="w-3.5 h-3.5 shrink-0 text-orange-500" />;
  }
  if (lower.endsWith(".css") || lower.endsWith(".scss")) {
    return <SiCss className="w-3.5 h-3.5 shrink-0 text-blue-400" />;
  }
  if (lower.endsWith(".toml")) {
    return <SiToml className="w-3.5 h-3.5 shrink-0 text-rose-400" />;
  }
  if (lower.endsWith(".yaml") || lower.endsWith(".yml")) {
    return <SiYaml className="w-3.5 h-3.5 shrink-0 text-pink-400" />;
  }
  if (lower === "dockerfile" || lower.endsWith(".dockerfile")) {
    return <SiDocker className="w-3.5 h-3.5 shrink-0 text-sky-500" />;
  }
  if (lower.endsWith(".sh") || lower.endsWith(".zsh")) {
    return <VscTerminalBash className="w-3.5 h-3.5 shrink-0 text-emerald-400" />;
  }
  if (lower.endsWith(".sql")) {
    return <VscDatabase className="w-3.5 h-3.5 shrink-0 text-violet-400" />;
  }

  return <VscFile className="w-3.5 h-3.5 shrink-0 text-muted" />;
}
