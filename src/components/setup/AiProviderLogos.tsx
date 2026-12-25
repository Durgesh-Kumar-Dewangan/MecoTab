import React from "react";
import { AiSynthesisEngine } from "../../types/nexus";

export const GeminiBrandIcon: React.FC<{ size?: number; className?: string }> = ({
  size = 18,
  className = "",
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="gemini-sparkle-grad" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#4285F4" />
        <stop offset="50%" stopColor="#9B72CB" />
        <stop offset="100%" stopColor="#D96570" />
      </linearGradient>
    </defs>
    <path
      d="M12 2C12.35 7.45 16.55 11.65 22 12C16.55 12.35 12.35 16.55 12 22C11.65 16.55 7.45 12.35 2 12C7.45 11.65 11.65 7.45 12 2Z"
      fill="url(#gemini-sparkle-grad)"
    />
  </svg>
);

export const OpenAiBrandIcon: React.FC<{ size?: number; className?: string }> = ({
  size = 18,
  className = "",
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M20.32 10.11a4.89 4.89 0 0 0-.42-4.02 4.95 4.95 0 0 0-5.32-2.37A4.9 4.9 0 0 0 10.9 2.1a4.96 4.96 0 0 0-4.72 3.43 4.9 4.9 0 0 0-3.27 2.38 4.96 4.96 0 0 0 .61 5.81 4.89 4.89 0 0 0 .42 4.02 4.95 4.95 0 0 0 5.32 2.37 4.9 4.9 0 0 0 3.68 1.62 4.96 4.96 0 0 0 4.72-3.43 4.9 4.9 0 0 0 3.27-2.38 4.96 4.96 0 0 0-.61-5.81Z"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <path
      d="M9.6 8.3l4.8 2.7v5.5M14.4 8.3l-4.8 2.7v5.5M7.2 12.2l4.8 2.7 4.8-2.7"
      stroke="currentColor"
      strokeWidth="1.45"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const GroqBrandIcon: React.FC<{ size?: number; className?: string }> = ({
  size = 18,
  className = "",
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#F55036" />
    <path
      d="M12.2 7.2a4.6 4.6 0 1 0 4.6 4.6v-.5h-3.6"
      stroke="#FFFFFF"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M16.8 11.8v2.2a2.8 2.8 0 0 1-2.8 2.8h-1.6"
      stroke="#FFFFFF"
      strokeWidth="2.1"
      strokeLinecap="round"
    />
  </svg>
);

export const MetaLlamaIcon: React.FC<{ size?: number; className?: string }> = ({
  size = 16,
  className = "",
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M6.8 17c-2 0-3.3-1.7-3.3-4.1 0-3.2 1.8-6.4 4-6.4 1.6 0 2.9 1.6 4.5 4.4 1.6-2.8 2.9-4.4 4.5-4.4 2.2 0 4 3.2 4 6.4 0 2.4-1.3 4.1-3.3 4.1-1.5 0-2.6-1-3.9-3.1l-1.3-2.2-1.3 2.2C9.4 16 8.3 17 6.8 17Z"
      stroke="#0866FF"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const OllamaBrandIcon: React.FC<{ size?: number; className?: string }> = ({
  size = 18,
  className = "",
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M7.5 4.5c0-.8.7-1.5 1.4-1.5.8 0 1.4.8 1.5 2.4l.1 1.3h3l.1-1.3c.1-1.6.7-2.4 1.5-2.4.7 0 1.4.7 1.4 1.5 0 .9-.2 2.1-.5 2.9a5.8 5.8 0 0 1 2 4.4v5.2a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3v-5.2a5.8 5.8 0 0 1 2-4.4c-.3-.8-.5-2-.5-2.9Z"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinejoin="round"
    />
    <circle cx="9.6" cy="12.2" r="1" fill="currentColor" />
    <circle cx="14.4" cy="12.2" r="1" fill="currentColor" />
    <path
      d="M10.4 15.2c.5.5 2.7.5 3.2 0"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </svg>
);

export const OfflineEngineIcon: React.FC<{ size?: number; className?: string }> = ({
  size = 18,
  className = "",
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect x="4" y="4" width="16" height="16" rx="4" stroke="#10B981" strokeWidth="1.8" />
    <path
      d="M13 7.5L8.8 12.6H12L11 16.5L15.2 11.4H12L13 7.5Z"
      fill="#10B981"
    />
  </svg>
);

export const OpenRouterBrandIcon: React.FC<{ size?: number; className?: string }> = ({
  size = 16,
  className = "",
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <circle cx="6" cy="12" r="2.2" stroke="currentColor" strokeWidth="1.8" />
    <circle cx="18" cy="6.5" r="2.2" stroke="currentColor" strokeWidth="1.8" />
    <circle cx="18" cy="17.5" r="2.2" stroke="currentColor" strokeWidth="1.8" />
    <path
      d="M8.2 11.2L15.9 7.3M8.2 12.8L15.9 16.7"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
    />
  </svg>
);

export const AiProviderLogo: React.FC<{
  engine: AiSynthesisEngine;
  size?: number;
  className?: string;
}> = ({ engine, size = 18, className = "" }) => {
  switch (engine) {
    case AiSynthesisEngine.GEMINI_SERVER:
      return <GeminiBrandIcon size={size} className={className} />;
    case AiSynthesisEngine.GROQ_SERVER:
      return <GroqBrandIcon size={size} className={className} />;
    case AiSynthesisEngine.OPENAI_SERVER:
      return <OpenAiBrandIcon size={size} className={className} />;
    case AiSynthesisEngine.CUSTOM_COMPAT_SERVER:
      return <OllamaBrandIcon size={size} className={className} />;
    case AiSynthesisEngine.LOCAL_DETERMINISTIC:
    default:
      return <OfflineEngineIcon size={size} className={className} />;
  }
};

export const AiModelLogo: React.FC<{
  modelId: string;
  provider: AiSynthesisEngine;
  size?: number;
  className?: string;
}> = ({ modelId, provider, size = 14, className = "" }) => {
  const m = modelId.toLowerCase();
  if (m.includes("gemini")) return <GeminiBrandIcon size={size} className={className} />;
  if (m.includes("llama")) return <MetaLlamaIcon size={size} className={className} />;
  if (m.includes("gpt") || m.includes("openai")) return <OpenAiBrandIcon size={size} className={className} />;
  if (m.includes("openrouter")) return <OpenRouterBrandIcon size={size} className={className} />;
  return <AiProviderLogo engine={provider} size={size} className={className} />;
};
