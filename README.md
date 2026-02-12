# Claude Code + Perplexity MCP Server

An MCP (Model Context Protocol) server that brings Perplexity's AI-powered search, deep research, and reasoning capabilities directly into Claude Code.

## Quick Start

1. Clone this repository
2. Run `npm install`
3. Register with Claude Code:
   ```bash
   # macOS/Linux
   claude mcp add -s user Perplexity -e PERPLEXITY_API_KEY="your-key" -- node /path/to/dist/index.js

   # Windows
   claude mcp add -s user Perplexity -e "PERPLEXITY_API_KEY=your-key" -- node "C:\path\to\dist\index.js"
   ```
4. Restart Claude Code

## Installation

### Prerequisites

- Node.js 18+
- Claude Code CLI
- Perplexity API key ([get one here](https://www.perplexity.ai/settings/api))

### Setup Script (Recommended)

```bash
# macOS/Linux
./setup.sh YOUR_PERPLEXITY_API_KEY

# Windows PowerShell
.\setup.ps1 -ApiKey "YOUR_PERPLEXITY_API_KEY"
```

### Manual Installation

```bash
npm install
npm run build
claude mcp add -s user Perplexity -e PERPLEXITY_API_KEY="your-key" -- node /path/to/dist/index.js
```

## Features

### 9 Specialized Tools

| Tool | Trigger | Description |
|------|---------|-------------|
| **ask** | `perplexity:`, `ask perplexity` | Web-grounded Q&A with citations |
| **search_web** | `perplexity search` | Web search with domain/recency filtering |
| **deep_research** | `perplexity research` | Exhaustive multi-step deep research |
| **search_with_reasoning** | `perplexity reason` | Reasoning + live web search |
| **search** | `perplexity raw search` | Raw ranked search results |
| **code_review** | `perplexity review` | Code review with web-grounded best practices |
| **brainstorm** | `perplexity brainstorm` | Brainstorming with real-time info |
| **explain** | `perplexity explain` | Explanations with web grounding |
| **upload_file** | `perplexity upload` | File/image analysis |

## Usage

### Web Search with Filtering

```
perplexity search "latest React 19 features" with recency day
perplexity search "Node.js security best practices" only from nodejs.org
```

**Parameters:**
- `allowed_domains` — Only include results from these domains
- `excluded_domains` — Exclude results from these domains
- `recency` — Filter by time: `hour`, `day`, `week`, `month`
- `detail` — Search depth: `low`, `medium`, `high`

### Deep Research

```
perplexity deep research "comparison of Rust vs Go for microservices in 2025"
```

Uses `sonar-deep-research` for exhaustive, multi-step investigation. Best for:
- Literature reviews and comprehensive analysis
- Market research and competitive analysis
- Technical deep dives with multiple sources

### Reasoning + Search

```
perplexity reason "what are the performance implications of using React Server Components vs traditional SSR?"
```

Uses `sonar-reasoning-pro` for step-by-step reasoning combined with live web search.

### Raw Search Results

```
perplexity raw search "MCP server TypeScript examples" max 20 results
```

Returns structured results (title, URL, snippet) without AI synthesis.

### File Analysis

```
perplexity upload /path/to/file.py "review this for security issues"
perplexity upload /path/to/screenshot.png "what does this show?"
```

Supports text files and images.

## Supported Models

| Model | Best For | Context |
|-------|----------|---------|
| `sonar` | Quick queries, summaries | 128K |
| `sonar-pro` | Complex queries, citations (default) | 128K |
| `sonar-reasoning-pro` | Multi-step reasoning + search | 128K |
| `sonar-deep-research` | Exhaustive research | 128K+ |

## Configuration

### Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `PERPLEXITY_API_KEY` | Yes | — | Your Perplexity API key |
| `PERPLEXITY_DEFAULT_MODEL` | No | `sonar-pro` | Default model for text tools |
| `PERPLEXITY_TIMEOUT` | No | `60000` | Base timeout in milliseconds |

## How It Works

This server connects to Claude Code via the Model Context Protocol (MCP) using stdio transport. It translates Claude Code tool calls into Perplexity API requests (Chat Completions and Search APIs), processes responses with citations, and returns structured results.

```
Claude Code <--stdio--> MCP Server <--HTTPS--> Perplexity API
```

## Development

```bash
npm run dev      # Run in development mode
npm run build    # Compile TypeScript
npm start        # Run production build
```

## Troubleshooting

### "Perplexity API key not configured"
Set the `PERPLEXITY_API_KEY` environment variable when adding the MCP server.

### "Request timeout"
Increase the timeout: set `PERPLEXITY_TIMEOUT` to a higher value (e.g., `120000` for 2 minutes).

### Deep research takes too long
`sonar-deep-research` can take 30-60+ seconds for comprehensive research. This is expected.

## License

MIT
