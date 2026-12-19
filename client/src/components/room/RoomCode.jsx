import { useMemo, useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { encode } from "uqr"

import { CheckIcon, CopyIcon, SendIcon, UsersIcon, XIcon } from "@/components/icons"
import { LogoMark } from "@/components/landing/Logo"
import { EASE_OUT, SPRING_PLAYFUL } from "@/components/landing/motion-tokens"
import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { toast } from "@/components/ui/toast"
import { cn } from "@/lib/utils"

import { inviteUrl } from "./constants"

const inviteHost = () => window.location.host

/** Crisp QR drawn as one SVG path from uqr's module matrix (generated locally, nothing leaves the browser). */
export function QrCode({ value, className, label }) {
  const { path, size } = useMemo(() => {
    const { data, size: n } = encode(value, { ecc: "M", border: 0 })
    let d = ""
    data.forEach((row, y) => row.forEach((on, x) => on && (d += `M${x} ${y}h1v1h-1z`)))
    return { path: d, size: n }
  }, [value])
  return (
    <svg viewBox={`-2 -2 ${size + 4} ${size + 4}`} role="img" aria-label={label} className={cn("block bg-white", className)} shapeRendering="crispEdges">
      <path d={path} fill="#121214" />
    </svg>
  )
}

function useCopy() {
  const [copied, setCopied] = useState(null)
  const copy = async (what, text) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(what)
      setTimeout(() => setCopied((c) => (c === what ? null : c)), 1600)
    } catch {
      toast.add({ title: "Couldn't copy", description: text, type: "error" })
    }
  }
  return [copied, copy]
}

/** Six tiles that land one after another the first time the code shows. */
export function CodeTiles({ code, size = "lg", className }) {
  const reduce = useReducedMotion()
  return (
    <p aria-label={`Room code ${code.split("").join(" ")}`} className={cn("flex justify-center gap-1.5 sm:gap-2", className)}>
      {code.split("").map((ch, i) => (
        <motion.span
          key={`${code}-${i}`}
          aria-hidden="true"
          initial={reduce ? false : { y: -26, rotate: i % 2 ? 8 : -8, opacity: 0 }}
          animate={{ y: 0, rotate: 0, opacity: 1 }}
          transition={{ ...SPRING_PLAYFUL, delay: 0.15 + i * 0.06 }}
          className={cn(
            "grid place-items-center rounded-xl border-2 border-border bg-main font-display font-bold text-ink shadow-brutal-sm tabular",
            size === "xl"
              ? "h-[min(17vw,9rem)] w-[min(13vw,7rem)] text-[min(11vw,6rem)] shadow-shadow"
              : "h-14 w-11 text-3xl min-[400px]:h-16 min-[400px]:w-12 min-[400px]:text-4xl",
          )}
        >
          {ch}
        </motion.span>
      ))}
    </p>
  )
}

/**
 * The room's front door: code, invite link, QR. Hosts also get the big-screen
 * view for a projector or TV.
 */
export function RoomCodeCard({ code, isHost, playerCount, maxPlayers }) {
  const [copied, copy] = useCopy()
  const [big, setBig] = useState(false)
  const url = inviteUrl(code)
  const canShare = typeof navigator !== "undefined" && !!navigator.share

  const share = async () => {
    try {
      await navigator.share({ title: "Join my CramRumble room", text: `Room code ${code}`, url })
    } catch {
      /* dismissed */
    }
  }

  return (
    <section aria-labelledby="code-title" className="overflow-hidden rounded-2xl border-2 border-border bg-ink text-cream shadow-brutal-lg">
      <div className="flex flex-col items-center gap-4 px-4 pt-5 pb-4 text-center">
        <h2 id="code-title" className="text-sm font-bold text-cream/70">
          Join at <span className="text-cream">{inviteHost()}/join</span> with
        </h2>
        <CodeTiles code={code} />
        <div className="grid w-full grid-cols-2 gap-2">
          <Button variant="neutral" className="font-bold" onClick={() => copy("code", code)}>
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span key={copied === "code" ? "y" : "n"} initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.5, opacity: 0 }} transition={{ duration: 0.18, ease: EASE_OUT }} className="grid place-items-center">
                {copied === "code" ? <CheckIcon strokeWidth={3} /> : <CopyIcon />}
              </motion.span>
            </AnimatePresence>
            {copied === "code" ? "Copied" : "Copy code"}
          </Button>
          <Button variant="neutral" className="font-bold" onClick={() => (canShare ? share() : copy("link", url))}>
            {copied === "link" ? <CheckIcon strokeWidth={3} /> : <SendIcon />}
            {copied === "link" ? "Link copied" : canShare ? "Share link" : "Copy link"}
          </Button>
        </div>
      </div>
      {isHost && (
        <button
          type="button"
          onClick={() => setBig(true)}
          data-no-vfx
          className="group flex w-full items-center gap-3 border-t-2 border-border bg-ink-soft px-4 py-3 text-left transition-colors hover:bg-[#2c2c31]"
        >
          <span className="rounded-md border-2 border-border bg-white p-1 transition-transform duration-300 ease-(--ease-out-strong) group-hover:-rotate-3">
            <QrCode value={url} className="size-12" label="QR code" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Show on a big screen</span>
            <span className="block text-sm font-medium text-cream/65">Code and QR, sized for a projector or TV</span>
          </span>
        </button>
      )}

      <Dialog open={big} onOpenChange={setBig}>
        <DialogContent className="h-dvh max-h-none w-screen max-w-none rounded-none border-0 bg-ink p-0 text-cream sm:max-w-none" showCloseButton={false}>
          <DialogTitle className="sr-only">Room code {code}</DialogTitle>
          <DialogDescription className="sr-only">Scan the QR code or go to {inviteHost()}/join and type the code.</DialogDescription>
          <div className="relative flex h-full flex-col items-center justify-center gap-[4vh] overflow-auto p-6">
            <DialogClose render={<Button variant="neutral" size="icon" className="absolute top-5 right-5 size-11" aria-label="Close big screen" />}>
              <XIcon />
            </DialogClose>
            <div className="flex items-center gap-3">
              <LogoMark alt="" className="size-12" />
              <p className="text-[clamp(1.25rem,3vw,2.25rem)] font-semibold">
                Go to <span className="text-main">{inviteHost()}/join</span>
              </p>
            </div>
            <CodeTiles code={code} size="xl" />
            <div className="flex flex-wrap items-center justify-center gap-[4vw]">
              <span className="rounded-2xl border-2 border-border bg-white p-3 shadow-shadow">
                <QrCode value={url} className="size-[min(28vh,15rem)]" label={`QR code for ${url}`} />
              </span>
              <p className="flex items-center gap-3 text-[clamp(1.25rem,3vw,2.5rem)] font-semibold tabular">
                <UsersIcon className="size-[1.2em]" />
                {playerCount} / {maxPlayers} in
              </p>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  )
}
