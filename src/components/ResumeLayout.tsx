import type { ReactNode } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useResumeHighlight } from '@/hooks/useResumeHighlight';
import { filterResumeByRole, getRoleFromSearchParams, type RoleType } from '@/lib/role-filter';
import { cn } from '@/lib/utils';
import type { JSONResume } from '@/types/json-resume';
import { DownloadButtons } from './DownloadButtons';
import { ExperienceSection } from './sections/ExperienceSection';
import { PersonalSection } from './sections/PersonalSection';
import { ProjectsSection } from './sections/ProjectsSection';
import { SkillsSection } from './sections/SkillsSection';
import { TabNavigation } from './TabNavigation';

type TabType = 'full' | 'experience' | 'skills' | 'projects' | 'personal';
type FullSectionId = 'summary' | 'skills' | 'experience' | 'projects' | 'publications' | 'personal';

const fullSectionOrder: FullSectionId[] = [
  'summary',
  'experience',
  'skills',
  'projects',
  'publications',
  'personal',
];

const sectionLabels: Record<FullSectionId, string> = {
  summary: 'Snapshot',
  skills: 'Skills',
  experience: 'Experience',
  projects: 'Projects',
  publications: 'Publications',
  personal: 'Personal',
};

interface ResumeLayoutProps {
  resume: JSONResume;
}

export function ResumeLayout({ resume: profile }: ResumeLayoutProps) {
  const [role, setRole] = useState<RoleType>('all');
  useEffect(() => {
    setRole(getRoleFromSearchParams(new URLSearchParams(window.location.search)));
  }, []);
  const resume = useMemo(() => filterResumeByRole(profile, role), [profile, role]);
  const [activeTab, setActiveTab] = useState<TabType>('full');
  const [activeSection, setActiveSection] = useState<FullSectionId>('summary');
  const [fullViewProgress, setFullViewProgress] = useState(0);
  const sectionRefs = useRef<Record<FullSectionId, HTMLElement | null>>({
    summary: null,
    skills: null,
    experience: null,
    projects: null,
    publications: null,
    personal: null,
  });

  const { isHighlighted } = useResumeHighlight();

  const formatDate = (date?: string) => {
    if (!date) return 'Present';
    const [year, month] = date.split('-');
    if (!year) return 'Present';
    const parsedMonth = month ? Number.parseInt(month, 10) - 1 : 0;
    const parsedDate = new Date(Number(year), Number.isNaN(parsedMonth) ? 0 : parsedMonth);
    return parsedDate.toLocaleString('en', { month: month ? 'short' : undefined, year: 'numeric' });
  };

  const showSummary = Boolean(
    resume.basics?.summary && (activeTab === 'full' || activeTab === 'experience')
  );
  const hasSkills = Boolean(resume.skills && resume.skills.length > 0);
  const hasExperience = Boolean(resume.work && resume.work.length > 0);
  const hasProjects = Boolean(resume.projects && resume.projects.length > 0);
  const hasPublications = Boolean(resume.publications && resume.publications.length > 0);
  const hasPersonal =
    Boolean(resume.volunteer?.length) ||
    Boolean(resume.interests?.length) ||
    Boolean(resume.education?.length) ||
    Boolean(resume.languages?.length) ||
    Boolean(resume.certificates?.length);

  const availableSections = useMemo(
    () =>
      fullSectionOrder.filter((id) => {
        switch (id) {
          case 'summary':
            return showSummary;
          case 'skills':
            return hasSkills;
          case 'experience':
            return hasExperience;
          case 'projects':
            return hasProjects;
          case 'publications':
            return hasPublications;
          case 'personal':
            return hasPersonal;
          default:
            return false;
        }
      }),
    [showSummary, hasSkills, hasExperience, hasProjects, hasPublications, hasPersonal]
  );

  const showStickyContext = activeTab === 'full' && availableSections.length > 0;

  const setSectionRef = useCallback(
    (id: FullSectionId) => (node: HTMLElement | null) => {
      sectionRefs.current[id] = node;
      if (node) {
        node.setAttribute('data-section-id', id);
      }
    },
    []
  );

  const wrapSection = useCallback(
    (id: FullSectionId, content: ReactNode) => {
      if (activeTab !== 'full') {
        return content;
      }
      return (
        <div id={id} ref={setSectionRef(id)}>
          {content}
        </div>
      );
    },
    [activeTab, setSectionRef]
  );

  const summarySection = showSummary ? (
    <section className="interactive-card relative overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-primary/20 via-accent/12 to-transparent p-6 shadow-apple-lg dark:from-primary/20 dark:via-accent/12">
      <div
        className="absolute inset-y-0 right-0 w-1/3 rounded-3xl bg-gradient-to-l from-white/5 to-transparent blur-3xl"
        aria-hidden="true"
      />
      <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.4em] text-primary">Snapshot</p>
          <p className="mt-3 text-base text-muted-foreground">{resume.basics?.summary}</p>
        </div>
      </div>
    </section>
  ) : null;

  const publicationsSection =
    (activeTab === 'full' || activeTab === 'projects') && hasPublications ? (
      <section className="interactive-card mb-12 rounded-3xl border border-border bg-card/50 p-6 shadow-apple dark:bg-secondary">
        <div className="mb-4 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/15 text-accent dark:bg-primary/15 dark:text-accent">
            ✦
          </span>
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-primary">Thought leadership</p>
            <h2 className="text-xl font-semibold text-foreground">Publications</h2>
          </div>
        </div>
        <div className="space-y-4">
          {(resume.publications || []).map((pub, index) => (
            <article
              key={`${pub.name ?? 'publication'}-${index}`}
              className="hover-lift rounded-3xl border border-border bg-secondary/30 p-5 text-sm text-muted-foreground dark:bg-secondary"
            >
              {pub.name && <h3 className="text-lg font-semibold text-foreground">{pub.name}</h3>}
              {pub.publisher && <p className="text-accent text-xs">{pub.publisher}</p>}
              {pub.summary && <p className="mt-2 text-muted-foreground">{pub.summary}</p>}
            </article>
          ))}
        </div>
      </section>
    ) : null;

  useEffect(() => {
    if (activeTab !== 'full' || typeof window === 'undefined') {
      return;
    }
    const handleScroll = () => {
      const { documentElement } = document;
      const total = documentElement.scrollHeight - documentElement.clientHeight;
      const progress = total > 0 ? (documentElement.scrollTop / total) * 100 : 0;
      setFullViewProgress(Math.min(Math.max(progress, 0), 100));
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== 'full' || availableSections.length === 0) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const sorted = entries
          .filter(
            (entry) => entry.isIntersecting && (entry.target as HTMLElement).dataset.sectionId
          )
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);

        if (sorted.length > 0) {
          const nextId = (sorted[0].target as HTMLElement).dataset.sectionId as FullSectionId;
          if (nextId && nextId !== activeSection) {
            setActiveSection(nextId);
          }
          return;
        }

        const fallback = entries.find(
          (entry) =>
            entry.boundingClientRect.top >= 0 && (entry.target as HTMLElement).dataset.sectionId
        );
        if (fallback) {
          const nextId = (fallback.target as HTMLElement).dataset.sectionId as FullSectionId;
          if (nextId && nextId !== activeSection) {
            setActiveSection(nextId);
          }
        }
      },
      {
        rootMargin: '-40% 0px -40% 0px',
        threshold: [0, 0.25, 0.5, 0.75, 1],
      }
    );

    const elements = availableSections
      .map((id) => sectionRefs.current[id])
      .filter((el): el is HTMLElement => Boolean(el));

    for (const el of elements) {
      observer.observe(el);
    }

    return () => {
      for (const el of elements) {
        observer.unobserve(el);
      }
      observer.disconnect();
    };
  }, [activeTab, activeSection, availableSections]);

  return (
    <div className="relative min-h-screen pb-16 text-foreground">
      <div className="mx-auto max-w-5xl px-6 lg:px-8">
        <DownloadButtons resume={resume} role={role} />

        <div
          className={cn(
            'sticky top-20 z-40 -mx-6 lg:-mx-8 px-6 lg:px-8',
            showStickyContext && 'pb-4'
          )}
        >
          <div
            className={cn(
              'mx-auto max-w-5xl rounded-3xl border border-border bg-card/90 px-4 shadow-apple backdrop-blur supports-[backdrop-filter]:bg-card/70 dark:bg-card/90 dark:supports-[backdrop-filter]:bg-card/70',
              showStickyContext ? 'py-3' : 'py-2'
            )}
          >
            <TabNavigation activeTab={activeTab} onTabChange={setActiveTab} />

            {showStickyContext && (
              <div className="mt-2 space-y-2">
                <div className="flex items-center justify-between text-[0.65rem] uppercase tracking-[0.4em] text-primary">
                  <span>{sectionLabels[activeSection]}</span>
                  <span className="tracking-normal text-foreground">
                    {Math.round(fullViewProgress)}%
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-primary via-primary/80 to-accent transition-[width] dark:from-primary dark:to-accent"
                    style={{ width: `${fullViewProgress}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-6 mb-6">
          {summarySection && wrapSection('summary', summarySection)}
        </div>

        {(activeTab === 'full' || activeTab === 'experience') &&
          hasExperience &&
          wrapSection(
            'experience',
            <ExperienceSection work={resume.work ?? []} highlighted={isHighlighted('experience')} />
          )}

        {(activeTab === 'full' || activeTab === 'skills') &&
          hasSkills &&
          wrapSection(
            'skills',
            <SkillsSection skills={resume.skills ?? []} highlighted={isHighlighted('skills')} />
          )}

        {(activeTab === 'full' || activeTab === 'projects') &&
          hasProjects &&
          wrapSection(
            'projects',
            <ProjectsSection
              projects={resume.projects ?? []}
              highlighted={isHighlighted('projects')}
            />
          )}

        {publicationsSection && wrapSection('publications', publicationsSection)}

        {(activeTab === 'full' || activeTab === 'personal') &&
          hasPersonal &&
          wrapSection(
            'personal',
            <PersonalSection
              volunteer={resume.volunteer}
              interests={resume.interests}
              education={resume.education}
              languages={resume.languages}
              certificates={resume.certificates}
              formatDate={formatDate}
              highlighted={isHighlighted('personal')}
            />
          )}

        <div className="mt-12 border-t border-border pt-4 text-center text-sm text-muted-foreground">
          {resume.meta?.version && `JSON Resume ${resume.meta.version}`}
          {resume.meta?.lastModified && ` · Last updated ${resume.meta.lastModified}`}
        </div>
      </div>
    </div>
  );
}
