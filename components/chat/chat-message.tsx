interface ChatMessageProps {
  role: "user" | "assistant" | string;
  content: string;
}

export function ChatMessage({ role, content }: ChatMessageProps) {
  const isUser = role === "user";
  return (
    <div className="max-w-[85%]">
      <div className="px-4 py-3">
        <p className="text-xs uppercase tracking-widest opacity-70">
          {isUser ? "You" : "StudentlyAI"}
        </p>
        <p className="mt-1 text-sm text-current">{content}</p>
      </div>
    </div>
  );
}
