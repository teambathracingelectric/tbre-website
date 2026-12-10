import { type CollectionEntry, getCollection } from "astro:content";
import { ACTIVE_SEASON } from "@/config/site";
import { videoUrl } from "@/lib/video";

export type CarEntry = CollectionEntry<"cars">;
export type TeamEntry = CollectionEntry<"team">;
export type SponsorEntry = CollectionEntry<"sponsors">;
export type RecruitmentEntry = CollectionEntry<"recruitment">;
export type BlogEntry = CollectionEntry<"blog">;
export type EventEntry = CollectionEntry<"events">;

export async function getCars(options: { includeUnlisted?: boolean } = {}) {
  const entries = await getCollection("cars", ({ data }) => data.published);
  return entries
    .filter((entry) => options.includeUnlisted || entry.data.listed)
    .sort((a, b) => b.data.year - a.data.year);
}

/** Cars still being built, newest first: shown covered on the Cars page (`inDevelopment`). */
export async function getCarsInDevelopment() {
  const entries = await getCollection("cars", ({ data }) => data.inDevelopment);
  return entries.sort((a, b) => b.data.year - a.data.year);
}

export async function getCarByYear(year: number) {
  const cars = await getCars({ includeUnlisted: true });
  return cars.find((car) => car.data.year === year);
}

export function getAdjacentCars(cars: CarEntry[], currentYear: number) {
  const sortedYears = cars.map((car) => car.data.year).sort((a, b) => b - a);
  const currentIndex = sortedYears.indexOf(currentYear);

  return {
    previousYear:
      currentIndex < sortedYears.length - 1
        ? sortedYears[currentIndex + 1]
        : null,
    nextYear: currentIndex > 0 ? sortedYears[currentIndex - 1] : null,
  };
}

export async function getTeamBySeason(season = ACTIVE_SEASON) {
  const members = await getCollection(
    "team",
    ({ data }) => data.active && data.season === season,
  );

  const categories = new Map<string, TeamEntry[]>();
  for (const member of members) {
    const category = categories.get(member.data.category) ?? [];
    category.push(member);
    categories.set(member.data.category, category);
  }

  return Array.from(categories.entries())
    .map(([category, categoryMembers]) => ({
      category,
      members: categoryMembers.sort(sortTeamMembers),
    }))
    .sort((a, b) => {
      const rankDiff =
        teamCategoryRank(a.category) - teamCategoryRank(b.category);
      return rankDiff || a.category.localeCompare(b.category, "en-GB");
    });
}

// Members in this category are shown as a centred feature above the roster,
// without a category heading.
export const DIRECTOR_CATEGORY = "Head of TBRe";

// Categories listed here appear first, in this order; any others follow alphabetically.
const TEAM_CATEGORY_ORDER = [
  DIRECTOR_CATEGORY,
  "TBRe Technical",
  "Business Operations",
  "TBReAI",
];

function teamCategoryRank(category: string) {
  const index = TEAM_CATEGORY_ORDER.indexOf(category);
  return index === -1 ? TEAM_CATEGORY_ORDER.length : index;
}

export type TeamCategoryGroup = Awaited<
  ReturnType<typeof getTeamBySeason>
>[number];

export async function getTeamSeasons() {
  const members = await getCollection("team", ({ data }) => data.active);
  return [...new Set(members.map((member) => member.data.season))].sort(
    (a, b) => b - a,
  );
}

export function getAdjacentSeasons(seasons: number[], currentSeason: number) {
  const sorted = [...seasons].sort((a, b) => b - a);
  const currentIndex = sorted.indexOf(currentSeason);

  return {
    previousSeason:
      currentIndex < sorted.length - 1 ? sorted[currentIndex + 1] : null,
    nextSeason: currentIndex > 0 ? sorted[currentIndex - 1] : null,
  };
}

/** The tag on a lead's card: "Director" from the 2027 season, "Lead" before that. */
export function leadTag(season: number) {
  return season >= 2027 ? "Director" : "Lead";
}

function sortTeamMembers(a: TeamEntry, b: TeamEntry) {
  if (a.data.lead && !b.data.lead) return -1;
  if (!a.data.lead && b.data.lead) return 1;
  // Members with a photo come before those showing the placeholder.
  if (a.data.image && !b.data.image) return -1;
  if (!a.data.image && b.data.image) return 1;
  const ao = a.data.order ?? Number.POSITIVE_INFINITY;
  const bo = b.data.order ?? Number.POSITIVE_INFINITY;
  if (ao !== bo) return ao < bo ? -1 : 1;
  const nameOrder = a.data.name.localeCompare(b.data.name, "en-GB", {
    sensitivity: "base",
  });
  if (nameOrder !== 0) return nameOrder;
  return a.id.localeCompare(b.id, "en-GB");
}

export async function getSponsorsBySeason(season = ACTIVE_SEASON) {
  const entries = await getCollection(
    "sponsors",
    ({ data }) => data.active && data.season === season,
  );
  return entries.sort((a, b) => a.data.order - b.data.order);
}

export async function getRecruitmentRoles() {
  const entries = await getCollection("recruitment", ({ data }) => data.active);
  return entries.sort((a, b) => a.data.order - b.data.order);
}

export async function getBlogPosts(options: { includeDrafts?: boolean } = {}) {
  const entries = await getCollection("blog");
  return entries
    .filter((entry) => options.includeDrafts || !entry.data.draft)
    .sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

export function getAdjacentBlogs(posts: BlogEntry[], currentId: string) {
  const currentIndex = posts.findIndex((post) => post.id === currentId);

  return {
    previousBlog:
      currentIndex < posts.length - 1 ? posts[currentIndex + 1] : null,
    nextBlog: currentIndex > 0 ? posts[currentIndex - 1] : null,
  };
}

export async function getActiveEvents() {
  const entries = await getCollection("events", ({ data }) => data.active);
  return entries.sort((a, b) => a.data.date.getTime() - b.data.date.getTime());
}

/**
 * How to play a car's `video`: YouTube and Google Drive links become an embed URL for an
 * iframe; anything else is treated as a video file and played with <video>.
 */
export function carVideo(url: string | undefined) {
  if (!url) return null;
  const youtube = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/,
  );
  if (youtube) {
    const id = youtube[1];
    return {
      kind: "iframe" as const,
      src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&loop=1&playlist=${id}&rel=0`,
    };
  }
  const drive = url.match(/drive\.google\.com\/file\/d\/([\w-]+)/);
  if (drive) {
    return {
      kind: "iframe" as const,
      src: `https://drive.google.com/file/d/${drive[1]}/preview`,
    };
  }
  return { kind: "file" as const, src: videoUrl(url) };
}
