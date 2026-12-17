import type { Work } from '@/types/json-resume';

const AGENTIC_ERA_START_DATE = '2023-01';

export function splitWorkByEra(work: Work[]): {
  agenticEra: Work[];
  foundation: Work[];
} {
  const agenticEra: Work[] = [];
  const foundation: Work[] = [];

  for (const job of work) {
    if (!job.startDate || job.startDate >= AGENTIC_ERA_START_DATE) {
      agenticEra.push(job);
    } else {
      foundation.push(job);
    }
  }

  return { agenticEra, foundation };
}

function formatMonth(value: string) {
  const [year, month] = value.split('-');
  if (!month) return year;
  return new Date(Number(year), Number(month) - 1).toLocaleDateString('en-US', {
    month: 'short',
    year: 'numeric',
  });
}

export function formatWorkDates({ startDate, endDate, scheduledEnd }: Work): string {
  if (!startDate) return '';
  const start = formatMonth(startDate);
  if (!endDate && scheduledEnd) {
    const end = new Date(scheduledEnd).toLocaleDateString('en-GB', {
      dateStyle: 'medium',
      timeZone: 'UTC',
    });
    return `${start} — scheduled end ${end}`;
  }
  return `${start} — ${endDate ? formatMonth(endDate) : 'Present'}`;
}
