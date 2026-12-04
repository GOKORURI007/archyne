import { describe, expect, it } from "vitest";
import {
  compatibleBody,
  compatibleEndpoint,
  compatibleProvider,
  DEFAULT_COMPATIBLE,
} from "./compatible";

describe("OpenAI-compatible provider", () => {
  it("normalizes prefixes or full endpoints without sending credentials over nonlocal HTTP", () => {
    expect(compatibleEndpoint("https://provider.example/v2/openai/")).toBe(
      "https://provider.example/v2/openai/chat/completions",
    );
    expect(compatibleEndpoint("http://127.0.0.1:5000")).toBe(
      "http://127.0.0.1:5000/v1/chat/completions",
    );
    expect(compatibleEndpoint("https://provider.example/v1/chat/completions")).toBe(
      "https://provider.example/v1/chat/completions",
    );
    expect(compatibleEndpoint("http://provider.example/v1")).toBeNull();
    expect(compatibleEndpoint("https://hidden@provider.example/v1")).toBeNull();
    expect(compatibleEndpoint("https://provider.example/v1?token=x")).toBeNull();
  });

  it("sends no thinking parameters by default, and maps each explicit dialect", () => {
    const base = { ...DEFAULT_COMPATIBLE, model: "x" };
    expect(compatibleBody(base, [])).toEqual({ model: "x", messages: [], stream: true });
    expect(compatibleBody({ ...base, thinking: "on", effort: "high" }, [])).toHaveProperty(
      "reasoning_effort",
      "high",
    );
    expect(compatibleBody({ ...base, thinking: "off" }, [])).toHaveProperty(
      "reasoning_effort",
      "none",
    );
    expect(compatibleBody({ ...base, thinking: "on", dialect: "thinking" }, [])).toHaveProperty(
      "thinking.type",
      "enabled",
    );
    expect(
      compatibleBody({ ...base, thinking: "off", dialect: "template" }, []),
    ).toHaveProperty("chat_template_kwargs.enable_thinking", false);
  });

  it("extracts only answer content from a JSON completion or event stream", async () => {
    const settings = { ...DEFAULT_COMPATIBLE, baseUrl: "https://example.com/v1", model: "x" };
    const data = { choices: [{ message: { reasoning_content: "omit", content: "diagram" } }] };
    const json = compatibleProvider(settings, async () => new Response(JSON.stringify(data)));
    expect(await json.generate([])).toBe("diagram");
    const wire =
      'data: {"choices":[{"delta":{"reasoning_content":"omit"}}]}\n\ndata: {"choices":[{"delta":{"content":"flowchart"}}]}\n\ndata: [DONE]\n\n';
    const stream = compatibleProvider(
      settings,
      async () => new Response(wire, { headers: { "Content-Type": "text/event-stream" } }),
    );
    expect(await stream.generate([])).toBe("flowchart");
  });
});

describe("hosted browser direct mode", () => {
  it("sends the completion only to the configured HTTPS origin and does not forward redirects", async () => {
    const settings = {
      ...DEFAULT_COMPATIBLE,
      baseUrl: "https://api.example/v1",
      model: "x",
      apiKey: "test-key",
    };
    let count = 0;
    const provider = compatibleProvider(
      settings,
      async (url, init) => {
        count++;
        expect(url).toBe("https://api.example/v1/chat/completions");
        expect(init?.credentials).toBe("omit");
        expect(init?.redirect).toBe("error");
        expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer test-key");
        expect(new Headers(init?.headers).has("X-Archyne-Request")).toBe(false);
        expect(JSON.parse(String(init?.body))).toEqual({
          model: "x",
          messages: [],
          stream: true,
        });
        return new Response(JSON.stringify({ choices: [{ message: { content: "diagram" } }] }));
      },
      true,
    );
    expect(count).toBe(0);
    expect(await provider.generate([])).toBe("diagram");
    expect(count).toBe(1);
  });

  it("rejects loopback HTTP and explains CORS/network failures", async () => {
    expect(compatibleEndpoint("http://127.0.0.1:8080", true)).toBeNull();
    const settings = { ...DEFAULT_COMPATIBLE, baseUrl: "https://api.example/v1", model: "x" };
    const provider = compatibleProvider(
      settings,
      async () => {
        throw new TypeError("Failed to fetch");
      },
      true,
    );
    await expect(provider.generate([])).rejects.toThrow("CORS");
  });
});
