<p align="center"><img src="assets/banner.webp" width="100%" alt="TideMind: one memory for DeepSeek and Claude, in files you own. Notes float as lights over a glowing whirlpool, connected by lightning."></p>

<p align="center">
  <img src="assets/badge-version.svg" alt="Version 1.0.2">
  <img src="assets/badge-harness.svg" alt="For DeepSeek Harness 0.3 and 0.4">
  <img src="assets/badge-tests.svg" alt="318 automatic tests">
  <a href="LICENSE"><img src="assets/badge-licence.svg" alt="MIT licence"></a>
</p>

<p align="center"><a href="#install">Install</a> · <a href="#see-what-belongs-together">Map</a> · <a href="#ask-your-documents">Documents</a> · <a href="#skills-that-grow">Skills</a> · <a href="#keep-it-tidy">Links and health</a> · <a href="#share-a-folder">Share</a> · <a href="#connect-claude-code">Claude Code</a> · <a href="#privacy">Privacy</a> · <a href="#limits">Limits</a> · <a href="GUIDE.md">Full guide</a></p>

A new chat knows nothing about you. **TideMind gives your AI a memory that you can open, read and correct.** It is a plugin for DeepSeek Harness that keeps your wishes, decisions, projects and documents as plain Markdown files, and hands an AI the ones that fit the task.

<img src="assets/how-it-works.svg" width="100%" alt="What you tell an AI, your documents, your old chats and your Claude Code projects become notes in one folder on your PC. DeepSeek Harness, Claude Code and you all use that folder.">

- 📁 **Your files.** Every note is a `.md` file in a folder you choose. Open it in any editor, or in Obsidian.
- 🤝 **Two AIs, one memory.** What you tell DeepSeek is there for Claude Code, and the other way round.
- ✍️ **It looks after itself.** The AI saves and updates notes about your work without asking each time. You see every change and can undo it.
- 📄 **Reads documents.** PDF, Word and web pages, also scanned pages, with page numbers.
- 💬 **Remembers old chats.** Search what was said before, and go back to it.
- 🧭 **Brings in Claude Code projects.** Their notes stay up to date.
- 🩺 **Finds contradictions.** Two prices for the same thing? You choose the right one.
- 🛡️ **Learns from mistakes.** What helped twice becomes a skill that knows on which PC it works.
- 📦 **Shares safely.** Make one file from a folder. Private details are shown and hidden first.
- 🧠 **Not tied to one model.** It works through the model you choose in DeepSeek Harness. So far it is tested with DeepSeek.

## Install

You need [Git](https://git-scm.com/downloads).

1. In DeepSeek Harness, open **Plugins → Add plugin**.
2. Paste this link and add it:
   ```
   https://github.com/gmx369x/dsh-tidemind
   ```
3. Quit the app completely, including its tray icon, then open it again.

Click **TideMind** on the left. Then tell DeepSeek something worth keeping, for example: *"Remember: always show prices in rupees."* A light appears on the map.

## See what belongs together

Each light is a note. Lightning runs along the links. Dark rings are keywords that several notes share. TideMind finds them on your PC, without any AI.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/focus-dark.webp">
  <img src="assets/focus-light.webp" width="100%" alt="The map in TideMind. The note Order page is chosen and only the notes one step away are shown, joined by lightning. The note itself is open on the right.">
</picture>

Drag to turn the storm. Choose **1 step**, **2 steps** or **3 steps** to see only what is near one note. The slider goes back in time. If you switched motion off in Windows, the picture stands still.

## Ask your documents

Drop PDF files, Word files, web pages or a whole folder on the page. Headings, lists and tables stay, and long files are cut at pages. Then ask, in a normal chat: *"What does section 2.3 of my rose guide say, and on which page?"*

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/document-dark.webp">
  <img src="assets/document-light.webp" width="100%" alt="A 24-page PDF in TideMind. Page 9 shows section 2.3 about clay soil. Lightning connects the document with notes and keywords about roses.">
</picture>

Your originals are never changed. Scanned pages are read by the text reader of Windows, on your PC.

## Skills that grow

When something on your PC stops the AI, TideMind remembers what helped. Next time the AI gets the way out at once.

**Mistake → Lesson → Skill → Shield.** A lesson that helped twice becomes a skill. A shield sees that the trouble is back before the AI runs into it.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/skills-dark.webp">
  <img src="assets/skills-light.webp" width="100%" alt="The Skills panel. A skill about temporary folders worked 6 times on this PC and needs 1 try instead of 3.5. On the map skills have bright cores.">
</picture>

A skill knows on which PC it worked, and says "not tried" on another one. All lessons and skills together cost at most 300 tokens per chat, with 10 or 10,000 of them. The numbers in the picture are invented.

## Keep it tidy

**Links** shows notes that name each other but are not linked. One click links them. While you write, type `[[` for a note or `#` for a keyword.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/links-dark.webp">
  <img src="assets/links-light.webp" width="100%" alt="The Links panel. It shows notes that name each other, each with a Link button, and below them a list of keywords.">
</picture>

**Health** finds contradictions, notes that say the same, dates that have passed and links that lead nowhere. It is free.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/health-dark.webp">
  <img src="assets/health-light.webp" width="100%" alt="The Health panel at 94 percent. Two notes give a different price for delivery, and a button on each says This is right.">
</picture>

## Share a folder

TideMind makes one ZIP file from the folder you choose. Before that, it shows you the names, addresses, phone numbers and other private details it found. You decide what is hidden. Nothing is sent: you give the file to somebody yourself.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/share-dark.webp">
  <img src="assets/share-light.webp" width="100%" alt="The Share panel. A name, an email address and a phone number were found, each with the choice Hide or Keep.">
</picture>

A pack from somebody else goes to its own folder. Lines that read like orders to an AI are shown to you first.

## Connect Claude Code

Open **TideMind → Settings** and click **Connect Claude**. Then start a new Claude chat. To bring in what Claude already knows, open **Add files → Bring in from Claude** and choose the projects.

**Disconnect** undoes it. Do this before you remove TideMind.

## What it costs

Saving, search, the map, documents, keywords, skills and the health check need no AI. The three tools and their guide add about 1,200 tokens to a chat, plus the notes that fit. Two buttons use an AI, and they show the price first when they know it.

## Privacy

- The notes are on your PC. TideMind sends nothing by itself.
- What an AI reads becomes part of your chat with it, so it goes to the company behind that AI.
- For each folder you choose who may read it: both, DeepSeek Harness, Claude, or only you.
- These rules bind TideMind. An AI that may read files on your PC could still open the folder itself.
- Notes that look like they hold a password or a key are refused. This is a safety net, not a promise.

## Limits

- **Very new.** Tested on Windows only.
- An AI can write something wrong in a note about your work. Look at **Changes** now and then.
- Search finds words, not meanings. The health check compares words too, so it misses some contradictions.
- The check for private details finds patterns. Read the notes before you share a file.
- Pictures, charts and formulas in documents are not kept.

More about every part is in the [full guide](GUIDE.md).

## The Tide family

| Plugin | What it does |
| --- | --- |
| **TideMind** | Remembers |
| [TideCheck](https://github.com/gmx369x/dsh-tidecheck) | Checks code before DeepSeek calls it done. The mistakes it finds become lessons in TideMind |
| [TideLight](https://github.com/gmx369x/dsh-tidelight) | A theme of glass, light and water |

Each one works without the others.

## For developers

Plain JavaScript, no build step. Run the tests with `npm test` (Node.js 22.15 or newer). Changes are listed in [CHANGELOG.md](CHANGELOG.md). Found a problem? [Open an issue](https://github.com/gmx369x/dsh-tidemind/issues) and remove private text from anything you paste.

## Licence

[MIT](LICENSE). PDF files are read with [PDF.js](https://mozilla.github.io/pdf.js/) by Mozilla ([Apache 2.0](lib/pdfjs/LICENSE)), which is part of the package. TideMind is an independent plugin. It is not made or endorsed by DeepSeek, Anthropic or Obsidian. The notes in the pictures are invented.
