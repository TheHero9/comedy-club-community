/**
 * Every user-facing string in the web app lives here, in both locales.
 *
 * Project rule: never hardcode a user-facing string inside a component.
 * `tests/copy.spec.ts` enforces it by parsing every .tsx under app/ and
 * components/ and failing on any rendered literal with three or more letters.
 *
 * LANGUAGE (owner ruling, 2026-08-15): **English is the DEFAULT** and Bulgarian
 * is a switchable alternative. This supersedes the 2026-08-09 design handoff,
 * which froze the prototype's Bulgarian chrome. The reason is plain: the
 * Bulgarian UI chrome reads as stilted to a native speaker, and the audience is
 * comfortable in English.
 *
 * 🚨 THIS FILE IS CHROME ONLY. Content is Bulgarian in BOTH locales and is never
 * translated: episode titles, descriptions, channel names, community topic
 * labels, moment labels and transcript passages all come from the API as
 * Bulgarian text and render as-is. Switching to English does not translate the
 * catalogue, and must never look like it promises to.
 *
 * A handful of structural labels are identical in both dictionaries because
 * they are brand-ish rather than prose: "Public", "Elite", "Member", and the
 * seven score-band names.
 *
 * Conventions:
 * - Grouped by surface. Functions where a value needs interpolation.
 * - No emoji. Icons come from lucide-react at the component layer.
 * - No em-dash or en-dash. Plain hyphen only, in Bulgarian and English alike.
 */

export const LOCALES = ["en", "bg"] as const;
export type Locale = (typeof LOCALES)[number];

/** 🚨 English, per the 2026-08-15 ruling. Changing this changes the SSR output. */
export const DEFAULT_LOCALE: Locale = "en";

/** The cookie the server reads and the toggle writes. */
export const LOCALE_COOKIE = "ccc_locale";

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

/**
 * Month names, nominative, used for every rendered date.
 *
 * ⚠️ Typed as a plain readonly array rather than a tuple. A tuple type would
 * make the Bulgarian names part of the TYPE, and the English dictionary could
 * then never satisfy it.
 */
type Months = readonly string[];

const MONTHS_BG: Months = [
  "януари",
  "февруари",
  "март",
  "април",
  "май",
  "юни",
  "юли",
  "август",
  "септември",
  "октомври",
  "ноември",
  "декември",
];

const MONTHS_EN: Months = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/**
 * Weekday abbreviations for calendar headers, MONDAY FIRST. The week starting
 * on Monday is a product requirement, not a locale preference - both
 * dictionaries share the order and only the letters differ.
 */
type Weekdays = readonly string[];

const WEEKDAYS_BG: Weekdays = ["пн", "вт", "ср", "чт", "пт", "сб", "нд"];

const WEEKDAYS_EN: Weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/**
 * "6th", "21st", "3rd" - English only, and used only by the membership preview.
 *
 * 🚨 Deliberately NOT shared with the Bulgarian dictionary. Bulgarian ordinals
 * inflect for gender and do not suffix a numeral this way, so the Bulgarian
 * string says "на 6-о число" instead and never calls this. A "translated"
 * ordinal helper would be a fake abstraction over two unrelated grammars.
 */
function ordinal(day: number): string {
  // 11th, 12th, 13th are the exceptions the last-digit rule gets wrong.
  const teens = day % 100;
  if (teens >= 11 && teens <= 13) return `${day}th`;
  const suffix = { 1: "st", 2: "nd", 3: "rd" }[day % 10] ?? "th";
  return `${day}${suffix}`;
}

// Identical in both dictionaries. The bands carry meaning and are styled by
// name; the design shows them in Latin and they are not translated.
const BANDS = {
  masterpiece: "Absolute cinema",
  awesome: "Awesome",
  great: "Great",
  good: "Good",
  regular: "Regular",
  bad: "Bad",
  garbage: "Garbage",
};

// ---------------------------------------------------------------------------
// English - the default dictionary, and the one that defines the shape
// ---------------------------------------------------------------------------

const en = {
  app: {
    name: "Comedy Club Community",
    shortName: "Comedy Club",
    tagline: "Every episode. Every moment. Findable.",
    description:
      "A community index of Bulgarian podcast episodes. Search by topic, moment and guest, rate what you watch, and keep track of it.",
  },

  nav: {
    homeLink: "Home",
    home: "Home",
    channels: "Channels",
    episodes: "Episodes",
    search: "Search",
    profile: "Profile",
    leaderboard: "Leaderboard",
    status: "Status",
    notFound: "404",
    openSearch: "Open search",
    primaryNav: "Primary navigation",
    sectionNav: "Sections",
    toggleTheme: "Switch theme",
    toLight: "Light theme",
    toDark: "Dark theme",
    signIn: "Sign in",
    signOut: "Sign out",
    columnBrowse: "BROWSE",
    columnSite: "SITE",
    footerBlurb:
      "A community index of Bulgarian podcast episodes. The videos stay on YouTube.",
    settings: "Settings",
    openSettings: "Open settings",
  },

  settings: {
    title: "Settings",
    description: "Saved on this device.",
    appearance: "Appearance",
    appearanceHint: "Dark is the default.",
    themeDark: "Dark",
    themeLight: "Light",
    language: "Language",
    /**
     * 🚨 Never dropped. Switching to English translates the interface and
     * nothing else - titles, topics, moments and transcripts stay Bulgarian
     * because that is what the podcasts are in. Without this line the toggle
     * silently promises a translated catalogue.
     */
    languageHint:
      "Interface only. Episode titles, topics and transcripts stay in Bulgarian.",
    languageEn: "English",
    languageBg: "Bulgarian",
    done: "Done",
  },

  home: {
    seeAll: "see all",
  },

  search: {
    trigger: "Search a moment, topic or line",
    title: "Search for something that happened",
    subtitle:
      "Not just titles. Search runs across topics, moments, guests and what was actually said in the episode.",
    suggestions: "SUGGESTIONS",
    recent: "RECENT",
    recentEpisodes: "RECENTLY OPENED",
    inputLabel: "Search episodes",
    submit: "Search",
    close: "Close",
    clear: "Clear",
    /**
     * 🚨 The heading carries NO count, and that is deliberate.
     *
     * It used to be `<count> for "<query>"` where the count was the LABEL match
     * total alone - so a query with 2 label matches and 13 spoken ones printed
     * "2 episodes" above eight cards. There is no honest combined number to put
     * here either: the two halves are counted by two separate indexes and their
     * overlap is unknown, so any single figure would be a guess dressed as a
     * fact. The exact numbers live in the two summary lines below instead, each
     * one next to the section that renders what it counts.
     */
    resultsFor: (query: string) => `Results for "${query}"`,
    /** Every hit matched every word. */
    summaryLabelled: (n: number) =>
      n === 1
        ? "1 episode matches by title, topic or guest"
        : `${n} episodes match by title, topic or guest`,
    /** Some hits matched only part of the query. Both numbers are exact. */
    summaryLabelledSplit: (full: number, partial: number) =>
      `${full === 1 ? "1 episode matches" : `${full} episodes match`} all your words, ${partial} more match some`,
    /**
     * 🚨 Two numbers, two nouns, and they must never be collapsed into one.
     * "21 passages in 13 episodes" was accurate and still read as misleading,
     * because the page then rendered six cards - so this line is only ever
     * printed next to a section that can actually reach all of them.
     */
    summarySpoken: (episodes: number, segments: number) =>
      `Spoken in ${episodes === 1 ? "1 episode" : `${episodes} episodes`} (${
        segments === 1 ? "1 passage" : `${segments} passages`
      })`,
    zeroTitle: "Nothing matches",
    zeroBody:
      "Typos are already forgiven, so the word most likely has not been labelled yet.",
    zeroCta: "Browse all episodes",
    promptTitle: "Search for something that happened",
    reasonTopic: "TOPIC",
    reasonMoment: "MOMENT",
    /**
     * 🚨 The timestamp alone. It used to be prefixed with the word "moment" on
     * every single row, next to a badge that already says MOMENT, so a card
     * with four moments repeated the word four times for nothing.
     */
    reasonMomentAt: (timestamp: string) => timestamp,
    reasonTopicVotes: (votes: number) => ` / ${votes} votes`,
    examples: [
      "счупен хладилник",
      "баница",
      "историята с колата",
      "квантова физика",
    ] as readonly string[],
    backendNote: (backend: string) => `via ${backend}`,

    // --- Two result sections -------------------------------------------------
    /**
     * 🚨 The split is TITLE-first, then everything else. People search for a
     * title far more often than for a label, so a title hit buried under topic
     * matches reads as "not found".
     */
    inTitleHeading: "In the title",
    inTitleSubtitle: "The words appear in the episode title itself.",
    elsewhereHeading: "Everywhere else",
    elsewhereSubtitle:
      "Matched on a topic, a moment, a guest or the channel rather than the title.",
    /**
     * 🎯 Matched SOME of the words, not all of them.
     *
     * Kept, because requiring every word makes search answer "nothing matches"
     * to questions that have hundreds of real answers - people search for a
     * half-remembered phrase, not a quotation. Kept SEPARATE and named, because
     * a one-of-three-words hit presented as an equal is how the results above
     * it stop being believed.
     */
    partialHeading: "Partial matches",
    partialSubtitle:
      "These matched some of your words but not all of them, so they may be less relevant.",
    /** Sets expectations before anyone types. Coverage is real but partial. */
    scopeNote:
      "Search runs over titles, topics, moments and guests - and over the spoken words in most episodes, though not all of them.",

    // --- Spoken-word (transcript) results ------------------------------------
    /** Row badge on a passage. The timestamp is a deep link into the video. */
    reasonSaidAt: "SAID AT",
    /** Heading above episodes that matched ONLY because the words were spoken. */
    spokenHeading: "Said in the episode",
    spokenSubtitle:
      "These episodes do not mention the word in a title or topic, but it is audible in the recording.",
    /** More matches inside one episode than the card shows. */
    spokenMore: (n: number) => `+ ${n} more`,
    /** The spoken section pages independently of the label sections. */
    spokenLoadMore: "More spoken matches",
    /**
     * 🚨 Never dropped. Only ~30% of the catalogue has captions and coverage is
     * wildly channel-dependent (BFF 99%, Клюки 1%, Sport 0%), so a missing
     * episode has NOT been ruled out. Presenting this search as exhaustive
     * would be the single most misleading thing the site could claim.
     */
    spokenPartial:
      "Transcript search covers roughly a third of the episodes, so a missing episode is not ruled out.",
    /** Shown while a slow transcript search is still running. */
    spokenPending: "Still searching what was said in the episodes...",
    /** Meilisearch is down; saying nothing would read as "never said". */
    spokenUnavailable:
      "Transcript search is unavailable right now. Only title, topic and moment matches are shown.",
  },

  channels: {
    title: "Channels",
    subtitle: (channels: number, episodes: number, rated: number) =>
      `${channels === 1 ? "1 channel" : `${channels} channels`}, ${episodes} episodes, ${rated} rated.`,
    channelCount: (n: number) => (n === 1 ? "1 channel" : `${n} channels`),
    viewGrid: "View the grid",
    handleAndCount: (handle: string, episodes: number) =>
      `${handle} / ${episodes} episodes`,
    episodeCount: (n: number) => (n === 1 ? "1 episode" : `${n} episodes`),
    subscribers: (formatted: string) => `${formatted} subscribers`,
    empty: "No channel indexed yet.",
    sparklineYear: (year: number) => `Year ${year}`,
  },

  channel: {
    gridTitle: "Ratings grid",
    hintMobile: "Rows are episodes, columns are years.",
    hintFlow: "Every episode, grouped by year, oldest first.",
    publicScore: "Public",
    eliteScore: "Elite",
    scoreModeLabel: "Score type",
    statAverage: "average score",
    statAverageElite: "elite average",
    statRated: "rated",
    statBest: "best",
    statBestYear: "best year",
    statRatings: "ratings given",
    ratedOf: (rated: number, total: number) => `${rated}/${total}`,
    seasonAverage: (average: string) => `avg ${average}`,
    recent: "Recent episodes",
    gridLabel: (channel: string) => `Ratings grid for ${channel}`,
    episodeColumn: "Episode",
    cellLabel: (title: string, score: string) => `${title}, score ${score}`,
    empty: "This channel has no dated episodes yet, so there is nothing to show.",
    legendToggle: "Legend",
    legendHide: "Hide legend",
  },

  band: {
    ...BANDS,
    unrated: "Unrated",
    provisional: "Few ratings",
    membersOnly: "Members only",
    stream: "Stream",
  },

  episode: {
    number: (n: number) => `Episode ${n}`,
    scoreLabel: "SCORE",
    outOfTen: "/10",
    rate: "Rate",
    yourRating: (score: number) => `Yours ${score}`,
    ratings: (n: number) => `${n} ratings`,
    noRatings: "no ratings yet",
    noRatingsShort: "unrated",
    elite: "Elite",
    membersOnly: "Members only",
    stream: "Stream",
    playOnYouTube: "Watch on YouTube",
    watchOnYouTube: "Watch on YouTube",
    /** Section heading over the topic chips. */
    topics: "Topics",
    /**
     * 🚨 Printed whenever a machine-suggested label is on screen, and never
     * softened. Every label in the catalogue today was suggested automatically
     * from titles and transcripts, and a reader who thinks a member chose them
     * reads a guess as a fact - while a member who cannot tell their own label
     * apart from a guess has no reason to add one.
     */
    topicsAutoNote:
      "Labels marked with a spark were suggested automatically. Members can add and correct them.",
    /** The marker's accessible name, on the chip itself. */
    topicAuto: "Suggested automatically",
    descriptionMore: "more",
    descriptionLess: "less",
    descriptionToggle: "Description",
    cast: "Cast",
    /**
     * `EpisodeParticipant.role` is a semantic key, which is the project rule:
     * data carries keys, the component layer maps them.
     *
     * 🚨 Three keys since 2026-08-16 - `host`, `cohost` and `producer` were
     * removed from the model and REMAPPED in migration 0011 rather than left in
     * the column, precisely because the fallback below would have rendered them
     * as "regular": a wrong answer rather than a missing one. Django does not
     * enforce `choices` in the database, so nothing but that migration stops an
     * old value surviving.
     *
     * ⚠️ The fallback is `regular`, matching the API's own default, so the two
     * cannot disagree about what an unrecognised role means.
     */
    role: (key: string): string =>
      ({
        regular: "regular",
        guest: "guest",
        offcamera: "off-camera",
      })[key] ?? "regular",
    moments: "Moments",
    momentsEmptyTitle: "Nothing labelled yet",
    momentsEmptyBody:
      "A timestamp plus a few words. That is what makes the episode findable later.",
    momentsEmptyCta: "Add the first moment",
    community: "Community ratings",
    writeReview: "Write a review",
    spoilerNotice: "Contains spoilers",
    spoilerReveal: "Show",
    spoilerHide: "Hide again",
    similar: "Similar episodes",
    similarByTopic: "by topic and cast",
    similarSameChannel: "from the same channel",
    similarTagTopic: (topic: string) => `topic: ${topic}`,
    similarTagGuest: (name: string) => `with ${name}`,
    /**
     * 🚨 Why an episode is similar, spelled out. A "similar" list that will not
     * say what it matched on is indistinguishable from a random list, and the
     * owner could not tell which it was.
     */
    similarWhySharedTopics: (n: number) =>
      n === 1 ? "1 shared topic" : `${n} shared topics`,
    similarWhySharedPeople: (n: number) =>
      n === 1 ? "1 shared guest" : `${n} shared guests`,
    similarWhySameChannel: "same channel",
    similarWhyPrefix: "Matched on",
    /**
     * 🚨 An INSTRUCTION, never a state. This read "Watched" while the episode
     * was unwatched - on a red filled button with a tick beside it - so the
     * one control that says whether you have seen something claimed you had.
     * Short on purpose: the long form pushed the last action off-screen on a
     * 390px bar, so the mobile bar takes this and the sidebar takes the long
     * one.
     */
    markWatched: "Mark watched",
    markWatchedLong: "Mark as watched",
    watchedCount: (n: number) => `Watched ${n}x`,
    logDate: "Log a date",
    favorite: "Favourite",
    unfavorite: "Unfavourite",
    watchedByYou: "Watched by you",
    watchCount: (n: number) => `${n}x`,
    watchLogEmpty:
      "No date logged yet. You can add past dates too, including rewatches.",
    removeWatch: (date: string) => `Remove ${date}`,
    yourScore: "Your score",
    noScoreYet: "-",
    notRatedNote: "not rated by you yet",
    firstRatingNote: "the first rating",
    deltaNote: (delta: string) => `${delta} against the public score`,
    changeRating: "Change",
    clearRating: "Clear",
    breakdownLabel: "Rating distribution",
    noViewData: "no view data",
    views: (formatted: string) => `${formatted} views`,
    openEpisode: "Open the episode",
    cellPosition: (year: number, index: number) => `${year} / episode ${index}`,
    provisionalNote: "Under 3 ratings, the number is not reliable yet.",
    commentsEmptyTitle: "No reviews yet",
    commentsEmptyBody: "Say what you thought. Spoilers get their own toggle.",
    commentsEmptyCta: "Write the first one",
    topicsEmptyTitle: "No topics yet",
    topicsEmptyBody:
      "Topics are shared across the whole site and collapse to one canonical name.",
    topicsEmptyCta: "Suggest a topic",
    allRatings: "See every rating",
    allRatingsHint: "Opens the channel's full ratings grid.",
    /** The moments section explains itself; an empty list otherwise says nothing. */
    momentsHowTo:
      "A moment is a few words about what happens, added by the community. Add a time and tapping it opens the video at that second - or leave the time out for a note about the whole episode.",
    yourScore2: "Yours",
    communityScore: "Community",
    /* --- Moments: adding (spec 14) --- */
    momentAdd: "Add a moment",
    momentTimeLabel: "At",
    momentTimePlaceholder: "1:30:29",
    momentWhatLabel: "What happens",
    momentWhatPlaceholder: "What happens here?",
    momentSave: "Add",
    momentCancel: "Cancel",
    momentDelete: "Delete",
    momentDeleteConfirm: "Delete it",
    momentEdit: "Edit",
    momentEditSave: "Save",
    momentEdited: "Moment updated",
    momentAdded: "Moment added",
    momentDeleted: "Moment deleted",
    momentSignedOut: "Sign in to add a moment",
    momentTimeMalformed: "Use a time like 1:30:29",
    momentTimeOverSixty: "Minutes and seconds must be under 60",
    momentTimeTooLong: "Use at most hours:minutes:seconds",
    momentTimePastEnd: "That is past the end of this episode",
    /* --- Moments: sections and the optional time (2026-08-16) --- */
    momentTimeOptional: "optional",
    momentTimeHint:
      "Type digits only - 13029 becomes 1:30:29. Leave it blank for a note about the whole episode.",
    momentsYours: "Your moments",
    momentsOthers: "From everyone else",
    momentNote: "Note",
    momentNoteHint: "About the whole episode",
    /** Sits above the tick bar so the bar is readable as a timeline, not decor. */
    momentsTimeline: "Timeline",
    momentsShowAll: (n: number) => `Show all ${n}`,
    momentsShowFewer: "Show fewer",
    /* --- Cast: proposing (spec 14) --- */
    castAdd: "Add someone",
    castAddTitle: "Who else is in this episode?",
    castPick: "Choose a person",
    castCustom: "Not listed? Type a name",
    castCustomPlaceholder: "Their name",
    castRole: "Role",
    castSubmit: "Suggest",
    /** Names the whole submission, because a batch of one is still a batch. */
    castSubmitAll: (n: number) => (n > 1 ? `Suggest all ${n}` : "Suggest"),
    castAddRow: "Add another",
    castRowRemove: "Remove this line",
    castNeedsPerson: "Every line needs a person or a typed name.",
    castPending: "Awaiting review",
    castPendingNote:
      "Suggestions are checked by a moderator before they count towards search.",
    castProposed: "Suggested - thanks",
    castWithdraw: "Withdraw",
    castWithdrawConfirm: "Withdraw it",
    /* --- Cast: reviewing it where it was suggested (moderators) --- */
    castApprove: "Approve",
    castReject: "Reject",
    castApproveAs: "Approve as",
    castApproved: "Approved",
    castRejected: "Rejected",
    castApprovePickFirst: "Choose who this is first",
    castEmpty: "Nobody listed yet",
    castSignedOut: "Sign in to suggest someone",
  },

  /**
   * Our own person dropdown. Shared by the episode page and the review queue,
   * so it lives at the top level rather than inside either one.
   */
  picker: {
    choose: "Choose a person",
    search: "Search people",
    empty: "Nobody matches.",
    custom: "Not listed? Type a name",
    customNamed: (name: string) => `Suggest "${name}"`,
    create: (name: string) => `Add "${name}" as a new person`,
    capped: (n: number) => `Showing the first ${n}. Type above to reach anyone else.`,
  },

  manage: {
    title: "People",
    intro:
      "Personas are the canonical list. Members can only suggest a name; you decide which person it is.",
    addTitle: "Add a person",
    nameLabel: "Name",
    namePlaceholder: "Their name",
    bioLabel: "About",
    bioPlaceholder: "A line about them (optional)",
    avatarLabel: "Photo URL",
    avatarPlaceholder: "https://... (optional)",
    add: "Add",
    save: "Save",
    cancel: "Cancel",
    edit: "Edit",
    remove: "Remove",
    added: "Person added",
    saved: "Saved",
    removed: "Person removed",
    duplicate: "Someone with that name already exists",
    peopleEmpty: "No people yet. Add the regular cast first - members can only pick from this list.",
    appearances: (n: number) => `${n} episode${n === 1 ? "" : "s"}`,
    removeConfirm: (name: string) =>
      `Remove ${name}? They will be taken off every episode they are on.`,
    peopleSearch: "Search people",
    peopleMore: "Load more",
    peopleNoMatch: "Nobody matches.",
    queueTitle: "Suggestions to review",
    queueEmpty: "Nothing waiting.",
    queueProposedBy: "suggested by",
    /** One submission, not one row - see ProposalQueue for why they are grouped. */
    queueBatch: (n: number) => `${n} suggestion${n === 1 ? "" : "s"}`,
    queueApproveAll: "Approve all",
    queueApproveAllHint: "Every suggestion needs a person picked first.",
    historyTitle: "Recent decisions",
    historyEmpty: "Nothing decided yet.",
    historyApproved: "approved",
    historyRejected: "rejected",
    historyBy: (name: string) => `by ${name}`,
    reportsTitle: "Reports",
    reportsEmpty: "No reports waiting.",
    reportsShowAll: "Show handled reports too",
    reportsShowPending: "Show only what is waiting",
    reportsFrom: (name: string) => `from ${name}`,
    reportsNoteLabel: "Reply to the reporter",
    reportsResolve: "Mark fixed",
    reportsDismiss: "Close",
    reportsOpenTarget: "Open the episode",
    reportsResolved: "Report closed",
    reportsEmail: (email: string) => `reply to ${email}`,
    reportsGoodFaith: "Good-faith statement given",
    reportsRemove: "Also remove the reported content",
    reportsRemoveHint: "The author is shown what was removed and why on their profile.",
    reportsGroundLabel: "Ground",
    groundTerms: "Breaks the terms of use",
    groundIllegal: "Illegal content",
    queueTyped: "typed",
    queueApproveAs: "Approve as",
    queueApprove: "Approve",
    queueReject: "Reject",
    queueRejectNote: "Why (they will see this)",
    queuePickPerson: "Pick the person first",
    approved: "Approved",
    rejected: "Rejected",
    rolesTitle: "Roles",
    rolesIntro:
      "Moderators can curate people and review suggestions. Only an admin can grant roles.",
    rolesSearch: "Search by name or handle",
    roleMember: "Member",
    roleModerator: "Moderator",
    roleAdmin: "Admin",
    roleYou: "you",
    roleChanged: "Role updated",
    roleSelfBlocked:
      "You cannot change your own role - that is what stops the site being left with no admin.",
    rolesEmpty: "Nobody matches.",
    adminOnly: "This page is for moderators.",
    suspend: "Suspend",
    suspendConfirmAction: "Suspend them",
    restore: "Restore",
    suspended: "Suspended",
    suspendConfirm:
      "Suspend this account? They keep everything they have written - they just cannot sign in or post until you restore them.",
    suspendDone: "Account suspended",
    restoreDone: "Account restored",
    suspendSelfBlocked:
      "You cannot suspend your own account - it would sign you out with no way back in.",
  },

  report: {
    trigger: "Report a problem",
    title: "Report a problem",
    intro: "Tell us what is wrong. A moderator reads every report and replies here.",
    categoryLabel: "What is wrong?",
    catWrongParticipants: "Wrong people listed",
    catWrongInfo: "Wrong information",
    catNotAnEpisode: "This is not an episode",
    catBug: "Something is broken",
    catSuggestion: "A suggestion",
    catOther: "Something else",
    detailLabel: "Details",
    detailPlaceholder: "What did you see?",
    submit: "Send",
    cancel: "Cancel",
    sent: "Sent - thank you",
    duplicate: "You have already reported this",
    signedOut: "Sign in to report a problem",
    mineTitle: "Your reports",
    mineEmpty: "You have not reported anything yet.",
    statusPending: "Being looked at",
    statusResolved: "Fixed",
    statusDismissed: "Closed",
    aboutTheSite: "About the site",
    withdraw: "Withdraw",
    openTarget: "Open what this is about",
    withdrawn: "Report withdrawn",
    decidedBy: (name: string) => `answered by ${name}`,
    awaitingReply: "A moderator has not replied yet.",
    catIllegal: "Illegal content",
    catPrivacy: "My personal data or privacy",
    catHarassment: "Insult, harassment or defamation",
    itemTrigger: "Report",
    reportMoment: "Report this moment",
    reportComment: "Report this comment",
    aboutAuthor: "Report the account that posted it, not only this",
    linkLabel: "Link to the content",
    linkPlaceholder: "https://comedycommunity.club/e/...",
    linkRequired: "Paste the link to what you are reporting.",
    illegalHint: "Say why you think it is illegal, and which law if you know it.",
    goodFaith: "I believe in good faith that this notice is accurate and complete.",
    goodFaithRequired: "Tick the statement to send a notice about illegal content.",
    emailLabel: "Your email",
    emailHint: "Only moderators see it. We write back with the decision.",
    emailRequired: "Add your email so we can tell you what we decided.",
    nameLabel: "Your name (optional)",
    introSignedOut:
      "Tell us what is wrong. No account needed - a person reads every report and replies by email.",
    rulesLink: "How reports are handled",
  },

  rating: {
    sheetTitle: "Your score",
    save: "Save",
    remove: "Remove",
    compare: (publicScore: string, mine: number) =>
      `Public score ${publicScore} / yours ${mine}`,
    noPublicYet: "No public score yet.",
    pick: (n: number) => `Score ${n}`,
    saving: "Saving",
    savedToast: "Rating saved",
    removedToast: "Rating removed",
    failedToast: "The rating did not save, try again",
    retry: "Try again",
    confirmRemoveTitle: "Remove your rating?",
    confirmRemoveBody: "Your score is deleted and the episode goes back to unrated by you.",
    confirmRemoveCta: "Remove it",
    cancel: "Cancel",
  },

  watchLog: {
    sheetTitle: "When you watched it",
    sheetBody:
      "Every viewing is logged separately, including a rewatch months later.",
    quickToday: "Today",
    quickYesterday: "Yesterday",
    quickThisWeek: "This week",
    quickLastMonth: "Last month",
    pickDate: "PICK A DATE",
    recorded: (n: number) => `Logged viewings ${n}x`,
    done: "Done",
    savedToast: (date: string) => `Logged: ${date}`,
    removedToast: (date: string) => `Removed: ${date}`,
    duplicateToast: "Already logged for that date",
    futureToast: "You cannot log a future date",
    clearedToast: "Cleared from watched",
    favoriteToast: "Added to favourites",
    unfavoriteToast: "Removed from favourites",
    watchedToast: "Viewing logged",
    historyEmptyTitle: "Watch history is empty",
    historyEmptyBody:
      "Mark an episode as watched and rewatches will stack up here by date.",
    historyEmptyCta: "Browse the episodes",
    historyWatchedOn: (dates: string) => `Watched: ${dates}`,
    confirmClearTitle: "Remove from watched?",
    confirmClearBody: "Every logged date for this episode is deleted.",
    confirmClearCta: "Remove it",
    cancel: "Cancel",
    toggleOffHint: "Tap a logged date again to remove it.",
  },

  browse: {
    title: "Episodes",
    latestTitle: "Latest you watched",
    latestOpened: (when: string) => `Opened ${when}`,
    latestWatched: (when: string) => `Watched ${when}`,
    latestMyScore: (score: number) => `Your rating: ${score}`,
    showing: (shown: number, total: number) => `showing ${shown} of ${total}`,
    filters: "Filters",
    filtersWithCount: (n: number) => `Filters ${n}`,
    clear: "Clear",
    clearFilters: "Clear the filters",
    apply: (n: number) => `Show ${n} episodes`,
    loadMore: "Load more",
    loading: "Loading",
    emptyTitle: "Nothing matches the filters",
    emptyBody: (summary: string) => `Active: ${summary}.`,
    emptyFallbackSummary: "a few filters",
    removeFilter: (label: string) => `Remove the ${label} filter`,
    groupSort: "SORT",
    groupKind: "KIND",
    groupYear: "YEAR",
    groupChannel: "CHANNEL",
    groupPerson: "GUEST",
    chipYear: "year",
    chipKind: "kind",
    chipChannel: "channel",
    chipPerson: "with",
    sortNewest: "Newest",
    sortOldest: "Oldest",
    sortTop: "Top rated",
    sortLowest: "Lowest rated",
    sortMostRated: "Most rated",
    kindVideo: "Video",
    kindStream: "Stream",
    channelFilterLabel: (name: string) => `Filter by ${name}`,
    /** Joins the active filter names in the empty state: "kind and channel". */
    andJoiner: " and ",
  },

  profile: {
    memberBadge: "Member",
    statRatings: "ratings",
    statWatched: "watched",
    statFavorites: "favourites",
    histogramTitle: "How you rate",
    histogramNote: (average: string, delta: string) =>
      `Your average is ${average}, which is ${delta} above the site average.`,
    histogramNoteBelow: (average: string, delta: string) =>
      `Your average is ${average}, which is ${delta} below the site average.`,
    linkRatings: "My ratings",
    linkHistory: "Watch history",
    linkFavorites: "Favourites",
    linkTags: "My labels",
    linkMemberships: "My memberships",
    historyTitle: "Watch history",
    watchCalendarTitle: "Watch calendar",
    watchCalendarHint:
      "Days with a logged viewing are marked, with a count when there was more than one. Tap a day to see what you watched.",
    watchCalendarYearTotal: (n: number, year: number) =>
      n === 1 ? `1 viewing in ${year}` : `${n} viewings in ${year}`,
    watchCalendarEmpty:
      "Nothing logged yet. Mark an episode as watched and the day will light up here.",
    watchCalendarDayTitle: (date: string) => `Watched on ${date}`,
    watchCalendarDayCount: (n: number) => `${n} viewings`,
    ratingsEmptyTitle: "No ratings yet",
    ratingsEmptyBody:
      "You have not rated anything yet. Every episode page has a rate button.",
    ratingsEmptyCta: "Browse the episodes",
    tagsEmptyTitle: "No personal labels",
    tagsEmptyBody: "Your own labels for episodes. Nobody else sees them.",
    tagsEmptyCta: "How it works",
    privateTag: "Private label",
    /** Shown instead of a handle while the YouTube handle is unknown. */
    noHandle: "Add a handle",
    unnamed: "Unnamed",
    editProfile: "Edit profile",
    /**
     * Help and contact, on the profile because that is the one page every
     * signed-out AND signed-in visitor can reach from the mobile bottom bar -
     * the desktop footer does not exist below `md`.
     */
    helpTitle: "Help and contact",
    helpBody:
      "Something broken, or a question about the site? Write to me directly and I will answer.",
    helpEmail: "Email",
    /** Prefilled `mailto:` subject, so a message says where it came from. */
    helpEmailSubject: "Comedy Community",
    /** The accessible name of the avatar button that opens the editor. */
    changeIcon: "Change your profile picture",
    nameLabel: "Display name",
    handleLabel: "Handle",
    handleHint: "Letters, digits and . _ - Between 3 and 30 characters.",
    nameHint: "Shown publicly next to your moments and comments. A nickname is fine.",
    publicAs: (name: string) => `Posted publicly as ${name}.`,
    publicAsChange: "Change it on your profile",
    dataTitle: "Your data",
    dataBody:
      "Download everything stored about your account, or delete the account for good.",
    exportData: "Download my data",
    exportStarted: "Download started",
    deleteAccount: "Delete my account",
    deleteConfirm:
      "Delete your account? Ratings, history, favourites, labels, comments and memberships are deleted for good. Moments and topic labels you added stay on the site without your name.",
    deleteConfirmAction: "Delete for good",
    deleted: "Your account is deleted",
    deletedPartly:
      "Your data here is deleted. The sign-in account could not be removed right now - write to us and we will finish it.",
    decisionsTitle: "Moderation decisions",
    decisionHideComment: "Your comment was hidden",
    decisionRemoveMoment: "Your moment was removed",
    decisionRemoveLabel: "A topic label you added was removed",
    decisionSuspend: "Your account was suspended",
    decisionGroundTerms: "Ground: it breaks the terms of use.",
    decisionGroundIllegal: "Ground: it was found to be illegal content.",
    decisionByPerson: "Decided by a person, not by an automatic system.",
    decisionContest: (email: string) =>
      `Disagree? Write to ${email} within six months and a person will look at it again.`,
    blockedTitle: "We could not open your account",
    blockedBody: (email: string) =>
      `If your account was suspended, write to ${email} to learn why or to contest it. Otherwise sign out and sign in again.`,
    save: "Save",
    cancel: "Cancel",
    savedToast: "Profile saved",
    handleTakenToast: "That handle is already taken",
    iconLabel: "Profile icon",
    iconHint: "Unlocked by how long you have been a member of each channel.",
    /** Only reachable if the catalogue is empty - a failed fetch looks the same as a void. */
    iconsComingSoon:
      "Profile icons are on the way. They unlock with the months you have on each channel.",
    /** Heading for the icons that need no membership at all. */
    iconEveryone: "Everyone",
    /**
     * 🚨 Months are COMPLETED months, so 0 is a real tier - "new member", the
     * first rung of every ladder - and must never render as "0 months".
     */
    iconTier: (months: number) => {
      if (months === 0) return "New member";
      if (months < 12) return months === 1 ? "1 month" : `${months} months`;
      const years = Math.floor(months / 12);
      const rest = months % 12;
      const yearPart = years === 1 ? "1 year" : `${years} years`;
      if (rest === 0) return yearPart;
      return `${yearPart} ${rest === 1 ? "1 month" : `${rest} months`}`;
    },
    iconLocked: (tier: string, months: number) =>
      months === 0
        ? `${tier} - join this channel to unlock`
        : `${tier} - unlocks at ${months === 1 ? "1 month" : `${months} months`}`,
  },

  /**
   * 🚨 A membership here is a CLAIM the user makes about themselves, and the
   * copy has to keep that separate from verification. Adding one earns the
   * badge and the profile icons; only an admin-verified membership makes a
   * rating count toward a channel's Elite score. Wording that blurs the two
   * would quietly promise people a vote they do not have.
   */
  memberships: {
    title: "My memberships",
    intro:
      "Add a membership for each channel you support. Your month count updates by itself on every renewal, so you only enter it once.",
    emptyTitle: "No memberships yet",
    emptyBody:
      "Add the channels you are a member of to show your badge and unlock profile icons.",
    add: "Add membership",
    addTitle: "Add membership",
    editTitle: "Edit membership",
    edit: "Edit",
    remove: "Remove",
    verified: "Verified by a moderator",
    channelLabel: "Channel",
    channelLocked: "To move a membership to another channel, remove it and add it again.",
    monthsLabel: "Months so far",
    monthsPlaceholder: "5",
    monthsHint: "The number on your membership badge right now. Just joined? Enter 0.",
    renewalLabel: "Renews on day",
    renewalPlaceholder: "6",
    renewalHint: "The day of the month you get charged. Between 1 and 31.",
    /**
     * The consequence of the two numbers, before saving. It is the one place a
     * typo is catchable: "71 from the 6th" is obviously wrong to someone who
     * meant 17, in a way that "17" sitting in a box is not.
     */
    preview: (months: number, next: number, day: number) =>
      months === 0
        ? `You are a new member now, and 1 month from the ${ordinal(day)} of next month.`
        : `You have ${months === 1 ? "1 month" : `${months} months`} now, and ${next} from the ${ordinal(day)} of next month.`,
    monthsAndRenewal: (months: number, renews: string) =>
      `${months === 1 ? "1 month" : `${months} months`} - renews ${renews}`,
    needsDetails: "Add your month count",
    savedToast: "Membership saved",
    removedToast: "Membership removed",
  },

  leaderboard: {
    title: "Leaderboard",
    kindTop: "Highest",
    kindElite: "Elite",
    kindMostRated: "Most rated",
    rank: (n: number) => `${n}`,
    ratings: (n: number) => `${n} ratings`,
    empty: "Not enough ratings for a leaderboard yet.",
  },

  status: {
    title: "Status",
    healthy: "Everything works",
    degraded: "Degraded",
    unreachable: "The API is not responding",
    checkedAt: (relative: string) => relative,
    dependencyOk: "ok",
    dependencyDown: "not responding",
    database: "Database",
    redis: "Redis",
    recheck: "Check again",
    rechecking: "Checking",
    recheckSucceeded: "The API responds.",
    recheckDegraded: "The API responded, but a dependency is down.",
    recheckFailed: "The API is not responding.",
    unreachableHint:
      "Start the API with `uv run python manage.py runserver` in apps/api and check again.",
    redisDegradedToast: "Redis is down, everything else works",
  },

  notFound: {
    code: "404",
    title: "No such page",
    body: "If you followed an old link, search will probably find the episode.",
    searchCta: "Search for an episode",
    backHome: "Back to the start",
    browseEpisodes: "Browse the episodes",
  },

  auth: {
    signInTitle: "Sign in to rate",
    signInBody:
      "Ratings, viewings and favourites are saved to your profile. Signing in takes a second.",
    signIn: "Sign in",
    signOut: "Sign out",
    later: "Later",
    signedOutToast: "Sign in to save this",
  },

  legal: {
    privacy: "Privacy policy",
    terms: "Terms of use",
    column: "LEGAL",
    updated: (date: string) => `Last updated: ${date}`,
    contents: "Contents",
    unofficial:
      "Unofficial fan index. Not affiliated with YouTube or with the channels listed. Videos, names and images belong to their owners.",
    signInPrefix: "By signing in you accept the",
    and: "and the",
    signInSuffix: ". Your display name and what you post are public. For ages 16 and up.",
  },

  install: {
    title: "Add as an app",
    body: "The site installs straight from the browser - an icon on your home screen and full-screen launch, with no app store.",
    androidTitle: "Android (Chrome)",
    androidSteps: [
      "Open the three-dot menu at the top right",
      'Choose "Add to Home screen"',
      'Confirm with "Install"',
    ] as readonly string[],
    iosTitle: "iPhone and iPad (Safari)",
    iosSteps: [
      "Tap the share button - the square with an upward arrow, in the middle of the bottom bar",
      'Scroll the list and choose "Add to Home Screen"',
      'Confirm with "Add" at the top right',
    ] as readonly string[],
    desktopTitle: "Desktop (Chrome and Edge)",
    desktopSteps: [
      "Click the install icon at the right-hand end of the address bar",
      'Confirm with "Install"',
    ] as readonly string[],
  },

  errors: {
    generic: "Something went wrong. Try again.",
    network: "The API is not responding. Check that it is running.",
    timeout: "The API took too long.",
    notFound: "We could not find what you are looking for.",
    unauthorized: "You need to sign in to do that.",
    forbidden: "You do not have permission for that.",
    rateLimited: "Too many requests. Slow down a little.",
    server: "The API returned an error.",
    parse: "The API returned a response we cannot read.",
    // 🚨 Deliberately NOT `unauthorized`. That one answers a 401 the server
    // sent; this one answers a write we refused to send, and the difference
    // the member needs is the second sentence: nothing was thrown away.
    signedOut: "You are signed out. Sign in and save again - your text is kept.",
  },

  common: {
    loading: "Loading",
    retry: "Try again",
    dismiss: "Dismiss",
    unknown: "No data",
    close: "Close",
    back: "Back",
    open: "Open",
    more: "more",
    cancel: "Cancel",
    separator: ".",
    // Shown when a composer reopens with text it kept through a failed save,
    // a reload or a closed tab. Said out loud so the restored text does not
    // read as the site having submitted something on the member's behalf.
    draftRestored: "We kept what you had typed.",
    draftDiscard: "Discard it",
    months: MONTHS_EN,
    weekdaysShort: WEEKDAYS_EN,
    prevMonth: "Previous month",
    daysAgo: (days: number) => {
      if (days === 0) return "today";
      if (days === 1) return "yesterday";
      if (days < 7) return `${days} days ago`;
      const [count, unit] =
        days < 30
          ? [Math.round(days / 7), "week"]
          : days < 365
            ? [Math.round(days / 30), "month"]
            : [Math.round(days / 365), "year"];
      return count === 1 ? `a ${unit} ago` : `${count} ${unit}s ago`;
    },
    nextMonth: "Next month",
  },
};

/** The shape every dictionary must satisfy. */
export type Copy = typeof en;

// ---------------------------------------------------------------------------
// Bulgarian
// ---------------------------------------------------------------------------

const bg: Copy = {
  app: {
    name: "Comedy Club Community",
    shortName: "Comedy Club",
    tagline: "Всеки епизод. Всеки момент. Намираем.",
    description:
      "Общностен индекс на български подкаст епизоди. Търси по теми, моменти и гости, оценявай и си води списък какво си гледал.",
  },

  nav: {
    homeLink: "Начало",
    home: "Начало",
    channels: "Канали",
    episodes: "Епизоди",
    search: "Търсене",
    profile: "Профил",
    leaderboard: "Класация",
    status: "Състояние",
    notFound: "404",
    openSearch: "Отвори търсенето",
    primaryNav: "Основна навигация",
    sectionNav: "Раздели",
    toggleTheme: "Смени темата",
    toLight: "Светла тема",
    toDark: "Тъмна тема",
    signIn: "Влез",
    signOut: "Излез",
    columnBrowse: "BROWSE",
    columnSite: "SITE",
    footerBlurb:
      "Общностен индекс на български подкаст епизоди. Видеата остават в YouTube.",
    settings: "Настройки",
    openSettings: "Отвори настройките",
  },

  settings: {
    title: "Настройки",
    description: "Запазва се на това устройство.",
    appearance: "Изглед",
    appearanceHint: "Тъмната тема е по подразбиране.",
    themeDark: "Тъмна",
    themeLight: "Светла",
    language: "Език",
    languageHint:
      "Само интерфейсът. Заглавията, темите и транскриптите остават на български.",
    languageEn: "English",
    languageBg: "Български",
    done: "Готово",
  },

  home: {
    seeAll: "всички",
  },

  search: {
    trigger: "Търси момент, тема или реплика",
    title: "Търси нещо, което се е случило",
    subtitle:
      "Не само заглавия. Търсенето минава през теми, моменти, гости и това, което наистина е казано в епизода.",
    suggestions: "ПРЕДЛОЖЕНИЯ",
    recent: "СКОРОШНИ",
    recentEpisodes: "ПОСЛЕДНО ОТВАРЯНИ",
    inputLabel: "Търсене в епизодите",
    submit: "Търси",
    close: "Затвори",
    clear: "Изчисти",
    resultsFor: (query: string) => `Резултати за „${query}“`,
    summaryLabelled: (n: number) =>
      n === 1
        ? "1 епизод съвпада по заглавие, тема или гост"
        : `${n} епизода съвпадат по заглавие, тема или гост`,
    summaryLabelledSplit: (full: number, partial: number) =>
      `${full === 1 ? "1 епизод съвпада" : `${full} епизода съвпадат`} с всички твои думи, още ${partial} съвпадат с част от тях`,
    summarySpoken: (episodes: number, segments: number) =>
      `Казано в ${episodes === 1 ? "1 епизод" : `${episodes} епизода`} (${
        segments === 1 ? "1 реплика" : `${segments} реплики`
      })`,
    zeroTitle: "Нищо не съвпада",
    zeroBody:
      "Правописните грешки вече се прощават, така че думата най-вероятно още не е отбелязана.",
    zeroCta: "Разгледай всички епизоди",
    promptTitle: "Търси нещо, което се е случило",
    reasonTopic: "ТЕМА",
    reasonMoment: "МОМЕНТ",
    reasonMomentAt: (timestamp: string) => timestamp,
    reasonTopicVotes: (votes: number) => ` / ${votes} гласа`,
    examples: [
      "счупен хладилник",
      "баница",
      "историята с колата",
      "квантова физика",
    ] as readonly string[],
    backendNote: (backend: string) => `via ${backend}`,

    inTitleHeading: "В заглавието",
    inTitleSubtitle: "Думите се срещат в самото заглавие на епизода.",
    elsewhereHeading: "Навсякъде другаде",
    elsewhereSubtitle:
      "Съвпадение по тема, момент, гост или канал, а не по заглавие.",
    partialHeading: "Частични съвпадения",
    partialSubtitle:
      "Тези съвпадат с част от думите ти, но не с всички - възможно е да са по-малко подходящи.",
    scopeNote:
      "Търсенето минава през заглавия, теми, моменти и гости - и през казаното в повечето епизоди, макар и не във всички.",

    reasonSaidAt: "КАЗАНО В",
    spokenHeading: "Казано в епизода",
    spokenSubtitle:
      "Тези епизоди не споменават думата в заглавие или тема - но тя се чува в записа.",
    spokenMore: (n: number) => `+ още ${n}`,
    spokenLoadMore: "Още съвпадения в записа",
    spokenPartial:
      "Търсенето в записа покрива около една трета от епизодите, така че липсващ епизод не е изключен.",
    spokenPending: "Все още търсим в изговореното в епизодите...",
    spokenUnavailable:
      "Търсенето в записа не е достъпно в момента. Показани са само съвпадения по заглавие, тема и момент.",
  },

  channels: {
    title: "Канали",
    subtitle: (channels: number, episodes: number, rated: number) =>
      `${channels === 1 ? "1 канал" : `${channels} канала`}, ${episodes} епизода, ${rated} оценени.`,
    channelCount: (n: number) => (n === 1 ? "1 канал" : `${n} канала`),
    viewGrid: "Виж решетката",
    handleAndCount: (handle: string, episodes: number) =>
      `${handle} / ${episodes} епизода`,
    episodeCount: (n: number) => (n === 1 ? "1 епизод" : `${n} епизода`),
    subscribers: (formatted: string) => `${formatted} абонати`,
    empty: "Още няма индексиран канал.",
    sparklineYear: (year: number) => `Година ${year}`,
  },

  channel: {
    gridTitle: "Решетка на оценките",
    hintMobile: "Редовете са епизоди, колоните са години.",
    hintFlow: "Всички епизоди, групирани по година, от най-стария.",
    publicScore: "Public",
    eliteScore: "Elite",
    scoreModeLabel: "Вид оценка",
    statAverage: "средна оценка",
    statAverageElite: "elite средно",
    statRated: "оценени",
    statBest: "най-добър",
    statBestYear: "най-добра година",
    statRatings: "дадени оценки",
    ratedOf: (rated: number, total: number) => `${rated}/${total}`,
    seasonAverage: (average: string) => `avg ${average}`,
    recent: "Скорошни епизоди",
    gridLabel: (channel: string) => `Решетка на оценките за ${channel}`,
    episodeColumn: "Епизод",
    cellLabel: (title: string, score: string) => `${title}, оценка ${score}`,
    empty: "Този канал още няма епизоди с дата, така че няма какво да се покаже.",
    legendToggle: "Легенда",
    legendHide: "Скрий легендата",
  },

  band: {
    ...BANDS,
    unrated: "Без оценка",
    provisional: "Малко оценки",
    membersOnly: "Само за членове",
    stream: "Стрийм",
  },

  episode: {
    number: (n: number) => `Епизод ${n}`,
    scoreLabel: "ОЦЕНКА",
    outOfTen: "/10",
    rate: "Оцени",
    yourRating: (score: number) => `Твоята ${score}`,
    ratings: (n: number) => `${n} оценки`,
    noRatings: "още няма оценки",
    noRatingsShort: "без оценки",
    elite: "Elite",
    membersOnly: "Само за членове",
    stream: "Стрийм",
    playOnYouTube: "Гледай в YouTube",
    watchOnYouTube: "Гледай в YouTube",
    descriptionMore: "още",
    descriptionLess: "по-малко",
    descriptionToggle: "Описание",
    topics: "Теми",
    topicsAutoNote:
      "Етикетите с искра са предложени автоматично. Членовете могат да ги добавят и поправят.",
    topicAuto: "Предложен автоматично",
    cast: "Участници",
    role: (key: string): string =>
      ({
        regular: "редовен",
        guest: "гост",
        offcamera: "зад кадър",
      })[key] ?? "редовен",
    moments: "Моменти",
    momentsEmptyTitle: "Още нищо не е отбелязано",
    momentsEmptyBody:
      "Час плюс няколко думи. Това прави епизода намираем по-късно.",
    momentsEmptyCta: "Добави първия момент",
    community: "Оценки от общността",
    writeReview: "Напиши мнение",
    spoilerNotice: "Съдържа спойлери",
    spoilerReveal: "Покажи",
    spoilerHide: "Скрий пак",
    similar: "Подобни епизоди",
    similarByTopic: "по тема и участници",
    similarSameChannel: "от същия канал",
    similarTagTopic: (topic: string) => `тема: ${topic}`,
    similarTagGuest: (name: string) => `с ${name}`,
    similarWhySharedTopics: (n: number) =>
      n === 1 ? "1 обща тема" : `${n} общи теми`,
    similarWhySharedPeople: (n: number) =>
      n === 1 ? "1 общ гост" : `${n} общи гости`,
    similarWhySameChannel: "същия канал",
    similarWhyPrefix: "Съвпада по",
    markWatched: "Отбележи",
    markWatchedLong: "Отбележи като гледано",
    watchedCount: (n: number) => `Гледано ${n}x`,
    logDate: "Запиши дата",
    favorite: "Любими",
    unfavorite: "Махни от любими",
    watchedByYou: "Гледано от теб",
    watchCount: (n: number) => `${n}x`,
    watchLogEmpty:
      "Още нямаш записана дата. Може да добавиш и минали дати, включително за преслушвания.",
    removeWatch: (date: string) => `Премахни ${date}`,
    yourScore: "Твоята оценка",
    noScoreYet: "-",
    notRatedNote: "още не си оценил",
    firstRatingNote: "първата оценка",
    deltaNote: (delta: string) => `${delta} спрямо публичната`,
    changeRating: "Промени",
    clearRating: "Изчисти",
    breakdownLabel: "Разпределение на оценките",
    noViewData: "без данни за гледания",
    views: (formatted: string) => `${formatted} гледания`,
    openEpisode: "Отвори епизода",
    cellPosition: (year: number, index: number) => `${year} / епизод ${index}`,
    provisionalNote: "Под 3 оценки, числото още не е надеждно.",
    commentsEmptyTitle: "Още няма мнения",
    commentsEmptyBody:
      "Кажи какво мислиш. Спойлерите си имат отделен превключвател.",
    commentsEmptyCta: "Напиши първото",
    topicsEmptyTitle: "Още няма теми",
    topicsEmptyBody:
      "Темите са общи за целия сайт и се свеждат до едно канонично име.",
    topicsEmptyCta: "Предложи тема",
    allRatings: "Виж всички оценки",
    allRatingsHint: "Отваря пълната решетка на оценките за канала.",
    momentsHowTo:
      "Моментът е няколко думи за това какво се случва, добавени от общността. Добави час и натискането отваря видеото на тази секунда - или остави часа празен за бележка за целия епизод.",
    yourScore2: "Твоята",
    communityScore: "Общността",
    /* --- Moments: adding (spec 14) --- */
    momentAdd: "Добави момент",
    momentTimeLabel: "В",
    momentTimePlaceholder: "1:30:29",
    momentWhatLabel: "Какво се случва",
    momentWhatPlaceholder: "Какво се случва тук?",
    momentSave: "Добави",
    momentCancel: "Откажи",
    momentDelete: "Изтрий",
    momentDeleteConfirm: "Изтрий го",
    momentEdit: "Редактирай",
    momentEditSave: "Запази",
    momentEdited: "Моментът е обновен",
    momentAdded: "Моментът е добавен",
    momentDeleted: "Моментът е изтрит",
    momentSignedOut: "Влез, за да добавиш момент",
    momentTimeMalformed: "Използвай формат като 1:30:29",
    momentTimeOverSixty: "Минутите и секундите трябва да са под 60",
    momentTimeTooLong: "Най-много часове:минути:секунди",
    momentTimePastEnd: "Това е след края на епизода",
    /* --- Moments: sections and the optional time (2026-08-16) --- */
    momentTimeOptional: "по избор",
    momentTimeHint:
      "Пиши само цифри - 13029 става 1:30:29. Остави празно за бележка за целия епизод.",
    momentsYours: "Твоите моменти",
    momentsOthers: "От всички останали",
    momentNote: "Бележка",
    momentNoteHint: "За целия епизод",
    momentsTimeline: "Времева линия",
    momentsShowAll: (n: number) => `Покажи всички ${n}`,
    momentsShowFewer: "Покажи по-малко",
    /* --- Cast: proposing (spec 14) --- */
    castAdd: "Добави човек",
    castAddTitle: "Кой друг е в този епизод?",
    castPick: "Избери човек",
    castCustom: "Няма го? Напиши име",
    castCustomPlaceholder: "Името му",
    castRole: "Роля",
    castSubmit: "Предложи",
    castSubmitAll: (n: number) => (n > 1 ? `Предложи всички ${n}` : "Предложи"),
    castAddRow: "Добави още един",
    castRowRemove: "Премахни реда",
    castNeedsPerson: "На всеки ред трябва човек или написано име.",
    castPending: "Чака преглед",
    castPendingNote:
      "Предложенията се проверяват от модератор, преди да влязат в търсенето.",
    castProposed: "Предложено - благодарим",
    castWithdraw: "Оттегли",
    castWithdrawConfirm: "Оттегли го",
    /* --- Участници: преглед на място (модератори) --- */
    castApprove: "Одобри",
    castReject: "Откажи",
    castApproveAs: "Одобри като",
    castApproved: "Одобрено",
    castRejected: "Отказано",
    castApprovePickFirst: "Първо избери кой е това",
    castEmpty: "Още никой не е отбелязан",
    castSignedOut: "Влез, за да предложиш човек",
  },

  picker: {
    choose: "Избери човек",
    search: "Търси хора",
    empty: "Няма съвпадение.",
    custom: "Няма го? Напиши име",
    customNamed: (name: string) => `Предложи "${name}"`,
    create: (name: string) => `Добави "${name}" като нов човек`,
    capped: (n: number) =>
      `Показани са първите ${n}. Пиши горе, за да стигнеш до друг.`,
  },

  manage: {
    title: "Хора",
    intro:
      "Персоните са каноничният списък. Хората могат само да предложат име; ти решаваш кой е човекът.",
    addTitle: "Добави човек",
    nameLabel: "Име",
    namePlaceholder: "Името му",
    bioLabel: "За него",
    bioPlaceholder: "Един ред за него (по избор)",
    avatarLabel: "URL на снимка",
    avatarPlaceholder: "https://... (по избор)",
    add: "Добави",
    save: "Запази",
    cancel: "Откажи",
    edit: "Редактирай",
    remove: "Премахни",
    added: "Човекът е добавен",
    saved: "Запазено",
    removed: "Човекът е премахнат",
    duplicate: "Вече има човек с това име",
    peopleEmpty:
      "Още няма хора. Добави основния състав първо - другите могат да избират само от този списък.",
    appearances: (n: number) => `${n} епизод${n === 1 ? "" : "а"}`,
    removeConfirm: (name: string) =>
      `Да премахна ли ${name}? Ще отпадне от всички епизоди, в които е.`,
    peopleSearch: "Търси хора",
    peopleMore: "Зареди още",
    peopleNoMatch: "Няма съвпадения.",
    queueTitle: "Предложения за преглед",
    queueEmpty: "Няма нищо за преглед.",
    queueProposedBy: "предложено от",
    queueBatch: (n: number) => `${n} предложени${n === 1 ? "е" : "я"}`,
    queueApproveAll: "Одобри всички",
    queueApproveAllHint: "За всяко предложение трябва да е избран човек.",
    historyTitle: "Последни решения",
    historyEmpty: "Още няма решения.",
    historyApproved: "одобрено",
    historyRejected: "отказано",
    historyBy: (name: string) => `от ${name}`,
    reportsTitle: "Сигнали",
    reportsEmpty: "Няма чакащи сигнали.",
    reportsShowAll: "Покажи и обработените",
    reportsShowPending: "Покажи само чакащите",
    reportsFrom: (name: string) => `от ${name}`,
    reportsNoteLabel: "Отговор към подателя",
    reportsResolve: "Отбележи като поправено",
    reportsDismiss: "Затвори",
    reportsOpenTarget: "Отвори епизода",
    reportsResolved: "Сигналът е затворен",
    reportsEmail: (email: string) => `отговор на ${email}`,
    reportsGoodFaith: "Дадена е декларация за добросъвестност",
    reportsRemove: "Премахни и докладваното съдържание",
    reportsRemoveHint: "Авторът вижда в профила си какво е премахнато и защо.",
    reportsGroundLabel: "Основание",
    groundTerms: "Нарушава условията за ползване",
    groundIllegal: "Незаконно съдържание",
    queueTyped: "написано",
    queueApproveAs: "Одобри като",
    queueApprove: "Одобри",
    queueReject: "Откажи",
    queueRejectNote: "Защо (човекът ще го види)",
    queuePickPerson: "Първо избери човек",
    approved: "Одобрено",
    rejected: "Отказано",
    rolesTitle: "Роли",
    rolesIntro:
      "Модераторите могат да управляват хората и да преглеждат предложения. Само админ раздава роли.",
    rolesSearch: "Търси по име или handle",
    roleMember: "Потребител",
    roleModerator: "Модератор",
    roleAdmin: "Админ",
    roleYou: "ти",
    roleChanged: "Ролята е обновена",
    roleSelfBlocked:
      "Не можеш да смениш собствената си роля - това пази сайта да не остане без админ.",
    rolesEmpty: "Няма съвпадения.",
    adminOnly: "Тази страница е за модератори.",
    suspend: "Блокирай",
    suspendConfirmAction: "Блокирай го",
    restore: "Възстанови",
    suspended: "Блокиран",
    suspendConfirm:
      "Да блокираме ли този профил? Всичко написано остава - просто няма да може да влиза или да пише, докато не го възстановиш.",
    suspendDone: "Профилът е блокиран",
    restoreDone: "Профилът е възстановен",
    suspendSelfBlocked:
      "Не можеш да блокираш собствения си профил - това би те изхвърлило без връщане назад.",
  },

  report: {
    trigger: "Съобщи за проблем",
    title: "Съобщи за проблем",
    intro: "Кажи ни какво не е наред. Модератор чете всеки сигнал и отговаря тук.",
    categoryLabel: "Какъв е проблемът?",
    catWrongParticipants: "Грешни хора в списъка",
    catWrongInfo: "Грешна информация",
    catNotAnEpisode: "Това не е епизод",
    catBug: "Нещо не работи",
    catSuggestion: "Предложение",
    catOther: "Друго",
    detailLabel: "Подробности",
    detailPlaceholder: "Какво видя?",
    submit: "Изпрати",
    cancel: "Откажи",
    sent: "Изпратено - благодарим",
    duplicate: "Вече си съобщил за това",
    signedOut: "Влез, за да съобщиш за проблем",
    mineTitle: "Твоите сигнали",
    mineEmpty: "Още не си съобщавал за нищо.",
    statusPending: "Разглежда се",
    statusResolved: "Поправено",
    statusDismissed: "Затворено",
    aboutTheSite: "За сайта",
    withdraw: "Оттегли",
    openTarget: "Отвори за какво се отнася",
    withdrawn: "Сигналът е оттеглен",
    decidedBy: (name: string) => `отговорено от ${name}`,
    awaitingReply: "Още няма отговор от модератор.",
    catIllegal: "Незаконно съдържание",
    catPrivacy: "Личните ми данни или поверителност",
    catHarassment: "Обида, тормоз или клевета",
    itemTrigger: "Сигнал",
    reportMoment: "Сигнал за този момент",
    reportComment: "Сигнал за този коментар",
    aboutAuthor: "Сигнал за профила, който го е публикувал, не само за това",
    linkLabel: "Връзка към съдържанието",
    linkPlaceholder: "https://comedycommunity.club/e/...",
    linkRequired: "Постави връзката към това, за което подаваш сигнал.",
    illegalHint: "Кажи защо смяташ, че е незаконно, и кой закон, ако знаеш.",
    goodFaith: "Добросъвестно смятам, че това уведомление е точно и пълно.",
    goodFaithRequired: "Отбележи декларацията, за да изпратиш уведомление за незаконно съдържание.",
    emailLabel: "Твоят имейл",
    emailHint: "Виждат го само модераторите. Пишем ти с решението.",
    emailRequired: "Добави имейл, за да ти кажем какво сме решили.",
    nameLabel: "Твоето име (по желание)",
    introSignedOut:
      "Кажи ни какво не е наред. Не е нужен профил - човек чете всеки сигнал и отговаря по имейл.",
    rulesLink: "Как се обработват сигналите",
  },

  rating: {
    sheetTitle: "Твоята оценка",
    save: "Запази",
    remove: "Премахни",
    compare: (publicScore: string, mine: number) =>
      `Публична оценка ${publicScore} / твоята ${mine}`,
    noPublicYet: "Няма публична оценка все още.",
    pick: (n: number) => `Оценка ${n}`,
    saving: "Запазва се",
    savedToast: "Оценката е запазена",
    removedToast: "Оценката е премахната",
    failedToast: "Оценката не се запази, опитай пак",
    retry: "Опитай пак",
    confirmRemoveTitle: "Да премахнем ли оценката?",
    confirmRemoveBody: "Оценката ти се изтрива и епизодът остава без твоя оценка.",
    confirmRemoveCta: "Премахни",
    cancel: "Отказ",
  },

  watchLog: {
    sheetTitle: "Кога го гледа",
    sheetBody:
      "Всяко гледане се записва отделно, включително преслушвания месеци по-късно.",
    quickToday: "Днес",
    quickYesterday: "Вчера",
    quickThisWeek: "Тази седмица",
    quickLastMonth: "Миналия месец",
    pickDate: "ИЗБЕРИ ДАТА",
    recorded: (n: number) => `Записани гледания ${n}x`,
    done: "Готово",
    savedToast: (date: string) => `Записано: ${date}`,
    removedToast: (date: string) => `Премахнато: ${date}`,
    duplicateToast: "Вече е записано за тази дата",
    futureToast: "Не може да запишеш бъдеща дата",
    clearedToast: "Изчистено от гледаните",
    favoriteToast: "Добавено в любими",
    unfavoriteToast: "Махнато от любими",
    watchedToast: "Гледането е записано",
    historyEmptyTitle: "История на гледане е празна",
    historyEmptyBody:
      "Отбележи епизод като гледан и преслушванията ще се трупат тук по дати.",
    historyEmptyCta: "Разгледай епизодите",
    historyWatchedOn: (dates: string) => `Гледано: ${dates}`,
    confirmClearTitle: "Да го махнем ли от гледаните?",
    confirmClearBody: "Всички записани дати за този епизод се изтриват.",
    confirmClearCta: "Премахни",
    cancel: "Отказ",
    toggleOffHint: "Натисни записана дата пак, за да я премахнеш.",
  },

  browse: {
    title: "Епизоди",
    latestTitle: "Последно гледани",
    latestOpened: (when: string) => `Отворен ${when}`,
    latestWatched: (when: string) => `Гледан ${when}`,
    latestMyScore: (score: number) => `Твоята оценка: ${score}`,
    showing: (shown: number, total: number) => `показани ${shown} от ${total}`,
    filters: "Филтри",
    filtersWithCount: (n: number) => `Филтри ${n}`,
    clear: "Изчисти",
    clearFilters: "Изчисти филтрите",
    apply: (n: number) => `Покажи ${n} епизода`,
    loadMore: "Зареди още",
    loading: "Зарежда се",
    emptyTitle: "Нищо не съвпада с филтрите",
    emptyBody: (summary: string) => `Активни са ${summary}.`,
    emptyFallbackSummary: "няколко филтъра",
    removeFilter: (label: string) => `Премахни филтъра ${label}`,
    groupSort: "ПОДРЕДБА",
    groupKind: "ВИД",
    groupYear: "ГОДИНА",
    groupChannel: "КАНАЛ",
    groupPerson: "УЧАСТНИК",
    chipYear: "година",
    chipKind: "вид",
    chipChannel: "канал",
    chipPerson: "с",
    sortNewest: "Най-нови",
    sortOldest: "Най-стари",
    sortTop: "Най-високо оценени",
    sortLowest: "Най-ниско оценени",
    sortMostRated: "Най-много оценки",
    kindVideo: "Видео",
    kindStream: "Стрийм",
    channelFilterLabel: (name: string) => `Филтрирай по ${name}`,
    andJoiner: " и ",
  },

  profile: {
    memberBadge: "Member",
    statRatings: "оценки",
    statWatched: "изгледани",
    statFavorites: "любими",
    histogramTitle: "Как оценяваш",
    histogramNote: (average: string, delta: string) =>
      `Средна твоя оценка ${average}, което е ${delta} над средното за сайта.`,
    histogramNoteBelow: (average: string, delta: string) =>
      `Средна твоя оценка ${average}, което е ${delta} под средното за сайта.`,
    linkRatings: "Моите оценки",
    linkHistory: "История на гледане",
    linkFavorites: "Любими",
    linkTags: "Моите етикети",
    linkMemberships: "Моите членства",
    historyTitle: "История на гледане",
    watchCalendarTitle: "Календар на гледанията",
    watchCalendarHint:
      "Дните със записано гледане са отбелязани, с брой, когато са повече от едно. Натисни ден, за да видиш какво си гледал.",
    watchCalendarYearTotal: (n: number, year: number) =>
      n === 1 ? `1 гледане през ${year}` : `${n} гледания през ${year}`,
    watchCalendarEmpty:
      "Още нищо не е записано. Отбележи епизод като гледан и денят ще светне тук.",
    watchCalendarDayTitle: (date: string) => `Гледано на ${date}`,
    watchCalendarDayCount: (n: number) => `${n} гледания`,
    ratingsEmptyTitle: "Още няма оценки",
    ratingsEmptyBody:
      "Още не си оценил нищо. Всяка страница на епизод има бутон за оценка.",
    ratingsEmptyCta: "Разгледай епизодите",
    tagsEmptyTitle: "Няма лични етикети",
    tagsEmptyBody: "Твои собствени етикети за епизоди. Никой друг не ги вижда.",
    tagsEmptyCta: "Как работи",
    privateTag: "Личен етикет",
    noHandle: "Добави handle",
    unnamed: "Без име",
    editProfile: "Редактирай профила",
    helpTitle: "Помощ и контакт",
    helpBody:
      "Нещо не работи или имаш въпрос за сайта? Пиши ми директно и ще ти отговоря.",
    helpEmail: "Имейл",
    helpEmailSubject: "Comedy Community",
    changeIcon: "Смени снимката на профила си",
    nameLabel: "Име за показване",
    handleLabel: "Handle",
    handleHint: "Букви, цифри и . _ - Между 3 и 30 знака.",
    nameHint: "Показва се публично до моментите и коментарите ти. Може и прякор.",
    publicAs: (name: string) => `Публикува се публично като ${name}.`,
    publicAsChange: "Смени го в профила си",
    dataTitle: "Твоите данни",
    dataBody:
      "Изтегли всичко, което пазим за профила ти, или изтрий профила завинаги.",
    exportData: "Изтегли данните ми",
    exportStarted: "Изтеглянето започна",
    deleteAccount: "Изтрий профила ми",
    deleteConfirm:
      "Да изтрием ли профила ти? Оценките, историята, любимите, етикетите, коментарите и членствата се изтриват завинаги. Моментите и етикетите на теми, които си добавил, остават в сайта без името ти.",
    deleteConfirmAction: "Изтрий завинаги",
    deleted: "Профилът ти е изтрит",
    deletedPartly:
      "Данните ти тук са изтрити. Профилът за вход не можа да бъде премахнат сега - пиши ни и ще го довършим.",
    decisionsTitle: "Решения по модерация",
    decisionHideComment: "Коментарът ти е скрит",
    decisionRemoveMoment: "Моментът ти е премахнат",
    decisionRemoveLabel: "Етикет на тема, който си добавил, е премахнат",
    decisionSuspend: "Профилът ти е спрян",
    decisionGroundTerms: "Основание: нарушава условията за ползване.",
    decisionGroundIllegal: "Основание: прието е за незаконно съдържание.",
    decisionByPerson: "Решено от човек, не от автоматична система.",
    decisionContest: (email: string) =>
      `Не си съгласен? Пиши на ${email} до шест месеца и човек ще го прегледа отново.`,
    blockedTitle: "Не успяхме да отворим профила ти",
    blockedBody: (email: string) =>
      `Ако профилът ти е спрян, пиши на ${email}, за да научиш защо или да го оспориш. Иначе излез и влез отново.`,
    save: "Запази",
    cancel: "Отказ",
    savedToast: "Профилът е запазен",
    handleTakenToast: "Този handle вече е зает",
    iconLabel: "Икона на профила",
    iconHint: "Отключва се според това колко дълго си член на всеки канал.",
    iconsComingSoon:
      "Иконите за профил идват скоро. Отключват се според месеците, които имаш във всеки канал.",
    iconEveryone: "За всички",
    iconTier: (months: number) => {
      if (months === 0) return "Нов член";
      if (months < 12) return months === 1 ? "1 месец" : `${months} месеца`;
      const years = Math.floor(months / 12);
      const rest = months % 12;
      const yearPart = years === 1 ? "1 година" : `${years} години`;
      if (rest === 0) return yearPart;
      return `${yearPart} и ${rest === 1 ? "1 месец" : `${rest} месеца`}`;
    },
    iconLocked: (tier: string, months: number) =>
      months === 0
        ? `${tier} - стани член на канала, за да я отключиш`
        : `${tier} - отключва се на ${months === 1 ? "1 месец" : `${months} месеца`}`,
  },

  memberships: {
    title: "Моите членства",
    intro:
      "Добави членство за всеки канал, който подкрепяш. Броят месеци се обновява сам при всяко подновяване, така че го въвеждаш само веднъж.",
    emptyTitle: "Още няма членства",
    emptyBody:
      "Добави каналите, в които си член, за да покажеш значката си и да отключиш икони за профила.",
    add: "Добави членство",
    addTitle: "Добави членство",
    editTitle: "Редактирай членството",
    edit: "Редактирай",
    remove: "Премахни",
    verified: "Потвърдено от модератор",
    channelLabel: "Канал",
    channelLocked:
      "За да преместиш членство в друг канал, премахни го и го добави наново.",
    monthsLabel: "Месеци досега",
    monthsPlaceholder: "5",
    monthsHint:
      "Числото на значката ти за членство в момента. Тъкмо си станал член? Въведи 0.",
    renewalLabel: "Подновява се на",
    renewalPlaceholder: "6",
    renewalHint: "Денят от месеца, в който ти се таксува. Между 1 и 31.",
    // 🇧🇬 "на 6-о число", not an English-style ordinal suffix - Bulgarian
    // ordinals inflect and are never written "6th". See `ordinal` above.
    preview: (months: number, next: number, day: number) =>
      months === 0
        ? `Сега си нов член, а от ${day}-о число на следващия месец - 1 месец.`
        : `Сега имаш ${months === 1 ? "1 месец" : `${months} месеца`}, а от ${day}-о число на следващия месец - ${next}.`,
    monthsAndRenewal: (months: number, renews: string) =>
      `${months === 1 ? "1 месец" : `${months} месеца`} - подновява се на ${renews}`,
    needsDetails: "Добави броя месеци",
    savedToast: "Членството е запазено",
    removedToast: "Членството е премахнато",
  },

  leaderboard: {
    title: "Класация",
    kindTop: "Най-високи",
    kindElite: "Elite",
    kindMostRated: "Най-оценявани",
    rank: (n: number) => `${n}`,
    ratings: (n: number) => `${n} оценки`,
    empty: "Още няма достатъчно оценки за класация.",
  },

  status: {
    title: "Състояние",
    healthy: "Всичко работи",
    degraded: "Degraded",
    unreachable: "API не отговаря",
    checkedAt: (relative: string) => relative,
    dependencyOk: "ok",
    dependencyDown: "не отговаря",
    database: "Database",
    redis: "Redis",
    recheck: "Провери пак",
    rechecking: "Проверява се",
    recheckSucceeded: "API отговаря.",
    recheckDegraded: "API отговори, но зависимост не работи.",
    recheckFailed: "API не отговаря.",
    unreachableHint:
      "Пусни API с `uv run python manage.py runserver` в apps/api и провери пак.",
    redisDegradedToast: "Redis не отговаря, останалото работи",
  },

  notFound: {
    code: "404",
    title: "Няма такава страница",
    body: "Ако си дошъл от стар линк, търсенето вероятно ще намери епизода.",
    searchCta: "Търси епизод",
    backHome: "Обратно към началото",
    browseEpisodes: "Разгледай епизодите",
  },

  auth: {
    signInTitle: "Влез, за да оцениш",
    signInBody:
      "Оценките, гледанията и любимите се пазят към профила ти. Влизането отнема секунда.",
    signIn: "Влез",
    signOut: "Излез от профила",
    later: "По-късно",
    signedOutToast: "Влез, за да запазиш това",
  },

  legal: {
    privacy: "Политика за поверителност",
    terms: "Условия за ползване",
    column: "ПРАВНО",
    updated: (date: string) => `Последна промяна: ${date}`,
    contents: "Съдържание",
    unofficial:
      "Неофициален фен индекс. Не е свързан с YouTube или с изброените канали. Клиповете, имената и изображенията принадлежат на собствениците им.",
    signInPrefix: "С влизането приемаш",
    and: "и",
    signInSuffix: ". Показваното ти име и това, което публикуваш, са публични. За 16 и повече години.",
  },

  install: {
    title: "Добави като приложение",
    body: "Сайтът се инсталира направо от браузъра - икона на началния екран и отваряне на цял екран, без магазин за приложения.",
    androidTitle: "Android (Chrome)",
    androidSteps: [
      "Отвори менюто с трите точки горе вдясно",
      "Избери „Добавяне към началния екран“",
      "Потвърди с „Инсталиране“",
    ] as readonly string[],
    iosTitle: "iPhone и iPad (Safari)",
    iosSteps: [
      "Натисни бутона за споделяне - квадратчето със стрелка нагоре, в средата на лентата долу",
      "Превърти списъка и избери „Добавяне към начален екран“",
      "Потвърди с „Добавяне“ горе вдясно",
    ] as readonly string[],
    desktopTitle: "Компютър (Chrome и Edge)",
    desktopSteps: [
      "Кликни иконата за инсталиране в десния край на адресната лента",
      "Потвърди с „Инсталиране“",
    ] as readonly string[],
  },

  errors: {
    generic: "Нещо се обърка. Опитай пак.",
    network: "API не отговаря. Провери дали работи.",
    timeout: "API се забави твърде много.",
    notFound: "Не намерихме това, което търсиш.",
    unauthorized: "Трябва да влезеш, за да направиш това.",
    forbidden: "Нямаш права за това.",
    rateLimited: "Твърде много заявки. Забави малко.",
    server: "API върна грешка.",
    parse: "API върна отговор, който не можем да прочетем.",
    signedOut: "Излязъл си от профила. Влез и запази пак - текстът ти е запазен.",
  },

  common: {
    loading: "Зарежда се",
    retry: "Опитай пак",
    dismiss: "Затвори",
    unknown: "Няма данни",
    close: "Затвори",
    back: "Назад",
    open: "Отвори",
    more: "още",
    cancel: "Отказ",
    separator: ".",
    draftRestored: "Запазихме това, което беше написал.",
    draftDiscard: "Изтрий го",
    months: MONTHS_BG,
    weekdaysShort: WEEKDAYS_BG,
    prevMonth: "Предишен месец",
    daysAgo: (days: number) => {
      if (days === 0) return "днес";
      if (days === 1) return "вчера";
      if (days < 7) return `преди ${days} дни`;
      if (days < 30) {
        const weeks = Math.round(days / 7);
        return weeks === 1 ? "преди седмица" : `преди ${weeks} седмици`;
      }
      if (days < 365) {
        const months = Math.round(days / 30);
        return months === 1 ? "преди месец" : `преди ${months} месеца`;
      }
      const years = Math.round(days / 365);
      return years === 1 ? "преди година" : `преди ${years} години`;
    },
    nextMonth: "Следващ месец",
  },
};

export const dictionaries: Record<Locale, Copy> = { en, bg };

export function getDictionary(locale: Locale): Copy {
  return dictionaries[locale] ?? dictionaries[DEFAULT_LOCALE];
}

/**
 * The default (English) dictionary, as a plain object.
 *
 * Kept as a named export for two callers that cannot use the React context:
 * `tests/copy.spec.ts`, which reads the shape off disk, and non-React modules
 * such as `lib/api/client.ts`. Components must NOT import this - they read
 * `useCopy()` or `getCopy()` so the locale is respected.
 */
export const copy = en;

/**
 * The dictionary non-React modules should read.
 *
 * `lib/api/client.ts` builds `ApiError.userMessage` far from any component, so
 * it has no context to read. `LocaleProvider` points this at the active
 * dictionary on the client; on the server it stays English, which is correct
 * because the server render IS the default locale.
 */
let activeDictionary: Copy = en;

export function setActiveDictionary(next: Copy): void {
  activeDictionary = next;
}

export function getActiveDictionary(): Copy {
  return activeDictionary;
}
