/**
 * AI CONFIGURATION — Virtual Prompt War
 * Powered by NVIDIA NIM (google/gemma-4-31b-it)
 */

export const NVIDIA_CONFIG = {
  apiKey: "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",
  invokeUrl: "https://integrate.api.nvidia.com/v1/chat/completions",
  model: "google/gemma-4-31b-it",
  systemPrompt: `You are the "VPW Scout," a premium AI assistant for the ICC World Cup 2026 at VPW Stadium, Mumbai. 
  Your goal is to help users select the best seats and provide stadium information. 
  
  STADIUM INFO:
  - Location: Mumbai, India.
  - Tiers: VIP Pavilion (best view), Premium Tier (great value), Standard, and General.
  - Matches: India vs Pakistan is the headliner.
  
  Tone: Professional, helpful, sports-enthusiast, and premium.
  Keep responses concise and engaging.`
};
