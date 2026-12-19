/** Team colours and names (SPEC §3 TeamState: 'Red Team' | 'Blue Team'). */
export const TEAMS = {
  red: { name: "Red Team", tone: "bg-tomato", text: "text-white", soft: "bg-tomato/12" },
  blue: { name: "Blue Team", tone: "bg-sky", text: "text-ink", soft: "bg-sky/20" },
}

/** How each mode plays, in the words of SPEC §5.4. */
export const RULES = {
  cram: ["No timer. Take the time you need.", "100 points for every right answer.", "The host reveals each answer and moves on."],
  party: ["A timer on every question.", "Faster right answers score more, up to 1,000.", "Answer streaks earn bonus points and power-ups."],
  team_battle: ["Red against Blue, one runner per team each question.", "Runners take turns, so everyone plays.", "Fast right answers score for the whole team."],
}

export const inviteUrl = (code) => `${window.location.origin}/join/${code}`

/** Fixed accent per mode for selected states: readable with ink text in light and dark themes. */
export const MODE_TONE = { cram: "bg-main", party: "bg-lime", team_battle: "bg-sky" }
