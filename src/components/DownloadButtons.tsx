import { FileCode2, FileText } from 'lucide-react';
import { buildDownloadFileName } from '@/lib/download-utils';
import { generateMarkdown } from '@/lib/markdown-export';
import { type RoleType, roleLabels } from '@/lib/role-filter';
import type { JSONResume } from '@/types/json-resume';

interface DownloadButtonsProps {
  resume: JSONResume;
  role: RoleType;
}

export function DownloadButtons({ resume, role }: DownloadButtonsProps) {
  const printUrl = role === 'all' ? '/work/print' : `/work/print?role=${role}`;
  function downloadMarkdown() {
    const file = new Blob([generateMarkdown(resume)], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = buildDownloadFileName({ basics: resume.basics, role, format: 'markdown' });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const action = 'inline-flex items-center gap-2 py-2 hover:text-primary';
  return (
    <div className="mb-4 flex flex-wrap items-center gap-x-6 text-sm font-medium">
      <a className={action} href={printUrl} target="_blank" rel="noopener noreferrer">
        <FileText size={17} aria-hidden="true" /> Print / Save as PDF
      </a>
      <button type="button" className={action} onClick={downloadMarkdown}>
        <FileCode2 size={17} aria-hidden="true" /> Download Markdown
      </button>
      {role !== 'all' && (
        <a className="text-primary underline" href="/work">
          Clear filter ({roleLabels[role]})
        </a>
      )}
    </div>
  );
}
