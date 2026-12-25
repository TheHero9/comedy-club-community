import type { Person } from "@/lib/api/podcast";
import { viewerApi } from "@/lib/auth";

/**
 * Add someone to the People list, by name. The same request as the form on
 * /me/people; the bio and photo can be filled in there later.
 *
 * 🔒 Moderators and admins only, and the API re-checks that.
 */
export function createPerson(name: string): Promise<Person> {
  return viewerApi.post<Person>("/api/moderation/people", {
    name,
    bio: "",
    avatar_url: "",
  });
}
