function normalize(input) {
  return String(input).normalize('NFKC')
    .replace(/[\u200b-\u200f\u2060\ufeff\ue000\ue001]/g,'')
    .replace(/[०-९]/g, digit => String(digit.charCodeAt(0)-0x966))
}

// This is the only transcript copy kept in the demo tab.
export function maskSensitive(input) {
  return normalize(input)
    .replace(/\b((?:password|passcode|pwd|api[ _-]?key|access token)\s*(?:(?:is\b|hai\b|[:=])\s*|\s+))[^\n,;]+?(?=[.!?](?:\s|$)|[,;\n]|$)/gi,'$1••••')
    .replace(/\b((?:otp|one[ -]time password|verification code|pin|cvv|cvc|security code)\b(?:\s+(?:code|number|no\.?))?\s*(?:is|hai|[:=#-])?\s*)(?:\d[ -]?){2,7}\d\b/gi,'$1••••')
    .replace(/\b[A-Z]{5}\d{4}[A-Z]\b/gi,'••••')
    .replace(/\b[A-Z]\d{7}\b/gi,'••••')
    .replace(/\b((?:aadha+r|aadhar|adhar|uidai|passport|bank account|account|acct|a\/c|card|iban)\b(?:\s*(?:number|no\.?|id))?\s*(?:is|hai|[:=#-])?\s*)(?:[\dO][\s._/‐‑–—-]*){5,18}[\dO]\b/gi,'$1••••')
    .replace(/(?<!\d)(?:\d[\s._/‐‑–—-]*){11,18}\d(?!\d)/g,(number,offset,text)=>{
      // A +91 mobile number has the same digit count as an Aadhaar number.
      if(text[offset-1]==='+' && /^91[ -]?[6-9]\d{4}[ -]?\d{5}$/.test(number))return number
      return '••••'
    })
}

/** Best-effort, local pseudonymization; this does not detect every sensitive value. */
export function maskPII(input) {
  let text = normalize(input)
  const values = new Map();
  const counts = Object.create(null);
  const tokens = [];
  const token = (type, value) => {
    const key = `${type}:${value.toLocaleLowerCase('en-IN').replace(/\s+/g, ' ').trim()}`;
    if (!values.has(key)) {
      counts[type] = (counts[type] || 0) + 1;
      values.set(key, `[${type}_${counts[type]}]`);
    }
    const index = tokens.push(values.get(key)) - 1;
    return `\uE000${index}\uE001`;
  };
  const replace = (type, pattern) => {
    text = text.replace(pattern, match => token(type, match));
  };
  const contextual = (type, pattern) => {
    text = text.replace(pattern, (_, prefix, value) => prefix + token(type, value));
  };

  replace('URL', /\b(?:https?:\/\/|www\.)[^\s<>"']+[^\s<>"'.,!?;:)]/gi);
  replace('EMAIL', /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi);
  replace('ID', /\b[A-Z]{5}\d{4}[A-Z]\b/gi);
  replace('ID', /\b[\w.-]+@[a-z][\w.-]*\b/gi);
  replace('TICKET', /\bSR[ -]*\d+\b/gi);
  replace('ORDER', /\bKH[ -]*\d+\b/gi);
  replace('PHONE', /(?<!\d)(?:(?:\+91|91|0)[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/g);
  replace('ID', /(?<!\d)(?:\d[ -]?){9,18}\d(?!\d)/g);
  contextual('ID', /(\b(?:otp|pin|cvv|verification code)\s*(?:is|hai|:|#|=|-)?\s*)(\d{3,8})\b/gi);
  contextual('ID', /(\b(?:otp|one[ -]time password|verification code|aadhaar(?: number| no\.?)?|aadhar(?: number| no\.?)?|pan(?: number| no\.?)?|upi(?: id)?|(?:bank )?(?:account|a\/c)(?: number| no\.?)?|ifsc)(?:\s*(?:is|hai|:|#|=|-))?\s+)((?=[A-Z0-9@.\/-]*\d)[A-Z0-9][A-Z0-9@.\/-]{3,})\b/gi);
  contextual('TICKET', /(\b(?:ticket|case|complaint)(?:\s*(?:id|number|no\.?|#))?\s*(?:is|hai|:|#|=|-)?\s*)([A-Z0-9][A-Z0-9-]*\d[A-Z0-9-]*)\b/gi);
  contextual('ORDER', /(\b(?:order)(?:\s*(?:id|number|no\.?|#))?\s*(?:is|hai|:|#|=|-)?\s*)([A-Z0-9][A-Z0-9-]*\d[A-Z0-9-]*)\b/gi);
  replace('AMOUNT', /(?:₹\s*|\b(?:rs\.?|inr)\s*)\d[\d,]*(?:\.\d{1,2})?\b|\b\d[\d,]*(?:\.\d{1,2})?\s*(?:rupees|rs\.?)(?!\w)/gi);

  contextual('PERSON', /(\b(?:my name is|mera naam(?: hai)?|my name's|name:)\s+)((?!(?:and|hai|from|here)\b)[a-z]+(?:[ \t]+(?!(?:and|hai|from|here|please|i|with|for|my)\b)[a-z]+){0,2})\b/gi);
  replace('ORGANISATION', /\b(?:[A-Z][\w&-]*[ \t]+){1,6}(?:Pvt\.? Ltd|Private Limited|LLP)\b/g);
  contextual('PERSON', /(\b(?:[Ii] am|[Ii]'m)\s+)([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})\b/g);
  contextual('ADDRESS', /(\b(?:address(?: is)?|deliver(?:y)? (?:address|to)|ship(?:ping)? (?:address|to))\s*(?:is|:|=|-)?\s+)([^\n,;.!?]+(?:,\s*[^\n,;.!?]+){0,2})/gi);
  replace('ID', /(?<!\d)\d{4,}(?!\d)/g);
  return text.replace(/\uE000(\d+)\uE001/g, (_, index) => tokens[Number(index)]);
}
