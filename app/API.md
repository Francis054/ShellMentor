# ShellMentor: API contract (v1)

All endpoints are under `/api/`, JSON, session cookie auth. Every non-GET request
sends `X-CSRFToken` with the value of the `__Host-csrftoken` cookie, so call
`GET /api/auth/csrf/` once at start-up. Errors are `{"detail": "..."}` or DRF field
errors `{"field": ["msg"]}`. Unauthenticated returns 403.

Streaming endpoints answer `text/event-stream`. Each event is one line
`data: <json>\n\n`. They are POSTs, so read them with `fetch` + a reader rather than
EventSource:
- `{"delta": "text"}`: append to the answer.
- `{"done": true, ...extra}`: finished.
- `{"error": "message"}`: failed; show it.

## Auth `/api/auth/`
| Method | Path | Body | Returns |
|---|---|---|---|
| GET | `csrf/` | — | 204, sets cookie |
| POST | `signup/` | `{email, full_name, password, level: beginner/intermediate/advanced, accepted_terms: true}` | 201 User, logged in |
| POST | `login/` | `{email, password}` | User |
| POST | `logout/` | — | 204 |
| GET/PATCH | `me/` | PATCH `{full_name?, level?}` | User |

| PUT/DELETE | `ai/` | `{provider: ollama/lmstudio, base_url, model}` | User — the learner's own model server (used by their browser only) |
| POST | `setup/complete/` | `{level, mentor_plan_md?}` | User; 400 unless `ai` is set (learners) |
| PUT | `plan/` | `{mentor_plan_md}` | User |

User: `{id, email, full_name, role: "learner"|"instructor", level, is_instructor, date_joined, needs_setup, ai: {provider, base_url, model}|null, assistant: "own"|"api"|"server"|"guide", api: {provider, label, base_url, model, key_hint, added_at}|null, placement_score, placement_max, mentor_plan_md, mentor_plan_at}`. `needs_setup` is true for a learner who has not finished first-run setup; the frontend sends them to `/setup`.

**Learner's own AI (browser-side).** The browser calls the learner's Ollama (`/api/chat`, `/api/tags`, `/api/pull`) or LM Studio (`/v1/chat/completions`, `/v1/models`) directly; the backend never fetches `ai.base_url`. The backend builds every prompt (`…/prepare/`, `…/prompt/` endpoints return `{messages}`) so the level and fencing rules are the same as server-side. Quiz and practice marking stay on the server model.

Local edition first run (`/api/auth/install/`, anonymous, throttled like login): `GET` → `{local_edition, needs_install, recommended_model}`; `POST {unlock_code}` → `{unlocked: true}` or 400; `POST {unlock_code, email, full_name, password, level}` → 201 User (the first admin, signed in). 404 once an admin exists or when not the local edition.

Own API key (`/api/auth/`, throttled 30/hour): `PUT apikey/` `{provider: openai|anthropic|gemini|groq|openrouter|mistral|custom, base_url? (custom only, public https), model, api_key?}` → User (omit `api_key` to keep the saved one for the same service; 400 with field errors otherwise); `DELETE apikey/` → User; `POST apikey/models/` `{provider, base_url?, api_key?}` → `{models: [id]}` (checks a key without saving it), 400 `{detail}` with a plain message on failure; `POST apikey/test/` → `{text, ms}` from the saved key. The key is never returned.

## LLM `/api/llm/`
| Method | Path | Who | Body / returns |
|---|---|---|---|
| GET | `status/` | any user | `{reachable, error?, models: [{name, size_bytes, parameter_size, family, modified_at}], settings: {default_model, task_models: {tutor, grading, copilot, digest}, openai_base_url, ollama_url}, ollama_effective, ollama_sources: [{key, label, url}], openai_sources: [{key, label, url}]}`. Each model also has `source` (`ollama` | `openai`); LM Studio models are named `openai:<id>` with family `LM Studio`. `ollama_url` empty = the bundled server; `ollama_effective` is the server actually used. Calling it again is "Sync models". Empty model means "use default"; empty default means "no model chosen". |
| PUT | `settings/` | instructor | `{default_model, task_models: {...}, openai_base_url, ollama_url}` → settings. `ollama_url` is scheme+host+port only (no path, query or credentials) |
| POST | `pull/` | instructor | `{name}` → SSE events `{"status", "completed"?, "total"?}` …, then `{"done": true}` |
| POST | `test/` | instructor | `{model}` → `{ok, latency_ms, reply}` |

## Tutor `/api/tutor/`
Own-AI mode: `POST sessions/<id>/prepare/` `{content, mode}` → `{messages}` (stores the question; 60/hour); the browser runs them on the learner's model, then `POST sessions/<id>/reply/` `{content, model}` → 201 Message.

Modules: `pentest | soc | intel | grc | forensics | devsecops`.
| Method | Path | Body / returns |
|---|---|---|
| GET | `sessions/?module=pentest` | `[{id, module, title, lesson, created_at}]` (yours) |
| POST | `sessions/` | `{module, lesson?: slug}` → session |
| GET | `sessions/{id}/` | session + `messages: [{id, role: "user"|"assistant", content, created_at}]` |
| DELETE | `sessions/{id}/` | 204 |
| POST | `sessions/{id}/ask/` | `{content, mode: "hint"|"explain"}` → SSE deltas, then `{"done": true, "message_id"}` |

## Learning `/api/learning/`
First-run skills check and plan: `GET placement/` → `{questions: [{key, module, prompt, points}], points_each}` (no rubrics); `POST placement/prompt/` `{answers: {key: text}}` → `{messages}` (answers fenced); `POST placement/result/` `{raw}` (the learner's AI's marking, lines `Q1: 2 | feedback`) → `{grades, score, max, suggested_level}`, 422 if unreadable; `GET plan/prompt/` → `{messages, recommended: [{slug, title, track, module, minutes}]}` (lessons by level, skipping completed ones). Without an AI (built-in Guide): `POST placement/guide/` `{answers}` → same shape as `placement/result/` (keyword marking, stores the score); `GET plan/guide/` → `{plan_md, recommended}`. Server-side with the learner's API key (else the server model, else the Guide): `POST placement/mark/` `{answers}` → as above plus `marked_by`; `GET plan/write/` → `{plan_md, recommended, written_by}`.

| Method | Path | Returns |
|---|---|---|
| GET | `tracks/` | `[{slug, module, title, summary, lesson_count, completed_count}]` |
| GET | `tracks/{slug}/` | track + `lessons: [{slug, title, order, minutes, completed}]` |
| GET | `lessons/{slug}/` | `{slug, track, module, title, minutes, objectives: [str], body_md, try_it: {label, route} \| null, quiz: [{id, kind: "mcq"|"short", prompt, choices?: [str]}], completed, best_score}` |
| POST | `lessons/{slug}/quiz/` | body `{answers: {"<question id>": <choice index> \| "text"}}` → `{score, max_score, passed, results: [{question, correct, score, max, feedback, explanation}]}` (short answers are graded by the AI, which can take up to a minute) |
| GET | `progress/` | `{lessons_completed, lessons_total, quiz_average, streak_days, tracks: [{slug, module, title, lesson_count, completed_count}]}` |
| GET | `class/` | instructor only: `[{id, email, full_name, level, lessons_completed, quiz_average, practice_average, last_active}]` |

## Practice `/api/practice/`
| Method | Path | Returns |
|---|---|---|
| GET | `scenarios/?kind=soc\|grc` | `[{slug, kind, title, summary, difficulty, task_count, best_score}]` |
| GET | `scenarios/{slug}/` | `{slug, kind, title, summary, brief_md, tasks: [{id, title, prompt, data, fields: [{name, label, type: "choice"|"text"|"number", options?: [str], min?, max?}]}]}` |
| POST | `scenarios/{slug}/submit/` | body `{answers: {"<task id>": {"<field>": value}}}` → `{score, max_score, results: [{task, score, max, feedback, expected: {...}}]}` |
| GET | `submissions/` | `[{id, scenario, title, kind, score, max_score, created_at}]` |

SOC task `data`: `{alert: {time, title, source, raw_log}}`. GRC task `data`: `{context}`.

## Intel `/api/intel/`
| Method | Path | Returns |
|---|---|---|
| GET | `items/?q=&kind=kev\|cve\|news\|advisory&module=` | `[{id, source, kind, title, url, summary, published_at, cve_id, severity, tags: [str]}]` (latest 100) |
| GET | `digest/latest/` | `{date, body_md, radar: {techniques: [{name, count}], vendors: [{name, count}], kinds: [{name, count}]}, model}` or 404 |
| POST | `refresh/` | instructor: `{queued: true}` |

## Labs `/api/labs/`
Own-AI mode: `GET runs/<id>/explain/prompt/` → `{messages}` for the co-pilot, run in the browser.

| Method | Path | Returns |
|---|---|---|
| GET | `templates/` | `[{slug, title, summary, targets: [{name, port}], adapters: [slug]}]` |
| GET | `adapters/` | `[{slug, name, tier: "passive"|"active"|"intrusive", summary, explain, args: [{name, label, type, default?, options?}]}]` |
| GET | `instances/current/` | `{id, template, status: "starting"|"running"|"stopped"|"failed", targets: [{name, host, ip, port, url}], scope: [str], expires_at, created_at}` or 404 |
| POST | `instances/` | `{template}` → instance (one per learner) |
| DELETE | `instances/{id}/` | 204 |
| GET | `instances/{id}/runs/` | `[Run]` |
| POST | `instances/{id}/runs/` | `{adapter, args: {...}}` → Run; `status` is `needs_approval` for active/intrusive, `blocked` if out of scope (with `blocked_reason`) |
| POST | `runs/{id}/approve/` | `{reason}` (reason required for intrusive) → Run (queued) |
| GET | `runs/{id}/` | Run |
| POST | `runs/{id}/explain/` | SSE: the AI co-pilot explains the output and suggests a next step |
| GET | `instances/{id}/findings/` | `[{id, severity: critical/high/medium/low/info, title, detail, adapter, cwe, created_at}]` |

Run: `{id, adapter, args, tier, status: queued|needs_approval|blocked|running|done|failed, blocked_reason, command, output, exit_code, created_at, finished_at}`. Poll `runs/{id}/` every 2 s while it is queued or running.

### Hands-on missions and the browser terminal
| Method | Path | Returns |
|---|---|---|
| GET | `missions/?module=<slug>` | `[MissionCard]`: `{slug, module, title, level, lab, minutes, summary, objective_count, solved_count, points, points_earned}` |
| GET | `missions/{slug}/` | MissionCard + `{brief_md, targets: [{name, port}], objectives: [{key, prompt, points, hint, solved}]}` (never the answers) |
| POST | `missions/{slug}/start/` | the learner's lab instance (201), the same one if it is already this mission's (200), 409 if another lab is running |
| POST | `missions/{slug}/check/` | `{key, answer}` → `{correct, mission: MissionCard}`; 30/min |
| POST | `instances/{id}/terminal/` | `{path: "/term/ws", ticket}`: a 60-second HMAC ticket, owner only, running workbench labs only |
| POST | `instances/{id}/coach/prompt/` | `{mode: hint|explain|next|ask, question?, terminal}` → `{messages}` for the learner's own model |
| POST | `instances/{id}/coach/` | same body plus `auto_reason?` (set when the coach steps in by itself); SSE from the server model, or from the built-in Guide when no model is chosen: first event `{engine: "guide"}`, then `{delta}`…, `{done}`. Guide hints escalate per objective (hint → idea and plan → full walkthrough); answers are never included |

Lab instances also carry `mission` (slug or "") and `has_terminal`.

**Terminal WebSocket** `wss://<host>/term/ws?ticket=…&cols=&rows=` (served by `term-gateway`, Origin-checked, at most 3 per lab). Client → server: text JSON `{"t":"i","d":"<keystrokes>"}` or `{"t":"r","cols":N,"rows":N}`. Server → client: binary terminal output. Close codes ≥ 4000 carry a reason (bad ticket, lab not running, too many sessions).
