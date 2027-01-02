(() => {
  try {
    const prefs = JSON.parse(localStorage.getItem("cramrumble.prefs") || "{}")
    const theme = prefs.theme === "light" || prefs.theme === "dark" ? prefs.theme : "system"
    if (theme === "dark" || (theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches)) {
      document.documentElement.classList.add("dark")
      document.documentElement.style.colorScheme = "dark"
    }
  } catch {
    /* storage unavailable */
  }
})()
