/* oxlint-disable react/only-export-components -- every export is a component made by snap() */
/**
 * Every icon in the app comes from here, and every one is a Snapicon
 * (snapicon.dev). Names match the ones the components already used, so a
 * screen imports `{ ArrowRightIcon }` from "@/components/icons" and gets the
 * animated Snapicon version.
 *
 * Each icon animates when the control it sits in (button, link, menu item…)
 * is hovered or focused, not only the glyph itself, and stays still when
 * motion is reduced. Size it with a class (size-4) or `size`, like before.
 */
import { useEffect, useId, useRef } from "react"

import { isReducedMotion } from "@/lib/preferences"
import { cn } from "@/lib/utils"

import AlarmClock from "./alarm-clock-icon"
import AlertTriangle from "./alert-triangle-icon"
import ArrowLeftBack from "./arrow-left-back"
import ArrowRefreshCw from "./arrow-refresh-cw"
import ArrowRight from "./arrow-right-icon"
import ArrowUpNudge from "./arrow-up-nudge"
import AtSign from "./at-sign-icon"
import BarChart from "./bar-chart-icon"
import Bookmark from "./bookmark-icon"
import Check from "./check-icon"
import CheckCheck from "./check-check-icon"
import ChevronDown from "./chevron-down-icon"
import ChevronLeft from "./chevron-left-icon"
import ChevronRight from "./chevron-right-icon"
import ChevronUp from "./chevron-up-icon"
import ChevronsUpDown from "./chevrons-up-down-icon"
import CircleCheck from "./circle-check-icon"
import CircleX from "./circle-x-icon"
import Clipboard from "./clipboard-icon"
import Close from "./close-icon"
import Copy from "./copy-icon"
import Edit from "./edit-icon"
import EmojiSmile from "./emoji-smile"
import Eye from "./eye-icon"
import EyeOff from "./eye-off-icon"
import FileStack from "./file-stack-icon"
import FileText from "./file-text-icon"
import Flag from "./flag-icon"
import Flame from "./flame-icon"
import FolderOpen from "./folder-open-icon"
import Gauge from "./gauge-icon"
import Grid from "./grid-icon"
import Heart from "./heart-icon"
import History from "./history-icon"
import Headphones from "./headphones-icon"
import Info from "./info-icon"
import Layers from "./layers-icon"
import Lightbulb from "./lightbulb-icon"
import Lock from "./lock-icon"
import LogOut from "./log-out-icon"
import Mail from "./mail-icon"
import Menu from "./menu-icon"
import Plus from "./plus-icon"
import Megaphone from "./megaphone-icon"
import Repeat from "./repeat-icon"
import RotateCcw from "./rotate-ccw-icon"
import Scissors from "./scissors-icon"
import Search from "./search-icon"
import Send from "./send-icon"
import Shuffle from "./shuffle-icon"
import Sparkles from "./sparkles-icon"
import Star from "./star-icon"
import Target from "./target-icon"
import TextBold from "./text-bold"
import Ticket from "./ticket-icon"
import Trash2 from "./trash-2-icon"
import Upload from "./upload-icon"
import Users from "./users-icon"
import VerifiedSeal from "./verified-seal"
import Wallet from "./wallet-icon"
import Zap from "./zap-icon"

const HOST =
  "button,a,label,summary,[role=button],[role=tab],[role=menuitem],[role=menuitemradio],[role=menuitemcheckbox],[role=radio],[role=option],[role=switch],[data-snap-host]"

function snap(Icon, name, { still = false } = {}) {
  function SnapIcon({ size = 24, strokeWidth = 2, className, ...props }) {
    const id = useId()
    const api = useRef(null)

    useEffect(() => {
      if (still) return
      const svg = document.querySelector(`[data-snap="${CSS.escape(id)}"]`)
      const host = svg?.closest(HOST)
      if (!host) return
      // Keyboard focus animates too, but focus handed back by a closing dialog or menu does not.
      const on = (e) => {
        if (isReducedMotion()) return
        if (e.type === "focusin" && !host.matches(":focus-visible")) return
        api.current?.startAnimation?.()
      }
      const off = () => api.current?.stopAnimation?.()
      host.addEventListener("pointerenter", on)
      host.addEventListener("pointerleave", off)
      host.addEventListener("focusin", on)
      host.addEventListener("focusout", off)
      return () => {
        host.removeEventListener("pointerenter", on)
        host.removeEventListener("pointerleave", off)
        host.removeEventListener("focusin", on)
        host.removeEventListener("focusout", off)
      }
    }, [id, still])

    return (
      <Icon
        ref={api}
        data-snap={id}
        aria-hidden="true"
        focusable="false"
        trigger="manual"
        size={size}
        strokeWidth={strokeWidth}
        className={cn("shrink-0", className)}
        {...props}
      />
    )
  }
  SnapIcon.displayName = name
  return SnapIcon
}

/* Plain shapes, not pictograms: radio dots, list bullets, ellipses and drag handles. */
function shape(children, name) {
  function Shape({ size = 24, className, ...props }) {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
        focusable="false"
        className={cn("shrink-0", className)}
        {...props}
      >
        {children}
      </svg>
    )
  }
  Shape.displayName = name
  return Shape
}

export const AlertTriangleIcon = snap(AlertTriangle, "AlertTriangleIcon")
export const AlertCircleIcon = AlertTriangleIcon
export const TriangleAlertIcon = AlertTriangleIcon
export const ArrowLeftIcon = snap(ArrowLeftBack, "ArrowLeftIcon")
export const ArrowLeft = ArrowLeftIcon
export const ArrowRightIcon = snap(ArrowRight, "ArrowRightIcon")
export const AtSignIcon = snap(AtSign, "AtSignIcon")
export const BookOpenIcon = snap(Bookmark, "BookOpenIcon")
export const CheckIcon = snap(Check, "CheckIcon")
export const ChevronDownIcon = snap(ChevronDown, "ChevronDownIcon")
export const ChevronLeftIcon = snap(ChevronLeft, "ChevronLeftIcon")
export const ChevronsLeftIcon = ChevronLeftIcon
export const ChevronRightIcon = snap(ChevronRight, "ChevronRightIcon")
export const ChevronUpIcon = snap(ChevronUp, "ChevronUpIcon")
export const ChevronsUpIcon = snap(ArrowUpNudge, "ChevronsUpIcon")
export const ChevronsUpDownIcon = snap(ChevronsUpDown, "ChevronsUpDownIcon")
export const CircleCheckIcon = snap(CircleCheck, "CircleCheckIcon")
export const ClipboardPasteIcon = snap(Clipboard, "ClipboardPasteIcon")
export const CopyIcon = snap(Copy, "CopyIcon")
export const CrownIcon = snap(Star, "CrownIcon")
export const EyeIcon = snap(Eye, "EyeIcon")
export const EyeOffIcon = snap(EyeOff, "EyeOffIcon")
export const FileTextIcon = snap(FileText, "FileTextIcon")
export const FileTypeIcon = snap(FileStack, "FileTypeIcon")
export const FlameIcon = snap(Flame, "FlameIcon")
export const FolderOpenIcon = snap(FolderOpen, "FolderOpenIcon")
export const GaugeIcon = snap(Gauge, "GaugeIcon")
export const BarChartIcon = snap(BarChart, "BarChartIcon")
export const CheckCheckIcon = snap(CheckCheck, "CheckCheckIcon")
export const HeartIcon = snap(Heart, "HeartIcon")
export const HistoryIcon = snap(History, "HistoryIcon")
export const StarIcon = CrownIcon
export const HeadphonesIcon = snap(Headphones, "HeadphonesIcon")
export const SendIcon = snap(Send, "SendIcon")
export const HandCoinsIcon = snap(Wallet, "HandCoinsIcon")
export const InfoIcon = snap(Info, "InfoIcon")
export const LayersIcon = snap(Layers, "LayersIcon")
export const LayoutDashboardIcon = snap(Grid, "LayoutDashboardIcon")
export const LightbulbIcon = snap(Lightbulb, "LightbulbIcon")
export const LockIcon = snap(Lock, "LockIcon")
export const LogOutIcon = snap(LogOut, "LogOutIcon")
export const MailIcon = snap(Mail, "MailIcon")
// Still: its animation turns the bars into an X, which would read as "close".
export const MenuIcon = snap(Menu, "MenuIcon", { still: true })
export const PanelLeftIcon = MenuIcon
export const OctagonXIcon = snap(CircleX, "OctagonXIcon")
export const PartyPopperIcon = snap(EmojiSmile, "PartyPopperIcon")
export const PencilLineIcon = snap(Edit, "PencilLineIcon")
export const PlusIcon = snap(Plus, "PlusIcon")
export const RadioTowerIcon = snap(Megaphone, "RadioTowerIcon")
export const RefreshCwIcon = snap(ArrowRefreshCw, "RefreshCwIcon")
export const RepeatIcon = snap(Repeat, "RepeatIcon")
export const RotateCcwIcon = snap(RotateCcw, "RotateCcwIcon")
export const ScissorsIcon = snap(Scissors, "ScissorsIcon")
export const SearchIcon = snap(Search, "SearchIcon")
export const ShuffleIcon = snap(Shuffle, "ShuffleIcon")
export const SparklesIcon = snap(Sparkles, "SparklesIcon")
export const FlagIcon = snap(Flag, "FlagIcon")
export const SwordsIcon = FlagIcon
export const TargetIcon = snap(Target, "TargetIcon")
export const TicketIcon = snap(Ticket, "TicketIcon")
export const TimerIcon = snap(AlarmClock, "TimerIcon")
export const Trash2Icon = snap(Trash2, "Trash2Icon")
export const TrophyIcon = snap(VerifiedSeal, "TrophyIcon")
export const TypeIcon = snap(TextBold, "TypeIcon")
export const UploadIcon = snap(Upload, "UploadIcon")
export const UsersIcon = snap(Users, "UsersIcon")
export const XIcon = snap(Close, "XIcon")
export const ZapIcon = snap(Zap, "ZapIcon")

/** Spinner: the refresh arrows turning continuously. */
export function Loader2Icon({ className, ...props }) {
  return <RefreshCwIcon className={cn("animate-spin motion-reduce:animate-none", className)} {...props} />
}

export const CircleIcon = shape(<circle cx="12" cy="12" r="10" />, "CircleIcon")
export const DotIcon = shape(<circle cx="12" cy="12" r="3" />, "DotIcon")
export const MoreHorizontalIcon = shape(
  <>
    <circle cx="5" cy="12" r="2" />
    <circle cx="12" cy="12" r="2" />
    <circle cx="19" cy="12" r="2" />
  </>,
  "MoreHorizontalIcon",
)
export const GripVerticalIcon = shape(
  <>
    {[5, 12, 19].map((y) => (
      <g key={y}>
        <circle cx="9" cy={y} r="1.6" />
        <circle cx="15" cy={y} r="1.6" />
      </g>
    ))}
  </>,
  "GripVerticalIcon",
)

// Short spellings some components use.
export {
  CheckIcon as Check,
  ChevronDownIcon as ChevronDown,
  ChevronLeftIcon as ChevronLeft,
  ChevronRightIcon as ChevronRight,
  ChevronUpIcon as ChevronUp,
  CircleIcon as Circle,
  DotIcon as Dot,
  GripVerticalIcon as GripVertical,
  MoreHorizontalIcon as MoreHorizontal,
  SearchIcon as Search,
  XIcon as X,
}
export { ArrowRightIcon as ArrowRight }
