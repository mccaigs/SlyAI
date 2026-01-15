"use client";

import { useState, useCallback } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils";
import { copyPlainTextFromMarkdown } from "@/lib/copy-utils";
import { MarkdownRenderer } from "./markdown-renderer";
import { StreamingCursor } from "./streaming-cursor";

interface ChatMessageContentProps {
  content: string;
  role: "user" | "assistant";
  isStreaming?: boolean;
}

export function ChatMessageContent({
  content,
  role,
  isStreaming,
}: ChatMessageContentProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    if (copied) return;
    try {
      await copyPlainTextFromMarkdown(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 400);
    } catch (error) {
      console.error("Failed to copy message:", error);
    }
  }, [content, copied]);

  if (role === "user") {
    return (
      <div className="mx-auto max-w-[65ch] flex-none rounded-2xl bg-primary px-4 py-3 text-sm leading-[1.7] text-primary-foreground">
        <div className="prose-studently text-primary-foreground">
          {content}
        </div>
      </div>
    );
  }

  return (
    <div className="group flex w-full">
      <div className="relative mx-auto max-w-[65ch] flex-none rounded-2xl bg-muted px-4 py-3 shadow-sm">
        <div className="prose-studently">
          <MarkdownRenderer content={content} />
        </div>
        {isStreaming && <StreamingCursor className="ml-0.5 text-muted-foreground" />}
        {!isStreaming && content && (
          <button
            onClick={handleCopy}
            className={cn(
              "absolute bottom-2 right-2 flex items-center gap-1 rounded-md px-2 py-1 text-xs transition-all",
              "text-muted-foreground hover:bg-muted hover:text-foreground",
              "opacity-0 group-hover:opacity-100 focus:opacity-100"
            )}
            title="Copy message"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                <span>Copy</span>
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
