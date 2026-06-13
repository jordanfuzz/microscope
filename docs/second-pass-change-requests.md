# Change Requests

This is the first test after the first pass at creating the app. The app appears fully functional, but needs some UI edits. I'm going to list several, and we can choose how many of these to include in each edit. They don't have to be done all at once, and we can break it down as much as we want.

## Timeline List Page

1. The entire timeline card should have a hover effect and should be clickable. Right now, only the title is clickable and the title has a underline hover link. I'd rather it feel like you're clicking on the card rather than a text link.

## Period List Page

### General

1. Breadcrumb trail "Home" icon (Microscope emoji) is quite small, and it's not obvious that that will return the user home. I'd rather it say "Home" or "Timelines" instead of that emoji. Also, making the text in the breadcrumb trail slightly bigger may also look better.
2. Some sort of divider between the Title/Description at the top and the list of periods might make the separation look better.

### Period Cards

1. The "Drag and Drop" six-dot item that is grabbable is above the top left corner of the card, which feels like a weird location. I think it might look better to the left of the card, centered vertically with the height of the card.
2. The click-to-edit text fields work well at the top of the page in the Period title and description, but it doesn't feel right having that type of live field in the card at all times. Instead of being able to edit the Period title and description from within the card, I'd actually rather there be an edit button that brings out the pop-out sidebar (like when you click Add Period) to edit those. That edit button should live off to the right of the card.
3. With those fields no-longer editable, I'd like the entire card to have a hover effect, and be clickable to expand it. Right now, only the small arrow at the top left of the card can expand it. This is too small and hard to click, and with the other clickable elements out of the way, I think it'd be better if you could click anywhere on the card to expand it. Also need to make sure that clicking on the nested events within the card once expanded doesn't cause the card to contract.
4. During spec planning, it was discussed that periods and events would have a date field. This doesn't appear to be visible or settable anywhere.

### Event Cards List - Inside the Period Card

1. Similar to the timeline cards and the period cards, I think the entire card should have a hover effect and should be clickable. Right now, the title of the event is a link, and you have to click on the link to go to the event page. I'd rather the card itself be clickable.
2. The description text should be smaller and have less top and bottom padding.
3. Similar to the periods, event cards should have visible date fields. Maybe floated to the right side of the card?
4. The + Add Event "button" should have some sort of hover effect as well.

## Event Page (Scenes List)

1. Similar to above, scene cards should be clickable anywhere on the card and should have a hover effect. The link text should not be the only thing that links the card to the scene page.
2. Remove the emoji at the beginning of scene card titles.

## Scene Page

1. "Edit script" button should have a hover effect.
2. There is too much padding at the top of the rendered markdown when using # Headers. The markdown H1 header padding is being added to the default padding in the rendered text component. Either there shouldn't be additional padding for any H1, H2, etc at the very top of the rendered markdown, or it needs to somehow conditionally adapt to show the proper amount of padding, rather than being additive.