import { toast } from "@/components/ui/toast"

/** Placeholder for screens that are not built yet. */
export function comingSoon(title, description) {
  toast.add({
    title,
    description: description ?? "This screen is next on the build list.",
    type: "info",
  })
}
