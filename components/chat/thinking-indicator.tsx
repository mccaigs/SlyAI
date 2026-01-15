"use client";

import { motion } from "framer-motion";

interface ThinkingIndicatorProps {
  className?: string;
}

export function ThinkingIndicator({ className }: ThinkingIndicatorProps) {
  return (
    <div className={className}>
      <span className="text-muted-foreground">StudentlyAI is thinking</span>
      <motion.span
        className="inline-flex ml-0.5"
        initial="start"
        animate="end"
        variants={{
          start: {},
          end: {},
        }}
      >
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            className="inline-block w-1 h-1 mx-0.5 rounded-full bg-muted-foreground"
            variants={{
              start: { opacity: 0.3, scale: 0.8 },
              end: { opacity: 1, scale: 1 },
            }}
            transition={{
              duration: 0.5,
              repeat: Infinity,
              repeatType: "reverse",
              delay: i * 0.15,
              ease: "easeInOut",
            }}
          />
        ))}
      </motion.span>
    </div>
  );
}
