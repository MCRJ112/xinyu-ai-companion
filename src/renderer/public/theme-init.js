// Runs before the React bundle so the first paint already has the right theme.
// This prevents a light flash for dark-mode users and stale compositor layers.
;(() => {
  try {
    const params = new URLSearchParams(window.location.search)
    const queryTheme = params.get('theme')
    const stored = window.localStorage.getItem('xinyu-theme')
    const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches
    const mode =
      queryTheme === 'dark' || queryTheme === 'light'
        ? queryTheme
        : stored === 'dark' || stored === 'light'
          ? stored
          : systemDark
            ? 'dark'
            : 'light'
    document.documentElement.dataset.theme = mode
    document.documentElement.style.colorScheme = mode
  } catch {
    // A missing localStorage or matchMedia should not block the app.
  }
})()
