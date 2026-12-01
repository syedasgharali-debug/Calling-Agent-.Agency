export interface LiveCallbacks {
  onopen: () => void;
  onmessage: (message: any) => void;
  onerror: (error: any) => void;
  onclose: () => void;
}

export class GeminiService {
  private getHeaders(extraHeaders: Record<string, string> = {}): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...extraHeaders
    };
    try {
      const key = localStorage.getItem('gemini_api_key');
      if (key) {
        headers['x-gemini-api-key'] = key;
      }
    } catch (e) {}
    return headers;
  }

  // Backwards compatibility for Live connect if ever invoked
  async connectLive(systemInstruction: string, callbacks: LiveCallbacks, voiceName: string = 'Zephyr') {
    setTimeout(() => {
      callbacks.onopen();
    }, 100);
    return {
      sendRealtimeInput: (_input: any) => {
        // Handled through secure HTTPS chat & TTS proxy endpoints
      },
      close: () => {
        callbacks.onclose();
      }
    };
  }

  async getAgentResponse(message: string, history: { role: 'user' | 'model', parts: { text: string }[] }[] = [], systemInstruction?: string) {
    try {
      const response = await fetch('/api/demo/chat', {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify({ message, history, systemInstruction, enableTools: true })
      });
      if (!response.ok) {
        throw new Error(`Server returned status ${response.status}`);
      }
      const data = await response.json();
      return data.text || "I'm sorry, I couldn't process that request right now.";
    } catch (error) {
      console.error("Gemini Proxy API Error:", error);
      return "I'm having trouble connecting right now. Please try again in a moment.";
    }
  }

  async postProcessCall(payload: {
    callId: string;
    workspaceId?: string;
    agentId?: string;
    agentName?: string;
    caller?: string;
    callee?: string;
    direction?: 'inbound' | 'outbound';
    duration?: string;
    transcript?: string;
    webhookUrl?: string;
  }) {
    try {
      const response = await fetch('/api/calls/post-process', {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify(payload)
      });
      if (!response.ok) return null;
      return await response.json();
    } catch (err) {
      console.error("Post-call processing failed:", err);
      return null;
    }
  }

  cleanHtml(rawText: string): string {
    let text = rawText;
    // Strip scripts
    text = text.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "");
    // Strip styles
    text = text.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, "");
    // Strip head/nav/footer if present to focus on body context
    text = text.replace(/<nav\b[^<]*(?:(?!<\/nav>)<[^<]*)*<\/nav>/gi, "");
    text = text.replace(/<footer\b[^<]*(?:(?!<\/footer>)<[^<]*)*<\/footer>/gi, "");
    
    // Convert some blocks to line breaks
    text = text.replace(/<\/p>|<\/div>|<br\s*\/?>|<\/h[1-6]>/gi, "\n");
    // Strip all remaining tags
    text = text.replace(/<[^>]*>/g, " ");
    // Decode common HTML entities
    text = text
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'");
    
    // Remove excessive empty lines
    text = text.replace(/\n\s*\n+/g, "\n\n").trim();

    // Limit length to keep prompt sizes healthy
    if (text.length > 12000) {
      text = text.slice(0, 12000) + "\n... [Content truncated for optimal AI processing]";
    }
    return text;
  }

  async fetchUrl(url: string): Promise<string> {
    let formattedUrl = url.trim();
    if (!/^https?:\/\//i.test(formattedUrl)) {
      formattedUrl = "https://" + formattedUrl;
    }

    // Try the local backend API first
    try {
      const response = await fetch('/api/fetch-url', {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify({ url: formattedUrl })
      });
      if (response.ok) {
        const data = await response.json();
        if (data && data.text) {
          return data.text;
        }
      }
    } catch (e) {
      console.warn("Backend fetch-url failed, trying client-side CORS proxy...", e);
    }

    // Fallback: Client-side fetch via reliable public CORS proxies
    const corsProxies = [
      `https://corsproxy.io/?${encodeURIComponent(formattedUrl)}`,
      `https://api.allorigins.win/get?url=${encodeURIComponent(formattedUrl)}`
    ];

    for (const proxyUrl of corsProxies) {
      try {
        const response = await fetch(proxyUrl, {
          signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined
        } as any);
        if (response.ok) {
          if (proxyUrl.includes('allorigins.win')) {
            const data = await response.json();
            if (data && data.contents) {
              return this.cleanHtml(data.contents);
            }
          } else {
            const text = await response.text();
            return this.cleanHtml(text);
          }
        }
      } catch (err) {
        console.warn(`CORS Proxy ${proxyUrl} failed:`, err);
      }
    }

    throw new Error("Failed to fetch page content through both backend and client CORS proxies.");
  }

  private speechCache = new Map<string, string>();

  async generateSpeech(text: string, voiceName: string = 'Zephyr') {
    const cacheKey = `${voiceName}:${text.trim()}`;
    const cached = this.speechCache.get(cacheKey);
    if (cached) return cached;

    try {
      let elevenlabsKey = '';
      try {
        elevenlabsKey = localStorage.getItem('elevenlabs_api_key') || '';
      } catch (e) {}

      const response = await fetch('/api/demo/tts', {
        method: 'POST',
        headers: this.getHeaders({
          'xi-api-key': elevenlabsKey
        }),
        body: JSON.stringify({ text, voiceName })
      });
      const data = await response.json();
      if (data.audio) {
        const mimeType = data.mimeType || 'audio/wav';
        const dataUrl = `data:${mimeType};base64,${data.audio}`;
        if (this.speechCache.size >= 40) {
          const oldest = this.speechCache.keys().next().value;
          if (oldest) this.speechCache.delete(oldest);
        }
        this.speechCache.set(cacheKey, dataUrl);
        return dataUrl;
      }
      return null;
    } catch (error) {
      console.error("TTS Proxy Error:", error);
      return null;
    }
  }

  async analyzeSentiment(transcript: string) {
    try {
      const message = `Analyze the sentiment of this call transcript. Return ONLY one word: Positive, Neutral, or Negative.\n\nTranscript: ${transcript}`;
      const systemInstruction = "Return ONLY Positive, Neutral, or Negative.";
      const res = await this.getAgentResponse(message, [], systemInstruction);
      return res.trim() || "Neutral";
    } catch (error) {
      return "Neutral";
    }
  }

  async summarizeCall(transcript: string) {
    try {
      const message = `Summarize this call transcript in 2-3 bullet points.\n\nTranscript: ${transcript}`;
      const systemInstruction = "You are a professional call analytics assistant. Summarize the text concisely.";
      const res = await this.getAgentResponse(message, [], systemInstruction);
      return res || "No summary available.";
    } catch (error) {
      return "Summary failed.";
    }
  }
}

export const geminiService = new GeminiService();
