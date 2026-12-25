import React, { useId } from "react";
import { AiSynthesisEngine } from "../../types/nexus";

/**
 * Original Google Gemini icon: glossy rounded squircle with the 4-color rainbow sparkle.
 */
export const GeminiBrandIcon: React.FC<{ size?: number; className?: string }> = ({
  size = 20,
  className = "",
}) => {
  const uid = useId().replace(/:/g, "");
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`gm-bg-${uid}`} x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F5F7FF" />
          <stop offset="100%" stopColor="#E4E9FA" />
        </linearGradient>
        <radialGradient id={`gm-red-${uid}`} cx="50%" cy="16%" r="55%">
          <stop offset="0%" stopColor="#EA4335" />
          <stop offset="100%" stopColor="#EA4335" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`gm-blue-${uid}`} cx="84%" cy="50%" r="56%">
          <stop offset="0%" stopColor="#1A73E8" />
          <stop offset="100%" stopColor="#4285F4" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`gm-green-${uid}`} cx="50%" cy="84%" r="55%">
          <stop offset="0%" stopColor="#34A853" />
          <stop offset="100%" stopColor="#34A853" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`gm-yellow-${uid}`} cx="16%" cy="50%" r="56%">
          <stop offset="0%" stopColor="#FBBC05" />
          <stop offset="100%" stopColor="#FBBC05" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#gm-bg-${uid})`} stroke="rgba(66,133,244,0.22)" strokeWidth="1.5" />
      <g>
        <path
          d="M32 10C33.1 23.2 40.8 30.9 54 32C40.8 33.1 33.1 40.8 32 54C30.9 40.8 23.2 33.1 10 32C23.2 30.9 30.9 23.2 32 10Z"
          fill="#4285F4"
        />
        <path
          d="M32 10C33.1 23.2 40.8 30.9 54 32C40.8 33.1 33.1 40.8 32 54C30.9 40.8 23.2 33.1 10 32C23.2 30.9 30.9 23.2 32 10Z"
          fill={`url(#gm-red-${uid})`}
        />
        <path
          d="M32 10C33.1 23.2 40.8 30.9 54 32C40.8 33.1 33.1 40.8 32 54C30.9 40.8 23.2 33.1 10 32C23.2 30.9 30.9 23.2 32 10Z"
          fill={`url(#gm-yellow-${uid})`}
        />
        <path
          d="M32 10C33.1 23.2 40.8 30.9 54 32C40.8 33.1 33.1 40.8 32 54C30.9 40.8 23.2 33.1 10 32C23.2 30.9 30.9 23.2 32 10Z"
          fill={`url(#gm-green-${uid})`}
        />
        <path
          d="M32 10C33.1 23.2 40.8 30.9 54 32C40.8 33.1 33.1 40.8 32 54C30.9 40.8 23.2 33.1 10 32C23.2 30.9 30.9 23.2 32 10Z"
          fill={`url(#gm-blue-${uid})`}
        />
      </g>
    </svg>
  );
};

/**
 * Original OpenAI hexagonal interwoven blossom knot mark.
 */
export const OpenAiBrandIcon: React.FC<{ size?: number; className?: string }> = ({
  size = 20,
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
      fill="currentColor"
      fillRule="evenodd"
      clipRule="evenodd"
      d="M22.282 9.821a5.985 5.985 0 0 0-.516-4.91 6.046 6.046 0 0 0-6.51-2.9A6.065 6.065 0 0 0 4.981 4.18a5.985 5.985 0 0 0-3.998 2.9 6.046 6.046 0 0 0 .743 7.097 5.98 5.98 0 0 0 .51 4.911 6.051 6.051 0 0 0 6.515 2.9A5.985 5.985 0 0 0 13.26 24a6.056 6.056 0 0 0 5.772-4.206 5.99 5.99 0 0 0 3.997-2.9 6.056 6.056 0 0 0-.747-7.073zM13.26 22.43a4.476 4.476 0 0 1-2.876-1.04l.141-.081 4.779-2.758a.795.795 0 0 0 .392-.681v-6.737l2.02 1.168a.071.071 0 0 1 .038.052v5.583a4.504 4.504 0 0 1-4.494 4.494zM3.6 18.304a4.47 4.47 0 0 1-.535-3.014l.142.085 4.783 2.759a.771.771 0 0 0 .78 0l5.843-3.369v2.332a.08.08 0 0 1-.033.062L9.74 19.95a4.5 4.5 0 0 1-6.14-1.646zM2.34 7.896a4.485 4.485 0 0 1 2.366-1.973V11.6a.766.766 0 0 0 .388.676l5.815 3.355-2.02 1.168a.076.076 0 0 1-.071 0l-4.83-2.786A4.504 4.504 0 0 1 2.34 7.896zm16.597 3.855l-5.833-3.387L15.119 7.2a.076.076 0 0 1 .071 0l4.83 2.791a4.494 4.494 0 0 1-.676 8.105v-5.678a.79.79 0 0 0-.407-.667zm2.01-3.023l-.141-.085-4.774-2.782a.776.776 0 0 0-.785 0L9.409 9.23V6.897a.066.066 0 0 1 .028-.061l4.83-2.787a4.5 4.5 0 0 1 6.68 4.66zm-12.64 4.135l-2.02-1.164a.08.08 0 0 1-.038-.057V6.075a4.5 4.5 0 0 1 7.375-3.453l-.142.08-4.778 2.758a.795.795 0 0 0-.393.681zm1.097-2.365l2.602-1.5 2.607 1.5v2.999l-2.597 1.5-2.607-1.5z"
    />
  </svg>
);

/**
 * Original Groq lightning bolt + geometric mark matching the user-supplied Groq brand logo.
 */
export const GroqBrandIcon: React.FC<{ size?: number; className?: string }> = ({
  size = 20,
  className = "",
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect x="2" y="2" width="60" height="60" rx="16" fill="#FFFFFF" stroke="rgba(0,0,0,0.1)" strokeWidth="1.5" />
    <path
      d="M27.6 14L12 36.2H22.2L19.4 50L35 27.8H24.8L27.6 14Z"
      fill="#111111"
    />
    <path
      d="M44.5 22.8C39.2 22.8 35.1 26.8 35.1 32C35.1 37.2 39.2 41.2 44.5 41.2C47.1 41.2 49.4 40.2 51.1 38.6V40.8C51.1 44.3 48.3 46.8 44.4 46.8C41.8 46.8 39.6 45.8 38.2 44.3L35.6 47.4C37.8 49.7 40.9 51 44.6 51C50.9 51 55.6 46.8 55.6 40.3V23.4H51.2V25.6C49.5 23.8 47.2 22.8 44.5 22.8ZM45.4 27C48.5 27 51 29.1 51 32C51 34.9 48.5 37 45.4 37C42.3 37 39.8 34.9 39.8 32C39.8 29.1 42.3 27 45.4 27Z"
      fill="#111111"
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
    <path d="M13 7.5L8.8 12.6H12L11 16.5L15.2 11.4H12L13 7.5Z" fill="#10B981" />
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
