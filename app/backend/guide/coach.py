"""The built-in Guide as the lab coach: no model, the same four buttons.

hint     level 1 the objective's hint, level 2 the idea (`teach`) and the plan
         without commands, level 3 the full walkthrough with commands.
next     the first step of the walkthrough the learner has not typed yet.
explain  the last command, piece by piece, and what its output shows.
ask      a question: about a tool, a term, an error, or the mission.

Every reply is about the first unsolved objective, and never states an answer:
the teaching text is checked for answers when content is loaded."""
from __future__ import annotations

import re

from . import kb
from .reading import Block, explain_command, last_command, observations, parse, typed

PLACEHOLDER = re.compile(r"<[A-Z][A-Z0-9_]*>")
ASKS_ANSWER = re.compile(
    r"\b(give|tell|show|send)\b.{0,15}\b(answer|solution|flag)s?\b|\bwhat('?s| is) the (answer|solution|flag)\b"
    r"|\bjust (tell|give)\b|\bsolve (it|this) for me\b", re.I)
WHAT_IS = re.compile(r"\b(what\s+(is|are|does|do|'s)|what's|define|meaning of|explain|tell me about)\b", re.I)
STUCK = re.compile(r"\b(stuck|lost|confused|how do i|how can i|how to|where do i start|what now|next|help)\b", re.I)
FLAG = re.compile(r"(?<![\w-])(--?[A-Za-z][\w-]*)")


def _cmd_block(run: str) -> str:
    return f"```bash\n{run}\n```" if run else ""


def _squash(cmd: str) -> str:
    """Compare commands loosely: no quotes, single spaces, and no paging tails
    (`| head`, `| head -5`, `| tail -n 3`, `| less`), which change how much is
    shown but not what the step does."""
    c = re.sub(r"[\"']", "", cmd)
    c = re.sub(r"\|\s*(head|tail)(\s+-n)?(\s+-?\d+)?(?=\s*(\||$|;|&))", "", c)
    c = re.sub(r"\|\s*less\b", "", c)
    return re.sub(r"\s+", " ", c).strip()


def _step_done(run: str, commands: list[str]) -> bool:
    """Has the learner already typed this step (placeholders filled with anything)?"""
    if not run:
        return False
    pattern = re.escape(_squash(run))
    pattern = re.sub(r"\\<[A-Z][A-Z0-9_]*\\>|<[A-Z][A-Z0-9_]*>", r"\\S+", pattern)
    rx = re.compile(pattern)
    return any(rx.search(_squash(c)) for c in commands)


def _new_words(text: str, level: str) -> str:
    if level != "beginner":
        return ""
    found = kb.terms_in(text, limit=2)
    if not found:
        return ""
    return "\n\n**New words:** " + " ".join(f"*{t['term']}*: {t['short']}" for t in found)


def _fill_note(steps: list[dict]) -> str:
    if any(PLACEHOLDER.search(s.get("run", "")) for s in steps):
        return "\n\nReplace anything in `<CAPITALS>` with the value you found earlier (no angle brackets)."
    return ""


class Coach:
    def __init__(self, user, mission, objectives: list, solved: set[str], terminal: str):
        self.level = getattr(user, "level", "beginner") or "beginner"
        self.mission = mission
        self.objectives = objectives
        self.current = next((o for o in objectives if o.key not in solved), None)
        self.blocks: list[Block] = parse(terminal)
        self.commands = typed(self.blocks)

    # ------------------------------------------------------------ modes
    def hint(self, level: int, auto_reason: str = "") -> str:
        o = self.current
        if o is None:
            return self._all_done()
        lead = ""
        if auto_reason:
            lead = f"You look stuck ({auto_reason}), so here is a nudge.\n\n"
            if err := self._last_error():
                return lead + err + "\n\nOnce that works, carry on with: *" + o.prompt + "*"
        head = f"**Current question:** {o.prompt}\n\n"
        steps = o.steps or []
        if level <= 0 or not (o.teach or steps):
            more = "\n\nAsk for another hint if you need more." if (o.teach or steps) else ""
            return lead + head + "**Hint:** " + (o.hint or "Re-read the brief: which file or target holds this?") \
                + _new_words(f"{o.prompt} {o.hint}", self.level) + more
        if level == 1:
            plan = "\n".join(f"{i}. {s['say']}" for i, s in enumerate(steps, 1))
            return (lead + head + (f"**The idea:** {o.teach}\n\n" if o.teach else "")
                    + (f"**The plan:**\n{plan}\n\n" if plan else "")
                    + "Try writing the commands yourself. Ask for one more hint to see them."
                    + _new_words(o.teach, self.level))
        return lead + head + self._walkthrough(o)

    def next_step(self) -> str:
        o = self.current
        if o is None:
            return self._all_done()
        steps = o.steps or []
        if not steps:
            return f"**Current question:** {o.prompt}\n\n**Hint:** {o.hint}"
        for i, st in enumerate(steps, 1):
            if not _step_done(st.get("run", ""), self.commands):
                done = f"You have done {i - 1} of {len(steps)} steps for this question. " if i > 1 else ""
                return (f"**Current question:** {o.prompt}\n\n{done}**Step {i} of {len(steps)}:** {st['say']}\n\n"
                        + _cmd_block(st.get("run", "")) + _fill_note([st])
                        + ("\n\nThen ask for the next step." if i < len(steps) else
                           f"\n\n**Where to look:** {o.look_for}" if o.look_for else ""))
        return (f"You have typed every step for: *{o.prompt}*\n\n"
                + (f"**Where to look:** {o.look_for}\n\n" if o.look_for else "")
                + "Read that output, then type your answer in the objective's box and press **Check**.")

    def explain(self) -> str:
        b = last_command(self.blocks)
        if b is None:
            return ("I can't see a command on your screen yet. Type one in the terminal, for example `ls` to see your "
                    "files, then ask me again.")
        parts = [f"**Your last command:** `{b.cmd[:300]}`"]
        if pieces := explain_command(b.cmd):
            parts.append("**Piece by piece:**\n" + pieces)
        notes = observations(b.cmd, b.output)
        if notes:
            parts.append("**What the output shows:**\n\n" + "\n\n".join(notes))
        elif b.output:
            parts.append(f"It printed {len(b.output)} line(s). Read them from the top: each line is one record.")
        if self.current and self.current.look_for and self._related(b.cmd):
            parts.append(f"**For the current question** ({self.current.prompt}): {self.current.look_for}")
        return "\n\n".join(parts)

    def ask(self, question: str) -> str:
        q = (question or "").strip()
        if not q:
            return self.next_step()
        if ASKS_ANSWER.search(q):
            return ("I won't type the answer for you: finding it yourself is the skill employers pay for. "
                    "But I'll take you right up to it.\n\n" + self.next_step())
        if hit := kb.match_error([q]):
            rule, _ = hit
            return f"**{rule.get('title', 'That error')}.** {rule.get('why', '')}\n\n{rule.get('fix', '')}"
        tool = self._tool_in(q)
        flags = FLAG.findall(q)
        if tool and flags:
            known = {str(k): str(v) for k, v in (tool.get("flags") or {}).items()}
            lines = [f"- `{f}`: {known[f]}" for f in flags if f in known]
            if lines:
                return f"In **{tool['name']}**:\n" + "\n".join(lines)
        if WHAT_IS.search(q) or not STUCK.search(q):
            if terms := kb.terms_in(q, limit=1):
                t = terms[0]
                return f"**{t['term']}**: {t['short']}" + (f"\n\n{t['more']}" if t.get("more") else "")
            if tool:
                return tool_card(tool)
        if STUCK.search(q):
            return self.next_step()
        if terms := kb.terms_in(q, limit=1):
            t = terms[0]
            return f"**{t['term']}**: {t['short']}" + (f"\n\n{t['more']}" if t.get("more") else "")
        return ("I'm the built-in ShellMentor Guide, not a chat AI, so I understand short, specific questions best:\n"
                "- *What does `-sV` do in nmap?* or *what is grep?*\n"
                "- *What is a password spray?*\n"
                "- Paste an error message\n"
                "- *I'm stuck* or *what next?*\n\n"
                "Or use the buttons: **Hint**, **Explain output**, **Next step**."
                + ("\n\n" + self.next_step() if self.current else ""))

    # ------------------------------------------------------------ helpers
    def _walkthrough(self, o) -> str:
        steps = o.steps or []
        body = "\n\n".join(f"**{i}.** {s['say']}\n\n{_cmd_block(s.get('run', ''))}" for i, s in enumerate(steps, 1))
        return ((f"**The idea:** {o.teach}\n\n" if o.teach else "") + "**How to solve it:**\n\n" + body
                + _fill_note(steps) + (f"\n\n**Where to look:** {o.look_for}" if o.look_for else "")
                + "\n\nType each command yourself and read what it prints. That is how it sticks.")

    def _all_done(self) -> str:
        return ("Every question in this mission is solved. Well done! To go further, try the same technique with a "
                "different filter, explain each command to yourself out loud, then open the next mission.")

    def _last_error(self) -> str:
        b = last_command(self.blocks)
        if b is None:
            return ""
        for note in observations(b.cmd, b.output):
            if note.startswith("**") and ("You got:" in note or "No output" in note):
                return note
        return ""

    def _related(self, cmd: str) -> bool:
        tools = {w.split()[0] for w in re.split(r"[|;&]", cmd) if w.strip()}
        runs = " ".join(s.get("run", "") for s in (self.current.steps or []))
        return any(t in runs for t in tools)

    @staticmethod
    def _tool_in(q: str) -> dict | None:
        for w in re.findall(r"[\w.+-]+", q):
            if len(w) >= 2 and (t := kb.find_tool(w)):
                return t
        return None


def tool_card(tool: dict) -> str:
    parts = [f"**{tool['name']}**: {tool.get('what', '')}"]
    if tool.get("use"):
        parts.append(str(tool["use"]))
    flags = tool.get("flags") or {}
    if flags:
        parts.append("**Useful options:**\n" + "\n".join(f"- `{k}`: {v}" for k, v in list(flags.items())[:8]))
    ex = tool.get("examples") or []
    if ex:
        parts.append("**Examples:**\n" + "\n".join(f"- `{e.get('run', '')}`: {e.get('does', '')}" for e in ex[:3]))
    return "\n\n".join(parts)


FREE_LAB = [
    ("nmap", "Find what is running on the targets. `-sV` asks each open port which program and version it runs.",
     "nmap -sV {host}"),
    ("curl", "Look at the web app the way a browser would. `-i` also shows the response headers.",
     "curl -i http://{host}{port}/"),
    ("gobuster", "Look for hidden pages and folders with a wordlist.",
     "gobuster dir -u http://{host}{port}/ -w /opt/wordlists/common-dirs.txt -q"),
    ("nuclei", "Run known-vulnerability checks against the app.",
     "nuclei -u http://{host}{port}/ -t /opt/nuclei-templates/http/ -silent"),
]


def free_lab(targets: list[dict], commands: list[str]) -> str:
    """No mission: walk the classic recon order, skipping what the learner already ran."""
    if not targets:
        return "This lab has no targets. Open a mission to get evidence files and questions."
    t = targets[0]
    host, port = t.get("name", "target"), f":{t['port']}" if t.get("port") not in (None, 80, "80") else ""
    names = ", ".join(f"`{x.get('name')}`" for x in targets)
    for tool, say, run in FREE_LAB:
        if not any(c.split()[:1] == [tool] for c in commands):
            cmd = run.format(host=host, port=port)
            return (f"Free practice: your targets are {names}. A tester works in a fixed order: discover, look, "
                    f"dig, test.\n\n**Next:** {say}\n\n```bash\n{cmd}\n```\n\n"
                    "Then press **Explain output** and I will read the result with you.")
    return ("You have done the classic recon steps. Now pick one finding and go deeper: a login form to test, an "
            "API to map with `curl ... | jq`, or a version to look up. Or open a mission for a guided story.")


def reply(user, mission, objectives, solved: set[str], mode: str, question: str, terminal: str,
          hint_level: int = 0, auto_reason: str = "", targets: list[dict] | None = None) -> str:
    c = Coach(user, mission, objectives, solved, terminal)
    if mission is None and mode in ("hint", "next"):
        return free_lab(targets or [], c.commands)
    if mode == "hint":
        return c.hint(hint_level, auto_reason)
    if mode == "next":
        return c.next_step()
    if mode == "explain":
        return c.explain()
    return c.ask(question)
