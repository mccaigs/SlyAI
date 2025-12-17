import { create } from "zustand";

export type SlashCommand = {
  id: string;
  label: string;
  description: string;
  category: string;
  insertText: string;
};

export const slashCommands: SlashCommand[] = [
  { id: "deepsearch", label: "DeepSearch topic", description: "Launch research pipeline", category: "Research", insertText: "/deepsearch " },
  { id: "summarise", label: "Summarise PDF", description: "Upload and summarise a paper", category: "Research", insertText: "/summarise " },
  { id: "cite", label: "Cite source", description: "Insert Harvard/APA citation", category: "Research", insertText: "/cite " },
  { id: "brainstorm", label: "Brainstorm", description: "Generate ideas collaboratively", category: "Create", insertText: "/brainstorm " },
  { id: "design", label: "Design brief", description: "Structure a design review", category: "Create", insertText: "/design " },
  { id: "image", label: "Create image", description: "Invoke image agent", category: "Create", insertText: "/image " },
  { id: "agent", label: "Switch agent", description: "Swap the active agent", category: "Control", insertText: "/agent " },
  { id: "think", label: "Think mode", description: "Enable reasoning focus", category: "Control", insertText: "/think " },
  { id: "compare", label: "Compare", description: "Compare two sources", category: "Control", insertText: "/compare " },
];

type SlashMenuState = {
  open: boolean;
  query: string;
  highlightedIndex: number;
  openMenu: (initialQuery?: string) => void;
  closeMenu: () => void;
  setQuery: (query: string) => void;
  highlightNext: (total: number) => void;
  highlightPrev: (total: number) => void;
  setHighlightedIndex: (index: number) => void;
};

export const useSlashMenu = create<SlashMenuState>((set) => ({
  open: false,
  query: "",
  highlightedIndex: 0,
  openMenu: (initialQuery = "") => set({ open: true, query: initialQuery, highlightedIndex: 0 }),
  closeMenu: () => set({ open: false, query: "", highlightedIndex: 0 }),
  setQuery: (query) => set({ query, highlightedIndex: 0 }),
  highlightNext: (total) =>
    set((state) => ({ highlightedIndex: total === 0 ? 0 : (state.highlightedIndex + 1) % total })),
  highlightPrev: (total) =>
    set((state) => ({ highlightedIndex: total === 0 ? 0 : (state.highlightedIndex - 1 + total) % total })),
  setHighlightedIndex: (index) => set({ highlightedIndex: index }),
}));
