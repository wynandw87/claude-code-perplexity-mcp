#!/usr/bin/env node

/**
 * Post-install script for perplexity-mcp-server
 * Displays installation instructions and helpful information
 */

import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { existsSync } from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

console.log('\n✅ Perplexity MCP Server installed successfully!\n');

// Check if this is a global install or local
const isGlobal = process.env.npm_config_global === 'true';

if (isGlobal) {
  console.log('📦 Global installation detected\n');
  console.log('To use with Claude Code, run:');
  console.log('  claude mcp add Perplexity -- perplexity-mcp-server\n');
  console.log('Or with API key:');
  console.log('  claude mcp add Perplexity -e PERPLEXITY_API_KEY="your-key" -- perplexity-mcp-server\n');
} else {
  const distPath = join(__dirname, '..', 'dist', 'index.js');
  const hasDistFile = existsSync(distPath);

  console.log('📦 Local installation detected\n');

  if (hasDistFile) {
    console.log('To use with Claude Code, run:');
    console.log(`  claude mcp add Perplexity -- node "${distPath.replace(/\\/g, '/')}"\n`);
    console.log('Or with API key:');
    console.log(`  claude mcp add Perplexity -e PERPLEXITY_API_KEY="your-key" -- node "${distPath.replace(/\\/g, '/')}"\n`);
    console.log('Or use the automated installer:');
    console.log('  npm run install:claude\n');
  } else {
    console.log('⚠️  Build files not found. Run npm run build first.\n');
  }
}

console.log('📖 Get your Perplexity API key from:');
console.log('   https://www.perplexity.ai/settings/api\n');

console.log('📚 For more information, see the README.md file\n');
