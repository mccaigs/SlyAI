"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  BookOpen, 
  BrainCircuit, 
  Clock, 
  Layers, 
  Loader2, 
  Sparkles,
  CheckCircle2
} from "lucide-react";
import { generateStudyPlan, type StudyPlan } from "./actions";
import { Button } from "@/components/ui/button";

export function StudyClient() {
  const [topic, setTopic] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [plan, setPlan] = useState<StudyPlan | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async () => {
    if (!topic.trim()) return;

    setIsGenerating(true);
    setError(null);
    setPlan(null);

    try {
      const result = await generateStudyPlan(topic);
      
      if (result.success && result.plan) {
        setPlan(result.plan);
      } else {
        setError(result.error || "Failed to generate plan");
      }
    } catch (err) {
      setError("An unexpected error occurred");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-3xl space-y-8">
      {/* Header Section */}
      <div className="text-center space-y-4">
        <div className="inline-flex items-center justify-center p-3 rounded-full bg-primary/10 mb-4">
          <BrainCircuit className="w-8 h-8 text-primary" />
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">AI Study Planner</h1>
        <p className="text-muted-foreground max-w-lg mx-auto">
          Enter a topic you want to master. We'll create a personalized study plan adapted to your learning style and needs.
        </p>
      </div>

      {/* Input Section */}
      <div className="bg-card border border-border rounded-2xl p-2 shadow-sm">
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g., Photosynthesis, World War II, Calculus Differentiation..."
            className="flex-1 bg-transparent px-4 py-3 text-foreground placeholder:text-muted-foreground focus:outline-none"
            onKeyDown={(e) => e.key === "Enter" && handleGenerate()}
          />
          <Button 
            onClick={handleGenerate} 
            disabled={!topic.trim() || isGenerating}
            className="rounded-xl px-6 py-6"
          >
            {isGenerating ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Creating Plan...
              </>
            ) : (
              <>
                <Sparkles className="mr-2 h-4 w-4" />
                Generate Plan
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-4 rounded-xl bg-destructive/10 text-destructive border border-destructive/20 text-center"
        >
          {error}
        </motion.div>
      )}

      {/* Plan Display */}
      <AnimatePresence mode="wait">
        {plan && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-6"
          >
            {/* Plan Header */}
            <div className="bg-card border border-border rounded-2xl p-6 sm:p-8 shadow-sm">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
                <div>
                  <h2 className="text-2xl font-bold text-foreground">{plan.title}</h2>
                  <div className="flex items-center gap-2 mt-2">
                    <span className={`px-3 py-1 rounded-full text-xs font-medium border ${
                      plan.difficulty === 'Beginner' ? 'bg-green-500/10 text-green-500 border-green-500/20' :
                      plan.difficulty === 'Intermediate' ? 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20' :
                      'bg-red-500/10 text-red-500 border-red-500/20'
                    }`}>
                      {plan.difficulty}
                    </span>
                    <span className="text-muted-foreground text-sm flex items-center gap-1">
                      <Layers className="w-4 h-4" /> {plan.modules.length} Modules
                    </span>
                  </div>
                </div>
                <Button variant="outline" onClick={() => setPlan(null)}>
                  New Plan
                </Button>
              </div>
              
              <p className="text-muted-foreground leading-relaxed">
                {plan.summary}
              </p>
            </div>

            {/* Modules List */}
            <div className="grid gap-6">
              {plan.modules.map((module, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.1 }}
                  className="bg-card/50 border border-border/50 rounded-xl p-6 hover:bg-card transition-colors"
                >
                  <div className="flex items-start gap-4">
                    <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-sm">
                      {index + 1}
                    </div>
                    <div className="flex-1 space-y-4">
                      <div>
                        <div className="flex items-center justify-between gap-4">
                          <h3 className="text-lg font-semibold text-foreground">{module.title}</h3>
                          <span className="text-xs font-medium text-muted-foreground flex items-center gap-1 bg-muted px-2 py-1 rounded-md">
                            <Clock className="w-3 h-3" /> {module.duration}
                          </span>
                        </div>
                        <p className="text-muted-foreground text-sm mt-1">{module.description}</p>
                      </div>

                      {/* Activities */}
                      <div className="bg-muted/30 rounded-lg p-4 space-y-3">
                        <h4 className="text-sm font-semibold flex items-center gap-2">
                          <BookOpen className="w-4 h-4 text-primary" /> Activities
                        </h4>
                        <ul className="space-y-2">
                          {module.activities.map((activity, i) => (
                            <li key={i} className="text-sm text-muted-foreground flex items-start gap-2">
                              <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0 mt-0.5" />
                              {activity}
                            </li>
                          ))}
                        </ul>
                      </div>

                      {/* Resources */}
                      <div className="flex flex-wrap gap-2">
                        {module.resources.map((resource, i) => (
                          <span key={i} className="text-xs border border-border rounded-md px-2 py-1 text-muted-foreground bg-background">
                            {resource}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
