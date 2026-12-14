import ChevronsUpDownIcon from "@/components/icons/chevrons-up-down-icon"
import LogOutIcon from "@/components/icons/log-out-icon"
import PaletteIcon from "@/components/icons/palette-icon"
import SettingsIcon from "@/components/icons/settings-icon"
import { Snap } from "@/components/icons/Snap"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Kbd } from "@/components/ui/kbd"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { usePreferences } from "@/lib/preferences"
import { cn } from "@/lib/utils"

import { MOD, THEME_OPTIONS } from "./options"
import { UserAvatar } from "./UserAvatar"

/** Shared by the label rows that fade when the rail collapses (see Sidebar). */
const fade =
  "whitespace-nowrap transition-[opacity,translate] duration-200 ease-(--ease-out-strong) delay-[180ms] group-data-collapsed/rail:pointer-events-none group-data-collapsed/rail:-translate-x-1.5 group-data-collapsed/rail:opacity-0 group-data-collapsed/rail:delay-0 motion-reduce:transition-none"

function Menu({ user, side, align, sideOffset, onAvatar, onSettings, onLogout }) {
  const [prefs, setPrefs] = usePreferences()
  return (
    <DropdownMenuContent
      side={side}
      align={align}
      sideOffset={sideOffset}
      className="w-[min(16.5rem,calc(100vw-1.5rem))] rounded-xl bg-background p-1.5 shadow-shadow"
    >
      <div className="flex items-center gap-3 rounded-lg border-2 border-border bg-secondary-background p-2.5">
        <UserAvatar user={user} className="size-11 rounded-lg shadow-brutal-sm" />
        <div className="min-w-0">
          <p className="truncate text-sm font-bold" title={user.username}>
            @{user.username}
          </p>
          <p className="truncate text-xs text-muted" title={user.email}>
            {user.email}
          </p>
        </div>
      </div>

      <DropdownMenuGroup className="mt-1.5">
        <DropdownMenuItem onClick={onAvatar} className="h-9">
          <Snap icon={PaletteIcon} /> Change avatar
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onSettings} className="h-9">
          <Snap icon={SettingsIcon} /> Settings
          <DropdownMenuShortcut className="tracking-normal">
            <Kbd className="h-5 border-current/30 bg-transparent px-1 text-[11px] text-current">{MOD} ,</Kbd>
          </DropdownMenuShortcut>
        </DropdownMenuItem>
      </DropdownMenuGroup>

      <DropdownMenuSeparator className="my-1.5" />

      <DropdownMenuGroup>
        <DropdownMenuLabel className="px-2 pt-0.5 pb-1 text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
          Theme
        </DropdownMenuLabel>
        <DropdownMenuRadioGroup value={prefs.theme} onValueChange={(theme) => setPrefs({ theme })}>
          {THEME_OPTIONS.map((t) => (
            <DropdownMenuRadioItem key={t.value} value={t.value} closeOnClick={false} className="h-9">
              <Snap icon={t.icon} />
              {t.label}
              {t.value === "system" && (
                <span className="ml-auto text-xs text-current/60 capitalize">{prefs.resolvedTheme}</span>
              )}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuGroup>

      <DropdownMenuSeparator className="my-1.5" />

      <DropdownMenuItem
        onClick={onLogout}
        className="h-9 data-highlighted:bg-tomato data-highlighted:text-white hover:bg-tomato hover:text-white focus:bg-tomato focus:text-white"
      >
        <Snap icon={LogOutIcon} /> Log out
      </DropdownMenuItem>
    </DropdownMenuContent>
  )
}

/**
 * The account card at the top of the sidebar. Clicking it opens the profile
 * menu: change avatar, settings, theme and log out. Collapsed to the icon
 * rail, only the portrait shows (with a tooltip).
 */
export function ProfileCard({ user, collapsed, mode, onAvatar, onSettings, onLogout }) {
  return (
    <DropdownMenu>
      <Tooltip disabled={!collapsed}>
        <TooltipTrigger
          render={
            <DropdownMenuTrigger
              render={<button type="button" data-no-vfx aria-label={`Account menu for @${user.username}`} />}
            />
          }
          className={cn(
            "group/card flex h-14 w-full shrink-0 items-center rounded-xl border-2 border-border bg-secondary-background text-left outline-none shorter:h-12",
            "transition-[translate,box-shadow,background-color] duration-150 ease-(--ease-out-strong) hover:-translate-x-px hover:-translate-y-px hover:shadow-brutal-sm",
            "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 data-popup-open:translate-0 data-popup-open:bg-main data-popup-open:text-ink data-popup-open:shadow-none",
          )}
        >
          <span className="grid w-11 shrink-0 place-items-center self-stretch">
            <UserAvatar user={user} className="size-9 shadow-brutal-sm shorter:size-8" />
          </span>
          <span className={cn("min-w-0 flex-1 pl-1.5", fade)}>
            <span className="block truncate text-sm font-bold">@{user.username}</span>
            <span className="block truncate text-xs text-muted group-data-popup-open/card:text-ink/70">{user.email}</span>
          </span>
          <Snap icon={ChevronsUpDownIcon} className={cn("mr-2.5", fade)} />
        </TooltipTrigger>
        <TooltipContent side="right" sideOffset={12} className="bg-ink font-bold text-cream">
          Account
        </TooltipContent>
      </Tooltip>
      <Menu
        user={user}
        side={mode === "rail" ? "right" : "bottom"}
        align="start"
        sideOffset={mode === "rail" ? 14 : 8}
        onAvatar={onAvatar}
        onSettings={onSettings}
        onLogout={onLogout}
      />
    </DropdownMenu>
  )
}

/** Compact portrait button for the top bar on phones and tablets. */
export function ProfileButton({ user, className, onAvatar, onSettings, onLogout }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<button type="button" data-no-vfx aria-label={`Account menu for @${user.username}`} />}
        className={cn(
          "shrink-0 rounded-base outline-none transition-[translate,box-shadow] duration-150 ease-(--ease-out-strong)",
          "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 data-popup-open:translate-x-[2px] data-popup-open:translate-y-[2px]",
          className,
        )}
      >
        <UserAvatar user={user} className="size-10 rounded-base shadow-shadow" />
      </DropdownMenuTrigger>
      <Menu user={user} side="bottom" align="end" sideOffset={8} onAvatar={onAvatar} onSettings={onSettings} onLogout={onLogout} />
    </DropdownMenu>
  )
}
