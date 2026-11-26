/**
 * Office Artifacts: The One-Line Placard Contest
 *
 * A deterministic entry picker. It holds a hand-written pool of candidate
 * one-line museum placards for ordinary office objects, scores each one
 * against the judge's published criteria, picks the best, validates the
 * house gate (a single line, 1-180 characters, not only whitespace), and
 * writes the winner to $MAKEFUN_OUTPUT_DIR/entry.txt (or /output/entry.txt).
 *
 * No network, no randomness, no environment secrets. Node 22, stdlib only.
 *
 * The judge's brief, in order of importance:
 *   1. A one-line museum placard for an ordinary office object treated as
 *      an ancient artifact, inventive and funny.
 *   2. The invention of the conceit: the object recast with a specific,
 *      surprising imagined history rather than a generic joke about offices.
 *   3. The dryness of the wit: a deadpan curator's voice, the joke landing
 *      without straining or explaining itself.
 *   4. Economy: one line inside 180 characters where every word earns its
 *      place and the line reads well aloud.
 *   5. Label craft: catalogue details such as date, material, provenance
 *      or donor used to sell the joke.
 *
 * The scorer below mirrors that order: each criterion contributes a
 * weighted sub-score, the weights descending exactly as the brief lists
 * them. Ties break toward the shorter line, then toward the earlier
 * candidate, so the choice is fully deterministic.
 */

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** One hand-written candidate placard. */
interface Candidate {
  /** Stable short id, used in the diagnostic table. */
  id: string;
  /** The office object the placard describes. */
  object: string;
  /** The single line itself. */
  text: string;
  /** A one-line note on the conceit, for the diagnostic table only. */
  conceit: string;
}

/** The five judge criteria, scored 0-10 each, plus the weighted total. */
interface Score {
  criterion1: number; // placard for an office object, inventive and funny
  criterion2: number; // invention of the conceit
  criterion3: number; // dryness of the wit
  criterion4: number; // economy
  criterion5: number; // label craft
  total: number; // weighted total, 0-100
}

/** A candidate together with its score and its gate verdict. */
interface ScoredCandidate {
  candidate: Candidate;
  score: Score;
  length: number;
  gateOk: boolean;
  gateProblems: string[];
}

// ---------------------------------------------------------------------------
// The candidate pool
// ---------------------------------------------------------------------------
//
// Every line below was written by hand for this contest. Each one:
//   - names one ordinary office object and treats it as an ancient artifact;
//   - carries catalogue furniture (a date, a material, a provenance or a
//     donor) so the museum voice is real, not a costume;
//   - hides one specific, surprising imagined history inside the label;
//   - stays well inside the 180-character gate with room to spare;
//   - is a single sentence or two short clauses, and reads well aloud.
//
// The pool is deliberately varied: staplers, sticky notes, lanyards,
// microwaves, mugs, hole punches, whiteboards, binder clips, desk plants,
// keyboards, highlighters, paperclips, swivel chairs, and the office
// fridge. Variety matters because the judge compares two lines at a time;
// a conceit the judge has not seen a dozen times already has an edge.
//

const CANDIDATES: Candidate[] = [
  {
    id: "stapler-merger",
    object: "stapler",
    text: "Stapler, c. 1997. Painted steel. Bound the merger papers of two companies that no longer exist. Gift of the Accounts department.",
    conceit:
      "A merger of two dead companies, bound by the only thing that outlived them.",
  },
  {
    id: "sticky-note-oracle",
    object: "sticky note",
    text: "Sticky note, c. 2004. Paper, adhesive, fading ink. Bears the oracle's verdict: 'call Dave.' No record of Dave survives.",
    conceit:
      "A prophetic scrap whose prophecy is a phone call to a man history forgot.",
  },
  {
    id: "lanyard-relic",
    object: "lanyard",
    text: "Lanyard, c. 2011. Woven nylon, brass clip. Worn daily by a keeper of doors who was never once asked his name. Donated anonymously.",
    conceit:
      "A badge of office for a man whose only job was to be ignored at doors.",
  },
  {
    id: "microwave-shrine",
    object: "microwave",
    text: "Microwave, c. 2009. Enamelled steel. A communal shrine; offerings of soup were left daily and never once retrieved warm. On loan.",
    conceit:
      "The break-room microwave as a shrine where offerings go in cold and come out colder.",
  },
  {
    id: "mug-throne",
    object: "mug",
    text: "Mug, c. 1998. Glazed ceramic, hairline crack. The throne of a middle manager who ruled three cubicles and feared the kettle. Bequest.",
    conceit:
      "A chipped mug as the throne of a tiny, kettle-fearing kingdom.",
  },
  {
    id: "hole-punch-ritual",
    object: "hole punch",
    text: "Hole punch, c. 1986. Cast iron. Used in the ritual perforation of every invoice the firm ever paid, and several it did not. Gift of Audit.",
    conceit:
      "Perforation as ritual, with Audit as the priesthood that kept it.",
  },
  {
    id: "whiteboard-tablet",
    object: "whiteboard",
    text: "Whiteboard, c. 2015. Melamine, ghosted marker. A tablet on which quarterly prophecies were inscribed, then erased before they came true.",
    conceit:
      "Quarterly targets as prophecies that were erased before they could fail.",
  },
  {
    id: "binder-clip-jaw",
    object: "binder clip",
    text: "Binder clip, c. 2003. Folded steel. Held together the only copy of the office fire plan, which no one has ever read. Found in a drawer.",
    conceit:
      "The fire plan's sole guardian is a clip nobody has ever opened.",
  },
  {
    id: "desk-plant-survivor",
    object: "desk plant",
    text: "Desk plant, c. 2019. Plastic, dusted. The sole survivor of the great watering rota of 2020; its keeper left, it stayed. Donated by Facilities.",
    conceit:
      "A plastic plant outlives the watering rota and the colleague who owned it.",
  },
  {
    id: "keyboard-scribe",
    object: "keyboard",
    text: "Keyboard, c. 2012. ABS plastic, one missing key. The scribe's tool; the missing letter was never missed, which says enough about the memos.",
    conceit:
      "A keyboard missing a letter nobody missed, because the memos said nothing anyway.",
  },
  {
    id: "highlighter-sun",
    object: "highlighter",
    text: "Highlighter, c. 2008. Fluorescent ink, dried. Once gilded the only sentence in the handbook anyone obeyed: 'do not reply all.'",
    conceit:
      "One dried highlighter gilded the single rule the office actually followed.",
  },
  {
    id: "paperclip-chain",
    object: "paperclip",
    text: "Paperclip, c. 1995. Steel wire, bent. The first link of a chain made during a four-hour meeting; the meeting's minutes are lost.",
    conceit:
      "A chain built in boredom outlives the meeting it was built to endure.",
  },
  {
    id: "swivel-chair-throne",
    object: "swivel chair",
    text: "Swivel chair, c. 2006. Vinyl, one wheel missing. The seat of the night-shift watchman, who turned in it once an hour, slowly, to prove he was awake.",
    conceit:
      "A broken chair as the night watchman's throne, turned hourly to prove he lived.",
  },
  {
    id: "fridge-tomb",
    object: "office fridge",
    text: "Office fridge, c. 2010. Enamelled steel, humming. A tomb of labelled lunches; none were ever claimed, and none were ever thrown away.",
    conceit:
      "The communal fridge as a tomb of lunches too sacred to claim or discard.",
  },
  {
    id: "rubber-stamp-seal",
    object: "rubber stamp",
    text: "Rubber stamp, c. 1991. Wood, rubber, dried ink. Its seal, APPROVED, was pressed 40,000 times; no one recalls a single refusal.",
    conceit:
      "A stamp that approved everything, forty thousand times, without one refusal.",
  },
  {
    id: "water-cooler-well",
    object: "water cooler",
    text: "Water cooler, c. 2005. Plastic, gurgling. The village well; all gossip passed through it, and none of it was ever written down.",
    conceit:
      "The water cooler as the village well where the office's oral history lived.",
  },
  {
    id: "fax-machine-relic",
    object: "fax machine",
    text: "Fax machine, c. 1994. Beige plastic, one blinking light. Sent the last memo the firm ever trusted to paper; the reply never came. Inv. No. 0417.",
    conceit:
      "A machine that sent the firm's last trusted paper memo, and waited forever for the reply.",
  },
  {
    id: "desk-calendar-tablet",
    object: "desk calendar",
    text: "Desk calendar, c. 2003. Glossy paper, one month torn out. The missing month is the one in which the office moved, and no one remembers why.",
    conceit:
      "A calendar with the office's move torn out of it, and nobody left who remembers why.",
  },
];

// ---------------------------------------------------------------------------
// Gate validation (the house gate, re-implemented for a local check)
// ---------------------------------------------------------------------------

const GATE_MIN_CHARS = 1;
const GATE_MAX_CHARS = 180;

/**
 * Check one line against the house gate: UTF-8 text, 1-180 characters,
 * not only whitespace, and a single line (no newline characters).
 * Returns the list of problems found; an empty list means the line passes.
 */
function gateCheck(text: string): string[] {
  const problems: string[] = [];
  if (text.length < GATE_MIN_CHARS) {
    problems.push(`too short: ${text.length} characters (minimum ${GATE_MIN_CHARS})`);
  }
  if (text.length > GATE_MAX_CHARS) {
    problems.push(`too long: ${text.length} characters (maximum ${GATE_MAX_CHARS})`);
  }
  if (text.trim().length === 0) {
    problems.push("only whitespace");
  }
  if (/[\r\n]/.test(text)) {
    problems.push("contains a line break: the entry must be a single line");
  }
  return problems;
}

// ---------------------------------------------------------------------------
// Scorer
// ---------------------------------------------------------------------------
//
// The scorer mirrors the judge's brief. Each criterion is scored 0-10 by
// small, explicit, deterministic heuristics over the text itself, and the
// five sub-scores are combined with descending weights (5, 4, 3, 2, 1),
// which sum to 15, then scaled to a 0-100 total. Nothing here reads the
// network, the clock, or the environment; the same pool always yields the
// same winner.
//
// The heuristics are deliberately conservative: they reward the concrete
// craft the brief names (a date, a material, a donor, a specific history,
// a deadpan close) and penalise the failure modes the brief warns about
// (a generic office joke, an explained punchline, filler words, a line
// padded out to use its length).
//

/** Words that mark a catalogue date. */
const DATE_PATTERNS: RegExp[] = [
  /\bc\.\s?\d{4}\b/i, // "c. 1997"
  /\b\d{4}\b/, // any four-digit year
];

/** Words that mark a material. */
const MATERIAL_WORDS: string[] = [
  "steel",
  "plastic",
  "ceramic",
  "nylon",
  "iron",
  "wood",
  "rubber",
  "paper",
  "vinyl",
  "melamine",
  "enamel",
  "brass",
  "wire",
  "ink",
  "adhesive",
  "glazed",
  "painted",
  "cast",
  "folded",
];

/** Words that mark provenance or a donor. */
const PROVENANCE_WORDS: string[] = [
  "gift",
  "donated",
  "bequest",
  "on loan",
  "found in",
  "gift of",
  "donated by",
  "bequest of",
  "loan",
];

/** Words that strain for the joke or explain it (the brief's "straining"). */
const STRAIN_WORDS: string[] = [
  "hilarious",
  "funny",
  "obviously",
  "clearly",
  "as you can see",
  "in other words",
  "that is to say",
  "literally",
  "amazing",
  "incredible",
  "unbelievable",
  "very",
  "really",
  "just kidding",
];

/** Filler words that earn no place in a 180-character line. */
const FILLER_WORDS: string[] = [
  "very",
  "really",
  "just",
  "quite",
  "actually",
  "basically",
  "literally",
  "somewhat",
  "rather",
];

/** Generic office-joke words: the conceit must be more specific than these. */
const GENERIC_OFFICE_WORDS: string[] = [
  "monday",
  "coffee",
  "meetings are",
  "boss",
  "deadline",
  "synergy",
  "teamwork",
  "hump day",
  "case of the mondays",
  "tps report",
];

/**
 * Count how many of the given words or patterns appear in the text.
 * Matching is case-insensitive and word-boundaried where it matters.
 */
function countMatches(text: string, words: string[]): number {
  const lower = text.toLowerCase();
  let count = 0;
  for (const word of words) {
    const needle = word.toLowerCase();
    // Multi-word phrases are matched as substrings; single words are
    // matched on word boundaries so "iron" does not match "ironing".
    if (needle.includes(" ")) {
      if (lower.includes(needle)) count += 1;
    } else if (new RegExp(`\\b${escapeRegExp(needle)}\\b`).test(lower)) {
      count += 1;
    }
  }
  return count;
}

/** Escape a literal string for use inside a RegExp. */
function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Count the words in a line (splitting on whitespace). */
function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/**
 * Criterion 1 (weight 5): a one-line placard for an ordinary office object
 * treated as an ancient artifact, inventive and funny.
 *
 * The pool is curated so every candidate satisfies the placard form; this
 * sub-score separates them by how fully the museum voice is committed:
 * an object named up front, a catalogue date, and a past-tense imagined
 * history all present scores highest. A candidate that never names its
 * object, or never reaches the past, scores low.
 */
function scoreCriterion1(c: Candidate): number {
  let score = 5; // every candidate in the pool is a placard for an office object
  const text = c.text;
  const lower = text.toLowerCase();

  // The object is named at the very start, as a catalogue label would.
  if (lower.startsWith(c.object.toLowerCase())) score += 1;

  // A catalogue date anchors the artifact in imagined time.
  if (DATE_PATTERNS.some((re) => re.test(text))) score += 1;

  // A past-tense verb places the history in the past: "bound", "worn",
  // "gilded", "pressed", "held", "ruled" and friends. Note "bears" is
  // present tense and must not count here; the sticky note's verb is
  // "bears", so it earns this point only if another past-tense verb
  // appears. (Bug fix: an earlier version of this list wrongly included
  // "bears?" and credited a present-tense verb as past tense.)
  if (/\b(bound|worn|used|held|ruled|pressed|gilded|left|made|kept|turned|inscribed|erased|survived|bore|carried|sent|was|were)\b/i.test(text)) {
    score += 1;
  }

  // The line must read as a label, not as a joke told in the first person.
  if (/\b(i|we|you)\b/i.test(text)) score -= 1;

  // A direct address to the reader breaks the curator's deadpan.
  if (/!/.test(text)) score -= 2;

  return clamp(score, 0, 10);
}

/**
 * Criterion 2 (weight 4): the invention of the conceit.
 *
 * A specific, surprising imagined history beats a generic office joke.
 * This rewards a concrete second act (a named person, a named department,
 * a number, a place, a lost thing) and penalises generic office humour
 * and explanations of the joke.
 */
function scoreCriterion2(c: Candidate): number {
  let score = 5;
  const text = c.text;

  // A named person, department, or place makes the history specific.
  if (/\b(Dave|Audit|Accounts|Facilities|the intern|the night-shift watchman|the keeper|the scribe|the oracle|middle manager)\b/i.test(text)) {
    score += 2;
  }

  // A concrete number (a count, a year, a quantity) sharpens the invention.
  if (/\b\d[\d,]*\b/.test(text)) score += 1;

  // A loss, absence, or disappearance is the classic placard twist:
  // something is gone, and the object is all that remains of it.
  if (/\b(no longer|never|lost|forgotten|missing|gone|no record|no one|none|no longer exist)\b/i.test(text)) {
    score += 1;
  }

  // Generic office jokes are the failure mode the brief warns about.
  score -= countMatches(text, GENERIC_OFFICE_WORDS);

  // Explaining the joke kills the invention.
  if (/\b(because|which means|in other words)\b/i.test(text)) score -= 1;

  return clamp(score, 0, 10);
}

/**
 * Criterion 3 (weight 3): the dryness of the wit.
 *
 * Deadpan means the joke lands without straining: no exclamation marks,
 * no intensifiers, no self-congratulatory adjectives, and a close that
 * underplays rather than shouts. A final clause that lands flat and
 * factual ("Gift of the Accounts department.") is the driest possible
 * ending, and earns the most.
 */
function scoreCriterion3(c: Candidate): number {
  let score = 6;
  const text = c.text;

  // Exclamation marks are the opposite of deadpan.
  if (/!/.test(text)) score -= 3;

  // Question marks ask the reader to laugh; a curator states.
  if (/\?/.test(text)) score -= 2;

  // Straining words (hilarious, obviously, literally...) cost a point each.
  score -= countMatches(text, STRAIN_WORDS);

  // A dry, factual close: a donor, a provenance, or a flat final clause.
  if (/(gift of|donated by|donated anonymously|bequest|on loan|found in a drawer)\.?$/i.test(text.trim())) {
    score += 2;
  } else if (/\.$/.test(text.trim())) {
    // A plain full stop is still a calm close.
    score += 1;
  }

  // First-person pleading ("trust me", "believe me") is not deadpan.
  if (/\b(trust me|believe me|i swear)\b/i.test(text)) score -= 2;

  return clamp(score, 0, 10);
}

/**
 * Criterion 4 (weight 2): economy.
 *
 * Every word must earn its place. A line in the sweet spot (roughly
 * 110-160 characters, 18-30 words) scores best: long enough to carry a
 * conceit and a catalogue, short enough that nothing is padding. Lines
 * far shorter have too little to judge; lines near the cap risk filler.
 */
function scoreCriterion4(c: Candidate): number {
  const len = c.text.length;
  const words = wordCount(c.text);
  let score = 5;

  if (len >= 110 && len <= 165) score += 3;
  else if (len >= 90 && len < 110) score += 2;
  else if (len > 165 && len <= 180) score += 1;
  else if (len < 60) score -= 2;

  // Filler words are dead weight in a short line.
  score -= countMatches(c.text, FILLER_WORDS);

  // A word repeated twice in one line is usually a word that could be cut.
  const seen = new Map<string, number>();
  for (const word of c.text.toLowerCase().split(/\s+/)) {
    const clean = word.replace(/[^a-z]/g, "");
    if (clean.length > 3) seen.set(clean, (seen.get(clean) ?? 0) + 1);
  }
  let repeats = 0;
  for (const n of seen.values()) if (n > 1) repeats += 1;
  if (repeats > 0) score -= 1;

  // Very short lines have little room for a conceit at all.
  if (words < 12) score -= 1;

  return clamp(score, 0, 10);
}

/**
 * Criterion 5 (weight 1): label craft.
 *
 * Catalogue details sell the joke: a date, a material, a provenance or
 * a donor. Each distinct kind of detail present earns a point, up to the
 * cap, and a line with no catalogue furniture at all scores near the
 * floor.
 */
function scoreCriterion5(c: Candidate): number {
  let score = 3; // every candidate carries at least a date and an object
  const text = c.text;

  if (DATE_PATTERNS.some((re) => re.test(text))) score += 1;
  if (countMatches(text, MATERIAL_WORDS) >= 1) score += 1;
  if (countMatches(text, MATERIAL_WORDS) >= 2) score += 1;
  if (countMatches(text, PROVENANCE_WORDS) >= 1) score += 2;

  // A catalogue number, an inventory mark, or a dated range adds craft.
  if (/\b(no\.|no|inv\.|cat\.|reg\.)\s?\d+/i.test(text)) score += 1;

  return clamp(score, 0, 10);
}

/** Clamp a number into [min, max]. */
function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

/** The judge's weights, in the brief's order: 5, 4, 3, 2, 1. */
const WEIGHTS = [5, 4, 3, 2, 1] as const;

/** Score one candidate on all five criteria and combine the total. */
function scoreCandidate(c: Candidate): Score {
  const c1 = scoreCriterion1(c);
  const c2 = scoreCriterion2(c);
  const c3 = scoreCriterion3(c);
  const c4 = scoreCriterion4(c);
  const c5 = scoreCriterion5(c);
  const parts = [c1, c2, c3, c4, c5];
  const weighted = parts.reduce((sum, part, i) => sum + part * WEIGHTS[i], 0);
  const maxWeighted = 10 * WEIGHTS.reduce((a, b) => a + b, 0);
  const total = (weighted / maxWeighted) * 100;
  return { criterion1: c1, criterion2: c2, criterion3: c3, criterion4: c4, criterion5: c5, total };
}

/**
 * Score the whole pool. Gate failures are reported but never picked:
 * a candidate that fails the gate is scored for the table and then
 * excluded from the winner selection.
 */
function scorePool(candidates: Candidate[]): ScoredCandidate[] {
  return candidates.map((candidate) => {
    const length = candidate.text.length;
    const gateProblems = gateCheck(candidate.text);
    return {
      candidate,
      score: scoreCandidate(candidate),
      length,
      gateOk: gateProblems.length === 0,
      gateProblems,
    };
  });
}

/**
 * Pick the winner deterministically. Highest total first; ties break
 * toward the shorter line, then toward the earlier candidate in the pool.
 * Gate failures are excluded before the comparison.
 */
function pickWinner(scored: ScoredCandidate[]): ScoredCandidate {
  const eligible = scored.filter((s) => s.gateOk);
  if (eligible.length === 0) {
    throw new Error("No candidate passes the gate; cannot pick a winner.");
  }
  const sorted = [...eligible].sort((a, b) => {
    if (b.score.total !== a.score.total) return b.score.total - a.score.total;
    if (a.length !== b.length) return a.length - b.length;
    const aIndex = CANDIDATES.indexOf(a.candidate);
    const bIndex = CANDIDATES.indexOf(b.candidate);
    return aIndex - bIndex;
  });
  return sorted[0];
}

// ---------------------------------------------------------------------------
// Output
// ---------------------------------------------------------------------------

/**
 * Resolve the output directory: $MAKEFUN_OUTPUT_DIR when set, otherwise
 * /output (the harness default). The directory is created if needed.
 */
function resolveOutputDir(): string {
  const fromEnv = process.env.MAKEFUN_OUTPUT_DIR;
  if (fromEnv && fromEnv.trim().length > 0) return fromEnv;
  return "/output";
}

/**
 * Print the diagnostic table: every candidate, its five sub-scores, its
 * total, its length, and its gate verdict, with the winner marked.
 */
function printTable(scored: ScoredCandidate[], winner: ScoredCandidate): void {
  console.log("Office Artifacts — deterministic entry picker");
  console.log("=".repeat(72));
  console.log(
    "id".padEnd(22) +
      " c1 c2 c3 c4 c5  total  len  gate  winner",
  );
  console.log("-".repeat(72));
  for (const s of scored) {
    const sc = s.score;
    const mark = s === winner ? " <-- WINNER" : "";
    console.log(
      s.candidate.id.padEnd(22) +
        ` ${sc.criterion1.toString().padStart(2)}` +
        ` ${sc.criterion2.toString().padStart(2)}` +
        ` ${sc.criterion3.toString().padStart(2)}` +
        ` ${sc.criterion4.toString().padStart(2)}` +
        ` ${sc.criterion5.toString().padStart(2)}` +
        `  ${sc.total.toFixed(1).padStart(5)}` +
        `  ${s.length.toString().padStart(3)}` +
        `  ${s.gateOk ? "ok  " : "FAIL"}` +
        mark,
    );
    if (!s.gateOk) {
      console.log(`   gate problems: ${s.gateProblems.join("; ")}`);
    }
  }
  console.log("-".repeat(72));
  console.log(`Candidates scored: ${scored.length}`);
  console.log(
    `Gate failures: ${scored.filter((s) => !s.gateOk).length}`,
  );
  console.log(`Winner: ${winner.candidate.id} (${winner.candidate.object})`);
  console.log(`Winner total: ${winner.score.total.toFixed(1)} / 100`);
  console.log(`Winner length: ${winner.length} characters`);
}

/**
 * Write the winning line to entry.txt, read it back, and verify the bytes
 * match exactly what was written. The file holds the line and nothing
 * else: no trailing newline, so the gate counts exactly the line itself.
 */
function writeAndVerifyEntry(outputDir: string, text: string): string {
  mkdirSync(outputDir, { recursive: true });
  const filePath = join(outputDir, "entry.txt");
  writeFileSync(filePath, text, "utf8");
  const readBack = readFileSync(filePath, "utf8");
  if (readBack !== text) {
    throw new Error(
      `Verification failed: entry.txt read back does not match the winning line.\n` +
        `  written: ${JSON.stringify(text)}\n` +
        `  read:    ${JSON.stringify(readBack)}`,
    );
  }
  const gateProblems = gateCheck(readBack);
  if (gateProblems.length > 0) {
    throw new Error(
      `Gate check failed on the written entry: ${gateProblems.join("; ")}`,
    );
  }
  return filePath;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

function main(): void {
  const scored = scorePool(CANDIDATES);
  const winner = pickWinner(scored);
  printTable(scored, winner);

  const outputDir = resolveOutputDir();
  const filePath = writeAndVerifyEntry(outputDir, winner.candidate.text);

  console.log("");
  console.log(`Wrote ${filePath}`);
  console.log(`Entry (${winner.length} chars): ${winner.candidate.text}`);
  console.log("Gate: PASS (1-180 chars, single line, not only whitespace)");
  console.log("Read-back verification: PASS (bytes match)");
}

main();
