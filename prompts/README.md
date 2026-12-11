# AI Conversation History (`prompts/`)

Per the Incubyte assessment guidelines, place the complete, unedited export of your AI assistant session(s) in this directory (`.md`, `.json`, `.jsonl`, or `.txt`).

- Do not summarize, edit, or selectively trim the conversation history.
- Redact only sensitive credentials, personal information, or local machine paths if needed.

## Copying the Antigravity Session Transcript

Copy the raw session transcript into this folder using PowerShell:

```powershell
Copy-Item "C:\Users\chand\.gemini\antigravity\brain\763b363f-5016-4e80-8e9e-857d3a2f918e\.system_generated\logs\transcript.jsonl" -Destination ".\prompts\antigravity-transcript.jsonl"
```
