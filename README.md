# Ethan Crisostomo — Digital Resume

A one-page digital resume for Eljohn “Ethan” S. Crisostomo: profile, experience, education,
skills, how I work, projects, awards and contact, with a print-ready PDF version built into the page.

Built with plain HTML, CSS and JavaScript. No build step and no dependencies.

## Run it locally

Open `index.html` through any static server (the scripts are ES modules, so opening the file
directly from disk won't run them):

```bash
python3 -m http.server 8000
```

Then visit http://localhost:8000.

## What's inside

```
index.html          the page
css/style.css       all styles (light and dark themes, print styles)
js/main.js          theme toggle, section nav, scroll reveals, footer character
js/toolkit.js       the glass skill folders
js/folder-art.js    the folder artwork
js/print.js         "Download PDF": prints the resume sheet
js/steps-path.js    "How I work": the draggable step route and cards
js/halftone.js      the dotted "Eljohn" wordmark in the footer
assets/             portrait, project shots, icons, favicon, 3D character
```

## Download PDF

The **Download PDF** button opens the browser's print dialog with a clean, single-sheet
resume. Choose **Save as PDF** as the destination.

## Portfolio

Full work and case studies: https://ethan.stoodioph.com
