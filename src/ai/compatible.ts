import { readStream, ServerError } from "./server";
import type { AiProvider, ChatMessage } from "./types";

export const EFFORTS = ["minimal", "low", "medium", "high", "xhigh", "max"] as const;
export type Effort = (typeof EFFORTS)[number];
export type Thinking = "default" | "off" | "on";
export type ThinkingDialect = "openai" | "thinking" | "template";

export interface CompatibleSettings {
  baseUrl: string;
  model: string;
  apiKey: string;
  thinking: Thinking;
  effort: Effort | "";
  dialect: ThinkingDialect;
  stream: boolean;
}

export const DEFAULT_COMPATIBLE: CompatibleSettings = {
  baseUrl: "",
  model: "",
  apiKey: "",
  thinking: "default",
  effort: "",
  dialect: "openai",
  stream: true,
};

export const directCompatible = import.meta.env.VITE_ARCHYNE_HOSTED === "1";

export function compatibleEndpoint(baseUrl: string, direct = directCompatible): string | null {
  try {
    const url = new URL(baseUrl.trim());
    const loopback = ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
    if (
      (url.protocol !== "https:" && !(!direct && loopback && url.protocol === "http:")) ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    )
      return null;
    const path = url.pathname.replace(/\/+$/, "");
    url.pathname = path.endsWith("/chat/completions")
      ? path
      : (path || "/v1") + "/chat/completions";
    return url.href;
  } catch {
    return null;
  }
}

export function compatibleBody(
  settings: CompatibleSettings,
  messages: ChatMessage[],
): Record<string, unknown> {
  const body: Record<string, unknown> = {
    model: settings.model.trim(),
    messages,
    stream: settings.stream,
  };
  const enabled = settings.thinking === "on";
  if (settings.thinking !== "default") {
    if (settings.dialect === "openai")
      body.reasoning_effort = enabled ? settings.effort || "medium" : "none";
    else if (settings.dialect === "thinking")
      body.thinking = { type: enabled ? "enabled" : "disabled" };
    else if (settings.dialect === "template")
      body.chat_template_kwargs = { enable_thinking: enabled };
  }
  if (enabled && settings.effort && settings.dialect !== "openai")
    body.reasoning_effort = settings.effort;
  return body;
}

/** The hosted build sends HTTPS requests from the browser; the ZIP uses its local relay. */
export function compatibleProvider(
  settings: CompatibleSettings,
  request: typeof fetch = fetch,
  direct = directCompatible,
): AiProvider {
  const endpoint = compatibleEndpoint(settings.baseUrl, direct);
  const model = settings.model.trim();
  return {
    kind: "openai-compatible",
    available: () => Boolean(endpoint && model),
    async generate(messages, options = {}) {
      if (!endpoint || !model)
        throw new ServerError("Set a valid Base URL and Model ID.", "no-model");
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        Accept: "text/event-stream, application/json",
      };
      if (!direct) headers["X-Archyne-Request"] = "chat-completions";
      if (settings.apiKey.trim()) headers.Authorization = "Bearer " + settings.apiKey.trim();
      let response: Response;
      try {
        const payload = compatibleBody(settings, messages);
        response = await request(direct ? endpoint : "/__archyne/chat-completions", {
          method: "POST",
          credentials: "omit",
          redirect: "error",
          cache: "no-store",
          headers,
          signal: options.signal,
          body: JSON.stringify(direct ? payload : { endpoint, payload }),
        });
      } catch (err) {
        if (options.signal?.aborted)
          throw new DOMException("Generation cancelled", "AbortError");
        throw new ServerError(
          direct
            ? "Could not connect to this HTTPS API from the browser. Check the address and whether the API allows this site via CORS."
            : "Could not reach the local Archyne launcher. Start serve-archyne.py first.",
          "down",
        );
      }
      if (!response.ok) {
        const status = response.status;
        const hint =
          !direct && response.headers.get("X-Archyne-Relay") !== "1"
            ? "Start Archyne using serve-archyne.py, not a static file server."
            : status === 400 || status === 422
              ? "Check your model ID and thinking settings, or try Service default."
              : status === 401 || status === 403
                ? "Check the API key and model access."
                : status === 502
                  ? "Could not reach the configured API, or it attempted a redirect."
                  : "Check the configured API endpoint and model.";
        throw new ServerError("HTTP " + status + ". " + hint, "http");
      }
      const type = response.headers.get("content-type") ?? "";
      let text = "";
      if (type.includes("text/event-stream") && response.body) {
        await readStream(
          response.body,
          (piece) => {
            text += piece;
            options.onToken?.(text);
          },
          (event) => {
            const chunk = event as {
              error?: unknown;
              choices?: Array<{ delta?: { content?: unknown } }>;
            } | null;
            if (chunk?.error)
              throw new ServerError("The API reported a streaming error.", "http");
            const content = chunk?.choices?.[0]?.delta?.content;
            return typeof content === "string" ? content : undefined;
          },
        );
      } else {
        const data = (await response.json().catch(() => null)) as {
          choices?: Array<{ message?: { content?: unknown } }>;
        } | null;
        const content = data?.choices?.[0]?.message?.content;
        if (typeof content === "string") text = content;
        if (text) options.onToken?.(text);
      }
      if (!text.trim())
        throw new ServerError(
          "No assistant text. Check that the API supports Chat Completions and try disabling streaming.",
          "http",
        );
      return text;
    },
  };
}
