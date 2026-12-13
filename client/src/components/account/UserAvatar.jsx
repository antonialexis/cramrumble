import { initials } from "@/components/dashboard/format"
import { useAvatar } from "@/lib/avatar"
import { usePreferences } from "@/lib/preferences"
import { cn } from "@/lib/utils"

/** The signed-in user's Inkfolk portrait in a bordered neobrutalist frame. */
export function UserAvatar({ user, className }) {
  const [{ reducedMotion }] = usePreferences()
  const { src } = useAvatar(user, { motion: !reducedMotion })
  return (
    <span
      className={cn(
        "relative grid shrink-0 place-items-center overflow-hidden rounded-lg border-2 border-border bg-periwinkle text-sm font-bold text-ink",
        className,
      )}
    >
      {src ? (
        <img src={src} alt="" draggable={false} className="size-full object-cover" />
      ) : (
        <span aria-hidden="true">{initials(user?.username)}</span>
      )}
    </span>
  )
}
