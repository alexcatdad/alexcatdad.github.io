import { formatWorkDates, splitWorkByEra } from '@/lib/resume-utils';
import type { JSONResume } from '@/types/json-resume';

export function generateMarkdown(resume: JSONResume): string {
  const sections: string[] = [];
  const basics = resume.basics ?? {};

  if (basics.name) sections.push(`# ${basics.name}`, '');
  if (basics.label) sections.push(`## ${basics.label}`, '');

  const location = [basics.location?.city, basics.location?.countryCode].filter(Boolean).join(', ');
  const contactParts = [basics.email, location, basics.phone].filter(Boolean);
  if (contactParts.length > 0) sections.push(contactParts.join(' | '), '');

  const profiles = new Map((basics.profiles ?? []).map(({ network, url }) => [url, network]));
  if (basics.url && !profiles.has(basics.url)) profiles.set(basics.url, 'Website');
  if (profiles.size > 0) {
    const links = Array.from(profiles, ([url, label]) => `[${label}](${url})`);
    sections.push(links.join(' · '), '');
  }

  if (basics.summary) {
    sections.push('## Professional Summary', '', basics.summary, '');
  }

  if (resume.programmingLanguages) sections.push(resume.programmingLanguages, '');

  const { agenticEra, foundation } = splitWorkByEra(resume.work ?? []);
  if (agenticEra.length || foundation.length) {
    sections.push('## Professional Experience', '');
    for (const [label, jobs] of [
      ['Agentic Era', agenticEra],
      ['Foundation', foundation],
    ] as const) {
      if (!jobs.length) continue;
      sections.push(`### ${label}`, '');

      for (const job of jobs) {
        const title = [job.position, job.name].filter(Boolean).join(' — ');
        if (title) sections.push(`#### ${title}`, '');

        const dates = formatWorkDates(job);
        if (dates) sections.push(`*${dates}*`, '');
        if (job.summary) sections.push(job.summary, '');
        if (job.highlights?.length) {
          sections.push(...job.highlights.map((highlight) => `- ${highlight}`), '');
        }
        if (job.keywords?.length) {
          sections.push(`**Technologies** · ${job.keywords.join(', ')}`, '');
        }
      }
    }
  }

  if (resume.projects?.length) {
    sections.push('## Projects', '');
    for (const project of resume.projects) {
      const title = project.name ?? project.url;
      if (title) {
        sections.push(project.url ? `### [${title}](${project.url})` : `### ${title}`, '');
      }
      if (project.description) sections.push(project.description, '');
      if (project.highlights?.length) {
        sections.push(...project.highlights.map((highlight) => `- ${highlight}`), '');
      }
      if (project.keywords?.length) {
        sections.push(`**Technologies** · ${project.keywords.join(', ')}`, '');
      }
    }
  }

  if (resume.skills?.length) {
    sections.push('## Technical Skills', '');
    for (const skill of resume.skills) {
      if (!skill.name) continue;
      sections.push(`### ${skill.name}`, '');
      if (skill.level) sections.push(`*${skill.level}*`, '');
      if (skill.keywords?.length) sections.push(skill.keywords.join(' · '), '');
    }
  }

  if (resume.publications?.length) {
    sections.push('## Publications', '');
    for (const publication of resume.publications) {
      if (publication.name) sections.push(`### ${publication.name}`, '');
      if (publication.publisher) sections.push(`**${publication.publisher}**`, '');
      if (publication.releaseDate) sections.push(`*${publication.releaseDate}*`, '');
      if (publication.summary) sections.push(publication.summary, '');
      if (publication.url) sections.push(`[Read Publication](${publication.url})`, '');
    }
  }

  if (resume.languages?.length) {
    sections.push('## Languages', '');
    for (const { language, fluency } of resume.languages) {
      sections.push(`- ${[language, fluency].filter(Boolean).join(' — ')}`);
    }
    sections.push('');
  }

  if (resume.education?.length) {
    sections.push('## Education', '');
    for (const education of resume.education) {
      const degree = [education.studyType, education.area].filter(Boolean).join(' · ');
      if (degree) sections.push(`### ${degree}`, '');
      if (education.institution) sections.push(`**${education.institution}**`, '');
      const dates = formatWorkDates(education);
      if (dates) sections.push(`*${dates}*`, '');
    }
  }

  if (resume.certificates?.length) {
    sections.push('## Certifications', '');
    for (const certificate of resume.certificates) {
      if (!certificate.name || !certificate.issuer) continue;
      sections.push(`- **${certificate.name}** · ${certificate.issuer}`);
      if (certificate.date) sections.push(`  - ${certificate.date}`);
      if (certificate.url) sections.push(`  - [Verify](${certificate.url})`);
    }
    sections.push('');
  }

  return sections.join('\n');
}
