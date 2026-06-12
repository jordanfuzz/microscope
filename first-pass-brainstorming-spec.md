# Overview

This will be a web application, hosted only locally for now. It will have a nested structure like the following:
- Timeline
  - Periods
    - Events
      - Scenes

A timeline can have many periods, which can have many events, etc. A scene is the lowest level nested object should read like a play, and can have many lines of dialogue. Timelines have a name and an optional description. Periods and events should have a name, description, and optional date. Date should be a string, not an actual date object.

The idea is that a user can zoom in and out through this structure to see the entire history at different levels.

Assume that there is only one user for now, no need for logins or per-user data.

## Tech Stack

This should run in Docker on Windows.

Suggestions:
- React front end with Next.js
- Node/Express
- Postgres database

Open to other suggestions instead. I want the site to be quick to load, so if React is overkill, we can use something simpler, but I'd like it to be a well-documented technology.

## Features

### Landing page

Shows a list of timelines (name and description). Clicking on one takes you to the timeline view.

### Timeline view

Shows the name of the timeline and the description. Then somehow shows the list of periods for that timeline. Need brainstorming on how this should look. Can click on a period or go back to the landing page.

### Period view

May be a separate view, or may just be nested components under the same timeline view, need brainstorming. Either way, when a period is selected, it should show a list of events as cards, with name, description, date etc.

### Event view

Same as above, could be a separate view or nested. When an event is selected, scenes should be listed. Scenes should be clickable, and will definitely be a separate view.

### Scene view

This will be its own view. There should be some visual element linking it to the event it's from, but this can be a page where the user can read the scene. It'll read like a play, so it will mostly be text. We could brainstorm some interesting ways to display it, but it's mostly reading at this point, rather than listing clickable components.

### Editing

Each of the above views and sections should be editable somehow, we can brainstorm that. Adding new objects or editing the text in existing objects should be straightforward and easy.

## Other notes

As far as UI goes, the site should be clean and mostly minimal, but with a few fun colors to it.

In the future, I'd like these events to be able to be exported cleanly as text or markdown files. This doesn't need to be built into the first pass, but I'd like it designed in such a way that an eventual export doesn't require shifting around our data structure/schema too much.