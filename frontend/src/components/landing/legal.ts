/** Business details shown on the footer and the legal pages. Edit here, not in each page. */
export const BUSINESS = {
  product: "Interview Agent",
  company: "RAD Group of Companies Pvt Ltd",
  email: "info@rademics.ai",
  site: "interview-agent.rademics.ai",
  /** Date of the current legal pages. Keep TERMS_VERSION in backend config.py in step. */
  updated: "22 December 2026",
  // Shown wherever they are filled in, and left out while empty.
  address: "Coimbatore, Tamil Nadu, India",
  cin: "",
  gstin: "",
  phone: "",
  grievanceOfficer: "",
};

/** Registered details as label/value rows, only the ones we have. */
export const BUSINESS_DETAILS = [
  { label: "Address", value: BUSINESS.address },
  { label: "CIN", value: BUSINESS.cin },
  { label: "GSTIN", value: BUSINESS.gstin },
  { label: "Phone", value: BUSINESS.phone },
  { label: "Grievance officer", value: BUSINESS.grievanceOfficer },
].filter((d) => d.value);

export const LEGAL_LINKS = [
  { href: "/privacy", label: "Privacy policy" },
  { href: "/terms", label: "Terms and conditions" },
  { href: "/cookies", label: "Cookie policy" },
  { href: "/refunds", label: "Refund policy" },
];
