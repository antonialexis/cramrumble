export const CHAPTERS = [
  {
    id: "chapter-cram",
    index: "01",
    title: "Cram",
    kicker: "Notes in",
    line: "Drop a PDF, DOCX or TXT. The AI writes the questions.",
    chips: [
      { text: "PDF", tone: "bg-tomato", pos: "left-[8%] top-[22%]", depth: 0.9, tilt: -10 },
      { text: "DOCX", tone: "bg-sky", pos: "right-[9%] top-[30%]", depth: 0.6, tilt: 8 },
      { text: "TXT", tone: "bg-lime", pos: "left-[16%] bottom-[18%]", depth: 1.2, tilt: 6 },
    ],
    after: "transparent",
  },
  {
    id: "chapter-rumble",
    index: "02",
    title: "Rumble",
    kicker: "Pick a mode",
    line: "Untimed Cram, speed-scored Party, or Red vs Blue relays.",
    chips: [
      { text: "Cram", tone: "bg-cream", pos: "left-[7%] top-[26%]", depth: 0.7, tilt: -7 },
      { text: "Party", tone: "bg-main", pos: "right-[8%] top-[20%]", depth: 1.1, tilt: 9 },
      { text: "Team Battle", tone: "bg-periwinkle", pos: "right-[14%] bottom-[17%]", depth: 0.8, tilt: -5 },
    ],
    after: "cream",
  },
  {
    id: "chapter-play",
    index: "03",
    title: "Play",
    kicker: "Speed scores",
    line: "Faster answers score more. Streaks stack. Power-ups bite.",
    chips: [
      { text: "Streak ×3", tone: "bg-tomato", pos: "left-[9%] top-[20%]", depth: 1.1, tilt: 8 },
      { text: "50 / 50", tone: "bg-sky", pos: "right-[10%] top-[27%]", depth: 0.7, tilt: -9 },
      { text: "Double Points", tone: "bg-lime", pos: "left-[13%] bottom-[16%]", depth: 0.9, tilt: -4 },
    ],
    after: "transparent",
  },
  {
    id: "chapter-learn",
    index: "04",
    title: "Learn",
    kicker: "After the match",
    line: "Every miss feeds your weak-topics list.",
    chips: [
      { text: "Weak topics", tone: "bg-main", pos: "left-[8%] top-[24%]", depth: 0.9, tilt: -8 },
      { text: "Under 70%", tone: "bg-tomato", pos: "right-[9%] top-[22%]", depth: 1.2, tilt: 7 },
      { text: "Re-cram", tone: "bg-lime", pos: "right-[15%] bottom-[18%]", depth: 0.7, tilt: -6 },
    ],
    after: "ink",
  },
]
