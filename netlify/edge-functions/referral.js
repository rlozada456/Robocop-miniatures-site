export default async (request, context) => {
  const url = new URL(request.url);

  // Clean helper: letters, numbers, hyphens, underscores only (max 64 chars)
  const clean = (val) =>
    val ? val.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 64) : "";

  // 1. Read URL parameters
  let partner = clean(url.searchParams.get("ref"));
  const subId = clean(
    url.searchParams.get("subid") ||
      url.searchParams.get("sub_id") ||
      url.searchParams.get("aff_sub") ||
      url.searchParams.get("pid") ||
      url.searchParams.get("utm_content")
  );

  // 2. Domain fallback: catch clicks from diamondlegends3d.com even without ?ref=
  const partnerDomains = {
    "diamondlegends3d.com": "diamondlegends3d",
  };

  if (!partner) {
    const referer = request.headers.get("referer");
    if (referer) {
      try {
        const refHost = new URL(referer).hostname
          .replace(/^www\./, "")
          .toLowerCase();
        for (const [domain, partnerId] of Object.entries(partnerDomains)) {
          if (refHost === domain || refHost.endsWith("." + domain)) {
            partner = partnerId;
            break;
          }
        }
      } catch {
        // Ignore invalid referer headers
      }
    }
  }

  const existingRef = context.cookies.get("rcm_ref");
  const existingSubId = context.cookies.get("rcm_subid");
  const response = await context.next();

  const ninetyDays = 90 * 24 * 60 * 60; // 7,776,000 seconds
  const cookieAttrs = `Max-Age=${ninetyDays}; Path=/; SameSite=Lax; Secure`;

  // First-touch attribution: lock in the original partner for 90 days
  if (partner && !existingRef) {
    const today = new Date().toISOString().slice(0, 10);
    response.headers.append("Set-Cookie", `rcm_ref=${encodeURIComponent(partner)}; ${cookieAttrs}`);
    response.headers.append("Set-Cookie", `rcm_subid=${encodeURIComponent(subId || "general")}; ${cookieAttrs}`);
    response.headers.append("Set-Cookie", `rcm_ref_date=${encodeURIComponent(today)}; ${cookieAttrs}`);
  } else if (
    // If the same partner later sends a specific sub-ID, upgrade "general" to that sub-ID
    partner &&
    partner === existingRef &&
    subId &&
    (!existingSubId || existingSubId === "general")
  ) {
    response.headers.append("Set-Cookie", `rcm_subid=${encodeURIComponent(subId)}; ${cookieAttrs}`);
  }

  return response;
};

export const config = {
  path: "/",
};
