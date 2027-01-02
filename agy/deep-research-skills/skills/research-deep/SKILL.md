---
name: research-deep
description: Read research outline, launch independent agent for each item for deep research. Disable task output.
---

# Research Deep - Deep Research

> On Antigravity, `<plugin-root>` is the folder that holds this skill's `skills/` folder. Write its absolute path in every command. Claude tool names below mean these Antigravity tools: `Read` `read_file`, `Write` `write_file`, `Edit` `edit_file`, `Bash` `run_command`, `Glob` `rg --files` through `run_command`, `WebSearch` `search_web`, `WebFetch` `search_web` or `curl` through `run_command`, `AskUserQuestion` `ask_question`. To start an agent this skill names, call `invoke_subagent` with the matching `TypeName` from `<subagents>`, put the absolute `<plugin-root>` in its `Prompt`, and omit `Model`.

## Language and model
- Talk to the user in the language they use (Korean in, Korean out). This covers questions, AskUserQuestion options, summaries, and the text written into files. Keep file keys, field names, category keys, and the `[uncertain]` marker exactly as written, in English, because the scripts match them.
- Search agents run on sonnet (the agent's default), so omit `model` on the Agent call. Only when the user asks for opus (for example `/research-deep opus` or "opus로 해줘"), pass `model: "opus"`. Never choose opus yourself.

## Trigger
`/research-deep`

## Workflow

### Step 1: Auto-locate Outline
Find `*/outline.yaml` file in current working directory, read items list, execution config (including items_per_agent).

### Step 2: Resume Check
- Check completed JSON files in output_dir
- Skip completed items

### Step 3: Batch Execution
- Batch by batch_size (need user approval before next batch)
- Each agent handles items_per_agent items
- Launch deep-research-skills:web-search-agent (background parallel, disable task output)

**Parameter Retrieval**:
- `{topic}`: topic field from outline.yaml
- `{item_name}`: item's name field
- `{item_related_info}`: item's complete yaml content (name + category + description etc.)
- `{language}`: the language the user writes in (e.g. Korean)
- `{output_dir}`: execution.output_dir from outline.yaml (default: ./results)
- `{fields_path}`: absolute path to {topic}/fields.yaml
- `{output_path}`: absolute path to {output_dir}/{item_name_slug}.json (slugify item_name: replace spaces with _, remove special chars)
- `{source_rule}` and `{strict_flag}`: by default `Tier 3 may support a value only if you also mark that field uncertain` and an empty string. When the user asks for trusted sources only (for example `/research-deep 신뢰 자료만`), `Do not use or list tier 3 sources at all` and `--strict-sources`

**Hard Constraint**: The following prompt must be strictly reproduced, only replacing variables in {xxx}, do not modify structure or wording.

**Prompt Template**:
```python
prompt = f"""## Task
Research {item_related_info}, output structured JSON to {output_path}

## Field Definitions
Read {fields_path} to get all field definitions

## Output Requirements
1. Output JSON according to fields defined in fields.yaml
2. Mark uncertain field values with [uncertain]
3. Add uncertain array at the end of JSON, listing all uncertain field names
4. Write all field values in {language}. Keep JSON keys and [uncertain] in English

## Sources
Follow the source tiers in your instructions (tier 1 first). {source_rule}.
Add a top-level `sources` list to the JSON, one entry per field and page, one entry per field and page, each with the keys `field` (field name), `url`, and `tier` (1, 2, or 3)
Every field except name and category needs a tier 1 or 2 source, or must be listed in `uncertain`.

## Output Path
{output_path}

## Validation
After completing JSON output, run validation script to ensure complete field coverage:
python "<plugin-root>/skills/research/validate_json.py" -f {fields_path} -j {output_path} --require-sources {strict_flag}
Task is complete only after validation passes.
"""
```

**One-shot Example** (assuming researching GitHub Copilot):
```
## Task
Research name: GitHub Copilot
category: International Product
description: Developed by Microsoft/GitHub, first mainstream AI coding assistant, ~40% market share, output structured JSON to {project_dir}/results/GitHub_Copilot.json

## Field Definitions
Read {project_dir}/fields.yaml to get all field definitions

## Output Requirements
1. Output JSON according to fields defined in fields.yaml
2. Mark uncertain field values with [uncertain]
3. Add uncertain array at the end of JSON, listing all uncertain field names
4. Write all field values in Korean. Keep JSON keys and [uncertain] in English

## Sources
Follow the source tiers in your instructions (tier 1 first). Tier 3 may support a value only if you also mark that field uncertain.
Add a top-level `sources` list to the JSON, one entry per field and page, one entry per field and page, each with the keys `field` (field name), `url`, and `tier` (1, 2, or 3)
Every field except name and category needs a tier 1 or 2 source, or must be listed in `uncertain`.

## Output Path
{project_dir}/results/GitHub_Copilot.json

## Validation
After completing JSON output, run validation script to ensure complete field coverage:
python "<plugin-root>/skills/research/validate_json.py" -f {project_dir}/fields.yaml -j {project_dir}/results/GitHub_Copilot.json --require-sources
Task is complete only after validation passes.
```

### Step 4: Wait and Monitor
- Wait for current batch to complete
- Launch next batch
- Display progress

### Step 5: Summary Report
After all complete, output:
- Completion count
- Failed/uncertain marked items
- Output directory

## Agent Config
- Background execution: Yes
- Task Output: Disabled (agent has explicit output file when complete)
- Resume support: Yes
