import type { JSONResume } from '@/types/json-resume';

export const roleLabels = {
  'ic-senior': 'Senior engineering',
  'ic-staff': 'Staff engineering',
  manager: 'Engineering management',
  consultant: 'Consulting',
  founder: 'Founder',
  'ai-engineer': 'AI engineering',
} as const;
export type RoleType = keyof typeof roleLabels | 'all';
export const ROLE_TYPES = Object.keys(roleLabels) as (keyof typeof roleLabels)[];

export function getRoleFromSearchParams(
  searchParams: URLSearchParams | Record<string, string | string[] | undefined>
): RoleType {
  const value =
    searchParams instanceof URLSearchParams ? searchParams.get('role') : searchParams.role;
  const role = (Array.isArray(value) ? value[0] : value)?.toLowerCase();
  return ROLE_TYPES.find((id) => id === role) ?? 'all';
}

export function filterResumeByRole(resume: JSONResume, role: RoleType): JSONResume {
  if (role === 'all') return resume;

  // Focus the work history. The release doesn't tag personal projects by hiring role.
  const roles = role === 'ic-staff' ? ['ic-staff', 'architect', 'lead'] : [role];
  return {
    ...resume,
    work: resume.work?.filter(
      (job) =>
        job.roles?.some((tag) => roles.includes(tag)) ||
        (role === 'consultant' && job.name === 'Independent consulting')
    ),
    projects: resume.projects?.filter(
      (project) => !project.roles?.length || project.roles.includes(role)
    ),
  };
}
