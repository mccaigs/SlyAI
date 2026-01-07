/**
 * Writing Style Analyzer
 * 
 * Performs comprehensive analysis of writing samples to extract:
 * - Spelling conventions (British vs American)
 * - Formality and tone
 * - Sentence and paragraph structure
 * - Vocabulary sophistication
 * - Voice patterns (active vs passive)
 * - Structural patterns
 * 
 * This analysis feeds into the AIWritingProfile which personalises all AI outputs.
 */

import type { AIWritingAnalysis } from "./types";

// British vs American spelling pairs
const SPELLING_PAIRS = [
  { british: /\bcolour\b/gi, american: /\bcolor\b/gi },
  { british: /\bfavour\b/gi, american: /\bfavor\b/gi },
  { british: /\bhonour\b/gi, american: /\bhonor\b/gi },
  { british: /\blabour\b/gi, american: /\blabor\b/gi },
  { british: /\bcentre\b/gi, american: /\bcenter\b/gi },
  { british: /\btheatre\b/gi, american: /\btheater\b/gi },
  { british: /\blitre\b/gi, american: /\bliter\b/gi },
  { british: /\bmetre\b/gi, american: /\bmeter\b/gi },
  { british: /\borganise\b/gi, american: /\borganize\b/gi },
  { british: /\brecognise\b/gi, american: /\brecognize\b/gi },
  { british: /\brealise\b/gi, american: /\brealize\b/gi },
  { british: /\banalyse\b/gi, american: /\banalyze\b/gi },
  { british: /\bprogramme\b/gi, american: /\bprogram\b/gi },
  { british: /\bdialogue\b/gi, american: /\bdialog\b/gi },
  { british: /\bcatalogue\b/gi, american: /\bcatalog\b/gi },
  { british: /\bdefence\b/gi, american: /\bdefense\b/gi },
  { british: /\boffence\b/gi, american: /\boffense\b/gi },
  { british: /\blicence\b/gi, american: /\blicense\b/gi },
  { british: /\bpractise\b/gi, american: /\bpractice\b/gi },
  { british: /\btravelling\b/gi, american: /\btraveling\b/gi },
  { british: /\bcancelled\b/gi, american: /\bcanceled\b/gi },
  { british: /\bjudgement\b/gi, american: /\bjudgment\b/gi },
  { british: /\backnowledgement\b/gi, american: /\backnowledgment\b/gi },
  { british: /\bgrey\b/gi, american: /\bgray\b/gi },
  { british: /\bwhilst\b/gi, american: /\bwhile\b/gi },
  { british: /\bamongst\b/gi, american: /\bamong\b/gi },
  { british: /\btowards\b/gi, american: /\btoward\b/gi },
];

// Formal academic indicators
const FORMAL_INDICATORS = [
  /\btherefore\b/gi,
  /\bconsequently\b/gi,
  /\bmoreover\b/gi,
  /\bfurthermore\b/gi,
  /\bnevertheless\b/gi,
  /\bnotwithstanding\b/gi,
  /\bhence\b/gi,
  /\bthus\b/gi,
  /\baccordingly\b/gi,
  /\bsubsequently\b/gi,
  /\bhowever\b/gi,
  /\bnonetheless\b/gi,
  /\bwhereas\b/gi,
  /\bconversely\b/gi,
  /\balbeit\b/gi,
];

// Informal indicators
const INFORMAL_INDICATORS = [
  /\bcan't\b/gi,
  /\bwon't\b/gi,
  /\bdon't\b/gi,
  /\bisn't\b/gi,
  /\baren't\b/gi,
  /\bhasn't\b/gi,
  /\bhaven't\b/gi,
  /\bwouldn't\b/gi,
  /\bcouldn't\b/gi,
  /\bshouldn't\b/gi,
  /\bdidn't\b/gi,
  /\bwasn't\b/gi,
  /\bweren't\b/gi,
  /\bit's\b/gi,
  /\bthat's\b/gi,
  /\bthere's\b/gi,
  /\bI'm\b/gi,
  /\bwe're\b/gi,
  /\bthey're\b/gi,
  /\byou're\b/gi,
  /\bkind of\b/gi,
  /\bsort of\b/gi,
  /\ba lot\b/gi,
  /\bbasically\b/gi,
  /\bactually\b/gi,
];

// Passive voice patterns
const PASSIVE_PATTERNS = [
  /\b(is|are|was|were|been|being|be)\s+(being\s+)?\w+ed\b/gi,
  /\b(is|are|was|were|been|being|be)\s+(being\s+)?\w+en\b/gi,
  /\bit (is|was|has been) (shown|demonstrated|argued|suggested|found|observed)/gi,
];

// Academic hedging language
const HEDGING_PATTERNS = [
  /\b(may|might|could|would|should)\s+\w+/gi,
  /\b(appears|seems|suggests|indicates|implies)\s+/gi,
  /\b(possibly|probably|perhaps|likely|unlikely)\b/gi,
  /\b(in general|generally speaking|to some extent|in most cases)\b/gi,
];

// Topic sentence patterns
const TOPIC_SENTENCE_PATTERNS = [
  /^(This|The|However|Furthermore|Moreover|In addition|Firstly|Secondly|Finally)/i,
  /^(One|Another|A key|An important|The main|The primary)/i,
];

// Advanced vocabulary (common academic words)
const ADVANCED_VOCABULARY = [
  /\bparadigm\b/gi,
  /\bdichotomy\b/gi,
  /\bepistemic\b/gi,
  /\bontological\b/gi,
  /\bheuristic\b/gi,
  /\bsynthesis\b/gi,
  /\banalogous\b/gi,
  /\bexemplify\b/gi,
  /\belucid(ate)?\b/gi,
  /\bexacerbate\b/gi,
  /\bpreclude\b/gi,
  /\bameliorate\b/gi,
  /\bconcomitant\b/gi,
  /\bpredicate\b/gi,
  /\bpostulate\b/gi,
  /\bextrapolate\b/gi,
  /\bjuxtapose\b/gi,
  /\bphenomen(on|a)\b/gi,
  /\bcorrelat(e|ion)\b/gi,
  /\bimplication\b/gi,
  /\bframework\b/gi,
  /\bmethodology\b/gi,
  /\btheoretical\b/gi,
  /\bempirical\b/gi,
  /\bqualitative\b/gi,
  /\bquantitative\b/gi,
];

export async function analyzeWritingStyle(
  text: string,
  totalWordCount: number,
  sampleCount: number
): Promise<AIWritingAnalysis> {
  // Basic text parsing
  const words = text.split(/\s+/).filter((w) => w.length > 0);
  const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 0);
  const paragraphs = text.split(/\n\s*\n/).filter((p) => p.trim().length > 0);

  // Spelling convention detection
  const spellingResult = detectSpellingConvention(text);

  // Formality analysis
  const formalityScore = calculateFormalityScore(text, words.length);

  // Sentence complexity
  const sentenceComplexity = calculateSentenceComplexity(sentences, words.length);

  // Vocabulary level
  const vocabularyLevel = calculateVocabularyLevel(text, words);

  // Passive voice ratio
  const passiveVoiceRatio = calculatePassiveVoiceRatio(text, sentences.length);

  // Tone detection
  const toneDescriptor = detectTone(formalityScore, vocabularyLevel, passiveVoiceRatio);

  // Structural patterns
  const structuralPatterns = detectStructuralPatterns(text, sentences, paragraphs);

  // Statistical markers
  const avgSentenceLength = words.length / Math.max(sentences.length, 1);
  const avgParagraphLength = sentences.length / Math.max(paragraphs.length, 1);
  const avgWordLength = words.reduce((sum, w) => sum + w.replace(/[^a-zA-Z]/g, "").length, 0) / words.length;

  // Consistency score based on sample size and variation
  const consistencyScore = calculateConsistencyScore(sampleCount, totalWordCount);

  // Confidence score based on data quality
  const confidenceScore = calculateConfidenceScore(totalWordCount, sampleCount, sentences.length);

  return {
    spellingConvention: spellingResult,
    formalityScore,
    sentenceComplexity,
    vocabularyLevel,
    passiveVoiceRatio,
    toneDescriptor,
    structuralPatterns,
    avgSentenceLength,
    avgParagraphLength,
    avgWordLength,
    consistencyScore,
    confidenceScore,
  };
}

function detectSpellingConvention(text: string): "british" | "american" | "mixed" {
  let britishCount = 0;
  let americanCount = 0;

  for (const pair of SPELLING_PAIRS) {
    const britishMatches = text.match(pair.british);
    const americanMatches = text.match(pair.american);
    
    if (britishMatches) britishCount += britishMatches.length;
    if (americanMatches) americanCount += americanMatches.length;
  }

  const total = britishCount + americanCount;
  if (total === 0) return "mixed";
  
  const britishRatio = britishCount / total;
  if (britishRatio > 0.7) return "british";
  if (britishRatio < 0.3) return "american";
  return "mixed";
}

function calculateFormalityScore(text: string, wordCount: number): number {
  let formalCount = 0;
  let informalCount = 0;

  for (const pattern of FORMAL_INDICATORS) {
    const matches = text.match(pattern);
    if (matches) formalCount += matches.length;
  }

  for (const pattern of INFORMAL_INDICATORS) {
    const matches = text.match(pattern);
    if (matches) informalCount += matches.length;
  }

  // Normalize by word count
  const formalDensity = formalCount / (wordCount / 1000);
  const informalDensity = informalCount / (wordCount / 1000);

  // Calculate score: 0 (informal) to 1 (formal)
  if (formalDensity + informalDensity === 0) return 0.5;
  
  const ratio = formalDensity / (formalDensity + informalDensity);
  
  // Additional boost for lack of contractions
  const contractionCount = informalCount;
  const contractionPenalty = Math.min(contractionCount / (wordCount / 100), 0.3);
  
  return Math.max(0, Math.min(1, ratio - contractionPenalty + 0.2));
}

function calculateSentenceComplexity(sentences: string[], totalWords: number): number {
  if (sentences.length === 0) return 0.5;

  const avgLength = totalWords / sentences.length;
  
  // Count complex sentence indicators
  let complexityIndicators = 0;
  for (const sentence of sentences) {
    // Subordinate clauses
    if (/\b(which|that|who|whom|whose|where|when|while|although|because|since|if|unless)\b/i.test(sentence)) {
      complexityIndicators++;
    }
    // Multiple clauses (semicolons, colons)
    if (/[;:]/.test(sentence)) {
      complexityIndicators++;
    }
    // Parenthetical expressions
    if (/\([^)]+\)/.test(sentence)) {
      complexityIndicators++;
    }
  }

  const complexityRatio = complexityIndicators / sentences.length;
  
  // Combine length and structural complexity
  // Short sentences (< 15 words) = simple, Long sentences (> 30 words) = complex
  const lengthScore = Math.min(1, Math.max(0, (avgLength - 10) / 25));
  const structureScore = Math.min(1, complexityRatio);

  return (lengthScore * 0.4 + structureScore * 0.6);
}

function calculateVocabularyLevel(text: string, words: string[]): number {
  let advancedCount = 0;

  for (const pattern of ADVANCED_VOCABULARY) {
    const matches = text.match(pattern);
    if (matches) advancedCount += matches.length;
  }

  // Calculate type-token ratio (vocabulary diversity)
  const uniqueWords = new Set(words.map((w) => w.toLowerCase().replace(/[^a-zA-Z]/g, "")));
  const typeTokenRatio = uniqueWords.size / words.length;

  // Calculate average word length (longer words tend to be more sophisticated)
  const avgWordLength = words.reduce((sum, w) => {
    const clean = w.replace(/[^a-zA-Z]/g, "");
    return sum + clean.length;
  }, 0) / words.length;

  // Combine metrics
  const advancedDensity = Math.min(1, advancedCount / (words.length / 500));
  const diversityScore = Math.min(1, typeTokenRatio * 2);
  const lengthScore = Math.min(1, (avgWordLength - 3) / 5);

  return (advancedDensity * 0.4 + diversityScore * 0.3 + lengthScore * 0.3);
}

function calculatePassiveVoiceRatio(text: string, sentenceCount: number): number {
  if (sentenceCount === 0) return 0;

  let passiveCount = 0;
  for (const pattern of PASSIVE_PATTERNS) {
    const matches = text.match(pattern);
    if (matches) passiveCount += matches.length;
  }

  // Normalize: typical academic writing has ~20-30% passive voice
  return Math.min(1, passiveCount / sentenceCount);
}

function detectTone(
  formalityScore: number,
  vocabularyLevel: number,
  passiveVoiceRatio: number
): string {
  // Determine primary tone descriptor
  if (formalityScore > 0.7 && vocabularyLevel > 0.6) {
    if (passiveVoiceRatio > 0.3) {
      return "scholarly";
    }
    return "authoritative";
  }
  
  if (formalityScore > 0.5 && vocabularyLevel > 0.4) {
    return "analytical";
  }
  
  if (formalityScore > 0.3) {
    return "professional";
  }
  
  if (vocabularyLevel > 0.5) {
    return "articulate";
  }
  
  return "conversational";
}

function detectStructuralPatterns(
  text: string,
  sentences: string[],
  paragraphs: string[]
): string[] {
  const patterns: string[] = [];

  // Check for topic sentences
  let topicSentenceCount = 0;
  for (const para of paragraphs) {
    const firstSentence = para.split(/[.!?]/)[0] || "";
    for (const pattern of TOPIC_SENTENCE_PATTERNS) {
      if (pattern.test(firstSentence.trim())) {
        topicSentenceCount++;
        break;
      }
    }
  }
  if (topicSentenceCount > paragraphs.length * 0.5) {
    patterns.push("Uses clear topic sentences");
  }

  // Check for hedging language
  let hedgingCount = 0;
  for (const pattern of HEDGING_PATTERNS) {
    const matches = text.match(pattern);
    if (matches) hedgingCount += matches.length;
  }
  if (hedgingCount > sentences.length * 0.1) {
    patterns.push("Employs academic hedging");
  }

  // Check for signposting
  const signposts = text.match(/\b(firstly|secondly|thirdly|finally|in conclusion|to summarize|in summary)\b/gi);
  if (signposts && signposts.length > 2) {
    patterns.push("Uses clear signposting");
  }

  // Check for citation-style references
  const citationPatterns = text.match(/\([^)]*\d{4}[^)]*\)|\[[^\]]*\d+[^\]]*\]/g);
  if (citationPatterns && citationPatterns.length > 2) {
    patterns.push("Incorporates in-text citations");
  }

  // Check for evidence-based arguments
  const evidenceMarkers = text.match(/\b(according to|research shows|studies suggest|evidence indicates|data demonstrates)\b/gi);
  if (evidenceMarkers && evidenceMarkers.length > 1) {
    patterns.push("Supports claims with evidence");
  }

  // Check for balanced argumentation
  const counterarguments = text.match(/\b(however|on the other hand|conversely|critics argue|alternatively)\b/gi);
  if (counterarguments && counterarguments.length > 1) {
    patterns.push("Presents balanced arguments");
  }

  // Check for clear paragraph structure
  if (paragraphs.length > 3) {
    const avgParaLength = sentences.length / paragraphs.length;
    if (avgParaLength >= 3 && avgParaLength <= 8) {
      patterns.push("Well-structured paragraphs");
    }
  }

  return patterns.slice(0, 6); // Return top 6 patterns
}

function calculateConsistencyScore(sampleCount: number, totalWordCount: number): number {
  // More samples and words = higher confidence in consistency
  const sampleScore = Math.min(1, sampleCount / 3);
  const wordScore = Math.min(1, totalWordCount / 2000);
  
  return (sampleScore * 0.4 + wordScore * 0.6);
}

function calculateConfidenceScore(
  totalWordCount: number,
  sampleCount: number,
  sentenceCount: number
): number {
  // Base confidence on data quality
  const wordConfidence = Math.min(1, totalWordCount / 1500);
  const sampleConfidence = Math.min(1, sampleCount / 2);
  const sentenceConfidence = Math.min(1, sentenceCount / 50);

  // Weighted average
  return (wordConfidence * 0.5 + sampleConfidence * 0.3 + sentenceConfidence * 0.2);
}
