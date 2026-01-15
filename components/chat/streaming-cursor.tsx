"use client";

import { motion } from "framer-motion";

interface StreamingCursorProps {
  className?: string;
}

export function StreamingCursor({ className }: StreamingCursorProps) {
  return (
    <motion.span
      className={className}
      initial={{ opacity: 1 }}
      animate={{ opacity: [1, 0.4, 1] }}
      transition={{
        duration: 0.8,
        repeat: Infinity,
        ease: "easeInOut",
      }}
      aria-hidden="true"
    >
      ▍
    </motion.span>
  );
}
