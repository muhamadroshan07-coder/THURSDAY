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


## Gmail and website-wide orb (1.7.0)

- The THURSDAY orb is injected on ordinary HTTP and HTTPS pages, including Gmail, and is re-mounted if a site replaces its page root.
- Say "Open Gmail" to open or activate Gmail in the current Chrome window.
- Click the orb on Gmail (or another page) to launch THURSDAY with that tab as the reading source.
- Say "Read this page", "Read what's in it", or "Explain this email". For a full email, open the conversation first; inbox lists expose only visible sender, subject and snippet information.
- Reading is limited to visible rendered text. It does not access hidden messages, passwords, private form values or perform email actions.
- Chrome does not permit content scripts on browser-internal pages such as chrome:// pages or the Chrome Web Store.


## Browser awareness and YouTube (1.8.0)

Voice commands supported from THURSDAY:
- "Show my current tabs" — list website tabs in the current Chrome window and identify the active tab.
- "What am I seeing?" / "What kind of tab am I using?" — inspect and explain the visible active/source page.
- "Read this page" / "Read this email" — explain visible page content; open a Gmail conversation first for the full visible message body.
- "Read all my current tabs" — review up to 12 normal website tabs and describe each. Chrome site access must be allowed; inaccessible tabs are reported.
- "Find / choose / open a video about [topic]" — search YouTube and open the best visible matching video result. If a confident match is not available, THURSDAY opens the YouTube results page instead.

THURSDAY reads visible rendered text only. It does not read hidden content, passwords or form values, and does not send, delete or modify emails. Browser-internal pages such as chrome:// pages cannot be inspected.
