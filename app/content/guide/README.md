# The built-in ShellMentor Guide

The Guide is how ShellMentor teaches when no AI model is connected (the online
version). It is not a language model. It answers from the files in this folder
and from the `teach`/`steps`/`look_for` fields of every mission objective, and
it reads the learner's terminal with pattern rules (`backend/guide/`).

Order the app uses: the learner's own local model, then their own API key, then
the server model if an instructor chose one, then this Guide.

## Files

| File | What it holds |
|---|---|
| `tools.yaml` | Every command-line tool a mission uses: what it is, when to use it, its common flags, examples |
| `glossary.yaml` | Cybersecurity terms, in plain words, with a Ghanaian example where it helps |
| `errors.yaml` | Terminal error messages: what they mean and how to fix them |

Mission teaching lives with the mission, in `content/missions/<module>/<slug>/mission.yaml`.

## Mission objective fields

```yaml
objectives:
  - key: attacker_ip
    prompt: Which IP address ran the brute-force attack?
    answers: ["203.0.113.45"]        # answer key: never shown
    points: 10
    hint: One-sentence nudge.         # hint level 1
    teach: >-                         # hint level 2: the idea, no commands
      Two to four sentences on the concept behind this step and how an
      analyst thinks about it.
    steps:                            # hint level 3 and "Next step": how to solve it
      - say: What to do and why, in one or two sentences.
        run: grep 'Failed password' auth.log | head
      - say: The next move.
        run: grep 'Failed password' auth.log | grep -oE 'from [0-9.]+' | sort | uniq -c | sort -rn
    look_for: >-                      # where in the output the answer is
      Describe what to read in the output, never the answer itself.
```

### Rules for `teach`, `steps` and `look_for`

1. **Never write an answer** of this objective or of any later objective of the same mission.
   The loader refuses the mission if it finds one. Write a placeholder in capitals in angle
   brackets instead: `<ATTACKER_IP>`, `<USERNAME>`, `<HASH>`, and tell the learner, in `say`,
   where the value comes from ("use the IP address you found in step 1").
2. Every `run` is a real command typed in the workbench, from the mission folder
   (`~/missions/<slug>/`, where the learner starts). It must work exactly as written,
   apart from placeholders. Check each one in the workbench image or the lab.
3. Two to five steps per objective. Each step does one thing. The last step's output shows
   the answer.
4. Plain English. Short sentences. Explain each new flag in `say` the first time it appears.
5. `look_for` says which line, column or field holds the answer, and in what form it should be
   typed (for example "type it as HH:MM:SS").

## `tools.yaml`

```yaml
tools:
  - name: grep
    aliases: [egrep]                  # other names a learner may type
    modules: [soc, forensics]         # where it is used
    what: Searches text for lines that match a pattern.
    use: >-
      When and why a security analyst uses it, in two or three sentences.
    flags:
      "-i": Ignore upper and lower case.
      "-c": Print the number of matching lines instead of the lines.
    examples:
      - run: grep 'Failed password' auth.log
        does: Shows every failed SSH login.
```

## `glossary.yaml`

```yaml
terms:
  - term: Brute-force attack
    aliases: [brute force, bruteforce, password guessing]
    module: soc
    short: Guessing passwords over and over until one works.
    more: >-
      Two to four sentences: how it works, how defenders spot it, a Ghanaian example.
```

## `errors.yaml`

```yaml
errors:
  - match: "command not found"       # a regular expression, case-insensitive
    title: The command does not exist
    why: What the message means.
    fix: What to try, with a command if useful.
```
