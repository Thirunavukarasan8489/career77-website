import "server-only";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function layout(lines: string[]): string {
  return `<div style="font-family:Segoe UI,Arial,sans-serif;font-size:16px;line-height:1.5;color:#132426;max-width:480px">${lines.map((l) => `<p>${l}</p>`).join("")}<p style="color:#475C5E;font-size:13px">Career77 · Practice, feedback and progress</p></div>`;
}

export function otpEmail(code: string) {
  return {
    subject: "Your Career77 code",
    text: `Your verification code is ${code}. It works for 5 minutes.\n\nNever share this code. Career77 will never ask for it.`,
    html: layout(["Your verification code is", `<strong style="font-size:30px;letter-spacing:6px">${code}</strong>`, "It works for 5 minutes. Never share this code. Career77 will never ask for it."]),
  };
}

export const otpSms = (code: string) => `${code} is your Career77 verification code. It works for 5 minutes. Never share it with anyone.`;

export function reportReadyEmail(name: string, role: string, url: string) {
  return {
    subject: "Your interview report is ready",
    text: `Hi ${name},\n\nYour ${role} report is ready: ${url}\n\nScores are learning indicators, not hiring predictions.`,
    html: layout([`Hi ${esc(name)},`, `Your ${esc(role)} report is ready.`, `<a href="${esc(url)}">Read your report</a>`, "Scores are learning indicators, not hiring predictions."]),
  };
}

export function contactEmail(topic: string, name: string, email: string, message: string) {
  return { subject: `[Contact] ${topic}`, text: `From: ${name} <${email}>\nTopic: ${topic}\n\n${message}` };
}
