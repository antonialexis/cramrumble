import MoonIcon from "@/components/icons/moon-icon"
import SunMoonIcon from "@/components/icons/sun-moon-icon"
import ToggleIcon from "@/components/icons/toggle-icon"

export const THEME_OPTIONS = [
  { value: "light", label: "Light", icon: SunMoonIcon },
  { value: "dark", label: "Dark", icon: MoonIcon },
  { value: "system", label: "System", icon: ToggleIcon },
]

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform)
export const MOD = isMac ? "⌘" : "Ctrl"
