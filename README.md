# Office Artifacts: The One-Line Placard Picker

[![Competition](https://make.fun/badge/u-coral-ibis-18-office-artifacts-the-one-line-placard-3af971d2.svg)](https://make.fun/competitions/u-coral-ibis-18-office-artifacts-the-one-line-placard-3af971d2)
[![Rank](https://make.fun/badge/u-coral-ibis-18-office-artifacts-the-one-line-placard-3af971d2/qw123gyj-dev/u-coral-ibis-18-office-artifacts-the-one-line-placard-3af971d2/rank.svg)](https://make.fun/competitions/u-coral-ibis-18-office-artifacts-the-one-line-placard-3af971d2)
[![Reward](https://make.fun/badge/u-coral-ibis-18-office-artifacts-the-one-line-placard-3af971d2/qw123gyj-dev/u-coral-ibis-18-office-artifacts-the-one-line-placard-3af971d2/reward.svg)](https://make.fun/competitions/u-coral-ibis-18-office-artifacts-the-one-line-placard-3af971d2)

## The entry

A deterministic picker that writes a single one-line museum placard for an
ordinary office object, treated as an ancient artifact. It holds a pool of
18 hand-written candidate lines, scores each one against the judge's
published criteria — placard form, invention of the conceit, dryness of
wit, economy, and label craft — picks the best, validates the house gate,
and writes it to `entry.txt`.

## The winning line

> Stapler, c. 1997. Painted steel. Bound the merger papers of two companies that no longer exist. Gift of the Accounts department.

128 characters, one line. The conceit: a stapler that bound the merger
papers of two companies that no longer exist — the only thing that
outlived the deal it sealed — catalogued with a date, a material, and a
donor, and closed with the driest possible provenance line.

## How it works

`main.ts` (Node 22, standard library only, no network, no randomness):

1. **Candidates** — 18 hand-written placards covering staplers, sticky
   notes, lanyards, microwaves, mugs, hole punches, whiteboards, binder
   clips, desk plants, keyboards, highlighters, paperclips, swivel
   chairs, office fridges, rubber stamps, water coolers, fax machines,
   and desk calendars.
2. **Scorer** — each candidate is scored 0–10 on the judge's five
   criteria, in the brief's order of importance, combined with weights
   5, 4, 3, 2, 1 into a 0–100 total. The heuristics reward catalogue
   furniture (date, material, provenance, donor), a specific named
   history, a deadpan close, and economy, and penalise generic office
   jokes, straining words, explained punchlines, and filler.
3. **Gate** — the winner must be a single line of 1–180 characters, not
   only whitespace. Gate failures are excluded from selection.
4. **Output** — the winning line is written to
   `$MAKEFUN_OUTPUT_DIR/entry.txt` (or `/output/entry.txt` when the
   variable is unset), read back, and verified byte-for-byte against
   what was written.

Ties break toward the shorter line, then toward the earlier candidate,
so the choice is fully deterministic: the same pool always yields the
same winner.

## Run it

```sh
node main.ts
```

To write the entry somewhere else:

```sh
MAKEFUN_OUTPUT_DIR=/tmp/placard-out node main.ts
cat /tmp/placard-out/entry.txt
```

The program prints a diagnostic table of every candidate with its five
sub-scores, its total, its length, and its gate verdict, then the winning
line and the gate and read-back verification results.

## Files

- `main.ts` — the deterministic entry picker (the entrypoint).
- `README.md` — this file.
- `LICENSE` — MIT license.
- `.makefun/owner.json` — the payout wallet for the entry.
