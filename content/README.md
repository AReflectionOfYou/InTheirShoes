# Writing and reviewing activities

Each topic has one file in `activities/` (for example `adhd.yml`). Every activity is one entry in it. Sources live in `sources.yml`, and topics in `topics.yml`. All of this is data: a new topic or activity needs no code change.

## The rules

- **One anchor, stay close to it.** Every statement in an activity must be something its sources say, or something that clearly follows from them. Paraphrase in our own words and quote sparingly. If an activity uses more than one source, list each under `anchors` (the first is the main one); the activity page says so.
- **No right answers, no score.** Each prompt offers 3 or 4 responses, and the player may choose any of them. Every response gets `helps`, `limits`, `their_side` and `anchor_says`. A first reaction is always treated as understandable. Where the source clearly points one way, say so gently, without calling other choices wrong.
- **Never a diagnosis.** People in scenes are generic ("a colleague", "a friend", "a family member"), never real people, and nobody in a scene "has" a condition.
- **Keep out** the topics listed at the top of each activities file.
- **Good anchors:** pages from major health or government organizations, university, hospital or professional-society publications, consensus statements or guidelines, respected science or education outlets with named editors, and readable peer-reviewed articles. **Not:** personal blogs, tutoring or product sites, listicles, social media, "famous people with..." pieces, or anything that mainly sells something. An advocacy organization's page needs a second approved source for the same point.

## The fields

```yaml
- id: adhd-004                 # topic prefix and a number; never change it once released (share links use it)
  topic: adhd                  # an id from topics.yml
  title: Short and plain
  anchors:                     # one or more; the first is the main source
    - source: nimh-adhd        # an id from sources.yml
      section: What are the symptoms of ADHD?
  summary: >                   # 2 or 3 sentences, in our own words, so no one has to read the source
    ...
  prompts:                     # 3 or 4
    - id: adhd-004-p1
      kind: scene              # scene (a moment) or statement (something people say)
      text: >
        ...
      based_on:                # the source(s) and section this prompt rests on
        - source: nimh-adhd
          section: What are the symptoms of ADHD?
      responses:               # 3 or 4
        - text: ...
          helps: ...           # what it might do or help with
          limits: ...          # where it might not help
          their_side: ...      # how it might look from the other person's side
          anchor_says: ...     # what the source says, in our words
      discuss: ...             # optional: a question to talk about
  review: draft                # draft, author-reviewed or expert-reviewed
  reviewed_by: ""              # who reviewed it (required once it is not a draft)
  checked: 2026-12-01          # when the sources were last checked for this activity
  hold: ...                    # optional: keeps an activity off the site, with the reason
```

Long text can use `>` and continue on indented lines, as above. Wrap text that starts with a quote mark, or contains `: ` or ` #`, in quotes.

## Reviewing (GitHub Desktop)

1. In GitHub Desktop, choose the **InTheirShoes** repository and the branch you were told.
2. Choose **Repository > Show in Finder** and double-click **`preview.html`**. It shows every activity, drafts included, with a yellow bar at the top. To see what a particular week would look like, pick a date in the bar and press **Go**.
3. Read each activity for tone, fairness to its source, and fit. Open the sources from the activity page.
4. To change wording, open the activity's file in `content/activities/` in any text editor (or on github.com with the pencil icon).
5. When an activity is ready, change `review: draft` to `review: author-reviewed` and put your name in `reviewed_by`. If someone with lived experience or a relevant professional reviewed it, use `expert-reviewed` and their name or role.
6. Ask Claude to rebuild (`node tools/build.js`). It checks every rule and says exactly what to fix. Then commit in GitHub Desktop.

## Checks

`node tools/build.js` refuses to build if an activity has no anchor, cites a source id that isn't in `sources.yml`, has no `review` field, or relies on a source whose `checked` date is more than 12 months old. It names the activity and the field. It also checks the number of prompts and responses, that every response has all four explanations, and that nothing slips into quiz language.

## Rechecking sources

Recheck every source in `sources.yml` at least twice a year, and whenever a new edition of a consensus statement or definition appears. Open each link, confirm that it still says what the activities rely on, and update its `checked` date. Retire or refresh a source more than about two years old when a newer edition exists, or when its page moves or changes meaning.
