/**
 * Sample study history for the seeded mock account (demo_crammer), shaped
 * exactly like the documents in /docs/SPEC.md §2.2–2.4. Mock only: the real
 * server starts every account empty.
 */
export const DEMO_USER_ID = "64f000000000000000000001"

// Dates are relative to when the mock seeds, so "2 days ago" stays true on any machine clock.
// day(11, 8) is the most recent (12 hours ago); each step back in `n` is one more day.
const SEEDED_AT = Date.now()
const day = (n, h = 18) => new Date(SEEDED_AT - ((11 - n) * 24 + (20 - h)) * 36e5).toISOString()

const q = (prompt, options, correctIndex, topic, explanation) => ({ prompt, options, correctIndex, topic, explanation })

const NOTE_TEXT = {
  bio: "Mitosis is the process by which a eukaryotic cell divides its nucleus into two identical nuclei. Prophase condenses chromosomes. Metaphase lines them up at the plate. Anaphase pulls sister chromatids apart. Telophase rebuilds the nuclear envelope. Photosynthesis converts light energy into chemical energy in the chloroplast.",
  hist: "The French Revolution began in 1789 with the storming of the Bastille. The Estates-General had not met since 1614. The Reign of Terror followed in 1793 under the Committee of Public Safety. Napoleon seized power in the coup of 18 Brumaire in 1799.",
  chem: "An acid donates protons while a base accepts them. The pH scale is logarithmic. A buffer resists changes in pH by pairing a weak acid with its conjugate base. Le Chatelier's principle predicts how an equilibrium shifts under stress.",
  cs: "A hash map stores key value pairs and offers average constant time lookup. Big O notation describes the upper bound of growth. A binary search halves the search space every step, giving logarithmic time. Recursion needs a base case.",
}

const words = (t) => t.trim().split(/\s+/).filter(Boolean).length

export const SEED_NOTES = [
  { _id: "65a000000000000000000011", title: "Bio 101 · Cell division", sourceType: "pdf", originalFileName: "bio101-week6.pdf", text: NOTE_TEXT.bio, wordCount: 1240, createdAt: day(2, 9) },
  { _id: "65a000000000000000000012", title: "French Revolution timeline", sourceType: "docx", originalFileName: "revolution-notes.docx", text: NOTE_TEXT.hist, wordCount: 860, createdAt: day(4, 14) },
  { _id: "65a000000000000000000013", title: "Acids, bases & buffers", sourceType: "text", originalFileName: null, text: NOTE_TEXT.chem, wordCount: 412, createdAt: day(6, 20) },
  { _id: "65a000000000000000000014", title: "Data structures cheat sheet", sourceType: "txt", originalFileName: "ds-cheatsheet.txt", text: NOTE_TEXT.cs, wordCount: 2310, createdAt: day(9, 11) },
].map(({ text, ...n }) => ({
  ...n,
  userId: DEMO_USER_ID,
  extractedText: text,
  wordCount: n.wordCount ?? words(text),
  updatedAt: n.createdAt,
}))

const BIO_QS = [
  q("Which phase lines chromosomes up at the cell's equator?", ["Prophase", "Metaphase", "Anaphase", "Telophase"], 1, "Cell Mitosis", "In metaphase the spindle aligns chromosomes on the metaphase plate."),
  q("What separates during anaphase?", ["Homologous pairs", "Sister chromatids", "Centrioles", "Nucleoli"], 1, "Cell Mitosis", "Anaphase pulls sister chromatids to opposite poles."),
  q("Where does photosynthesis happen?", ["Mitochondria", "Ribosome", "Chloroplast", "Golgi body"], 2, "Photosynthesis", "Chloroplasts hold the pigments that capture light."),
  q("What does photosynthesis convert light into?", ["Heat", "Chemical energy", "Sound", "Kinetic energy"], 1, "Photosynthesis", "Light energy is stored as chemical energy in glucose."),
]
const HIST_QS = [
  q("Which event is said to start the French Revolution?", ["Tennis Court Oath", "Storming of the Bastille", "Flight to Varennes", "Battle of Valmy"], 1, "Revolution Origins", "The Bastille fell on 14 July 1789."),
  q("When had the Estates-General last met before 1789?", ["1614", "1715", "1648", "1756"], 0, "Revolution Origins", "It had not been called since 1614."),
  q("Who led the Reign of Terror?", ["The Directory", "Committee of Public Safety", "National Guard", "Girondins"], 1, "Reign of Terror", "The Committee of Public Safety ran the Terror in 1793–94."),
  q("Napoleon took power in which coup?", ["18 Brumaire", "9 Thermidor", "10 August", "4 September"], 0, "Napoleon", "The coup of 18 Brumaire (1799) made him First Consul."),
]
const CHEM_QS = [
  q("An acid is a proton…", ["Acceptor", "Donor", "Neutraliser", "Catalyst"], 1, "Acids & Bases", "Brønsted–Lowry acids donate H⁺."),
  q("A buffer pairs a weak acid with its…", ["Strong base", "Conjugate base", "Salt bridge", "Catalyst"], 1, "Buffers", "The conjugate base soaks up added acid."),
  q("The pH scale is…", ["Linear", "Logarithmic", "Exponential", "Quadratic"], 1, "Acids & Bases", "Each pH step is a tenfold change in [H⁺]."),
  q("Le Chatelier's principle predicts…", ["Reaction speed", "Equilibrium shifts", "Bond length", "Electron spin"], 1, "Equilibrium", "An equilibrium shifts to undo an applied stress."),
]
const CS_QS = [
  q("Average lookup time in a hash map is…", ["O(n)", "O(log n)", "O(1)", "O(n²)"], 2, "Hash Maps", "Hashing jumps straight to the bucket."),
  q("Binary search runs in…", ["O(1)", "O(log n)", "O(n)", "O(n log n)"], 1, "Searching", "It halves the search space every step."),
  q("Every recursive function needs a…", ["Loop", "Base case", "Global", "Pointer"], 1, "Recursion", "Without a base case recursion never stops."),
  q("Big O describes a function's…", ["Lower bound", "Upper bound", "Average memory", "Exact time"], 1, "Complexity", "Big O bounds growth from above."),
]

const repeat = (qs, n) => Array.from({ length: n }, (_, i) => ({ ...qs[i % qs.length] }))

export const SEED_QUIZZES = [
  { _id: "65b000000000000000000021", noteId: SEED_NOTES[0]._id, title: "Cell division speedrun", description: "Mitosis phases and photosynthesis basics.", difficulty: "mixed", questions: repeat(BIO_QS, 12), createdAt: day(2, 10) },
  { _id: "65b000000000000000000022", noteId: SEED_NOTES[1]._id, title: "1789 and all that", description: "From the Bastille to Brumaire.", difficulty: "medium", questions: repeat(HIST_QS, 10), createdAt: day(4, 15) },
  { _id: "65b000000000000000000023", noteId: SEED_NOTES[2]._id, title: "Buffer boss fight", description: "Acids, bases, buffers and equilibrium.", difficulty: "hard", questions: repeat(CHEM_QS, 8), createdAt: day(6, 21) },
  { _id: "65b000000000000000000024", noteId: SEED_NOTES[3]._id, title: "Big O warm-up", description: "Complexity, hashing and recursion.", difficulty: "easy", questions: repeat(CS_QS, 15), createdAt: day(9, 12) },
  { _id: "65b000000000000000000025", noteId: null, title: "Revolution rapid fire", description: "Hand-written quick round for the study group.", difficulty: "easy", questions: repeat(HIST_QS, 6), createdAt: day(10, 16) },
].map((z) => ({
  ...z,
  userId: DEMO_USER_ID,
  questions: z.questions.map((x, i) => ({ _id: `${z._id.slice(0, 18)}${String(i).padStart(6, "0")}`, ...x })),
  updatedAt: z.createdAt,
}))

const stat = (topic, correct, total) => ({ topic, correct, total })
const weak = (stats) => stats.filter((s) => s.total > 0 && s.correct / s.total < 0.7).map((s) => s.topic)

function result({ id, code, quiz, mode, ended, minutes, me, others, teamScores = null, winnerTeamId = null }) {
  const players = [me, ...others]
    .sort((a, b) => b.score - a.score)
    .map((p, i, arr) => {
      const correctCount = p.stats.reduce((s, x) => s + x.correct, 0)
      const totalAnswered = p.stats.reduce((s, x) => s + x.total, 0)
      return {
        playerId: p.playerId,
        userId: p.userId ?? null,
        displayName: p.displayName,
        teamId: p.teamId ?? null,
        score: p.score,
        rank: i > 0 && arr[i - 1].score === p.score ? i : i + 1,
        correctCount,
        totalAnswered,
        accuracy: totalAnswered ? Math.round((correctCount / totalAnswered) * 1000) / 10 : 0,
        topicStats: p.stats,
        weakTopics: weak(p.stats),
      }
    })
  const endedAt = ended
  const startedAt = new Date(Date.parse(ended) - minutes * 60000).toISOString()
  return {
    _id: id,
    roomCode: code,
    quizId: quiz._id,
    quizTitle: quiz.title,
    hostUserId: DEMO_USER_ID,
    mode,
    startedAt,
    endedAt,
    winnerPlayerId: mode === "team_battle" ? null : players[0].playerId,
    winnerTeamId,
    teamScores,
    players,
    createdAt: endedAt,
  }
}

const ME = (score, stats, teamId) => ({ playerId: "p-demo", userId: DEMO_USER_ID, displayName: "demo_crammer", score, stats, teamId })
const GUEST = (name, score, stats, teamId) => ({ playerId: `p-${name.toLowerCase()}`, displayName: name, score, stats, teamId })
const [bio, hist, chem, cs, rapid] = SEED_QUIZZES

export const SEED_RESULTS = [
  result({ id: "65c000000000000000000031", code: "K7M2QX", quiz: bio, mode: "party", ended: day(3, 19), minutes: 11,
    me: ME(4200, [stat("Cell Mitosis", 4, 7), stat("Photosynthesis", 5, 5)]),
    others: [GUEST("Mara", 3900, [stat("Cell Mitosis", 5, 7), stat("Photosynthesis", 4, 5)]), GUEST("Jun", 2600, [stat("Cell Mitosis", 3, 7), stat("Photosynthesis", 3, 5)]), GUEST("Ola", 1800, [stat("Cell Mitosis", 2, 7), stat("Photosynthesis", 3, 5)])] }),
  result({ id: "65c000000000000000000032", code: "B4TT1E", quiz: hist, mode: "team_battle", ended: day(5, 20), minutes: 14,
    teamScores: { red: 6100, blue: 5400 }, winnerTeamId: "red",
    me: ME(3100, [stat("Revolution Origins", 3, 4), stat("Reign of Terror", 1, 3), stat("Napoleon", 2, 3)], "red"),
    others: [GUEST("Priya", 3000, [stat("Revolution Origins", 3, 4), stat("Reign of Terror", 2, 3), stat("Napoleon", 1, 3)], "red"), GUEST("Theo", 2900, [stat("Revolution Origins", 2, 4), stat("Reign of Terror", 2, 3), stat("Napoleon", 2, 3)], "blue"), GUEST("Sam", 2500, [stat("Revolution Origins", 2, 4), stat("Reign of Terror", 1, 3), stat("Napoleon", 2, 3)], "blue")] }),
  result({ id: "65c000000000000000000033", code: "CR4M01", quiz: chem, mode: "cram", ended: day(7, 22), minutes: 9,
    me: ME(2800, [stat("Acids & Bases", 3, 4), stat("Buffers", 1, 2), stat("Equilibrium", 1, 2)]), others: [] }),
  result({ id: "65c000000000000000000034", code: "QZ88AA", quiz: cs, mode: "party", ended: day(9, 18), minutes: 12,
    me: ME(3600, [stat("Hash Maps", 4, 4), stat("Searching", 4, 4), stat("Recursion", 3, 4), stat("Complexity", 2, 3)]),
    others: [GUEST("Leo", 4100, [stat("Hash Maps", 4, 4), stat("Searching", 4, 4), stat("Recursion", 4, 4), stat("Complexity", 3, 3)]), GUEST("Ines", 2200, [stat("Hash Maps", 3, 4), stat("Searching", 2, 4), stat("Recursion", 2, 4), stat("Complexity", 1, 3)])] }),
  result({ id: "65c000000000000000000035", code: "R3V0LT", quiz: rapid, mode: "cram", ended: day(10, 17), minutes: 5,
    me: ME(1900, [stat("Revolution Origins", 2, 2), stat("Reign of Terror", 1, 2), stat("Napoleon", 2, 2)]), others: [] }),
  result({ id: "65c000000000000000000036", code: "MIT0S1", quiz: bio, mode: "cram", ended: day(11, 8), minutes: 8,
    me: ME(3300, [stat("Cell Mitosis", 4, 6), stat("Photosynthesis", 6, 6)]), others: [] }),
]
