---
name: research-add-items
user-invocable: true
description: Add items (research objects) to existing research outline.
allowed-tools: Bash, Read, Write, Glob, WebSearch, Task, AskUserQuestion
---

# Research Add Items - Supplement Research Objects

## Language and model
- Talk to the user in the language they use (Korean in, Korean out). This covers questions, AskUserQuestion options, summaries, and the text written into files. Keep file keys, field names, category keys, and the `[uncertain]` marker exactly as written, in English, because the scripts match them.
- Search agents run on sonnet (the agent's default), so omit `model` on the Agent call. Only when the user asks for opus (for example `/research-deep opus` or "opus로 해줘"), pass `model: "opus"`. Never choose opus yourself.

## Trigger
`/research-add-items`

## Workflow

### Step 1: Auto-locate Outline
Find `*/outline.yaml` file in current working directory, auto-read.

### Step 2: Get Supplement Sources in Parallel
Simultaneously:
- **A. Ask user**: What items to supplement? Any specific names?
- **B. Ask if Web Search needed**: Launch agent to search for more items?

### Step 3: Merge and Update
- Append new items to outline.yaml
- Display to user for confirmation
- Avoid duplicates
- Save updated outline

## Output
Updated `{topic}/outline.yaml` file (in-place modification)
