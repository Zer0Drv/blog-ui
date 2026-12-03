// Apply the saved appearance before the first paint, including anonymous SEO pages.
let blogTheme
try {
  blogTheme = localStorage.getItem('blog.ui.theme')
} catch {
  blogTheme = null
}
document.documentElement.dataset.theme =
  blogTheme === 'dark' || blogTheme === 'light'
    ? blogTheme
    : (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
