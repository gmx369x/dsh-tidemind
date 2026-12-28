# TideMind: the full guide

Everything TideMind does, in detail. The short version is in the [README](README.md).

- **Your files.** Every note is a plain `.md` file in a folder you choose. You can open the same folder in Obsidian.
- **One memory, two AIs.** What you tell DeepSeek is there for Claude Code too, and the other way round.
- **It manages itself.** The AI saves, corrects and updates notes about your work without asking you each time. You see every change and can undo it. If you prefer to approve notes first, switch this off in Settings.
- **Your wishes stay your own words.** In `Me` and `Preferences`, only a sentence you wrote is saved, word for word. TideMind cannot see your chats with Claude, so Claude's notes for these two folders wait in the inbox.
- **Every change can be undone**, whoever made it.
- **You see what belongs together.** Your notes float over a whirlpool, under a storm. Lightning runs along the links between them. Keywords that stand in several notes connect them, like tags in Obsidian. TideMind finds them on your PC, without any AI. Drag to turn and tilt the picture. If you switched motion off in Windows, the picture stands still.

## What DeepSeek gets

| When | What | Limit |
| --- | --- | --- |
| Start of a chat | Your notes in `Me` and `Preferences` | 2,000 letters, once |
| New task | Lessons, notes and old chats that fit it | 3 lessons, 3 other notes and 2 old chats, each once per chat |
| An error of the computer, such as "Permission denied" | The lesson or skill about it, if you have one | 1 per task |
| Start of a chat, when a known trouble is back | What it is and what helped last time | Once per chat |
| When it asks | Search, open and save | 3 tools |

The tools and their guide add about 1,200 tokens to a chat. Lessons and skills together add at most 300 more, however many you have. You can switch the first three off in Settings.

## Folders

`Me`, `Preferences`, `Ideas`, `Projects`, `Decisions`, `Documents`, `Lessons`, `Skills`, `Tools`, `Conversations`, and any folder you add. Connect notes with `[[Title]]` or a `#keyword`. An idea can be new, chosen or dropped, with the reason.

### Links and keywords

- Type `[[` in a note to choose another note, or `#` to choose a keyword.
- **Links** shows notes that name each other but are not linked yet. **Link** makes the name a link. The cross stops the suggestion.
- **Rename** gives a note a new title. All links to it follow. Notes from packs keep their titles.
- Choose a keyword to rename it, join it with another one or hide it. TideMind changes a `#keyword` in your own notes, never in PDF or Word files.
- **Show on the map** leaves only the chosen note and what is one, two or three steps away.

## Add PDF files, Word files and web pages

Open TideMind and drop files, or a whole folder, anywhere on the page. Or click **Add files**. Each file becomes a note in `Documents`, or in the folder you choose.

| What | How it is kept |
| --- | --- |
| Headings, lists, tables | As headings, lists and tables. A table over several pages repeats its first row on each page |
| Page numbers | The numbers you see: from the table of contents of a Word file, or as printed in a PDF. Otherwise the pages are counted. The AI names the file and the page |
| Long files | One overview note with links to its parts, cut at pages |
| Web pages | `.html`, or saved as one file (`.mhtml`). Scripts, menus and hidden text are left out. Nothing in the page runs, and nothing is loaded from the internet |
| Scanned pages | Read by the text reader of Windows, on your PC. The note says so, because such text can have mistakes |
| The same file again | Nothing happens. For a new version you choose: replace it, or keep both |

Your originals are never changed, nothing is sent anywhere, and one Undo takes a whole file out again. An AI can read these notes but cannot change them.

Not kept: pictures and charts, colours, and formulas in their form. Word files show page numbers only if they have a table of contents or if Word saved its page breaks in the file. Between two headings a number can be a little off. In PDFs with Urdu or Arabic, letters often get lost, so add the Word file if you have it. Old `.doc` files and files with a password get a clear message. The limits are 100 MB and 2,000 pages per file.

Web pages have no page numbers. If scripts fill a page when it opens, the file can be empty: open it in your browser, press Ctrl+P, choose **Save as PDF**, and add that. When a page keeps its styles in a separate file, TideMind cannot see which text they hide, so save it as one file.

## Old chats

Click **Chats** to search what was said in your old DeepSeek chats, or type in the search field at the top. You can read a chat there, or go back to it.

- **DeepSeek can search them too.** When a new task is like an old one, it gets the title of up to two old chats and what you asked there, and can open them.
- **A short note for each finished chat** is saved in `Conversations`: what you asked, what was answered to each message, how it ended, and which files changed. Text that you pasted is marked as pasted. A chat counts as finished after 30 minutes without a message. It is made on your PC, for free. Chats from before you installed this get a note only when you click **Write notes for them**.
- **A better note with AI** is possible for each chat. You see the price before it starts.
- **Claude Code chats** are off at first, because DeepSeek could then read what you told Claude. You can switch them on in Settings.
- Passwords and keys that TideMind recognises are left out of the search and the notes. This is a safety net, not a promise.
- The list is a copy that TideMind can rebuild at any time. Your chats are never changed. If you delete a chat, it leaves the search, but its note stays until you remove it.

Chats that you archived in DeepSeek Harness or Claude Code are not offered to an AI unasked. In a search they come last, with a warning.

## Health

Click **Health** to see what does not fit together in your notes.

| What it finds | What you can do |
| --- | --- |
| Two notes that say different things, such as two prices or "short" and "long" | Click **This is right**, and the other note is corrected |
| Two notes that say the same | Remove one |
| Dates that have passed, files that are gone, promises such as "next week" | Open the note, or say it is fine |
| Links to notes that do not exist | Write the note |
| Empty notes | Remove them |

This check runs on your PC and is free. When an AI saves a note that does not fit with another one, it is told at once. The check compares words, so it misses contradictions that need understanding, and now and then it shows two sentences that are both right. For the first, **Ask an AI to compare them** looks at the meaning. You see the price before it starts.

## Share a folder

Click **Share** and choose a folder. TideMind makes one ZIP file from its notes and puts it in Downloads. Nothing is sent. You send the file yourself.

Before the file is made, you see every private detail TideMind found, and choose **Hide** or **Keep**:

- Passwords, keys, PINs and card numbers are always hidden.
- Names, email addresses, phone numbers, addresses, dates of birth, passport and account numbers, private links, folders on your PC, hidden comments and links to notes outside the folder are hidden unless you keep them.
- Sentences about money, health or the law are shown to you, and stay unless you hide them.
- You can add your own words to hide, leave out notes, and read each note exactly as the other person gets it.

Who wrote a note, when, and in which chat stays with you. Pictures are not in the file.

**This check finds patterns, not meanings.** It can miss something, above all names without a "Mr", "my brother" or phone number next to them. Read the notes before you send the file.

## Add a pack from somebody else

Drop the ZIP file on the page. You see who it says it is from and can read every note first. Then its notes go to the folder `Packs`, never to `Me` or `Preferences`. A newer version can replace the old one, and your own changes stay. One click removes a pack again.

- Lines that read like orders to an AI, or like risky commands, are shown to you first. Then the AI may not read the pack unless you allow it.
- Hidden text is taken out. Programs in the ZIP are never unpacked.
- An AI is told that these notes were written by somebody else, and cannot change them. For a new task it gets at most one of them, after your own notes, and never one with such lines.
- TideMind cannot check who made a pack. Add packs only from people you trust.

A pack has up to 500 notes and 25 MB. Without TideMind, any text editor or Obsidian can read it.

## Skills

When something on your computer stops the AI, TideMind remembers it, and what helped. You do nothing for this.

1. **Mistake.** The same error stops the AI. TideMind keeps one tidied line of it on this PC. Only a command or tool that was really stopped counts, not a text about an error.
2. **Lesson.** The AI finds the way out and saves it. If it was found in another chat, TideMind looks for the explanation in your old chats. Without a clear one it writes nothing.
3. **Skill.** The lesson helped a second time. It moves to `Skills` by itself.
4. **Shield.** For four kinds of trouble, TideMind can see that it is back before the AI runs into it. When the AI opens the skill, it hears whether the trouble is there right now.

Open **Skills** to see them all.

- **It knows where it worked.** A skill counts its successes for each PC, with the system, the protection and the versions. On another PC it says "not tried on this PC". Where it failed, no AI gets it.
- **Name this PC**, and add places such as Office, if things differ there.
- **Copy its command** gives you `/tide-…`. Type it in a chat to use the skill yourself.
- **Let it sleep** and **Wake it up** decide whether an AI gets it. A skill that fails goes to sleep by itself.
- **Two PCs:** put the notes folder on both, for example with OneDrive. Each PC writes only its own proof.
- **A skill never gives permission.** The AI must still ask you before it changes settings or permissions, deletes, installs or sends something.
- **Forget them** removes the list of errors. Your lessons and skills stay.

Switch it off under **Settings → Learn from what stops it**.

## With TideCheck

When [TideCheck](https://github.com/gmx369x/dsh-tidecheck) 0.4.5 or newer finds a mistake and DeepSeek fixes it, TideMind saves a lesson. TideMind works without TideCheck too.

## Connect Claude Code

Open TideMind, then Settings, and click **Connect Claude**. Then start a new Claude chat. This adds one entry named `tidemind` to Claude's settings file (`.claude.json` in your user folder) and changes nothing else there. **Disconnect** removes it. Do this before you uninstall TideMind.

For other programs that support MCP servers, open **Connect another program** and copy the text.

## Bring in projects from Claude Code

Open TideMind, then **Add files**, and click **Bring in from Claude**. You see the Claude Code projects on this PC. For each one you can change the name, open the list to choose what comes in, and click **Bring in**.

Each project becomes a folder in `Projects` with:

- its text files: `CLAUDE.md`, `AGENTS.md`, `README.md`, the rules in `.claude/rules`, and any other `.md` file you tick
- what Claude remembers about the project
- one note with links to all of this and to its chats. For the chats, switch on **Search my Claude chats too**.

TideMind looks at these files again every ten minutes while DeepSeek Harness is open. A note you changed, moved or removed is left alone. **Stop updating** ends this for one project. Under **Changes**, one Undo takes the project back.

It all happens on your PC and costs nothing. Claude's own files are never changed, and passwords and keys are left out. The rule for `Projects` decides which AI may read these notes.

## Which AI models

TideMind works with every model you can choose in DeepSeek Harness, not only DeepSeek's. Saving, search, the health check and packs need no AI at all. The two buttons with AI use the model of your last chat. They know the price only for DeepSeek models, and say so for others.

## Privacy

- TideMind sends nothing by itself. Only the two buttons with AI send something, after you saw the price and clicked Start. Notes an AI reads become part of your chat with it, so they go to its company.
- For each folder you choose: both, DeepSeek Harness only, Claude only, or only you. "DeepSeek Harness" means the model you chose there, also if it is from another company. The rule for `Conversations` is also the rule for your old chats.
- These rules bind TideMind. An AI that may read files on your PC could still open the folder itself.
- TideMind refuses to save an AI's note that looks like it holds a password, key or card number. This is a safety net, not a promise.

## Limits

- An AI can write something wrong in a note about your work. Look at Changes now and then.
- Very new. Tested on Windows only.
- A success is counted when the same command works again after the AI had the lesson. That is a good sign, not a proof that the lesson was the reason.
- A lesson from an old chat was not checked by anybody. It says so, and names the chat.
- Search finds words, not meanings.
- Old chats and projects: only from DeepSeek Harness and Claude Code on this PC, not from the claude.ai website. Files of a project longer than 200,000 letters are left out.

MIT licence. PDF files are read with [PDF.js](https://mozilla.github.io/pdf.js/) by Mozilla (Apache 2.0), which is part of the package.
