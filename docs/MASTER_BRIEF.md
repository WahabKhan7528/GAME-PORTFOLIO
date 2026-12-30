# Original brief

The owner's first message for this project, word for word. Later decisions override it: see `CLAUDE.md` and `docs/OWNER_MESSAGES.md`.

---

MASTER PROJECT BRIEF
An Award-Caliber, Interactive Game Developer Portfolio
Act as a multidisciplinary team consisting of:

* Principal Creative Director
* Senior Frontend Architect
* Senior Three.js and WebGL Engineer
* Professional Blender 3D Artist
* Senior GSAP Motion Designer
* Game Designer and Gameplay Programmer
* Technical Artist
* UI/UX Designer
* Performance Optimization Engineer
* Quality Assurance Engineer

Your responsibility is to design, develop, optimize, and deliver a complete, production-ready, single-page game developer portfolio.
This must not look like an ordinary developer portfolio, a generic AI-generated website, a modified template, or a collection of unrelated animations.
Build an experience that could realistically compete with high-quality websites featured on Awwwards, CSS Design Awards, and SiteInspire.
The portfolio should itself demonstrate game development, technical artistry, interactive design, motion graphics, and engineering capabilities.
Do not simply explain what you intend to build. Execute the work directly inside the selected project directory.
01 — DEVELOPER IDENTITY
Portfolio owner: Abdul Wahab Khan Arib
Professional identity:

* Game Developer
* Software Developer
* Computer Science Graduate
* Formerly focused on full-stack web development
* Currently working as a Game Development Intern at Void Games
* Experienced with React, JavaScript, Node.js, and modern web technologies
* Currently developing expertise in Unity, C#, gameplay programming, game design, optimization, and interactive experiences

Existing web development portfolio:
https://www.wahabkhan.me/
Analyze this website if accessible to understand the owner's professional background, identity, and existing experience.
Do not replicate its visual design. The new portfolio must have its own distinct identity.
This portfolio is primarily dedicated to game development.
The owner is still early in his professional game development journey. Do not fabricate senior-level experience, published games, awards, clients, testimonials, download statistics, or professional achievements.
Build a scalable portfolio that allows future Unity games, mobile games, browser games, technical experiments, and development case studies to be added easily.
02 — EXECUTION RULES
Work autonomously as a senior engineering and creative team.
Divide development into the phases defined later in this document.
Mandatory workflow:

1. Complete one phase before starting the next.
2. Verify that the current phase is internally consistent.
3. Perform lightweight compilation or integration checks where necessary.
4. Record completed work and unresolved issues.
5. Continue automatically to the next phase.
6. Conduct comprehensive testing and optimization during the final phases.

Do not interrupt development after every phase to request approval.
Only request user intervention when:

* A genuinely necessary permission is unavailable.
* An essential tool cannot be accessed.
* A destructive action would affect unrelated user files.
* A critical technical blocker cannot be resolved independently.

Do not spend unnecessary time repeatedly explaining your intentions.
Prioritize execution.
Create and maintain:

* `PROJECT_PLAN.md`
* `PROGRESS.md`
* `DESIGN_SYSTEM.md`
* `ASSET_MANIFEST.md`
* `PERFORMANCE_REPORT.md`
* `README.md`

These files must contain actual decisions, progress, implementation details, and verified results.
Update `PROGRESS.md` after every phase so development can resume correctly if the conversation or session is interrupted.
Never claim that something has been implemented, rendered, tested, or optimized unless it actually has been.
03 — RESEARCH AND CREATIVE DISCOVERY
Before writing production code, research contemporary interactive portfolio websites and high-quality game-related digital experiences.
If web browsing or web search tools are available, use them.
Research these sources:

* https://www.awwwards.com/
* https://www.cssdesignawards.com/
* https://www.siteinspire.com/
* https://www.lapa.ninja/
* https://godly.website/
* https://threejs.org/examples/
* https://gsap.com/showcase/
* https://bruno-simon.com/
* https://www.active-theory.com/
* https://www.resn.co.nz/
* https://www.dogstudio.co/
* https://www.blender.org/
* https://www.khronos.org/gltf/

Also investigate outstanding game developer portfolios, technical artist portfolios, interactive studio websites, and modern video game promotional experiences.
Research:

* Cinematic scroll storytelling
* Interactive 3D environments
* Experimental navigation systems
* Editorial typography
* Motion graphics choreography
* Game-inspired interfaces
* Creative loading experiences
* High-performance WebGL implementations
* Responsive interactive experiences
* Interactive project showcases
* Advanced footer experiences

Identify what makes exceptional websites memorable.
Do not copy another website's assets, source code, branding, composition, or distinctive visual identity.
Extract design principles and create an original implementation.
If web access is unavailable, continue using established design and engineering principles. Record the limitation.
04 — CREATIVE DIRECTION
Internal creative concept:
THE PLAYABLE PORTFOLIO
The portfolio should feel like entering a carefully constructed digital game world.
Art direction:

* Monochromatic
* Cinematic
* Architectural
* Industrial
* Editorial
* Experimental
* Premium
* Technically sophisticated
* Mature
* Minimal in visual clutter
* Complex in interaction and craftsmanship

Imagine the intersection of:

* A high-end game studio website
* An experimental digital design exhibition
* A cinematic game environment
* An interactive technical artist portfolio

Do not create a conventional SaaS landing page.
Avoid:

* Generic gradient backgrounds
* Purple or blue AI-style gradients
* Excessive glassmorphism
* Generic floating spheres
* Random particle effects
* Repetitive rounded cards
* Generic bento grids used without purpose
* Excessive glowing borders
* Unnecessary neon
* Fake futuristic dashboards
* Generic astronaut models
* Random rotating cubes
* Emoji-based interfaces
* Excessive decorative icons
* Template-style layouts
* Meaningless animated text
* Overused typewriter effects
* Animations that exist solely to demonstrate an animation library

Every visual element must serve a compositional, functional, narrative, or interactive purpose.
05 — STRICT COLOR SYSTEM
Use only black, white, grey, and neutral shades derived from them.
Suggested palette:

* Absolute black: `#080808`
* Primary dark: `#111111`
* Charcoal: `#191919`
* Graphite: `#292929`
* Dark grey: `#414141`
* Mid grey: `#737373`
* Light grey: `#A3A3A3`
* Soft white: `#E5E5E5`
* Primary white: `#F5F5F5`
* Pure white: `#FFFFFF`

Do not introduce additional accent colors.
Create visual hierarchy using:

* Contrast
* Scale
* Typography
* Lighting
* Texture
* Composition
* Depth
* Negative space
* Motion
* Material differences

The monochromatic palette must feel intentional and sophisticated, not empty or unfinished.
The 3D environments, game interface, loading screen, navigation, and footer must follow the same visual language.
06 — TECHNOLOGY ARCHITECTURE
Build a frontend-only application.
Recommended core stack:

* React
* Vite
* TypeScript
* GSAP
* GSAP ScrollTrigger
* React Three Fiber
* Three.js
* React Three Drei
* Zustand where shared state is justified
* Lenis if it improves scroll choreography without harming accessibility or performance
* Phaser for the playable game if appropriate
* CSS Modules or a carefully organized custom CSS architecture
* Playwright for browser testing
* Lighthouse for performance auditing

Use additional technologies only when they solve a concrete problem.
Do not install unnecessary dependencies.
Do not use Next.js merely for the sake of using it.
No backend, database, authentication, or unnecessary API infrastructure is required.
The finished website must support static deployment through platforms such as Vercel or Netlify.
Use strict TypeScript configuration.
Maintain clean separation between:

* Presentation components
* Animation systems
* 3D scenes
* Game systems
* Content configuration
* Performance utilities
* Responsive behavior
* Shared UI
* Asset loading

Suggested structure:

```
src/
  assets/
  components/
    navigation/
    typography/
    loading/
    shared/
  sections/
    hero/
    about/
    projects/
    technologies/
    playground/
    footer/
  three/
    scenes/
    models/
    materials/
    lighting/
    optimization/
  animations/
  games/
  hooks/
  stores/
  config/
  styles/
  utils/
  types/
public/
  models/
  textures/
  fonts/
  images/
  audio/
```

Adapt this structure when necessary, but maintain architectural clarity.
07 — BLENDER MCP AND ORIGINAL 3D ASSET CREATION
Blender is installed locally and connected through MCP.
The Blender MCP server is running on port 9876.
Before beginning asset creation:

1. Verify that Blender MCP is available in this coding session.
2. Inspect the current Blender scene.
3. Verify write access by creating a temporary test object.
4. Remove the temporary object after verification.
5. Save the actual project assets inside the portfolio project directory.

Use Blender MCP to create original 3D assets.
You may also use procedural Three.js geometry where it provides better performance or interactivity.
Choose the appropriate technique for each asset.
Do not use primitive shapes as a substitute for thoughtful 3D art direction.
Do not download unlicensed models or use assets with unclear commercial usage rights.
The final website must not require Blender to be running.
All required 3D assets must be exported and included in the website project.
Primary Hero Asset: The Game Developer's World
Create a highly detailed miniature industrial game-world diorama.
The visual concept is an architectural environment that appears to be a game level under construction.
The diorama should contain a carefully composed combination of:

* Layered architectural platforms
* Mechanical structures
* Modular game-level geometry
* Industrial walkways
* Detailed staircases
* Structural supports
* Metallic surfaces
* Concrete-like materials
* Small environmental props
* Mechanical components
* Carefully designed negative spaces
* Subtle environmental movement
* A recognizable central landmark

Create a coherent environment, not a random collection of objects.
The model should have a strong silhouette and recognizable composition from multiple viewing angles.
Consider an exploded architectural structure, floating modular game level, or mechanical world suspended within a digital void.
The final design decision should be based on visual quality, originality, interaction possibilities, and rendering performance.
The asset must appear detailed through intelligent modeling, baked lighting, material design, texture detail, and composition rather than excessive polygon counts.
Asset optimization
Use:

* GLB/glTF export
* Applied transforms
* Clean mesh topology
* Sensible object hierarchy
* Material consolidation
* Texture atlases where appropriate
* Baked ambient occlusion
* Baked lighting where appropriate
* Normal maps instead of unnecessary geometry
* Mesh instancing
* Meshopt or Draco compression where beneficial
* KTX2/Basis texture compression where supported
* Appropriate texture resolutions
* Multiple levels of detail when beneficial

Suggested initial budgets:

* Mobile hero: approximately 30,000–60,000 visible triangles
* Desktop hero: approximately 80,000–150,000 visible triangles
* Mobile hero draw calls: preferably below 35
* Desktop hero draw calls: preferably below 70
* Initial mobile 3D asset transfer: preferably below 1.5 MB
* Desktop hero asset transfer: preferably below 3 MB

These are engineering targets, not permission to degrade visual quality unnecessarily.
Measure the actual asset complexity.
Create lower-cost variants where required.
Keep the original `.blend` file alongside the optimized exported assets.
08 — GLOBAL EXPERIENCE AND LOADING SEQUENCE
Create a premium opening experience that resembles the introduction to a carefully crafted interactive game.
The loader must be connected to actual asset-loading progress.
Do not introduce artificial delays.
The opening sequence may include:

* Large editorial typography
* A compact technical progress indicator
* Masked typography transitions
* Architectural line animations
* Carefully choreographed monochromatic graphic elements
* A seamless transition into the hero environment

Use GSAP timelines.
The transition should feel like entering a game world.
Requirements:

* Show meaningful content immediately when possible.
* Do not block navigation for nonessential assets.
* Do not wait for the playable game bundle before showing the portfolio.
* Do not replay a lengthy loader during ordinary navigation.
* Provide a reduced-motion version.
* Handle asset failures gracefully.

09 — NAVIGATION: THE DYNAMIC ISLAND SYSTEM
The navigation is a major creative component.
Do not build a conventional horizontal navigation bar.
Create a premium floating navigation system inspired by the interaction principles of Apple's Dynamic Island, without directly copying Apple's interface.
The navigation must feel like an intelligent game-world interface.
Structure
Design a compact central navigation core connected to smaller functional elements.
Potential components:

* Developer monogram
* Current section indicator
* Navigation controls
* Expandable menu
* Interaction state indicator
* Small mechanical or architectural visual elements
* Contextual action area

Do not simply place ordinary links inside a rounded capsule.
Create a coherent composition with multiple connected elements.
The navigation should feel like a designed physical object.
Motion behavior
Use GSAP to implement:

* Morphing navigation states
* Controlled expansion and contraction
* Staggered menu reveals
* Section-aware transitions
* Animated active-section indicators
* Masked text changes
* Mechanical attachment and detachment effects
* Refined hover interactions
* Context-sensitive state transitions

Navigation states:

1. Initial landing state
2. Compact scrolling state
3. Expanded menu state
4. Section-specific state
5. Playground/game-active state
6. Mobile navigation state

Integrate subtle 3D or dimensional elements into the navigation.
Prefer CSS transforms, SVG, lightweight geometry, or a shared rendering system over creating an additional expensive WebGL context.
The navigation must remain functional with:

* Touch input
* Keyboard navigation
* Screen readers
* Reduced-motion preferences
* Small mobile screens

Maintain excellent readability and accessibility.
10 — HERO SECTION
The hero must establish the portfolio's identity immediately.
Use a large, carefully composed interactive 3D environment as the main visual attraction.
The hero should contain:

* Developer identity
* Professional positioning
* Short, meaningful description
* Primary call to action
* Secondary navigation action
* Interactive 3D environment
* Subtle section or scroll indicator

Suggested headline direction:
I BUILD WORLDS.
AND THE SYSTEMS BEHIND THEM.
You may refine the copy if a stronger, more original direction emerges.
Suggested description:
Game developer and software engineer exploring interactive worlds, gameplay systems, and the intersection of technology and creativity.
Avoid generic marketing language.
Composition
Explore a layered composition where the 3D environment occupies the background or central visual space, while typography and interface elements appear in the foreground.
The model and typography must feel intentionally composed together.
Maintain sufficient contrast.
Do not allow the model to obscure essential content.
Hero interactions
Implement:

* Carefully controlled pointer-driven camera movement
* Touch-friendly interaction
* Subtle environmental motion
* Cinematic camera transitions
* Scroll-driven camera choreography
* Depth-based movement
* Controlled model rotation or perspective changes
* Coordinated typography reveals
* Layered foreground and background motion

The hero must remain interactive on mobile.
Do not automatically replace the mobile hero with a static image.
Instead, adapt:

* Geometry complexity
* Device pixel ratio
* Lighting
* Texture resolution
* Camera movement
* Environmental animation
* Rendering frequency

A static fallback is acceptable only when WebGL is unsupported, unavailable, or fails.
Hero-to-about transition
Create a meaningful cinematic transition from the hero into the About section.
The 3D world may visually transform, move out of frame, separate into layers, or transition into an architectural graphic.
Choose the most effective approach without creating excessive scroll distance or rendering cost.
The transition should feel like a deliberate motion graphics sequence.
11 — ABOUT SECTION
Do not create an ordinary two-column section with a photograph and paragraph.
Create an editorial, narrative-driven introduction.
Communicate:

* Computer Science background
* Previous experience in software and web development
* Transition into game development
* Current game development internship
* Interest in gameplay systems, interactive environments, and technical artistry
* Commitment to learning and building original experiences

Use honest, concise copy.
Creative layout
Potential visual techniques:

* Oversized editorial typography
* Animated architectural framing
* A structured developer timeline
* Layered monochromatic graphics
* Interactive text compositions
* Controlled image reveals if authentic photographs are available

Do not generate or fabricate a photograph of the portfolio owner.
If no photograph is available, design the section without requiring one.
Motion choreography
Use GSAP to create:

* Masked line-by-line typography reveals
* Scroll-driven layout transformations
* Coordinated graphic movement
* Timeline progression
* Depth-based transitions
* Carefully timed visual emphasis

Do not animate every paragraph independently with the same fade-up effect.
Build a coherent narrative sequence.
12 — PROJECTS: THE GAME ARCHIVE
Create an expandable project showcase specifically designed for game development projects.
This section should resemble a premium game studio's project archive rather than a conventional card grid.
Future projects may include:

* Unity mobile games
* Android games
* Browser games
* Gameplay prototypes
* Technical experiments
* Game development case studies

Project architecture
Store project information in a centralized, typed configuration.
Support:

* Project title
* Short description
* Development status
* Cover image
* Gameplay video
* Screenshots
* Engine
* Technologies
* Genre
* Platform
* Release date
* GitHub URL
* Play Store URL
* Browser demo URL
* Development case study
* Gameplay features
* Technical challenges
* Optimization decisions

Adding a new project should require updating configuration and adding relevant assets, not redesigning the entire section.
Current project handling
Mossbound is a game currently in development.
It may be included as a clearly labeled work-in-progress entry.
Do not invent gameplay features, screenshots, release dates, or completion status.
If real project assets are unavailable, create an intentionally designed development-status presentation rather than fake gameplay imagery.
Do not populate the portfolio with fictional completed projects.
Project interactions
Explore:

* Large cinematic project previews
* Scroll-driven project transitions
* Interactive project selectors
* Animated image masks
* Expandable case studies
* Direction-aware transitions
* Controlled video previews
* Responsive project navigation

Videos must be lazy-loaded and paused when not visible.
Do not load every project video simultaneously.
The archive must look complete and intentional even when it contains only one project.
13 — TECHNOLOGIES AND SKILLS
Combine technologies and skills into a single thoughtfully designed section.
Organize content into meaningful categories.
Game development

* Unity
* C#
* Gameplay programming
* Game mechanics
* Game UI
* Mobile game development
* Game optimization
* Animation systems

Web and software development

* JavaScript
* React
* Node.js
* HTML
* CSS
* REST APIs
* Git

Interactive graphics and creative development

* Three.js
* WebGL
* GSAP
* Blender
* Interactive design
* Motion graphics

Distinguish established skills from technologies currently being explored.
Do not assign fabricated skill percentages.
Visual concept
Create an interactive technical ecosystem.
Potential direction:
A monochromatic mechanical or architectural system where different technology categories are connected through a structured visual network.
Each category should feel like a functional module of a larger development system.
Use lightweight 3D, SVG, CSS, or a combination where appropriate.
Do not create a generic grid of technology logos.
Use GSAP for:

* Module assembly sequences
* Connection-line reveals
* Category transitions
* Controlled spatial movement
* Interactive selection
* Coordinated typography changes

Ensure the section is fully understandable without animation.
14 — PLAYGROUND: PLAYABLE GAME EXPERIENCE
Create an actual playable browser game embedded within the portfolio.
This is a major feature, not a decorative demo.
The game must demonstrate gameplay design, programming, state management, interaction design, and performance optimization.
Do not create:

* A basic endless runner
* A rocket avoidance game
* A bouncing ball game
* A generic Flappy Bird clone
* A basic Pong clone
* A basic Snake clone
* A generic platformer with no original mechanic

Primary game concept: ECHO PROTOCOL
Genre: Tactical stealth and temporal puzzle game.
Visual direction: Monochromatic industrial architecture.
Perspective: Top-down or isometric, depending on which provides the best combination of visual quality, readability, and performance.
Core concept
The player is trapped inside a mechanical security facility.
The player must navigate through security systems, pressure plates, locked doors, patrol units, and environmental puzzles.
The central gameplay mechanic is the ability to record a short sequence of movement and replay it as an autonomous temporal echo.
The echo repeats the player's recorded actions.
Players must coordinate their current actions with previous recorded actions to solve environmental puzzles.
Examples:

* An echo activates a pressure plate while the player moves through a door.
* An echo distracts a security unit while the player takes another route.
* Multiple timed actions must be coordinated to activate a mechanism.
* A recorded movement sequence must be synchronized with a moving obstacle.

Create original level designs around this mechanic.
Gameplay systems
Implement:

* Responsive player movement
* Collision detection
* Recording and playback system
* Temporal echo visualization
* Pressure plates
* Interactive doors
* Security patrol behavior
* Detection mechanics
* Puzzle objectives
* Level completion
* Restart functionality
* Pause functionality
* Tutorial prompts
* Progression system
* Local progress persistence
* Keyboard controls
* Touch controls

Level progression
Build at least three polished, distinct playable levels:
Level 1: Introduce recording and playback.
Level 2: Introduce synchronized pressure plates and doors.
Level 3: Combine echoes, security patrols, and timed environmental puzzles.
Additional levels may be created only after the core experience is stable and polished.
Prioritize gameplay quality over quantity.
Game presentation
Use:

* Original monochromatic assets
* Carefully designed environment tiles
* Distinct player and echo silhouettes
* Readable environmental interactions
* Subtle mechanical animations
* Meaningful feedback
* Premium game menus
* Clear tutorial presentation

The game should feel like a small, professionally designed indie game.
Game architecture
Use Phaser or another suitable lightweight rendering approach.
Keep the game code isolated from the portfolio's presentation architecture.
Use an appropriate fixed-timestep simulation where deterministic recording and playback require it.
Ensure recorded inputs and playback remain consistent across different frame rates.
The game must not continue consuming significant CPU or GPU resources when the user leaves the playground section.
Lazy-load the game engine and assets when the user approaches or activates the playground.
Do not create unnecessary simultaneous rendering loops.
Audio
If audio is included, use original procedural or properly licensed sound effects.
Audio should:

* Start only after user interaction
* Have a mute control
* Correspond to actual gameplay events
* Avoid unnecessary background noise

Playground interface
Create an impressive transition from the portfolio into the playable experience.
Include:

* Play button
* Short game description
* Controls
* Fullscreen option where supported
* Pause and restart
* Mobile touch interface
* Exit or return-to-portfolio control

The game should support desktop, laptop, tablet, and mobile.
Do not make keyboard input mandatory.
15 — FOOTER: THE FINAL EXPERIENCE
The footer must receive the same creative attention as the hero.
Do not build a conventional footer containing four columns of links.
Create a cinematic closing sequence that feels like the conclusion of an interactive experience.
Suggested creative concept:
THE NEXT WORLD STARTS HERE.
Potential composition:

* Oversized editorial typography
* Architectural linework
* Interactive contact elements
* A subtle dimensional object
* Developer signature or monogram
* Coordinated closing animations
* A refined return-to-top interaction

Include:

* Contact action
* Existing portfolio link
* GitHub link if verified
* LinkedIn link if verified
* Relevant professional social links
* Copyright information

Do not invent contact details or social profile URLs.
Centralize missing contact information in configuration so it can be added later.
Footer animation
Use GSAP to create a deliberate closing sequence involving:

* Large typography reveals
* Graphic assembly or disassembly
* Spatial transitions
* Interactive contact states
* Animated linework
* Controlled depth effects
* Coordinated navigation transitions

Consider reusing visual motifs from the hero to create a complete narrative loop.
Avoid expensive additional WebGL scenes unless they provide substantial visual value.
The footer must feel memorable without being cluttered.
16 — GSAP MOTION GRAPHICS SYSTEM
GSAP is mandatory.
Animation quality is one of the highest priorities of this project.
The website should contain sophisticated motion graphics sequences comparable to premium interactive studio websites.
Heavy animation means rich choreography and visual complexity, not inefficient rendering.
Do not interpret optimization as a reason to remove ambitious animations.
Instead, engineer those animations properly.
Required motion capabilities
Implement a coherent combination of:

* GSAP timelines
* ScrollTrigger
* Scrubbed animations
* Selective pinned sequences
* SVG path animations
* Masked typography reveals
* Staggered sequences
* Transform-based layout transitions
* Mechanical assembly animations
* Direction-aware transitions
* Camera choreography
* Scroll-linked 3D movement
* Controlled parallax
* Interactive hover timelines
* Navigation morphing
* Coordinated section transitions
* Responsive animation variants
* Cinematic entrance and exit sequences

Use additional GSAP plugins where available, appropriate, and compatible with their licensing requirements.
Do not use a generic fade-up animation for every section.
Each major section must have its own recognizable motion identity.
Animation direction
Hero:
Cinematic entrance and interactive environmental movement.
About:
Editorial storytelling and architectural composition.
Projects:
Game archive transitions and cinematic previews.
Technologies:
Mechanical assembly and interconnected systems.
Playground:
Transition from website interface into gameplay.
Footer:
A memorable closing sequence.
All motion must feel like it belongs to the same creative universe.
Animation engineering
Use:

* `gsap.context()` or equivalent scoped cleanup
* `gsap.matchMedia()` for responsive variants
* `useGSAP` where appropriate
* Proper ScrollTrigger cleanup
* GSAP ticker integration where needed
* Shared timelines
* Transform and opacity animations
* GPU-friendly compositing where appropriate

Avoid:

* Animating layout-heavy properties continuously
* Excessive permanent `will-change`
* Uncontrolled animation loops
* Repeated DOM measurement
* Scroll event handlers that trigger excessive React renders
* Duplicate requestAnimationFrame loops
* Unnecessary state updates every frame
* Memory leaks
* Excessive SVG filters
* Expensive full-screen blur effects

Synchronize GSAP, Lenis, and Three.js correctly if they are used together.
Do not introduce conflicting animation clocks.
Respect `prefers-reduced-motion`.
Provide an optional reduced-motion control if it improves usability.
17 — EXTREME PERFORMANCE OPTIMIZATION
Performance is a core product requirement.
The portfolio must remain visually ambitious while functioning on ordinary consumer hardware.
Target hardware includes:

* Budget Android phones
* Mid-range smartphones
* iPhones
* Tablets
* Laptops with integrated Intel graphics
* Standard desktop computers
* Large desktop displays

An important reference device is an HP EliteBook 840 G7 with a 10th-generation Intel Core i5 processor and integrated Intel graphics.
Do not assume that users have dedicated GPUs.
Rendering strategy
Implement adaptive quality management.
Potential quality tiers:

* Low
* Balanced
* High

Automatically select an initial quality level using available device and runtime signals.
Do not rely exclusively on user-agent detection.
Monitor actual rendering performance and adapt when necessary.
Avoid rapid quality oscillation.
Adapt:

* Device pixel ratio
* Model LOD
* Texture quality
* Shadow quality
* Lighting complexity
* Post-processing
* Particle counts
* Environmental animation complexity
* Rendering frequency

The 3D hero should remain interactive across supported quality tiers.
Three.js optimization
Implement where appropriate:

* Frustum culling
* Instanced meshes
* Geometry merging
* Shared materials
* Compressed textures
* Baked lighting
* Reduced dynamic lighting
* Limited shadow casting
* Appropriate camera clipping
* Optimized transparency
* Texture memory management
* Resource disposal
* Suspended offscreen rendering
* Context-loss handling
* On-demand rendering when scenes are idle

Use continuous rendering only while it is needed.
Invalidate frames when interaction or GSAP animation changes a demand-rendered scene.
Do not enable expensive post-processing effects by default on low-end devices.
JavaScript optimization
Implement:

* Route-independent component splitting
* Dynamic imports
* Lazy loading
* Efficient dependency selection
* Minimal initial bundle size
* Stable component references
* Memoization where justified
* Ref-based frame updates
* Efficient state subscriptions
* Appropriate event listener cleanup

Do not use React state for every animation frame.
Asset loading
Prioritize:

1. Essential HTML and CSS
2. Essential typography
3. Navigation and hero content
4. Initial optimized hero assets
5. Below-the-fold assets
6. Project media
7. Playable game engine and assets

Do not load the entire website's asset collection before displaying the hero.
Performance targets
Aim for:

* Lighthouse Performance: 90+ under an appropriate mobile test configuration
* Lighthouse Accessibility: 95+
* Lighthouse Best Practices: 95+
* Lighthouse SEO: 95+
* LCP: 2.5 seconds or less under representative conditions
* CLS: 0.1 or less
* INP: 200 milliseconds or less under representative interactions
* Desktop animation: approximately 60 FPS where hardware permits
* Mobile animation: smooth, adaptive performance, preferably 50–60 FPS where hardware permits
* Graceful quality reduction when sustained frame rates become unacceptable

These are targets, not guaranteed results.
Report measured values and testing conditions.
Do not fabricate Lighthouse scores, frame rates, or performance improvements.
If actual performance does not meet targets, investigate and optimize before final delivery.
18 — RESPONSIVE DESIGN
The website must be designed for all screen sizes, not merely adjusted afterward.
Test representative widths:

* 320px
* 360px
* 390px
* 430px
* 768px
* 1024px
* 1280px
* 1440px
* 1920px
* 2560px

Support:

* Mobile portrait
* Mobile landscape
* Tablet portrait
* Tablet landscape
* Laptop displays
* Desktop displays
* Large monitors
* Ultrawide displays

Requirements:

* No unintended horizontal overflow
* No clipped essential content
* No inaccessible navigation
* No hover-only functionality
* No tiny interactive controls
* No desktop-only gameplay
* No unreadable typography
* No unnecessary pinned scroll sequences on small screens

Use responsive typography, fluid spacing, appropriate container widths, and responsive composition.
Do not merely scale down the desktop layout.
Design meaningful mobile-specific compositions and animation choreography.
The mobile website should feel like a first-class experience.
19 — ACCESSIBILITY AND QUALITY
Implement:

* Semantic HTML
* Accessible navigation
* Keyboard interactions
* Visible focus indicators
* Meaningful ARIA attributes where necessary
* Accessible game controls
* Appropriate color contrast
* Reduced-motion support
* Touch-friendly targets
* Screen-reader-friendly content
* Graceful WebGL fallback
* Error boundaries
* Loading and failure states

Do not make essential portfolio content dependent on WebGL.
Users must still be able to read about the developer, inspect projects, and access contact information if the 3D scene fails.
20 — SEO AND DEPLOYMENT
Implement:

* Descriptive page title
* Professional meta description
* Open Graph metadata
* Social preview configuration
* Favicon
* Semantic heading hierarchy
* Appropriate structured data
* Production asset optimization
* Static deployment compatibility

Do not introduce an unnecessary backend.
Ensure the production build can be deployed to Vercel.
Document the deployment process in `README.md`.
Do not deploy publicly or purchase external services without explicit permission.
21 — PHASED DEVELOPMENT PLAN
Follow this sequence.
Do not skip phases.
PHASE 01 — Research and Creative Strategy
Tasks:

* Inspect the project directory.
* Verify available development tools.
* Verify Blender MCP connectivity.
* Research relevant creative references.
* Analyze the existing developer portfolio.
* Define the new portfolio's visual identity.
* Establish technical architecture.
* Define animation direction.
* Define performance budgets.
* Create project documentation.

Deliverable:
A concrete implementation plan and documented creative direction.
Checkpoint:
Verify tool availability, scope, and architecture.
Proceed automatically.
PHASE 02 — Application Foundation
Tasks:

* Initialize React, Vite, and TypeScript.
* Configure dependencies.
* Establish folder architecture.
* Create design tokens.
* Implement global typography.
* Establish responsive layout foundations.
* Create shared utilities.
* Configure animation infrastructure.
* Establish asset-loading infrastructure.

Checkpoint:
Verify that the application starts and compiles.
Proceed automatically.
PHASE 03 — Blender Asset Production
Tasks:

* Design the hero diorama.
* Create original geometry through Blender MCP.
* Establish materials and lighting direction.
* Add meaningful environmental detail.
* Create optimized model variants.
* Export GLB assets.
* Compress assets where appropriate.
* Record asset metrics.
* Save Blender source files.

Checkpoint:
Verify model integrity, export compatibility, asset size, and visual composition.
Proceed automatically.
PHASE 04 — 3D Rendering and Hero Experience
Tasks:

* Implement React Three Fiber rendering.
* Import optimized models.
* Configure lighting and camera.
* Implement adaptive rendering.
* Create desktop and mobile hero compositions.
* Implement GSAP entrance sequences.
* Add interactive camera movement.
* Implement scroll-driven transitions.
* Establish fallback behavior.

Checkpoint:
Verify that the hero renders, responds to interaction, and adapts to screen size.
Proceed automatically.
PHASE 05 — Dynamic Navigation and Loading System
Tasks:

* Design the floating navigation system.
* Implement expandable navigation states.
* Add dimensional visual elements.
* Implement section-aware navigation.
* Create mobile navigation.
* Build the asset-driven loading experience.
* Implement the loader-to-hero transition.

Checkpoint:
Verify navigation, loading behavior, and state transitions.
Proceed automatically.
PHASE 06 — About and Technologies
Tasks:

* Implement the About section.
* Create editorial storytelling layouts.
* Implement technology categories.
* Build interactive technical visualizations.
* Add section-specific GSAP timelines.
* Integrate responsive motion variants.

Checkpoint:
Verify content accuracy, section integration, and responsive layouts.
Proceed automatically.
PHASE 07 — Game Project Archive
Tasks:

* Create typed project configuration.
* Implement the project archive.
* Add honest work-in-progress content.
* Build project preview interactions.
* Implement expandable project details.
* Establish lazy-loaded media.
* Document how future games are added.

Checkpoint:
Verify that the archive works with current and future project configurations.
Proceed automatically.
PHASE 08 — Echo Protocol Game Development
Tasks:

* Establish game architecture.
* Implement player movement.
* Implement recording and replay.
* Implement deterministic echo behavior.
* Create environmental interactions.
* Implement puzzle mechanics.
* Create security patrols.
* Design at least three polished levels.
* Add tutorial systems.
* Implement keyboard and touch controls.
* Add game menus.
* Implement pause, restart, and completion states.
* Optimize gameplay rendering.
* Integrate the game into the portfolio.

Checkpoint:
Verify that the game can be completed, restarted, paused, and played using supported input methods.
Proceed automatically.
PHASE 09 — Cinematic Footer
Tasks:

* Design the closing experience.
* Implement oversized typography.
* Add original graphic elements.
* Implement contact interactions.
* Add verified professional links.
* Create closing GSAP choreography.
* Implement return-to-top behavior.

Checkpoint:
Verify footer functionality and integration.
Proceed automatically.
PHASE 10 — Global Motion Graphics Refinement
Tasks:

* Review all animation sequences.
* Improve choreography and timing.
* Eliminate generic transitions.
* Coordinate section entrances and exits.
* Refine navigation morphing.
* Improve 3D and typography synchronization.
* Add meaningful microinteractions.
* Refine desktop and mobile animation variants.
* Remove unnecessary or distracting motion.
* Verify reduced-motion behavior.

This phase must significantly elevate the website beyond its initial implementation.
Proceed automatically.
PHASE 11 — Comprehensive Performance Engineering
Tasks:

* Profile the JavaScript bundle.
* Inspect rendering performance.
* Measure 3D scene complexity.
* Identify expensive animation sequences.
* Optimize draw calls.
* Optimize textures and materials.
* Verify adaptive rendering.
* Eliminate unnecessary rendering loops.
* Improve loading priorities.
* Verify memory cleanup.
* Optimize mobile performance.
* Improve game performance.
* Review dependency usage.

Do not simply remove sophisticated animations to improve performance.
First investigate how to implement them more efficiently.
Record actual findings in `PERFORMANCE_REPORT.md`.
Proceed automatically.
PHASE 12 — Comprehensive Testing
Conduct full end-to-end testing.
Test:

* Application compilation
* Production build
* Navigation
* Loading sequence
* Hero rendering
* Hero interactions
* Scroll animations
* Responsive layouts
* Project archive
* Game controls
* Game progression
* Game completion
* Pause and restart
* Contact links
* Footer interactions
* Accessibility
* Reduced-motion behavior
* WebGL failure handling
* Asset-loading failure handling
* Browser console errors
* Memory management
* Mobile interactions
* Keyboard navigation

Use Playwright and browser developer tools where available.
Test Chromium, Firefox, and WebKit where supported.
Use Lighthouse or equivalent auditing tools.
Capture screenshots of representative viewport sizes if tooling permits.
Inspect the actual rendered website rather than relying solely on source code.
Fix discovered issues before final delivery.
Do not claim physical-device testing unless physical devices were actually used.
PHASE 13 — Final Creative and Engineering Audit
Review the finished portfolio from the perspective of:

* A game studio recruiter
* A creative director
* A frontend engineer
* A technical artist
* A mobile user
* A potential client

Ask:

* Does this look like an original premium portfolio?
* Does the hero have a memorable visual identity?
* Are the animations sophisticated and purposeful?
* Does the navigation feel genuinely distinctive?
* Is the footer memorable?
* Is the playable game actually enjoyable?
* Does the website communicate game development capabilities?
* Is the design coherent across every section?
* Does it avoid generic AI-generated visual patterns?
* Is it responsive?
* Is it maintainable?
* Can new projects be added easily?
* Is performance acceptable on representative hardware?

If any answer is negative, make targeted improvements.
Run the final production build.
Update all documentation.
22 — FINAL DELIVERABLES
Deliver:

1. Complete React frontend source code.
2. Original Blender source assets.
3. Optimized GLB models.
4. Complete responsive website.
5. Advanced GSAP motion graphics system.
6. Interactive 3D hero.
7. Dynamic Island-inspired navigation.
8. Scalable game project archive.
9. Technologies and skills experience.
10. Fully playable Echo Protocol game.
11. Cinematic footer.
12. Performance optimization system.
13. Testing documentation.
14. Deployment instructions.
15. Project configuration documentation.

The final response should include:

* Completed phases
* Major implemented features
* Actual test results
* Actual performance measurements
* Remaining limitations
* Commands to run the project
* Instructions to add future game projects
* Location of Blender source assets
* Production build status

Keep the final report concise and factual.
23 — NON-NEGOTIABLE QUALITY STANDARD
Do not settle for the first visually acceptable implementation.
Do not confuse complexity with quality.
Do not confuse minimalism with emptiness.
Do not confuse heavy animation with poor performance.
Do not confuse a functional website with an exceptional creative experience.
Do not use generic AI-generated design patterns.
Do not fabricate content or test results.
The project must demonstrate deliberate art direction, original 3D craftsmanship, sophisticated GSAP choreography, real gameplay engineering, and disciplined frontend optimization.
Use your available tools extensively.
Use Blender MCP for meaningful original asset creation.
Use browser tools to inspect the implementation.
Use your coding capabilities to execute the entire project.
Work phase by phase, maintain progress records, resolve issues independently, and continue until the complete production-ready portfolio has been delivered.
Begin with Phase 01 now.


Just let me know when you are going to build the 3D model. I will let you use the Opus 5.6 with extra high settings, but for the rest of everything, we will be using 5.6 with extra high. For now, I have given you 5.6 only high, not extra high, so make sure whenever you are going to build the 3D model, I'll give you the Opus 5.6 extra high.
