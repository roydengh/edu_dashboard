// School details for report cards (GLOSSARY.md — Report card: "learner and
// school details"). One deployment serves one school, so the details are a
// static config — edit these constants to rebrand every generated report; no
// UI or database writes exist for them. If multi-school support is ever
// needed, the future option is a DB settings row read through this module so
// the seam stays — deliberately deferred (gap audit §3.7 / issue #5).

export type SchoolDetails = {
  name: string;
  /** Optional address/contact line rendered under the report header's title. */
  footer: string | null;
};

// Placeholder values — replace with the deploying school's real details.
export const SCHOOL: SchoolDetails = {
  name: "Example Secondary School",
  footer: "123 School Road, Pretoria, 0002 · Tel: (012) 345 6789",
};
