# THURSDAY Background Tab Helper

This optional Chrome extension lets THURSDAY open a requested website automatically in an **inactive background tab**, so the THURSDAY tab stays in front.

## One-time installation

1. Download `thursday-browser-helper.zip` from the THURSDAY website.
2. Extract the ZIP to a folder on your Mac.
3. In Chrome, open `chrome://extensions`.
4. Turn on **Developer mode**.
5. Choose **Load unpacked** and select the extracted folder (the folder containing `manifest.json`).
6. Refresh the THURSDAY website.

Then say or type: **“THURSDAY, open Spotify.”** The site should open in a background tab without requiring you to click a link.

## What it can access

- The helper runs only on the THURSDAY GitHub Pages website.
- It receives only a URL command from THURSDAY and opens that URL in a background tab.
- It does not read page contents, passwords, browsing history, or form entries on other websites.
- It allows only public HTTP/HTTPS URLs and rejects local/private network destinations.

## Display note

Chrome creates the new tab in the current browser window and leaves it inactive. A normal website or this helper cannot reliably choose a particular physical monitor. You can move the Chrome window to another monitor yourself.

To remove the helper, open `chrome://extensions` and select **Remove** on THURSDAY Background Tab Helper.


## Music controls (v1.2.0)

The helper can receive playback commands from the THURSDAY website and send Play/Pause to an open Spotify Web Player or YouTube tab. It does not read passwords or account credentials. Spotify playlist access and full Spotify account playback control still require Spotify's own account authorisation; YouTube/Spotify playback may need one manual Play click first because browsers restrict script-started audio.

After updating this helper, open `chrome://extensions`, enable Developer mode, and click **Reload** on THURSDAY Background Tab Helper. Re-approve the new Spotify and YouTube site permissions if Chrome asks. Keep the Spotify or YouTube tab open while using voice commands.


## Floating assistant button (v1.5.0)

A compact THURSDAY orb stays fixed at the bottom-right of ordinary HTTP/HTTPS pages. Click it to open THURSDAY in its own tab or explicitly send the current page's visible text for a spoken summary. Page text is not collected automatically. Passwords and form field values are not read. The extension requests access to websites so it can display the button across tabs; you can disable or remove it from `chrome://extensions`.

After downloading an updated helper ZIP, extract it and either use **Load unpacked** with the new folder or replace the existing folder and click **Reload** on `chrome://extensions`.
