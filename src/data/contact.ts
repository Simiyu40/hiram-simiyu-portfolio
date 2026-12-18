export type ContactChannelKind =
  | "email"
  | "phone"
  | "whatsapp"
  | "github"
  | "x";

export interface ContactChannel {
  readonly id: string;
  readonly kind: ContactChannelKind;
  readonly label: string;
  readonly display: string;
  readonly href: string;
  readonly primary: boolean;
}

export interface PortfolioIdentity {
  readonly name: string;
  readonly roles: readonly string[];
  readonly githubUsername: string;
  readonly education: {
    readonly degree: string;
    readonly institution: string;
    readonly status: "Graduate";
  };
  readonly location: {
    readonly city: string;
    readonly country: string;
    readonly display: string;
  };
  readonly primaryAction: {
    readonly label: string;
    readonly href: string;
    readonly rationale: string;
  };
}

/**
 * Canonical public identity and contact details.
 * Do not duplicate these values in components, metadata, or data snapshots.
 */
export const identity = {
  name: "Hiram Simiyu",
  roles: [
    "Blockchain & Smart Contract Developer",
    "Systems Developer",
    "Web Designer & Developer",
  ],
  githubUsername: "Simiyu40",
  education: {
    degree: "BSc Computer Science",
    institution: "University of Eldoret",
    status: "Graduate",
  },
  location: {
    city: "Eldoret City",
    country: "Kenya",
    display: "Eldoret City, Kenya",
  },
  primaryAction: {
    label: "View selected work",
    href: "/work",
    rationale:
      "Leads with verified project evidence before asking a hiring manager or client to make contact.",
  },
} as const satisfies PortfolioIdentity;

export const primaryEmail = "hiramsimm40@gmail.com";
export const phoneDisplay = "+254 728 323 196";
export const phoneE164 = "+254728323196";
export const whatsappUrl = "https://wa.me/254728323196";
export const githubUrl = "https://github.com/Simiyu40";
export const xUrl = "https://x.com/Hiramsimm";

/**
 * All public contact channels, ordered by preferred response path.
 * `id` values are stable keys for analytics, command-palette actions, and tests.
 */
export const contactChannels = [
  {
    id: "email",
    kind: "email",
    label: "Email",
    display: primaryEmail,
    href: `mailto:${primaryEmail}`,
    primary: true,
  },
  {
    id: "whatsapp",
    kind: "whatsapp",
    label: "WhatsApp",
    display: phoneDisplay,
    href: whatsappUrl,
    primary: false,
  },
  {
    id: "phone",
    kind: "phone",
    label: "Phone",
    display: phoneDisplay,
    href: `tel:${phoneE164}`,
    primary: false,
  },
  {
    id: "github",
    kind: "github",
    label: "GitHub",
    display: "@Simiyu40",
    href: githubUrl,
    primary: false,
  },
  {
    id: "x",
    kind: "x",
    label: "X",
    display: "@Hiramsimm",
    href: xUrl,
    primary: false,
  },
] as const satisfies readonly ContactChannel[];

export type ContactChannelId = (typeof contactChannels)[number]["id"];
