import { useState } from "react"

import { CopyIcon, HeadphonesIcon, LightbulbIcon, SendIcon } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"
import { Link } from "@/lib/router"

import { Segmented } from "./Segmented"

/** Where support mail goes. Set VITE_SUPPORT_EMAIL in client/.env to change it. */
const SUPPORT_EMAIL = import.meta.env.VITE_SUPPORT_EMAIL || "support@cramrumble.app"

const TOPICS = [
  { value: "bug", label: "Something broke" },
  { value: "account", label: "My account" },
  { value: "idea", label: "An idea" },
]
const SUBJECT = { bug: "Bug report", account: "Account help", idea: "Feature idea" }
const PLACEHOLDER = {
  bug: "What were you doing, and what happened instead? A room code or quiz title helps.",
  account: "Tell us what's wrong with your account. Never send your password.",
  idea: "What would make CramRumble better for your study group?",
}
const MIN = 10

function Form({ user, onDone }) {
  const [topic, setTopic] = useState("bug")
  const [message, setMessage] = useState("")
  const [touched, setTouched] = useState(false)
  const short = message.trim().length < MIN

  const body = () =>
    [
      message.trim(),
      "",
      "—",
      `Username: @${user.username}`,
      `Email: ${user.email}`,
      `Page: ${window.location.pathname}`,
      `Browser: ${navigator.userAgent}`,
    ].join("\n")

  const send = (e) => {
    e.preventDefault()
    setTouched(true)
    if (short) return
    const subject = `[CramRumble] ${SUBJECT[topic]}`
    window.location.href = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body())}`
    toast.add({ title: "Opening your email app", description: `Your message is ready to send to ${SUPPORT_EMAIL}.`, type: "success" })
    onDone()
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${SUPPORT_EMAIL}\n\n${body()}`)
      toast.add({ title: "Copied", description: "Paste it into any email to reach support.", type: "success" })
    } catch {
      toast.add({ title: "Couldn't copy", description: `Email us at ${SUPPORT_EMAIL}.`, type: "error" })
    }
  }

  return (
    <form onSubmit={send} noValidate className="flex min-w-0 flex-col gap-5">
      <div className="flex min-w-0 flex-col gap-2">
        <p className="text-sm font-bold" id="support-topic">
          What's it about?
        </p>
        <Segmented label="Topic" value={topic} onChange={setTopic} options={TOPICS} size="sm" />
      </div>

      <div className="flex min-w-0 flex-col gap-2">
        <label htmlFor="support-message" className="text-sm font-bold">
          Message
        </label>
        <Textarea
          id="support-message"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          onBlur={() => setTouched(true)}
          placeholder={PLACEHOLDER[topic]}
          rows={5}
          aria-invalid={touched && short ? true : undefined}
          aria-describedby="support-hint"
          className="min-h-32 resize-y bg-background text-base sm:text-sm"
        />
        <p id="support-hint" className={touched && short ? "text-xs font-semibold text-danger" : "text-xs text-muted"}>
          {touched && short
            ? `Add a little more detail (at least ${MIN} characters).`
            : `We reply to ${user.email}, usually within a day.`}
        </p>
      </div>

      <div className="flex items-start gap-3 rounded-xl border-2 border-border bg-secondary-background p-3.5 text-sm">
        <LightbulbIcon className="mt-0.5 size-[18px] text-foreground" />
        <p className="text-muted">
          Quick answers are in the{" "}
          <Link to="/#faq" onClick={onDone} className="font-semibold text-foreground underline decoration-main decoration-2 underline-offset-4">
            FAQ
          </Link>
          .
        </p>
      </div>

      <DialogFooter className="flex-row flex-wrap items-center justify-between gap-2 border-t-2 border-border pt-4 sm:justify-between">
        <Button type="button" variant="neutral" className="gap-1.5" onClick={copy}>
          <CopyIcon className="size-4" /> Copy instead
        </Button>
        <div className="flex gap-2">
          <Button type="button" variant="neutral" onClick={onDone}>
            Cancel
          </Button>
          <Button type="submit" className="gap-1.5 font-bold">
            <SendIcon className="size-4" /> Send
          </Button>
        </div>
      </DialogFooter>
    </form>
  )
}

export function SupportDialog({ open, onOpenChange, user }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-1.5rem)] overflow-y-auto overscroll-contain rounded-2xl bg-background p-5 sm:max-w-lg sm:p-6">
        <DialogHeader className="pr-8 text-left">
          <DialogTitle className="flex items-center gap-2.5 text-2xl">
            <span className="grid size-9 place-items-center rounded-lg border-2 border-border bg-main text-ink shadow-brutal-sm">
              <HeadphonesIcon className="size-5" />
            </span>
            Contact support
          </DialogTitle>
          <DialogDescription className="text-muted">
            Tell us what's going on. Send opens your email app with everything filled in.
          </DialogDescription>
        </DialogHeader>
        {open && <Form user={user} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}
