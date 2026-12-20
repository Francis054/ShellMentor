"""Reading the learner's terminal without a model: split the screen into
commands and their output, explain a command piece by piece from tools.yaml,
and recognise common output (errors, nmap ports, counts, HTTP status lines,
cracked passwords...)."""
from __future__ import annotations

import re
import shlex
from dataclasses import dataclass, field

from labs.missions import clean_terminal

from . import kb

PROMPT = re.compile(r"^[\w.-]+@[\w.-]+:[^\s$#]*[$#] ?(?P<cmd>.*)$")


@dataclass
class Block:
    cmd: str
    output: list[str] = field(default_factory=list)


def parse(text: str) -> list[Block]:
    blocks: list[Block] = []
    cur: Block | None = None
    for line in clean_terminal(text, 20000).split("\n"):
        m = PROMPT.match(line)
        if m:
            cur = Block(m.group("cmd").strip())
            blocks.append(cur)
        elif cur is not None:
            cur.output.append(line)
    for b in blocks:
        while b.output and not b.output[-1].strip():
            b.output.pop()
    return blocks


def last_command(blocks: list[Block]) -> Block | None:
    return next((b for b in reversed(blocks) if b.cmd), None)


def typed(blocks: list[Block]) -> list[str]:
    return [b.cmd for b in blocks if b.cmd]


# ---------------------------------------------------------------- commands
def stages(cmd: str) -> list[list[str]]:
    """A pipeline as lists of words: 'a -x | b y' -> [['a', '-x'], ['b', 'y']]."""
    try:
        lex = shlex.shlex(cmd, posix=True, punctuation_chars="|;&")
        lex.whitespace_split = True
        tokens = list(lex)
    except ValueError:  # unbalanced quotes: fall back to a rough split
        tokens = cmd.replace("|", " | ").split()
    out: list[list[str]] = [[]]
    for t in tokens:
        if t and set(t) <= set("|;&"):
            out.append([])
        else:
            out[-1].append(t)
    return [s for s in out if s]


def _tool_of(words: list[str]) -> tuple[str, list[str]]:
    i = 0
    while i < len(words) and (re.match(r"^\w+=", words[i]) or words[i] in ("sudo", "time", "nohup")):
        i += 1
    return (words[i], words[i + 1:]) if i < len(words) else ("", [])


def _lc(text: str) -> str:
    """A note as a clause: first letter lower case, no full stop at the end."""
    t = text.strip().rstrip(".")
    return t[:1].lower() + t[1:] if t[:2] != t[:2].upper() else t


def _flag_notes(tool: dict, args: list[str]) -> list[str]:
    flags = {str(k): str(v) for k, v in (tool.get("flags") or {}).items()}
    notes: list[str] = []
    for a in args:
        if not a.startswith("-") or a in ("-", "--"):
            continue
        key = a.split("=", 1)[0]
        if key in flags:
            notes.append(f"`{key}`: {_lc(flags[key])}")
        elif re.fullmatch(r"-[A-Za-z]{2,}", key):  # combined short flags: -rn = -r -n
            for ch in key[1:]:
                if f"-{ch}" in flags:
                    notes.append(f"`-{ch}`: {_lc(flags[f'-{ch}'])}")
    return list(dict.fromkeys(notes))


AWK_PRINT = re.compile(r"print\s+(\$\w+(?:\s*,\s*\$\w+)*)")


def explain_command(cmd: str) -> str:
    parts = []
    for words in stages(cmd):
        name, args = _tool_of(words)
        if not name:
            continue
        tool = kb.find_tool(name)
        line = f"- **`{name}`**: " + (tool["what"].strip().rstrip(".") if tool else "a command I don't have notes on")
        notes = _flag_notes(tool, args) if tool else []
        if name == "awk":
            prog = next((a for a in args if "{" in a), "")
            if m := AWK_PRINT.search(prog):
                notes.append(f"`{{print {m.group(1)}}}` prints field(s) {m.group(1)} of each line (fields are split on spaces)")
            if any(a.startswith("-F") for a in args):
                notes.append("`-F` sets the character that separates fields")
        line += (". " + "; ".join(notes) + ".") if notes else "."
        parts.append(line)
    return "\n".join(parts)


# ---------------------------------------------------------------- output
PORT = re.compile(r"^(\d+)/(tcp|udp)\s+(open|closed|filtered|open\|filtered)\s+(\S+)\s*(.*)$")
SERVICES = {
    "21": "FTP, file transfer, often with weak or anonymous logins",
    "22": "SSH, remote login to a shell",
    "23": "Telnet, an old remote login that sends passwords in clear text",
    "25": "SMTP, sending email",
    "53": "DNS, turning names into IP addresses",
    "80": "HTTP, a web server without encryption",
    "110": "POP3, collecting email",
    "139": "NetBIOS/SMB, Windows file sharing",
    "443": "HTTPS, an encrypted web server",
    "445": "SMB, Windows file sharing (a favourite of ransomware)",
    "3000": "often a Node.js web app (OWASP Juice Shop runs here)",
    "3306": "MySQL, a database",
    "3389": "RDP, Windows remote desktop",
    "5432": "PostgreSQL, a database",
    "8080": "a second web server or proxy",
}
HTTP_STATUS = re.compile(r"^HTTP/[\d.]+\s+(\d{3})\b")
STATUS_MEANING = {
    "200": "OK: the request worked",
    "201": "Created",
    "204": "OK, with no content",
    "301": "moved permanently: follow the Location header (curl -L)",
    "302": "a redirect, often to a login page: follow it with curl -L",
    "304": "not modified (cached)",
    "400": "bad request: the server did not understand what was sent",
    "401": "unauthorised: you need to log in or send a token",
    "403": "forbidden: you are not allowed, even if logged in",
    "404": "not found: check the path",
    "405": "method not allowed: try GET instead of POST or the other way round",
    "500": "server error: your input broke something on the server, which is often interesting to a tester",
    "502": "bad gateway: the app behind the proxy is down",
    "503": "service unavailable: the server is busy or still starting",
}
COUNT_LINE = re.compile(r"^\s*(\d+)\s+(\S.*)$")


def error_lines(tools: list[str], out: list[str]) -> list[str]:
    """Lines that look like messages from a program rather than data it printed.
    A short output is checked whole; in a long one only 'tool: ...' lines are,
    so a log line that says "Permission denied" is not taken for an error."""
    if len(out) <= 6:
        return out
    starts = tuple(f"{t}:" for t in {*tools, "bash", "sh", "error", "Error", "ERROR"} if t)
    return [ln for ln in out if ln.lstrip().startswith(starts) or ln.startswith("Traceback")]


def observations(cmd: str, out: list[str]) -> list[str]:
    """Plain-English notes about what this command printed."""
    notes: list[str] = []
    text = "\n".join(out)
    words = [w for s in stages(cmd) for w in s[:1]]
    first = words[0] if words else ""

    if hit := kb.match_error(error_lines(words, out)):
        rule, line = hit
        msg = f"**{rule.get('title', 'An error')}.** You got: `{line[:160]}`. {rule.get('why', '')} {rule.get('fix', '')}"
        if "not found" in line and first and not kb.find_tool(first):
            if close := kb.close_tools(first):
                msg += " Did you mean " + " or ".join(f"`{c}`" for c in close) + "?"
        notes.append(msg.strip())

    if not out:
        if first in ("grep", "egrep") or "grep" in words:
            notes.append(
                "**No output.** grep found no matching lines. Check the spelling and the upper/lower case of your "
                "pattern (add `-i` to ignore case), that you are in the right folder (`ls`), and the file name."
            )
        else:
            notes.append("The command printed nothing. For many commands that means it worked with nothing to report.")
        return notes

    ports = [PORT.match(ln.strip()) for ln in out]
    ports = [p for p in ports if p]
    if ports:
        hosts = re.findall(r"Nmap scan report for (\S+(?: \([\d.]+\))?)", text)
        lines = []
        for p in ports:
            num, proto, state, svc, ver = p.groups()
            what = SERVICES.get(num, "")
            lines.append(f"- `{num}/{proto}` is **{state}**: {svc}{' ' + ver.strip() if ver.strip() else ''}"
                         + (f" ({what})" if what else ""))
        head = f"nmap scanned {', '.join(hosts)}. " if hosts else ""
        notes.append(head + "Each line is one port:\n" + "\n".join(lines)
                     + "\n\n*open* means a program is listening there: that is your attack surface. "
                       "The version text (from `-sV`) is what you look up for known vulnerabilities.")
    elif re.search(r"0 hosts up|Host seems down", text):
        notes.append("nmap thinks the host is down. Inside the lab, try `-Pn` (skip the ping) and check the host name.")

    if "uniq" in words and "-c" in cmd:
        counts = [COUNT_LINE.match(ln) for ln in out]
        counts = [(int(m.group(1)), m.group(2).strip()) for m in counts if m]
        if len(counts) >= 2:
            ordered = sorted(counts, reverse=True)
            (n1, v1), (n2, _) = ordered[0], ordered[1]
            notes.append(
                f"This is a frequency count: the number on the left is how many times the value on the right "
                f"appeared. The biggest is `{v1}` with {n1}, next is {n2}."
                + (" One value stands far above the rest, which is the classic sign of something automated."
                   if n1 >= 5 * max(n2, 1) else "")
            )
        elif len(counts) == 1:
            notes.append(f"Only one distinct value: `{counts[0][1]}`, seen {counts[0][0]} times.")

    if first == "wc" or (words and words[-1] == "wc"):
        if m := re.match(r"^\s*(\d+)", out[-1]):
            notes.append(f"`wc -l` counted **{m.group(1)}** lines.")
    if re.search(r"\bgrep\b.*\s-c\b", cmd) and re.fullmatch(r"\s*\d+\s*", out[-1]):
        notes.append(f"`grep -c` counted **{out[-1].strip()}** matching lines.")

    for ln in out:
        if m := HTTP_STATUS.match(ln.strip()):
            notes.append(f"The server answered **{m.group(1)}**: {STATUS_MEANING.get(m.group(1), 'see the HTTP status code list')}.")
            break
    stripped = text.lstrip()
    if first == "curl" and stripped[:1] in "{[" and "jq" not in words:
        notes.append("The server sent JSON. Pipe it into `jq` to read it: add `| jq .` to the end of your command.")
    elif first == "curl" and re.match(r"(?is)\s*<(!doctype|html)", stripped):
        notes.append("That is a web page (HTML). Look for forms, links and comments, for example with "
                     "`| grep -iE 'form|input|href|<!--'`.")

    if m := re.search(r"login:\s*(\S+)\s+password:\s*(\S+)", text):
        notes.append(f"hydra found a working login for `{m.group(1)}`: the password is on that line after `password:`.")
    elif re.search(r"0 valid password", text):
        notes.append("hydra tried every password and none worked. Check the user name, the wordlist and the failure text in the form.")
    if re.search(r"password hashes? cracked|^\S+\s+\(\S+\)\s*$", text, re.M) and first in ("john", "hashcat"):
        notes.append("john cracked at least one hash: the password is on the left, the user (or hash) in brackets. "
                     "`john --show <file>` prints them again.")
    if re.search(r"appears to be '.*' injectable|is vulnerable|parameter '.*' is '.*' injectable", text, re.I):
        notes.append("sqlmap confirmed an SQL injection. Next, list what you can reach: `--dbs`, then `-D <db> --tables`, "
                     "then `-D <db> -T <table> --dump`.")
    if m := re.search(r"leaks found:\s*(\d+)", text, re.I):
        notes.append(f"gitleaks reports **{m.group(1)}** secret(s). Each finding shows the file, the commit and the rule that matched.")
    if re.search(r"\bStatus:\s*(200|301|302|403)\b", text) and first in ("gobuster", "ffuf", "dirb"):
        notes.append("Each line is a path that exists on the server. 200 = readable, 301/302 = redirect, 403 = exists but forbidden.")
    if first == "exiftool":
        keys = [k for k in ("GPS Position", "GPS Latitude", "Create Date", "Date/Time Original", "Camera Model Name",
                            "Make", "Software", "Artist", "Author", "Modify Date") if re.search(rf"^{re.escape(k)}\s*:", text, re.M)]
        if keys:
            notes.append("exiftool shows the hidden metadata of the file. Useful fields here: " + ", ".join(f"`{k}`" for k in keys) + ".")
    if first == "yara" and out:
        notes.append("Each line is `RULE FILE`: that rule matched that file. No output means no rule matched.")
    return notes
