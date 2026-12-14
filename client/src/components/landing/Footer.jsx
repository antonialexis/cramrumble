import { Logo } from "./Logo"

const YEAR = new Date().getFullYear()

const COLUMNS = [
  {
    title: "Play",
    links: [
      { label: "How it works", href: "#how" },
      { label: "Game modes", href: "#modes" },
      { label: "Power-ups", href: "#powerups" },
      { label: "Try a round", href: "#play" },
    ],
  },
  {
    title: "Learn",
    links: [
      { label: "Weak-topic reports", href: "#insights" },
      { label: "FAQ", href: "#faq" },
    ],
  },
]

export function Footer() {
  return (
    <footer className="border-t-2 border-border bg-surface px-4 py-14 sm:px-6">
      <div className="mx-auto flex max-w-6xl flex-col justify-between gap-10 md:flex-row">
        <div className="max-w-xs">
          <Logo className="h-20 sm:h-24" sizes="(min-width: 640px) 157px, 131px" />
          <p className="mt-4 font-medium">
            For students who would rather play than re-read the same page five times.
          </p>
        </div>
        <nav aria-label="Footer" className="flex gap-16">
          {COLUMNS.map((col) => (
            <div key={col.title}>
              <p className="font-extrabold">{col.title}</p>
              <ul className="mt-3 flex flex-col gap-2">
                {col.links.map((l) => (
                  <li key={l.href}>
                    <a
                      href={l.href}
                      className="font-medium underline-offset-4 decoration-2 decoration-tomato hover:underline"
                    >
                      {l.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
      <div className="mx-auto mt-12 flex max-w-6xl flex-wrap justify-between gap-3 border-t-2 border-border pt-6 text-sm font-semibold">
        <span>© {YEAR} CramRumble</span>
        <span>Made for study groups everywhere.</span>
      </div>
    </footer>
  )
}
