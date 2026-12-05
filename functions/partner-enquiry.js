// Become a Partner enquiries: validation and the two emails (club notification and
// the sponsor's acknowledgement). Nothing here is stored; the club keeps the email.

const COUNTRIES = new Map([
  ["NP", "Nepal"],
  ["AU", "Australia"],
  ["GB", "United Kingdom"],
  ["US", "United States"],
  ["CA", "Canada"],
  ["NZ", "New Zealand"],
  ["JP", "Japan"],
  ["KR", "South Korea"],
  ["QA", "Qatar"],
  ["AE", "United Arab Emirates"],
  ["SA", "Saudi Arabia"],
  ["KW", "Kuwait"],
  ["MY", "Malaysia"],
  ["HK", "Hong Kong"],
  ["IN", "India"],
  ["OTHER", "Other country"],
]);

const INTERESTS = new Map([
  ["unsure", "Not sure yet"],
  ["principal", "Principal Partner"],
  ["official", "Official Partner"],
  ["global-founding", "Global Founding Partner"],
  ["community", "Community Partner"],
  ["digital", "Digital Partner"],
  ["match-event", "Match & Event Partner"],
]);

const BUDGETS = {
  NPR: { band1: "Up to NPR 5 lakh", band2: "NPR 5–15 lakh", band3: "NPR 15–30 lakh", band4: "Above NPR 30 lakh" },
  AUD: { band1: "Up to AUD 5,000", band2: "AUD 5,000–10,000", band3: "AUD 10,000–20,000", band4: "Above AUD 20,000" },
  USD: { band1: "Up to USD 3,000", band2: "USD 3,000–7,000", band3: "USD 7,000–15,000", band4: "Above USD 15,000" },
};

const EMAIL = /^[^\s<>,;:@()\\"]+@[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}$/i;
const PHONE = /^\+?[0-9 ()\-.]{6,30}$/;
const HEADER_CONTROL = /[\x00-\x1f\x7f]/;
const MESSAGE_CONTROL = /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/;

function currencyFor(country) {
  if (country === "NP") return "NPR";
  if (country === "AU") return "AUD";
  return "USD";
}

function readPartnerSubmission(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const { company, name, email, phone, country, industry = "", interest, budget = "tbd", objectives = "", prospectus = false, consent, website } = body;
  const texts = [company, name, email, phone, country, industry, interest, budget, objectives];
  if (!texts.every(value => typeof value === "string")) return null;
  if (typeof prospectus !== "boolean" || consent !== true) return null;
  if (website !== undefined && website !== "") return null;
  if (company.length > 120 || name.length > 100 || email.length > 254 || phone.length > 30 || industry.length > 80 || objectives.length > 3000) return null;
  if ([company, name, email, phone, industry].some(value => HEADER_CONTROL.test(value)) || MESSAGE_CONTROL.test(objectives)) return null;
  if (!company.trim() || !name.trim() || !EMAIL.test(email.trim()) || !PHONE.test(phone.trim())) return null;
  if ((phone.match(/[0-9]/g) || []).length < 6) return null;
  if (!COUNTRIES.has(country) || !INTERESTS.has(interest)) return null;
  const currency = currencyFor(country);
  if (budget !== "tbd" && !Object.hasOwn(BUDGETS[currency], budget)) return null;
  return {
    company: company.trim().normalize("NFC"),
    name: name.trim().normalize("NFC"),
    email: email.trim(),
    phone: phone.trim(),
    country,
    industry: industry.trim().normalize("NFC"),
    interest,
    budget,
    currency,
    objectives: objectives.trim().replace(/\r\n?/g, "\n").normalize("NFC"),
    prospectus,
  };
}

function budgetLabel(submission) {
  return submission.budget === "tbd" ? "To be discussed" : BUDGETS[submission.currency][submission.budget];
}

function clubEmail(submission) {
  return {
    subject: "[Partnership enquiry] " + submission.company,
    text: [
      "New partnership enquiry from the website.",
      "",
      "Company / organisation: " + submission.company,
      "Contact person: " + submission.name,
      "Email: " + submission.email,
      "Contact number: " + submission.phone,
      "Country: " + COUNTRIES.get(submission.country),
      "Industry: " + (submission.industry || "Not given"),
      "Partnership interest: " + INTERESTS.get(submission.interest),
      "Indicative budget: " + budgetLabel(submission),
      "Prospectus requested: " + (submission.prospectus ? "Yes" : "No"),
      "Agreed to be contacted: Yes",
      "",
      "Partnership objectives:",
      submission.objectives || "Not given",
      "",
      "Target: reply within 24 hours.",
    ].join("\n"),
  };
}

// Fixed text only: nothing the visitor typed is repeated, so the form can't be used
// to send someone else a message through the club.
const ACKNOWLEDGEMENT = {
  subject: "Thank you for your partnership enquiry | Karnali Surkhet FC",
  text: [
    "Thank you for registering your interest in partnering with Karnali Surkhet FC.",
    "",
    "We have received your enquiry. A member of our commercial team will contact you soon to discuss partnership opportunities.",
    "",
    "If you did not submit this enquiry, you can ignore this email. We will not contact you again.",
    "",
    "Karnali Surkhet FC",
    "The Snow Leopards",
    "https://karnalisurkhetfc.com",
    "",
    "—",
    "",
    "कर्णाली सुर्खेत एफसीसँग साझेदारी गर्न रुचि देखाउनुभएकोमा धन्यवाद।",
    "",
    "हामीले तपाईंको सोधपुछ प्राप्त गरेका छौं। साझेदारीका अवसरबारे छलफल गर्न हाम्रो व्यावसायिक टोलीले छिट्टै तपाईंलाई सम्पर्क गर्नेछ।",
    "",
    "यदि यो सोधपुछ तपाईंले पठाउनुभएको होइन भने यो इमेल बेवास्ता गर्न सक्नुहुन्छ। हामी तपाईंलाई फेरि सम्पर्क गर्ने छैनौं।",
    "",
    "कर्णाली सुर्खेत एफसी",
    "स्नो लेपर्ड्स",
  ].join("\n"),
};

module.exports = { COUNTRIES, INTERESTS, BUDGETS, currencyFor, readPartnerSubmission, clubEmail, ACKNOWLEDGEMENT };
