// SPDX-FileCopyrightText: 2026 Phosphor Works Team
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The captures of the apps: one row for each still and each loop in
// public/media/.  <Media id="…"> reads the row, so the size and the alt
// text of a capture are in one place.
//
// Each capture comes from an isolated nested session with an empty home
// directory and the user "demo", and shows only our own apps, demo
// files and our own wallpapers.  Make a new capture the same way, and
// look at each frame for personal data before you add it.
//
// A loop is a WebM file with an MP4 copy for browsers that do not play
// WebM, and a poster picture.  It has no sound track.

interface Still {
    kind: "image";
    src: string;
    width: number;
    height: number;
    /** What the capture shows, for people who cannot see it. */
    alt: string;
}

interface Loop {
    kind: "video";
    /** The WebM file. */
    src: string;
    mp4?: string;
    poster: string;
    width: number;
    height: number;
    alt: string;
    /** Two or three words that name the loop, for its play button:
     *  "Play the snapping loop". */
    label: string;
}

export type MediaEntry = Still | Loop;

export const MEDIA: Record<string, MediaEntry> = {
    "plasmazones-editor": {
        kind: "image",
        src: "/media/plasmazones-editor.webp",
        width: 1920,
        height: 1080,
        alt: "The PlasmaZones layout editor with the 'Master + Stack' layout open: four zones, one selected, with its toolbar and the zone properties panel.",
    },
    "plasmazones-settings": {
        kind: "image",
        src: "/media/plasmazones-settings.webp",
        width: 1920,
        height: 1080,
        alt: "The PlasmaZones settings app on the Snapping > Layouts page, with previews of the built-in layouts and the active layout 'BSP' marked.",
    },
    // The three PlasmaZones loops at 640 px, for the row of three on the
    // home page.  /plasmazones/ shows the 1280 px files.
    "plasmazones-snapping-small": {
        kind: "video",
        src: "/media/plasmazones-snapping-small.webm",
        mp4: "/media/plasmazones-snapping-small.mp4",
        poster: "/media/plasmazones-snapping-small.poster.webp",
        width: 640,
        height: 360,
        alt: "Two terminal windows move over the zone overlay of PlasmaZones. The zone under the pointer lights up, and each window snaps into its zone. Then both windows leave their zones and get their size back.",
        label: "snapping",
    },
    "plasmazones-tiling-small": {
        kind: "video",
        src: "/media/plasmazones-tiling-small.webm",
        mp4: "/media/plasmazones-tiling-small.mp4",
        poster: "/media/plasmazones-tiling-small.poster.webp",
        width: 640,
        height: 360,
        alt: "PlasmaZones tiles terminal windows. Two new windows join a master and stack layout. The layout changes to binary split, to spiral and back, and the two windows close.",
        label: "tiling",
    },
    "plasmazones-scrolling-small": {
        kind: "video",
        src: "/media/plasmazones-scrolling-small.webm",
        mp4: "/media/plasmazones-scrolling-small.mp4",
        poster: "/media/plasmazones-scrolling-small.poster.webp",
        width: 640,
        height: 360,
        alt: "PlasmaZones in scrolling mode. Six terminal windows are columns on a horizontal strip. The view scrolls while the focus moves column by column to the end and back.",
        label: "scrolling",
    },
    "plasmazones-snapping": {
        kind: "video",
        src: "/media/plasmazones-snapping.webm",
        mp4: "/media/plasmazones-snapping.mp4",
        poster: "/media/plasmazones-snapping.poster.webp",
        width: 1280,
        height: 720,
        alt: "Two terminal windows move over the zone overlay of PlasmaZones. The zone under the pointer lights up, and each window snaps into its zone. Then both windows leave their zones and get their size back.",
        label: "snapping",
    },
    "plasmazones-tiling": {
        kind: "video",
        src: "/media/plasmazones-tiling.webm",
        mp4: "/media/plasmazones-tiling.mp4",
        poster: "/media/plasmazones-tiling.poster.webp",
        width: 1280,
        height: 720,
        alt: "PlasmaZones tiles terminal windows. Two new windows join a master and stack layout. The layout changes to binary split, to spiral and back, and the two windows close.",
        label: "tiling",
    },
    "plasmazones-scrolling": {
        kind: "video",
        src: "/media/plasmazones-scrolling.webm",
        mp4: "/media/plasmazones-scrolling.mp4",
        poster: "/media/plasmazones-scrolling.poster.webp",
        width: 1280,
        height: 720,
        alt: "PlasmaZones in scrolling mode. Six terminal windows are columns on a horizontal strip. The view scrolls while the focus moves column by column to the end and back.",
        label: "scrolling",
    },
    "phosphor-suite-desktop": {
        kind: "image",
        src: "/media/phosphor-suite-desktop.webp",
        width: 1920,
        height: 1080,
        alt: "The Phosphor compositor with the Lambent bar and three tiled Afterglow terminals that show a file list, a git graph, source code and color bands.",
    },
    "lambent-launcher": {
        kind: "image",
        src: "/media/lambent-launcher.webp",
        width: 1920,
        height: 1080,
        alt: "The Lambent launcher open over tiled terminals, with open windows and apps in one list.",
    },
    "lambent-control-center": {
        kind: "image",
        src: "/media/lambent-control-center.webp",
        width: 1920,
        height: 1080,
        alt: "The Lambent quick settings panel with Wi-Fi, Bluetooth, focus, night light, dark mode, power profile, wallpaper, volume, brightness and media tiles.",
    },
    "lambent-notification-center": {
        kind: "image",
        src: "/media/lambent-notification-center.webp",
        width: 1920,
        height: 1080,
        alt: "The Lambent notification center with one unread demo notification and the do-not-disturb switch.",
    },
    "lambent-notification-osd": {
        kind: "image",
        src: "/media/lambent-notification-osd.webp",
        width: 1920,
        height: 1080,
        alt: "A Lambent notification toast 'Build finished' and the volume indicator at 64% over tiled terminals.",
    },
    "lambent-appearance": {
        kind: "image",
        src: "/media/lambent-appearance.webp",
        width: 1920,
        height: 1080,
        alt: "The Appearance workspace of Lambent on its Wallpaper page, with eight built-in wallpapers and a desktop preview.",
    },
    "afterglow-splits-tabs": {
        kind: "image",
        src: "/media/afterglow-splits-tabs.webp",
        width: 1920,
        height: 1004,
        alt: "An Afterglow window with three tabs and three panes. The panes show a file list with a git graph, Rust source code and an inline image.",
    },
    "phosphor-suite-loop": {
        kind: "video",
        src: "/media/phosphor-suite-loop.webm",
        mp4: "/media/phosphor-suite-loop.mp4",
        poster: "/media/phosphor-suite-loop.poster.webp",
        width: 1920,
        height: 1080,
        alt: "On the Phosphor desktop a fourth Afterglow terminal opens and the windows tile again. Then the Lambent launcher opens and closes.",
        label: "desktop",
    },
    "phosphor-overview-loop": {
        kind: "video",
        src: "/media/phosphor-overview-loop.webm",
        mp4: "/media/phosphor-overview-loop.mp4",
        poster: "/media/phosphor-overview-loop.poster.webp",
        width: 1280,
        height: 720,
        alt: "The Phosphor workspace overview shows three workspaces, then closes into the second workspace with one floating Afterglow window.",
        label: "workspace overview",
    },
    "afterglow-typing-loop": {
        kind: "video",
        src: "/media/afterglow-typing-loop.webm",
        mp4: "/media/afterglow-typing-loop.mp4",
        poster: "/media/afterglow-typing-loop.poster.webp",
        width: 1600,
        height: 836,
        alt: "Commands typed into an Afterglow pane print a git graph, source files and moving color bands beside a pane with an inline image.",
        label: "terminal",
    },
    "afterglow-reactor-loop": {
        kind: "video",
        src: "/media/afterglow-reactor-loop.webm",
        mp4: "/media/afterglow-reactor-loop.mp4",
        poster: "/media/afterglow-reactor-loop.poster.webp",
        width: 1280,
        height: 650,
        alt: "The show sequence of Afterglow's 'phosphor' example scene: the reactor charges, fractures, recalls its pieces and sends a shock front.",
        label: "reactor scene",
    },
};

export function media(id: string): MediaEntry {
    const entry = MEDIA[id];
    if (!entry) throw new Error(`unknown media: ${id}`);
    return entry;
}
