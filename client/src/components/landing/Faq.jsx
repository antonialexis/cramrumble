import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"

import { Reveal, Stagger, StaggerItem } from "./motion"
import { AnimeHeading } from "./scroll/AnimeHeading"

const FAQ = [
  {
    q: "Do my friends need an account to play?",
    a: "No. Anyone with the room code can join with just a display name. You only need an account to upload notes, create quizzes, host rooms and keep your match history.",
  },
  {
    q: "What can I upload?",
    a: "PDF, Word (.docx) and plain-text files up to 10 MB, or you can paste text directly. Notes can be up to 5,000 words; anything longer, split into a couple of quizzes.",
  },
  {
    q: "Can I upload photos of handwritten notes?",
    a: "Not yet. Image uploads are on the way. For now, export or type your notes into one of the supported formats.",
  },
  {
    q: "How many questions does the AI write?",
    a: "You choose between 5 and 30, and pick easy, medium, hard or mixed difficulty. You can edit, delete or add questions before you play.",
  },
  {
    q: "How many people can play in one room?",
    a: "Up to 20. Cram and Party Mode work with as few as one player; Team Battle needs at least one player on Red and one on Blue.",
  },
  {
    q: "What if my Wi‑Fi drops mid-game?",
    a: "You have 60 seconds to reconnect and pick up where you left off, score and streak intact. If the host drops, the room hands hosting to the longest-connected player.",
  },
]

export function Faq() {
  return (
    <section id="faq" className="relative px-4 py-24 sm:px-6 lg:py-32">
      <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[0.8fr_1.2fr]">
        <div className="lg:sticky lg:top-32 lg:self-start">
          <AnimeHeading className="text-4xl leading-[1.02] font-extrabold sm:text-6xl">
            Questions before the questions.
          </AnimeHeading>
          <Reveal as="p" delay={0.2} className="mt-5 max-w-sm text-lg font-medium">
            The quick answers. Everything else, you’ll figure out in round one.
          </Reveal>
        </div>

        <Stagger gap={0.05}>
          <Accordion className="flex flex-col gap-4">
            {FAQ.map((item, i) => (
              <StaggerItem key={item.q}>
                <AccordionItem value={`item-${i}`} className="bg-surface">
                  <AccordionTrigger className="text-lg">{item.q}</AccordionTrigger>
                  <AccordionContent className="bg-surface text-base font-medium">{item.a}</AccordionContent>
                </AccordionItem>
              </StaggerItem>
            ))}
          </Accordion>
        </Stagger>
      </div>
    </section>
  )
}
