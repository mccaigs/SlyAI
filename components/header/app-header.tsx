import { Bell, Crown, Mic, Search } from "lucide-react";
import Image from "next/image";
import { Button } from "@/components/ui/button";

export function AppHeader() {
  return (
    <header className="flex items-center justify-between gap-6 rounded-2xl border border-white/50 bg-white/80 px-6 py-4 shadow-lg shadow-slate-200/60 backdrop-blur-xl">
      <div className="flex flex-1 items-center gap-3 rounded-full border border-slate-200 bg-white px-4 py-2 shadow-sm">
        <Search className="h-4 w-4 text-muted-foreground" />
        <input
          className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          placeholder="Search chats, folders, projects"
        />
        <Button variant="ghost" size="icon">
          <Mic className="h-4 w-4" />
        </Button>
      </div>
      <div className="flex items-center gap-4">
        <div className="hidden items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 md:flex">
          <Crown className="h-4 w-4" />
          <span>Pro Workspace</span>
        </div>
        <Button variant="ghost" size="icon">
          <Bell className="h-5 w-5" />
        </Button>
        <Image
          src="https://images.unsplash.com/photo-1502685104226-ee32379fefbe?auto=format&fit=crop&w=200&q=80"
          alt="Avatar"
          width={40}
          height={40}
          className="h-10 w-10 rounded-full object-cover"
        />
      </div>
    </header>
  );
}
