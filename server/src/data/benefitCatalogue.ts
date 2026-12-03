import type { EligibilityCriterion, Evidence } from "../services/eligibilityEngine.js";
import type { BenefitCatalogue, BenefitSchemeEntry } from "../types/benefit.js";

/**
 * Curated, evidence-backed BenefitStack catalogue (real Central schemes).
 *
 * Research date: 2026-12-03. Every amount, eligibility criterion, exclusion
 * and compatibility rule below carries a verbatim excerpt from an official
 * government source plus its URL; `validateCatalogue()` enforces that at
 * server start and the test-suite checks the URLs are official hosts.
 *
 * Principles:
 *  - Anything that could not be confirmed from an official source is left out,
 *    marked PARTIALLY_VERIFIED/UNVERIFIED, or encoded as a MANUAL check — never guessed.
 *  - Amounts are Central-government figures; States/UTs often add to them.
 *  - Compatibility is only VERIFIED_* when an official source says so. Pairs
 *    without such a source are UNKNOWN and are never added to a confirmed total.
 *  - Rules the profile cannot represent (specific cards, official beneficiary
 *    lists) are MANUAL checks shown to the citizen, not silently dropped.
 */

const ev = (quote: string, sourceUrl: string): Evidence => ({ quote, sourceUrl });

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
const cur = (x: DistributiveOmit<EligibilityCriterion, "provenance">): EligibilityCriterion =>
  ({ ...x, provenance: "CURATED_OFFICIAL" }) as EligibilityCriterion;

const RESEARCHED_ON = "2026-12-03";

// ── Source URLs (all official government hosts) ─────────────────────────────
const URL_PMKISAN_OG = "https://pmkisan.gov.in/Documents/RevisedPM-KISANOperationalGuidelines(English).pdf";
const URL_PMKISAN_HOME = "https://pmkisan.gov.in/";
const URL_PMMVY_GUIDELINES = "https://pmmvy.wcd.gov.in/Content/assets/PDF/MissionShaktiGuidelines.pdf";
const URL_PMMVY_FAQ = "https://pmmvy.wcd.gov.in/Home/FrequentlyAskedQuestions";
const URL_PMMVY_WCD = "https://wcd.gov.in/women/pradhan-mantri-matru-vandana-yojna";
const URL_JSY_NHM = "https://nhm.gov.in/index1.php?lang=1&level=3&sublinkid=841&lid=309";
const URL_NSAP_2014 = "https://nsap.dord.gov.in/Guidelines/nsap_guidelines_oct2014.pdf";
const URL_NSAP_APS = "https://nsap.dord.gov.in/Guidelines/aps.pdf";
const URL_NSAP_WPS = "https://nsap.dord.gov.in/Guidelines/wps.pdf";
const URL_NSAP_DPS = "https://nsap.dord.gov.in/Guidelines/dps.pdf";
const URL_PIB_NSAP_TOPUP = "https://www.pib.gov.in/PressNoteDetails.aspx?id=160529&NoteId=160529&ModuleId=3&reg=3&lang=1";
const URL_PMAYG_GUIDELINES = "https://pmayg.dord.gov.in/netiayHome/Uploaded/Guidelines-English_Book_Final.pdf";
const URL_PIB_PMAYG = "https://www.pib.gov.in/PressReleaseIframePage.aspx?PRID=2043921&reg=48&lang=2";
const URL_PIB_PMAYG_EXCL = "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2080091&reg=48&lang=2";
const URL_PMSSC_GUIDELINES =
  "https://socialwelfare.goa.gov.in/wp-content/uploads/2024/07/Guidelines-to-post-matric-scholaships-to-the-students-belonging-to-scheduled-castes-for-students-in-India-2020-2021-to-2025-26_0001.pdf";
const URL_PIB_SC_SCHOLARSHIPS = "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2294509";
const URL_PREMATRIC_GUIDELINES =
  "https://scstwelfare.delhi.gov.in/sites/default/files/scstwelfare/circulars-orders/scholarship_schemes_2025-26_guidelines.pdf";
const URL_NMMSS_GUIDELINES = "https://scholarships.gov.in/public/schemeGuidelines/NMMSSGuidelines.pdf";
const URL_NSP = "https://scholarships.gov.in/";
const URL_PMJAY_CABINET =
  "https://pmindia.gov.in/en/news_updates/cabinet-approves-health-coverage-to-all-senior-citizens-of-the-age-70-years-and-above-irrespective-of-income-under-ayushman-bharat-pradhan-mantri-jan-arogya-yojana-ab-pm-jay/";
const URL_PIB_PMJAY = "https://pib.gov.in/PressReleaseIframePage.aspx?PRID=2116209";
const URL_PMJAY_PORTAL = "https://beneficiary.nha.gov.in/";
const URL_PMUY_FAQ = "https://www.pmuy.gov.in/faq.html";
const URL_PMSYM_PIB = "https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/mar/doc202534512301.pdf";

const NOT_NSAP_STATE_TOPUP =
  "Central assistance only: States/UTs add their own top-up (₹50 to ₹5,700 a month across NSAP pensions as of September 2026), so what you receive depends on your State.";

// ── Entries ─────────────────────────────────────────────────────────────────

const pmKisan: BenefitSchemeEntry = {
  id: "pm-kisan",
  name: "Pradhan Mantri Kisan Samman Nidhi (PM-KISAN)",
  shortName: "PM-KISAN",
  ministry: "Ministry of Agriculture and Farmers Welfare",
  dataset: "CURATED",
  myschemeSlug: "pm-kisan",
  officialUrl: URL_PMKISAN_HOME,
  applyUrl: "https://pmkisan.gov.in/RegistrationFormupdated.aspx",
  summary: "Income support of ₹6,000 a year to farmer families who own cultivable land, paid in three instalments.",
  eligibility: [
    cur({
      id: "land",
      kind: "FLAG",
      fact: "landholdingFarmerFamily",
      required: true,
      label: "Family owns cultivable land entered in land records",
      evidence: [ev("only those farmers' families whose names are entered into the land records", URL_PMKISAN_OG)],
    }),
    cur({
      id: "tax",
      kind: "FLAG",
      fact: "familyIncomeTaxPayer",
      required: false,
      label: "No family member paid income tax in the last assessment year",
      evidence: [ev("All Persons who paid Income Tax in last assessment year.", URL_PMKISAN_OG)],
    }),
    cur({
      id: "constitutional",
      kind: "FLAG",
      fact: "familyConstitutionalPostHolder",
      required: false,
      label: "No family member holds/held a constitutional post or is/was a Minister, MP, MLA, Mayor or district panchayat chair",
      evidence: [ev("categories of beneficiaries of higher economic status shall not be eligible for benefit under the scheme", URL_PMKISAN_OG)],
    }),
    cur({
      id: "govt",
      kind: "FLAG",
      fact: "familyGovernmentEmployee",
      required: false,
      label: "No family member is a serving or retired Central/State government, PSU or local-body employee (excluding MTS / Class IV / Group D)",
      evidence: [ev("categories of beneficiaries of higher economic status shall not be eligible for benefit under the scheme", URL_PMKISAN_OG)],
    }),
    cur({
      id: "pension",
      kind: "FLAG",
      fact: "familyPensionerAbove10k",
      required: false,
      label: "No family member is a retired pensioner drawing ₹10,000 a month or more (excluding MTS / Class IV / Group D)",
      evidence: [ev("categories of beneficiaries of higher economic status shall not be eligible for benefit under the scheme", URL_PMKISAN_OG)],
    }),
    cur({
      id: "professional",
      kind: "FLAG",
      fact: "familyRegisteredProfessional",
      required: false,
      label: "No family member is a practising doctor, engineer, lawyer, chartered accountant or architect",
      evidence: [ev("categories of beneficiaries of higher economic status shall not be eligible for benefit under the scheme", URL_PMKISAN_OG)],
    }),
  ],
  benefit: {
    kind: "CASH_DBT",
    amount: { min: 6000, max: 6000 },
    frequency: "ANNUAL",
    paymentNote: "Three instalments of ₹2,000, one every four months (₹6,000 a year).",
    recipientScope: "HOUSEHOLD",
    certainty: "ENTITLEMENT",
    expenseCategory: "INCOME_SUPPORT",
    centralShareOnly: true,
    verification: "VERIFIED",
    evidence: [
      ev("Rs.6000/- per year is to be released to the eligible farmers in three installments of Rs.2000/- each every 4-month / trimester", URL_PMKISAN_OG),
      ev("PM Kisan is a Central Sector scheme with 100% funding from Government of India.", URL_PMKISAN_HOME),
    ],
    notes: [
      "Funded 100% by the Government of India. Whether any State adds a top-up was not verified.",
      "eKYC is mandatory and the bank account must be Aadhaar-seeded.",
      "Not modelled: land acquired after the 01-02-2019 cut-off, tenant farmers, non-agricultural land and non-resident Indians are also ineligible — confirm on the portal.",
    ],
  },
  tags: ["INCOME_SUPPORT"],
  exclusionsExhaustive: { value: false, evidence: [] },
  excludesRecipientsOfTags: [],
  documents: [],
  lastVerifiedOn: RESEARCHED_ON,
};

const pmmvy: BenefitSchemeEntry = {
  id: "pmmvy",
  name: "Pradhan Mantri Matru Vandana Yojana (PMMVY 2.0)",
  shortName: "PMMVY",
  ministry: "Ministry of Women and Child Development",
  dataset: "CURATED",
  myschemeSlug: "pmmvy",
  officialUrl: "https://pmmvy.wcd.gov.in/",
  applyUrl: "https://pmmvy.wcd.gov.in/",
  summary: "Maternity cash benefit of ₹5,000 for the first child, or ₹6,000 for a second child if she is a girl.",
  eligibility: [
    cur({
      id: "gender",
      kind: "GENDER",
      allowed: ["female"],
      label: "Woman beneficiary",
      evidence: [ev("provide cash incentive for partial compensation for the wage loss so that the woman can take adequate rest", URL_PMMVY_FAQ)],
    }),
    cur({
      id: "pregnant",
      kind: "FLAG",
      fact: "pregnantOrLactating",
      required: true,
      label: "Pregnant woman or lactating mother",
      evidence: [ev("Pradhan Mantri Matru Vandana Yojana (PMMVY) is a maternity benefit scheme", URL_PMMVY_FAQ)],
    }),
    cur({
      id: "age",
      kind: "AGE_RANGE",
      min: 19,
      max: 55,
      label: "Age 19–55 at childbirth (the official minimum is 18 years 7 months)",
      evidence: [ev("between 18 years 7 months to 55 years at the time of child birth", URL_PMMVY_FAQ)],
    }),
    cur({
      id: "birth-order",
      kind: "NUMBER_MAX",
      fact: "childBirthOrder",
      max: 2,
      label: "First or second living child only",
      evidence: [ev("The benefit is available to a woman for the first two living children provided the second child is a girl.", URL_PMMVY_GUIDELINES)],
    }),
    cur({
      id: "second-child-girl",
      kind: "ANY_OF",
      label: "First child, or second child who is a girl",
      options: [
        { kind: "NUMBER_EQUALS", fact: "childBirthOrder", value: 1 },
        { kind: "FLAG", fact: "secondChildIsGirl", required: true },
      ],
      evidence: [ev("The benefit is available to a woman for the first two living children provided the second child is a girl.", URL_PMMVY_GUIDELINES)],
    }),
    cur({
      id: "qualifying-group",
      kind: "ANY_OF",
      label: "Belongs to a qualifying group (any one is enough)",
      options: [
        { kind: "CASTE", allowed: ["SC", "ST"] },
        { kind: "NUMBER_MIN", fact: "disabilityPercent", min: 40 },
        { kind: "FLAG", fact: "bpl", required: true },
        { kind: "FAMILY_INCOME_MAX", max: 799_999 },
        {
          kind: "MANUAL",
          note: "Another qualifying route listed by the scheme (for example an e-Shram card or PM-JAY beneficiary status) — check the PMMVY FAQ.",
        },
      ],
      evidence: [
        ev("Any of the following eligibility criteria is required to avail the benefit of PMMVY", URL_PMMVY_FAQ),
        ev("Women belonging to scheduled castes and scheduled tribes", URL_PMMVY_GUIDELINES),
        ev("Women who are partially (40%) or fully disabled (Divyang Jan)", URL_PMMVY_GUIDELINES),
        ev("Women holder of BPL ration Card", URL_PMMVY_GUIDELINES),
        ev("Women whose net family income is less than Rs. 8 Lakh per annum", URL_PMMVY_GUIDELINES),
      ],
    }),
    cur({
      id: "not-govt-employee",
      kind: "FLAG",
      fact: "governmentEmployee",
      required: false,
      label: "Not in regular Central/State government or PSU employment",
      evidence: [
        ev(
          "in regular employment with the central Government or State Government or public Sector Undertaking or those who are in receipt of similar benefits under any law",
          URL_PMMVY_GUIDELINES
        ),
      ],
    }),
    cur({
      id: "no-similar-benefit",
      kind: "MANUAL",
      blocking: false,
      note: "You declare in the application form that you do not receive similar maternity benefits under any other law (for example through an employer).",
      label: "Not receiving similar maternity benefits under any law",
      evidence: [
        ev(
          "in regular employment with the central Government or State Government or public Sector Undertaking or those who are in receipt of similar benefits under any law",
          URL_PMMVY_GUIDELINES
        ),
      ],
    }),
  ],
  benefit: {
    kind: "CASH_DBT",
    amount: { min: 5000, max: 6000 },
    frequency: "ONE_TIME",
    paymentNote: "₹5,000 for the first child in two instalments (₹3,000 + ₹2,000), or ₹6,000 in a single instalment for a second child if a girl.",
    recipientScope: "INDIVIDUAL",
    certainty: "ENTITLEMENT",
    expenseCategory: "MATERNITY",
    centralShareOnly: false,
    verification: "VERIFIED",
    evidence: [
      ev("cash incentives of ₹5,000/- is provided directly to the Bank/Post Office account of the beneficiary in Direct Benefit Transfer (DBT) mode for first child", URL_PMMVY_WCD),
      ev("Rs. 6000/- is given for the second child (if girl child) in a single instalment after the childbirth", URL_PMMVY_FAQ),
    ],
    notes: [
      "Official sources disagree on the minimum age (18 years 7 months vs 19), the application deadline and the number of antenatal check-ups; confirm on the PMMVY portal.",
      "No Cabinet decision continuing Mission Shakti beyond 2025-26 was found, but a PIB reply dated 12-Aug-2026 confirms PMMVY is being implemented at these amounts.",
      "State maternity schemes and State top-ups were not verified.",
    ],
  },
  tags: ["MATERNITY"],
  exclusionsExhaustive: { value: false, evidence: [] },
  excludesRecipientsOfTags: [],
  documents: [],
  lastVerifiedOn: RESEARCHED_ON,
};

const jsy: BenefitSchemeEntry = {
  id: "jsy",
  name: "Janani Suraksha Yojana (JSY)",
  shortName: "JSY",
  ministry: "Ministry of Health and Family Welfare",
  dataset: "CURATED",
  myschemeSlug: "jsy1",
  officialUrl: URL_JSY_NHM,
  applyUrl: null,
  summary: "Cash assistance to the mother for delivering in a government or accredited health facility.",
  eligibility: [
    cur({
      id: "woman",
      kind: "GENDER",
      allowed: ["female"],
      label: "Woman delivering in a health facility",
      evidence: [ev("All pregnant women delivering in government health centres", URL_JSY_NHM)],
    }),
    cur({
      id: "pregnant",
      kind: "FLAG",
      fact: "pregnantOrLactating",
      required: true,
      label: "Pregnant woman (benefit is paid on delivery)",
      evidence: [ev("All pregnant women delivering in government health centres", URL_JSY_NHM)],
    }),
    cur({
      id: "state-category",
      kind: "MANUAL",
      note: "The amount depends on whether your State is a Low or High Performing State and on rural/urban residence; in High Performing States only BPL, SC or ST women qualify. Confirm with your ASHA or health centre.",
      label: "State category and BPL/SC/ST requirement",
      evidence: [ev("All BPL/Scheduled Caste/Scheduled Tribe (SC/ST) women delivering in a government health centre", URL_JSY_NHM)],
    }),
  ],
  benefit: {
    kind: "CASH_DBT",
    amount: { min: 500, max: 1400 },
    frequency: "ONE_TIME",
    paymentNote: "₹500 for a home delivery; ₹600–₹1,400 for the mother for an institutional delivery depending on State category and rural/urban area.",
    recipientScope: "INDIVIDUAL",
    certainty: "ENTITLEMENT",
    expenseCategory: "MATERNITY",
    centralShareOnly: true,
    verification: "PARTIALLY_VERIFIED",
    evidence: [
      ev("JSY is a 100 % centrally sponsored scheme", URL_JSY_NHM),
      ev("preferring to deliver at home is entitled to cash assistance of Rs. 500/- per delivery", URL_JSY_NHM),
      ev("entire cash entitlement should be disbursed to her in one go, at the health institution.", URL_JSY_NHM),
    ],
    notes: [
      "Official sources conflict on whether age and two-live-birth limits still apply, so this benefit is reported as conditional and is not added to your confirmed total.",
      "Which State falls in the Low or High Performing category was not verified.",
    ],
  },
  tags: ["MATERNITY"],
  exclusionsExhaustive: { value: false, evidence: [] },
  excludesRecipientsOfTags: [],
  documents: [],
  lastVerifiedOn: RESEARCHED_ON,
};

function nsapPension(args: {
  id: string;
  name: string;
  shortName: string;
  slug: string;
  summary: string;
  amount: number;
  amountEvidence: Evidence[];
  eligibility: EligibilityCriterion[];
  notes: string[];
  expenseCategory: BenefitSchemeEntry["benefit"]["expenseCategory"];
}): BenefitSchemeEntry {
  return {
    id: args.id,
    name: args.name,
    shortName: args.shortName,
    ministry: "Ministry of Rural Development",
    dataset: "CURATED",
    myschemeSlug: args.slug,
    officialUrl: "https://nsap.dord.gov.in/",
    applyUrl: null,
    summary: args.summary,
    eligibility: args.eligibility,
    benefit: {
      kind: "PENSION",
      amount: { min: args.amount, max: args.amount },
      frequency: "MONTHLY",
      recipientScope: "INDIVIDUAL",
      certainty: "SELECTION_BASED",
      expenseCategory: args.expenseCategory,
      centralShareOnly: true,
      verification: "VERIFIED",
      evidence: [
        ...args.amountEvidence,
        ev("if there are more deserving beneficiaries, the State has the option to give them pension from its own resources", URL_NSAP_2014),
        ev("As on September 2026, those top-ups ranged from Rs 50 to Rs 5700 per month per beneficiary", URL_PIB_NSAP_TOPUP),
      ],
      notes: [
        NOT_NSAP_STATE_TOPUP,
        "Central assistance is limited by State-wise beneficiary ceilings and the pension is sanctioned by the State after verification, so it is not guaranteed on eligibility.",
        "NSAP was renamed Pradhan Mantri Samajik Sahayata Yojana by the Cabinet on 14-Oct-2026; State portals may use the new names.",
        ...args.notes,
      ],
    },
    tags: ["SOCIAL_PENSION"],
    exclusionsExhaustive: { value: false, evidence: [] },
    excludesRecipientsOfTags: [],
    documents: [],
    lastVerifiedOn: RESEARCHED_ON,
  };
}

const BPL_QUOTE = ev("applicable for persons belonging to Below Poverty Line (BPL) category", URL_NSAP_2014);
const OAPS_CARVE_OUT = ev(
  "(excluding BPL widows and BPL persons with severe and multiple disabilities in the age group of 60-79 years)",
  URL_NSAP_APS
);

const ignoaps = nsapPension({
  id: "nsap-ignoaps",
  name: "Indira Gandhi National Old Age Pension Scheme (IGNOAPS)",
  shortName: "Old Age Pension",
  slug: "nsap-ignoaps",
  summary: "Monthly pension for BPL senior citizens aged 60 and above (Central share).",
  amount: 200,
  expenseCategory: "OLD_AGE",
  amountEvidence: [
    ev("The pension is Rs.200 p.m. for persons between 60 years and 79 years.", URL_NSAP_2014),
    ev("For persons who are 80 years and above the pension is Rs.500/- per month.", URL_NSAP_2014),
  ],
  notes: [
    "₹200 a month applies at ages 60–79; ₹500 a month from age 80 (the lower figure is used for planning).",
    "Which scheme pays BPL widows aged 80 and over was not explicit in the official text.",
    "Whether NSAP pensions count towards other schemes' pension-based exclusions was not verified.",
  ],
  eligibility: [
    cur({
      id: "age",
      kind: "AGE_RANGE",
      min: 60,
      label: "Aged 60 years or older",
      evidence: [ev("The age of the applicant (male or female), shall be 60 years or higher", URL_NSAP_APS)],
    }),
    cur({ id: "bpl", kind: "FLAG", fact: "bpl", required: true, label: "Below Poverty Line household", evidence: [BPL_QUOTE] }),
    cur({
      id: "not-widow-60-79",
      kind: "ANY_OF",
      label: "Not a BPL widow aged 60–79 (those are covered by the widow pension)",
      options: [
        { kind: "FLAG", fact: "widow", required: false },
        { kind: "AGE_RANGE", min: 80 },
      ],
      evidence: [OAPS_CARVE_OUT],
    }),
    cur({
      id: "not-severely-disabled-60-79",
      kind: "ANY_OF",
      label: "Not a person with severe/multiple disability aged 60–79 (covered by the disability pension)",
      options: [
        { kind: "FLAG", fact: "disability", required: false },
        { kind: "NUMBER_MAX", fact: "disabilityPercent", max: 79 },
        { kind: "AGE_RANGE", min: 80 },
      ],
      evidence: [OAPS_CARVE_OUT],
    }),
  ],
});

const ignwps = nsapPension({
  id: "nsap-ignwps",
  name: "Indira Gandhi National Widow Pension Scheme (IGNWPS)",
  shortName: "Widow Pension",
  slug: "ignwps",
  summary: "Monthly pension for BPL widows aged 40 to 79 (Central share).",
  amount: 300,
  expenseCategory: "WIDOW_SUPPORT",
  amountEvidence: [ev("The Central Assistance under IGNWPS will be provided at the rate of Rs. 300 per month per beneficiary.", URL_NSAP_WPS)],
  notes: [
    "The pension stops on remarriage or when the household moves above the poverty line.",
    "Whether a disabled widow can draw both the widow and the disability pension was not found in official sources.",
  ],
  eligibility: [
    cur({
      id: "woman",
      kind: "GENDER",
      allowed: ["female"],
      label: "Woman",
      evidence: [ev("The age of the widow shall be between 40-79 years.", URL_NSAP_WPS)],
    }),
    cur({
      id: "widow",
      kind: "FLAG",
      fact: "widow",
      required: true,
      label: "Widow",
      evidence: [ev("The age of the widow shall be between 40-79 years.", URL_NSAP_WPS)],
    }),
    cur({
      id: "age",
      kind: "AGE_RANGE",
      min: 40,
      max: 79,
      label: "Aged 40–79 years",
      evidence: [ev("The age of the widow shall be between 40-79 years.", URL_NSAP_WPS)],
    }),
    cur({ id: "bpl", kind: "FLAG", fact: "bpl", required: true, label: "Below Poverty Line household", evidence: [BPL_QUOTE] }),
  ],
});

const igndps = nsapPension({
  id: "nsap-igndps",
  name: "Indira Gandhi National Disability Pension Scheme (IGNDPS)",
  shortName: "Disability Pension",
  slug: "igndps",
  summary: "Monthly pension for BPL persons with severe or multiple disabilities aged 18 to 79 (Central share).",
  amount: 300,
  expenseCategory: "DISABILITY_SUPPORT",
  amountEvidence: [ev("The Central Assistance under IGNDPS will be provided at the rate of Rs. 300 per month per beneficiary.", URL_NSAP_DPS)],
  notes: [
    "Existing guidelines require 80% disability (or multiple disabilities) and age 18–79. On 14-Oct-2026 the Cabinet approved a 40% threshold, eligibility from birth and rates of ₹375/₹625, but the effective date is unverified, so the existing terms are used.",
  ],
  eligibility: [
    cur({
      id: "age",
      kind: "AGE_RANGE",
      min: 18,
      max: 79,
      label: "Aged 18–79 years",
      evidence: [ev("The age of the disabled shall be between 18-79 years.", URL_NSAP_DPS)],
    }),
    cur({
      id: "disability-level",
      kind: "ANY_OF",
      label: "Severe disability (80% or more) or multiple disabilities",
      options: [
        { kind: "NUMBER_MIN", fact: "disabilityPercent", min: 80 },
        { kind: "MANUAL", note: "Multiple disabilities (a combination of two or more disabilities) also qualify — confirm with your disability certificate." },
      ],
      evidence: [ev("the disability level has to be 80%", URL_NSAP_2014)],
    }),
    cur({ id: "bpl", kind: "FLAG", fact: "bpl", required: true, label: "Below Poverty Line household", evidence: [BPL_QUOTE] }),
  ],
});

const pmayg: BenefitSchemeEntry = {
  id: "pmay-g",
  name: "Pradhan Mantri Awaas Yojana – Gramin (PMAY-G)",
  shortName: "PMAY-G",
  ministry: "Ministry of Rural Development",
  dataset: "CURATED",
  myschemeSlug: "pmay-g",
  officialUrl: "https://pmayg.dord.gov.in/netiayHome/Home.aspx",
  applyUrl: "https://pmayg.dord.gov.in/netiayHome/Home.aspx",
  summary: "Housing grant for rural households that are houseless or live in kutcha houses and appear on the official priority lists.",
  eligibility: [
    cur({
      id: "rural",
      kind: "RESIDENCE",
      allowed: ["rural"],
      label: "Rural household",
      evidence: [ev("will be eligible for a house under PMAY-G only if the house has been sanctioned before the change in status of the area from rural to urban.", URL_PMAYG_GUIDELINES)],
    }),
    cur({
      id: "housing-deprivation",
      kind: "FLAG",
      fact: "houselessOrKutchaHouse",
      required: true,
      label: "Houseless, or living in a house with kutcha walls and roof",
      evidence: [ev("all the houseless and households living in zero, one or two room with kutcha wall and kutcha roof (kutcha houses)", URL_PMAYG_GUIDELINES)],
    }),
    cur({
      id: "priority-list",
      kind: "MANUAL",
      note: "Your household must appear on the SECC-2011 Permanent Wait List or the Awaas+ list and must not be excluded (for example a member earning over ₹15,000 a month). Ask your Gram Panchayat.",
      label: "Appears on the official priority list and not excluded",
      evidence: [
        ev("saturating the Awaas+ (2018) list (after updation) and balance eligible households in Socio Economic Caste Census (SECC) 2011 Permanent Wait List (PWL)", URL_PMAYG_GUIDELINES),
        ev("Any member of the family earning more than Rs.15,000 per month", URL_PIB_PMAYG_EXCL),
      ],
    }),
  ],
  benefit: {
    kind: "HOUSING_GRANT",
    amount: { min: 120_000, max: 130_000 },
    frequency: "ONE_TIME",
    paymentNote: "₹1.20 lakh in plain areas, ₹1.30 lakh in North-Eastern and Hill States, paid in at least three instalments linked to construction.",
    recipientScope: "HOUSEHOLD",
    certainty: "SELECTION_BASED",
    expenseCategory: "HOUSING",
    centralShareOnly: false,
    verification: "VERIFIED",
    evidence: [
      ev("at existing unit assistance of Rs.1.20 lakh in plain areas and Rs.1.30 lakh in North Eastern Region States and Hill States", URL_PIB_PMAYG),
      ev("There shall be a minimum of 3 instalments.", URL_PIB_PMAYG),
      ev("The cost under PMAY-G is shared between Centre and the States in the ratio of 60:40.", URL_PIB_PMAYG),
    ],
    notes: [
      "Only households selected from the priority lists receive a sanction, so this is not guaranteed on eligibility.",
      "Households that already received a house under any government scheme are excluded.",
      "Telangana and Puducherry were not implementing PMAY-G in December 2024; the 2026 status is unverified.",
    ],
  },
  tags: ["HOUSING"],
  exclusionsExhaustive: { value: false, evidence: [] },
  excludesRecipientsOfTags: [],
  documents: [],
  lastVerifiedOn: RESEARCHED_ON,
};

const SCHOLARSHIP_ANY_OTHER_PMS = ev(
  "A scholarship holder under this scheme will not hold any other scholarship/stipend. If awarded any other scholarship/stipend, the student can exercise his/her option for either of the two scholarships/stipends, whichever is more beneficial to him/her",
  URL_PMSSC_GUIDELINES
);

const pmsSc: BenefitSchemeEntry = {
  id: "pms-sc",
  name: "Post Matric Scholarship for Scheduled Caste students",
  shortName: "Post Matric (SC)",
  ministry: "Ministry of Social Justice & Empowerment",
  dataset: "CURATED",
  myschemeSlug: "pmsfss",
  officialUrl: URL_PMSSC_GUIDELINES,
  applyUrl: URL_NSP,
  summary: "Fee reimbursement and academic allowance for SC students from Class XI onwards whose parents earn up to ₹2.5 lakh.",
  eligibility: [
    cur({
      id: "caste",
      kind: "CASTE",
      allowed: ["SC"],
      label: "Scheduled Caste",
      evidence: [
        ev(
          "Only those candidates who belong to Scheduled Castes ... and who have passed the Matriculation or Higher Secondary or any higher examination of a recognized University or Board of Secondary Education will be eligible.",
          URL_PMSSC_GUIDELINES
        ),
      ],
    }),
    cur({
      id: "level",
      kind: "EDUCATION_LEVEL",
      allowed: ["class_11_12", "diploma_iti", "undergraduate", "postgraduate", "doctoral"],
      label: "Studying after Class X (Class XI, ITI/diploma, degree, postgraduate or research)",
      evidence: [
        ev(
          "Only those candidates who belong to Scheduled Castes ... and who have passed the Matriculation or Higher Secondary or any higher examination of a recognized University or Board of Secondary Education will be eligible.",
          URL_PMSSC_GUIDELINES
        ),
      ],
    }),
    cur({
      id: "income",
      kind: "FAMILY_INCOME_MAX",
      max: 250_000,
      label: "Parents'/guardians' income up to ₹2,50,000 a year",
      evidence: [
        ev(
          "Scholarships will be paid to the students whose parents'/guardians' income from all sources does not exceed Rs. 2,50,000/- (Rupees Two lakh Fifty thousand only) during the last Financial Year.",
          URL_PMSSC_GUIDELINES
        ),
      ],
    }),
  ],
  benefit: {
    kind: "SCHOLARSHIP",
    amount: { min: 2500, max: 13_500 },
    frequency: "ANNUAL",
    paymentNote:
      "Academic allowance of ₹2,500–₹13,500 a year depending on course group and hosteller/day scholar (the lowest figure is used), plus reimbursement of compulsory fees and 10% extra for students with disabilities.",
    recipientScope: "INDIVIDUAL",
    certainty: "ENTITLEMENT",
    expenseCategory: "EDUCATION",
    centralShareOnly: false,
    verification: "VERIFIED",
    evidence: [
      ev(
        "Academic allowance ... Yearly (in Rs) Hostellers Day Scholars ... Group 1: Degree and Post Graduate level professional courses 13500 7000",
        URL_PMSSC_GUIDELINES
      ),
      ev(
        "both scholarship schemes are open-ended and demand-driven, enabling all eligible students enrolled in recognised educational institutions across India to avail scholarship benefits",
        URL_PIB_SC_SCHOLARSHIPS
      ),
    ],
    notes: [
      "Fee reimbursement (actual compulsory fees) is paid in addition but varies, so it is not counted in the total.",
      "The official Ministry page was unreachable during research; amounts come from the Government of India guidelines (valid to 2025-26) and a 2026 PIB release confirming the scheme continues. Revised allowance rates were not found.",
      "myScheme lists ₹13,000 for Group 1 hostellers while the official guideline says ₹13,500.",
      "Not modelled: management/NRI/spot-admission seats and correspondence courses (fees only, no allowance) are excluded.",
      "Apply through your State/UT scholarship portal or the National Scholarship Portal.",
    ],
  },
  tags: ["SCHOLARSHIP"],
  exclusionsExhaustive: { value: false, evidence: [] },
  excludesRecipientsOfTags: [
    {
      tag: "SCHOLARSHIP",
      reason: "A holder of this scholarship cannot hold any other scholarship or stipend; the student must choose one.",
      evidence: [SCHOLARSHIP_ANY_OTHER_PMS],
    },
  ],
  documents: [],
  lastVerifiedOn: RESEARCHED_ON,
};

const preMatricSc: BenefitSchemeEntry = {
  id: "pre-matric-sc",
  name: "Pre-Matric Scholarship for Scheduled Caste students (Classes IX–X)",
  shortName: "Pre-Matric (SC)",
  ministry: "Ministry of Social Justice & Empowerment",
  dataset: "CURATED",
  myschemeSlug: "pmsssc",
  officialUrl: URL_PREMATRIC_GUIDELINES,
  applyUrl: URL_NSP,
  summary: "Annual academic allowance for SC students in Classes IX and X whose parents earn up to ₹2.5 lakh.",
  eligibility: [
    cur({
      id: "caste",
      kind: "CASTE",
      allowed: ["SC"],
      label: "Scheduled Caste",
      evidence: [ev("They should belong to a Scheduled Caste.", URL_PREMATRIC_GUIDELINES)],
    }),
    cur({
      id: "level",
      kind: "EDUCATION_LEVEL",
      allowed: ["class_9_10"],
      label: "Studying in Class IX or X full time",
      evidence: [ev("The students should be studying in class IX and X on a full time basis.", URL_PREMATRIC_GUIDELINES)],
    }),
    cur({
      id: "income",
      kind: "FAMILY_INCOME_MAX",
      max: 250_000,
      label: "Parents'/guardians' income up to ₹2,50,000 a year",
      evidence: [ev("Their Parent/Guardian's income should not exceed Rs. 2.50 lakh per annum.", URL_PREMATRIC_GUIDELINES)],
    }),
  ],
  benefit: {
    kind: "SCHOLARSHIP",
    amount: { min: 3500, max: 7000 },
    frequency: "ANNUAL",
    paymentNote: "₹3,500 a year for day scholars, ₹7,000 a year for hostellers (the lower figure is used), plus 10% extra for students with disabilities.",
    recipientScope: "INDIVIDUAL",
    certainty: "ENTITLEMENT",
    expenseCategory: "EDUCATION",
    centralShareOnly: false,
    verification: "VERIFIED",
    evidence: [
      ev(
        "With effect from 2022-23, the students shall be given a consolidated academic allowance, as follows: Day Scholar- Rs. 3500 per annum Hosteller - Component 1- Rs. 7000 per annum",
        URL_PREMATRIC_GUIDELINES
      ),
      ev(
        "both scholarship schemes are open-ended and demand-driven, enabling all eligible students enrolled in recognised educational institutions across India to avail scholarship benefits",
        URL_PIB_SC_SCHOLARSHIPS
      ),
    ],
    notes: [
      "No scholarship is paid for a repeated class; continuation needs 75% attendance.",
      "The older 2017 guidelines allowed this scholarship together with NMMSS; the current 2022 guidelines bar any other educational scholarship for Classes I–X, so they are treated as incompatible.",
      "The official Ministry page was unreachable during research; rules for 2026-27 onwards were not found.",
    ],
  },
  tags: ["SCHOLARSHIP"],
  exclusionsExhaustive: { value: false, evidence: [] },
  excludesRecipientsOfTags: [
    {
      tag: "SCHOLARSHIP",
      reason: "A holder of this scholarship cannot hold any other educational scholarship for Classes I–X; the student must choose one.",
      evidence: [ev("A scholarship holder under this scheme will not hold any other educational scholarship for the purpose of studying in class I to X.", URL_PREMATRIC_GUIDELINES)],
    },
  ],
  documents: [],
  lastVerifiedOn: RESEARCHED_ON,
};

const nmmss: BenefitSchemeEntry = {
  id: "nmmss",
  name: "National Means-cum-Merit Scholarship Scheme (NMMSS)",
  shortName: "NMMSS",
  ministry: "Ministry of Education (Department of School Education & Literacy)",
  dataset: "CURATED",
  myschemeSlug: "nmmss",
  officialUrl: URL_NMMSS_GUIDELINES,
  applyUrl: URL_NSP,
  summary: "₹12,000 a year for meritorious students from low-income families who enter Class IX, selected through a State test.",
  eligibility: [
    cur({
      id: "level",
      kind: "EDUCATION_LEVEL",
      allowed: ["class_9_10", "class_11_12"],
      label: "Studying in Classes IX–XII (awarded on entering Class IX, for up to four years)",
      evidence: [
        ev(
          "This scholarship will be provided on yearly basis to the students studying as regular students and entering in class IX in a Government, Government-aided, local body schools.",
          URL_NMMSS_GUIDELINES
        ),
      ],
    }),
    cur({
      id: "income",
      kind: "FAMILY_INCOME_MAX",
      max: 350_000,
      label: "Parental income up to ₹3,50,000 a year",
      evidence: [
        ev(
          "award 1,00,000 scholarships to the gifted or meritorious students whose parental income is not more than ₹ 3,50,000/- per annum from all sources at the time of selection of awardees",
          URL_NMMSS_GUIDELINES
        ),
      ],
    }),
    cur({
      id: "school-type",
      kind: "MANUAL",
      note: "You must study in a Government, Government-aided or local-body school, not a Kendriya or Navodaya Vidyalaya, a residential school or a private school, and be selected through the State test.",
      label: "Eligible school type and selection through the State test",
      evidence: [ev('The students studying in "Kendriya vidyalayas and Jawahar Navodaya vidyalayas" are not entitled to get scholarship under this scheme.', URL_NMMSS_GUIDELINES)],
    }),
  ],
  benefit: {
    kind: "SCHOLARSHIP",
    amount: { min: 12_000, max: 12_000 },
    frequency: "ANNUAL",
    paymentNote: "₹1,000 a month (₹12,000 a year) for up to four years, only if you are selected.",
    recipientScope: "INDIVIDUAL",
    certainty: "SELECTION_BASED",
    expenseCategory: "EDUCATION",
    centralShareOnly: false,
    verification: "VERIFIED",
    evidence: [ev("The amount of scholarship is ₹ 12000/- per annum @ ₹1000 per month.", URL_NMMSS_GUIDELINES)],
    notes: [
      "Merit-based: about one lakh fresh scholarships a year are awarded on a State test, so eligibility alone does not guarantee payment.",
      "The guidelines cover 2021-22 to 2025-26; the National Scholarship Portal shows the 2026-27 cycle open but updated guidelines were not found.",
      "From AY 2026-27 the National Scholarship Portal allows one merit-based and any number of welfare-based scholarships, but NMMSS's own guideline still limits a student to one Central scholarship; the stricter rule is applied.",
    ],
  },
  tags: ["SCHOLARSHIP"],
  exclusionsExhaustive: { value: false, evidence: [] },
  excludesRecipientsOfTags: [
    {
      tag: "SCHOLARSHIP",
      reason: "A student can avail only one scholarship under any Central Government scholarship scheme.",
      evidence: [ev("A student can avail only one Scholarship under any Central Government Scholarship scheme.", URL_NMMSS_GUIDELINES)],
    },
  ],
  documents: [
    "No upload required on NSP",
    "For institute verification: Income Certificate of Parent/Guardian from competent State/UT authority",
    "For institute verification: Caste Certificate (where applicable)",
    "Aadhaar-seeded bank account recommended for DBT",
  ],
  lastVerifiedOn: RESEARCHED_ON,
};

const abPmjay: BenefitSchemeEntry = {
  id: "ab-pmjay",
  name: "Ayushman Bharat Pradhan Mantri Jan Arogya Yojana (AB PM-JAY)",
  shortName: "PM-JAY",
  ministry: "Ministry of Health and Family Welfare (implemented by National Health Authority)",
  dataset: "CURATED",
  myschemeSlug: null,
  officialUrl: URL_PMJAY_PORTAL,
  applyUrl: URL_PMJAY_PORTAL,
  summary: "Cashless hospital cover of ₹5 lakh per family per year. This is insurance cover, not cash.",
  eligibility: [
    cur({
      id: "route",
      kind: "ANY_OF",
      label: "Aged 70 or older, or listed under the SECC-2011 criteria, or an ASHA/Anganwadi worker family",
      options: [
        { kind: "AGE_RANGE", min: 70 },
        {
          kind: "MANUAL",
          note: "Check whether your family is listed under the SECC-2011 deprivation/occupational criteria (or is an ASHA/Anganwadi worker family) on the beneficiary portal; your State may also cover additional families.",
        },
      ],
      evidence: [
        ev("all senior citizens of the age 70 years and above irrespective of their socio- economic status would be eligible to avail the benefits of AB PM-JAY.", URL_PMJAY_CABINET),
        ev("the eligibility criteria for the beneficiary families were initially identified from the Socio-Economic Caste Census (SECC) of 2011 on the basis of 6 deprivation and 11 occupational criteria", URL_PIB_PMJAY),
      ],
    }),
  ],
  benefit: {
    kind: "INSURANCE_COVER",
    amount: null,
    frequency: "ANNUAL",
    nonCashDescription: "Cashless hospitalisation cover of ₹5,00,000 per family per year for secondary and tertiary care at empanelled hospitals.",
    recipientScope: "HOUSEHOLD",
    certainty: "ENTITLEMENT",
    expenseCategory: "HEALTH",
    centralShareOnly: false,
    verification: "VERIFIED",
    evidence: [
      ev(
        "AB PM-JAY is the world's largest publicly funded health assurance scheme which provides health cover of Rs. 5 lakh per family per year for secondary and tertiary care hospitalization",
        URL_PMJAY_CABINET
      ),
    ],
    notes: [
      "Seniors aged 70+ who already have CGHS, ECHS or Ayushman CAPF cover must choose one scheme; private insurance and ESI holders remain eligible.",
      "The official exclusion criteria and document list could not be retrieved during research.",
    ],
  },
  tags: ["HEALTH_INSURANCE"],
  exclusionsExhaustive: { value: false, evidence: [] },
  excludesRecipientsOfTags: [],
  documents: [],
  lastVerifiedOn: RESEARCHED_ON,
};

const pmuy: BenefitSchemeEntry = {
  id: "pmuy",
  name: "Pradhan Mantri Ujjwala Yojana (PMUY)",
  shortName: "PM Ujjwala",
  ministry: "Ministry of Petroleum and Natural Gas",
  dataset: "CURATED",
  myschemeSlug: "pmuy2",
  officialUrl: URL_PMUY_FAQ,
  applyUrl: URL_PMUY_FAQ,
  summary: "A free-of-deposit LPG connection for adult women from poor households.",
  eligibility: [
    cur({
      id: "woman",
      kind: "GENDER",
      allowed: ["female"],
      label: "Adult woman applicant",
      evidence: [ev("PMUY connections can only be released in the name of adult female members of the Poor household.", URL_PMUY_FAQ)],
    }),
    cur({
      id: "age",
      kind: "AGE_RANGE",
      min: 18,
      label: "Aged 18 or older",
      evidence: [ev("Applicant must have attained 18 years of age.", URL_PMUY_FAQ)],
    }),
    cur({
      id: "household",
      kind: "MANUAL",
      note: "Your household must qualify as poor on the deprivation declaration and must have no existing LPG connection.",
      label: "Poor household (deprivation declaration) with no existing LPG connection",
      evidence: [
        ev("Adult woman from poor household Based on submission of a Deprivation declaration (as per standard format).", URL_PMUY_FAQ),
        ev("There should not be any other LPG connections in the same household.", URL_PMUY_FAQ),
      ],
    }),
  ],
  benefit: {
    kind: "IN_KIND",
    amount: null,
    frequency: "ONE_TIME",
    nonCashDescription: "A security-deposit-free LPG connection with no installation charges; the first refill and stove are also provided at no cost to the household.",
    recipientScope: "HOUSEHOLD",
    certainty: "SELECTION_BASED",
    expenseCategory: "COOKING_FUEL",
    centralShareOnly: false,
    verification: "PARTIALLY_VERIFIED",
    evidence: [
      ev("A PMUY beneficiary receives Security deposit free LPG Connection with no installation charges", URL_PMUY_FAQ),
      ev("PMUY beneficiaries are not required to make any payments for the LPG connection or the first refill or stove as the cost for these is borne by the Government of India/OMCs.", URL_PMUY_FAQ),
    ],
    notes: [
      "Whether every eligible household is guaranteed a connection (or releases are capped by targets) was not stated officially.",
      "A per-cylinder refill subsidy was confirmed for FY 2025-26 only; its status for 2026-27 is unverified.",
    ],
  },
  tags: ["COOKING_FUEL"],
  exclusionsExhaustive: { value: false, evidence: [] },
  excludesRecipientsOfTags: [],
  documents: [],
  lastVerifiedOn: RESEARCHED_ON,
};

const pmSym: BenefitSchemeEntry = {
  id: "pm-sym",
  name: "Pradhan Mantri Shram Yogi Maan-dhan (PM-SYM)",
  shortName: "PM-SYM",
  ministry: "Ministry of Labour & Employment",
  dataset: "CURATED",
  myschemeSlug: "pm-sym",
  officialUrl: URL_PMSYM_PIB,
  applyUrl: null,
  summary: "A contributory pension for unorganised workers aged 18–40: ₹3,000 a month after 60 if you contribute until then.",
  eligibility: [
    cur({
      id: "age",
      kind: "AGE_RANGE",
      min: 18,
      max: 40,
      label: "Aged 18–40 years",
      evidence: [ev("Age Requirement: 18 to 40 years.", URL_PMSYM_PIB)],
    }),
    cur({
      id: "income",
      kind: "NUMBER_MAX",
      fact: "monthlyIncome",
      max: 15_000,
      label: "Monthly income of ₹15,000 or less",
      evidence: [ev("Income Limit: Monthly income should be 15,000 or less.", URL_PMSYM_PIB)],
    }),
    cur({
      id: "not-taxpayer",
      kind: "FLAG",
      fact: "incomeTaxPayer",
      required: false,
      label: "Not an income-tax payer",
      evidence: [ev("Should not be an income taxpayer.", URL_PMSYM_PIB)],
    }),
    cur({
      id: "no-social-security",
      kind: "FLAG",
      fact: "socialSecurityMember",
      required: false,
      label: "Not covered under EPFO, ESIC or NPS",
      evidence: [ev("Should not be covered under the Employees' Provident Fund (EPF), Employees' State Insurance Corporation (ESIC), or National Pension Scheme (NPS).", URL_PMSYM_PIB)],
    }),
    cur({
      id: "unorganised-worker",
      kind: "MANUAL",
      note: "You must be an unorganised worker (for example a home-based worker, street vendor or domestic worker) and not receive another government pension.",
      label: "Unorganised worker not receiving another government pension",
      evidence: [ev("Should not be receiving benefits from any other government pension scheme.", URL_PMSYM_PIB)],
    }),
  ],
  benefit: {
    kind: "CONTRIBUTORY_PENSION",
    amount: null,
    frequency: "MONTHLY",
    nonCashDescription: "A minimum assured pension of ₹3,000 a month after age 60 — payable only if you contribute regularly until 60. It is a future pension, not assistance you receive now.",
    recipientScope: "INDIVIDUAL",
    certainty: "FUTURE_CONTRIBUTORY",
    expenseCategory: "OLD_AGE",
    centralShareOnly: false,
    verification: "VERIFIED",
    evidence: [
      ev("Minimum Assured Pension: 3,000 per month after 60 years of age.", URL_PMSYM_PIB),
      ev("If any Unorganized worker subscribes the scheme and has paid regular contribution up to the age of 60 years, he will get a minimum monthly pension of Rs. 3000/-.", URL_PMSYM_PIB),
    ],
    notes: [
      "Enrol at a Common Service Centre with your Aadhaar and savings or Jan Dhan account, or through the Maandhan portal (maandhan.in).",
      "Contribution amounts depend on your entry age and were not all verified.",
    ],
  },
  tags: ["CONTRIBUTORY_PENSION"],
  exclusionsExhaustive: { value: false, evidence: [] },
  excludesRecipientsOfTags: [],
  documents: [
    "Aadhaar Card",
    "Savings bank account or Jan Dhan account details with IFSC (passbook)",
    "Mobile number",
    "Self-certified form and consent form for auto-debit",
  ],
  lastVerifiedOn: RESEARCHED_ON,
};

export const CURATED_BENEFIT_CATALOGUE: BenefitCatalogue = {
  dataset: "CURATED",
  version: "2026-12-03",
  description:
    "Central schemes whose amounts and rules were checked against official government sources on 2026-12-03. States and UTs often add to these amounts.",
  entries: [pmKisan, pmmvy, jsy, ignoaps, ignwps, igndps, pmayg, pmsSc, preMatricSc, nmmss, abPmjay, pmuy, pmSym],
  rules: [
    {
      type: "PAIR",
      a: "pmmvy",
      b: "jsy",
      status: "VERIFIED_COMPATIBLE",
      reason: "PMMVY's official guidelines state that incentives under JSY continue to be availed alongside PMMVY.",
      evidence: [
        ev(
          "any additional incentive available under any other scheme such as JananiSurakshaYojana (JSY) shall continue to be availed.",
          URL_PMMVY_GUIDELINES
        ),
      ],
    },
  ],
};

