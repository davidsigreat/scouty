import { notFound, route } from "@/lib/api/v1";

/** Any address that isn't an endpoint gets a JSON error instead of the site's 404 page. */
export const GET = route(async () => {
  throw notFound("No such endpoint. See /api/v1 for the list.");
});
