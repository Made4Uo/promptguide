# Prompt Guide — Devpost Submission

## Inspiration
Interacting with AI chat platforms often felt opaque and inefficient. We use several LLMs (ChatGPT, Claude, Gemini, Perplexity, etc.), and each favors different prompt structures and best practices. We also didn’t want to type long, structured prompts every time. Prompt Guide provides a transparent, reliable, and intelligent layer on top of any AI chat interface—powered first by Chrome’s built‑in on‑device AI for privacy and resilience.

## What it does

Prompt Guide injects a lightweight, elegant floating widget into major AI chat platforms. It:

- Monitors session health in real time (latency, token usage vs. context window, error rate)
- Detects hallucination risk via pattern heuristics, self‑consistency checks, and cross‑provider verification
- Enhances prompts by auto‑restructuring casual input into high‑quality, provider‑aware instructions (templates, before/after view)
- Manages saved prompts and session summaries locally (export available)
- Prioritizes Chrome’s built‑in AI (Prompt API + Summarizer API), and gracefully falls back to Gemini/Anthropic/OpenAI when needed

## How we built it

- Manifest V3 extension: service worker background, content script for platform detection, popup/options UI, sidebar widget
- Core modules: `health.js`, `hallucination.js`, `promptEnhancer.js`, `tokenizer.js`, `messageTracker.js`, `providerManager.js`
- Built‑in APIs used:
  - Prompt API for Extensions: `LanguageModel.availability()`, `LanguageModel.create()`, `session.prompt()`, `session.promptStreaming()`
  - Summarizer API: `Summarizer.availability()`, `Summarizer.create()`, chunked summarization fallback
- Privacy & storage: local‑first; no telemetry. API keys stored via Chrome storage and used only for explicit fallback requests
- Permissions: minimal (`storage`, `activeTab`); content scripts limited to supported sites

## Challenges we ran into

- Accurate token usage across providers with different context windows (32K–200K) and code vs. natural‑language content
- Combining hallucination heuristics, self‑consistency, and cross‑provider checks without high latency
- Cross‑site UI injection: evolving DOMs required robust selectors and fallbacks
- Built‑in AI availability: device/storage prerequisites and model readiness needed clear UX + automatic fallback
- UX scope: balancing power with an approachable default experience

## Accomplishments that we’re proud of

- Consistent cross‑platform UX across 10+ AI chat services
- Real‑time health widget with token headroom, latency, and error signals
- Hallucination risk scoring with clear flags and citation checks
- Provider‑aware prompt enhancement that materially improves outputs
- Deep Chrome built‑in AI integration plus robust fallbacks
- Local‑first design with MIT open‑source license
- 41 automated tests covering capabilities, fallbacks, hallucination heuristics, and tokenizer behaviors

## What we learned

- Transparency builds trust: clear health indicators and risk flags empower users
- Structured prompts consistently outperform casual text
- On‑device AI improves privacy/latency; production UIs still need strong fallback paths
- Cross‑site extension UIs are brittle; defensive selectors and maintenance are required
- Simplicity wins: minimal default + discoverable advanced features

## What’s next for Prompt Guide

- Multilingual UI and prompt‑enhancement
- Team/enterprise features: shared prompt libraries, role‑based views, usage analytics
- Stronger verification: knowledge‑graph lookups, citation recommendations
- Multimodal support (image/audio)
- Analytics dashboard: session trends, prompt effectiveness, “best prompt” insights
- Chrome Web Store release and feedback loop
- Browser‑agnostic ports (Edge, Brave; explore Firefox)

## Links and instructions

- Demo video (≤ 3 minutes): Add YouTube/Vimeo link here
- Repo: <https://github.com/MindSwaze/promptguide>
- How to run: Load unpacked via `chrome://extensions/` (steps in README)
- Built‑in AI notes: See “Chrome Built‑in AI APIs used” in README for exact integration points
