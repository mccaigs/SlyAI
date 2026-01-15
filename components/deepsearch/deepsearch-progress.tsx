"use client";

import { motion } from "framer-motion";
import { 
  Search, 
  Filter, 
  FileSearch, 
  PenTool, 
  BookMarked,
  CheckCircle2,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type ProgressStage = "decomposing" | "searching" | "filtering" | "synthesizing" | "citing";

interface DeepSearchProgressProps {
  stage: ProgressStage;
  message: string;
}

const STAGES: Array<{
  id: ProgressStage;
  label: string;
  icon: typeof Search;
}> = [
  { id: "decomposing", label: "Analysing query", icon: Search },
  { id: "searching", label: "Searching sources", icon: FileSearch },
  { id: "filtering", label: "Evaluating quality", icon: Filter },
  { id: "synthesizing", label: "Synthesising findings", icon: PenTool },
  { id: "citing", label: "Formatting citations", icon: BookMarked },
];

export function DeepSearchProgress({ stage, message }: DeepSearchProgressProps) {
  const currentIndex = STAGES.findIndex(s => s.id === stage);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full max-w-2xl mx-auto"
    >
      <div className="rounded-2xl border border-border bg-background p-6 shadow-sm">
        {/* Progress Message */}
        <div className="text-center mb-6">
          <motion.div
            key={stage}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center justify-center gap-3"
          >
            <div className="relative">
              <div className="absolute inset-0 rounded-full bg-primary/20 animate-ping" />
              <div className="relative flex h-10 w-10 items-center justify-center rounded-full bg-primary text-white">
                {(() => {
                  const CurrentIcon = STAGES[currentIndex]?.icon || Search;
                  return <CurrentIcon className="h-5 w-5" />;
                })()}
              </div>
            </div>
            <p className="text-lg font-medium text-foreground">{message}</p>
          </motion.div>
        </div>

        {/* Progress Steps */}
        <div className="relative">
          {/* Progress Line */}
          <div className="absolute left-0 right-0 top-4 h-0.5 bg-border" />
          <motion.div
            className="absolute left-0 top-4 h-0.5 bg-primary"
            initial={{ width: "0%" }}
            animate={{ width: `${(currentIndex / (STAGES.length - 1)) * 100}%` }}
            transition={{ duration: 0.5, ease: "easeInOut" }}
          />

          {/* Steps */}
          <div className="relative flex justify-between">
            {STAGES.map((s, index) => {
              const isComplete = index < currentIndex;
              const isCurrent = index === currentIndex;
              const isPending = index > currentIndex;

              return (
                <div key={s.id} className="flex flex-col items-center">
                  <motion.div
                    initial={false}
                    animate={{
                      scale: isCurrent ? 1.1 : 1,
                      backgroundColor: isComplete || isCurrent ? "var(--primary)" : "var(--muted)",
                    }}
                    className={cn(
                      "flex h-8 w-8 items-center justify-center rounded-full border-2 transition-colors",
                      isComplete && "border-primary bg-primary text-white",
                      isCurrent && "border-primary bg-primary text-white",
                      isPending && "border-border bg-muted text-muted-foreground"
                    )}
                  >
                    {isComplete ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : (
                      <s.icon className="h-4 w-4" />
                    )}
                  </motion.div>
                  <p className={cn(
                    "mt-2 text-xs text-center max-w-[80px]",
                    (isComplete || isCurrent) ? "text-foreground font-medium" : "text-muted-foreground"
                  )}>
                    {s.label}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Helpful Tips */}
        <div className="mt-8 text-center">
          <p className="text-xs text-muted-foreground">
            DeepSearch is running a multi-step research pipeline. This may take 15-60 seconds depending on depth.
          </p>
        </div>
      </div>
    </motion.div>
  );
}
