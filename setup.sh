#!/bin/bash
# Perplexity MCP Server Setup Script
# Usage: ./setup.sh YOUR_PERPLEXITY_API_KEY
# Installs with 'user' scope (available in all your projects)

set -e

# Colors for output
GREEN='\033[0;32m'
RED='\033[0;31m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
GRAY='\033[0;90m'
NC='\033[0m' # No Color

echo -e "${BLUE}Perplexity MCP Server Setup${NC}"
echo ""

# Check if API key was provided
API_KEY="$1"
if [ -z "$API_KEY" ]; then
    echo -e "${RED}Please provide your Perplexity API key${NC}"
    echo "Usage: ./setup.sh YOUR_PERPLEXITY_API_KEY"
    echo ""
    echo "Get an API key at: https://www.perplexity.ai/settings/api"
    exit 1
fi

# Check Node.js version
echo "Checking requirements..."
if ! command -v node &> /dev/null; then
    echo -e "${RED}Node.js is not installed.${NC}"
    echo "Download it at: https://nodejs.org/"
    exit 1
fi

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo -e "${RED}Node.js 18+ is required. Found: $(node -v)${NC}"
    exit 1
fi
echo -e "${GREEN}✓ Node.js $(node -v) found${NC}"

# Check npm
if ! command -v npm &> /dev/null; then
    echo -e "${RED}npm is not installed.${NC}"
    exit 1
fi
echo -e "${GREEN}✓ npm found${NC}"

# Check Claude Code
if ! command -v claude &> /dev/null; then
    echo -e "${RED}Claude Code CLI not found. Please install it first:${NC}"
    echo "npm install -g @anthropic-ai/claude-code"
    exit 1
fi
echo -e "${GREEN}✓ Claude Code CLI found${NC}"

# Get the directory where this script is located
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Install dependencies and build
echo ""
echo "Installing dependencies and building..."
cd "$SCRIPT_DIR"
npm install --quiet

# Verify build output exists
if [ ! -f "$SCRIPT_DIR/dist/index.js" ]; then
    echo "Building server..."
    npm run build
fi

if [ ! -f "$SCRIPT_DIR/dist/index.js" ]; then
    echo -e "${RED}Build failed — dist/index.js not found${NC}"
    exit 1
fi
echo -e "${GREEN}✓ Server built successfully${NC}"

# Remove any existing MCP configuration
echo ""
echo "Configuring Claude Code..."
claude mcp remove Perplexity 2>/dev/null || true

# Add MCP server with user scope and API key as environment variable
claude mcp add -s user Perplexity -e "PERPLEXITY_API_KEY=$API_KEY" -- node "$SCRIPT_DIR/dist/index.js"

echo ""
echo -e "${GREEN}✓ Setup complete!${NC}"
echo ""
echo -e "You can now use Perplexity in Claude Code from any directory!"
echo ""
echo -e "${YELLOW}IMPORTANT: Restart Claude Code for changes to take effect.${NC}"
echo ""
echo "Available tools:"
echo -e "${GRAY}  • ask                    - Web-grounded Q&A${NC}"
echo -e "${GRAY}  • search_web             - Web search with filtering${NC}"
echo -e "${GRAY}  • deep_research          - Exhaustive deep research${NC}"
echo -e "${GRAY}  • search_with_reasoning  - Reasoning + web search${NC}"
echo -e "${GRAY}  • search                 - Raw search results${NC}"
echo -e "${GRAY}  • code_review            - Code analysis${NC}"
echo -e "${GRAY}  • brainstorm             - Creative ideation${NC}"
echo -e "${GRAY}  • explain                - Concept explanations${NC}"
echo -e "${GRAY}  • upload_file            - File analysis${NC}"
