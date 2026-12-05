# Keeping lesson progress (plan, not built)

Pips live in memory for the session only. Saving them waits until the curriculum settles: lessons
still move between chapters and change their words, and anything saved against today's layout would
need migrating every time. This is how it will be saved once it does.

## What is saved

Progress is kept per **word**, not per lesson. A lesson is a box of words that the curriculum can
reshuffle; a word (its text and its pattern) stays. A lesson's pips are worked out from its words
when the list is drawn, so moving a word to another lesson or chapter loses nothing.

```
localStorage['indoguessr.progress'] = {
  "v": 1,
  "words": {
    "<pattern id>/<word text>": {      // e.g. "aceh/Alue", "u_gampong/Gampong"
      "seen": 1733400000,              // first learned (seconds)
      "right": 7, "wrong": 2,          // quiz answers, all time
      "last": [1, 1, 0, 1]             // the last four answers, newest last
    }
  },
  "lessons": {
    "<chapter name>/<sorted word keys joined by +>": { "best": 2 }   // pips earned, for display
  }
}
```

- Word keys use the pattern id from `hints.json` plus the word's text, both stable across builds.
  `lessons.json` will carry the pattern id on each word for this (it is dropped today).
- `lessons` keeps the best pips a lesson has shown, keyed by what it holds, so a lesson whose words
  change starts over while its words keep their history.
- Times are whole seconds; nothing else in the record depends on the clock.

## Versions

`v` goes up whenever the shape changes. Loading an older `v` runs each migration in turn; an unknown
or broken record is set aside under `indoguessr.progress.bad` (not deleted) and progress starts empty.
Words that no longer exist in `lessons.json` are kept, not dropped, so a word that comes back later
still has its history.

## Later, on top of this

- Review: words whose `last` holds a miss, or not seen for 1 / 3 / 7 days by their record, mixed
  into one quiz.
- Play feeding study: words the GAME OVER breakdown marks as missed get a `wrong` added.
