# Changes

## 1.0.2 (29 December 2026)

- When an AI opens or finds a skill with a shield, TideMind looks again and says whether the trouble is there **right now**. The same goes for a skill you call with `/tide-`.
- A sentence that was only true on one day, such as "The app is closed now", is left out of new lessons from old chats. In the lessons you have, the AI sees the day it was written and that it may not be true any more. Your notes themselves are not changed.

## 1.0.1 (28 December 2026)

- **Reading about an error is no error any more.** An error text in a note, a file, a web page, a log or an old chat is not taken for a new trouble. Only a command or a tool that was really stopped counts. This also holds inside `run_code`, in the background, and on a PC in another language.
- Troubles that 1.0.0 wrote down by mistake go away by themselves. The true ones stay.
- If you ask about an old trouble, its skill is offered even when the trouble is not there right now, and the AI is told so.
- A skill counts as failed only when the same trouble stays. If the AI waits for your yes, that is no failure. If you call a skill by its name, it gets credit when it helps, also after a restart.
- A package that was missing only because the AI had not written that file yet no longer asks for a lesson.
- When TideMind reads many old chats, the chat that runs now is no longer forgotten, so its lesson gets its credit.
- **Changes** shows "You" when you made a skill with the button.

## 1.0.0 (28 December 2026)

- **Shield.** Four tests, written into TideMind, see whether a known trouble is there right now: a permission entry that blocks the tools, a missing program, a port in use, a missing package. They only read. If a trouble that stops all tools is back, the AI hears it with your first message, with what helped last time.
- A skill that fails goes to sleep. Of two for the same trouble, only the better one stays awake. One that is old and never helped rests until its trouble comes back. Your own notes stay as they are, and you can undo everything.
- **Skills** is a new panel. It shows where each skill worked, how many tries it saved, and which troubles are back. Give this PC a name, and choose a PC to see what is proven there.
- On the map a skill has a bright core that grows with its proof, and a ring if it has a shield. What does not fit goes dark.
- Skills from a pack sleep until you click **Use it**. They never bring their proof.

## 0.9.0

- A lesson that helped twice becomes a **skill** by itself, without any AI. You can also click **Make a skill**.
- A skill remembers on which PC, system and protection it worked. On another PC it says "not tried on this PC". Where it failed, it is not offered.
- Type `/tide-` in a chat to call a skill by name. The AI gets no list of them, so they cost nothing until you use one.
- Lessons and skills together cost at most 300 tokens per chat, with 10 or 10,000 of them.

## 0.8.0

- TideMind notices 16 kinds of trouble with the computer, across chats, and when the same thing works again.
- If the way out was found in another chat, TideMind looks it up in your old chats and writes one lesson, with the place it comes from. Without a clear explanation it writes nothing.
- When run_code itself is blocked, the way out stands in the hint, because the AI cannot open a note then.
- Only a tidied error line is kept, on this PC, without your file names. You can switch it off in Settings.

## 0.7.1

- An AI can open one section of a long document, such as "5.2". It gets only that section.
- Sub-agents get the lessons that fit their task, but nothing about you.
- Fixed: at the end of a page an AI could be told to go on with the same page.

## 0.7.0 (28 December 2026)

- Ask for a section by its number: "section 6.3", "chapter 4", "appendix C". TideMind finds the heading, its page and the text below it. Headings also count more in every search.
- Chats you archived in DeepSeek Harness or Claude Code are never offered to an AI unasked. When an AI searches, they come last and are marked as archived.
- An old chat that is offered unasked shows only what you asked there, not the old answer. When one of your documents fits the question, old chats are left out.
- Type `[[` to choose a note from a list, or `#` for a keyword.
- **Links** is a new panel. It shows notes that name each other but are not linked, and one click links them. It also lists all keywords with the number of their notes.
- Rename a keyword, or join two. In your own notes the `#keyword` changes too.
- Rename a note. All links to it follow, also when you move it to another folder.
- See only the chosen note and what is one, two or three steps away from it on the map.
- You can undo linking and renaming under Changes.

## 0.6.5 (27 December 2026)

- Keywords connect your notes on the map. TideMind finds names and subjects that stand in several notes, on your PC and without any AI. Click one to see its notes, or hide it. The button **Keywords** switches them all on or off.
- Write `#keyword` in a note, or `tags:` in its head, to add your own. An AI can add keywords when it saves a note.
- Lightning now runs along the links. It hits a note and jumps on to the next ones. If you switched motion off in Windows, everything stands still.
- Page numbers are the ones you see. In a Word file they come from the table of contents, or from the number a section starts with. In a PDF they come from the file or from the numbers printed on the pages. Before, pages were counted from the first one. Files that you added before keep their old numbers until you remove them and add them again.
- When an AI asks for a page without a mark of its own, it gets the one before it.

## 0.6.4 (27 December 2026)

- A long document is now one light on the map and one line in the folder list, with its number of pages. Before, each of its parts stood there with the same name. This counts for every kind of file: PDF, scanned PDF, Word, web page and pack. Files that you added before are shown the new way too.
- In the search, one long document no longer pushes all other notes out of the list. Long names in the folder list get a second line.
- Inside a long document, buttons lead to the part before, to all parts and to the next part.
- Long names on the map lose their middle, not their end, so that similar names can be told apart.
- Word files: a list item that goes on over the page no longer gets its number twice.
- Word files: a new section now counts as a new page. When Word counts more pages than it marked in the file, TideMind says how far a page number can be off.

## 0.6.3 (27 December 2026)

- When an AI opens the summary of a chat that still goes on, it gets the newest state. Before, it could be hours old.
- A chat that only asked about your notes gets no note of its own, and stands lower in the search. So a wrong answer cannot become a source for the next one.
- Notes of that kind from older versions are taken away once. One undo in Changes brings them back. Notes that you changed or asked for stay.
- An AI is told more clearly that what you asked or pasted is not a result, and to open the whole chat when the summary does not answer the question.
- Fixed: when you stopped the reading of a scanned PDF at the wrong moment, the text reader of Windows could stay open in the background.

## 0.6.2 (27 December 2026)

- The summary of a chat now says what was answered to each message, not only how the chat ended. No AI is asked for this.
- Text that you pasted is marked as pasted, so that nobody takes it for a result of the chat.
- When an AI opens a summary, it is told how to open the whole chat.
- Fixed: in DeepSeek chats with several messages, each request stood beside the answer before it.
- Summaries of before 0.6.2 are written again once. Notes that you changed stay as they are, and one undo in Changes takes it back.

## 0.6.1 (27 December 2026)

- Chats are shown by their name, without the date in front. In the list the day stands small on the right, and the newest chat comes first. The file names keep the date.

## 0.6.0 (27 December 2026)

- New: Bring in from Claude (under Add files, Chats and Settings). It lists your Claude Code projects. Each one you choose becomes a folder in Projects with its text files, what Claude remembers about it, and a list of its chats.
- You choose the name and the files. A folder with a name like `scratch-2026-12-25` gets the title of its longest chat. If you have the project already, the notes join it.
- It stays up to date by itself. A note you changed, moved or removed is left alone. You can stop the updates for each project.
- One Undo takes a project back. Claude's own files are never changed, and passwords are left out.
- Claude Code deletes old chats after some time. The notes and the list in TideMind stay.
- New look for the panels, buttons, switches and sliders: glass that is lit by the storm. The edges light up near the mouse, and a streak of light under each folder shows how full it is. With reduced movement in Windows, nothing moves.

## 0.5.2 (27 December 2026)

- Connect Claude Code with one click in Settings. You need no terminal and no command. TideMind first tries the connection, then adds one entry to Claude's settings. Disconnect takes it away again.
- Without Node.js the connection uses the program DeepSeek Harness runs on.
- If TideMind or Node.js has moved, Settings says so, and one click repairs the connection.
- Works better with AI models that allow only short answers.
- The rule "DeepSeek only" is now called "DeepSeek Harness only", because the app can use models from other companies too.

## 0.5.1 (27 December 2026)

- Works with DeepSeek Harness 0.4. Older versions from 0.3.0-rc.1 still work.
- Add web pages: `.html` files, and pages your browser saved as one file (`.mhtml`). Headings, lists, tables and code are kept. Scripts, menus and hidden text are left out, and nothing in the page runs.
- A web page that only has the name of a PDF, often a login or error page, gets a clear message.

## 0.5.0 (27 December 2026)

- New page Share: make one ZIP file from a folder of notes. Private details are found first, and you choose what to hide. Nothing is sent.
- Add a pack from somebody else: you read it first, its notes stay in their own folder, and one click removes them.
- An AI knows which notes come from a pack, and cannot change them.
- Fixed: going from Changes to Inbox no longer makes the page blank. If one panel ever has a problem, the rest of the page now stays.
- A pack or a long file counts as one change, so adding it no longer pushes out older changes that you can undo.

## 0.4.0 (27 December 2026)

- New page Health: it finds notes that contradict each other, double notes, old facts, links to notes that do not exist, and empty notes. One click corrects the wrong note, and you can undo it.
- When an AI saves a note that does not fit with another note, it is told at once and corrects the wrong one, or asks you.
- An AI can compare the meaning of your notes, if you want that. The price is shown before it starts.
- Numbers in Urdu, Arabic and Hindi letters are compared too, and the Urdu words for "not".

## 0.3.0 (27 December 2026)

- New page Chats: search the full text of your old DeepSeek chats, read them, and go back to them. Claude Code chats too, if you switch them on.
- DeepSeek can search and open old chats, and is told about up to two that fit a new task.
- Each finished chat gets a short note in Conversations, made on your PC for free. An AI can write a better one, after you saw the price.
- The page updates itself when Claude or another program changes the notes.

## 0.2.0 (27 December 2026)

- Add PDF and Word files: drop files or a whole folder on the page, or click Add files. Headings, lists, tables and page numbers stay. Everything is read on your PC, and your originals are never changed.
- Scanned PDFs are read with the text reader of Windows, tables too. The note asks you to check important numbers.
- Long files become an overview with linked parts. Undo, Move and Remove work on the whole file.
- Search and the AI tools name the page. DeepSeek can open one page of a long file.
- The search shows the line that answers your words, not the title line again.
- Long notes have a wide view.

## 0.1.5 (27 December 2026)

- When another note of the project counts tests, such as "12 tests", the AI is told at once to take the number out. Before, it was only asked whether the number was still true. In a real chat it wrote a new number first and then had to save the note a second time.
- After changing a note, the AI gets the new version of the note, and the versions of the short notes it is shown. So it can change them without opening them first.

## 0.1.4 (27 December 2026)

- After a change in a project, the AI sees the short notes of that project in full, not only their first 300 letters. In a real task, an old fact stood at the end and stayed wrong.
- When a note counts tests, such as "12 tests", the AI is asked whether that is still true, and to leave such numbers out.
- When the computer stops DeepSeek twice with the same error and DeepSeek then finds a way round, it is asked once to save a lesson.
- When the same kind of error comes back in a later chat, DeepSeek gets that lesson at the first error.

## 0.1.3 (27 December 2026)

- TideMind manages the notes itself. Notes about your work are saved at once, without waiting for your OK. You see them under Changes and can undo each one. A switch in Settings brings the old way back.
- In Me and Preferences, only your own sentences are saved. An AI's own words are refused there, because these notes go out in every chat.
- DeepSeek can see how to open a note. Before, one setting hid the names of the inputs, and in a real chat it needed 7 tries.
- New look, Storm tide: your notes float over a whirlpool, under storm clouds, and two twisted strands of lightning join the sky and the sea. It replaces the metal plates. Linked notes are joined by twin strands. When a spark falls on a note, all notes linked to it light up in the same moment.
- The names of notes are no longer cut off by the panel on the right.
- After a change in a project, the AI sees the other notes of that project and is asked to update the ones that are wrong now.

## 0.1.2 (27 December 2026)

- Every project can have its own "What it does" or "Decisions". Before, a title could be used only once.
- Links inside the text of a note work now. A click on them did nothing before.
- A link looks in the same folder first, then in the same project.
- When two notes have the same title, the page and the AI see the project behind it, for example "Decisions (Garden shop)". The folder list shows the projects as headings.

## 0.1.1 (27 December 2026)

- Only your own sentence can skip the inbox, word for word. Before, a note was saved at once when half of its words were yours, so an AI could add details such as a currency sign.
- The whole sentence is kept, so "I don't always want this" cannot become "always want this". Questions and long pasted texts never count as your wish.
- Every note from Claude waits in the inbox, because TideMind cannot see your chats with Claude.
- A longer note is never replaced by one sentence. Such a change waits in the inbox.
- When a note is waiting, the AI is told not to say that it is saved.

## 0.1.0 (27 December 2026)

- First version: shared Markdown notes, search, inbox, undo, the 3D sphere, a connector for Claude Code, and lessons from TideCheck.
