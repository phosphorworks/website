// SPDX-FileCopyrightText: 2026 Phosphor Works Team
// SPDX-License-Identifier: GPL-3.0-or-later
//
// The ways to install PlasmaZones, in one place.
//
// Two surfaces render this: the full /plasmazones/install/ page and
// the short teaser block on the /plasmazones/ landing.  They share
// this module rather than each keeping their own copy — a second
// copy is how the portable-tarball URL sat broken
// (phosphor-works-archive/PlasmaZones#955), and a teaser that quietly disagrees
// with the real instructions is worse than no teaser.
//
// `featured` marks the methods the landing teaser shows. Keep it to
// the two that cover the most people; everything else is one click
// away on the full page.

export interface InstallMethod {
    /** Tab label and heading. */
    label: string;
    /** Short slug for the heading anchor on the install page. */
    id: string;
    /** Upstream package/repo page for this method. */
    href: string;
    /** Link text for `href`. */
    hrefLabel: string;
    /** One-line qualifier shown above the command block. */
    note: string;
    code: string;
    /** Show this method in the landing-page teaser. */
    featured?: boolean;
}

export const INSTALL_METHODS: InstallMethod[] = [
    {
        label: "Arch Linux (AUR)",
        id: "arch",
        href: "https://aur.archlinux.org/packages/plasmazones-bin",
        hrefLabel: "plasmazones-bin on the AUR",
        note: "Prebuilt binary, or plasmazones for the source package.",
        code: `yay -S plasmazones-bin`,
        featured: true,
    },
    {
        label: "Fedora (COPR)",
        id: "fedora",
        href: "https://copr.fedorainfracloud.org/coprs/fuddlesworth/PlasmaZones/",
        hrefLabel: "Official COPR repo",
        note: "Official COPR repo.",
        code: `sudo dnf copr enable fuddlesworth/PlasmaZones
sudo dnf install plasmazones`,
        featured: true,
    },
    {
        label: "Fedora Atomic (Kinoite)",
        id: "fedora-atomic",
        href: "https://github.com/phosphorworks/PlasmaZones/blob/main/docs/INSTALL.md#fedora-atomic-kinoite",
        hrefLabel: "Install notes",
        note: "Layer the COPR package. Replace 44 with your Fedora release.",
        code: `sudo curl -fsSL -o /etc/yum.repos.d/plasmazones.repo https://copr.fedorainfracloud.org/coprs/fuddlesworth/PlasmaZones/repo/fedora-44/fuddlesworth-PlasmaZones-fedora-44.repo
rpm-ostree install plasmazones && systemctl reboot`,
    },
    {
        label: "Debian testing and unstable (OBS)",
        id: "debian",
        href: "https://github.com/phosphorworks/PlasmaZones/blob/main/docs/INSTALL.md#debian-testing-and-unstable",
        hrefLabel: "Install notes",
        note: "For x86_64. On Debian testing, replace Debian_Unstable with Debian_Testing in the two lines.",
        code: `sudo curl -fsSL https://download.opensuse.org/repositories/home:fuddlesworth/Debian_Unstable/Release.key -o /etc/apt/keyrings/plasmazones.asc
echo 'deb [signed-by=/etc/apt/keyrings/plasmazones.asc] https://download.opensuse.org/repositories/home:/fuddlesworth/Debian_Unstable/ /' | sudo tee /etc/apt/sources.list.d/plasmazones.list
sudo apt update && sudo apt install plasmazones`,
    },
    {
        label: "openSUSE Tumbleweed (OBS)",
        id: "opensuse",
        href: "https://build.opensuse.org/package/show/home:ilFrance/plasmazones",
        hrefLabel: "OBS package page",
        note: "Community-maintained by ilFrance.",
        code: `sudo zypper addrepo https://download.opensuse.org/repositories/home:ilFrance/openSUSE_Tumbleweed/home:ilFrance.repo
sudo zypper refresh
sudo zypper install plasmazones`,
    },
    {
        label: "Nix",
        id: "nix",
        href: "https://github.com/phosphorworks/PlasmaZones/blob/main/docs/INSTALL.md#nixos",
        hrefLabel: "Flake and NixOS module",
        note: "On NixOS, prefer the module — see below. This pins the package to the flake's nixpkgs, so a system KWin update can stop the effect plugin loading until you reinstall.",
        code: `nix profile install github:phosphorworks/PlasmaZones`,
    },
    {
        label: "Portable tarball",
        id: "tarball",
        href: "https://github.com/phosphorworks/PlasmaZones/releases/latest",
        hrefLabel: "Latest release",
        note: "Installs into ~/.local without root. The tarball is built on Arch. It runs only where KWin is the same version as on Arch at the release. Do not use it on Fedora, Debian or SteamOS.",
        // The release asset carries the version in its filename
        // (plasmazones-3.4.0-linux-x86_64.tar.gz), so there is no
        // stable `/latest/download/<name>` URL to hardcode — the old
        // version-less one 404'd (discussions/955). Resolving the tag
        // from the /releases/latest redirect keeps this correct on
        // every future release without the page being rebuilt, and
        // avoids the api.github.com rate limit a JSON lookup would
        // hit. The extracted directory is NOT versioned, so the final
        // `cd` needs no substitution.
        code: `TAG=$(curl -fsSLI -o /dev/null -w '%{url_effective}' \\
  https://github.com/phosphorworks/PlasmaZones/releases/latest | sed 's#.*/tag/##')
curl -fL -o plasmazones.tar.gz \\
  "https://github.com/phosphorworks/PlasmaZones/releases/download/$TAG/plasmazones-\${TAG#v}-linux-x86_64.tar.gz"
tar xzf plasmazones.tar.gz
cd plasmazones-linux-x86_64 && ./install.sh`,
    },
    {
        label: "Build from source",
        id: "source",
        href: "https://github.com/phosphorworks/PlasmaZones#build",
        hrefLabel: "Build instructions",
        note: "Add -DPLASMAZONES_USE_KDE_FRAMEWORKS=OFF for the portable build, which drops the settings KCM and KGlobalAccel shortcuts.",
        code: `git clone https://github.com/phosphorworks/PlasmaZones.git
cd PlasmaZones
cmake -B build -DCMAKE_BUILD_TYPE=Release -DCMAKE_INSTALL_PREFIX=/usr
cmake --build build -j$(nproc)
sudo cmake --install build`,
    },
];

export const FEATURED_METHODS = INSTALL_METHODS.filter(m => m.featured);

/**
 * The runtime and build requirements, from the "Requirements" table of
 * docs/INSTALL.md in the PlasmaZones repository.  Change them here when
 * that table changes.
 */
export const REQUIREMENTS = {
    runtime: [
        "KDE Plasma 6.7 or newer, on Wayland.",
        "KWin with OpenGL compositing. The integration runs as a KWin effect.",
        "Vulkan 1.1: the Vulkan loader and a Vulkan driver for the GPU. The PlasmaZones service draws its overlays through Vulkan only, and stops without it.",
        "Qt 6.11 or newer.",
    ],
    build: [
        "CMake 3.23 or newer and a C++23 compiler.",
        "wayland-scanner.",
        "Kirigami, for the settings app. Each build needs it.",
        "KDE Frameworks 6.26 or newer (optional) for the settings KCM and the KGlobalAccel shortcuts, and PlasmaActivities (optional) for layouts for each activity. -DPLASMAZONES_USE_KDE_FRAMEWORKS=OFF builds without them.",
    ],
};

/** Post-install steps, identical for every method above. */
export const POST_INSTALL = `systemctl --user enable --now plasmazones.service
kbuildsycoca6 --noincremental    # KDE only — refresh the service cache`;
