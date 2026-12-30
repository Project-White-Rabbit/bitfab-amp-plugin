# bitfab-amp-plugin

Bitfab plugin for [Amp](https://ampcode.com): capture real runs of your AI
features as traces, run them again on your current code, and verify the
change helped, all from Amp.

The plugin registers one skill, the Bitfab tools, and the local commands the
skill calls. It is the same workflow the Claude Code, Cursor, and Codex plugins
ship, built on Amp's plugin API.

## Install

```bash
npx bitfab init --editor amp
```

That clones this repository into Amp's plugin directory
(`~/.config/amp/plugins/bitfab`), signs you in to Bitfab, and starts Amp.

To install without signing in:

```bash
npx bitfab plugin-install --editor amp
```

By hand:

```bash
git clone --depth 1 https://github.com/Project-White-Rabbit/bitfab-amp-plugin.git ~/.config/amp/plugins/bitfab
```

Then run `plugins: reload` from Amp's command palette (Ctrl-O), or restart Amp.
Confirm it loaded:

```bash
amp plugins list
```

## Skills

| Skill | What it does |
|---|---|
| `bitfab:update` | Update the plugin and the Bitfab SDK |

To set up tracing or run scenarios, tell Amp what you want, e.g. "trace the checkout
agent with Bitfab". It follows [Set Up Bitfab](https://docs.bitfab.ai/setup).

Ask Amp for the skill by name, e.g. `bitfab:update sdk`,
or invoke it from the command palette with `skill: invoke`.

## Tools

Every Bitfab tool the other plugins expose over MCP is registered directly with
Amp under its bare name (`search_traces`, `get_traces`, `save_dataset`, ...),
so you can ask Amp to query your traces without invoking a skill.

## Update

```bash
npx bitfab update --editor amp plugin
```

Or `git -C ~/.config/amp/plugins/bitfab pull`, then `plugins: reload`.

## Requirements

- Node 18 or newer (the plugin's local commands run under node)
- A Bitfab account. `npx bitfab login` signs you in.
