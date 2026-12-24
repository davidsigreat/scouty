/** A mailto link for reporting a problem, with the page's address filled in when it's known. */
export function reportHref(contact: string, page?: string): string {
  const body = [`Page: ${page ?? ""}`, "", "What looks wrong?", ""].join("\n");
  return `mailto:${contact}?subject=${encodeURIComponent("Problem on AllianceScope")}&body=${encodeURIComponent(body)}`;
}
