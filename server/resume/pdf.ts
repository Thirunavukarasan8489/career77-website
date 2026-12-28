import "server-only";
import type { ResumeContent } from "@/db/models/resumeVersion";
import { renderPdf } from "@/server/shared/pdf";

/** A single-column layout, because applicant tracking systems read those most reliably. */
export function resumePdf(c: ResumeContent): Promise<Buffer> {
  const contact = [c.location, c.email, c.phone].filter(Boolean).join("  ·  ");
  const texts = [
    c.name, contact, c.summary, ...c.skills, ...c.education,
    ...c.experience.flatMap((e) => [e.title, e.org, e.dates, ...e.bullets]),
    ...c.projects.flatMap((p) => [p.name, p.detail]),
  ];
  return renderPdf(c.name ? `${c.name} · Resume` : "Resume", texts, (doc) => {
    const heading = (t: string) => {
      if (doc.y > doc.page.height - 120) doc.addPage();
      doc.moveDown(0.9).font("bold").fontSize(11).text(t.toUpperCase(), { characterSpacing: 0.8 });
      const y = doc.y + 2;
      doc.moveTo(48, y).lineTo(doc.page.width - 48, y).lineWidth(0.6).stroke();
      doc.y = y + 6;
      doc.font("body").fontSize(10.5);
    };
    doc.font("bold").fontSize(22).text(c.name || "Your name");
    if (contact) doc.font("body").fontSize(10).text(contact);
    if (c.summary) {
      heading("Summary");
      doc.text(c.summary, { lineGap: 2 });
    }
    if (c.experience.length) {
      heading("Experience");
      c.experience.forEach((e, i) => {
        if (i) doc.moveDown(0.6);
        doc.font("bold").fontSize(11).text([e.title, e.org].filter(Boolean).join(", "));
        if (e.dates) doc.font("body").fontSize(9.5).text(e.dates);
        doc.font("body").fontSize(10.5);
        for (const b of e.bullets) doc.text(`•  ${b}`, { indent: 0, lineGap: 1.5 });
      });
    }
    if (c.projects.length) {
      heading("Projects");
      c.projects.forEach((p, i) => {
        if (i) doc.moveDown(0.4);
        if (p.name) doc.font("bold").text(p.name);
        if (p.detail) doc.font("body").text(p.detail, { lineGap: 1.5 });
      });
    }
    if (c.skills.length) {
      heading("Skills");
      doc.text(c.skills.join(", "), { lineGap: 1.5 });
    }
    if (c.education.length) {
      heading("Education");
      c.education.forEach((e) => doc.text(e));
    }
  });
}
