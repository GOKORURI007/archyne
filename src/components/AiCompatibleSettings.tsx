import { useState } from "react";
import {
  compatibleEndpoint,
  directCompatible,
  EFFORTS,
  type Effort,
  type Thinking,
  type ThinkingDialect,
} from "../ai/compatible";
import { useAiEngine } from "../ai/engine";
import { useT } from "../i18n";

export function AiCompatibleSettings({ disabled }: { disabled: boolean }) {
  const settings = useAiEngine((s) => s.compatible);
  const update = useAiEngine((s) => s.setCompatible);
  const t = useT();
  const endpoint = compatibleEndpoint(settings.baseUrl);
  const [open, setOpen] = useState(!endpoint || !settings.model.trim());
  return (
    <details
      className="ai-server"
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>{t("compatible.settings")}</summary>
      <p className="ai-server-hint">
        {t(directCompatible ? "compatible.hostedNotice" : "compatible.notice")}
      </p>
      <label className="ai-server-field">
        Base URL
        <input
          aria-label="Base URL"
          disabled={disabled}
          type="url"
          value={settings.baseUrl}
          placeholder="https://example.com/v1"
          autoCapitalize="off"
          spellCheck={false}
          onChange={(event) => update({ baseUrl: event.currentTarget.value })}
        />
      </label>
      {settings.baseUrl.length > 0 && !endpoint && (
        <p className="ai-server-hint">
          {t(directCompatible ? "compatible.hostedInvalidUrl" : "compatible.invalidUrl")}
        </p>
      )}
      <label className="ai-server-field">
        API Key
        <input
          aria-label="API Key"
          disabled={disabled}
          type="password"
          value={settings.apiKey}
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => update({ apiKey: event.currentTarget.value })}
        />
      </label>
      <label className="ai-server-field">
        Model ID
        <input
          aria-label="Model ID"
          disabled={disabled}
          value={settings.model}
          spellCheck={false}
          onChange={(event) => update({ model: event.currentTarget.value })}
        />
      </label>
      <label className="ai-server-field">
        {t("compatible.thinking")}
        <select
          aria-label={t("compatible.thinking")}
          disabled={disabled}
          value={settings.thinking}
          onChange={(event) => update({ thinking: event.currentTarget.value as Thinking })}
        >
          <option value="default">{t("compatible.default")}</option>
          <option value="on">{t("compatible.on")}</option>
          <option value="off">{t("compatible.off")}</option>
        </select>
      </label>
      {settings.thinking !== "default" && (
        <label className="ai-server-field">
          {t("compatible.dialect")}
          <select
            aria-label={t("compatible.dialect")}
            disabled={disabled}
            value={settings.dialect}
            onChange={(event) =>
              update({ dialect: event.currentTarget.value as ThinkingDialect })
            }
          >
            <option value="openai">OpenAI · reasoning_effort</option>
            <option value="thinking">DeepSeek · thinking.type</option>
            <option value="template">vLLM / Qwen · chat_template_kwargs</option>
          </select>
        </label>
      )}
      {settings.thinking === "on" && (
        <label className="ai-server-field">
          {t("compatible.effort")}
          <select
            aria-label={t("compatible.effort")}
            disabled={disabled}
            value={settings.effort}
            onChange={(event) => update({ effort: event.currentTarget.value as Effort | "" })}
          >
            <option value="">
              {settings.dialect === "openai" ? "medium" : t("compatible.default")}
            </option>
            {EFFORTS.map((effort) => (
              <option value={effort} key={effort}>
                {effort}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="ai-server-check">
        <input
          disabled={disabled}
          type="checkbox"
          checked={settings.stream}
          onChange={(event) => update({ stream: event.currentTarget.checked })}
        />
        {t("compatible.stream")}
      </label>
      <p className="ai-server-hint">{t("compatible.compatHint")}</p>
    </details>
  );
}
