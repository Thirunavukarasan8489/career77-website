/**
 * DRAFT legal text. It describes how the product behaves, but it has not been reviewed by a lawyer.
 * Spec section 15: legal review and data retention periods are needed before launch.
 */
export type LegalSection = { heading: string; body: string[] };
export type LegalDoc = { title: string; version: string; updated: string; intro: string; sections: LegalSection[] };

export const privacyPolicy: LegalDoc = {
  title: "Privacy policy",
  // Saved with every consent. Change it together with the text, or nobody can tell what a candidate agreed to.
  version: "2026-12-28",
  updated: "28 December 2026",
  intro: "This page explains what Career77 collects, why, and how you stay in control of it.",
  sections: [
    { heading: "What we collect", body: ["Account details: your name and your email address or mobile number.", "Practice data: the resumes you upload, your interview answers, your reports and your progress.", "Payment records: the plan, amount and status. Card and UPI details are handled by Cashfree and never reach us."] },
    { heading: "Why we use it", body: ["To score and improve your resume, run mock interviews, write reports and build your roadmap.", "To keep your account secure, take payments and answer support requests."] },
    { heading: "Your consent", body: ["AI processing and voice recording have separate consents. Voice recording is off by default.", "You can change either one at any time in Settings. Without AI processing, the AI tools cannot run."] },
    { heading: "Who can see it", body: ["Your reports are private. We do not share them with employers or recruiters, and we do not sell your data.", "Service providers process data for us: cloud hosting in India, our AI provider, our email and SMS provider, and Cashfree for payments."] },
    { heading: "How long we keep it", body: ["[Retention periods to be confirmed.]", "When you delete your account we remove your resumes, interviews, reports and roadmap. Payment records are kept where the law requires it."] },
    { heading: "Your rights", body: ["Under the Digital Personal Data Protection Act 2023 you can access, correct and erase your data, withdraw consent, and raise a grievance.", "Settings lets you download your data or delete your account. For anything else, use the Contact page."] },
  ],
};

export const terms: LegalDoc = {
  title: "Terms",
  version: "2026-12-28",
  updated: "28 December 2026",
  intro: "These are the rules for using Career77. Please read them before you create an account.",
  sections: [
    { heading: "What Career77 is", body: ["Career77 is a practice tool for interviews, resumes and skills. It is not a job board, a recruiter or an employer.", "Scores and feedback are learning indicators. They do not predict or guarantee a hiring outcome."] },
    { heading: "Your account", body: ["Keep your verification codes private. We will never ask you for one.", "You are responsible for what you upload, and it must be yours to share."] },
    { heading: "Your resume stays honest", body: ["Our AI suggests wording and asks you for missing details. You decide what goes in, and you are responsible for its accuracy."] },
    { heading: "Credits and payments", body: ["AI tools use credits. We hold credits when a tool starts and return them if it fails for a reason on our side.", "Prices are in Indian rupees. Payments are processed by Cashfree, and a plan starts once the payment is verified."] },
    { heading: "Fair use", body: ["Do not try to break, overload or copy the service, or use it to harm someone else."] },
    { heading: "Refunds, liability and governing law", body: ["[To be confirmed after legal review.]"] },
  ],
};
