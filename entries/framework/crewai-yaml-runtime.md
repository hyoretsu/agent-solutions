---
name: crewai-yaml-runtime
kind: framework
summary: Generic CrewAI runtime that builds agent crews from YAML with guardrails and structured output.
use_when: Declarative multi-agent workflows.
tags: [crewai, agentes, yaml, guardrail, python, orquestracao]
status: seen-in-use
checked: 2026-12-01
source: https://docs.crewai.com
---
- `crewai[tools]` 1.15+. Layout on disk: `agents.yaml` (id -> role, goal, backstory, llm, tools), one YAML per team (name, description, tasks list) and one per product sheet feeding task inputs.
- Task fields follow CrewAI names (`description`, `expected_output`, `agent`, `context`, `markdown`, `human_input`, `output_file`). Extras: `output_model` (name of a Pydantic model from a registry), `guardrails` (registered function names), natural-language guardrail texts, `guardrail_max_retries`.
- `{placeholder}` inputs are checked before the run starts; missing ones abort. A Node-to-Python bridge launches the runtime.

## Example

```python
import re
from pathlib import Path
import yaml
from crewai import Agent, Crew, Task

PLACEHOLDER = re.compile(r"(?<!\{)\{([A-Za-z_][A-Za-z0-9_\-]*)\}(?!\})")
GUARDRAILS = {"not_empty": lambda out: (bool(out.raw.strip()), out.raw)}  # name -> fn

def build_crew(root: Path, team_id: str, inputs: dict) -> Crew:
    agents_cfg = yaml.safe_load((root / "agents.yaml").read_text()) or {}
    team = yaml.safe_load((root / "teams" / f"{team_id}.yaml").read_text())
    agents = {
        aid: Agent(role=c["role"], goal=c["goal"], backstory=c["backstory"], llm=c.get("llm"))
        for aid, c in agents_cfg.items()
    }
    tasks: dict[str, Task] = {}
    for t in team["tasks"]:
        missing = set(PLACEHOLDER.findall(t["description"])) - inputs.keys()
        if missing:
            raise ValueError(f"missing inputs: {sorted(missing)}")
        guard = GUARDRAILS.get((t.get("guardrails") or [None])[0])
        tasks[t["id"]] = Task(
            description=t["description"],
            expected_output=t["expected_output"],
            agent=agents[t["agent"]],
            context=[tasks[c] for c in t.get("context", [])],
            guardrail=guard,
            guardrail_max_retries=t.get("guardrail_max_retries", 3),
        )
    return Crew(agents=list(agents.values()), tasks=list(tasks.values()))

# build_crew(Path("company"), "launch", {"product": "x"}).kickoff(inputs={"product": "x"})
```
