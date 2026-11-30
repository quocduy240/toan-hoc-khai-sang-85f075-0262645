import React, { useMemo } from 'react';
import katex from 'katex';

export interface MathSnippetItem {
  label: string;
  insert: string;
  title: string;
}

export const MATH_FORMULA_SNIPPETS: MathSnippetItem[] = [
  { label: 'a/b', insert: '\\frac{a}{b}', title: 'Phân số' },
  { label: '√x', insert: '\\sqrt{x}', title: 'Căn bậc hai' },
  { label: 'ⁿ√x', insert: '\\sqrt[3]{x}', title: 'Căn bậc n' },
  { label: 'x²', insert: 'x^{2}', title: 'Luỹ thừa' },
  { label: 'x₁', insert: 'x_{1}', title: 'Chỉ số dưới' },
  { label: 'Δ', insert: '\\Delta = b^{2} - 4ac', title: 'Biệt thức Delta' },
  { label: '∫', insert: '\\int_{a}^{b} f(x)\\,dx', title: 'Tích phân xác định' },
  { label: 'lim', insert: '\\lim_{x \\to 0} ', title: 'Giới hạn hàm số' },
  { label: 'Σ', insert: '\\sum_{i=1}^{n} ', title: 'Tổng Sigma' },
  {
    label: 'Hệ PT',
    insert: '\\begin{cases} x + y = 5 \\\\ x - y = 1 \\end{cases}',
    title: 'Hệ phương trình',
  },
  { label: 'AB⃗', insert: '\\vec{AB}', title: 'Vectơ' },
  { label: '△ABC', insert: '\\triangle ABC', title: 'Tam giác' },
  { label: '∠', insert: '\\widehat{ABC}', title: 'Góc hình học' },
  { label: '⊥', insert: '\\perp ', title: 'Vuông góc' },
  { label: '∥', insert: '\\parallel ', title: 'Song song' },
  { label: '⇔', insert: '\\Leftrightarrow ', title: 'Tương đương' },
  { label: '⇒', insert: '\\Rightarrow ', title: 'Suy ra' },
  { label: '∈', insert: '\\in \\mathbb{R}', title: 'Thuộc tập số thực' },
  { label: '∀', insert: '\\forall x ', title: 'Với mọi' },
  { label: '≤/≥', insert: '\\le ', title: 'Nhỏ hơn hoặc bằng' },
  { label: '±', insert: '\\pm ', title: 'Cộng trừ' },
  { label: 'π', insert: '\\pi', title: 'Số Pi' },
  { label: '∞', insert: '+\\infty', title: 'Vô cực' },
];

function escapeHtmlFallback(raw: string): string {
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderSafeKatex(tex: string, displayMode = false): string {
  const boundedTex = String(tex || '').slice(0, 1500);
  try {
    return katex.renderToString(boundedTex, {
      displayMode,
      throwOnError: false,
      strict: false,
      trust: false,
      maxExpand: 500,
      maxSize: 50,
    });
  } catch {
    return escapeHtmlFallback(boundedTex);
  }
}

/**
 * Safely renders mixed Vietnamese prose + inline $...$ / $$...$$ LaTeX OR pure LaTeX formulas.
 * Uses React elements for plain text segments (no raw HTML injection of untrusted text).
 */
export const MathFormulaNoteRenderer: React.FC<{
  text: string;
  forceFormula?: boolean;
  className?: string;
}> = ({ text, forceFormula = false, className = '' }) => {
  const segments = useMemo(() => {
    const trimmed = text.trim();
    if (!trimmed) return [];

    // Pure LaTeX mode when explicitly flagged and no $ delimiters exist
    if (forceFormula && !trimmed.includes('$')) {
      return [{ kind: 'math' as const, content: trimmed, block: false }];
    }

    // Parse $$...$$ and $...$ segments
    const regex = /(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g;
    const parts: Array<{ kind: 'text' | 'math'; content: string; block?: boolean }> = [];
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = regex.exec(text)) !== null) {
      if (match.index > lastIndex) {
        parts.push({ kind: 'text', content: text.slice(lastIndex, match.index) });
      }
      const token = match[0];
      if (token.startsWith('$$') && token.endsWith('$$')) {
        parts.push({ kind: 'math', content: token.slice(2, -2).trim(), block: true });
      } else {
        parts.push({ kind: 'math', content: token.slice(1, -1).trim(), block: false });
      }
      lastIndex = match.index + token.length;
    }

    if (lastIndex < text.length) {
      parts.push({ kind: 'text', content: text.slice(lastIndex) });
    }

    // Auto-detect raw LaTeX commands even if user forgot $...$
    if (
      parts.length === 1 &&
      parts[0].kind === 'text' &&
      /\\(frac|sqrt|int|lim|sum|vec|triangle|widehat|Delta|pi|infty|Leftrightarrow|Rightarrow|begin\{cases\})/.test(
        trimmed
      )
    ) {
      return [{ kind: 'math' as const, content: trimmed, block: false }];
    }

    return parts;
  }, [text, forceFormula]);

  return (
    <span className={`inline leading-snug break-words ${className}`}>
      {segments.map((seg, idx) =>
        seg.kind === 'math' ? (
          <span
            key={idx}
            className={seg.block ? 'block my-0.5' : 'inline-block align-middle mx-0.5'}
            dangerouslySetInnerHTML={{ __html: renderSafeKatex(seg.content, Boolean(seg.block)) }}
          />
        ) : (
          <React.Fragment key={idx}>{seg.content}</React.Fragment>
        )
      )}
    </span>
  );
};
