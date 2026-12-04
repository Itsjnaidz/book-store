// Friendly scripted replies for basic chat ("hi", "thanks", "bye"...). These never reach the backend.
// Anything else is treated as a book request and sent to the AI endpoint.
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const clean = (t) => t.toLowerCase().replace(/[^a-z0-9\s']/g, " ").replace(/\s+/g, " ").trim();

const RULES = [
  [/^(good )?(morning|afternoon|evening)( po)?$/, (m) => `Good ${m[2]}! What book can I help you find today?`],
  [/^(hi|hello|hey|hiya|yo|hola|kumusta|musta|hello there|hi there|hey there)( po)?$/, () =>
    pick(["Hello! How can I help you find a book today?", "Hi there! Tell me a course code, topic or budget and I'll look for matching books.", "Hey! What are you looking for?"])],
  [/^(how are you|how are you doing|how r u|how's it going|hows it going|kumusta ka)$/, () =>
    "I'm doing great, thanks for asking! Which book or course do you need help with?"],
  [/^(what's up|whats up|sup)$/, () => "Just here to help you find books. What do you need?"],
  [/^(thanks|thank you|thank u|thanks a lot|thank you so much|ty|salamat|salamat po)$/, () =>
    pick(["You're welcome! Anything else you need?", "Happy to help! Let me know if you want to look for another book."])],
  [/^(bye|goodbye|good bye|see you|see ya|later|paalam|ok bye|okay bye)$/, () =>
    "Goodbye! Come back anytime you need a book."],
  [/^(ok|okay|k|cool|nice|great|alright|sige|got it)$/, () => "Great! Let me know what you'd like to look for."],
  [/^(who are you|what are you|what is your name|what's your name|your name|who r u)$/, () =>
    "I'm the Campus Books assistant. I help you find textbooks in our store."],
  [/^(help|what can you do|what can you do for me|how do you work|how does this work|how can you help|can you help me)$/, () =>
    "I can find books by title, author, course code (like ITE101), topic or budget. Try “required books for ITE101” or “cheap math textbook”."],
];

export default function smallTalk(text) {
  const t = clean(text);
  if (!t || t.split(" ").length > 6) return null;
  for (const [re, reply] of RULES) { const m = t.match(re); if (m) return reply(m); }
  return null;
}
