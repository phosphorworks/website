// SPDX-FileCopyrightText: 2026 Phosphor Works Team
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The Phosphor desktop suite: one row per app.  The topbar Apps menu,
// the home page, /apps/, the footer, and each app's landing page all
// read from here, so adding an app or changing its status is one edit.
//
// `status` must stay honest.  "Released" means there is a tagged
// release people can install; "In development" means code exists and
// runs but has not shipped; "In design" means a written design and
// little or no app code; "Planned" means the app is decided on but
// not started.

import fs from "node:fs";
import { newestRelease } from "../loaders/changelog-parse.ts";

// The version of PlasmaZones is the newest dated release of the
// changelog that `npm run sync:plasmazones` copies, so a release needs
// no edit here.  The build check in scripts/check-plasmazones-version.mjs
// reads the same file with the same function.  A missing file is an
// error: without it each status chip would lose its version.
//
// astro.config.mjs defines __SYNCED_CHANGELOG__ as the absolute path of
// the file.  The built code does not sit beside the data, and the build
// can start in another directory, so no relative path is right here.
const syncedChangelog = __SYNCED_CHANGELOG__;

function latestPlasmaZones(): string {
    if (!fs.existsSync(syncedChangelog)) {
        throw new Error(`${syncedChangelog} is missing. Run \`npm run sync:plasmazones\`.`);
    }
    const version = newestRelease(fs.readFileSync(syncedChangelog, "utf8"));
    if (!version) throw new Error(`${syncedChangelog} has no dated release.`);
    return version;
}

export type AppStatus = "Released" | "In development" | "In design" | "Planned";

export interface SuiteApp {
    /** URL segment and icon slug in the branding repo. */
    slug: string;
    /** Icon file name under /brand/assets/{square,circle}/{theme}/. */
    icon: string;
    name: string;
    /** What it is, in two or three words.  Shown under the name. */
    role: string;
    /** One sentence for cards and the topbar menu. */
    summary: string;
    status: AppStatus;
    /** Latest released version, when there is one. */
    version?: string;
    href: string;
    /** Source or design repository.  Unset until one exists. */
    repo?: string;
}

export const APPS: SuiteApp[] = [
    {
        slug: "compositor",
        icon: "phosphor",
        name: "Phosphor",
        role: "Wayland compositor",
        summary: "A standalone Wayland compositor written directly against libwayland, DRM and libinput, with a Vulkan renderer and window placement in the same process.",
        status: "In development",
        href: "/compositor/",
        repo: "https://github.com/phosphorworks/Phosphor",
    },
    {
        slug: "lambent",
        icon: "lambent",
        name: "Lambent",
        role: "Desktop shell",
        summary: "A QML desktop shell. With a placement host, its bar draws the window layout and its popouts open where the engine puts them.",
        status: "In development",
        href: "/lambent/",
        repo: "https://github.com/phosphorworks/Lambent",
    },
    {
        slug: "plasmazones",
        icon: "plasmazones",
        name: "PlasmaZones",
        role: "Window management",
        summary: "Window snapping, tiling and scrolling for KDE Plasma, with zone layouts, Luau tiling scripts and shader effects.",
        status: "Released",
        version: latestPlasmaZones(),
        href: "/plasmazones/",
        repo: "https://github.com/phosphorworks/PlasmaZones",
    },
    {
        slug: "afterglow",
        icon: "afterglow",
        name: "Afterglow",
        role: "Terminal",
        summary: "A GPU-rendered terminal with tabs, splits, shell integration, inline images, Luau scripts and audio-reactive shaders.",
        status: "In development",
        href: "/afterglow/",
        repo: "https://github.com/phosphorworks/Afterglow",
    },
    {
        slug: "facet",
        icon: "facet",
        name: "Facet",
        role: "Settings manager",
        summary: "One settings app for the whole suite, grown out of the PlasmaZones settings window.",
        status: "Planned",
        href: "/facet/",
        repo: "https://github.com/phosphorworks/PlasmaZones/tree/main/settings/src",
    },
    {
        slug: "limn",
        icon: "limn",
        name: "Limn",
        role: "Text editor",
        summary: "The text editor for the Phosphor desktop.",
        status: "Planned",
        href: "/limn/",
    },
    {
        slug: "glisten",
        icon: "glisten",
        name: "Glisten",
        role: "Screen capture",
        summary: "Screenshots and screen recording for the Phosphor desktop.",
        status: "Planned",
        href: "/glisten/",
    },
    {
        slug: "cresset",
        icon: "cresset",
        name: "Cresset",
        role: "File explorer",
        summary: "The file explorer for the Phosphor desktop.",
        status: "Planned",
        href: "/cresset/",
    },
    {
        slug: "illume",
        icon: "illume",
        name: "Illume",
        role: "Image viewer",
        summary: "The image viewer for the Phosphor desktop.",
        status: "Planned",
        href: "/illume/",
    },
];

export function appBySlug(slug: string): SuiteApp {
    const app = APPS.find((a) => a.slug === slug);
    if (!app) throw new Error(`unknown app: ${slug}`);
    return app;
}
