# Argus Second Eye website

[English](https://argussecondeye.cahitkarahan.com/) · [Türkçe](https://argussecondeye.cahitkarahan.com/tr/) · [Windows application](https://github.com/theomgdev/Argus-Second-Eye/tree/main)

GitHub Pages serves this branch from its root. Updating `web` deploys the website without publishing a Windows build. Keep the CNAME and .nojekyll files at the root.

## Preview

Run `python -m http.server 8080 --bind 127.0.0.1` from this checkout and open `http://127.0.0.1:8080/` or `http://127.0.0.1:8080/tr/`. No build step, package manager or API token is needed.

Both pages are static. Keep the same section IDs in both languages. The language switch preserves the selected section. Check the mobile menu, screenshot zoom, sample query, download choices and FAQ on both pages before publishing.

## Releases

The download section uses the public GitHub Releases API. It only constructs direct links when all four executable names, the checksums and the source record match a single published version here. The source revision and Actions run come from that release. If the API is unavailable or the file format changes, the page links to GitHub Releases. No executable is stored on this branch.

## Credits

Cahit Karahan maintains this independent fork of [Argus](https://github.com/Ray-lea/Argus). The application icon and sample screenshot come from the [application branch](https://github.com/theomgdev/Argus-Second-Eye/tree/main). Site code is available under [AGPL-3.0-or-later](LICENSE). The locally hosted [Mona Sans](assets/Mona-Sans-OFL.txt) and [Literata](assets/Literata-OFL.txt) fonts retain their respective licenses.
