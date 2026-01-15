import { AgentStore } from "@/components/agents";

export default function AgentStorePage() {
  return (
    <div className="flex flex-1 flex-col px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto w-full max-w-screen-xl">
        <AgentStore />
      </div>
    </div>
  );
}
