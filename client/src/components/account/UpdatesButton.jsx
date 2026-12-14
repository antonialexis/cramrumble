import { AnimatePresence, motion } from "motion/react"

import BellIcon from "@/components/icons/bell-icon"
import { Snap } from "@/components/icons/Snap"
import { SPRING } from "@/components/landing/motion-tokens"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"

/** Bell in the top bar: match recaps and weak-topic nudges, with an unread badge. */
export function UpdatesButton({ updates, onSeen, className }) {
  const unseen = updates.filter((u) => !u.seen).length
  const label = unseen ? `Updates, ${unseen} new` : "Updates"
  return (
    <Popover onOpenChange={(open) => open && onSeen()}>
      <PopoverTrigger
        render={<button type="button" data-vfx="mini" aria-label={label} />}
        className={cn(
          "relative grid size-10 shrink-0 place-items-center rounded-base border-2 border-border bg-secondary-background shadow-shadow outline-none",
          "transition-[translate,box-shadow] duration-150 ease-(--ease-out-strong) hover:translate-x-boxShadowX hover:translate-y-boxShadowY hover:shadow-none",
          "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 data-popup-open:translate-x-boxShadowX data-popup-open:translate-y-boxShadowY data-popup-open:bg-main data-popup-open:text-ink data-popup-open:shadow-none",
          className,
        )}
      >
        <Snap icon={BellIcon} size={18} />
        <AnimatePresence>
          {unseen > 0 && (
            <motion.span
              key="badge"
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.4, opacity: 0 }}
              transition={SPRING}
              className="absolute -top-2 -right-2 grid h-5 min-w-5 place-items-center rounded-full border-2 border-border bg-tomato px-1 text-[10px] leading-none font-bold text-white tabular"
            >
              {unseen}
            </motion.span>
          )}
        </AnimatePresence>
      </PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="end"
        sideOffset={10}
        className="w-[min(20rem,calc(100vw-1.5rem))] gap-0 rounded-xl bg-background p-0 shadow-shadow"
      >
        <p className="flex items-center justify-between border-b-2 border-border px-4 py-3 text-sm font-bold">
          Updates
          {updates.length > 0 && <span className="text-xs font-medium text-muted">{updates.length} total</span>}
        </p>
        {updates.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-muted">Nothing yet. Play a match and your recaps land here.</p>
        ) : (
          <ul className="max-h-[min(20rem,60dvh)] divide-y-2 divide-border/15 overflow-y-auto">
            {updates.map((u) => (
              <li key={u.id} className="flex gap-3 px-4 py-3">
                <span className={cn("mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg border-2 border-border text-ink", u.tone)}>
                  <u.icon className="size-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm leading-snug font-bold break-words">{u.title}</p>
                  <p className="mt-0.5 text-xs text-muted">{u.meta}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  )
}
