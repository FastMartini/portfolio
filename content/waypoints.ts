import { pageMetadata } from "./site";
import type { Award } from "../components/award-stamp";

type WaypointTier = "case-study" | "compact";

type WaypointLink = {
  label: string;
  href: string;
  kind: "repository" | "report" | "project";
};

type WaypointMedia = {
  kind: "image" | "diagram" | "report-figure";
  src: string;
  alt: string;
  width: number;
  height: number;
  sourceHref?: string;
};

type Waypoint = {
  name: string;
  slug: string;
  order: number;
  period: string;
  tier: WaypointTier;
  summary: string;
  role: string;
  team: string;
  technologies: readonly string[];
  stamp?: Award;
  // Only Case Studies print these two.
  owned?: string;
  award?: string;
  caseStudyHref?: string;
  links: readonly WaypointLink[];
  media: readonly WaypointMedia[];
  metadata: {
    title: string;
    description: string;
  };
};

export const momentumXWaypoint = {
  name: "MomentumX",
  slug: "momentumx",
  order: 1,
  period: "ShellHacks 2026",
  tier: "case-study",
  summary:
    "A demonstration of tokenized U.S. equity trading on Solana devnet, connecting market signals to an inspectable trade flow.",
  role: "Scanner and React interface owner",
  team: "Four-person ShellHacks team",
  owned: "I built the momentum scanner and React frontend within the wider team product.",
  technologies: [
    "React",
    "Vite",
    "TypeScript",
    "FastAPI",
    "Python",
    "SQLite",
    "Solana devnet",
    "Phantom",
    "Alpaca replay data",
  ],
  stamp: {
    label: "Winner, Best Use of Solana, ShellHacks 2026",
    place: "Winner",
    top: "Best Use of Solana",
    bottom: "ShellHacks 2026",
    ink: "copper",
  },
  award: "Winner — MLH Best Use of Solana",
  caseStudyHref: "/work/momentumx/",
  links: [
    {
      label: "View repository",
      href: "https://github.com/FastMartini/Shellhacks-2026",
      kind: "repository",
    },
  ],
  media: [],
  metadata: pageMetadata({
    title: "MomentumX — Tokenized U.S. Equity Trading Demo",
    description:
      "A ShellHacks 2026 team project pairing a momentum scanner and React interface with Solana devnet trading.",
    path: "/work/momentumx/",
    image: "momentumx",
    imageAlt: "MomentumX — tokenized U.S. equity trading demonstration on Solana devnet. Diego Martinez, Case Study.",
  }),
} as const satisfies Waypoint;

export const veritasWaypoint = {
  name: "Veritas",
  slug: "veritas",
  order: 2,
  period: "Capstone",
  tier: "case-study",
  summary:
    "A Chrome extension that estimates the political leaning of news articles from source, language, and framing signals.",
  role: "Team lead and developer",
  team: "Four-person capstone team",
  owned:
    "I led the architecture and built the backend-to-extension analysis flow with the project team.",
  technologies: [
    "Chrome Extension",
    "JavaScript",
    "HTML",
    "CSS",
    "FastAPI",
    "Python",
    "spaCy",
    "Pydantic",
    "Gemini-assisted analysis",
  ],
  caseStudyHref: "/work/veritas/",
  links: [
    {
      label: "View repository",
      href: "https://github.com/FastMartini/Veritas",
      kind: "repository",
    },
  ],
  media: [],
  metadata: pageMetadata({
    title: "Veritas — Political-Leaning Analysis Extension",
    description:
      "A capstone Chrome extension for examining source, language, and framing signals in political news.",
    path: "/work/veritas/",
    image: "veritas",
    imageAlt: "Veritas — political-leaning analysis extension. Diego Martinez, Case Study.",
  }),
} as const satisfies Waypoint;

export const membershipInferenceWaypoint = {
  name: "Membership Inference Attack Study",
  slug: "membership-inference-attack",
  order: 3,
  period: "Privacy research",
  tier: "case-study",
  summary:
    "A classical machine-learning privacy study asking whether model behavior can reveal which text samples appeared in training.",
  role: "Team lead · Testing and evaluation",
  team: "Four-person research team",
  owned:
    "I led the testing and evaluation work across the target classifier and learned membership attack.",
  technologies: ["Python", "scikit-learn", "TF-IDF", "Logistic regression"],
  caseStudyHref: "/work/membership-inference-attack/",
  links: [
    {
      label: "View repository",
      href: "https://github.com/FastMartini/llm-data-leakage-study",
      kind: "repository",
    },
    {
      label: "Read report",
      href: "https://github.com/FastMartini/llm-data-leakage-study/blob/main/Group%231_Membership_Inference_Attack_Report.pdf",
      kind: "report",
    },
    {
      label: "Watch public demo",
      href: "https://vimeo.com/1182733091/b8a659a24a",
      kind: "project",
    },
  ],
  media: [
    {
      kind: "report-figure",
      src: "/work/membership-inference-attack/report-results.png",
      alt: "Original report results excerpt showing target sentiment accuracy, confidence and loss, baseline attack metrics, and learned attack metrics. Accessible measurements and evaluation context follow in the Results section.",
      width: 990,
      height: 850,
      sourceHref: "https://github.com/FastMartini/llm-data-leakage-study/blob/main/Group%231_Membership_Inference_Attack_Report.pdf#page=5",
    },
  ],
  metadata: pageMetadata({
    title: "Membership Inference Attack Study — Classical ML Privacy Research",
    description:
      "A controlled membership-inference experiment using TF-IDF and logistic regression on IMDB reviews.",
    path: "/work/membership-inference-attack/",
    image: "membership-inference-attack",
    imageAlt: "Membership Inference Attack Study — classical machine-learning privacy research. Diego Martinez, Case Study.",
  }),
} as const satisfies Waypoint;

export const waypoints = [
  momentumXWaypoint,
  veritasWaypoint,
  membershipInferenceWaypoint,
  {
    name: "High-Momentum Scanner",
    slug: "high-momentum-scanner",
    order: 4,
    period: "Independent system",
    tier: "compact",
    summary:
      "A U.S. stock scanner that runs from 7:00 AM to 10:00 AM Eastern and looks for strong demand against limited supply.",
    role: "Sole designer and developer",
    team: "Solo project",
    // The stack, data providers, method and source stay private. Don’t publish them here.
    technologies: [],
    links: [],
    media: [],
    metadata: {
      title: "High-Momentum Scanner — Private Market-Scanning System",
      description:
        "A private, independently built U.S. stock scanner focused on early-morning demand and supply signals.",
    },
  },
  {
    name: "MedVoyage",
    slug: "medvoyage",
    order: 5,
    period: "ShellHacks 2023",
    tier: "compact",
    summary:
      "A September 2023 hackathon decision-tree prototype that guided users through symptom questions toward a preliminary output. It isn’t a clinically validated medical tool.",
    role: "Frontend designer and developer",
    team: "Four-person ShellHacks team",
    technologies: ["HTML", "CSS", "JavaScript"],
    stamp: {
      label: "3rd place, ShellHacks 2023",
      place: "3rd place",
      top: "ShellHacks",
      bottom: "2023",
      ink: "pine",
    },
    links: [
      {
        label: "View project",
        href: "https://devpost.com/software/medvoyage",
        kind: "project",
      },
      {
        label: "View repository",
        href: "https://github.com/FastMartini/MedVoyage",
        kind: "repository",
      },
    ],
    media: [],
    metadata: {
      title: "MedVoyage — ShellHacks 2023 Prototype",
      description:
        "A four-person decision-tree prototype recognized with Third Place Overall at ShellHacks 2023.",
    },
  },
  {
    name: "HaRi",
    slug: "hari",
    order: 6,
    period: "Weekend MVP",
    tier: "compact",
    summary:
      "An autonomous HR onboarding MVP that coordinates employee tasks, employer visibility, and agent-assisted workflows.",
    role: "Full-stack integration and product direction",
    team: "Four-person hackathon team",
    technologies: ["React", "FastAPI", "Google Cloud ADK", "Gemini"],
    links: [
      {
        label: "View project",
        href: "https://devpost.com/software/hari",
        kind: "project",
      },
      {
        label: "View repository",
        href: "https://github.com/FastMartini/HaRi",
        kind: "repository",
      },
    ],
    media: [],
    metadata: {
      title: "HaRi — Autonomous HR Onboarding MVP",
      description:
        "A weekend team MVP joining agent orchestration, dashboards, and full-stack onboarding workflows.",
    },
  },
] as const satisfies readonly Waypoint[];
