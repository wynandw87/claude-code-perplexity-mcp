#!/usr/bin/env node

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema
} from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import * as fs from 'fs';
import * as path from 'path';
import { loadConfig } from './config.js';
import { createPerplexityClient } from './perplexity-client.js';
import {
  BRAINSTORM_PROMPT, CODE_REVIEW_PROMPT, EXPLAIN_PROMPT,
  SEARCH_WEB_PROMPT, DEEP_RESEARCH_PROMPT
} from './prompts.js';

function formatCitations(citations: string[]): string {
  if (citations.length === 0) return '';
  let text = '\n\n---\n**Sources:**\n';
  for (let i = 0; i < citations.length; i++) {
    text += `- [${i + 1}] ${citations[i]}\n`;
  }
  return text;
}

async function main() {
  try {
    const config = loadConfig();
    const client = createPerplexityClient(config);

    const server = new Server(
      {
        name: 'perplexity-mcp-server',
        version: '1.0.0'
      },
      {
        capabilities: {
          tools: {}
        }
      }
    );

    // Register tools/list handler
    server.setRequestHandler(ListToolsRequestSchema, async () => {
      return {
        tools: [
          {
            name: 'ask',
            description: "Ask Perplexity a question with real-time web-grounded answers and citations. Trigger: 'use perplexity', 'ask perplexity', or 'perplexity:' followed by a question.",
            inputSchema: {
              type: 'object',
              properties: {
                prompt: {
                  type: 'string',
                  description: 'The question or prompt for Perplexity',
                  maxLength: 100000
                },
                model: {
                  type: 'string',
                  description: 'Model identifier (optional, defaults to sonar-pro). Models: sonar, sonar-pro.'
                },
                search: {
                  type: 'boolean',
                  description: 'Enable web search grounding (default: true)',
                  default: true
                }
              },
              required: ['prompt']
            }
          },
          {
            name: 'search_web',
            description: "Search the web using Perplexity with real-time results, domain filtering, recency filtering, and detailed citations. Best-in-class AI search. Trigger: 'perplexity search', 'perplexity web search', or 'search with perplexity'.",
            inputSchema: {
              type: 'object',
              properties: {
                query: {
                  type: 'string',
                  description: 'The search query or question to research on the web',
                  maxLength: 100000
                },
                allowed_domains: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'Only include search results from these domains (max 5)',
                  maxItems: 5
                },
                excluded_domains: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'Exclude these domains from search (max 5). Cannot be combined with allowed_domains.',
                  maxItems: 5
                },
                recency: {
                  type: 'string',
                  description: 'Filter results by recency: "hour", "day", "week", "month"',
                  enum: ['hour', 'day', 'week', 'month']
                },
                detail: {
                  type: 'string',
                  description: 'Search context size: "low" (faster), "medium" (balanced), "high" (most thorough)',
                  enum: ['low', 'medium', 'high']
                }
              },
              required: ['query']
            }
          },
          {
            name: 'deep_research',
            description: "Conduct deep, exhaustive research on a topic using Perplexity's sonar-deep-research model. Best for comprehensive analysis, literature reviews, and multi-source synthesis. May take longer. Trigger: 'perplexity research', 'perplexity deep research', or 'deep research with perplexity'.",
            inputSchema: {
              type: 'object',
              properties: {
                query: {
                  type: 'string',
                  description: 'The research question or topic to investigate deeply',
                  maxLength: 100000
                }
              },
              required: ['query']
            }
          },
          {
            name: 'search_with_reasoning',
            description: "Search the web with step-by-step reasoning using Perplexity's sonar-reasoning-pro model. Best for complex questions requiring multi-step analysis with live web data. Trigger: 'perplexity reason', 'perplexity think', or 'reason with perplexity'.",
            inputSchema: {
              type: 'object',
              properties: {
                prompt: {
                  type: 'string',
                  description: 'The question or problem requiring deep reasoning with web search',
                  maxLength: 100000
                },
                allowed_domains: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'Only include search results from these domains (max 5)',
                  maxItems: 5
                },
                recency: {
                  type: 'string',
                  description: 'Filter results by recency: "hour", "day", "week", "month"',
                  enum: ['hour', 'day', 'week', 'month']
                }
              },
              required: ['prompt']
            }
          },
          {
            name: 'search',
            description: "Get raw ranked search results from Perplexity's search index. Returns structured results with titles, URLs, and snippets. Best for getting a list of sources without AI synthesis. Trigger: 'perplexity raw search', 'perplexity search results'.",
            inputSchema: {
              type: 'object',
              properties: {
                query: {
                  type: 'string',
                  description: 'The search query',
                  maxLength: 100000
                },
                max_results: {
                  type: 'integer',
                  description: 'Maximum number of results to return (default: 10)',
                  default: 10,
                  minimum: 1,
                  maximum: 50
                },
                domain_filter: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'Filter results to these domains only (max 5)',
                  maxItems: 5
                },
                recency: {
                  type: 'string',
                  description: 'Filter results by recency: "hour", "day", "week", "month"',
                  enum: ['hour', 'day', 'week', 'month']
                }
              },
              required: ['query']
            }
          },
          {
            name: 'code_review',
            description: "Have Perplexity review code with web-grounded best practices and current documentation. Trigger: 'perplexity review', 'perplexity code review', or 'have perplexity review'.",
            inputSchema: {
              type: 'object',
              properties: {
                code: {
                  type: 'string',
                  description: 'The code to review',
                  maxLength: 500000
                },
                focus: {
                  type: 'string',
                  description: 'Specific focus area (security, performance, etc.)',
                  default: 'general'
                }
              },
              required: ['code']
            }
          },
          {
            name: 'brainstorm',
            description: "Brainstorm solutions with Perplexity, informed by real-time web data and current trends. Trigger: 'perplexity brainstorm', 'brainstorm with perplexity', or 'perplexity ideas'.",
            inputSchema: {
              type: 'object',
              properties: {
                topic: {
                  type: 'string',
                  description: 'The topic to brainstorm about',
                  maxLength: 100000
                },
                context: {
                  type: 'string',
                  description: 'Additional context',
                  default: '',
                  maxLength: 100000
                }
              },
              required: ['topic']
            }
          },
          {
            name: 'explain',
            description: "Clear explanations of concepts, code, or technical topics using Perplexity with web-grounded accuracy. Trigger: 'perplexity explain'.",
            inputSchema: {
              type: 'object',
              properties: {
                concept: {
                  type: 'string',
                  description: 'What to explain (code, concept, or technical topic)'
                }
              },
              required: ['concept']
            }
          },
          {
            name: 'upload_file',
            description: "Upload a document for Perplexity to analyze. Supports text files (txt, md, py, js, ts, csv, json, etc.) and images (png, jpg, gif, webp). Trigger: 'perplexity upload file', 'upload to perplexity'.",
            inputSchema: {
              type: 'object',
              properties: {
                file_path: {
                  type: 'string',
                  description: 'Absolute path to the file to upload'
                },
                query: {
                  type: 'string',
                  description: 'Optional question to ask about the file immediately after upload',
                  maxLength: 100000
                },
                model: {
                  type: 'string',
                  description: 'Model identifier (optional, defaults to sonar-pro)'
                }
              },
              required: ['file_path']
            }
          }
        ]
      };
    });

    // Register tools/call handler
    server.setRequestHandler(CallToolRequestSchema, async (request) => {
      try {
        const { name, arguments: args } = request.params;

        switch (name) {
          case 'ask': {
            const schema = z.object({
              prompt: z.string().min(1),
              model: z.string().optional(),
              search: z.boolean().optional()
            });
            const input = schema.parse(args);
            const model = input.model || config.defaultModel;

            const result = await client.chat(model, input.prompt);

            let responseText = result.text;
            responseText += formatCitations(result.citations);

            return { content: [{ type: 'text', text: responseText }] };
          }

          case 'search_web': {
            const schema = z.object({
              query: z.string().min(1),
              allowed_domains: z.array(z.string()).max(5).optional(),
              excluded_domains: z.array(z.string()).max(5).optional(),
              recency: z.enum(['hour', 'day', 'week', 'month']).optional(),
              detail: z.enum(['low', 'medium', 'high']).optional()
            });
            const input = schema.parse(args);

            // Build domain filter: positive for allowed, negative for excluded
            let domainFilter: string[] | undefined;
            if (input.allowed_domains && input.allowed_domains.length > 0) {
              domainFilter = input.allowed_domains;
            } else if (input.excluded_domains && input.excluded_domains.length > 0) {
              domainFilter = input.excluded_domains.map(d => `-${d}`);
            }

            const result = await client.chat('sonar-pro', input.query, {
              systemPrompt: SEARCH_WEB_PROMPT,
              searchDomainFilter: domainFilter,
              searchRecencyFilter: input.recency,
              searchContextSize: input.detail
            });

            let responseText = result.text;
            responseText += formatCitations(result.citations);

            return { content: [{ type: 'text', text: responseText }] };
          }

          case 'deep_research': {
            const schema = z.object({
              query: z.string().min(1)
            });
            const input = schema.parse(args);

            const result = await client.deepResearch(input.query, {
              systemPrompt: DEEP_RESEARCH_PROMPT
            });

            let responseText = result.text;
            responseText += formatCitations(result.citations);

            return { content: [{ type: 'text', text: responseText }] };
          }

          case 'search_with_reasoning': {
            const schema = z.object({
              prompt: z.string().min(1),
              allowed_domains: z.array(z.string()).max(5).optional(),
              recency: z.enum(['hour', 'day', 'week', 'month']).optional()
            });
            const input = schema.parse(args);

            const result = await client.reasoningSearch(input.prompt, {
              searchDomainFilter: input.allowed_domains,
              searchRecencyFilter: input.recency
            });

            let responseText = result.text;
            responseText += formatCitations(result.citations);

            return { content: [{ type: 'text', text: responseText }] };
          }

          case 'search': {
            const schema = z.object({
              query: z.string().min(1),
              max_results: z.number().int().min(1).max(50).optional(),
              domain_filter: z.array(z.string()).max(5).optional(),
              recency: z.enum(['hour', 'day', 'week', 'month']).optional()
            });
            const input = schema.parse(args);

            const result = await client.search(input.query, {
              maxResults: input.max_results,
              domainFilter: input.domain_filter,
              recencyFilter: input.recency
            });

            if (result.results.length === 0) {
              return {
                content: [{ type: 'text', text: 'No search results found for this query.' }]
              };
            }

            let responseText = `**Search Results for:** ${result.query}\n\n`;
            for (let i = 0; i < result.results.length; i++) {
              const r = result.results[i];
              responseText += `### ${i + 1}. ${r.title}\n`;
              responseText += `${r.snippet}\n`;
              responseText += `[${r.url}](${r.url})\n\n`;
            }

            return { content: [{ type: 'text', text: responseText }] };
          }

          case 'code_review': {
            const schema = z.object({
              code: z.string().min(1),
              focus: z.string().optional()
            });
            const input = schema.parse(args);
            const focus = input.focus || 'general';

            const prompt = `Please review this code with a focus on ${focus}:\n\n\`\`\`\n${input.code}\n\`\`\`\n\nProvide specific, actionable feedback on:\n1. Potential issues or bugs\n2. Security concerns\n3. Performance optimizations\n4. Best practices\n5. Code clarity and maintainability`;

            const result = await client.chat('sonar-pro', prompt, {
              systemPrompt: CODE_REVIEW_PROMPT
            });

            let responseText = result.text;
            responseText += formatCitations(result.citations);

            return { content: [{ type: 'text', text: responseText }] };
          }

          case 'brainstorm': {
            const schema = z.object({
              topic: z.string().min(1),
              context: z.string().optional()
            });
            const input = schema.parse(args);

            let prompt = `Brainstorm ideas about: ${input.topic}`;
            if (input.context) {
              prompt += `\n\nContext: ${input.context}`;
            }
            prompt += '\n\nProvide creative ideas, alternatives, and considerations. Reference current trends and real-world examples.';

            const result = await client.chat('sonar-pro', prompt, {
              systemPrompt: BRAINSTORM_PROMPT
            });

            let responseText = result.text;
            responseText += formatCitations(result.citations);

            return { content: [{ type: 'text', text: responseText }] };
          }

          case 'explain': {
            const schema = z.object({
              concept: z.string().min(1)
            });
            const input = schema.parse(args);

            const result = await client.chat('sonar', `Explain: ${input.concept}`, {
              systemPrompt: EXPLAIN_PROMPT
            });

            let responseText = result.text;
            responseText += formatCitations(result.citations);

            return { content: [{ type: 'text', text: responseText }] };
          }

          case 'upload_file': {
            const schema = z.object({
              file_path: z.string().min(1),
              query: z.string().optional(),
              model: z.string().optional()
            });
            const input = schema.parse(args);
            const model = input.model || config.defaultModel;

            const filePath = path.resolve(input.file_path);
            if (!fs.existsSync(filePath)) {
              return {
                content: [{ type: 'text', text: `File not found: ${filePath}` }],
                isError: true
              };
            }

            const result = await client.uploadFile(model, filePath, input.query);

            let responseText = result.text;
            responseText += formatCitations(result.citations);
            responseText += `\n\n---\n*File: ${result.fileName}*`;

            return { content: [{ type: 'text', text: responseText }] };
          }

          default:
            throw new Error(`Unknown tool: ${name}`);
        }
      } catch (error: any) {
        return {
          content: [{ type: 'text', text: error.message || 'An error occurred' }],
          isError: true
        };
      }
    });

    // Start server with stdio transport
    const transport = new StdioServerTransport();
    await server.connect(transport);

    console.error('Perplexity MCP Server v1.0.0 running');

    process.on('SIGINT', async () => {
      console.error('Shutting down Perplexity MCP Server...');
      await server.close();
      process.exit(0);
    });

    process.on('SIGTERM', async () => {
      console.error('Shutting down Perplexity MCP Server...');
      await server.close();
      process.exit(0);
    });
  } catch (error: any) {
    console.error('Failed to start Perplexity MCP Server:', error.message);
    process.exit(1);
  }
}

main();
