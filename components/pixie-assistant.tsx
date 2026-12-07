"use client";

import { FormEvent, useState } from "react";
import { MessageCircle, Send, Sparkles, X } from "lucide-react";

type Message = { from: "pixie" | "user"; text: string };

const helpReply = (question: string, isAdmin: boolean) => {
  const text = question.toLowerCase();
  if (/(product|accept|already posted|facebook)/.test(text))
    return isAdmin
      ? "Use Product List to paste products, remove duplicates, or delete Available products. Editors accept an item, then can choose Already posted and add its date and Facebook link."
      : "Open Product List, choose an Available product, then tap Accept. Fill its production details in Production Tracking. When it is live, use Already posted to add the date and Facebook link.";
  if (/(production|draft|revision|approve|denied|admin note)/.test(text))
    return isAdmin
      ? "In Production Tracking, set the task and deadline. Review the editor’s work with Approve, For revision, or Denied. Approved work moves to For Posting."
      : "Your accepted work appears in Production Tracking. Add the title, caption, platform, media links, and posting date/time. Admin reviews and sends it to For Posting.";
  if (/(for posting|schedule|calendar|publish|published)/.test(text))
    return isAdmin
      ? "Approved work appears in For Posting. Set the date and time, then schedule it. Scheduled work appears in Calendar; add the final Facebook link when it is published."
      : "For Posting, scheduling, and final publishing are handled by an admin. You can check the resulting status in Product List and Calendar.";
  if (/(report|monthly|actual|seven|7 days|overdue)/.test(text))
    return "Monthly Report keeps archived product actuals: status, posted/published dates, days to post, and overdue work over 7 days. Only completed months can be archived.";
  if (/(delete|duplicate|remove)/.test(text))
    return isAdmin
      ? "Product List prevents duplicate active entries. Use Remove duplicates to keep the first Available copy, or select Available rows and choose Delete selected. Accepted work is protected."
      : "Only an admin can remove product entries. Duplicate active products are blocked automatically.";
  if (/(analytics|kpi|team|metric)/.test(text))
    return "Analytics tracks published-post metrics. Team KPI tracks approved original production work and points. Use Team KPI for each editor’s weekly output.";
  return "I can help only with using PC Hub Marketing. Ask me about Product List, Production Tracking, For Posting, Calendar, Monthly Report, Analytics, or Team KPI.";
};

export function PixieAssistant({ isAdmin }: { isAdmin: boolean }) {
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<Message[]>([
    {
      from: "pixie",
      text: "Hi! I’m Pixie. I can help you use this marketing app—try asking about products, scheduling, reports, or production tasks.",
    },
  ]);
  const ask = (event: FormEvent) => {
    event.preventDefault();
    const text = question.trim();
    if (!text) return;
    setMessages((current) => [
      ...current,
      { from: "user", text },
      { from: "pixie", text: helpReply(text, isAdmin) },
    ]);
    setQuestion("");
  };
  return (
    <div className="pixie-assistant">
      {open && (
        <section className="pixie-panel" aria-label="Ask Pixie">
          <header>
            <span className="pixie-avatar" aria-hidden="true" />
            <span>
              <strong>Pixie</strong>
              <small>PC Hub app guide</small>
            </span>
            <button
              onClick={() => setOpen(false)}
              aria-label="Close Pixie chat"
            >
              <X size={18} />
            </button>
          </header>
          <div className="pixie-scope">
            <Sparkles size={14} /> Answers only about using this app.
          </div>
          <div className="pixie-messages" aria-live="polite">
            {messages.map((message, index) => (
              <p className={message.from} key={`${message.from}-${index}`}>
                {message.text}
              </p>
            ))}
          </div>
          <form onSubmit={ask}>
            <input
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder="How do I schedule a post?"
              aria-label="Ask Pixie how to use the app"
            />
            <button type="submit" aria-label="Send question to Pixie">
              <Send size={17} />
            </button>
          </form>
        </section>
      )}
      <button
        className="pixie-launcher"
        onClick={() => setOpen((current) => !current)}
        aria-label={open ? "Close Pixie chat" : "Ask Pixie for app help"}
        aria-expanded={open}
      >
        <span className="pixie-avatar" aria-hidden="true" />
        <span>
          <strong>Ask Pixie</strong>
          <small>App help</small>
        </span>
        <MessageCircle size={18} />
      </button>
    </div>
  );
}
