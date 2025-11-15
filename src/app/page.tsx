"use client";

import { FormEvent, KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import styles from "./page.module.css";

type Author = "user" | "agent";

type Message = {
  id: string;
  author: Author;
  text: string;
  createdAt: number;
};

type AgentContext = {
  userName: string | null;
  lastTopic: string | null;
};

const initialMessages: Message[] = [
  {
    id: createId(),
    author: "agent",
    text: "Hey there! 👋 I'm Flowly, your WhatsApp automation co-pilot. Tell me what you need and I'll spin up replies, playbooks, or ideas right away.",
    createdAt: Date.now(),
  },
];

const quickReplies = [
  "Build a welcome message for new leads",
  "How can I automate follow-ups?",
  "Draft a reply for a pricing question",
  "Give me a conversational sales script",
];

const knowledgeBase = [
  {
    intent: "greeting",
    keywords: ["hello", "hi", "hey", "good morning", "good evening", "good afternoon", "greetings"],
    responses: [
      ({ userName }: AgentContext) =>
        `Hi${userName ? ` ${userName}` : ""}! 👋 Great to hear from you. What kind of WhatsApp workflow are you thinking about?`,
      () => "Hey there! I'm ready to help you craft smart WhatsApp replies or set up automations.",
    ],
  },
  {
    intent: "gratitude",
    keywords: ["thanks", "thank you", "appreciate", "grateful"],
    responses: [
      () => "Anytime! If there's another scenario you want to optimise, just drop it here.",
      () => "Happy to help. Want me to polish anything else?",
    ],
  },
  {
    intent: "pricing",
    keywords: ["price", "cost", "budget", "pricing", "expensive", "plan"],
    responses: [
      () =>
        "Here's a solid pricing reply: \"Our plans start at $49/mo and scale with your needs. Want me to break down which tier fits best?\"",
      () => "For pricing chats, try acknowledging the question, anchoring value, then offering a next step. Want an example?",
    ],
  },
  {
    intent: "automation",
    keywords: ["automation", "automate", "workflow", "sequence", "flows", "trigger", "template"],
    responses: [
      () =>
        "Let's automate it! Share the trigger and desired outcome, and I'll blueprint the WhatsApp flow step-by-step.",
      () =>
        "Cool idea. Outline who's messaging you, what they need, and the timing. I'll map out the automation with suggested replies.",
    ],
  },
  {
    intent: "lead",
    keywords: ["lead", "engage", "prospect", "client", "customer", "follow up", "follow-up", "nurture"],
    responses: [
      () =>
        "Try this cadence: warm intro → qualify with 2 quick questions → share a relevant win → close with a choice-based CTA. Want me to draft the messages?",
      () => "I can draft a lead nurture script with personalised hooks. Let me know the product and common objections.",
    ],
  },
  {
    intent: "faq",
    keywords: ["question", "info", "hours", "support", "help", "issue", "problem"],
    responses: [
      () =>
        "For FAQ replies, I recommend a 3-part flow: acknowledge → deliver the answer → invite the next step. Want a ready-to-send template?",
      () =>
        "Share the question and any context you have. I'll craft a human-sounding reply that keeps the chat moving forward.",
    ],
  },
  {
    intent: "schedule",
    keywords: ["schedule", "book", "calendar", "meeting", "call", "appointment"],
    responses: [
      () =>
        "Suggestion: drop a friendly confirmation, give two time options, and include a calendar link. Need me to package that?",
      () =>
        "I can draft a booking reply that feels personal and nudges them to pick a time. Just tell me your availability style.",
    ],
  },
  {
    intent: "angry",
    keywords: ["angry", "frustrated", "upset", "not happy", "complaint", "bad", "annoyed", "hate"],
    responses: [
      () =>
        "Let's de-escalate. Lead with empathy, own the issue briefly, then give a clear path to resolution. Want a tailored response?",
      () =>
        "We can win them back. Acknowledge the pain, reassure them, and offer a fast action. Share details and I'll draft it.",
    ],
  },
];

const adaptiveFallbacks = [
  (context: AgentContext, input: string) =>
    `Got it${context.userName ? `, ${context.userName}` : ""}! Here's a quick take: ${buildMiniAnalysis(input)}. Want me to turn that into a ready-to-send message?`,
  (context: AgentContext) =>
    `Love where this is going${context.userName ? `, ${context.userName}` : ""}. Give me the outcome you're chasing and I'll map a WhatsApp-ready response.`,
  (context: AgentContext) =>
    `I'm on it${context.userName ? `, ${context.userName}` : ""}. Drop any specifics (tone, CTA, timing) and I'll tailor the reply.`,
  (context: AgentContext) =>
    `Sounds interesting${context.userName ? `, ${context.userName}` : ""}! Want me to package that into a quick template you can paste straight into WhatsApp?`,
];

export default function Home() {
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [context, setContext] = useState<AgentContext>({ userName: null, lastTopic: null });
  const typingTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!scrollContainerRef.current) {
      return;
    }
    scrollContainerRef.current.scrollTo({
      top: scrollContainerRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, isTyping]);

  useEffect(() => {
    return () => {
      if (typingTimeout.current) {
        clearTimeout(typingTimeout.current);
      }
    };
  }, []);

  const formattedDate = useMemo(() => formatDate(new Date()), []);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!input.trim()) {
      return;
    }
    const payload = input;
    setInput("");
    pushUserMessage(payload);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      if (input.trim()) {
        const payload = input;
        setInput("");
        pushUserMessage(payload);
      }
    }
  };

  const handleQuickReply = (value: string) => {
    pushUserMessage(value);
  };

  const pushUserMessage = (value: string) => {
    const trimmed = value.trim();
    if (!trimmed) {
      return;
    }
    const nextMessage: Message = createMessage("user", trimmed);
    const nextContext = deriveContext(trimmed, context);
    setContext((prev) => ({
      userName: nextContext.userName ?? prev.userName,
      lastTopic: nextContext.lastTopic ?? prev.lastTopic,
    }));
    setMessages((current) => {
      const nextHistory = [...current, nextMessage];
      runAgentReply(nextHistory, nextContext, trimmed);
      return nextHistory;
    });
  };

  const runAgentReply = (history: Message[], agentContext: AgentContext, userInput: string) => {
    if (typingTimeout.current) {
      clearTimeout(typingTimeout.current);
    }
    setIsTyping(true);
    const { reply, topicHint } = generateReply(history, agentContext, userInput);
    const delay = computeResponseDelay(reply);
    typingTimeout.current = setTimeout(() => {
      setMessages((current) => [...current, createMessage("agent", reply)]);
      setIsTyping(false);
      setContext((prev) => ({
        userName: agentContext.userName ?? prev.userName,
        lastTopic: topicHint ?? agentContext.lastTopic ?? prev.lastTopic,
      }));
    }, delay);
  };

  return (
    <div className={styles.wrapper}>
      <div className={styles.phone}>
        <header className={styles.header}>
          <div className={styles.avatar}>F</div>
          <div>
            <h1 className={styles.title}>Flowly AI</h1>
            <p className={styles.subtitle}>always online • smart WhatsApp replies</p>
          </div>
          <div className={styles.statusDot} aria-hidden />
        </header>
        <div className={styles.chatDate}>{formattedDate}</div>
        <div className={styles.messages} ref={scrollContainerRef}>
          {messages.map((message) => (
            <ChatBubble key={message.id} message={message} />
          ))}
          {isTyping ? <TypingBubble /> : null}
        </div>
        <div className={styles.quickReplies}>
          {quickReplies.map((text) => (
            <button
              key={text}
              type="button"
              className={styles.quickReplyButton}
              onClick={() => handleQuickReply(text)}
            >
              {text}
            </button>
          ))}
        </div>
        <form className={styles.composer} onSubmit={handleSubmit}>
          <textarea
            className={styles.input}
            placeholder="Type a message"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={handleKeyDown}
            rows={1}
          />
          <button type="submit" className={styles.sendButton} aria-label="Send message">
            <SendIcon />
          </button>
        </form>
      </div>
    </div>
  );
}

type ReplyResult = {
  reply: string;
  topicHint: string | null;
};

function generateReply(history: Message[], context: AgentContext, userInput: string): ReplyResult {
  const cleaned = userInput.toLowerCase();
  const tokens = tokenize(cleaned);
  const topicBoost = context.lastTopic ? context.lastTopic.split(" ").filter(Boolean) : [];
  let bestMatchScore = 0;
  let selectedIntent: (typeof knowledgeBase)[number] | null = null;

  for (const entry of knowledgeBase) {
    const score = scoreIntent(entry.keywords, tokens, topicBoost);
    if (score > bestMatchScore) {
      bestMatchScore = score;
      selectedIntent = entry;
    }
  }

  if (selectedIntent && bestMatchScore > 0) {
    const responseTemplate =
      selectedIntent.responses[Math.floor(Math.random() * selectedIntent.responses.length)];
    return {
      reply: responseTemplate({
        ...context,
        lastTopic: selectedIntent.intent,
      }),
      topicHint: selectedIntent.intent,
    };
  }

  const replyTemplate =
    adaptiveFallbacks[Math.floor(Math.random() * adaptiveFallbacks.length)];
  return {
    reply: replyTemplate(context, userInput),
    topicHint: extractTopic(tokens) ?? context.lastTopic,
  };
}

function scoreIntent(keywords: string[], tokens: Set<string>, topicBoost: string[]) {
  let score = 0;
  for (const keyword of keywords) {
    const normalisedKeyword = keyword.toLowerCase();
    const keywordTokens = Array.from(tokenize(normalisedKeyword));
    const hasMatch = keywordTokens.every((word) => tokens.has(word));
    if (hasMatch) {
      score += keywordTokens.length;
    }
  }
  for (const hint of topicBoost) {
    if (tokens.has(hint)) {
      score += 0.5;
    }
  }
  return score;
}

function extractTopic(tokens: Set<string>) {
  const topics = ["pricing", "automation", "leads", "support", "booking"];
  for (const topic of topics) {
    if (tokens.has(topic)) {
      return topic;
    }
  }
  return null;
}

function buildMiniAnalysis(raw: string) {
  const sentences = raw.replace(/\s+/g, " ").trim();
  if (!sentences) {
    return "it sounds like a new idea worth exploring";
  }
  const fragment = sentences.length > 140 ? `${sentences.slice(0, 140)}…` : sentences;
  if (raw.includes("?")) {
    return `we can answer the question: "${fragment.replace(/\?+$/, "?")}" with clarity and a suggested next step`;
  }
  if (raw.toLowerCase().includes("idea") || raw.toLowerCase().includes("plan")) {
    return `I'll shape that into a concrete plan built around "${fragment}"`;
  }
  return `I can translate "${fragment}" into a polished WhatsApp response`;
}

function deriveContext(message: string, current: AgentContext): AgentContext {
  const possibleName = extractName(message);
  const lastTopic = extractTopic(tokenize(message.toLowerCase())) ?? current.lastTopic;
  return {
    userName: possibleName ?? current.userName,
    lastTopic,
  };
}

function extractName(message: string): string | null {
  const namePatterns = [
    /i(?:'| a)m ([A-Z][a-z]+)/,
    /my name is ([A-Z][a-z]+)/,
    /this is ([A-Z][a-z]+)/,
  ];
  for (const pattern of namePatterns) {
    const match = message.match(pattern);
    if (match && match[1]) {
      return match[1];
    }
  }
  return null;
}

function tokenize(input: string): Set<string> {
  return new Set(
    input
      .toLowerCase()
      .replace(/[^a-z0-9\s]/gi, " ")
      .split(/\s+/)
      .filter(Boolean)
  );
}

function computeResponseDelay(reply: string) {
  const words = reply.split(/\s+/).filter(Boolean).length;
  return Math.min(4000, Math.max(900, words * 120));
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  }).format(date);
}

function createId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2);
}

function createMessage(author: Author, text: string): Message {
  return {
    id: createId(),
    author,
    text,
    createdAt: getTimestamp(),
  };
}

function getTimestamp() {
  return Date.now();
}

function ChatBubble({ message }: { message: Message }) {
  const time = useMemo(
    () =>
      new Intl.DateTimeFormat("en-US", {
        hour: "numeric",
        minute: "2-digit",
      }).format(message.createdAt),
    [message.createdAt]
  );
  const bubbleClass =
    message.author === "user" ? `${styles.bubble} ${styles.bubbleUser}` : `${styles.bubble} ${styles.bubbleAgent}`;
  return (
    <div className={styles.messageRow} data-author={message.author}>
      <div className={bubbleClass}>
        <span className={styles.bubbleText}>{message.text}</span>
        <span className={styles.timestamp}>{time}</span>
      </div>
    </div>
  );
}

function TypingBubble() {
  return (
    <div className={styles.messageRow} data-author="agent">
      <div className={`${styles.bubble} ${styles.bubbleAgent}`}>
        <span className={styles.typingDots}>
          <span />
          <span />
          <span />
        </span>
      </div>
    </div>
  );
}

function SendIcon() {
  return (
    <svg
      className={styles.sendIcon}
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-hidden="true"
    >
      <path
        d="M3.4 20.6c-.6.3-1.3-.3-1.1-.9L4 13.5 12 12 4 10.5 2.3 4.3c-.2-.6.5-1.2 1.1-.9l19.2 7.7c.7.3.7 1.3 0 1.6L3.4 20.6z"
        fill="currentColor"
      />
    </svg>
  );
}
