/**
 * All user-facing strings in one place, so the app can be translated later.
 *
 * The app speaks English; French is the decoration. Words with a French twin are `Term`s: the
 * English is what people read, and now and then it turns into the French (`components/ui/fr.tsx`).
 * Every Term also lands in the Lexique (glossary) on À propos. `en` is written as it should
 * appear on a label.
 */

/**
 * A French word or phrase with its English meaning; `note` explains pétanque jargon.
 * `frenchFirst` flips the roles for the few words we keep in French: the French shows, and the
 * English is the twin that turns up now and then.
 */
export type Term = { fr: string; en: string; note?: string; frenchFirst?: true };

/** Plain object on purpose: Terms are passed from server to client components. */
export const term = (fr: string, en: string, note?: string): Term => (note ? { fr, en, note } : { fr, en });
/** A word we keep in French, with its English as the occasional twin. */
const frenchTerm = (fr: string, en: string, note?: string): Term => ({ ...term(fr, en, note), frenchFirst: true });

export const isTerm = (v: unknown): v is Term =>
  typeof v === "object" && v !== null && typeof (v as Term).fr === "string" && typeof (v as Term).en === "string";

/** For places that only take a string (aria-label, placeholder, page title): the English. */
export const textOf = (t: Term | string): string => (typeof t === "string" ? t : t.frenchFirst ? t.fr : t.en);

const letsPlay = term("Allez, on joue ?", "Come on, shall we play?");

export const copy = {
  appName: "Plekje",
  tagline: "pétanque à Amsterdam",
  description:
    "Every public pétanque pitch in Amsterdam on one map, plus a logbook for your games.",
  letsPlay,

  nav: {
    map: term("Carte", "Map"),
    list: term("Liste", "List"),
    log: term("Partie", "Log a game"),
    carnet: term("Carnet", "Logbook"),
    about: term("À propos", "About"),
  },

  map: {
    nearMe: "Near me",
    locating: "Finding you…",
    locationDenied: "Location is off. Turn it on in your browser to see distances.",
    you: "You are here",
    loading: "Unfolding the map…",
  },

  list: {
    title: term("Les terrains", "The pitches"),
    subtitle: (n: number) => `${n} pitches across the city`,
    sortBy: "Sort by",
    sort: { distance: "Nearest", rating: "Top rated", name: "By area" },
    filters: { gravel: "Gravel", rated: "Rated 4+", multi: "2+ pitches", played: "Played" },
    empty: "No pitch matches these filters.",
    clear: "Clear filters",
    enableLocation: "Share your location to sort by distance",
    clubs: term("Les clubs", "Clubs"),
    clubsHelp: "Clubs that play jeu de boules in and around the city.",
  },

  spot: {
    pitches: (n: number) => (n === 1 ? "1 pitch" : `${n} pitches`),
    surface: "Surface",
    area: "Area",
    built: "Built",
    directions: term("Itinéraire", "Directions"),
    playHere: term("Jouer ici", "Play here"),
    details: term("Voir le terrain", "See the pitch"),
    share: term("Partager", "Share"),
    linkCopied: "Link copied",
    lastGame: "Last game",
    noGamesYet: "No games logged yet",
    youPlayedHere: "You've played here",
    noReviews: term("Pas encore d'avis", "No reviews yet"),
    rateIt: "Rate it",
    firstToRate: "Be the first to rate it",
    tabs: { info: term("Infos", "Info"), reviews: term("Avis", "Reviews"), games: term("Parties", "Games") },
    sportpark: "Sport park",
    public: "Public pitch",
    community: "Community pitch",
    source: "Source: Gemeente Amsterdam open data",
    addedBy: (who: string) => `Added by ${who}`,
    nearby: "Nearby pitches",
    about: "About this pitch",
    noDescription: "No description yet. Shade? Benches? A café nearby?",
    writeDescription: "Write one",
    editDescription: "Edit",
    descriptionPlaceholder: "What's it like? Gravel, shade, benches, lights, a café or a toilet nearby…",
    editedBy: (who: string, when: string) => `Edited by ${who} · ${when}`,
    signInToDescribe: "Sign in to describe this pitch",
    photos: "Photos",
    noPhotos: "No photos of this pitch yet.",
    addPhotos: "Add photos",
    photosHelp: "Photos of the pitch, please, not close-ups of people. They're public.",
    photoBy: (who: string) => `Photo by ${who}`,
    signInToAddPhotos: "Sign in to add photos",
    contributionsPaused: "Adding to pitches is paused for the moment.",
  },

  addSpot: {
    title: term("Nouveau terrain", "New pitch"),
    cta: "Add a missing pitch",
    short: "Add a pitch",
    notListed: "Pitch not on the list?",
    addIt: "Add it",
    photosStayBehind: "The photos you picked won't come along; add them again when you're back.",
    intro: "Move the map until the pin sits on the pitch.",
    useLocation: "I'm standing at it",
    nearby: (name: string, metres: number) => `Already on the map? ${name} is ${metres} m away.`,
    name: "Name",
    namePlaceholder: "e.g. Westerpark, by the playground",
    pitchCount: "Number of pitches",
    surface: "Surface",
    surfaceUnknown: "Don't know",
    description: "Description (optional)",
    submit: "Add the pitch",
    saving: "Adding…",
    signIn: "Sign in to add a pitch",
    paused: "Adding pitches is paused for the moment.",
  },

  reviews: {
    title: term("Les avis", "Reviews"),
    count: (n: number) => (n === 1 ? term("1 avis", "1 review") : term(`${n} avis`, `${n} reviews`)),
    yours: "Your review",
    write: "Write a review",
    edit: "Edit",
    delete: "Delete",
    save: term("Enregistrer", "Save"),
    placeholder: "How's the gravel? Shade, benches, a café nearby?",
    signInToReview: "Sign in to leave a review",
    disabled: "Reviews are paused for the moment.",
    ratingLabel: (n: number) => `${n} out of 5 boules`,
  },

  log: {
    title: term("Noter une partie", "Log a game"),
    editTitle: term("Modifier la partie", "Edit the game"),
    steps: { where: term("Où & quand", "Where & when"), who: term("Qui", "Who"), score: "Score", notes: "Notes" },
    next: term("Suivant", "Next"),
    back: term("Retour", "Back"),
    save: term("Enregistrer la partie", "Save the game"),
    saving: "Saving…",
    pickSpot: "Which pitch?",
    nearest: "Nearest to you",
    searchSpots: "Search pitches",
    when: "When",
    me: "Moi",
    addName: "+ name",
    addPlayerPlaceholder: "Name",
    alreadyIn: (name: string) => `${name} is already in this game.`,
    linkUser: "Link to a Plekje player",
    linkUserHelp: "Type their @username. The game then shows up in their logbook too.",
    teamA: term("Équipe A", "Team A"),
    teamB: term("Équipe B", "Team B"),
    unassigned: "Tap a player to put them in a team",
    addGame: term("+ Partie", "+ Game"),
    removeGame: "Remove",
    game: (n: number) => term(`Partie ${n}`, `Game ${n}`),
    comment: "Comment",
    commentPlaceholder: "Gezellig gespeeld? Who pointed, who shot?",
    photos: "Photos",
    addPhotos: "Add photos",
    visibility: "Who can see this",
    public: "Public",
    publicHelp: "Shows on the pitch page",
    private: term("Privé", "Private"),
    privateHelp: "Only you and tagged players",
    rateTitle: "How was the pitch?",
    rateHelp: (pitch: string) => `Optional. Your rating shows on the ${pitch} page as your review.`,
    rateYours: (pitch: string) => `Your review of ${pitch}. Change it if it's different now.`,
    rateComment: "About the pitch",
    rateSkip: "Don't rate",
    rateKeep: "Keep my review",
    draftRestored: "We kept your unsaved game.",
    discardDraft: "Start over",
    disabled: "Logging games is paused for the moment.",
  },

  carnet: {
    title: term("Carnet de jeu", "Game logbook"),
    empty: term("Pas encore de partie", "No games yet"),
    emptyHelp: "Log your first game after you play.",
    stats: {
      games: "Games",
      winRate: "Win rate",
      streak: "Streak",
      favouriteSpot: "Favourite pitch",
      bestPartner: "Best partner",
      fannies: "Fannies",
    },
    signedOut: "Your logbook keeps every game you play: scores, partners, pitches.",
  },

  session: {
    won: term("Gagné", "Won"),
    lost: term("Perdu", "Lost"),
    draw: term("Égalité", "Draw"),
    fanny: term("Fanny !", "Shutout", "a 13–0 whitewash: by tradition, the losers kiss Fanny's bottom"),
    edit: "Edit",
    delete: "Delete",
    deleteConfirm: "Delete this session and its photos?",
    removeMe: "Remove me from this game",
    private: term("Privé", "Private"),
  },

  formats: {
    "tete-a-tete": frenchTerm("Tête-à-tête", "Singles", "one against one, three boules each"),
    doublette: frenchTerm("Doublette", "Doubles", "two against two, three boules each"),
    triplette: frenchTerm("Triplette", "Triples", "three against three, two boules each"),
    libre: frenchTerm("Partie libre", "Free game", "teams of different sizes"),
  },

  auth: {
    signIn: term("Se connecter", "Sign in"),
    signOut: "Sign out",
    welcome: term("Bienvenue", "Welcome"),
    /** Rendered around the logbook term: "Sign in to rate pitches and keep a logbook of your games." */
    signInHelp: { before: "Sign in to rate pitches and keep a", after: "of your games." },
    google: "Continue with Google",
    email: "Email",
    emailPlaceholder: "you@example.com",
    sendLink: "Email me a sign-in link",
    linkSent: "Check your inbox: the link is valid for 10 minutes.",
    chooseUsername: "Choose a username",
    usernameHelp: "Friends use it to tag you in their games. Letters, numbers and underscores.",
    continue: term("Continuer", "Continue"),
  },

  about: {
    title: term("À propos", "About"),
    data: "Pitch data: Gemeente Amsterdam (open data, api.data.amsterdam.nl)",
    map: "Map: © OpenStreetMap contributors, OpenFreeMap",
    notOfficial: "Plekje is an independent project and is not affiliated with the Gemeente Amsterdam.",
    linkLabel: "About Plekje and the glossary",
    lexicon: term("Lexique", "Glossary"),
    lexiconHelp: "French words used in Plekje, and a few you'll hear on the pitch.",
  },

  privacy: {
    title: term("Confidentialité", "Privacy"),
    link: "Privacy",
    updated: "29 November 2026",
    contact: "misa.fasa@gmail.com",
  },

  notFound: term("À côté !", "Missed!", "said when a boule lands wide of the cochonnet"),

  gloss: {
    hello: term("Bonjour !", "Hello!"),
    tip: "Many words here have a French twin, and every few seconds one of them shows it. Hover or tap a word to see its French.",
    dismiss: "Got it",
  },

  /** Jargon that appears in prose but not as a label; listed in the Lexique. */
  jargon: [
    term("Cochonnet", "Jack", "the small wooden ball everyone aims for"),
    term("Mène", "End", "one round: both teams throw all their boules, then count points"),
    term("Pointer", "To point", "roll your boule as close to the cochonnet as you can"),
    term("Tirer", "To shoot", "throw at an opponent's boule to knock it away"),
    term("Carreau", "Perfect shot", "your boule knocks theirs away and stops in its place"),
  ],
} as const;
