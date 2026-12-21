"use client";

import { trackingRefs, demoReference } from "../lib/triage.mjs";
import { encodeRequest } from "../lib/decision-preview.mjs";
import { maskSensitive } from "../lib/mask.mjs";
import { useState, useEffect } from "react";
import { ArrowDownLeft, ArrowRight, ArrowUpRight, Check, ChevronRight, CircleHelp, ClipboardList, Headphones, MessageCircle, Send, ShieldCheck, Sparkles } from "lucide-react";

type Routing = { engine: string; teams: string[]; confidence: number | null; ms: number; tokens: number; costUSD: number; reason: string };
type Ticket = { id: string; ref?: string; owner: string; level: string; reply: string; status: string; message: string; routing?: Routing };
type ChatMessage = { role: "user" | "assistant"; text: string };

const examples = ["How do I book installation?", "Check ticket SR-40112", "Where is my refund?", "My microwave smells burnt"];

function ApplianceArt() {
  return <svg className="appliance-art" viewBox="0 0 440 290" fill="none" aria-hidden="true">
    <circle cx="227" cy="140" r="119" fill="#e6f3f0"/><circle cx="227" cy="140" r="92" stroke="#c7e5dd" strokeWidth="1.5" strokeDasharray="4 7"/>
    <path d="M63 254h318" stroke="#a5cbc1" strokeWidth="2" strokeLinecap="round"/>
    <rect x="100" y="46" width="108" height="208" rx="13" fill="#f9fcfa" stroke="#173c42" strokeWidth="3"/><path d="M101 136h106M116 63v52M116 153v32" stroke="#173c42" strokeWidth="3" strokeLinecap="round"/><path d="M116 254v8m77-8v8" stroke="#173c42" strokeWidth="3" strokeLinecap="round"/>
    <rect x="226" y="112" width="122" height="142" rx="12" fill="#f9fcfa" stroke="#173c42" strokeWidth="3"/><path d="M227 143h120" stroke="#173c42" strokeWidth="3"/><circle cx="287" cy="194" r="35" stroke="#173c42" strokeWidth="3"/><circle cx="287" cy="194" r="26" fill="#d9efea" stroke="#173c42" strokeWidth="2"/><path d="M267 199c10-8 21 10 40-2" stroke="#66aaa0" strokeWidth="2.5" strokeLinecap="round"/><circle cx="244" cy="128" r="3" fill="#48a899"/><path d="M255 128h28" stroke="#173c42" strokeWidth="2" strokeLinecap="round"/><circle cx="331" cy="128" r="4" stroke="#173c42" strokeWidth="2"/>
    <path d="M366 69v24m-12-12h24M69 129v16m-8-8h16" stroke="#64b5a6" strokeWidth="2" strokeLinecap="round"/><path d="M328 52l4 8 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1 4-8z" stroke="#8bc8bb" strokeWidth="1.5"/>
  </svg>;
}

export default function Home() {
  const [tab, setTab] = useState<"chat" | "queue">("chat");
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const [query,setQuery]=useState("")
  const [references,setReferences]=useState<Record<string,string>>({})
  const [staffCopies,setStaffCopies]=useState<Record<string,string>>({})
  function refs(ticket: Ticket){
    return references[ticket.id] || demoReference(ticket.ref) || ""
  }
  const normalize=(value:string)=>value.toLowerCase().replace(/[ #–-]/g,"")
  const visible=tickets.filter(t=>[t.id,refs(t),staffCopies[t.id] || ""].some(value=>normalize(value).includes(normalize(query))))

  async function loadTickets() {
    setError("");
    try {
      const response = await fetch("/api/tickets", { cache: "no-store" });
      if (!response.ok) throw new Error();
      const rows:Ticket[]=await response.json();
      try {
        const saved=Object.fromEntries(rows.map(t=>[t.id,sessionStorage.getItem("kelvin-ref:"+t.id)]).filter(([,v])=>v))
        setReferences(prev=>({...saved,...prev}))
        const copies=Object.fromEntries(rows.map(t=>[t.id,sessionStorage.getItem("kelvin-copy:"+t.id)]).filter(([,v])=>v))
        setStaffCopies(prev=>({...copies,...prev}))
      } catch { /* Storage may be disabled. Keep in-memory references. */ }
      setTickets(rows.sort((a,b)=>Number(a.status==="Resolved")-Number(b.status==="Resolved")||b.level.localeCompare(a.level)));
    } catch { setError("The support queue is unavailable right now. Please try again."); }
  }

  useEffect(()=>{const box=document.querySelector(".conversation"); if(box) box.scrollTop=box.scrollHeight},[messages,tab]);
  async function sendMessage(text: string) {
    const clean = text.trim();
    if (!clean || busy) return;
    const sanitized = maskSensitive(clean);
    setMessage(""); setError(""); setBusy(true);
    setMessages((current) => [...current, { role: "user", text: sanitized }]);
    try {
      const response = await fetch("/api/tickets", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(encodeRequest(clean)) });
      if (!response.ok) throw new Error();
      const ticket: Ticket = await response.json();
      setStaffCopies(prev=>({...prev,[ticket.id]:sanitized}))
      try { sessionStorage.setItem("kelvin-copy:"+ticket.id,sanitized) } catch { /* Keep in memory. */ }
      const tracking=trackingRefs(sanitized).join(" · ")
      if(tracking){
        setReferences(prev=>({...prev,[ticket.id]:tracking}))
        try { sessionStorage.setItem("kelvin-ref:"+ticket.id,tracking) } catch { /* Keep in memory. */ }
      }
      setMessages((current) => [...current, { role: "assistant", text: ticket.reply + "\n\n" + ticket.id + " · " + ticket.status }]);
    } catch { setError("Your message couldn’t be sent. Please try again."); setMessage(sanitized); }
    finally { setBusy(false); }
  }
  async function resolveTicket(id: string) {
    setError("");
    try {
      const response = await fetch("/api/tickets", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
      if (!response.ok) throw new Error();
      await loadTickets();
    } catch { setError("This ticket couldn’t be resolved. Please try again."); }
  }

  return <main>
    <header className="site-header"><div className="header-inner">
      <a href="#home" className="brand" aria-label="Kelvin Home Appliances home"><span className="brand-mark"><span /></span><span className="brand-name">kelvin<span>.</span><small>HOME APPLIANCES</small></span></a>
      <div className="header-right"><span className="header-label"><span className="online-dot" /> Kelvin support</span><span className="header-divider"/><span className="private-label"><ShieldCheck size={16}/> Public demo</span></div>
    </div></header>
    <div className="demo-banner"><ShieldCheck size={15}/><span><strong>Demo environment.</strong> Use fictional details only. No live staff or emergency response.</span></div>
    <div className="page-shell" id="home">
      <div className="breadcrumb">HOME <ChevronRight size={12}/> SUPPORT <ChevronRight size={12}/> <span>HELP CENTER</span></div>
      <section className="hero"><div className="hero-copy"><div className="eyebrow"><span/> KELVIN HOME APPLIANCES</div><h1>Appliance <em>support</em></h1><p>Ask a question or check a sample visit. See who handles your request in the staff queue.</p><div className="hero-note"><span className="hero-note-icon"><Headphones size={17}/></span><span>Thoughtful support, made for your home.</span></div></div><ApplianceArt /></section>
      <section className="support-section" id="support"><div className="section-heading"><div><div className="eyebrow"><span/> KELVIN SUPPORT</div><h2>How can we help?</h2><p>Each message creates a ticket.</p></div><div className="availability"><span className="online-dot"/> Assistant online</div></div>
        <div className="workspace"><div className="workspace-tabs" role="tablist" aria-label="Support views"><button role="tab" aria-selected={tab === "chat"} className={tab === "chat" ? "active" : ""} onClick={() => { setTab("chat"); setError(""); }}><MessageCircle size={17}/> Help chat</button><button role="tab" aria-selected={tab === "queue"} className={tab === "queue" ? "active" : ""} onClick={() => { setTab("queue"); void loadTickets(); }}><ClipboardList size={17}/> Staff queue</button><span className="tabs-caption">Your demo session <Sparkles size={15}/></span></div>
          {tab === "chat" ? <div className="chat-layout"><div className="chat-main"><div className="chat-title"><div className="assistant-avatar"><Sparkles size={19}/></div><div><strong>Kelvin Assistant</strong><span><i/> Here to help</span></div><span className="chat-private"><ShieldCheck size={14}/> DEMO</span></div><div className="conversation" aria-live="polite"><div className="message-row"><div className="mini-avatar"><Sparkles size={14}/></div><div><span className="message-label">KELVIN ASSISTANT</span><div className="bubble assistant">Hi! What can I help you with today? If you have a sample service number, include it here.</div></div></div>{messages.map((item, index) => <div className={`message-row ${item.role === "user" ? "user-row" : ""}`} key={index}>{item.role === "assistant" && <div className="mini-avatar"><Sparkles size={14}/></div>}<div><span className="message-label">{item.role === "user" ? "YOU" : "KELVIN ASSISTANT"}</span><div className={`bubble ${item.role}`}>{item.text}</div></div></div>)}{busy && <p className="thinking">Kelvin Assistant is thinking…</p>}</div><div className="submission-disclosure"><ShieldCheck size={17}/><span>Gemini helps route your request. Use fictional details only.</span></div><form className="composer" onSubmit={(event) => { event.preventDefault(); void sendMessage(message); }}><label htmlFor="message" className="sr-only">Your message</label><input id="message" autoComplete="off" spellCheck={false} maxLength={2000} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Tell us what’s on your mind..."/><button type="submit" disabled={busy || !message.trim()} aria-label="Send message"><Send size={18}/></button></form>{error && <div className="error" role="alert">{error}</div>}</div><aside className="suggestions"><div className="suggestion-icon"><Sparkles size={19}/></div><h3>Not sure where to start?</h3><p>Try a question to get started.</p><div className="example-list">{examples.map((example) => <button key={example} disabled={busy} onClick={() => void sendMessage(example)}><span>{example}</span><ArrowUpRight size={16}/></button>)}</div><div className="aside-foot"><CircleHelp size={17}/><span>Service records dated<br/><strong>11 December 2026</strong></span></div></aside></div> : <div className="queue"><div className="queue-heading"><div><h3>Support queue</h3><p>Staff copies and references are saved in this tab.</p></div><button className="refresh" onClick={() => void loadTickets()}>Refresh <ArrowRight size={15}/></button></div><input className="ref-search" type="search" aria-label="Find by name, ticket, order or invoice" placeholder="Find by name, ticket, order or invoice" value={query} onChange={e=>setQuery(e.target.value)} autoComplete="off"/>{error && <div className="error" role="alert">{error}</div>}{tickets.length === 0 && !error ? <div className="empty-state"><ClipboardList size={25}/><strong>No tickets yet</strong><span>New support requests will appear here.</span></div> : visible.length===0 ? <p role="status">No matching tickets.</p> : <div className="ticket-list">{visible.map((ticket) => <article className="ticket" key={ticket.id}><div className="ticket-top"><span className="ticket-id">#{ticket.id}</span><span className={`status ${ticket.status?.toLowerCase() === "resolved" ? "resolved" : ""}`}>{ticket.status}</span></div><h4>{ticket.message}</h4>{staffCopies[ticket.id] && <p className="staff-copy">{staffCopies[ticket.id]}</p>}{refs(ticket)&&<strong className="ticket-ref">{refs(ticket)}</strong>}<p>{ticket.reply}</p>{ticket.routing && <div className="routing-details"><strong>Routing details</strong><div className="routing-metrics"><span>Engine: {ticket.routing.engine}</span><span>Confidence: {ticket.routing.confidence == null ? "—" : `${(ticket.routing.confidence * 100).toFixed(0)}%`}</span><span>Time: {ticket.routing.ms} ms</span><span>Tokens: {ticket.routing.tokens}</span><span>Cost: ${ticket.routing.costUSD.toFixed(6)}</span></div><div className="routing-teams">{ticket.routing.teams.filter(team => team.toLowerCase() !== ticket.owner.toLowerCase()).map(team => <span key={team}>Secondary: {team}</span>)}</div><p>Reason: {ticket.routing.reason}</p></div>}<div className="ticket-bottom"><span>Owner: <strong>{ticket.owner}</strong></span><span>Level: <strong>{ticket.level}</strong></span>{ticket.status?.toLowerCase() !== "resolved" && <button onClick={() => void resolveTicket(ticket.id)}><Check size={14}/> Mark resolved</button>}</div></article>)}</div>}</div>}
        </div>
      </section><footer><div><span className="footer-brand">kelvin<span>.</span></span><p>Made for the moments that make a home.</p></div><div className="footer-right">A little more care, every day. <ArrowDownLeft size={16}/></div><div className="footer-bottom"><span>© {new Date().getFullYear()} Kelvin Home Appliances</span><span>PUBLIC SUPPORT DEMO &nbsp; · &nbsp; FICTIONAL DATA ONLY</span></div></footer>
    </div>
  </main>;
}
