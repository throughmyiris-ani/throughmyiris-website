import { notFound } from "next/navigation";

/**
 * Any URL no other route matches lands here, so visitors see the site's own
 * 404 (inside the header and footer) instead of the framework default.
 */
// This segment only ever renders the 404, so instant-navigation validation
// (which needs the segment to render) does not apply.
export const instant = false;

export default function Missing() {
  notFound();
}
