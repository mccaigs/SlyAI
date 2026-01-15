/**
 * Converts markdown content to plain text suitable for clipboard copying.
 * Preserves readable formatting while removing all markdown syntax.
 */
export function markdownToPlainText(markdown: string): string {
  if (!markdown) return "";

  let result = markdown;

  // Process code blocks first - extract raw code without backticks or language tags
  result = result.replace(/```[\w]*\n?([\s\S]*?)```/g, (_, code) => {
    return code.trim();
  });

  // Convert headings to plain text (remove # symbols)
  result = result.replace(/^#{1,6}\s+(.*)$/gm, "$1");

  // Convert bold+italic (***text*** or ___text___) to plain text
  result = result.replace(/\*\*\*(.+?)\*\*\*/g, "$1");
  result = result.replace(/___(.+?)___/g, "$1");

  // Convert bold (**text** or __text__) to plain text
  result = result.replace(/\*\*(.+?)\*\*/g, "$1");
  result = result.replace(/__(.+?)__/g, "$1");

  // Convert italic (*text* or _text_) to plain text
  // Be careful not to match underscores in the middle of words
  result = result.replace(/\*([^*]+)\*/g, "$1");
  result = result.replace(/(?<!\w)_([^_]+)_(?!\w)/g, "$1");

  // Convert inline code to quoted plain text for readability
  result = result.replace(/`([^`]+)`/g, '"$1"');

  // Convert links [text](url) to "text (url)"
  result = result.replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1 ($2)");

  // Convert images ![alt](url) to "alt (image: url)" or just "(image: url)" if no alt
  result = result.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_, alt, url) => {
    return alt ? `${alt} (image: ${url})` : `(image: ${url})`;
  });

  // Convert unordered lists (- or * or +) to readable format with bullet points
  result = result.replace(/^[\-\*\+]\s+(.*)$/gm, "• $1");

  // Convert ordered lists to readable format (keep numbers)
  result = result.replace(/^(\d+)\.\s+(.*)$/gm, "$1. $2");

  // Convert blockquotes (remove > prefix)
  result = result.replace(/^>\s?(.*)$/gm, "$1");

  // Convert horizontal rules to line breaks
  result = result.replace(/^[\-\*_]{3,}$/gm, "");

  // Clean up excessive blank lines (more than 2 consecutive)
  result = result.replace(/\n{3,}/g, "\n\n");

  // Trim leading/trailing whitespace
  result = result.trim();

  return result;
}

/**
 * Copies plain text version of markdown content to clipboard.
 * Returns a promise that resolves when copy is complete.
 */
export async function copyPlainTextFromMarkdown(markdown: string): Promise<void> {
  const plainText = markdownToPlainText(markdown);
  
  try {
    await navigator.clipboard.writeText(plainText);
  } catch (error) {
    // Fallback for older browsers or when clipboard API fails
    const textArea = document.createElement("textarea");
    textArea.value = plainText;
    textArea.style.position = "fixed";
    textArea.style.left = "-9999px";
    textArea.style.top = "-9999px";
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    
    try {
      document.execCommand("copy");
    } finally {
      document.body.removeChild(textArea);
    }
  }
}
