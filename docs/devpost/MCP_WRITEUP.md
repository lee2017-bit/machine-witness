# Bonus prize write-up for the About text (draft, not yet on Devpost)

Rule (Official Rules 4, read 2026-12-14): "Select the Category and Bonus Prizes the Project is submitted into. Provide any applicable write-up associated with the Bonus Prize selected."

Paste at the end of "About the project", after "What's next", only after the owner approves:

```
## Bonus prize: Best app with Atlassian MCP

Machine Witness's `rovo:mcp` module exposes four read-only actions as tools through the Atlassian MCP server: `get-safety-brief`, `get-zone-history`, `list-hotspots` and `check-action-effectiveness`. Once an org admin turns on the app's tools, an MCP client connected to the site can ask "which zones are hotspots?", "how many person reports at B7 match a machine event?" or "did the fix in SAFE-2 work?" and gets the same numbers the Witness board shows.

An open skill file, https://github.com/lee2017-bit/machine-witness-docs/blob/main/SKILL.md, tells third-party agents when and how to use the tools: a toolbox-talk playbook, a "did the fix work?" playbook, and rules (quote only returned numbers, never call a zone safe, never blame individuals). The same actions back the in-product Rovo agent, so Rovo and outside agents answer from one source of truth.
```
