// SPDX-FileCopyrightText: 2026 Phosphor Works Team
// SPDX-License-Identifier: GPL-3.0-or-later
//
// Library metadata consumed by /libraries/ index + /libraries/<slug>/
// dynamic pages.  Deep content (responsibility, key types, typical use,
// design notes) lives in the per-library README at libs/phosphor-<slug>/README.md
// in phosphor-libs, phosphor-engine-libs, phosphor-shell-libs or
// phosphor-components, stitched into the Doxygen api/html tree by
// scripts/readme-to-doxypage.py.  This file is the lightweight Astro
// card surface; keep it thin and in sync with the repo's library set.

export interface KeyType {
    name: string;
    purpose: string;
}

// Ordering controls how groups appear in surfaces that render the
// catalog grouped (e.g. the topbar mega-menu). Foundations first
// because everything else builds on them; Surfaces last because that
// stack sits at the top of the runtime.
export const LIBRARY_GROUPS = [
    "Foundations",
    "Layout",
    "Engines",
    "Rendering",
    "Surfaces",
    "Components",
    "Shell",
    "Services",
] as const;

export type LibraryGroup = (typeof LIBRARY_GROUPS)[number];

/** One line per group.  Shown on /libraries/ and on the category pages
 *  of the API reference (scripts/mainpage-libraries.mjs). */
export const LIBRARY_GROUP_BLURBS: Record<LibraryGroup, string> = {
    Foundations: "Identity, paths, configuration, D-Bus, IPC, MCP, channels, packages, scripting and registries.",
    Layout:      "Data models for zones, tiling layouts and the sources that provide them.",
    Engines:     "The snapping, tiling and scrolling engines, with the engine runtime, placement IPC and window rules.",
    Rendering:   "Shaders, animation, audio input, zone overlays and window decoration rendering.",
    Surfaces:    "Wayland and layer-shell surfaces, screens, and the bridge to the compositor.",
    Components:  "Design-language tokens, the Qt Quick Controls style and shared QML components.",
    Shell:       "Building blocks for a desktop shell: theme, popouts, widgets, settings modules and shell surfaces.",
    Services:    "System services the shell binds to, from the tray and battery to night light, polkit and the session.",
};

export interface Library {
    slug: string;                 // file-path slug (e.g. "layout-api")
    namespace: string;            // C++ namespace (e.g. "PhosphorZones") or QML module
                                  // name (e.g. "Phosphor.Design"). Must match the real
                                  // `namespace` in the headers, not the include-dir name.
    /** Optional C++ namespace when `namespace` names a QML module that also
     *  ships public C++ headers under `include/`. */
    cppNamespace?: string;
    oneLiner: string;
    description: string;          // 1-2 paragraphs
    /** Domain bucket used to group libraries in surface UIs (topbar
     *  dropdown today; could power a categorized /libraries/ index
     *  later). */
    group: LibraryGroup;
    keyTypes: KeyType[];
    deps: string[];
    seeAlso?: { slug: string; reason: string }[];
}

export const LIBRARIES: Library[] = [
    {
        slug: "identity",
        namespace: "PhosphorIdentity",
        group: "Foundations",
        oneLiner: "Stable cross-process identity formats.",
        description:
            "Header-only INTERFACE library that owns the wire formats for the IDs " +
            "that flow through the suite: composite `appId|instanceId` window IDs, " +
            "EDID-derived screen IDs, and `<physicalId>/vs:<index>` virtual-screen " +
            "IDs. Daemon, KWin effect, KCM, and any future compositor plugin link " +
            "the same `inline` definitions, so the spelling is unambiguous and " +
            "centralized.",
        keyTypes: [
            { name: "WindowId",        purpose: "Helpers for the canonical `appId|instanceId` window-id format." },
            { name: "ScreenId",        purpose: "EDID parsing + screen-id construction; cached across TUs." },
            { name: "VirtualScreenId", purpose: "`<physicalId>/vs:<index>` build/parse/detect helpers." },
        ],
        deps: ["QtCore"],
    },
    {
        slug: "geometry",
        namespace: "PhosphorGeometry",
        group: "Foundations",
        oneLiner: "Pure-function geometry helpers shared by both engines.",
        description:
            "Zone clamping, overlap resolution, per-window minimum-size " +
            "enforcement, and the canonical rect-to-JSON encoder. Both the snap " +
            "engine and the autotile engine post-process algorithm output through " +
            "these helpers before handing rects to the compositor; keeping them in " +
            "a leaf lib means neither engine ships a private copy and headless " +
            "geometry tests link without GUI infrastructure.",
        keyTypes: [
            { name: "enforceMinSizes",    purpose: "Grow zones to fit per-window minimums by stealing surplus from neighbors, then resolve overlap." },
            { name: "clampZonesToScreen", purpose: "Position-only clamp; shifts zones to stay on screen, sizes preserved." },
            { name: "removeRectOverlaps", purpose: "Resolve residual overlap between zones after min-size growth." },
            { name: "rectToJson",         purpose: "Canonical rect-string format for D-Bus + JSON roundtrip." },
        ],
        deps: ["QtCore"],
    },
    {
        slug: "dbus",
        namespace: "PhosphorDBus",
        group: "Foundations",
        oneLiner: "Generic, service-agnostic D-Bus client utilities.",
        description:
            "The generic D-Bus plumbing every consumer would otherwise " +
            "reimplement. `Client` is a copyable value type bound to a " +
            "`(connection, service, objectPath)` triple — `fireAndForget`, " +
            "`sendOneWay`, `asyncCall`, `syncCall`, `createCall` — that never " +
            "blocks the calling thread on wire introspection. " +
            "`HasDBusStreaming` is a compile-time check that catches a missing " +
            "`QDBusArgument` marshaller at build time instead of as a runtime " +
            "demarshalling crash. Knows nothing about Phosphor or PlasmaZones; " +
            "project-specific service names and wire types live one layer up " +
            "in phosphor-protocol.",
        keyTypes: [
            { name: "Client",           purpose: "Value-type method-call client bound to a connection / service / object-path triple." },
            { name: "HasDBusStreaming", purpose: "Compile-time check for QDBusArgument operator<< / operator>>." },
            { name: "lcPhosphorDBus",   purpose: "Default logging category for call-failure warnings." },
        ],
        deps: ["QtCore", "QtDBus"],
        seeAlso: [
            { slug: "protocol", reason: "The PlasmaZones contract layer builds on Client + HasDBusStreaming." },
        ],
    },
    {
        slug: "protocol",
        namespace: "PhosphorProtocol",
        group: "Foundations",
        oneLiner: "Shared D-Bus service names, wire types, and client helpers.",
        description:
            "The shared D-Bus surface a daemon, a compositor-side plugin such as a " +
            "KWin effect, and a settings UI all talk through. The " +
            "`PhosphorProtocol::Service` namespace centralizes the canonical " +
            "`org.phosphor_works.Placement.*` service and interface names. Per-interface " +
            "`*Types.h` headers own the QtCore-only enum and struct value " +
            "vocabulary (drag, window, zone, navigation, autotile, bridge); the " +
            "matching `*Marshalling.h` headers add the `QDBusArgument` operators " +
            "with a `HasDBusStreaming` build-time guard. `daemonClient()` and the " +
            "`ClientHelpers` namespace wrap the common async-call patterns so " +
            "callers aren't reimplementing `QDBusPendingCall` watcher boilerplate.",
        keyTypes: [
            { name: "PhosphorProtocol::Service", purpose: "Canonical org.phosphor_works.Placement service name, object path, and interface-name constants." },
            { name: "registerWireTypes",         purpose: "One-shot QDBusArgument metatype registration for every wire struct; call once at startup." },
            { name: "daemonClient",              purpose: "Returns a PhosphorDBus::Client pre-bound to the org.phosphor_works.Placement daemon." },
            { name: "ClientHelpers",             purpose: "Namespace of thin async / sync D-Bus call wrappers over the daemon client." },
        ],
        deps: ["QtCore", "QtDBus", "phosphor-dbus"],
        seeAlso: [
            { slug: "dbus", reason: "Generic D-Bus Client + HasDBusStreaming utilities this contract layer builds on." },
        ],
    },
    {
        slug: "config",
        namespace: "PhosphorConfig",
        group: "Foundations",
        oneLiner: "Pluggable configuration backends with schema + migration.",
        description:
            "`Store` over a pluggable `IBackend` (JSON-on-disk, QSettings, in-memory " +
            "mock). Schema-driven validation rejects invalid values rather than " +
            "silently coercing them. `MigrationRunner` chains versioned JSON " +
            "transforms — one function per schema bump, no per-key fallback reads " +
            "outside migrations.",
        keyTypes: [
            { name: "Store",            purpose: "Front-end API: value(), setValue(), valueChanged signal." },
            { name: "IBackend",         purpose: "Pluggable backend contract." },
            { name: "JsonBackend",      purpose: "Default JSON-on-disk implementation." },
            { name: "Schema",           purpose: "Declarative group tree with leaf type and range constraints." },
            { name: "MigrationRunner",  purpose: "Versioned JSON transforms, one per schema bump." },
        ],
        deps: ["QtCore", "QtGui"],
    },
    {
        slug: "fsloader",
        namespace: "PhosphorFsLoader",
        group: "Foundations",
        oneLiner: "Watched-directory + metadata-pack loader skeleton.",
        description:
            "Generic filesystem-backed registry skeleton: directory walking, file " +
            "watching, debounced rescans, user-wins-over-system layering, plus a " +
            "pluggable `IScanStrategy`. `DirectoryLoader` handles the flat-`*.json` " +
            "case (used by curve and profile loaders); " +
            "`MetadataPackScanStrategy<Payload>` plus `MetadataPackRegistryBase` " +
            "handle the subdirectory-with-`metadata.json` case (used by the shader " +
            "and animation-shader registries). Renamed from `phosphor-jsonloader` " +
            "once the metadata-pack primitives moved in.",
        keyTypes: [
            { name: "WatchedDirectorySet",      purpose: "Watcher + debounce + parent-watch + race-guard mechanism." },
            { name: "IScanStrategy",            purpose: "Pluggable enumerate/parse/commit policy." },
            { name: "DirectoryLoader",          purpose: "Flat `*.json` specialization paired with `IDirectoryLoaderSink`." },
            { name: "MetadataPackScanStrategy", purpose: "Subdirectory-with-`metadata.json` scan strategy, templated on payload." },
            { name: "MetadataPackRegistryBase", purpose: "QObject base for registries hosting a `MetadataPackScanStrategy`." },
            { name: "ParsedEntry",              purpose: "Parse-result value type: source-path metadata plus a `std::any` payload." },
        ],
        deps: ["QtCore"],
        seeAlso: [
            { slug: "animation", reason: "ProfileLoader, CurveLoader, and AnimationShaderRegistry are clients." },
            { slug: "shaders",   reason: "ShaderRegistry inherits MetadataPackRegistryBase." },
        ],
    },
    {
        slug: "shaders",
        namespace: "PhosphorShaders",
        group: "Rendering",
        oneLiner: "Shader-effect registry, base UBO layout, uniform extension contract.",
        description:
            "The shader-domain pieces every consumer of `phosphor-rendering` builds " +
            "on. `BaseUniforms` is the std140 block (Shadertoy-compatible plus two " +
            "`appField` ints); `IUniformExtension` is the contract for appending " +
            "application-specific data after it. `ShaderRegistry` discovers shader " +
            "packs from search paths via metadata-pack scanning. " +
            "`ShaderIncludeResolver` handles `#include \"…\"` / `#include <…>` in " +
            "GLSL with a depth limit. `IWallpaperProvider` abstracts the active " +
            "desktop wallpaper image path. Split out of the old `phosphor-shell`.",
        keyTypes: [
            { name: "BaseUniforms",          purpose: "std140 base UBO layout with two `appField` escape-hatch ints." },
            { name: "IUniformExtension",     purpose: "Contract for appending custom uniforms after the base UBO." },
            { name: "ShaderRegistry",        purpose: "Per-process shader-effect registry with hot-reload." },
            { name: "ShaderIncludeResolver", purpose: "`#include` expansion with depth limit." },
            { name: "IWallpaperProvider",    purpose: "DE-portable wallpaper image-path source." },
            { name: "CustomParamsKey",       purpose: "Canonical `customParams<N>_<x|y|z|w>` key format." },
        ],
        deps: ["QtCore", "QtGui", "phosphor-fsloader"],
        seeAlso: [
            { slug: "rendering", reason: "ShaderEffect/ShaderNodeRhi consume BaseUniforms + IUniformExtension." },
            { slug: "animation", reason: "AnimationShaderRegistry is a parallel registry for transition effects." },
            { slug: "wayland",   reason: "Sibling of the old phosphor-shell split — Wayland integration lives there." },
        ],
    },
    {
        slug: "rendering",
        namespace: "PhosphorRendering",
        group: "Rendering",
        oneLiner: "ShaderEffect / ShaderNodeRhi / runtime GLSL → SPIR-V.",
        description:
            "QQuickItem plus scene-graph render node plus a runtime GLSL→SPIR-V " +
            "compiler, for hosting multi-pass shader effects in a Qt Quick scene. " +
            "Replaces Qt Quick's built-in `ShaderEffect`, which can't do multipass, " +
            "custom UBOs, or include files. Specialized zone-aware variants " +
            "(`ZoneShaderNodeRhi` + `ZoneUniformExtension`) bake the overlay's " +
            "labels texture and per-zone uniform tail.",
        keyTypes: [
            { name: "ShaderEffect",         purpose: "The QQuickItem you instantiate in QML." },
            { name: "ShaderNodeRhi",        purpose: "QRhi-backed scene-graph node owning pipeline + UBOs." },
            { name: "ShaderCompiler",       purpose: "GLSL → SPIR-V with on-disk cache." },
            { name: "ZoneShaderNodeRhi",    purpose: "Zone-aware subclass: labels texture + zone counts in BaseUniforms." },
            { name: "ZoneUniformExtension", purpose: "Writes zone rects/colors/params into the UBO tail." },
        ],
        deps: ["QtCore", "QtGui", "QtQuick", "phosphor-shaders"],
        seeAlso: [{ slug: "shaders", reason: "BaseUniforms + IUniformExtension live there." }],
    },
    {
        slug: "animation",
        namespace: "PhosphorAnimation",
        group: "Rendering",
        oneLiner: "Motion runtime + shader-transition runtime with JSON profiles.",
        description:
            "Two cooperating runtimes. The motion runtime drives `AnimatedValue<T>` " +
            "through curves, springs, easings, and a per-output `IMotionClock` " +
            "(`QtQuickClock` is the Qt Quick adapter). The shader-transition " +
            "runtime (`PhosphorAnimationShaders` namespace) discovers transition " +
            "shader packs from search paths and picks one per event. Both are " +
            "configured by JSON `Profile` / `ShaderProfile` trees keyed on dot-path " +
            "events (`window.open`, `zone.snapIn`); `optional` fields support " +
            "inherit/override. Curves, profiles, and shader packs hot-reload from " +
            "the user data dir without a daemon restart.",
        keyTypes: [
            { name: "AnimatedValue<T>",      purpose: "Typed in-flight animation; pull-model `value()` reads the clock." },
            { name: "MotionSpec<T>",         purpose: "Runtime call-site bundle: profile, clock, retarget policy." },
            { name: "IMotionClock",          purpose: "Per-output pull-model clock contract." },
            { name: "Profile / ProfileTree", purpose: "Serializable curve+duration+stagger bundle with inheritance." },
            { name: "PhosphorProfileRegistry",purpose: "Process-wide hot-reloading profile registry." },
            { name: "AnimationShaderRegistry",purpose: "Transition shader-pack registry (PhosphorAnimationShaders)." },
            { name: "SurfaceAnimator",       purpose: "ISurfaceAnimator impl that wires both runtimes into phosphor-layer." },
        ],
        deps: ["QtCore", "QtGui", "QtQml", "QtQuick (optional, gated on PHOSPHOR_ANIMATION_QUICK)", "phosphor-fsloader", "phosphor-shaders", "phosphor-layer", "phosphor-rendering"],
        seeAlso: [
            { slug: "fsloader",  reason: "Profile, curve, and shader-pack discovery use its loaders." },
            { slug: "rendering", reason: "Host items consume the chosen effect's compiled shader." },
            { slug: "shaders",   reason: "Shares the metadata-pack scan strategy and IUniformExtension contract." },
        ],
    },
    {
        slug: "layout-api",
        // Include dir is PhosphorLayoutApi/ but the headers declare
        // `namespace PhosphorLayout` — Doxygen names the page after the
        // namespace (namespacePhosphorLayout.html).
        namespace: "PhosphorLayout",
        group: "Layout",
        oneLiner: "Layout description interfaces + provider registry.",
        description:
            "The shared vocabulary the zones and tiles libraries both speak. " +
            "`ILayoutSource` is the canonical layout-producer contract. " +
            "`ILayoutSourceFactory` and `ILayoutSourceRegistry` are the provider-" +
            "side seams; `LayoutSourceProviderRegistry` + `LayoutSourceBundle` are " +
            "the composition-root glue that lets a process advertise providers " +
            "once. Plus the cross-cutting value types: `LayoutId`, " +
            "`AlgorithmMetadata`, `AspectRatioClass`, `EdgeGaps`, " +
            "`CompositeLayoutSource`, `LayoutPreview`.",
        keyTypes: [
            { name: "ILayoutSource",                purpose: "Canonical layout producer contract." },
            { name: "ILayoutSourceFactory",         purpose: "Builds an ILayoutSource for a given LayoutId." },
            { name: "ILayoutSourceRegistry",        purpose: "Read-side provider catalog with `contentsChanged`." },
            { name: "LayoutSourceProviderRegistry", purpose: "Process-wide \"which providers exist\" registrar." },
            { name: "CompositeLayoutSource",        purpose: "Multiplexes several ILayoutSources." },
            { name: "AlgorithmMetadata",            purpose: "Tiling algorithm self-description for picker UI." },
            { name: "LayoutPreview",                purpose: "Renderable thumbnail of any layout." },
        ],
        deps: ["QtCore"],
    },
    {
        slug: "zones",
        namespace: "PhosphorZones",
        group: "Layout",
        oneLiner: "Manual zone data model, registry, and ILayoutSource.",
        description:
            "The heart of the manual-tiling model. `Zone` is a UUID-keyed rect with " +
            "metadata; `Layout` is a collection of zones plus per-context " +
            "(screen/desktop/activity) assignment rules. `ZoneDetector` resolves " +
            "cursor-to-zone. `LayoutRegistry` is the concrete catalog + " +
            "assignment store implementing both `IZoneLayoutRegistry` and the " +
            "`ILayoutSourceRegistry` provider contract; `ZonesLayoutSource` " +
            "publishes manual layouts to the rest of the stack via " +
            "`ILayoutSource`. JSON persistence uses normalized 0..1 coordinates so " +
            "the same layout works on any screen size.",
        keyTypes: [
            { name: "Zone",                       purpose: "Rect, UUID id, label, appearance." },
            { name: "Layout",                     purpose: "Collection of zones plus app-rule auto-snap mappings." },
            { name: "IZoneDetector / ZoneDetector",purpose: "Cursor-to-zone resolver with adjacency-graph navigation." },
            { name: "IZoneLayoutRegistry",        purpose: "Catalog contract: enumerate, mutate, set active layout." },
            { name: "LayoutRegistry",             purpose: "Concrete IZoneLayoutRegistry + per-context assignment store." },
            { name: "ZonesLayoutSource",          purpose: "ILayoutSource adapter for manual layouts." },
            { name: "ZoneHighlighter",            purpose: "Overlay highlight state machine (hover/drag/snap-flash)." },
        ],
        deps: ["QtCore", "QtGui", "phosphor-layout-api", "phosphor-geometry", "phosphor-config", "phosphor-identity", "phosphor-screens"],
        seeAlso: [
            { slug: "identity",     reason: "WindowId for assignments." },
            { slug: "layout-api",   reason: "ILayoutSource and registry contracts." },
            { slug: "snap-engine",  reason: "Consumes LayoutRegistry + ZoneDetector for manual snapping." },
            { slug: "tiles",        reason: "Autotile algorithms produce the same Layout shape." },
        ],
    },
    {
        slug: "tiles",
        namespace: "PhosphorTiles",
        group: "Layout",
        oneLiner: "Tiling algorithms (Luau via pluau), the registry, and TilingState.",
        description:
            "The algorithm vocabulary and per-screen tiling state. " +
            "`TilingAlgorithm` is the base; `LuauTileAlgorithm` is the single " +
            "concrete implementation — every layout (binary-split, master-stack, " +
            "columns, spiral, …) ships as a `.luau` script in `data/algorithms/`, " +
            "written against the `pluau` standard library. There are no hard-coded " +
            "C++ geometry algorithms. `ScriptedAlgorithmLoader` discovers and " +
            "hot-reloads `*.luau` files; `AlgorithmRegistry` is the concrete " +
            "catalog. The Luau host (read-only sandbox, watchdog, marshalling) " +
            "lives in `phosphor-scripting`. `TilingState` tracks per-screen window " +
            "order + master count + split tree and implements `IPlacementState`. " +
            "`AutotileLayoutSource` is the `ILayoutSource` adapter. The runtime " +
            "engine lives in `phosphor-tile-engine`.",
        keyTypes: [
            { name: "TilingAlgorithm",       purpose: "Abstract base; calculateZones(TilingParams) → QVector<QRect>." },
            { name: "LuauTileAlgorithm",     purpose: "The concrete TilingAlgorithm; delegates to a Luau script." },
            { name: "ScriptedAlgorithmLoader",purpose: "Discovers *.luau files, validates names, registers + hot-reloads them." },
            { name: "AlgorithmRegistry",     purpose: "Concrete catalog of registered LuauTileAlgorithms." },
            { name: "TilingState",           purpose: "Per-screen state implementing IPlacementState." },
            { name: "AutotileLayoutSource",  purpose: "ILayoutSource adapter wrapping the registry." },
            { name: "AutotilePreviewRender", purpose: "Paint-a-thumbnail helper for the algorithm picker." },
        ],
        deps: ["QtCore", "phosphor-layout-api", "phosphor-engine", "phosphor-scripting", "phosphor-fsloader"],
        seeAlso: [
            { slug: "tile-engine", reason: "Runtime engine that drives algorithms in response to compositor events." },
            { slug: "zones",       reason: "Operates on Layout / Zone." },
        ],
    },
    {
        slug: "engine",
        namespace: "PhosphorEngine",
        group: "Engines",
        oneLiner: "Unified placement-engine surface + shared service contracts.",
        description:
            "Names every user intent (move, swap, focus, assign-to-zone, …) on " +
            "`IPlacementEngine` so the daemon's hot path is one polymorphic call " +
            "regardless of placement mode. `PlacementEngineBase` owns the " +
            "universal Unmanaged/EngineOwned/Floated FSM. The library also " +
            "declares the cross-engine service contracts (`IWindowRegistry`, " +
            "`IWindowTrackingService`, `IVirtualDesktopManager`, " +
            "`IGeometrySettings`, `ISnapSettings`, `IAutotileSettings`) so the " +
            "daemon wires them up once and engines just consume.",
        keyTypes: [
            { name: "IPlacementEngine",      purpose: "Intent dispatcher for move, swap, assign, and focus operations." },
            { name: "IPlacementState",       purpose: "Read-only per-screen state contract." },
            { name: "PlacementEngineBase",   purpose: "Base class implementing the universal window-state FSM." },
            { name: "IWindowTrackingService",purpose: "Cross-engine shared store for assignments and float state." },
            { name: "IWindowRegistry",       purpose: "Window-id canonicalizer + appId-from-instance lookup." },
            { name: "NavigationContext",     purpose: "(windowId, screenId) target for an intent." },
        ],
        deps: ["QtCore", "QtGui", "phosphor-geometry", "phosphor-identity"],
        seeAlso: [
            { slug: "snap-engine", reason: "SnapState implements IPlacementState for snap-mode." },
            { slug: "tile-engine", reason: "AutotileEngine drives autotile-mode through this surface." },
            { slug: "placement",   reason: "WindowTrackingService implements IWindowTrackingService over this surface." },
        ],
    },
    {
        slug: "snap-engine",
        namespace: "PhosphorSnapEngine",
        group: "Engines",
        oneLiner: "Manual zone-based placement engine.",
        description:
            "Implements `IPlacementEngine` for screens running a user-drawn zone " +
            "layout. Owns auto-snap on window open, directional zone navigation, " +
            "floating, rotation, and resnap-on-layout-change. Owns `SnapState` " +
            "(per-screen `IPlacementState` for zone assignments + pre-tile " +
            "geometry) and `SnapNavigationTargetResolver` (pure compute for " +
            "keyboard-navigation target geometries). Reads from " +
            "`LayoutRegistry`, `ZoneDetector`, and the shared engine " +
            "services; reaches into compositor-shadow state through narrow typed " +
            "interfaces (`INavigationStateProvider`, `IZoneAdjacencyResolver`) " +
            "the daemon's adaptors implement.",
        keyTypes: [
            { name: "SnapEngine",                  purpose: "Concrete IPlacementEngine for manual zone layouts." },
            { name: "SnapState",                   purpose: "Per-screen IPlacementState: zone assignments, pre-tile geometry." },
            { name: "ISnapSettings",               purpose: "Settings contract (declared in PhosphorEngine)." },
            { name: "INavigationStateProvider",    purpose: "Narrow read-only state contract the daemon implements." },
            { name: "IZoneAdjacencyResolver",      purpose: "Directional zone lookup contract the daemon implements." },
            { name: "SnapNavigationTargetResolver",purpose: "Pure compute for move/focus/swap/cycle/restore target geometries." },
        ],
        deps: ["QtCore", "QtGui", "phosphor-engine", "phosphor-zones", "phosphor-protocol", "phosphor-identity", "phosphor-screens"],
        seeAlso: [
            { slug: "engine",      reason: "Implements IPlacementEngine; reads its service contracts." },
            { slug: "zones",       reason: "Consumes LayoutRegistry, IZoneDetector, ZoneHighlighter." },
            { slug: "tile-engine", reason: "Sibling autotile engine; same IPlacementEngine contract." },
        ],
    },
    {
        slug: "scroll-engine",
        namespace: "PhosphorScrollEngine",
        group: "Engines",
        oneLiner: "Scrolling-strip placement engine.",
        description:
            "Implements `IPlacementEngine` for screens running Scrolling mode. " +
            "Windows form columns on an endless strip and the screen is a viewport " +
            "onto it, so opening a window slides its neighbors aside and scrolls " +
            "the view instead of resizing them. The engine owns column widths and " +
            "their preset cycles, whether a column stacks its windows or tabs " +
            "them, consume-and-expel between columns, focus centering policies, " +
            "and the stash a minimized window returns from. `StripAxis` abstracts " +
            "the direction, so the same code runs a side-to-side strip on a " +
            "landscape monitor and a top-to-bottom one on a portrait panel " +
            "without a second implementation. Windows too large for the strip fall " +
            "back to the shared floating support.",
        keyTypes: [
            { name: "ScrollEngine",   purpose: "Concrete IPlacementEngine for scrolling screens." },
            { name: "ScrollStrip",    purpose: "The endless column strip: insertion, consume/expel, width presets, scroll offset." },
            { name: "ScrollState",    purpose: "Per-screen IPlacementState: column membership, widths, viewport position." },
            { name: "StripAxis",      purpose: "Direction abstraction letting every operation run side-to-side or top-to-bottom." },
            { name: "IScrollSettings",purpose: "Settings contract (declared in PhosphorEngine)." },
            { name: "StashedStrip",   purpose: "Saved column layout a minimized or floated window is restored into." },
        ],
        deps: ["QtCore", "phosphor-engine", "phosphor-protocol", "phosphor-identity", "phosphor-screens"],
        seeAlso: [
            { slug: "engine",      reason: "Implements IPlacementEngine; reads its service contracts." },
            { slug: "snap-engine", reason: "Sibling manual-zone engine; same IPlacementEngine contract." },
            { slug: "tile-engine", reason: "Sibling autotile engine; same IPlacementEngine contract." },
        ],
    },

    {
        slug: "tile-engine",
        namespace: "PhosphorTileEngine",
        group: "Engines",
        oneLiner: "Automatic-tiling placement engine.",
        description:
            "Implements `IPlacementEngine` for screens running an autotile " +
            "algorithm. Drives the algorithms from `phosphor-tiles` in response to " +
            "compositor events: window open / close / focus, ratio + master-count " +
            "tweaks, per-screen overrides, and overflow auto-floating when the " +
            "tiled count exceeds `maxWindows`. `NavigationController` lifts focus / " +
            "swap / rotate / split-ratio out of the engine without forking state. " +
            "`OverflowManager` returns float-list deltas without mutating " +
            "`TilingState`. `PerScreenConfigResolver` resolves per-screen " +
            "overrides → global config. Per-app restore queues capped at 16 " +
            "entries.",
        keyTypes: [
            { name: "AutotileEngine",         purpose: "Concrete IPlacementEngine for autotile screens." },
            { name: "AutotileConfig",         purpose: "Global config: default algorithm, gaps, master count, per-algorithm settings." },
            { name: "IAutotileSettings",      purpose: "Settings contract (declared in PhosphorEngine)." },
            { name: "NavigationController",   purpose: "Stateless helper for focus / swap / rotate / split-ratio." },
            { name: "OverflowManager",        purpose: "Per-screen tracking of auto-floated overflow windows." },
            { name: "PerScreenConfigResolver",purpose: "Per-screen override → global config resolution." },
        ],
        deps: ["QtCore", "phosphor-engine", "phosphor-tiles", "phosphor-zones", "phosphor-identity", "phosphor-screens"],
        seeAlso: [
            { slug: "tiles",       reason: "Algorithm vocabulary, Luau sandbox, TilingState." },
            { slug: "engine",      reason: "Implements IPlacementEngine; reads its service contracts." },
            { slug: "snap-engine", reason: "Sibling manual-zone engine." },
        ],
    },
    {
        slug: "wayland",
        namespace: "PhosphorWayland",
        group: "Surfaces",
        oneLiner: "Custom QPA plugin + LayerSurface wrapper.",
        description:
            "The lowest level of the layer-shell stack. A custom QPA plugin " +
            "(`phosphorwayland`) mounts `QWindow`s on top of " +
            "`zwlr_layer_shell_v1` surfaces; `LayerSurface` is the pure-Qt " +
            "wrapper that exposes layer / anchors / exclusive-zone / margins / " +
            "keyboard interactivity as `Q_PROPERTY`s. " +
            "`registerLayerShellPlugin()` is a header-only helper that sets the " +
            "QPA env var when a Wayland compositor is actually running. Split " +
            "out of the old `phosphor-shell` along with `phosphor-shaders`.",
        keyTypes: [
            { name: "LayerSurface",             purpose: "QObject wrapper around a zwlr_layer_shell_v1 surface; pure Qt API." },
            { name: "registerLayerShellPlugin", purpose: "Header-only env-var setup before QGuiApplication." },
            { name: "ForeignToplevel",          purpose: "ext/wlr foreign-toplevel consumer for taskbars and window lists." },
            { name: "IdleNotifier",             purpose: "`ext-idle-notify-v1` wrapper for idle / active detection." },
            { name: "IdleInhibitor",            purpose: "`zwp-idle-inhibit-v1` wrapper to suppress idle while active." },
            { name: "LayerSurfaceProps",        purpose: "Property-key constants for LayerSurface ↔ QPA plugin communication." },
        ],
        deps: ["QtCore", "QtGui", "wayland-client", "wlr-layer-shell-v1"],
        seeAlso: [
            { slug: "layer",   reason: "Policy layer (roles, per-screen registry, topology coordinator) on top." },
            { slug: "shaders", reason: "Sibling of the old phosphor-shell split — shader domain lives there." },
        ],
    },
    {
        slug: "layer",
        namespace: "PhosphorLayer",
        group: "Surfaces",
        oneLiner: "Layer-shell surface primitives: Surface, factory, registry, coordinator.",
        description:
            "Policy layer on top of `phosphor-wayland`. `Surface` is the per-" +
            "overlay wrapper; `SurfaceFactory` builds it with injected " +
            "`ILayerShellTransport`, `IQmlEngineProvider`, `IScreenProvider`, and " +
            "`ISurfaceAnimator`. `ScreenSurfaceRegistry<T>` tracks one-surface-per-" +
            "screen mappings; `TopologyCoordinator` debounces `screensChanged` and " +
            "reconciles. `defaults/` ships bundled implementations " +
            "(`PhosphorWaylandTransport`, `JsonSurfaceStore`, " +
            "`DefaultScreenProvider`, `NoOpSurfaceAnimator`, " +
            "`XdgToplevelTransport`) so composition roots wire the common case in " +
            "three lines.",
        keyTypes: [
            { name: "Surface",                  purpose: "Per-overlay wrapper around a layer-shell role." },
            { name: "SurfaceFactory",           purpose: "Stateless builder: SurfaceConfig → Surface." },
            { name: "Role",                     purpose: "Enum + metadata for well-known overlay roles." },
            { name: "ScreenSurfaceRegistry<T>", purpose: "Per-screen surface tracking (template)." },
            { name: "TopologyCoordinator",      purpose: "Debounces screensChanged; reconciles registry." },
            { name: "ILayerShellTransport",     purpose: "Adapter into the Wayland binding." },
            { name: "ISurfaceStore",            purpose: "Persistence of per-surface state across restarts." },
        ],
        deps: ["QtCore", "QtGui", "QtQml", "QtQuick", "phosphor-wayland"],
        seeAlso: [
            { slug: "wayland",  reason: "Default transport binds to its LayerSurface." },
            { slug: "surfaces", reason: "Higher-level surface manager built on these primitives." },
        ],
    },
    {
        slug: "surface",
        namespace: "PhosphorSurfaceShaders",
        group: "Rendering",
        oneLiner: "Per-window shader effects and window decoration profiles.",
        description:
            "The second shader family beside the zone overlays in " +
            "`phosphor-shaders`: effects that draw on a window itself rather than " +
            "on the compositor's overlay surfaces. Blur and glass packs sample the " +
            "backdrop behind the window through a downscaled multipass chain, " +
            "border packs paint the frame, and ambience packs tint or texture the " +
            "content. `SurfaceShaderRegistry` discovers packs from disk on the " +
            "same `MetadataPackRegistryBase` contract the overlay registry uses, " +
            "so a user pack in the data directory loads with no rebuild. " +
            "`DecorationProfile` binds a set of packs and their parameters to a " +
            "window, and `DecorationProfileTree` resolves which profile a given " +
            "window inherits.",
        keyTypes: [
            { name: "SurfaceShaderRegistry", purpose: "Disk-backed discovery and lookup of surface shader packs." },
            { name: "SurfaceShaderEffect",   purpose: "One resolved effect: fragment shader, backdrop need, buffer chain, parameters." },
            { name: "DecorationProfile",     purpose: "A named bundle of surface effects and their parameter values." },
            { name: "DecorationProfileTree", purpose: "Resolves the profile a window inherits from the profile hierarchy." },
            { name: "SurfaceUniformProfile", purpose: "`IUboProfile` implementation packing the per-window uniform block." },
        ],
        deps: ["QtCore", "QtGui", "phosphor-shaders", "phosphor-registry", "phosphor-fsloader"],
        seeAlso: [
            { slug: "shaders",   reason: "Sibling overlay-shader family; shares the pack registry base and GLSL contract." },
            { slug: "rendering", reason: "Supplies the multipass pipeline the backdrop chain runs on." },
        ],
    },

    {
        slug: "surfaces",
        namespace: "PhosphorSurfaces",
        group: "Surfaces",
        oneLiner: "Surface manager with QML loading and Vulkan wiring.",
        description:
            "Higher-level surface manager on top of `phosphor-layer`. Given a " +
            "`SurfaceConfig`, `SurfaceManager` warms up a QML scene synchronously " +
            "and rejects async QML load paths, so callers must pass `qrc:/` or " +
            "`file:/` URLs that resolve without a network hop. It creates the " +
            "layer-shell window, wires in a caller-owned or library-managed " +
            "`QVulkanInstance`, and hands back a `Surface*`. This is what app " +
            "code actually instantiates when it needs a zone overlay, a drag " +
            "ghost, or any layer-shell QML scene.",
        keyTypes: [
            { name: "SurfaceManager",       purpose: "Factory and owner for layer-shell surfaces." },
            { name: "SurfaceManagerConfig", purpose: "QML-engine, Vulkan, and pipeline-cache wiring." },
        ],
        deps: ["QtCore", "QtQuick", "phosphor-layer", "phosphor-shell-patterns"],
        seeAlso: [{ slug: "layer", reason: "Builds on Surface / SurfaceFactory / transport primitives." }],
    },
    {
        slug: "screens",
        namespace: "PhosphorScreens",
        group: "Surfaces",
        oneLiner: "Physical and virtual screen topology resolver.",
        description:
            "Maps a cursor position to the screen ID the next event should route " +
            "to. `ScreenManager` tracks physical " +
            "screens, user-defined virtual sub-regions within them, and panel " +
            "reservations via a pluggable `IPanelSource` per desktop. `ScreenResolver` " +
            "maps a global point to its effective screen and virtual screen. " +
            "`VirtualScreenSwapper` handles D-Bus-addressable " +
            "directional virtual-screen swaps. `DBusScreenAdaptor` exposes the whole " +
            "surface on the canonical `org.phosphor_works.Placement.Screen` interface so downstream " +
            "consumers stay compositor-agnostic.",
        keyTypes: [
            { name: "ScreenManager",        purpose: "Physical and virtual screen topology state with change signals." },
            { name: "ScreenResolver",       purpose: "Point-to-screen lookup; accepts an optional D-Bus endpoint override." },
            { name: "VirtualScreenSwapper", purpose: "D-Bus-addressable directional virtual-screen swaps (left/right/up/down)." },
            { name: "IPanelSource",         purpose: "Pluggable panel-reservation source per desktop; the Plasma source ships built in." },
            { name: "DBusScreenAdaptor",    purpose: "Canonical `org.phosphor_works.Placement.Screen` D-Bus surface." },
        ],
        deps: ["QtCore", "QtGui", "QtDBus", "phosphor-identity", "phosphor-protocol", "phosphor-wayland"],
        seeAlso: [
            { slug: "identity", reason: "VirtualScreenId is the stable screen handle." },
            { slug: "protocol", reason: "Service / interface names come from ServiceConstants." },
        ],
    },
    {
        slug: "shortcuts",
        namespace: "PhosphorShortcuts",
        group: "Foundations",
        oneLiner: "Pluggable global-shortcut backends.",
        description:
            "A `Registry` and `IBackend` pair. Client code registers shortcut IDs, " +
            "and backends translate them into platform shortcut primitives. Ships with " +
            "a KGlobalAccel backend and an XDG Portal backend.",
        keyTypes: [
            { name: "Registry",        purpose: "Client-facing API: bind / rebind / unbind shortcut ids with callbacks." },
            { name: "IBackend",        purpose: "Abstract backend. Shipped implementations are KGlobalAccel and XDG Portal." },
            { name: "IAdhocRegistrar", purpose: "Transient binding (PhosphorShortcutsIntegration) that skips persistent storage." },
            { name: "createBackend",   purpose: "Factory free function: builds the right IBackend from a BackendHint." },
            { name: "BackendHint",     purpose: "Enum selecting or auto-detecting the backend (Auto / KGlobalAccel / Portal)." },
        ],
        deps: ["QtCore", "QtGui"],
    },
    {
        slug: "audio",
        namespace: "PhosphorAudio",
        group: "Rendering",
        oneLiner: "Audio spectrum input for audio-reactive shaders.",
        description:
            "Lightweight audio-spectrum feed for shader effects without linking Qt " +
            "Multimedia or writing a PulseAudio client directly. " +
            "`IAudioSpectrumProvider` is the contract; `CavaSpectrumProvider` shells " +
            "out to the user's existing `cava` install, parses its raw-byte output, " +
            "and emits normalized FFT bars at a configurable framerate. Drop it in " +
            "as a UBO feeder for visualizer overlays without the app having to know " +
            "anything about PulseAudio, PipeWire, or ALSA.",
        keyTypes: [
            { name: "IAudioSpectrumProvider", purpose: "Spectrum-provider contract: start, stop, bar count, framerate." },
            { name: "CavaSpectrumProvider",   purpose: "`cava`-backed implementation that normalizes FFT bars." },
        ],
        deps: ["QtCore"],
        seeAlso: [{ slug: "shaders", reason: "Spectrum feeds shader UBOs through IUniformExtension." }],
    },
    {
        slug: "workspaces",
        namespace: "PhosphorWorkspaces",
        group: "Foundations",
        oneLiner: "Virtual desktop and activity tracking.",
        description:
            "Compositors and window managers need to know which virtual desktop " +
            "or activity is active and react to switches. `VirtualDesktopManager` " +
            "tracks KWin virtual desktops via D-Bus: current desktop, count, " +
            "names, and UUID mapping. `ActivityManager` tracks KDE Activities " +
            "via KActivities or PlasmaActivities as an optional compile-time " +
            "dependency. Any consumer that needs workspace awareness links the " +
            "library directly, independently of the PlasmaZones daemon.",
        keyTypes: [
            { name: "VirtualDesktopManager", purpose: "KWin virtual-desktop state: current, count, names, UUID mapping." },
            { name: "ActivityManager",       purpose: "KDE Activities state via KActivities or PlasmaActivities (optional)." },
        ],
        deps: ["QtCore", "QtDBus", "phosphor-engine", "KF6Activities (optional)"],
        seeAlso: [
            { slug: "engine", reason: "ActivityManager and VirtualDesktopManager implement engine-side workspace contracts." },
        ],
    },
    {
        slug: "placement",
        namespace: "PhosphorPlacement",
        group: "Engines",
        oneLiner: "Window-zone tracking, floating state, auto-snap, and resnap.",
        description:
            "Core business logic for zone-based window management. Tracks which " +
            "windows are in which zones, handles floating and unfloating, " +
            "auto-snaps new windows to their last-used zone, resnaps when " +
            "layouts or screens change, rotates windows between zones, and " +
            "answers empty-zone queries for snap-assist. The daemon owns a " +
            "`WindowTrackingService` instance and exposes it over D-Bus, so any " +
            "compositor plugin gets this logic without linking the library. The " +
            "daemon decides placement and the plugin applies it.",
        keyTypes: [
            { name: "WindowTrackingService", purpose: "Zone assignments, floating state, auto-snap, resnap, rotation." },
            { name: "IGeometryResolver",     purpose: "Interface a consumer implements to resolve gaps and padding for the active screen." },
            { name: "PlacementConfig",       purpose: "Value struct for runtime config; replaces direct ISettings coupling." },
        ],
        deps: ["QtCore", "QtGui", "phosphor-engine", "phosphor-snap-engine", "phosphor-zones", "phosphor-protocol", "phosphor-screens", "phosphor-workspaces", "phosphor-identity", "phosphor-layout-api"],
        seeAlso: [
            { slug: "engine",      reason: "Implements IWindowTrackingService and related engine service contracts." },
            { slug: "snap-engine", reason: "Reads WindowTrackingService for manual-mode placement decisions." },
            { slug: "tile-engine", reason: "Reads WindowTrackingService for autotile placement decisions." },
        ],
    },
    {
        slug: "overlay",
        namespace: "PhosphorOverlay",
        group: "Shell",
        oneLiner: "Per-screen layer-shell shell hosts with named slot vocabulary.",
        description:
            "Helper layer on top of `phosphor-layer`, `phosphor-surfaces`, and " +
            "`phosphor-animation`. Given a consumer-provided surface factory, " +
            "`ShellHost` owns the per-screen layer-shell shell lifecycle " +
            "(create, destroy, rekey), the slot map keyed by consumer-chosen " +
            "slot names, animator-driven slot hides, and per-role animator " +
            "config registration. Knows nothing about zones, layouts, or " +
            "specific content; consumers wire their own slot vocabulary " +
            "through callbacks.",
        keyTypes: [
            { name: "ShellHost",             purpose: "Per-screen ShellState map, lifecycle, and animator wiring." },
            { name: "ShellState",            purpose: "One screen's layer-shell surface, QQuickWindow, physical screen, and slot map." },
            { name: "SlotEntry",             purpose: "One slot: QPointer<QQuickItem> + PhosphorLayer::Role." },
            { name: "makePerInstanceRole()", purpose: "Build a per-instance Role by appending screenId and generation to a scope prefix." },
        ],
        deps: ["QtCore", "QtQuick", "phosphor-layer", "phosphor-shell-patterns", "phosphor-surfaces", "phosphor-animation", "phosphor-screens"],
        seeAlso: [
            { slug: "layer",     reason: "Owns the Role vocabulary ShellHost composes from." },
            { slug: "surfaces",  reason: "Surface and SurfaceFactory primitives ShellHost coordinates." },
            { slug: "animation", reason: "Slot hides drive animators from this library's profile registry." },
        ],
    },
    {
        slug: "shell-patterns",
        namespace: "PhosphorShellPatterns",
        group: "Shell",
        oneLiner: "Named UI-pattern recipes on top of phosphor-layer Role.",
        description:
            "The axis-2 vocabulary between wlr-layer-shell wire primitives in " +
            "`phosphor-layer` and consumer-side application roles. " +
            "`phosphor-layer` exposes domain-agnostic Role bundles of layer, " +
            "anchors, exclusive zone, and keyboard interactivity; this library " +
            "names the UI patterns a shell wants (a wallpaper, a panel, a " +
            "modal, a toast) as ready-to-use Role values, so consumers compose " +
            "their public roles from named recipes instead of re-deriving the " +
            "combo each time. Any Phosphor shell links this, starting with " +
            "PlasmaZones.",
        keyTypes: [
            { name: "Wallpaper", purpose: "Background-layer Role preset: all anchors, exclusive zone 0, no keyboard." },
            { name: "Panel",     purpose: "Edge-anchored Role factory reserving space via exclusive zone; takes an Edge." },
            { name: "Modal",     purpose: "Top-layer keyboard-grabbing Role preset for modal dialogs." },
            { name: "Toast",     purpose: "Corner-anchored click-through Role factory; takes a Corner." },
            { name: "Hud",       purpose: "Overlay-layer click-through Role preset for drag indicators and highlights." },
            { name: "Floating",  purpose: "Overlay-layer no-anchor Role preset; consumer supplies the position." },
        ],
        deps: ["QtCore", "QtGui", "phosphor-layer"],
        seeAlso: [
            { slug: "layer",   reason: "Provides the Role primitive these recipes compose." },
            { slug: "overlay", reason: "ShellHost uses these patterns when consumers don't supply a custom Role." },
        ],
    },

    {
        slug: "shell-widgets",
        namespace: "Phosphor.Widgets",
        group: "Shell",
        oneLiner: "QML parts that the shell surfaces share.",
        description:
            "The `Phosphor.Widgets` module holds the parts that the shell surfaces " +
            "share. These are the ground of a surface, buttons, icons, the focus " +
            "ring, and the spectrum rail, stroke and underline. It also has the " +
            "miniature of the placement map, the audio spectrum, and live thumbnails " +
            "of windows. The singletons of `phosphor-theme` supply the colors and the " +
            "motion, so a new palette reaches each widget with no change to the " +
            "widget. Sliders, text fields and cards come from `Phosphor.Design`.",
        keyTypes: [
            { name: "ShellSurface",       purpose: "Ground of a shell surface, with its border and its shadow." },
            { name: "ShellButton",        purpose: "Button with an icon, a text or both. It can be flat or outlined." },
            { name: "ShellIcon",          purpose: "Icon by name or URL, with an optional tint." },
            { name: "FocusRing",          purpose: "Keyboard focus of a filled control: a ring outside it, with a gap." },
            { name: "SpectrumRail",       purpose: "Gradient rail on a screen edge, sampled by position." },
            { name: "PlacementMiniature", purpose: "Placement map of a screen (zones, tiles or strip columns) as a miniature." },
            { name: "DecorationSlot",     purpose: "Place where a surface pack decorates the chrome." },
            { name: "WindowThumbnail",    purpose: "Live thumbnail of a window or an output." },
        ],
        deps: ["QtCore", "QtGui", "QtQuick", "QtQml", "QtQuickShapes", "QtSvg", "QtWaylandClient", "phosphor-theme", "phosphor-design", "phosphor-animation", "phosphor-audio", "phosphor-identity", "phosphor-wayland"],
        seeAlso: [
            { slug: "theme", reason: "Supplies the tokens every widget binds its colors and motion through." },
            { slug: "shell", reason: "The framework that hosts surfaces built from these atoms." },
        ],
    },

    {
        slug: "shell-notifications",
        namespace: "Phosphor.Notifications",
        group: "Shell",
        oneLiner: "Notification center, its cards and the rules for each app.",
        description:
            "The `Phosphor.Notifications` QML module holds the notification center " +
            "of the shell. `NotificationCenter` shows the history in stacks, one for " +
            "each app, with an undo for " +
            "Clear. A card opens to its full text, its picture, its buttons and its " +
            "reply field. `NotificationRulesPanel` edits the rules for each app: no " +
            "popup, or a popup with a different time. `NotificationRulesModel` keeps " +
            "the rules in a JSON file. The popup of a new notification is " +
            "`ToastDrawerCard` in `Phosphor.Bar`. The host gives the center a " +
            "`backend` object, so the module is not tied to a notification server.",
        keyTypes: [
            { name: "NotificationCenter",     purpose: "The inbox: stacks for each app, undo for Clear, and the rules as a second page." },
            { name: "NotificationCard",       purpose: "One notification: icon, title, text, time, picture, actions and reply." },
            { name: "NotificationRulesPanel", purpose: "Editor of the rules: silent switch, duration, list of recent apps, and entry of a desktop ID." },
            { name: "NotificationRulesModel", purpose: "C++ list model and JSON store of the rules. `evaluate()` gives the rule of a notification." },
        ],
        deps: ["QtCore", "QtGui", "QtQuick", "QtQml", "QtQuickShapes", "QtQuickControls2", "phosphor-theme", "phosphor-design", "phosphor-shell-widgets"],
        seeAlso: [
            { slug: "shell-bar",             reason: "Shows the center and the popups in the drawer of the bar." },
            { slug: "service-notifications", reason: "The `org.freedesktop.Notifications` server that a host connects to the center." },
        ],
    },
    {
        slug: "compositor",
        namespace: "PhosphorCompositor",
        group: "Surfaces",
        oneLiner: "Compositor-plugin SDK — the plugin side of the daemon / plugin split.",
        description:
            "PlasmaZones splits into a daemon that owns placement logic and a " +
            "compositor plugin that observes windows and applies geometry. " +
            "This library is the plugin side of that split. A plugin links " +
            "`PhosphorCompositor`, implements `ICompositorBridge` to map " +
            "native window handles to the daemon's vocabulary, wires the " +
            "handler interfaces for drag and geometry callbacks, and lets " +
            "`DaemonClient` manage all D-Bus communication.",
        keyTypes: [
            { name: "ICompositorBridge", purpose: "Interface a plugin implements for window lookup, identity, properties, filtering, and actions." },
            { name: "DaemonClient",      purpose: "Typed D-Bus client: registration, service watching, reconnection, method calls, signal dispatch." },
            { name: "IDragHandler",      purpose: "Callback contract for drag start, move, end, and policy-change events from the daemon." },
            { name: "IGeometryHandler",  purpose: "Callback contract for geometry apply, batch operations, raise, and activate." },
        ],
        deps: ["QtCore", "QtGui", "QtDBus", "phosphor-protocol", "phosphor-identity", "phosphor-animation"],
        seeAlso: [
            { slug: "protocol", reason: "Wire-level D-Bus paths and service names live there." },
            { slug: "engine",   reason: "Daemon-side service contracts the plugin invokes through DaemonClient." },
        ],
    },
    {
        slug: "shell",
        namespace: "PhosphorShell",
        group: "Shell",
        oneLiner: "Quickshell-style declarative QML framework for layer-shell desktop shells.",
        description:
            "The infrastructure layer between `phosphor-wayland` / " +
            "`phosphor-layer` and the consumer QML config that describes " +
            "what the shell should look like. A shell binary constructs a " +
            "`ShellEngine`, points it at an XDG config tree, and the engine " +
            "instantiates the user's QML which declares `PanelWindow`, " +
            "`PopupWindow`, and friends. Each window type creates the " +
            "appropriate layer-shell surface through `phosphor-layer` " +
            "underneath, so the QML author writes panels without touching " +
            "wlr-protocol primitives. API mirrors Quickshell where it " +
            "matters so existing configs port with minimal rework.",
        keyTypes: [
            { name: "ShellEngine",         purpose: "Top-level lifecycle: QML engine, config discovery, reload." },
            { name: "ShellLoader",         purpose: "Discovers and loads the user's QML config from XDG paths." },
            { name: "PanelWindow",         purpose: "Layer-shell-backed panel window with edge anchoring and exclusive zone." },
            { name: "PopupWindow",         purpose: "Top-layer popup with optional keyboard grab and parent anchoring." },
            { name: "Variants",            purpose: "Lazy per-screen instantiation of declarative content." },
            { name: "PersistentProperties",purpose: "QML-friendly persistence of property values across launches." },
            { name: "Process",             purpose: "Sandboxed subprocess runner exposed to QML." },
            { name: "Toplevels",           purpose: "`ext-foreign-toplevel-list-v1` consumer for taskbars and window lists." },
        ],
        deps: ["QtCore", "QtGui", "QtQuick", "QtQml", "phosphor-layer", "phosphor-rendering", "phosphor-shaders", "phosphor-wayland"],
        seeAlso: [
            { slug: "service-sni",    reason: "System tray host and dbusmenu the shell renders." },
            { slug: "layer",          reason: "Role vocabulary the window types compose from." },
            { slug: "shell-patterns", reason: "Named Role recipes the panels use." },
        ],
    },
    {
        slug: "registry",
        namespace: "PhosphorRegistry",
        group: "Foundations",
        oneLiner: "Factory-by-name registry and plugin loader for shell extension seams.",
        description:
            "Generalizes the per-domain registry pattern into one `Registry<T>` " +
            "template the shell instantiates once per UI seam: bar widgets, " +
            "control-center tiles, launcher providers, OSDs, and desktop widgets. " +
            "Built-ins register explicitly at the composition root, with no " +
            "static-init magic. It also owns the plugin path, scanning `.so` plus " +
            "`manifest.json` bundles under `~/.local/share/phosphor/plugins/`, " +
            "validating their ABI, and hot-reloading them on disk change.",
        keyTypes: [
            { name: "Registry<T>",  purpose: "Template registry of `T` factories keyed by `T::id()`, one per composition root." },
            { name: "IFactoryBase", purpose: "Common base for the factory families; declares `id()`, `displayName()`, `capabilities()`." },
            { name: "PluginLoader", purpose: "Scans a plugin root, loads each `.so` plus manifest, and hot-reloads on disk change." },
            { name: "Manifest",     purpose: "POD mirror of `manifest.json`; `parse()` validates ABI version and required fields." },
        ],
        deps: ["QtCore", "QtQml", "phosphor-fsloader"],
        seeAlso: [
            { slug: "ipc", reason: "Sibling shell-wide seam wired at the composition root." },
        ],
    },
    {
        slug: "ipc",
        namespace: "PhosphorIpc",
        group: "Foundations",
        oneLiner: "Typed JSON-over-Unix-socket invocation channel for the shell.",
        description:
            "Lets compositor keybinds, scripts, and other shells drive Phosphor " +
            "actions by verb, for example `lambentctl call launcher.toggle`. It " +
            "runs alongside the D-Bus adaptors rather than replacing them. The " +
            "`IpcRouter` listens on `$XDG_RUNTIME_DIR/phosphor.sock`, registers " +
            "`QObject` targets by name, derives JSON schemas from their " +
            "`QMetaObject`, and routes calls and broadcast events to subscribers. " +
            "Plugin authors declare `IpcTarget` QML elements, and the `phosphorctl` " +
            "CLI provides `call`, `list`, `schema`, and `subscribe`.",
        keyTypes: [
            { name: "IpcRouter",          purpose: "Per-application dispatcher owning one `QLocalServer`, the target registry, and subscriptions." },
            { name: "IpcTarget",          purpose: "QML element binding one target name; declared functions become callable, `emitEvent` pushes events." },
            { name: "IpcProtocol",        purpose: "NDJSON wire format plus parser, shared between server and the `phosphorctl` client." },
            { name: "IpcSchemaGenerator", purpose: "Converts a `QMetaObject` into JSON Schema for schema responses and arg validation." },
        ],
        deps: ["QtCore", "QtQml", "QtNetwork"],
        seeAlso: [
            { slug: "registry", reason: "Sibling shell-wide seam wired at the composition root." },
        ],
    },
    {
        slug: "scripting",
        namespace: "PhosphorScripting",
        group: "Foundations",
        oneLiner: "Generic sandboxed Luau host with CPU and heap guards.",
        description:
            "A domain-agnostic Luau host that owns VM lifecycle, `luaL_sandbox`, a " +
            "CPU-time watchdog, a per-engine heap cap, bytecode compile and load, " +
            "and a `QVariant`-to-Lua marshalling layer. It knows nothing about " +
            "tiling or any other domain, so each domain binding stays small. " +
            "`LuauEngine` exposes an entirely `QVariant`-based surface and never " +
            "lets `lua_State` cross the library boundary, while a shared " +
            "`LuauWatchdog` bounds CPU time and a capped allocator (64 MiB default) " +
            "turns a runaway script into a catchable error.",
        keyTypes: [
            { name: "LuauEngine",   purpose: "The sandboxed VM with a `QVariant`-only API (init / runPrelude / sandbox / callModule)." },
            { name: "LuauWatchdog", purpose: "Shared CPU-deadline supervisor that aborts runaway scripts; one can serve many engines." },
        ],
        deps: ["QtCore"],
        seeAlso: [
            { slug: "tiles", reason: "The first domain binding: phosphor-tiles embeds this host for Luau autotile algorithms." },
        ],
    },
    {
        slug: "context-resolver",
        // Include dir is phosphor-context-resolver but the headers declare
        // `namespace PhosphorContext` — Doxygen names the page after the
        // namespace (namespacePhosphorContext.html).
        namespace: "PhosphorContext",
        group: "Foundations",
        oneLiner: "Frozen-snapshot gate over the mode, desktop, and activity cascade.",
        description:
            "Names one primitive for a cascade every gating site used to inline: " +
            "read the screen's mode, the current virtual desktop, and the current " +
            "activity, then ask whether that tuple is disabled or locked. " +
            "`ContextHandle` freezes `(screenId, virtualDesktop, activity, mode)` at " +
            "construction so downstream gates answer against one consistent tuple. " +
            "It is read-only, with no Gui, QML, or D-Bus dependency, and preserves " +
            "the historical monitor-over-desktop-over-activity policy.",
        keyTypes: [
            { name: "ContextHandle",     purpose: "Frozen `(screenId, virtualDesktop, activity, mode)` snapshot passed to every gate call." },
            { name: "IContextResolver",  purpose: "Façade exposing `handleFor()`, `disabledReason()`, `isLocked()`, `isGated()`." },
            { name: "ContextResolver",   purpose: "Concrete resolver composing the cascade over borrowed adapter pointers; owns no state." },
            { name: "DisabledReason",    purpose: "Enum of why a context is off (monitor / desktop / activity disabled, or not)." },
        ],
        deps: ["QtCore", "phosphor-zones"],
        seeAlso: [
            { slug: "rules", reason: "The resolver defers rule-priority math to the rule engine." },
        ],
    },
    {
        slug: "rules",
        namespace: "PhosphorRules",
        group: "Engines",
        oneLiner: "Unified window/context rule engine with one match language and cache.",
        description:
            "Phosphor's single rule engine: one composable match-expression " +
            "language, one pluggable action set, one serialization format, and one " +
            "evaluation pipeline with a match cache. Both the KWin effect and the " +
            "daemon link this one implementation so match code lives in exactly one " +
            "place. `RuleEvaluator::resolve()` walks the rule set in descending " +
            "priority and accumulates the first action that fills each slot, and " +
            "`RuleSet` reads and writes `rules.json` at a fixed schema " +
            "version, dropping malformed rules with a diagnostic. Actions are " +
            "slot-based descriptors registered in an `ActionRegistry`, so a new " +
            "action type — setting a scrolling template, pinning a strip axis — is " +
            "a registration rather than an engine change.",
        keyTypes: [
            { name: "Rule",            purpose: "A single rule: `{ id, name, enabled, priority, match, actions, managed }`." },
            { name: "MatchExpression", purpose: "Composable leaf/composite predicate tree with JSON serialization and cached regex." },
            { name: "RuleEvaluator",   purpose: "Descending-priority resolution into resolved action slots, backed by a `(windowId, revision)` match cache." },
            { name: "RuleSet",         purpose: "Ordered rule collection with a monotonic revision and `rules.json` I/O." },
            { name: "RuleAction",      purpose: "Pluggable slot-based action descriptors plus the `ActionRegistry` they register into." },
            { name: "ContextRuleBridge", purpose: "Feeds mode / desktop / activity context into the attribute bag rules match against." },
        ],
        deps: ["QtCore", "phosphor-protocol", "phosphor-identity", "phosphor-fsloader"],
        seeAlso: [
            { slug: "context-resolver", reason: "Owns the mode/desktop/activity gate the rules build on." },
        ],
    },
    {
        slug: "theme",
        namespace: "PhosphorTheme",
        group: "Rendering",
        oneLiner: "Active design-token store with hot reload and palettes from the wallpaper.",
        description:
            "The live design-token store shells bind colors through instead of " +
            "literals. `PaletteStore` keeps one token map per engine, shipping the " +
            "canonical dark palette as its default and merging three input paths " +
            "into the same map: JSON file load with a watcher, in-process " +
            "`applyTokens()` pushes, and the palettes that `PaletteGenerator` makes " +
            "from a wallpaper with no external program. It covers " +
            "Material 3, ANSI 16, and brand-gradient tokens, exposes them through " +
            "the `Phosphor.Theme` QML module and the `IThemeService` C++ surface, " +
            "and renders `{{token}}` templates so external apps can be themed from " +
            "the same palette. It is a leaf library with no Phosphor dependencies.",
        keyTypes: [
            { name: "PaletteStore",   purpose: "Concrete `IThemeService` with dark defaults, JSON parsing, file watching, QML singleton." },
            { name: "IThemeService",  purpose: "Abstract service: `palette()`, `token()`, `loadFromFile()`, `applyTokens()`, `resetToDefaults()`." },
            { name: "PaletteGenerator", purpose: "Makes a palette from a wallpaper in the process. Emits `paletteReady(tokens, wallpaper)` or `failed`." },
            { name: "MatugenRunner",  purpose: "Optional wrapper around the external matugen program, for its JSON output." },
            { name: "TemplateEngine", purpose: "Static renderer for `{{token[.field]}}` substitution with hex/rgb/channel variants." },
        ],
        deps: ["QtCore", "QtGui", "QtQml"],
        seeAlso: [
            { slug: "popout", reason: "Popout animations bind Theme motion tokens." },
        ],
    },
    {
        slug: "popout",
        namespace: "PhosphorPopout",
        group: "Surfaces",
        oneLiner: "Central arbiter for transient popout lifetime, focus, and exclusivity.",
        description:
            "The single coordinator every transient surface routes through: control " +
            "center, launcher, calendar, notification history, OSDs, and tray menus. " +
            "Centralizing layer-shell creation, focus arbitration, screen affinity, " +
            "exclusive zones, and dismiss-on-focus-loss avoids two popups fighting " +
            "over a Wayland grab. The arbitration state machine lives in " +
            "`PopoutController`, while surface creation hides behind an injected " +
            "`IPopoutTransport` so it tests as pure logic. One `open` entry point " +
            "resolves three exclusivity modes (Cooperative, Modal, Detached) and " +
            "returns opaque handles.",
        keyTypes: [
            { name: "PopoutController", purpose: "Concrete `IPopoutService` owning the arbitration state machine; delegates surface creation." },
            { name: "IPopoutService",   purpose: "Abstract service: `open`, `close`, `toggle`, `isOpen`, `closeAll`." },
            { name: "IPopoutTransport", purpose: "Transport seam that creates, tears down, and tracks layer-shell surfaces." },
            { name: "PopoutRequest",    purpose: "Value type describing a popout to open (id, content, screen, anchor, exclusivity, scope)." },
        ],
        deps: ["QtCore", "QtGui", "QtQml"],
        seeAlso: [
            { slug: "theme", reason: "Popout animations bind Theme motion tokens." },
            { slug: "layer", reason: "Transient surfaces are layer-shell surfaces created through phosphor-layer." },
        ],
    },
    {
        slug: "control",
        namespace: "PhosphorControl",
        group: "Shell",
        oneLiner: "Reusable Qt6/QML/Kirigami settings-app framework.",
        description:
            "The framework a Phosphor settings application is built on: the window " +
            "chrome plus the orchestration, so each consumer writes only its own " +
            "page controllers and QML pages. Each page is backed by a " +
            "`StagingDomain` that holds the user's pending edits, and " +
            "`ApplicationController` owns the page registry and domains, recomputes " +
            "a global dirty flag, and drives batched `applyAll` / `discardAll` as " +
            "one transaction. `SearchController` builds a ranked, typo-tolerant " +
            "search index from the page registry and registered providers, and a " +
            "QML module ships the `SettingsAppWindow`, sidebar, breadcrumbs, and " +
            "unsaved-changes chrome wired to those controllers. `DBusBridge` wraps " +
            "a configured endpoint for daemon calls.",
        keyTypes: [
            { name: "ApplicationController", purpose: "Top-level orchestrator: page registry, staging domains, global dirty flag, batched apply/discard." },
            { name: "StagingDomain",         purpose: "Abstract unit of staged edits: `isDirty()`, `apply()`, `discard()`, `resetToDefaults()`, with async result signals." },
            { name: "PageRegistry",          purpose: "Tree-structured catalog of registered pages driving the sidebar and breadcrumbs." },
            { name: "SearchController",       purpose: "Ranked, typo-tolerant settings search over pages, authored anchors, and dynamic providers." },
        ],
        deps: ["QtCore", "QtDBus", "QtGui", "QtQml", "QtQuick"],
        seeAlso: [
            { slug: "ipc", reason: "A second way the shell exposes actions, over a socket verb channel." },
        ],
    },
    {
        slug: "service-bluetooth",
        namespace: "PhosphorServiceBluetooth",
        group: "Services",
        oneLiner: "BlueZ adapter and device state with device pairing.",
        description:
            "Exposes the system-bus `org.bluez` surface as Qt and QML types: " +
            "per-adapter power and discovery state, per-device pairing and " +
            "connection state, and the pairing agent. It is a D-Bus client built on " +
            "the `phosphor-dbus` client and ObjectManager helpers, tracking adapters " +
            "and devices with live `PropertiesChanged` updates. Writes are async and " +
            "non-optimistic, so cached state only moves once BlueZ echoes the change " +
            "back. A shell binds the adapter and device models to render toggles and " +
            "lists, and wires a pairing dialog to `BluetoothAgent`.",
        keyTypes: [
            { name: "BluetoothHost",        purpose: "Owns the adapter and device sets via an ObjectManager observer and registers the pairing agent." },
            { name: "BluetoothDevice",      purpose: "One `org.bluez.Device1` with pairing/connection state and connect/pair/trust controls." },
            { name: "BluetoothDeviceModel", purpose: "`QAbstractListModel` over the host's devices, optionally scoped to one adapter." },
            { name: "BluetoothAgent",       purpose: "`org.bluez.Agent1` pairing agent emitting PIN/passkey/confirmation requests." },
        ],
        deps: ["QtCore", "QtQml", "QtDBus", "phosphor-dbus"],
        seeAlso: [
            { slug: "dbus", reason: "Built on the shared D-Bus client and ObjectManager helpers." },
        ],
    },
    {
        slug: "service-brightness",
        namespace: "PhosphorServiceBrightness",
        group: "Services",
        oneLiner: "Display and keyboard backlight brightness control.",
        description:
            "Surfaces brightness-controllable backlights as Qt and QML types: " +
            "display panels under `/sys/class/backlight`, keyboard backlights under " +
            "`/sys/class/leds`, and external monitors over DDC/CI. Internal panels " +
            "read from sysfs and write through logind's `Session.SetBrightness`, so " +
            "no root or udev rule is needed, and writes are non-optimistic. A shell " +
            "binds the device model to render a brightness slider or OSD. " +
            "External-monitor support is a compile-time option via `libddcutil` on a " +
            "worker thread.",
        keyTypes: [
            { name: "BrightnessHost",        purpose: "Enumerates backlight devices, resolves the logind session for writes, optionally adds DDC/CI monitors." },
            { name: "BrightnessDevice",      purpose: "One backlight or external monitor with `kind`, `brightness`, `percentage`, and setters." },
            { name: "BrightnessDeviceModel", purpose: "`QAbstractListModel` over the host's devices, tracking async add/remove." },
        ],
        deps: ["QtCore", "QtQml", "QtDBus", "phosphor-dbus"],
        seeAlso: [
            { slug: "service-session", reason: "Both rely on logind, and brightness writes go through the session." },
        ],
    },
    {
        slug: "service-clipboard",
        namespace: "PhosphorServiceClipboard",
        group: "Services",
        oneLiner: "De-duplicated, persistent clipboard history.",
        description:
            "Watches the session clipboard, keeps a de-duplicated and capped " +
            "on-disk history, and re-applies any entry. It is the policy and " +
            "persistence layer over `phosphor-wayland`'s `ClipboardDevice` (a " +
            "`wlr-data-control` client), composed privately so no Wayland types leak " +
            "out. Selections are read off a pipe so a slow producer never blocks the " +
            "UI, and entries carrying a password-manager sensitivity hint are " +
            "dropped before they are read. A shell binds the `history` model to " +
            "render a picker and calls `copy(index)` to re-apply.",
        keyTypes: [
            { name: "ClipboardService", purpose: "The history host: `history` model, `count`, `copy(index)` to re-apply, `remove`/`clear` to prune." },
        ],
        deps: ["QtCore", "QtQml", "phosphor-wayland"],
        seeAlso: [
            { slug: "wayland",      reason: "Composes the wlr-data-control ClipboardDevice primitive." },
            { slug: "service-idle", reason: "Sibling policy layer over a phosphor-wayland primitive." },
        ],
    },
    {
        slug: "service-icontheme",
        namespace: "PhosphorServiceIconTheme",
        group: "Services",
        oneLiner: "XDG icon-theme lookup and a QML image provider.",
        description:
            "Implements XDG Icon Theme Specification lookup and the Qt image " +
            "provider that lets QML consume the resulting `QImage` payloads through " +
            "a `QUrl`. `IconThemeResolver` detects the active theme, parses each " +
            "theme's `index.theme`, follows `Inherits=` chains, falls back to " +
            "Hicolor, and returns the best match by the spec's distance algorithm. " +
            "`IconImageProvider` is mounted at `image://phosphor-service-icontheme/` " +
            "so a publisher such as a tray-item model can route raw icon blobs to " +
            "QML.",
        keyTypes: [
            { name: "IconThemeResolver", purpose: "Singleton XDG resolver: `iconForName(name, size, scale)` plus a `decodePixmaps` helper." },
            { name: "IconImageProvider", purpose: "`QQuickImageProvider` with a process-global registry; `setImage` / `clearImage` from publishers." },
        ],
        deps: ["QtCore", "QtGui", "QtQml", "QtQuick"],
        seeAlso: [
            { slug: "service-sni", reason: "Resolves themed tray icons and routes IconPixmap blobs to QML." },
        ],
    },
    {
        slug: "service-idle",
        namespace: "PhosphorServiceIdle",
        group: "Services",
        oneLiner: "Multi-stage Wayland idle monitoring and inhibition.",
        description:
            "Watches the session for inactivity through a configurable timeout " +
            "ladder and reference-counts idle inhibition. It is the policy layer " +
            "over `phosphor-wayland`'s `IdleNotifier` (`ext-idle-notify-v1`) and " +
            "`IdleInhibitor` (`zwp-idle-inhibit-v1`), composed privately. It ships " +
            "no default stages, so the shell maps each stage to an action such as " +
            "dim, lock, or display-off. Stages fire in ascending-timeout order, the first " +
            "activity resets the ladder, and held inhibit cookies disarm it.",
        keyTypes: [
            { name: "IdleService", purpose: "The idle host: configures `stages`, reports `currentStage` / `idle`, ref-counts `inhibit` / `release`." },
        ],
        deps: ["QtCore", "QtQml", "phosphor-wayland"],
        seeAlso: [
            { slug: "wayland",      reason: "Composes the IdleNotifier and IdleInhibitor primitives." },
            { slug: "service-lock", reason: "A sibling that maps an idle stage to a session lock." },
        ],
    },
    {
        slug: "service-lock",
        namespace: "PhosphorServiceLock",
        group: "Services",
        oneLiner: "PAM authentication and Wayland session-lock lifecycle.",
        description:
            "Authenticates the session user through PAM and coordinates the " +
            "`ext-session-lock-v1` lock state with the compositor. It is the " +
            "state-machine layer over `phosphor-wayland`'s `SessionLock` client and " +
            "a PAM backend, both composed privately. PAM transactions run off the " +
            "GUI thread one at a time, and the password is wiped after use and never " +
            "logged. A lock surface drives `LockService`: `lock()` asks the " +
            "compositor to lock and `unlock(password)` authenticates and releases it.",
        keyTypes: [
            { name: "LockService",     purpose: "Drives the Unlocked → Locking → Locked → Authenticating state machine; `lock` / `unlock`." },
            { name: "PamAuthenticator", purpose: "Standalone credential check: `authenticate(user, password)` runs PAM off the GUI thread." },
        ],
        deps: ["QtCore", "QtQml", "phosphor-wayland"],
        seeAlso: [
            { slug: "wayland",      reason: "Composes the SessionLock primitive." },
            { slug: "service-idle", reason: "Can drive `lock()` when an idle stage fires." },
        ],
    },
    {
        slug: "service-mpris",
        namespace: "PhosphorServiceMpris",
        group: "Services",
        oneLiner: "MPRIS2 media-player discovery, status, and transport control.",
        description:
            "Watches the session bus for MPRIS2 players, surfaces their identity, " +
            "track metadata, and playback state, and forwards transport controls. " +
            "Player discovery follows `NameOwnerChanged`, property updates ride " +
            "`PropertiesChanged`, and every fetch goes through a pending-call watcher " +
            "so the GUI thread never blocks on a slow player. A shell binds the " +
            "`MprisPlayerModel` to render a now-playing card or media pop-out and " +
            "calls the per-player transport invokables.",
        keyTypes: [
            { name: "MprisHost",       purpose: "Watches the bus for `org.mpris.MediaPlayer2.*`, owns the live player set, emits add/remove." },
            { name: "MprisPlayer",     purpose: "One player: identity, metadata, state, position, and play/pause/next/seek invokables." },
            { name: "MprisPlayerModel", purpose: "`QAbstractListModel` over the host with identity / state / title / artist / art roles." },
        ],
        deps: ["QtCore", "QtQml", "QtDBus"],
        seeAlso: [
            { slug: "service-icontheme", reason: "Resolves themed icons for media art." },
        ],
    },
    {
        slug: "service-network",
        namespace: "PhosphorServiceNetwork",
        group: "Services",
        oneLiner: "NetworkManager device and connectivity state.",
        description:
            "Exposes the system-bus `org.freedesktop.NetworkManager` surface as Qt " +
            "and QML types: per-device type and state, the global connectivity " +
            "level, and the networking and Wi-Fi radio toggles. It is a D-Bus client " +
            "on the `phosphor-dbus` client helper with no UI of its own. Alongside " +
            "the read surface it offers a small write path: toggle Wi-Fi, trigger a " +
            "scan, and activate connections. A shell binds the host and device model " +
            "to render a connectivity icon or an access-point picker.",
        keyTypes: [
            { name: "NetworkHost",        purpose: "Owns the device set and manager state; `connectivity`, radio toggles, `scanWifi()`." },
            { name: "NetworkDevice",      purpose: "One `Device`: `interfaceName`, `deviceType`, `state`, `managed`." },
            { name: "AccessPoint",        purpose: "One Wi-Fi access point: `ssid`, `strength`, `frequency`, `security`." },
            { name: "NetworkDeviceModel", purpose: "`QAbstractListModel` over the host's devices for QML." },
        ],
        deps: ["QtCore", "QtQml", "QtDBus", "phosphor-dbus"],
        seeAlso: [
            { slug: "service-upower", reason: "Sibling system-bus readout service with the same host/device/model shape." },
        ],
    },
    {
        slug: "service-notifications",
        namespace: "PhosphorServiceNotifications",
        group: "Services",
        oneLiner: "Freedesktop notification server and live history.",
        description:
            "The notification daemon. It acquires `org.freedesktop.Notifications` " +
            "on the session bus and answers the Desktop Notifications Specification " +
            "methods and signals rather than being a client of one. It owns the full " +
            "lifecycle: id allocation, `replaces_id` reuse, per-urgency expiry, " +
            "dismissal, action invocation, and close-reason bookkeeping. Each " +
            "request decodes into a typed `Notification`, and the live set surfaces " +
            "through a `NotificationModel` for a shell to render as toasts or a " +
            "notification center.",
        keyTypes: [
            { name: "NotificationServer", purpose: "Owns the bus name and lifecycle; `dismissNotification` / `invokeAction` are invokable for a UI." },
            { name: "Notification",       purpose: "One decoded live notification (summary, body, actions, urgency, image), mutated on `replaces_id`." },
            { name: "NotificationModel",  purpose: "`QAbstractListModel` over a server's live notifications; rows track add / replace / close." },
        ],
        deps: ["QtCore", "QtQml", "QtDBus", "QtGui", "phosphor-service-icontheme"],
        seeAlso: [
            { slug: "service-icontheme", reason: "Resolves notification image and icon paths." },
        ],
    },
    {
        slug: "service-pipewire",
        namespace: "PhosphorServicePipeWire",
        group: "Services",
        oneLiner: "Native PipeWire mixer for sinks, sources, and streams.",
        description:
            "Owns the PipeWire main loop on a dedicated thread, walks the registry, " +
            "and surfaces sinks, sources, and per-app streams as Qt and QML types " +
            "with default-node switching, volume, and mute. All cross-thread " +
            "plumbing hides behind queued signals, so consumers see a pure " +
            "GUI-thread API. The public headers are libpipewire-free through a " +
            "pimpl, so a shell links only Qt to render a volume mixer, OSD, or sound " +
            "page.",
        keyTypes: [
            { name: "PipeWireConnection", purpose: "Lifecycle owner: holds the loop thread, context, and core; routes writes onto the loop thread." },
            { name: "PwNode",             purpose: "One audio node (sink, source, stream): `name`, `mediaClass`, `volumes`, `muted`, async setters." },
            { name: "PwNodeModel",        purpose: "`QAbstractListModel` filtering nodes by `mediaClasses` (sink / source / stream subclasses)." },
            { name: "PipeWireHost",       purpose: "QML singleton owning the process-wide connection and forwarding its signals." },
        ],
        deps: ["QtCore", "QtQml"],
        seeAlso: [
            { slug: "service-mpris", reason: "Pairs with media playback for a full sound and now-playing surface." },
        ],
    },
    {
        slug: "service-polkit",
        namespace: "PhosphorServicePolkit",
        group: "Services",
        oneLiner: "PolicyKit authentication agent for the session.",
        description:
            "A PolicyKit authentication agent built on `polkit-qt6`. When an " +
            "application requests a privileged action, `polkitd` calls into the " +
            "registered session agent and this library drives the PAM conversation " +
            "that authenticates the user. Registration is opt-in, since becoming the " +
            "agent intercepts every authentication. It surfaces the active request " +
            "and a respond or cancel path, passing the user's response straight " +
            "through to PAM without retaining it, so a shell renders the dialog.",
        keyTypes: [
            { name: "PolkitAgent", purpose: "Registers as the session auth agent and surfaces the active request plus respond/cancel." },
            { name: "AuthRequest", purpose: "One decoded request (action, message, icon, details, identities, selected identity)." },
        ],
        deps: ["QtCore", "QtQml"],
        seeAlso: [
            { slug: "service-session", reason: "Interactive power actions route auth through the polkit agent." },
        ],
    },
    {
        slug: "service-session",
        namespace: "PhosphorServiceSession",
        group: "Services",
        oneLiner: "logind session manager, power actions, and sleep inhibitors.",
        description:
            "The logind edge of the shell. It surfaces session and power actions " +
            "over `org.freedesktop.login1` (lock, logout, suspend, hibernate, " +
            "reboot, power-off, halt), each gated by its logind capability. It also " +
            "manages inhibitor locks: a delay inhibitor on sleep so the shell can " +
            "lock before suspend, and a block inhibitor on the power, suspend, " +
            "hibernate, and lid keys so the shell decides what they do. It surfaces " +
            "logind's `PrepareForSleep` and the session `Lock` / `Unlock` signals.",
        keyTypes: [
            { name: "SessionHost",              purpose: "The logind session host: capability properties, action invokables, `allowSleep()`, sleep signals." },
            { name: "SessionHost::Availability", purpose: "`Yes` / `No` / `NotApplicable` / `Challenge` / `Unknown`, parsed from logind capabilities." },
        ],
        deps: ["QtCore", "QtQml", "QtDBus", "phosphor-dbus"],
        seeAlso: [
            { slug: "service-polkit", reason: "Interactive actions route auth through the polkit agent." },
            { slug: "service-lock",   reason: "Lock requests pair with the Wayland session-lock service." },
        ],
    },
    {
        slug: "service-sni",
        namespace: "PhosphorServiceSni",
        group: "Services",
        oneLiner: "StatusNotifierItem system-tray host with dbusmenu menus.",
        description:
            "A system-tray host implementing `org.kde.StatusNotifierItem` and " +
            "`StatusNotifierWatcher` plus the `com.canonical.dbusmenu` context-menu " +
            "model. It registers the watcher on the session bus, advertises hosts, " +
            "watches for tray-item appearance and disappearance, and exposes each " +
            "live item and its menu as a Qt model. It has no UI of its own, and the " +
            "shell decides how the tray slot is rendered.",
        keyTypes: [
            { name: "StatusNotifierHost",      purpose: "Per-shell host: registers the watcher if absent, declares itself a host, owns the live items." },
            { name: "StatusNotifierItem",      purpose: "Live proxy for one tray item: icon (`QImage`), tooltip, status, menu path." },
            { name: "StatusNotifierItemModel", purpose: "`QAbstractListModel` over the host's items (id, title, status, iconUrl, menuPath)." },
            { name: "DBusMenuModel",           purpose: "`QAbstractListModel` exposing one level of a dbusmenu tree; cascaded popups bind per level." },
        ],
        deps: ["QtCore", "QtGui", "QtQml", "QtDBus", "phosphor-service-icontheme"],
        seeAlso: [
            { slug: "service-icontheme", reason: "Supplies the tray-item icon image provider." },
            { slug: "shell",             reason: "Consumes the tray model to render the panel's tray slot." },
        ],
    },
    {
        slug: "service-upower",
        namespace: "PhosphorServiceUPower",
        group: "Services",
        oneLiner: "Battery and power-device status via UPower.",
        description:
            "Exposes the system-bus `org.freedesktop.UPower` surface as Qt and QML " +
            "types: the aggregate display device, the per-device list, and the " +
            "`OnBattery` flag. It is a read-only D-Bus client, since UPower has no " +
            "writable surface for the facts it reports. A shell binds the host's " +
            "`displayDevice` for a single-battery indicator or the device model for " +
            "a per-device list.",
        keyTypes: [
            { name: "UPowerHost",        purpose: "Owns the device set: `onBattery`, `displayDevice` (aggregate battery), add/remove signals." },
            { name: "UPowerDevice",      purpose: "One power source: `percentage`, `state`, `type`, `timeToEmpty`, `iconName`, `healthPercentage`." },
            { name: "UPowerDeviceModel", purpose: "`QAbstractListModel` over the host's devices for QML." },
        ],
        deps: ["QtCore", "QtQml", "QtDBus"],
        seeAlso: [
            { slug: "service-network", reason: "Sibling system-bus readout service with the same host/device/model shape." },
        ],
    },
    {
        slug: "pointer",
        namespace: "PhosphorPointerShaders",
        group: "Rendering",
        oneLiner: "Pointer shader packs: trails, halos, and click ripples around the cursor.",
        description:
            "The fourth shader-pack family beside the overlay packs in " +
            "`phosphor-shaders`, the transition packs in `phosphor-animation`, " +
            "and the window packs in `phosphor-surface`: packs that decorate the " +
            "mouse pointer with trails, halos, click ripples, and sparks. One " +
            "`effect.frag` runs on both runtimes. The compositor paints it as a " +
            "screen-space pass over the output under the pointer using loose " +
            "uniforms, and the settings preview drives the same source on a Qt " +
            "RHI `ShaderEffect` with a std140 tail appended after `BaseUniforms`. " +
            "A pack ticks every frame while the pointer has recent motion or a " +
            "recent button event, then the host stops repainting. " +
            "`PointerShaderRegistry` discovers packs from disk through the shared " +
            "`Registry` and `MetadataPackLoader` pair, with live reload and the " +
            "generated `p_<id>` parameter accessors. `PointerHistory` is the " +
            "ring-buffer sampler both hosts feed; it keeps the recent trail plus " +
            "the last press and release and produces each frame's " +
            "`PointerFrameState`. Rendering itself lives in the consumers.",
        keyTypes: [
            { name: "PointerShaderRegistry",   purpose: "Disk-backed discovery, live reload, and parameter-slot translation for pointer packs." },
            { name: "PointerShaderEffect",     purpose: "Parsed pack metadata: parameters, texture slots, `trailSeconds`, and whether the chain paints under or over the cursor." },
            { name: "PointerHistory",          purpose: "Ring-buffer pointer sampler: trail samples, last press and release, velocity, and the damage rect." },
            { name: "PointerFrameState",       purpose: "Plain-data snapshot of one frame's pointer uniforms, consumed by both hosts." },
            { name: "PointerUniformExtension", purpose: "`IUniformExtension` that writes the pointer tail into the preview runtime's UBO." },
        ],
        deps: ["QtCore", "QtGui", "phosphor-shaders", "phosphor-registry", "phosphor-fsloader"],
        seeAlso: [
            { slug: "surface", reason: "Window shader family this one is modeled on; same pack registry and parameter mechanism." },
            { slug: "shaders", reason: "Supplies `BaseUniforms` and the `IUniformExtension` contract the preview tail builds on." },
        ],
    },
    {
        slug: "surface-quick",
        namespace: "PhosphorSurfaceQuick",
        group: "Rendering",
        oneLiner: "Qt Quick host for surface shader packs.",
        description:
            "`phosphor-surface` holds the surface shader pack subsystem and stays " +
            "Core/Gui-only so the KWin effect can link it without Qt Quick. This " +
            "library is the on-screen half for a Qt Quick scene. " +
            "`SurfaceShaderItem` is a `PhosphorRendering::ShaderEffect` subclass " +
            "that renders one surface pack over one live item, uploading the " +
            "surface UBO through `SurfaceUniformProfile` instead of the overlay " +
            "one. `SurfaceDecoration` is the QML chain host: it finds the " +
            "content's `shaderAnchor` item, captures it into a hidden texture " +
            "source, runs one `SurfaceShaderItem` per resolved stage, and draws " +
            "the result over the anchor's rect. With an empty `decorationChain` " +
            "it stays inert and the content draws with its own chrome. Both ship " +
            "in the `org.phosphor.surface` QML module, which the PlasmaZones " +
            "daemon, the settings app's decoration preview, and the phosphor-shell " +
            "binary load.",
        keyTypes: [
            { name: "SurfaceShaderItem", purpose: "`ShaderEffect` subclass rendering one surface pack, with surface scale, focus, frame geometry, and backdrop inputs." },
            { name: "SurfaceDecoration", purpose: "QML chain host: captures the anchor item and runs one `SurfaceShaderItem` per resolved stage over it." },
        ],
        deps: ["QtCore", "QtGui", "QtQml", "QtQuick", "phosphor-rendering", "phosphor-surface", "phosphor-shaders"],
        seeAlso: [
            { slug: "surface",   reason: "Pack registry, decoration profiles, and the surface UBO profile this item renders with." },
            { slug: "rendering", reason: "Supplies `ShaderEffect` and `ShaderNodeRhi`, the base render path." },
        ],
    },
    {
        slug: "shell-bar",
        namespace: "Phosphor.Bar",
        group: "Shell",
        oneLiner: "The bar of the shell, the drawer of its panels, and the dock.",
        description:
            "The `Phosphor.Bar` QML module. `BarHost` is one layer-shell " +
            "`PanelWindow` for each output. Its widgets are in three `Slot` regions " +
            "(left, center and right). Each slot makes them by ID through a widget " +
            "registry that the shell supplies. Each panel of the bar opens in one " +
            "drawer, which is one shape with the bar. A press on a different widget " +
            "moves and resizes the same drawer. The on-screen displays and the " +
            "notification popups use this drawer too. While a window covers the bar, " +
            "they show on a surface of their own. The module also holds the panels " +
            "for the calendar, the media, the tray and the system numbers, and the " +
            "map of the windows.",
        keyTypes: [
            { name: "BarHost",         purpose: "The bar of one output: its widgets, and the one drawer for each panel." },
            { name: "DockHost",        purpose: "The dock with the apps, Downloads and the trash." },
            { name: "Slot",            purpose: "One region of the bar. It makes its widgets by ID through the widget registry of the shell." },
            { name: "MapPane",         purpose: "The map of the windows, with the desktops and the placement mode." },
            { name: "OsdDrawerPanel",  purpose: "The on-screen display for a level, a state, a power profile or a track." },
            { name: "ToastDrawerCard", purpose: "The popup of a new notification, with its actions and a line for the time that is left." },
        ],
        deps: ["QtCore", "QtGui", "QtQuick", "QtQml", "QtQuickShapes", "phosphor-theme", "phosphor-design", "phosphor-shell-widgets", "phosphor-shell-notifications"],
        seeAlso: [
            { slug: "shell",                reason: "Supplies `PanelWindow` and the placement map the bar draws from." },
            { slug: "shell-control-center", reason: "The quick-settings panel in the drawer of the bar." },
        ],
    },
    {
        slug: "shell-control-center",
        namespace: "Phosphor.ControlCenter",
        group: "Shell",
        oneLiner: "Quick settings: tiles, volume, brightness, media and battery.",
        description:
            "The `Phosphor.ControlCenter` QML module holds the quick-settings panel that a " +
            "shell opens from the bar. `ControlCenter` shows a grid of tiles, the " +
            "volume and the brightness, the track that plays and the battery. A tile " +
            "can open a page with its details in the same panel. Tiles come from a " +
            "provider with `createTile(id, parent)`, which a shell backs with a " +
            "`Registry<IControlCenterTileFactory>`. A null return means that the tile " +
            "is not available on this computer. The panel draws into the item that is " +
            "its parent, so the shell decides where it appears. The built-in tiles " +
            "bind `Phosphor.Service.*` QML types that the host registers at runtime, " +
            "so the library links no service.",
        keyTypes: [
            { name: "ControlCenter", purpose: "Main page and routing: makes the tiles from a provider and shows one detail page at a time." },
            { name: "Tile",          purpose: "A toggle. It shows its name or a value, and a chevron opens its details." },
            { name: "SliderTile",    purpose: "A range, such as volume or brightness, with an optional details button." },
            { name: "TrackCard",     purpose: "The track that plays, with its artwork, its title and its buttons." },
            { name: "DetailPanel",   purpose: "The page of a tile that supplies its own content, with a back control." },
        ],
        deps: ["QtCore", "QtGui", "QtQuick", "QtQml", "QtQuickShapes", "phosphor-theme", "phosphor-design", "phosphor-shell-widgets"],
        seeAlso: [
            { slug: "registry",  reason: "Defines `IControlCenterTileFactory`, the registry behind the tile provider." },
            { slug: "shell-bar", reason: "Shows the control center in the drawer of the bar." },
        ],
    },
    {
        slug: "shell-dashboard",
        namespace: "Phosphor.Dashboard",
        group: "Shell",
        oneLiner: "Full-screen shortcut reference.",
        description:
            "The `Phosphor.Dashboard` QML module holds a full-screen reference of the " +
            "shortcuts. `Cheatsheet` lists the shortcuts in sections for tiling, " +
            "snapping, scrolling, general and shell actions. It opens with the section " +
            "for the mode of the screen, and a search looks in all the modes. " +
            "`ShortcutCatalog` reads the shortcuts from the socket of the placement " +
            "host, and reads them again after a change. The host gives the reference " +
            "its data as properties, so tests drive it with fakes.",
        keyTypes: [
            { name: "Cheatsheet",             purpose: "Shortcut reference with sections, a search and a filter for assigned shortcuts." },
            { name: "ShortcutCatalog",        purpose: "Reads `placement.shortcuts` from the placement host and gives the shortcuts as `rows`." },
            { name: "ShortcutReferenceModel", purpose: "Filters the shortcuts by mode and search text, and puts them in groups." },
        ],
        deps: ["QtCore", "QtGui", "QtQuick", "QtQml", "QtQuickShapes", "QtQuickControls2", "phosphor-ipc", "phosphor-theme", "phosphor-design", "phosphor-shell-widgets"],
        seeAlso: [
            { slug: "shell-widgets", reason: "Supplies `ShellSurface`." },
        ],
    },
    {
        slug: "shell-launcher",
        namespace: "PhosphorShellLauncher",
        group: "Shell",
        oneLiner: "Launcher over apps, actions, windows, clipboard, emoji, arithmetic, and commands.",
        description:
            "Two targets in one directory. The `PhosphorShellLauncher` C++ core " +
            "links without any UI: a port of fzf's default scorer in " +
            "`FuzzyMatcher`, a Desktop Entry parser and scanner, the ranked " +
            "`LauncherModel`, and seven built-in providers that implement " +
            "`PhosphorRegistry::ILauncherProvider`. A provider is a pure data " +
            "source. It takes the query, reports when its results change, and does " +
            "the primary or alternate action of a row. `ClipboardProvider` and " +
            "`WindowsProvider` are duck-typed over their source models, so the core " +
            "does not link the clipboard service or the Wayland stack. The " +
            "`Phosphor.Launcher` QML module draws the surface: a search field, a " +
            "row of provider filters, a result list, and a grid for emoji.",
        keyTypes: [
            { name: "LauncherModel",       purpose: "The rows of every provider for the query, ranked within a provider and filterable to one." },
            { name: "FuzzyMatcher",        purpose: "fzf-compatible fuzzy scorer, with a perfect score for exact-answer providers." },
            { name: "DesktopEntryScanner", purpose: "Walks the applications directories. The first match wins for each desktop-file id." },
            { name: "AppsProvider",        purpose: "Installed applications, scanned again when an applications directory changes." },
            { name: "ActionsProvider",     purpose: "The actions of the shell, from a list that the host gives." },
            { name: "EmojiProvider",       purpose: "Searches the bundled Unicode emoji by name, shortcode, and keyword." },
            { name: "CommandProvider",     purpose: "Runs the typed line through `/bin/sh -c` when its first word resolves on `PATH`." },
            { name: "Launcher",            purpose: "QML surface: search field, provider filter, result rows, and emoji grid." },
        ],
        deps: ["QtCore", "QtGui", "QtQuick", "QtQml", "QtQuickShapes", "phosphor-registry", "phosphor-theme", "phosphor-design", "phosphor-shell-widgets"],
        seeAlso: [
            { slug: "registry",          reason: "Defines `ILauncherProvider` and `ILauncherProviderFactory`." },
            { slug: "service-clipboard", reason: "History source `ClipboardProvider` reaches by name." },
        ],
    },
    {
        slug: "shell-lock",
        namespace: "PhosphorShellLock",
        group: "Shell",
        oneLiner: "Lock screen with a clock, a password card, media, and a power menu.",
        description:
            "The `Phosphor.Lock` lock screen. `LockSurface` is a `QQuickWindow` " +
            "marked through `phosphor-wayland` so the QPA plugin gives it the " +
            "`ext_session_lock_surface_v1` role on its output, and it refuses to " +
            "show while no session lock is held. `LockScreen` is the content of one " +
            "output: a backdrop, the clock with the date, and the card with the " +
            "password field, in a centered or a split layout. It can also show the " +
            "media that plays, the number of notifications, and a power menu. One " +
            "`LockController` holds the single password behind every screen, so " +
            "whichever output has keyboard focus feeds the same field. " +
            "Authentication is not in this library. The shell gives " +
            "`LockController` a `LockService` from `phosphor-service-lock`, " +
            "duck-typed so tests can use a fake.",
        keyTypes: [
            { name: "LockSurface",    purpose: "QML window that is the session-lock surface of one output. It refuses to show without a held lock." },
            { name: "LockScreen",     purpose: "The content of one output: backdrop, clock, card, media, and power menu." },
            { name: "LockController", purpose: "The one password behind every screen. It submits to the lock service and tracks its state." },
            { name: "LockCard",       purpose: "The card with the user and the password field." },
            { name: "LockAuthField",  purpose: "Password field that shows the idle, authenticating, and failed states." },
        ],
        deps: ["QtCore", "QtGui", "QtQuick", "QtQml", "QtQuickShapes", "QtWaylandClient", "xkbcommon", "phosphor-wayland", "phosphor-theme", "phosphor-design", "phosphor-shell-widgets"],
        seeAlso: [
            { slug: "service-lock", reason: "The `LockService` that holds the session lock and authenticates." },
            { slug: "wayland",      reason: "Provides the session-lock primitives the surface is built on." },
        ],
    },
    {
        slug: "shell-picker",
        namespace: "PhosphorShellPicker",
        group: "Shell",
        oneLiner: "Appearance window for the style, palettes, wallpaper, bar, and dock of the shell.",
        description:
            "The `Phosphor.Picker` QML module holds `AppearanceWorkspace`, the " +
            "content of the Appearance window. A sidebar has the pages for the look " +
            "of the shell, such as Style, " +
            "Palettes, Dock and apps, and Presets. `AppearanceLibrary` keeps the " +
            "wallpaper catalog and the saved looks. It reads images away from the " +
            "GUI thread and makes a palette from the wallpaper. `ThemePresets` " +
            "lists the included palettes and the palette files in the directory of " +
            "the user. `WallpaperCandidates` scans the XDG wallpaper directories " +
            "for plain image files. `RetintController` tries a palette on the live " +
            "`PaletteStore`, and then restores the previous one or commits the new " +
            "one. The module also ships `WallpaperSurface`, the background " +
            "wallpaper of each output.",
        keyTypes: [
            { name: "AppearanceWorkspace", purpose: "The content of the window: the pages for the look of the shell." },
            { name: "AppearanceLibrary",   purpose: "The wallpaper catalog, imported images, and saved looks." },
            { name: "RetintController",    purpose: "Debounced live retint with a restore snapshot. `commit()` keeps the palette." },
            { name: "WallpaperCandidates", purpose: "Scans the wallpaper directories for image files, current wallpaper first." },
            { name: "ThemePresets",        purpose: "Included palettes plus user palette files, each with six swatches." },
            { name: "WallpaperSurface",    purpose: "Background-layer wallpaper of one output with a two-slot crossfade." },
        ],
        deps: ["QtCore", "QtGui", "QtQuick", "QtQml", "QtQuickShapes", "phosphor-paths", "phosphor-theme", "phosphor-design", "phosphor-style", "phosphor-shell-widgets", "phosphor-shell"],
        seeAlso: [
            { slug: "theme", reason: "`PaletteStore` and `PaletteGenerator`, the store and the runner that the retint drives." },
        ],
    },
    {
        slug: "shell-polkit",
        namespace: "Phosphor.Polkit",
        group: "Shell",
        oneLiner: "PolicyKit authentication prompt over a dimmed screen.",
        description:
            "The `Phosphor.Polkit` QML module draws the prompt for the PolicyKit " +
            "agent of the session. `PolkitSurface` covers one screen: `PolkitDim` " +
            "shades it, and `PolkitPrompt` is a card in the center. The card shows " +
            "the message of the request, the program that asks, details such as the " +
            "action id, a password field, and the actions. The agent itself is " +
            "`phosphor-service-polkit`. This module only draws for it, duck-typed " +
            "so tests can use a fake. A card acts only on the request that it " +
            "opened for.",
        keyTypes: [
            { name: "PolkitSurface",       purpose: "The full-screen surface with the shade and the prompt." },
            { name: "PolkitPrompt",        purpose: "The card: message, requester, details, password field, and actions." },
            { name: "PolkitPasswordField", purpose: "The password field of the card." },
            { name: "PolkitDim",           purpose: "The shade over the screen while a request is open." },
            { name: "PolkitAction",        purpose: "The button for an action of the card." },
        ],
        deps: ["QtCore", "QtGui", "QtQuick", "QtQml", "QtQuickShapes", "QtQuickControls2", "phosphor-theme", "phosphor-design", "phosphor-shell-widgets"],
        seeAlso: [
            { slug: "service-polkit", reason: "The PolicyKit agent whose requests this module draws." },
        ],
    },
    {
        slug: "shell-power",
        namespace: "Phosphor.Power",
        group: "Shell",
        oneLiner: "Session menu for lock, suspend, hibernate, log out, restart, and shut down.",
        description:
            "The `Phosphor.Power` QML module holds `PowerMenu`, the session panel that " +
            "a shell opens from the bar. The shell creates the surface, and this " +
            "module draws only the panel on it. Each action is a row with an icon and " +
            "a name, and a key of one letter runs it. Log out, restart and shut down " +
            "take two presses. The first press fills the row with the accent color, " +
            "and the second press runs the action. The arrow keys start at Lock. " +
            "Availability comes from logind through a `SessionHost`, and the panel " +
            "hides an action that the system cannot do.",
        keyTypes: [
            { name: "PowerMenu", purpose: "The session panel: a column of actions, a key for each action, and two presses for an action that stops work." },
        ],
        deps: ["QtCore", "QtGui", "QtQuick", "QtQml", "phosphor-design"],
        seeAlso: [
            { slug: "service-session", reason: "`SessionHost` supplies the logind actions and their availability." },
        ],
    },
    {
        slug: "paths",
        namespace: "PhosphorPaths",
        group: "Foundations",
        oneLiner: "Suite directory names, translations and Qt runtime startup fixes.",
        description:
            "Names the XDG config, data, state and cache folders under `phosphor-works` " +
            "for each app and for shared layouts, curves, shaders and translations. " +
            "It migrates an earlier app directory one time and loads Qt translation " +
            "catalogs. It also applies QML runtime fixes before the first engine opens.",
        keyTypes: [
            { name: "setAppDirectoryName()", purpose: "Sets the folder name of the app under `phosphor-works` at startup." },
            { name: "appConfigDir() / appDataDir()", purpose: "Returns the writable config, data, state and cache paths for the app." },
            { name: "commonDataSubdir()", purpose: "Builds a shared suite data path such as `phosphor-works/shaders/surface`." },
            { name: "loadTranslations()", purpose: "Installs the app and shared Qt translation catalogs beside the binary." },
            { name: "applyQmlRuntimeFixes()", purpose: "Applies Qt QML engine startup workarounds before the first engine loads." },
            { name: "moveTreeContents()", purpose: "Moves legacy app files into the suite directory while keeping existing files." },
        ],
        deps: ["QtCore"],
        seeAlso: [
            { slug: "config",   reason: "Stores settings inside the directories that `phosphor-paths` names." },
            { slug: "packages", reason: "Places package stores and lock files inside the app paths." },
        ],
    },
    {
        slug: "channel",
        namespace: "PhosphorChannel",
        group: "Foundations",
        oneLiner: "Ordered binary frame transport with backpressure and no Qt dependency.",
        description:
            "Sends ordered frames of opaque bytes between processes on Linux and FreeBSD " +
            "with no Qt dependency. Local processes exchange a sealed `memfd` ring over " +
            "a Unix socket (`SCM_RIGHTS`) so steady frames copy without system calls. " +
            "`Stream` multiplexes several independent channels with per-channel byte " +
            "windows over a Unix socket or a pair of pipes such as `ssh`.",
        keyTypes: [
            { name: "RingWriter / RingReader", purpose: "Lock-free shared-memory ring endpoints with codec tags and wake sockets." },
            { name: "offerRing() / acceptRing()", purpose: "Handshakes a sealed memfd ring over a connected Unix socket." },
            { name: "AcceptOptions", purpose: "Limits the maximum ring capacity and accepted codec tags." },
            { name: "Stream", purpose: "Multiplexes multiple flow-controlled channels over a byte stream or pipe pair." },
            { name: "StreamWriter / StreamReader", purpose: "One unidirectional channel inside a `Stream`." },
            { name: "WriteResult / ReadResult", purpose: "Status enums for non-blocking frame writes and reads." },
        ],
        deps: ["Threads"],
        seeAlso: [
            { slug: "ipc", reason: "Sibling transport for typed JSON calls and events instead of high-rate binary frames." },
        ],
    },
    {
        slug: "mcp",
        namespace: "PhosphorMcp",
        group: "Foundations",
        oneLiner: "Model Context Protocol server over stdio with JSON Schema validation.",
        description:
            "Implements the Model Context Protocol (2026-07-28 revision) over stdin and " +
            "stdout for applications that expose tools to AI agents. It owns JSON-RPC " +
            "framing, bounded output queues, cancellation and progress notifications. " +
            "A bounded JSON Schema 2020-12 checker validates tool arguments and output " +
            "before a handler runs.",
        keyTypes: [
            { name: "McpServer", purpose: "Single-threaded stdio MCP server managing discovery, tool listing and calls." },
            { name: "McpTool", purpose: "Declares tool metadata, input and output schemas, behavior hints and capability needs." },
            { name: "McpCall", purpose: "Move-only handle for an active tool call with `finish()`, `fail()`, `progress()` and cancellation." },
            { name: "McpResult / McpContent", purpose: "Text, image, audio and structured JSON tool results." },
            { name: "McpTransport", purpose: "Line-oriented non-blocking transport over file descriptors or test socket pairs." },
        ],
        deps: ["QtCore"],
        seeAlso: [
            { slug: "mcp-ipc", reason: "Bridges a `phosphor-ipc` socket onto `McpServer` using a manifest." },
        ],
    },
    {
        slug: "mcp-ipc",
        namespace: "PhosphorMcpIpc",
        group: "Foundations",
        oneLiner: "Manifest-gated MCP server bridge for phosphor-ipc sockets.",
        description:
            "Exposes selected methods of a `phosphor-ipc` socket to AI agents as MCP " +
            "tools without writing server boilerplate. `McpIpcManifest` restricts access " +
            "to an explicit allowlist of target calls with descriptions and safety hints. " +
            "`McpIpcBridge` queries socket schemas at startup, generates tool schemas and " +
            "routes calls. The `phosphor-mcp-ipc` CLI runs the bridge standalone.",
        keyTypes: [
            { name: "McpIpcManifest", purpose: "Strict parser and validator for JSON tool allowlist manifests." },
            { name: "McpIpcManifestTool", purpose: "One manifest entry binding a socket call to an MCP tool definition." },
            { name: "McpIpcBridge", purpose: "Queries socket schemas, registers tools on `McpServer` and dispatches calls." },
        ],
        deps: ["QtCore", "phosphor-mcp", "phosphor-ipc"],
        seeAlso: [
            { slug: "mcp", reason: "Supplies the `McpServer` runtime that `McpIpcBridge` populates." },
            { slug: "ipc", reason: "Supplies the Unix-socket targets and `IpcClient` that the bridge calls." },
        ],
    },
    {
        slug: "packages",
        namespace: "PhosphorPackages",
        group: "Foundations",
        oneLiner: "Verified script package installer, lock file and reviewed index client.",
        description:
            "Installs, updates, rolls back and verifies Luau, GLSL and data packages " +
            "from Git tags, archives or reviewed indexes. Each package installs into a " +
            "read-only store pinned by a SHA-256 tree hash in `packages.lock.json`. " +
            "The installer rejects executables and native binaries before it writes or " +
            "loads files.",
        keyTypes: [
            { name: "AppProfile", purpose: "Supplies app directories, script API version, permission names and allowed code suffixes." },
            { name: "Installer / Plan", purpose: "Computes and applies add, update, remove, rollback and sync plans." },
            { name: "Store", purpose: "Read-only versioned package store, active symlinks and load-time hash verification." },
            { name: "Lock / LockEntry", purpose: "Reads and writes `packages.lock.json` with commit, archive and tree hashes." },
            { name: "PackageIndex", purpose: "Loads, caches offline and searches reviewed `index.json` catalogs." },
            { name: "Version / VersionRange", purpose: "SemVer versions and dependency constraint matching." },
        ],
        deps: ["QtCore", "QtNetwork", "libarchive"],
        seeAlso: [
            { slug: "paths",     reason: "Names the app package library and lock-file locations." },
            { slug: "scripting", reason: "Executes the Luau modules that packages install." },
        ],
    },
    {
        slug: "engine-rules",
        namespace: "PhosphorEngineRules",
        group: "Engines",
        oneLiner: "Placement, context and appearance rule vocabulary for phosphor-rules.",
        description:
            "Registers the window-placement, context and compositor-appearance action " +
            "types, parameter bounds, slots and match fields in `phosphor-rules`. Hosts " +
            "register only the domains they evaluate, while unknown actions stay intact " +
            "in `rules.json` when saved back.",
        keyTypes: [
            { name: "registerAllActions()", purpose: "Registers placement, context and appearance rule actions in `ActionRegistry`." },
            { name: "registerPlacementFields()", purpose: "Registers placement match fields (`mode`, `zone`, `isTiled`, `activeLayout`) in `FieldRegistry`." },
            { name: "evaluatorScope()", purpose: "Returns the terminal action scope for placement, context, appearance or verdict evaluation." },
            { name: "ContextRuleBridge", purpose: "Represents zone assignments and per-mode disables as context rules." },
            { name: "ruleHasLiveEffectAction()", purpose: "Checks whether a rule includes active appearance actions." },
        ],
        deps: ["QtCore", "phosphor-rules"],
        seeAlso: [
            { slug: "rules",          reason: "Generic rule engine, registry and evaluator that this library populates." },
            { slug: "engine-runtime", reason: "Evaluates placement and context actions through this vocabulary." },
        ],
    },
    {
        slug: "engine-runtime",
        namespace: "PhosphorEngineRuntime",
        group: "Engines",
        oneLiner: "Embeddable placement engine hub with settings, overlays and controllers.",
        description:
            "The runtime that a placement daemon or compositor embeds in its process. " +
            "`EngineRuntime` wires `Settings`, screen topology, the snap, tile and scroll " +
            "engines, `WindowTracker`, `DragResolver`, `OverlayService`, global shortcuts " +
            "and dynamic workspaces behind narrow host interfaces.",
        keyTypes: [
            { name: "EngineRuntime", purpose: "Top-level hub that builds and connects settings, engines, overlays and controllers." },
            { name: "Settings / ISettings", purpose: "Schema-backed configuration model with host extension keys and mistake reporting." },
            { name: "WindowTracker", purpose: "Tracks managed window placement, floating state, persistence and monitor evacuation." },
            { name: "DragResolver", purpose: "Resolves modifier-drag activation, zone highlights, drop targets and drop proxies." },
            { name: "OverlayService", purpose: "Presents zone overlays, snap assist, OSDs, pickers and cheatsheets on layer surfaces." },
            { name: "EnginePlacementTransport", purpose: "In-process `IPlacementTransport` adapter for a compositor hosting the runtime directly." },
            { name: "ScreenModeRouter", purpose: "Resolves snapping, tiling or scrolling mode per monitor, desktop and activity." },
        ],
        deps: ["QtCore", "QtGui", "QtQml", "QtQuick", "phosphor-paths", "phosphor-config", "phosphor-engine", "phosphor-snap-engine", "phosphor-tile-engine", "phosphor-scroll-engine", "phosphor-zones", "phosphor-tiles", "phosphor-placement", "phosphor-screens", "phosphor-workspaces", "phosphor-overlay", "phosphor-zone-rendering"],
        seeAlso: [
            { slug: "placement-ipc", reason: "Publishes `EngineRuntime` state and commands over a `phosphor-ipc` socket." },
            { slug: "engine",        reason: "Defines the `IPlacementEngine` contract that the runtime dispatches through." },
        ],
    },
    {
        slug: "placement-ipc",
        namespace: "PhosphorPlacementIpc",
        group: "Engines",
        oneLiner: "Placement engine targets, codecs and compositor bridge over phosphor-ipc.",
        description:
            "Exposes a running placement engine over a `phosphor-ipc` Unix socket. " +
            "Shells, CLI tools and external compositors query any host by capability " +
            "instead of app name. It ships client codecs (`PhosphorPlacementIpc`), " +
            "a compositor bridge (`PhosphorPlacementIpcBridge`) and `PhosphorPlacementIpcHost`.",
        keyTypes: [
            { name: "roleSocketPath()", purpose: "Returns the canonical placement socket path shared by hosts and clients." },
            { name: "PlacementStatus", purpose: "Reports host capabilities, lock state and managed screens." },
            { name: "PlacementIpcHost", purpose: "Registers targets such as `placement`, `screens`, `desktops`, `strip`, `layouts`, `assignments`, `rules` and `settings` on an `IpcRouter`." },
            { name: "IpcPlacementTransport", purpose: "Socket-backed `IPlacementTransport` for a compositor running outside the engine process." },
            { name: "WindowInfo / ZoneInfo / TileInfo", purpose: "Typed JSON codecs for windows, zones, tiles, strips and assignments." },
        ],
        deps: ["QtCore", "QtDBus", "phosphor-ipc", "phosphor-compositor", "phosphor-engine-runtime"],
        seeAlso: [
            { slug: "ipc",            reason: "Underlying Unix-socket router and client that carries these targets." },
            { slug: "engine-runtime", reason: "The engine hub that `PlacementIpcHost` exposes." },
        ],
    },
    {
        slug: "placement-settings",
        namespace: "org.phosphor.placementsettings",
        group: "Shell",
        oneLiner: "Placement settings control module with pages, profiles and live previews.",
        description:
            "Implements the `placement` settings control module for `phosphor-control` " +
            "hosts. It bundles `org.phosphor.placementsettings` QML pages, page " +
            "controllers, `SettingsSession`, `ProfileStore` and the rule editor. " +
            "It also ships algorithm tools, shader-set stores and a live zone-shader " +
            "preview in one loadable plugin.",
        keyTypes: [
            { name: "PlacementSettingsModule", purpose: "`IControlModule` plugin that registers placement pages, search and staging domains." },
            { name: "SettingsSession", purpose: "Coordinates dirty tracking, reset and discard across `Settings` and staging domains." },
            { name: "ProfileStore", purpose: "Manages hierarchical settings profiles on disk with diffs, export and import." },
            { name: "ShaderSetStore", purpose: "Stores saved shader sets for overlay, decoration and motion domains." },
            { name: "AlgorithmService", purpose: "Creates, duplicates and imports user Luau tiling algorithms." },
            { name: "ShaderPreviewController", purpose: "Drives live zone-shader previews inside the settings pages." },
        ],
        deps: ["QtCore", "QtGui", "QtQml", "QtQuick", "phosphor-control", "phosphor-engine-runtime", "phosphor-placement-ipc", "phosphor-zone-rendering", "phosphor-components", "phosphor-design"],
        seeAlso: [
            { slug: "control",        reason: "Hosts the `placement` control module inside a settings window." },
            { slug: "engine-runtime", reason: "Supplies the settings schema and host contracts that the module edits." },
        ],
    },
    {
        slug: "zone-rendering",
        namespace: "PhosphorZoneRendering",
        group: "Rendering",
        oneLiner: "Qt Quick zone-overlay shader item and entry-point scaffold.",
        description:
            "Renders zone-overlay shader packs over layout zones in Qt Quick through " +
            "`phosphor-rendering`. Live overlays, settings previews and pack validators " +
            "share one `pZone` and `pImage` entry scaffold and include path list. " +
            "That shared path keeps shader bake-cache keys identical.",
        keyTypes: [
            { name: "ZoneShaderItem", purpose: "Qt Quick item (`org.phosphor.zonerendering`) that renders one zone-overlay pack." },
            { name: "ZoneShaderRenderer", purpose: "QML wrapper binding an overlay configuration object to `ZoneShaderItem`." },
            { name: "assembleZoneEntrySource()", purpose: "Wraps entry-only GLSL packs with the standard zone overlay scaffold." },
            { name: "ZoneLabelTextureBuilder", purpose: "Generates the GPU texture for zone-number labels." },
            { name: "setOverlayPackDataSubdir()", purpose: "Registers the app's trusted installed overlay shader pack root." },
        ],
        deps: ["QtCore", "QtGui", "QtQml", "QtQuick", "phosphor-rendering", "phosphor-shaders", "phosphor-zones"],
        seeAlso: [
            { slug: "rendering", reason: "Provides `ShaderEffect` and `ShaderNodeRhi` underneath `ZoneShaderItem`." },
            { slug: "shaders",   reason: "Provides overlay shader metadata and `BaseUniforms`." },
        ],
    },
    {
        slug: "service-nightlight",
        namespace: "PhosphorServiceNightLight",
        group: "Services",
        oneLiner: "Compositor-neutral night light over wlr-gamma-control.",
        description:
            "Adjusts display color temperature in the evening using " +
            "`wlr-gamma-control-unstable-v1`, with no compositor-specific D-Bus API. " +
            "Supports constant, fixed-hour and local sunrise-to-sunset schedules, " +
            "black-body gamma tables, smooth fades and temporary inhibition until the " +
            "next scheduled transition.",
        keyTypes: [
            { name: "NightLight", purpose: "Controller and QML type (`Phosphor.Service.NightLight`) for schedules, temperatures and inhibition." },
            { name: "NightLightStore", purpose: "Pure state machine holding schedule settings, fade state and inhibition cookies." },
            { name: "GammaBackend", purpose: "Abstract output-gamma interface backed by `wlr-gamma-control` or a test double." },
            { name: "whitePoint() / gammaTable()", purpose: "Planckian color-temperature math and zero-allocation gamma ramp writers." },
        ],
        deps: ["QtCore", "QtGui", "QtQml", "wayland-client"],
        seeAlso: [
            { slug: "service-brightness", reason: "Sibling display service controlling panel and external monitor brightness." },
        ],
    },
    {
        slug: "shell-filepicker",
        namespace: "PhosphorShellFilePicker",
        group: "Shell",
        oneLiner: "Filesystem, places, volume and filter model for shell file pickers.",
        description:
            "Provides the non-UI filesystem and places model behind `Phosphor.FilePicker` " +
            "dialogs. It lists XDG places, GTK bookmarks and mounted volumes with " +
            "UDisks2 eject support. It also evaluates `xdg-desktop-portal` glob and " +
            "MIME filters, resolves image thumbnails and validates save names.",
        keyTypes: [
            { name: "FilePickerModel", purpose: "Exposes places, breadcrumbs, filtered entries, overwrite checks, folder creation and device eject." },
            { name: "FileFilter / FilterRule", purpose: "Glob and MIME filter definitions matching the `xdg-desktop-portal` wire format." },
            { name: "registerQmlTypes()", purpose: "Registers `FilePickerModel` into the `Phosphor.FilePicker` QML module." },
        ],
        deps: ["QtCore", "QtDBus", "QtQml"],
        seeAlso: [
            { slug: "design", reason: "Ships the `FilePicker` QML view that binds to `FilePickerModel`." },
        ],
    },
    {
        slug: "design",
        namespace: "Phosphor.Design",
        cppNamespace: "PhosphorDesign",
        group: "Components",
        oneLiner: "Design-language tokens, motion springs, icons and QML components.",
        description:
            "Ships the `Phosphor.Design` QML module and `PhosphorDesign` font helpers " +
            "from `phosphor-components`. It provides `Theme` colors, `Metrics` spacing, " +
            "`Motion` springs, Manrope and JetBrains Mono fonts, icons and shared " +
            "components. When `followDesktop` is true, `Theme` follows the shell's " +
            "appearance over `phosphor-ipc`.",
        keyTypes: [
            { name: "Theme / Metrics / Motion", purpose: "QML singletons providing color roles, type scale, radii, spacing and spring physics." },
            { name: "SnapSpring / FlowSpring / TrailSpring", purpose: "Motion behavior primitives for layout, focus and transition animations." },
            { name: "DesktopAppearance", purpose: "Subscribes to the desktop shell's appearance socket so apps follow live palette updates." },
            { name: "DesignFonts", purpose: "Registers the bundled Manrope and JetBrains Mono fonts for QML and C++ callers." },
            { name: "FilePicker / ReleaseNotes / CurveEditor / ScreenMap", purpose: "Higher-level QML components shared across desktop apps." },
        ],
        deps: ["QtCore", "QtQml", "QtQuick", "phosphor-ipc"],
        seeAlso: [
            { slug: "style",      reason: "Qt Quick Controls style rendered from `Phosphor.Design` tokens." },
            { slug: "components", reason: "Placement and shader UI components built on `Phosphor.Design`." },
        ],
    },
    {
        slug: "style",
        namespace: "Phosphor.Style",
        group: "Components",
        oneLiner: "Qt Quick Controls style built from Phosphor.Design tokens.",
        description:
            "Implements the `Phosphor.Style` Qt Quick Controls style in " +
            "`phosphor-components`. Standard controls such as `Button`, `Switch`, " +
            "`ComboBox`, `TextField`, `Menu` and `Dialog` draw with `Phosphor.Design` " +
            "tokens, motion springs and `FocusRing`. Apps keep one look without custom " +
            "control subclasses.",
        keyTypes: [
            { name: "Button / ToolButton / TabBar", purpose: "Styled action buttons and tab strips bound to `Theme` and `Motion`." },
            { name: "CheckBox / Switch / Slider / ComboBox / TextField", purpose: "Styled input controls with shared hover, focus and disabled states." },
            { name: "Menu / MenuItem / Dialog / Popup", purpose: "Styled menus with icon and keycap support, plus modal and transient surfaces." },
        ],
        deps: ["QtCore", "QtQml", "QtQuick", "phosphor-design"],
        seeAlso: [
            { slug: "design", reason: "Supplies every color, metric, motion and focus-ring token." },
        ],
    },
    {
        slug: "components",
        namespace: "Phosphor.Components",
        group: "Components",
        oneLiner: "Shared QML placement cards, zone previews and shader parameter editors.",
        description:
            "Provides the `Phosphor.Components` QML module from `phosphor-components` " +
            "for overlays, settings windows and layout editors. Includes layout cards, " +
            "zone and algorithm previews, display maps, profile diffs, curve editors " +
            "and the grouped shader parameter editor, with its own translation catalog.",
        keyTypes: [
            { name: "LayoutCard / ZonePreview", purpose: "Renders layout thumbnails with relative zone geometry, gaps, labels and selection states." },
            { name: "AlgorithmPreview / AlgorithmPreviewCard", purpose: "Data-driven tiling algorithm thumbnails and selectable picker cards." },
            { name: "DisplayMap", purpose: "Placement-aware monitor selector with per-screen override pills." },
            { name: "ShaderParamsEditor / ParameterEditor", purpose: "Grouped shader parameter editor with locks, randomization, color and image pickers." },
            { name: "PackPreview / DecorationPreviewCard", purpose: "Framed shader and decoration preview cards with error and placeholder states." },
            { name: "ProfileDiffView", purpose: "Grouped settings profile diff view with swatches and per-row revert." },
        ],
        deps: ["QtCore", "QtQml", "QtQuick", "phosphor-design", "phosphor-animation"],
        seeAlso: [
            { slug: "design",             reason: "Supplies tokens, icons and base primitives for every component." },
            { slug: "placement-settings", reason: "Uses these components across the placement settings pages." },
        ],
    },
];
