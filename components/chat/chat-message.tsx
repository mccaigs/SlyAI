import { cn } from "@/lib/utils";

interface ChatMessageProps {
  role: "user" | "assistant" | string;
  content: string;
}

const roleStyles: Record<string, string> = {
  user: "bg-indigo-600 text-white ml-auto rounded-2xl rounded-tr-none",
  assistant: "bg-white text-slate-900 border border-slate-200 shadow-sm rounded-2xl rounded-tl-none",
};

export function ChatMessage({ role, content }: ChatMessageProps) {
  const isUser = role === "user";
  return (
    <div
      className={cn(
        "max-w-[85%] whitespace-pre-wrap text-sm leading-relaxed",
        roleStyles[role] ?? "bg-white border border-slate-200",
        isUser ? "text-left" : "text-left"
      )}
    >
      <div className="px-4 py-3">
        <p className="text-xs uppercase tracking-widest text-white/70">
          {isUser ? "You" : "StudentlyAI"}
        </p>
        <p className="mt-1 text-sm text-current">{content}</p>
      </div>
    </div>
  );
}
