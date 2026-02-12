import * as fs from 'fs';
import * as path from 'path';
import { Config, CHAT_API_URL, SEARCH_API_URL } from './config.js';

export interface ChatResponse {
  text: string;
  citations: string[];
  usage?: { prompt_tokens: number; completion_tokens: number; total_tokens: number };
}

export interface SearchResult {
  title: string;
  url: string;
  snippet: string;
}

export interface SearchResponse {
  results: SearchResult[];
  query: string;
}

export interface FileUploadResponse {
  text: string;
  citations: string[];
  fileName: string;
}

export class PerplexityClient {
  private apiKey: string;
  private timeout: number;

  constructor(config: Config) {
    this.apiKey = config.apiKey;
    this.timeout = config.timeout;
  }

  async chat(
    model: string,
    prompt: string,
    options?: {
      systemPrompt?: string;
      searchDomainFilter?: string[];
      searchRecencyFilter?: string;
      searchContextSize?: string;
      returnImages?: boolean;
      returnRelatedQuestions?: boolean;
    }
  ): Promise<ChatResponse> {
    try {
      const messages: Array<{ role: string; content: string }> = [];

      if (options?.systemPrompt) {
        messages.push({ role: 'system', content: options.systemPrompt });
      }
      messages.push({ role: 'user', content: prompt });

      const body: Record<string, unknown> = {
        model,
        messages
      };

      if (options?.searchDomainFilter && options.searchDomainFilter.length > 0) {
        body.search_domain_filter = options.searchDomainFilter;
      }
      if (options?.searchRecencyFilter) {
        body.search_recency_filter = options.searchRecencyFilter;
      }
      if (options?.searchContextSize) {
        body.search_context_size = options.searchContextSize;
      }
      if (options?.returnImages) {
        body.return_images = true;
      }
      if (options?.returnRelatedQuestions) {
        body.return_related_questions = true;
      }

      const response = await this.fetchWithTimeout(CHAT_API_URL, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      }, this.timeout);

      if (!response.ok) {
        const errorBody = await response.text();
        throw { status: response.status, message: errorBody };
      }

      const data = await response.json() as any;

      const text = data.choices?.[0]?.message?.content || '';
      const citations: string[] = data.citations || [];

      return { text, citations, usage: data.usage };
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  async deepResearch(
    prompt: string,
    options?: {
      systemPrompt?: string;
      budget?: string;
    }
  ): Promise<ChatResponse> {
    try {
      const messages: Array<{ role: string; content: string }> = [];

      if (options?.systemPrompt) {
        messages.push({ role: 'system', content: options.systemPrompt });
      }
      messages.push({ role: 'user', content: prompt });

      const body: Record<string, unknown> = {
        model: 'sonar-deep-research',
        messages
      };

      // Deep research can take a long time — use 5x timeout
      const response = await this.fetchWithTimeout(CHAT_API_URL, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      }, this.timeout * 5);

      if (!response.ok) {
        const errorBody = await response.text();
        throw { status: response.status, message: errorBody };
      }

      const data = await response.json() as any;

      const text = data.choices?.[0]?.message?.content || '';
      const citations: string[] = data.citations || [];

      return { text, citations, usage: data.usage };
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  async reasoningSearch(
    prompt: string,
    options?: {
      systemPrompt?: string;
      searchDomainFilter?: string[];
      searchRecencyFilter?: string;
    }
  ): Promise<ChatResponse> {
    try {
      const messages: Array<{ role: string; content: string }> = [];

      if (options?.systemPrompt) {
        messages.push({ role: 'system', content: options.systemPrompt });
      }
      messages.push({ role: 'user', content: prompt });

      const body: Record<string, unknown> = {
        model: 'sonar-reasoning-pro',
        messages
      };

      if (options?.searchDomainFilter && options.searchDomainFilter.length > 0) {
        body.search_domain_filter = options.searchDomainFilter;
      }
      if (options?.searchRecencyFilter) {
        body.search_recency_filter = options.searchRecencyFilter;
      }

      const response = await this.fetchWithTimeout(CHAT_API_URL, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      }, this.timeout * 3);

      if (!response.ok) {
        const errorBody = await response.text();
        throw { status: response.status, message: errorBody };
      }

      const data = await response.json() as any;

      const text = data.choices?.[0]?.message?.content || '';
      const citations: string[] = data.citations || [];

      return { text, citations, usage: data.usage };
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  async search(
    query: string,
    options?: {
      maxResults?: number;
      domainFilter?: string[];
      recencyFilter?: string;
    }
  ): Promise<SearchResponse> {
    try {
      const body: Record<string, unknown> = { query };

      if (options?.maxResults) {
        body.max_results = options.maxResults;
      }
      if (options?.domainFilter && options.domainFilter.length > 0) {
        body.domain_filter = options.domainFilter;
      }
      if (options?.recencyFilter) {
        body.recency_filter = options.recencyFilter;
      }

      const response = await this.fetchWithTimeout(SEARCH_API_URL, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      }, this.timeout * 2);

      if (!response.ok) {
        const errorBody = await response.text();
        throw { status: response.status, message: errorBody };
      }

      const data = await response.json() as any;

      const results: SearchResult[] = (data.results || []).map((r: any) => ({
        title: r.title || 'Untitled',
        url: r.url || '',
        snippet: r.snippet || ''
      }));

      return { results, query: data.query || query };
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  async uploadFile(
    model: string,
    filePath: string,
    query?: string
  ): Promise<FileUploadResponse> {
    try {
      const absolutePath = path.resolve(filePath);
      const fileName = path.basename(absolutePath);
      const ext = path.extname(absolutePath).toLowerCase();

      // Read file content
      let fileContent: string;
      const binaryExtensions = new Set(['.pdf', '.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp']);

      if (binaryExtensions.has(ext)) {
        // For binary files, encode as base64 and include as data
        const buffer = fs.readFileSync(absolutePath);
        const base64 = buffer.toString('base64');

        if (['.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp'].includes(ext)) {
          // Image: include as image content
          const mimeType = this.getImageMimeType(ext);
          const promptText = query || 'Analyze this image in detail.';

          const messages = [
            {
              role: 'user',
              content: [
                {
                  type: 'image_url',
                  image_url: { url: `data:${mimeType};base64,${base64}` }
                },
                { type: 'text', text: promptText }
              ]
            }
          ];

          const response = await this.fetchWithTimeout(CHAT_API_URL, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${this.apiKey}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({ model, messages })
          }, this.timeout * 3);

          if (!response.ok) {
            const errorBody = await response.text();
            throw { status: response.status, message: errorBody };
          }

          const data = await response.json() as any;
          return {
            text: data.choices?.[0]?.message?.content || '',
            citations: data.citations || [],
            fileName
          };
        }

        // PDF or other binary: include as base64 text reference
        fileContent = `[Binary file: ${fileName}, ${(buffer.length / 1024).toFixed(1)} KB, base64-encoded]\n\n${base64.substring(0, 5000)}...`;
      } else {
        // Text file: read as UTF-8
        fileContent = fs.readFileSync(absolutePath, 'utf-8');
      }

      const langHint = ext.slice(1) || 'text';
      const promptText = query || 'Analyze this file and provide a detailed summary.';
      const fullPrompt = `File: ${fileName}\n\n\`\`\`${langHint}\n${fileContent}\n\`\`\`\n\n${promptText}`;

      const result = await this.chat(model, fullPrompt);

      return {
        text: result.text,
        citations: result.citations,
        fileName
      };
    } catch (error: any) {
      throw this.handleError(error);
    }
  }

  private getImageMimeType(ext: string): string {
    const mimeTypes: Record<string, string> = {
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.gif': 'image/gif',
      '.webp': 'image/webp',
      '.bmp': 'image/bmp'
    };
    return mimeTypes[ext] || 'image/png';
  }

  private async fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, { ...init, signal: controller.signal });
      return response;
    } finally {
      clearTimeout(timer);
    }
  }

  private handleError(error: any): Error {
    if (error.name === 'AbortError') {
      return new Error('Perplexity API request timed out. Please try again.');
    }
    if (error.message === 'Request timeout') {
      return new Error('Perplexity API request timed out. Please try again.');
    }
    if (error.status === 401 || error.status === 403) {
      return new Error(
        'Invalid Perplexity API key. Please check your PERPLEXITY_API_KEY environment variable.'
      );
    }
    if (error.status === 429) {
      return new Error(
        'Perplexity API rate limit exceeded. Please wait a moment and try again.'
      );
    }
    if (error.status === 400) {
      return new Error(`Perplexity API bad request: ${error.message}`);
    }
    if (
      error.code === 'ENOTFOUND' ||
      error.code === 'ECONNREFUSED' ||
      error.message?.includes('fetch')
    ) {
      return new Error(`Failed to connect to Perplexity API: ${error.message}`);
    }
    return new Error(`Perplexity API error: ${error.message || error}`);
  }
}

export function createPerplexityClient(config: Config): PerplexityClient {
  return new PerplexityClient(config);
}
