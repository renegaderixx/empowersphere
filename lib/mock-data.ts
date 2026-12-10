import {
  Coach,
  Enrollment,
  Family,
  Intern,
  Worksite,
} from "./types";

// ============================================================================
// Seed data. Realistic enough to exercise every screen state:
// - a family with siblings (shared contact)
// - an intern with allergies (safety banner fires)
// - one READY_TO_ASSIGN, one REGISTRATION_INCOMPLETE, one UNDER_REVIEW, one ACTIVE
// ============================================================================

export const families: Family[] = [
  {
    id: "fam_nero",
    guardianName: "Denise Nero",
    guardianRelationship: "Mother",
    phone: "(402) 555-0142",
    email: "d.nero@example.com",
    address1: "3721 N 30th St",
    city: "Omaha",
    state: "NE",
    zip: "68111",
    householdSize: 4,
    annualIncome: 28400,
    emergencyContacts: [
      { name: "Marcus Nero", relationship: "Uncle", phone: "(402) 555-0199" },
    ],
  },
  {
    id: "fam_mckinney",
    guardianName: "Yolanda McKinney",
    guardianRelationship: "Grandmother",
    phone: "(402) 555-0177",
    email: "y.mckinney@example.com",
    address1: "2210 Ames Ave",
    city: "Omaha",
    state: "NE",
    zip: "68110",
    householdSize: 2,
    annualIncome: null,
    emergencyContacts: [
      { name: "Andre McKinney", relationship: "Father", phone: "(402) 555-0188" },
    ],
  },
  {
    id: "fam_parmar",
    guardianName: "Ravi Parmar",
    guardianRelationship: "Father",
    phone: "(402) 555-0121",
    email: "r.parmar@example.com",
    address1: "5019 Florence Blvd",
    city: "Omaha",
    state: "NE",
    zip: "68110",
    householdSize: 3,
    annualIncome: 41200,
    emergencyContacts: [
      { name: "Sunita Parmar", relationship: "Mother", phone: "(402) 555-0133" },
    ],
  },
];

export const interns: Intern[] = [
  {
    id: "int_aniya",
    familyId: "fam_nero",
    firstName: "Aniya",
    lastName: "Nero",
    dob: "2011-03-14",
    school: "North High Magnet",
    grade: "8",
    iep: false,
    health: {
      allergies: ["Peanuts", "Latex"],
      medicalConditions: ["Asthma"],
      emergencyMedication: "Inhaler",
    },
    interests: ["Culinary", "Graphic Design"],
  },
  {
    id: "int_jaylen",
    familyId: "fam_nero", // sibling of Aniya
    firstName: "Jaylen",
    lastName: "Nero",
    dob: "2009-07-02",
    school: "North High Magnet",
    grade: "10",
    iep: true,
    health: { allergies: [], medicalConditions: [] },
    interests: ["Auto Repair", "Music Production"],
  },
  {
    id: "int_sanaa",
    familyId: "fam_mckinney",
    firstName: "Sana'a",
    lastName: "McKinney",
    dob: "2010-11-20",
    school: "Benson High",
    grade: "9",
    iep: false,
    health: { allergies: [], medicalConditions: [] },
    interests: ["Creative Writing", "Coding"],
  },
  {
    id: "int_christian",
    familyId: "fam_parmar",
    firstName: "Christian",
    lastName: "Parmar",
    dob: "2008-05-09",
    school: "Central High",
    grade: "11",
    iep: false,
    health: {
      allergies: ["Bee stings"],
      medicalConditions: [],
      emergencyMedication: "EpiPen",
    },
    interests: ["Coding", "Photography"],
  },
];

export const coaches: Coach[] = [
  { id: "coach_shelia", name: "Coach Shelia", status: "ACTIVE", employment: "SEASONAL", seasonYears: [2025, 2026] },
  { id: "coach_larissa", name: "Coach Larissa", status: "ACTIVE", employment: "SEASONAL", seasonYears: [2026] },
  { id: "coach_ellington", name: "Ellington", status: "ACTIVE", employment: "YEAR_ROUND", seasonYears: [2024, 2025, 2026] },
];

export const worksites: Worksite[] = [
  {
    id: "site_vec",
    name: "Village Empowerment Center",
    contactName: "Front Desk",
    contactPhone: "(402) 555-0100",
    isVEC: true,
    totalPositions: 40,
    filledPositions: 31,
    activeSeasons: [2024, 2025, 2026],
  },
  {
    id: "site_urbanleague",
    name: "Urban League of Nebraska",
    contactName: "T. Willis",
    contactPhone: "(402) 555-0155",
    isVEC: false,
    totalPositions: 12,
    filledPositions: 12, // full -> drops out of the assign dropdown
    activeSeasons: [2026],
  },
  {
    id: "site_bgcm",
    name: "Boys & Girls Club (BGCM)",
    contactName: "R. Hayes",
    contactPhone: "(402) 555-0166",
    isVEC: false,
    totalPositions: 15,
    filledPositions: 8,
    activeSeasons: [2026],
  },
];

export const enrollments: Enrollment[] = [
  {
    id: "enr_aniya_2026",
    internId: "int_aniya",
    seasonYear: 2026,
    status: "ACTIVE",
    coachId: "coach_shelia",
    worksiteId: "site_vec",
    shift: "AM",
    fundingType: "STIPEND",
    incomeStatus: "GOV_ASSISTANCE",
    absenceCount: 2,
    documents: { identity: "COMPLETE", income: "COMPLETE", consents: "COMPLETE" },
    temporaryClearance: false,
  },
  {
    id: "enr_jaylen_2026",
    internId: "int_jaylen",
    seasonYear: 2026,
    status: "READY_TO_ASSIGN",
    coachId: null,
    worksiteId: null,
    shift: null,
    fundingType: "WAGE",
    incomeStatus: "EMPLOYED",
    absenceCount: 0,
    documents: { identity: "COMPLETE", income: "COMPLETE", consents: "COMPLETE" },
    temporaryClearance: false,
  },
  {
    id: "enr_sanaa_2026",
    internId: "int_sanaa",
    seasonYear: 2026,
    status: "REGISTRATION_INCOMPLETE",
    coachId: null,
    worksiteId: null,
    shift: null,
    fundingType: "UNFUNDED",
    incomeStatus: "NO_INCOME",
    absenceCount: 0,
    documents: { identity: "COMPLETE", income: "MISSING", consents: "PENDING" },
    temporaryClearance: false,
  },
  {
    id: "enr_christian_2026",
    internId: "int_christian",
    seasonYear: 2026,
    status: "UNDER_REVIEW_ATTENDANCE",
    coachId: "coach_larissa",
    worksiteId: "site_bgcm",
    shift: "FULL",
    fundingType: "WAGE",
    incomeStatus: "NEW_HIRE",
    absenceCount: 3,
    documents: { identity: "COMPLETE", income: "PENDING", consents: "COMPLETE" },
    temporaryClearance: true,
    clearanceDueDate: "2026-07-25",
  },
  // A prior-season record. Proves the season filter hides old data by default.
  {
    id: "enr_aniya_2025",
    internId: "int_aniya",
    seasonYear: 2025,
    status: "ARCHIVED",
    coachId: "coach_ellington",
    worksiteId: "site_vec",
    shift: "PM",
    fundingType: "STIPEND",
    incomeStatus: "GOV_ASSISTANCE",
    absenceCount: 1,
    documents: { identity: "COMPLETE", income: "COMPLETE", consents: "COMPLETE" },
    temporaryClearance: false,
  },
];
