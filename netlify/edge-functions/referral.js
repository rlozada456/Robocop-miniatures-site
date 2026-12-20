export default async (request, context) => {
  const url = new URL(request.url);
  const refParam = url.searchParams.get("ref");
  const existingRef = context.cookies.get("rcm_ref");

  // Optional fallback: map your buddy's website domain if they link without ?ref=
  const partnerDomains = {
    "buddyswebsite.com": "buddy_site",
  };

  // Sanitize ?ref= parameter (letters, numbers, hyphens, underscores only)
  let partner = refParam
    ? refParam.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "")
    : "";

  // Fallback to HTTP Referer header if no ?ref= tag was used
  if (!partner) {
    const referer = request.headers.get("referer");
    if (referer) {
      try {
        const refHost = new URL(referer).hostname
          .replace(/^www\./, "")
          .toLowerCase();
        if (partnerDomains[refHost]) {
          partner = partnerDomains[refHost];
        }
      } catch {
        // Ignore malformed referer headers
      }
    }
  }

  const response = await context.next();

  // First-touch rule: keep the original referrer for 90 days (never overwrite on direct return)
  // To switch to last-partner-wins instead, change `if (partner && !existingRef)` to `if (partner)`
  if (partner && !existingRef) {
    const ninetyDaysInSeconds = 90 * 24 * 60 * 60; // 7,776,000 seconds
    response.headers.append(
      "Set-Cookie",
      `rcm_ref=${encodeURIComponent(partner)}; Max-Age=${ninetyDaysInSeconds}; Path=/; SameSite=Lax; Secure`
    );
  }

  return response;
};

export const config = {
  path: "/",
};
