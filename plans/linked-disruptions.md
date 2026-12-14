# Feature plan: Linked disruptions

## Goal
Spot disruptions on different lines that probably share one cause, such as a signal failure at a station that serves several lines. The app shows why it thinks they're linked and lets admins confirm or dismiss each link. Confirmed links appear as incidents on a new Incidents page.

## Decisions
- **When the app suggests a link:** the TfL reasons for both lines name the same place, and both disruptions started within 15 minutes of each other.
- **Evidence shown with each link:** the shared place, both lines' reason text, and both start times, including how many minutes apart they started.
- **What an incident is:** a group of lines joined by confirmed links. If A is linked to B and B to C, that's one incident covering A, B and C.
- **Who sees what:**
  - Every signed-in user can open the Incidents page.
  - People who aren't admins see only confirmed incidents.
  - Admins also see suggested links, and they're the only ones who can confirm or dismiss them.
- **Dismissing:** a dismissed link is hidden from everyone and the same pair isn't suggested again. Admins can find it in a "Dismissed" list and undo it.
- **History:** live incidents at the top, then incidents from the last 7 days.
- **Demo mode:** incidents follow the demo setting, like the live board, and an incident built from made-up data gets a "demo" tag.

## Out of scope
- Alerts or notifications of any kind
- Admins creating links by hand
- Editing reason text
- Showing dismissed links to people who aren't admins

## Steps
1. Add database storage for suggested links: the two lines, the shared place, both start times, the status (suggested, confirmed or dismissed), who decided it and when.
2. Write the matching rule that finds the place named in each reason and pairs disruptions that started within 15 minutes of each other. Include tests built from real-looking reason text.
3. Run the matching after each 2-minute check so new suggestions appear without anyone doing anything, and never re-suggest a dismissed pair.
4. Add a way to read incidents. Every signed-in user gets confirmed ones only. Admins also get suggested and dismissed links.
5. Add confirm, dismiss and undo actions that only admins can use.
6. Build the Incidents page: live incidents first, then the last 7 days, with the evidence for each link and the demo tag where needed.
7. Add the admin-only parts of the page: a "Suggested" section with Confirm and Dismiss buttons, and a "Dismissed" list with Undo.
8. Add an "Incidents" link to the header, and empty-state messages for when there's nothing to show.

## Acceptance criteria
- [x] A signed-in user can open an Incidents page from the header.
- [x] A signed-out visitor who goes to the Incidents page is sent to the login page.
- [x] When two lines' reasons name the same place and the disruptions started within 15 minutes of each other, an admin sees a suggested link between them.
- [x] Two disruptions that started more than 15 minutes apart are not suggested, even if they name the same place.
- [x] Two disruptions that name different places are not suggested, even if they started at the same time.
- [x] Each link shows the shared place, both lines' reason text, both start times and how many minutes apart they started.
- [x] An admin can confirm a suggested link, and it then appears as an incident for every signed-in user.
- [x] An admin can dismiss a suggested link, and it then disappears for everyone except in the admins' "Dismissed" list.
- [x] A dismissed pair is not suggested again for the same disruption.
- [x] An admin can undo a dismissal, and the link goes back to suggested.
- [x] A user who isn't an admin never sees suggested or dismissed links, and can't confirm, dismiss or undo, even by going around the page.
- [x] Lines joined by confirmed links (A to B, B to C) show as one incident.
- [x] Live incidents are listed above past ones, and nothing older than 7 days is shown.
- [x] With demo mode on, incidents built from made-up data appear with a "demo" tag. With demo mode off, they don't appear.
- [x] When there are no incidents, the page says so plainly instead of showing an empty list.
- [x] When an admin has no suggestions waiting, the "Suggested" section says so.

## Open questions
- **Finding the place in the reason text:** TfL's wording varies ("at Baker Street", "between Baker Street and Finchley Road"). I'd start with a fixed list of station names to look for. A reason that names two stations would count as matching either one.
- **When a live incident ends:** I'd treat an incident as over once none of its lines is disrupted any more.
- **One line, two causes:** if a line has two separate problems at once, TfL gives a single reason, so the matching rule could miss one of them. I'd accept that for the first version.
