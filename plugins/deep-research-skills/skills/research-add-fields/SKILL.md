---
name: research-add-fields
user-invocable: true
description: Add field definitions to existing research outline.
allowed-tools: Bash, Read, Write, Glob, WebSearch, Task, AskUserQuestion
---

# Research Add Fields - Supplement Research Fields

## Language and model
- Talk to the user in the language they use (Korean in, Korean out). This covers questions, AskUserQuestion options, summaries, and the text written into files. Keep file keys, field names, category keys, and the `[uncertain]` marker exactly as written, in English, because the scripts match them.
- Search agents run on sonnet (the agent's default), so omit `model` on the Agent call. Only when the user asks for opus (for example `/research-deep opus` or "opus로 해줘"), pass `model: "opus"`. Never choose opus yourself.

## Trigger
`/research-add-fields`

## Workflow

### Step 1: Auto-locate Fields File
Find `*/fields.yaml` file in current working directory, auto-read existing fields definitions.

### Step 2: Get Supplement Source
Ask user to choose:
- **A. User direct input**: User provides field names and descriptions
- **B. Web Search**: Launch agent to search common fields in this domain

### Step 3: Display and Confirm
- Display suggested new fields list
- User confirms which fields to add
- User specifies field category and detail_level

### Step 4: Save Update
Append confirmed fields to fields.yaml, save file.

## Output
Updated `{topic}/fields.yaml` file (in-place modification, requires user confirmation)
