// SPDX-FileCopyrightText: 2026 Phosphor Works Team
// SPDX-License-Identifier: GPL-3.0-or-later
//
// An Astro integration that stops the build when the site would show an
// old PlasmaZones version.
//
// The version on the site is the newest dated release in the changelog
// that `npm run sync:plasmazones` copies to src/data/plasmazones/.  The
// truth is CHANGELOG.md of the PlasmaZones checkout.  When the checkout
// has a newer release than the copy, the copy is stale: the build fails
// and tells you to run the sync.  A checkout that is older than the
// copy, or absent, is not an error.

import fs from "node:fs";
import path from "node:path";
import { compareVersions, newestRelease } from "../src/loaders/changelog-parse.ts";
import { checkoutDir, syncedChangelog } from "./upstream-checkouts.mjs";

// The newest dated release of a changelog file, or undefined for no file.
function newestIn(file) {
    return fs.existsSync(file) ? newestRelease(fs.readFileSync(file, "utf8")) : undefined;
}

export default function checkPlasmaZonesVersion() {
    return {
        name: "check-plasmazones-version",
        hooks: {
            "astro:build:start": ({ logger }) => {
                const upstreamDir = checkoutDir("PLASMAZONES_SRC", "PlasmaZones");
                const upstream = newestIn(path.join(upstreamDir, "CHANGELOG.md"));
                const shown = newestIn(syncedChangelog);
                if (!upstream) {
                    logger.warn(`no PlasmaZones changelog under ${upstreamDir}: the version check did not run`);
                    return;
                }
                if (!shown || compareVersions(shown, upstream) < 0) {
                    throw new Error(
                        `The site would show PlasmaZones ${shown ?? "(no version)"}, ` +
                        `but ${upstreamDir} has ${upstream}.\n` +
                        "Run `npm run sync:plasmazones`, then build again.");
                }
                logger.info(`PlasmaZones ${shown} (checkout: ${upstream})`);
            },
        },
    };
}
