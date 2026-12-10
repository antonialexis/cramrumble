import { useSyncExternalStore } from "react"

/**
 * Tiny History API router: the app has three pages, which doesn't justify a
 * routing dependency. `navigate()` pushes a URL and notifies subscribers.
 */
const NAV_EVENT = "cramrumble:navigate"

function subscribe(fn) {
  window.addEventListener("popstate", fn)
  window.addEventListener(NAV_EVENT, fn)
  return () => {
    window.removeEventListener("popstate", fn)
    window.removeEventListener(NAV_EVENT, fn)
  }
}

const getPath = () => window.location.pathname

export function usePathname() {
  return useSyncExternalStore(subscribe, getPath, () => "/")
}

export function navigate(to, { replace = false } = {}) {
  const url = new URL(to, window.location.href)
  if (url.pathname + url.search + url.hash === window.location.pathname + window.location.search + window.location.hash)
    return
  window.history[replace ? "replaceState" : "pushState"](null, "", url)
  window.dispatchEvent(new Event(NAV_EVENT))
}

/** Same-origin link that navigates without a page reload. */
export function Link({ to, onClick, replace, ...props }) {
  return (
    <a
      href={to}
      onClick={(e) => {
        onClick?.(e)
        if (
          e.defaultPrevented ||
          e.button !== 0 ||
          e.metaKey ||
          e.ctrlKey ||
          e.shiftKey ||
          e.altKey ||
          props.target === "_blank"
        )
          return
        e.preventDefault()
        navigate(to, { replace })
      }}
      {...props}
    />
  )
}
