import { toast } from '@lib/components/toast';

const ENT: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s: unknown): string => String(s).replace(/[&<>"']/g, (c) => ENT[c] ?? c);

const TOKENS =
  /(&lt;!--[\s\S]*?--&gt;)|(\/\/[^\n]*)|(&quot;.*?&quot;|&#39;.*?&#39;|`[^`]*`)|(&lt;\/?)([a-zA-Z][\w-]*)|(\s)([a-zA-Z@:][\w:.-]*)(=)|\b(const|let|await|async|function|return|new|import|from|export|if|else|for|of|true|false|null|undefined)\b/g;

/** Tiny syntax highlighter for HTML + JS snippets. The source is escaped first, so output is safe. */
export function highlight(src: string): string {
  return esc(src).replace(TOKENS, (m, comment, lineComment, str, lt, tag, sp, attr, eq, kw) => {
    if (comment || lineComment) return `<span class="tok-com">${m}</span>`;
    if (str) return `<span class="tok-str">${m}</span>`;
    if (tag) return `${lt}<span class="tok-tag">${tag}</span>`;
    if (attr) return `${sp}<span class="tok-attr">${attr}</span>${eq}`;
    if (kw) return `<span class="tok-kw">${m}</span>`;
    return m;
  });
}

export async function copyText(text: string, what = 'Snippet'): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${what} copied to the clipboard`, { duration: 2500 });
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.append(ta);
    ta.select();
    const ok = document.execCommand?.('copy');
    ta.remove();
    if (ok) toast.success(`${what} copied to the clipboard`, { duration: 2500 });
    else toast.error('Could not copy. Select the text and copy it manually.');
  }
}

export const kb = (bytes: number): string => `${(bytes / 1024).toFixed(1)} KB`;

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Record<string, string> = {},
  html = '',
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) e.setAttribute(k, v);
  e.innerHTML = html;
  return e;
}

export const LOGO = `<svg viewBox="0 0 32 32" aria-hidden="true" focusable="false"><rect width="32" height="32" rx="8" fill="#14213D"/><rect x="10" y="7" width="12" height="5" rx="1.5" fill="#FCA311"/><rect x="7" y="13.5" width="18" height="5" rx="1.5" fill="#FFFFFF"/><rect x="4" y="20" width="24" height="5" rx="1.5" fill="#FFFFFF" fill-opacity=".72"/></svg>`;

/** Code blocks that scroll sideways must be reachable by keyboard: give them a tab stop only while they overflow. */
export function markScrollers(root: ParentNode): void {
  for (const pre of root.querySelectorAll<HTMLElement>('.code pre')) {
    if (pre.scrollWidth > pre.clientWidth + 1) {
      pre.tabIndex = 0;
    } else {
      pre.removeAttribute('tabindex');
    }
  }
}
